import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import type { TestContext } from "node:test";
import { Client } from "pg";

// Use actual PostgreSQL roles, RLS and migrations in a new local database.
// Only Auth's user fields and JWT subject function are fixtures here.
export async function createPacoDatabase(
  t: TestContext,
  through = "99999999999999",
) {
  if (
    process.env.VERCEL ||
    process.env.SUPABASE_ENV !== "local" ||
    process.env.NEXT_PUBLIC_SUPABASE_URL !== "http://127.0.0.1:54321"
  )
    throw Error("Supabase local requis pour cette suite.");
  const database = "test_" + randomUUID().replaceAll("-", "");
  const options = {
    host: "127.0.0.1",
    port: 54322,
    user: "postgres",
    password: process.env.LOCAL_DB_PASSWORD ?? "postgres",
  };
  const control = new Client({ ...options, database: "postgres" });
  await control.connect();
  try {
    await control.query("create database " + database + " template template0");
  } catch (error) {
    await control.end();
    throw error;
  }
  const sql = new Client({ ...options, database });
  t.after(async () => {
    try {
      await sql.end();
      await control.query("drop database " + database);
    } finally {
      await control.end();
    }
  });
  await sql.connect();
  await sql.query(`
    create schema auth;
    create table auth.users(
      id uuid primary key, email text, created_at timestamptz default now(),
      email_confirmed_at timestamptz default now(), is_anonymous boolean default false
    );
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    grant usage on schema auth to authenticated, service_role;
  `);
  // The Studio migration creates cluster-wide roles shared with its test suite.
  await control.query("select pg_advisory_lock(9240027,123)");
  try {
    const path = "supabase/migrations";
    for (const migration of readdirSync(path).sort()) {
      if (migration.endsWith(".sql") && migration.slice(0, 14) <= through)
        await sql.query(readFileSync(path + "/" + migration, "utf8"));
    }
  } finally {
    await control.query("select pg_advisory_unlock(9240027,123)");
  }
  return sql;
}
