import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { prepareQuotas, migrateQuotas } from "./quota-fixtures";
import { Pool } from "pg";
import { createStudioDatabase } from "./studio-database";
import {
  voiceLedger,
  voiceAdmin,
  voiceExport,
  type Credit,
  type VoiceBudget,
  type VoiceCommand,
  type VoiceDashboard,
  type VoiceState,
} from "../lib/vocal/ledger";

test("Paco Vocal · secondes, réservations, alertes et rapprochement sur une base isolée", async (t) => {
  await createStudioDatabase(t);
  const db = new Pool({ connectionString: process.env.PACO_DATABASE_URL });
  try {
    await prepareQuotas(db);
    await migrateQuotas(db);
    const query = async (q: string, args: unknown[] = []) =>
      (await db.query(q, args)).rows;
    const one = async (q: string, args: unknown[] = []) =>
      (await query(q, args))[0]?.value;
    const users = Array.from({ length: 10 }, () => randomUUID());
    const [a, b, c, manager, j, k, l, m, n, o] = users;
    await query("insert into auth.users(id) select unnest($1::uuid[])", [
      users,
    ]);
    await query(
      "insert into studio.studio_members(user_id,role) values($1,'admin'),($2,'editor')",
      [manager, b],
    );
    for (const role of ["anon", "authenticated", "service_role"]) {
      assert.equal(
        await one(
          "select has_schema_privilege($1,'paco_voice','usage') as value",
          [role],
        ),
        false,
      );
      assert.equal(
        await one(
          "select has_function_privilege($1,'public.voice_ledger(uuid,text,jsonb)','execute') as value",
          [role],
        ),
        role === "service_role",
      );
      assert.equal(
        await one(
          "select has_function_privilege($1,'paco_voice.settle(uuid,uuid,integer,bigint,timestamptz)','execute') as value",
          [role],
        ),
        false,
      );
    }
    const free: Credit = { plan: "free", limit: 120 };
    const premium: Credit = {
      plan: "premium",
      limit: 1200,
      start: "2031-02-17T00:00:00Z",
      end: "2031-03-17T00:00:00Z",
    };
    const paidAgain: Credit = {
      ...premium,
      start: premium.end,
      end: "2031-04-17T00:00:00Z",
    };
    const budget: VoiceBudget = {
      monthly: 100_000_000,
      daily: null,
      base: 0,
      perSecond: 1000,
    };
    // Route the actual wrapper through the public service RPC in this
    // isolated database. Neither clock nor settlement can be supplied here.
    t.mock.method(
      globalThis,
      "fetch",
      async (input: RequestInfo | URL, init: RequestInit) => {
        assert.equal(
          String(input),
          "http://127.0.0.1:54321/rest/v1/rpc/voice_ledger",
        );
        const { p_user, p_action, p_input } = JSON.parse(String(init.body));
        const client = await db.connect();
        try {
          await client.query("set role service_role");
          const response = await client.query(
            "select public.voice_ledger($1,$2,$3) as value",
            [p_user, p_action, p_input],
          );
          return Response.json(response.rows[0].value);
        } finally {
          await client.query("reset role");
          client.release();
        }
      },
    );
    const smoke = randomUUID();
    await query("insert into auth.users(id) values($1)", [smoke]);
    assert.equal(
      (
        await voiceLedger(smoke, free, budget, {
          action: "consent",
          enabled: true,
        })
      ).consent,
      true,
    );
    const candidate = await voiceLedger(smoke, free, budget, {
      action: "reserve",
      key: randomUUID(),
    });
    // Avoid a flaky assumption in the final second before local midnight.
    if (candidate.maxSeconds > 0) {
      assert.ok(candidate.session);
      assert.equal(
        (
          await voiceLedger(smoke, free, budget, {
            action: "finish",
            id: candidate.session.id,
          })
        ).remaining,
        120,
      );
    }
    const copy = await voiceExport(smoke);
    assert.equal(copy.consent, true);
    assert.doesNotMatch(JSON.stringify(copy), /proof|request_id|token|budget/);
    assert.equal((await voiceAdmin(manager, budget)).reserved, 0);
    await query("delete from auth.users where id=$1", [smoke]);
    let now = Date.parse("2031-02-28T15:00:00Z");
    const tick = (s: number) => {
      now += s * 1000;
    };
    const run = (uid: string, act: string, args: object, simulation = true) =>
      one("select paco_voice.run($1,$2,$3,$4,$5) as value", [
        uid,
        act,
        args,
        new Date(now),
        simulation,
      ]);
    const read = (
      uid: string,
      credit: Credit = free,
      request: VoiceCommand = { action: "read" },
      price: VoiceBudget | null = budget,
      sim = true,
    ): Promise<VoiceState> =>
      run(uid, request.action, { credit, request, budget: price }, sim);
    const reserve = (
      uid: string,
      credit: Credit = free,
      price: VoiceBudget | null = budget,
      simulation = true,
    ) =>
      read(
        uid,
        credit,
        { action: "reserve", key: randomUUID() },
        price,
        simulation,
      );
    const admin = (
      action = "dashboard",
      uid = manager,
    ): Promise<VoiceDashboard> => run(uid, action, { budget });
    const call = async (uid: string, credit: Credit, seconds: number) => {
      const result = await reserve(uid, credit);
      assert.ok(result.session, result.error);
      const { id } = result.session;
      if (seconds > 0) {
        assert.ok(
          (await read(uid, credit, { action: "connect", id })).session
            ?.connected,
        );
        for (let i = 10; i < seconds; i += 10) {
          tick(10);
          assert.equal(
            (await read(uid, credit, { action: "heartbeat", id })).error,
            undefined,
          );
        }
        tick(seconds % 10 || 10);
      }
      return read(uid, credit, { action: "finish", id });
    };
    await assert.rejects(admin("stop", b), /voice_admin_required/);
    assert.equal((await reserve(a)).error, "consent");
    for (const user of users)
      await read(user, free, { action: "consent", enabled: true });
    assert.equal((await reserve(a, free, null)).error, "budget");
    assert.equal(
      (await reserve(a, free, { ...budget, monthly: 0 })).error,
      "budget",
    );
    assert.equal(
      (await reserve(a, free, { ...budget, daily: 100 })).error,
      "budget",
    );
    assert.equal(
      (await reserve(a, free, { ...budget, perSecond: 0 })).error,
      "budget",
    );
    const pilot: Credit = { plan: "pilot", limit: 1200 };
    assert.equal((await call(a, pilot, 11)).remaining, 1189);
    assert.equal(
      (await reserve(a, { ...free, limit: 121 })).error,
      "forbidden",
    );
    assert.equal(
      (await reserve(a, { ...pilot, limit: 1201 })).error,
      "forbidden",
    );
    assert.equal((await call(a, free, 0)).remaining, 120);
    assert.equal((await call(a, free, 45)).remaining, 75);
    assert.equal((await call(a, free, 75)).remaining, 0);
    assert.equal((await call(b, premium, 510)).remaining, 690);
    assert.equal((await call(b, premium, 690)).remaining, 0);
    assert.equal((await call(c, free, 50)).remaining, 70);
    assert.equal((await read(c, premium)).remaining, 1200);
    assert.equal((await call(c, premium, 12)).remaining, 1188);
    assert.equal((await read(c, free)).remaining, 70);
    const token = randomUUID();
    const [first, again] = await Promise.all(
      [0, 1].map(() => read(j, free, { action: "reserve", key: token })),
    );
    const id = (first.session ?? again.session)!.id;
    assert.equal(first.error ?? again.error, "replay");
    assert.equal((await reserve(j)).error, "busy");
    assert.equal(
      (await read(k, free, { action: "connect", id })).error,
      "missing",
    );
    assert.equal(
      (await read(j, free, { action: "connect", id })).session?.connected,
      true,
    );
    tick(3);
    assert.equal(
      (await read(j, free, { action: "consent", enabled: false })).remaining,
      117,
    );
    assert.equal(
      (await read(j, free, { action: "heartbeat", id })).error,
      "ended",
    );
    assert.equal((await reserve(j)).error, "consent");
    await read(j, free, { action: "consent", enabled: true });
    assert.equal((await admin()).seconds.premium, 1212);
    assert.equal((await admin()).reserved, 0);
    assert.equal((await run(j, "export", {})).usage[0].seconds, 3);

    now = Date.parse("2031-02-28T22:59:49Z");
    assert.equal((await read(c, premium)).maxSeconds, 11);
    tick(12);
    assert.equal((await read(a, pilot)).remaining, 1200);
    assert.equal((await reserve(a)).error, "quota");
    assert.equal((await reserve(b, premium)).error, "quota");
    assert.equal((await read(c, premium)).remaining, 1188);
    assert.equal((await admin()).confirmed, 0);
    now = Date.parse("2031-03-17T00:00:00Z");
    assert.equal((await reserve(b, premium)).error, "forbidden");
    assert.equal((await read(b, paidAgain)).remaining, 1200);
    assert.equal((await call(b, paidAgain, 17)).remaining, 1183);
    assert.equal((await read(b, paidAgain)).remaining, 1183);
    assert.equal((await read(c, free)).remaining, 70);

    // Price bounds are fictitious. A provider fixture is reachable only as
    // the local test database owner, never through the service RPC.
    now = Date.parse("2031-04-01T10:00Z");
    const reserveCost = async (uid: string, amount: number) =>
      reserve(
        uid,
        free,
        { ...budget, base: amount - 120, perSecond: 1 },
        false,
      );
    const prove = async (
      sid: string,
      sec: number,
      amount: number,
      valid = true,
    ) =>
      one("select paco_voice.settle($1,$2,$3,$4,$5) as value", [
        sid,
        valid
          ? await one(
              "select proof as value from paco_voice.calls where id=$1",
              [sid],
            )
          : randomUUID(),
        sec,
        amount,
        new Date(now),
      ]);
    const paid = (await reserveCost(k, 94_000_000)).session!.id;
    assert.equal(await prove(paid, 3, 94_000_000, false), false);
    assert.equal(await prove(paid, 3, 94_000_000), true);
    const pending = (await reserveCost(l, 5_000_000)).session!.id;
    const contenders = await Promise.all(
      [m, n].map(async (uid) => ({
        uid,
        ...(await reserveCost(uid, 800_000)),
      })),
    );
    const won = contenders.find((x) => x.session)!,
      lost = contenders.find((x) => x.error)!;
    assert.equal(lost.error, "budget");
    assert.equal((await read(lost.uid)).remaining, 120);
    assert.equal((await admin()).reserved, 5_800_000);
    assert.equal(await prove(won.session!.id, 42, 450_000), true);
    assert.equal(await prove(won.session!.id, 42, 450_000), false);
    const result = await admin();
    assert.equal(result.confirmed, 94_450_000);
    assert.equal(result.available, 550_000);
    assert.deepEqual(result.alerts, [80, 90]);
    const last = (await reserveCost(o, 550_000)).session!.id;
    assert.deepEqual((await admin()).alerts, [80, 90, 100]);
    assert.equal((await reserveCost(lost.uid, 550_000)).error, "budget");
    assert.ok(await prove(last, 0, 0));
    const retry = (await reserveCost(o, 550_000)).session!.id;
    assert.deepEqual((await admin()).alerts, [80, 90, 100]);
    assert.ok(await prove(retry, 0, 0));
    tick(61);
    assert.equal((await admin()).pending, 1);
    assert.equal((await admin()).reserved, 5_000_000);
    assert.equal((await reserve(l)).error, "busy");
    await query("delete from auth.users where id=$1", [l]);
    assert.equal(
      await one(
        "select count(*)::int as value from paco_voice.calls where id=$1 and student is null and credit is null and request_id is null",
        [pending],
      ),
      1,
    );
    now = Date.parse("2031-05-01T10:00Z");
    assert.equal((await admin()).reserved, 0);
    assert.ok(await prove(pending, 22, 4_000_000));
    assert.equal(await prove(pending, 22, 4_000_000), false);
    assert.equal((await admin()).confirmed, 0);
    assert.equal(
      await one(
        "select confirmed::int as value from paco_voice.days where stamp='2031-04-01'",
      ),
      98_450_000,
    );
    assert.deepEqual((await admin()).alerts, []);

    const forgotten = (await reserve(k)).session!.id;
    tick(31);
    assert.equal(
      (await read(k, free, { action: "connect", id: forgotten })).error,
      "ended",
    );
    assert.equal((await read(k)).remaining, 117);
    const stalled = (await reserve(k)).session!.id;
    await read(k, free, { action: "connect", id: stalled });
    tick(45);
    assert.equal(
      (await read(k, free, { action: "heartbeat", id: stalled })).error,
      "ended",
    );
    assert.equal((await read(k)).remaining, 97);
    // Expired mock session consumed only the last server lease, not 45s.
    const ongoing = (await reserve(j)).session!.id;
    await read(j, free, { action: "connect", id: ongoing });
    tick(4);
    assert.equal((await admin()).estimated, 4000);
    assert.equal((await admin("stop")).stopped, true);
    assert.equal((await read(j)).active, null);
    assert.equal((await reserve(j)).error, "budget");
    assert.equal((await admin("resume")).stopped, false);
    const risky = (await reserveCost(j, 500_000)).session!.id;
    assert.ok(await prove(risky, 3, 510_000));
    assert.equal((await admin()).incident, true);
    assert.equal((await reserve(o)).error, "budget");
    await query("delete from auth.users where id=$1", [j]);
    assert.equal((await admin()).confirmed, 534_000);
    assert.equal(
      await one(
        "select count(*)::int as value from paco_voice.credits where student=$1",
        [j],
      ),
      0,
    );
  } finally {
    await db.end();
  }
});
