import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { createServerClient } from "@supabase/ssr";
import { admin } from "@/lib/server";
import { getPlan, planWithPeriod, studentAccess } from "@/lib/access";
import { offer } from "@/lib/billing/offer";
import { permissions } from "@/lib/billing/policy";
import { quotaRules } from "@/lib/billing/quotas";
import { voiceCredit } from "@/lib/vocal/credit";
import type { Database } from "@/lib/database.types";
import { createPacoDatabase } from "./paco-database";

test("Freemium dès l’inscription Supabase, Premium après paiement seulement", async (t) => {
  const url = "http://127.0.0.1:54321";
  if (
    process.env.VERCEL ||
    process.env.SUPABASE_ENV !== "local" ||
    process.env.NEXT_PUBLIC_SUPABASE_URL !== url
  )
    throw Error("Supabase local requis");
  Object.assign(process.env, {
    PACO_TRIAL_START: new Date(Date.now() - 8 * 86400000).toISOString(),
    BILLING_ENABLED: "false",
    PILOT_ENABLED: "true",
  });
  const db = admin();
  const credentials = {
    email: randomUUID() + "@example.test",
    password: randomUUID(),
  };
  const created = await db.auth.admin.createUser({
    ...credentials,
    email_confirm: true,
  });
  assert.ifError(created.error);
  const id = created.data.user!.id;
  t.after(async () =>
    assert.ifError((await db.auth.admin.deleteUser(id)).error),
  );
  const jar = new Map<string, string>();
  const getAll = () => Array.from(jar, ([name, value]) => ({ name, value }));
  const session = createServerClient<Database>(
    url,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll,
        setAll: (items) =>
          items.forEach(({ name, value }) => jar.set(name, value)),
      },
    },
  );
  const nextHeaders = createRequire(import.meta.url)("next/headers");
  t.mock.method(nextHeaders, "cookies", async () => ({ getAll }));
  assert.ifError((await session.auth.signInWithPassword(credentials)).error);
  const { plan, billing } = await studentAccess(id);
  assert.equal(plan, "free");
  const rights = permissions(plan, {});
  assert.equal(rights.exam, false);
  assert.equal(rights.fullHistory, false);
  assert.equal(rights.transcribeLimit, 1);
  assert.equal("trialUntil" in billing, false);
  assert.equal(
    billing.active || billing.subscribed || billing.checkout || billing.pilot,
    false,
  );
  assert.deepEqual(await planWithPeriod(id), { plan: "free", paid: null });
  const credit = await voiceCredit(id);
  assert.deepEqual(credit, { plan: "free", limit: 120 });
  await assert.rejects(getPlan(randomUUID()), { status: 503 });

  // Neither the obsolete server setting nor editable user metadata is a grant.
  assert.ifError(
    (
      await session.auth.updateUser({
        data: {
          plan: "premium",
          trialUntil: new Date(Date.now() + 86400000).toISOString(),
        },
      })
    ).error,
  );
  assert.equal(await getPlan(id), "free");
  assert.deepEqual(await voiceCredit(id), credit);
  const rows = await db
    .from("entitlements")
    .select("user_id")
    .eq("user_id", id);
  assert.ifError(rows.error);
  assert.deepEqual(rows.data, []);

  assert.ifError(
    (
      await db.from("entitlements").insert({
        user_id: id,
        status: "active",
        stripe_mode: "test",
        invoice_id: "in_" + randomUUID(),
        subscription_id: "sub_" + randomUUID(),
        customer_id: "cus_" + randomUUID(),
        paid_from: new Date(Date.now() - 10000).toISOString(),
        paid_until: new Date(Date.now() + 86400000).toISOString(),
      })
    ).error,
  );
  const paid = await studentAccess(id);
  assert.equal(paid.plan, "premium");
  assert.equal(paid.billing.active, true);
  assert.equal(permissions(paid.plan).exam, true);
  assert.equal((await voiceCredit(id)).limit, offer.premium);
});

