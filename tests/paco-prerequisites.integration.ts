import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { createPacoDatabase } from "./paco-database";

test("Droits historiques et confirmés, repli et restauration sans pertes", async (t) => {
  const sql = await createPacoDatabase(t);
  const owner = randomUUID();
  await sql.query("insert into auth.users(id) values($1)", [owner]);
  await sql.query(
    "insert into public.entitlements(user_id,status,current_period_end) values ($1,'active','2030-07-01Z')",
    [owner],
  );
  async function tier(mode = "test", legacyBilling = false) {
    const { rows } = await sql.query(
      "select billing_private.quota_engine($1,$2,'2030-04-04') as grant",
      [owner, { mode, legacyBilling, action: "period", pilot: true }],
    );
    return rows[0].grant.tier;
  }
  assert.equal(await tier(), "free");
  assert.equal(await tier("live", true), "free");
  assert.equal(await tier("test", true), "premium");
  await sql.query(
    "update public.entitlements set status='past_due',pilot=true",
  );
  assert.equal(await tier("test", true), "pilot");
  await sql.query(
    "update public.entitlements set paid_from='2030-03-01',paid_until='2030-06-01',stripe_mode='live'",
  );
  assert.equal(await tier("test", true), "pilot");
  assert.equal(await tier("live"), "premium");
  await sql.query("update public.entitlements set paid_until='2030-04-01'");
  assert.equal(await tier("live"), "pilot");

  async function privileges() {
    const { rows } = await sql.query(`
      select has_function_privilege('service_role','public.reserve_quota(uuid,text,int,int)','execute') as old,
        has_function_privilege('service_role','public.quota_v2(uuid,jsonb)','execute') as quota,
        has_function_privilege('authenticated','public.paco_gateway_action(text,text,jsonb)','execute') as learner,
        has_column_privilege('service_role','public.practice_quality','review_of','update') as quality,
        has_table_privilege('authenticated','public.practice_attempts','select') as attempts,
        (select count(*)::int from public.entitlements where pilot) as preserved
    `);
    return rows[0];
  }
  const enabled = {
    old: true,
    quota: true,
    learner: false,
    quality: true,
    attempts: true,
    preserved: 1,
  };
  assert.deepEqual(await privileges(), enabled);
  await sql.query(
    readFileSync("supabase/rollback/20261218000300_paco_replies.sql", "utf8"),
  );
  await sql.query(
    readFileSync("supabase/rollback/20261218000100_paco_journal.sql", "utf8"),
  );
  await sql.query(
    readFileSync(
      "supabase/rollback/20261217135634_coach_prerequisites.sql",
      "utf8",
    ),
  );
  assert.deepEqual(await privileges(), {
    ...enabled,
    quota: false,
    quality: false,
    attempts: false,
  });
  await sql.query(
    readFileSync("supabase/rollback/restore_coach_prerequisites.sql", "utf8"),
  );
  await sql.query(
    readFileSync("supabase/rollback/restore_paco_journal.sql", "utf8"),
  );
  await sql.query(
    readFileSync("supabase/migrations/20261218000300_paco_replies.sql", "utf8"),
  );
  assert.deepEqual(await privileges(), enabled);
});
