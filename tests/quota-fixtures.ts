import { readFileSync } from "node:fs";
import type { Pool } from "pg";

// Only for the disposable database created by createStudioDatabase.
const migrate = (sql: Pool, name: string) =>
  sql.query(readFileSync("supabase/migrations/" + name + ".sql", "utf8"));

export async function prepareQuotas(sql: Pool) {
  const { rows } = await sql.query("select current_database() name");
  if (!/^test_[0-9a-f]{32}$/.test(rows[0].name))
    throw Error("Base de test jetable requise.");
  await sql.query(`
      alter table auth.users add column email text,add column created_at timestamptz default now(),
        add column email_confirmed_at timestamptz default now(), add column is_anonymous boolean default false;
      create function auth.uid() returns uuid language sql as $$select null::uuid$$;
    `);
  for (const name of [
    "20260702000100_coach",
    "20260702000200_billing_sync",
    "20261216000300_usage_requests",
    "20261216000700_voice",
    "20261216000800_premium",
  ])
    await migrate(sql, name);
}

export async function migrateQuotas(sql: Pool) {
  await migrate(sql, "20261217000100_stripe_terms");
  await migrate(sql, "20261217000200_quotas");
}