test("Freemium SQL · un ancien serveur ne peut plus ouvrir un essai, les usages restent acquis au repli", async (t) => {
  const sql = await createPacoDatabase(t, "20261218000700");
  const migrate = () =>
    sql.query(
      readFileSync("supabase/migrations/20261218000800_freemium.sql", "utf8"),
    );
  const rollback = () =>
    sql.query(
      readFileSync("supabase/rollback/20261218000800_freemium.sql", "utf8"),
    );
  const id = randomUUID();
  await sql.query(
    "insert into auth.users(id,email) values($1,'recent@example.test')",
    [id],
  );
  const stale = {
    mode: "test",
    pilot: true,
    trialStart: "2020-01-01T00:00:00Z",
  };
  const quota = async (input: Record<string, unknown>) =>
    (await sql.query("select public.quota_v2($1,$2) value", [id, input]))
      .rows[0].value;
  const reserve = async (
    plan: "free" | "premium",
    resource: "chat" | "transcribe",
  ) =>
    quota({
      ...stale,
      plan,
      rules: quotaRules(plan, {}),
      action: "reserve",
      resource,
      requestId: randomUUID(),
      fingerprint: "a".repeat(64),
    });
  const balance = async (tier: "free" | "premium") =>
    (
      await sql.query(
        "select public.paco_reply_action($1,'balance',$2) value",
        [id, { ...stale, tier }],
      )
    ).rows[0].value;
  const history = async () =>
    (
      await sql.query(
        "select tier,success from billing_private.quota_operations join public.quotas using(id) where user_id=$1 order by tier",
        [id],
      )
    ).rows;

  const old = await reserve("premium", "chat");
  assert.equal(old.tier, "trial");
  await sql.query(
    `insert into public.paco_reply_decisions
       (user_id,practice_day,turn_id,tier,offered,listened_at,outcome,characters)
       values($1,current_date,$2,'free',true,now(),'success',175)`,
    [id, randomUUID()],
  );
  const allowance = await balance("free");
  assert.deepEqual(allowance, {
    tier: "free",
    count: 1,
    characters: 175,
    countLimit: 5,
    characterLimit: 1000,
    start: null,
    end: null,
  });
  await migrate();
  assert.equal((await quota({ ...stale, action: "period" })).tier, "free");
  assert.deepEqual(await reserve("premium", "chat"), { error: "refresh" });
  assert.deepEqual(await balance("free"), allowance);
  assert.deepEqual(await balance("premium"), {});

  // An operation already in flight must settle under its original tier.
  const dictation = await reserve("free", "transcribe");
  assert.equal(dictation.tier, "free");
  for (const { id } of [old, dictation]) {
    const settled = await sql.query(
      "select public.finish_quota_v2($1,true,100,1) ok",
      [id],
    );
    assert.equal(settled.rows[0].ok, true);
  }
  const records = [
    { tier: "free", success: true },
    { tier: "trial", success: true },
  ];
  assert.deepEqual(await history(), records);
  await rollback();
  assert.deepEqual(await history(), records);
  assert.deepEqual(await balance("free"), allowance);
  await migrate();
  assert.equal((await reserve("free", "transcribe")).error, "quota");
  assert.deepEqual(await history(), records);

  // The reprise engine reads the anchor through to_jsonb. Its rollback
  // must recover the exact pre-migration function checked by reprise.
  const engine = "billing_private.quota_engine(uuid,jsonb,timestamptz)";
  const definition = (
    await sql.query("select pg_get_functiondef($1::regprocedure) body", [
      engine,
    ])
  ).rows[0].body;
  await sql.query(
    definition.replace(
      "coalesce(rights.billing_anchor,",
      "coalesce((to_jsonb(rights)->>'billing_anchor')::timestamptz,",
    ),
  );
  await rollback();
  assert.equal((await quota({ ...stale, action: "period" })).tier, "trial");
  await migrate();
  assert.equal((await quota({ ...stale, action: "period" })).tier, "free");
  assert.deepEqual(await history(), records);

  await sql.query(
    `insert into public.entitlements(user_id,status,stripe_mode,current_period_end)
    values($1,'trialing','test',now()+interval '1 day')`,
    [id],
  );
  assert.equal((await quota({ ...stale, action: "period" })).tier, "free");
  await sql.query(
    "update public.entitlements set status='active' where user_id=$1",
    [id],
  );
  assert.deepEqual(await reserve("premium", "chat"), { error: "refresh" });
  await sql.query(
    `update public.entitlements set paid_from=now()-interval '1 minute',
    paid_until=current_period_end,invoice_id='in_test' where user_id=$1`,
    [id],
  );
  assert.equal((await quota({ ...stale, action: "period" })).tier, "premium");
  const paid = await balance("premium");
  assert.equal(paid.countLimit, 200);
  assert.equal(paid.characterLimit, 30000);
  assert.equal(paid.count, 0);
});
