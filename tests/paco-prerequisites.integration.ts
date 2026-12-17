import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { createPacoDatabase } from "./paco-database";

test("Droits historiques et confirmés, repli et restauration sans pertes", async (t) => {
  // Start before main's original Premium migration to exercise real grandfathering.
  const sql = await createPacoDatabase(t, "20261216000700");
  const owner = randomUUID();
  await sql.query("insert into auth.users(id) values($1)", [owner]);
  await sql.query(
    `insert into public.entitlements(user_id,status,current_period_end,customer_id,subscription_id)
      values ($1,'active','2030-07-01Z','cus_legacy','sub_legacy')`,
    [owner],
  );
  async function gatewayHash() {
    return (
      await sql.query(
        "select md5(prosrc) as digest from pg_proc where oid='public.paco_gateway_action(text,text,jsonb)'::regprocedure",
      )
    ).rows[0].digest;
  }
  const mainHash = "82c05ea54e2fc1123158032340f039c2";
  // Exercise the historical rollback against its actual Flash version
  // before migrating the restored data to the per-turn v4 schema.
  const migrations = readdirSync("supabase/migrations")
    .filter(
      (name) => name.endsWith(".sql") && name.slice(0, 14) > "20261216000700",
    )
    .sort();
  const flash = "20261218000400";
  for (const migration of migrations) {
    if (migration.slice(0, 14) > flash) break;
    if (migration === "20261218000100_paco_journal.sql")
      assert.equal(await gatewayHash(), mainHash);
    await sql.query(readFileSync("supabase/migrations/" + migration, "utf8"));
  }
  const withReplies = await gatewayHash();
  assert.equal(withReplies, "2e02056ee59fec0c06858a21ce23335a");
  async function tier(mode = "test") {
    const { rows } = await sql.query(
      "select billing_private.quota_engine($1,$2,'2030-04-04') as grant",
      [owner, { mode, action: "period", pilot: true }],
    );
    return rows[0].grant.tier;
  }
  assert.equal(await tier("live"), "free");
  assert.equal(await tier(), "premium");
  await sql.query("update public.entitlements set paid_until=null");
  assert.equal(await tier(), "free");
  await sql.query(
    "update public.entitlements set status='past_due',pilot=true",
  );
  assert.equal(await tier(), "pilot");
  await sql.query(
    "update public.entitlements set paid_from='2030-03-01',paid_until='2030-06-01',stripe_mode='live'",
  );
  assert.equal(await tier(), "pilot");
  assert.equal(await tier("live"), "premium");
  await sql.query("update public.entitlements set paid_until='2030-04-01'");
  assert.equal(await tier("live"), "pilot");

  async function privileges() {
    const { rows } = await sql.query(`
      select has_function_privilege('service_role','public.reserve_quota(uuid,text,int,int)','execute') as old,
        has_function_privilege('service_role','public.quota_v2(uuid,jsonb)','execute') as quota,
        has_function_privilege('authenticated','public.paco_gateway_action(text,text,jsonb)','execute') as learner,
        has_function_privilege('service_role','public.paco_journal(uuid,text,jsonb)','execute') as journal,
        has_table_privilege('authenticated','public.paco_days','select') as read_days,
        has_table_privilege('authenticated','public.practice_attempts','select') as attempts,
        (select count(*)::int from public.entitlements where pilot) as preserved
    `);
    return rows[0];
  }
  const enabled = {
    old: true,
    quota: true,
    learner: false,
    journal: true,
    read_days: true,
    attempts: true,
    preserved: 1,
  };
  assert.deepEqual(await privileges(), enabled);
  for (const name of [
    "20261218000400_paco_forgotten",
    "20261218000300_paco_replies",
    "20261218000100_paco_journal",
  ]) {
    await sql.query(readFileSync("supabase/rollback/" + name + ".sql", "utf8"));
  }
  assert.equal(await gatewayHash(), mainHash);
  assert.deepEqual(await privileges(), {
    ...enabled,
    journal: false,
    read_days: false,
  });
  await sql.query(
    readFileSync("supabase/rollback/restore_paco_journal.sql", "utf8"),
  );
  await sql.query(
    readFileSync("supabase/migrations/20261218000300_paco_replies.sql", "utf8"),
  );
  await sql.query(
    readFileSync("supabase/rollback/restore_paco_forgotten.sql", "utf8"),
  );
  assert.equal(await gatewayHash(), withReplies);
  assert.deepEqual(await privileges(), enabled);

  for (const migration of migrations) {
    if (migration.slice(0, 14) > flash)
      await sql.query(readFileSync("supabase/migrations/" + migration, "utf8"));
  }
  assert.equal(await gatewayHash(), "74d34675d35c4e2c8717885d269750bd");
  assert.deepEqual(await privileges(), enabled);
  assert.equal(await tier("live"), "pilot");
  assert.equal(
    (
      await sql.query(
        "select public.paco_reply_action($1,'balance',$2) as balance",
        [owner, { mode: "test", tier: "pilot", pilot: true }],
      )
    ).rows[0].balance.characterLimit,
    30000,
  );
});
