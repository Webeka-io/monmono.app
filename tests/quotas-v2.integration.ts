import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { prepareQuotas, migrateQuotas } from "./quota-fixtures";
import { Pool } from "pg";
import { quotaRules, type Resource } from "@/lib/billing/quotas";
import { createStudioDatabase } from "./studio-database";

test("V2 — migration avec historique et concurrence PostgreSQL", async (t) => {
  await createStudioDatabase(t);
  const sql = new Pool({
    connectionString: process.env.PACO_DATABASE_URL,
    max: 6,
  });
  async function user() {
    const id = randomUUID();
    await sql.query("insert into auth.users(id) values($1)", [id]);
    return id;
  }
  const time = "2032-03-15T10:00:00Z";
  const request = (resource: Resource, key = randomUUID()) => ({
    action: "reserve",
    resource,
    requestId: key,
    fingerprint: "a".repeat(64),
  });
  const finish = async (id: string, success = true) =>
    (
      await sql.query("select public.finish_quota_v2($1,$2,100,1) ok", [
        id,
        success,
      ])
    ).rows[0].ok;
  async function run(
    id: string,
    input: Record<string, unknown> = {},
    stamp = time,
    plan: "free" | "pilot" | "premium" = "free",
  ) {
    const args = {
      plan,
      rules: quotaRules(plan, {}),
      mode: "test",
      action: "read",
      pilot: true,
      ...input,
    };
    const res = await sql.query(
      "select billing_private.quota_engine($1,$2,$3) val",
      [id, args, stamp],
    );
    return res.rows[0].val;
  }
  try {
    await prepareQuotas(sql);
    const free = await user(),
      pilot = await user(),
      premium = await user();
    await sql.query(
      "insert into public.quotas(user_id,feature,success) values($1,'audio',true),($1,'chat',false),($1,'analysis',null)",
      [free],
    );
    await sql.query(
      "insert into public.entitlements(user_id,pilot) values($1,true)",
      [pilot],
    );
    await sql.query(
      "insert into paco_voice.credits(student,tier,used) values($1,'pilot',45),($2,'free',120)",
      [pilot, free],
    );
    await sql.query(
      `insert into public.entitlements(user_id,status,paid_from,paid_until,pilot,customer_id,subscription_id)
      values($1,'active','2032-01-31 13:15Z','2032-07-31 13:15Z',true,'cus_fixture','sub_fixture')`,
      [premium],
    );
    await migrateQuotas(sql);
    await sql.query(
      readFileSync("supabase/migrations/20261218000800_freemium.sql", "utf8"),
    );
    assert.equal(
      (await sql.query("select count(*) n from public.quotas")).rows[0].n,
      "3",
    );
    assert.equal(
      (
        await sql.query(
          "select used from paco_voice.credits where tier='pilot' and until_at>since",
        )
      ).rows[0].used,
      45,
    );
    assert.equal(
      (
        await sql.query(
          "select used from paco_voice.credits where tier='free' and until_at is null",
        )
      ).rows[0].used,
      120,
    );
    const rights = await sql.query(`select
      has_table_privilege('authenticated','billing_private.quota_operations','insert,update,select') private_table,
      has_function_privilege('anon','public.quota_v2(uuid,jsonb)','execute') reservation,
      has_function_privilege('authenticated','public.finish_quota_v2(uuid,boolean,int,int)','execute') settlement,
      has_function_privilege('service_role','billing_private.quota_engine(uuid,jsonb,timestamptz)','execute') fixture`);
    assert.deepEqual(rights.rows[0], {
      private_table: false,
      reservation: false,
      settlement: false,
      fixture: false,
    });

    const initial = await run(free);
    assert.equal(initial.transcribe.remaining, 1);
    assert.equal(initial.analysis.remaining, 2);
    assert.equal(initial.chat.remaining, 3);
    const concurrent = await Promise.all(
      Array.from({ length: 4 }, () => run(free, request("chat"))),
    );
    assert.equal(concurrent.filter((x) => x.id).length, 3);
    const denied = concurrent.find((x) => x.error);
    assert.equal(denied.error, "quota");
    assert.equal(denied.balance.warning, true);
    assert.equal(denied.retry, 13 * 3600);
    const first = concurrent.find((x) => x.id);
    assert.equal(await finish(first.id, false), true);
    assert.equal(await finish(first.id), false);
    assert.equal((await run(free)).chat.remaining, 1);
    const retry = request("chat");
    const double = await Promise.all([run(free, retry), run(free, retry)]);
    assert.equal(double.filter((x) => x.error === "duplicate").length, 1);
    assert.equal(
      (await run(free, { ...retry, fingerprint: "b".repeat(64) })).error,
      "mismatch",
    );
    assert.equal(await finish(double.find((x) => x.id).id), true);
    assert.equal(
      (await run(free, {}, "2032-03-15T10:11:00Z")).chat.remaining,
      2,
    );

    const attempts = await Promise.all([
      run(free, request("transcribe")),
      run(free, request("transcribe")),
    ]);
    assert.equal(attempts.filter((x) => x.error === "quota").length, 1);
    assert.equal(await finish(attempts.find((x) => x.id).id), true);
    assert.equal(
      (await run(free, request("transcribe"), "2032-05-01")).error,
      "quota",
    );
    for (let i = 0; i < 2; i++)
      assert.equal(
        await finish((await run(free, request("analysis"))).id),
        true,
      );
    assert.equal((await run(free, request("analysis"))).error, "quota");
    const bounce = await user();
    for (let i = 0; i < 5; i++)
      assert.equal(
        await finish((await run(bounce, request("analysis"))).id, false),
        true,
      );
    assert.equal((await run(bounce, request("analysis"))).error, "rate_limit");

    const period = async (stamp: string) =>
      await run(premium, { action: "period" }, stamp);
    const boundaries = [
      "2032-01-31",
      "2032-02-29",
      "2032-03-31",
      "2032-04-30",
      "2032-05-31",
      "2032-06-30",
      "2032-07-31",
    ];
    for (let i = 0; i < 6; i++) {
      const start = Date.parse(boundaries[i] + "T13:15Z");
      const end = Date.parse(boundaries[i + 1] + "T13:15Z");
      for (const check of [start, end - 1]) {
        const window = await period(new Date(check).toISOString());
        assert.equal(window.tier, "premium");
        assert.equal(Date.parse(window.start), start);
        assert.equal(Date.parse(window.end), end);
      }
    }
    assert.equal((await period("2032-07-31T13:15Z")).tier, "pilot");
    assert.equal(
      (await run(premium, { action: "period", mode: "live", pilot: false }))
        .tier,
      "free",
    );
    assert.equal((await run(premium, request("chat"))).error, "refresh");
    assert.equal((await run(pilot, {}, time, "pilot")).analysis.remaining, 30);
    assert.equal((await run(pilot, { pilot: false })).analysis.remaining, 2);
    const rollover = await user();
    await sql.query(
      `insert into public.entitlements(user_id,status,paid_from,paid_until,billing_anchor)
      values($1,'active','2032-01-31 13:15Z','2032-07-31 13:15Z','2032-01-31 13:15Z')`,
      [rollover],
    );
    const ask = () =>
      run(
        rollover,
        {
          ...request("chat"),
          rules: quotaRules("premium", { PACO_V2_PREMIUM_CHAT_DAY: "1" }),
        },
        "2032-03-31T13:14:00Z",
        "premium",
      );
    assert.equal(await finish((await ask()).id), true);
    const stop = await ask();
    assert.equal(stop.error, "quota");
    assert.equal(
      Date.parse(stop.balance.resetAt),
      Date.parse("2032-03-31T22:00:00Z"),
    );
    const justAfter = await run(
      rollover,
      {},
      "2032-03-31T13:15:00Z",
      "premium",
    );
    assert.equal(justAfter.chat.day.used, 1);
    assert.equal(justAfter.chat.month.used, 0);

    const freeMonth = await user();
    for (const [id, plan, limit] of [
      [freeMonth, "free", 30],
      [premium, "premium", 300],
    ] as const) {
      const start = Date.parse("2032-03-01T10:00Z");
      // Spread over ten separate civil days, with two minutes between
      // operations, so no daily or technical limit masks the monthly limit.
      for (let i = 0; i < limit; i++) {
        const stamp = new Date(
          start +
            Math.floor(i / (limit / 10)) * 86400000 +
            (i % (limit / 10)) * 120000,
        ).toISOString();
        const op = await run(id, request("chat"), stamp, plan);
        assert.ok(op.id, op.error);
        assert.equal(await finish(op.id), true);
      }
      const exhausted = await run(id, request("chat"), time, plan);
      assert.equal(exhausted.error, "quota");
      assert.equal(exhausted.balance.day.used, 0);
      assert.equal(exhausted.balance.month.used, limit);
      assert.equal(exhausted.balance.resetAt, exhausted.balance.month.resetAt);
    }
    for (let i = 0; i < 30; i++) {
      const stamp = new Date(Date.parse(time) + i * 120000).toISOString();
      assert.equal(
        await finish(
          (await run(premium, request("analysis"), stamp, "premium")).id,
        ),
        true,
      );
    }
    const fail = await run(
      premium,
      request("analysis"),
      "2032-03-16",
      "premium",
    );
    assert.equal(fail.error, "quota");
    assert.equal(fail.balance.month.used, 30);
    assert.equal(
      (await run(premium, {}, "2032-03-31T13:15Z", "premium")).analysis
        .remaining,
      30,
    );
    assert.equal(
      (await run(premium, {}, "2032-03-31T13:15Z", "premium")).chat.month
        .remaining,
      300,
    );

    // From free to paid and back. A webhook or temporary status change
    // inside one paid window cannot mint a new balance.
    await sql.query(
      `insert into public.entitlements(user_id,status,paid_from,paid_until,billing_anchor)
      values($1,'active','2032-03-15 11:15Z','2032-06-15 11:15Z','2032-03-15 11:15Z')`,
      [free],
    );
    const paidTime = "2032-03-16";
    assert.equal(
      (await run(free, {}, paidTime, "premium")).analysis.remaining,
      30,
    );
    assert.equal(
      await finish(
        (await run(free, request("analysis"), paidTime, "premium")).id,
      ),
      true,
    );
    await sql.query(
      "update public.entitlements set status='canceled' where user_id=$1",
      [free],
    );
    const previous = await run(free, {}, paidTime);
    assert.equal(previous.analysis.remaining, 0);
    assert.equal(previous.transcribe.remaining, 0);
    await sql.query(
      "update public.entitlements set status='active' where user_id=$1",
      [free],
    );
    assert.equal(
      (await run(free, {}, paidTime, "premium")).analysis.remaining,
      29,
    );
    const newcomer = await user();
    await sql.query(
      "update auth.users set email='test@example.test',created_at='2032-03-01 11:30Z',email_confirmed_at='2032-03-01 12:00Z' where id=$1",
      [newcomer],
    );
    const stale = { trialStart: "2032-03-01T00:00:00Z" };
    const signup = "2032-03-01T12:00:00Z";
    assert.equal(
      (await run(newcomer, { ...stale, ...request("chat") }, signup, "premium"))
        .error,
      "refresh",
    );
    const firstUse = await run(
      newcomer,
      { ...stale, ...request("transcribe") },
      signup,
    );
    assert.equal(firstUse.tier, "free");
    assert.equal(await finish(firstUse.id), true);
    assert.equal(
      (await run(newcomer, stale, "2032-03-08T11:30:00Z")).transcribe.remaining,
      0,
    );

    const orphan = await user();
    const reservation = request("analysis");
    assert.ok((await run(orphan, reservation)).id);
    assert.equal(
      (await run(orphan, {}, "2032-03-15T10:11Z")).analysis.remaining,
      2,
    );
    assert.equal(
      (await run(orphan, reservation, "2032-03-15T10:11Z")).error,
      "duplicate",
    );

    assert.equal(
      (await run(freeMonth, {}, "2032-03-28T00:00Z")).chat.day.resetAt,
      "2032-03-28T22:00:00+00:00",
    );
    assert.equal(
      (await run(free, {}, "2032-10-31T00:00Z")).chat.day.resetAt,
      "2032-10-31T23:00:00+00:00",
    );
  } finally {
    await sql.end();
  }
});
