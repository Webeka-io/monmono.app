import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { closeStudioPools } from "@/lib/studio/db";
import { Client } from "pg";

// Use a separate database on the local Supabase cluster. Only this test's
// randomly named database is ever dropped, never the application's database.
export async function createStudioDatabase(
  t: {
    after: (callback: () => Promise<void>) => void;
  },
  allMigrations = false,
) {
  if (
    process.env.VERCEL ||
    process.env.SUPABASE_ENV !== "local" ||
    process.env.NEXT_PUBLIC_SUPABASE_URL !== "http://127.0.0.1:54321"
  ) {
    throw new Error("Supabase local requis pour cette suite.");
  }
  const database = "test_" + randomUUID().replaceAll("-", "");
  const options = {
    host: "127.0.0.1",
    port: 54322,
    user: "postgres",
    password: process.env.LOCAL_DB_PASSWORD ?? "postgres",
  };
  const control = new Client({ ...options, database: "postgres" });
  const previous = process.env.PACO_DATABASE_URL;
  await control.connect();
  try {
    await control.query("create database " + database + " template template0");
  } catch (error) {
    await control.end();
    throw error;
  }
  t.after(async () => {
    await closeStudioPools();
    if (previous === undefined) delete process.env.PACO_DATABASE_URL;
    else process.env.PACO_DATABASE_URL = previous;
    try {
      await control.query("drop database " + database);
    } finally {
      await control.end();
    }
  });
  const sql = new Client({ ...options, database });
  await sql.connect();
  try {
    await sql.query(
      "create schema auth; create table auth.users(id uuid primary key);",
    );
    await control.query("select pg_advisory_lock(9240027,123)");
    if (allMigrations) {
      await sql.query(`
        alter table auth.users add column email text,add column created_at timestamptz default now(),
          add column email_confirmed_at timestamptz default now(),add column is_anonymous boolean default false;
        create function auth.uid() returns uuid language sql as $$select null::uuid$$;
      `);
      for (const migration of readdirSync("supabase/migrations")
        .filter((name) => name.endsWith(".sql"))
        .sort())
        await sql.query(
          readFileSync("supabase/migrations/" + migration, "utf8"),
        );
    } else {
      await sql.query(
        readFileSync("supabase/migrations/20261216000100_studio.sql", "utf8"),
      );
      await sql.query(
        readFileSync("supabase/migrations/20261216000400_weekly.sql", "utf8"),
      );
      await sql.query(
        readFileSync(
          "supabase/migrations/20261216000410_studio_budget.sql",
          "utf8",
        ),
      );
      for (const name of [
        "000500_library",
        "000550_video_progress",
        "000620_studio_modes",
      ])
        await sql.query(
          readFileSync("supabase/migrations/20261216" + name + ".sql", "utf8"),
        );
    }
  } finally {
    await sql.end();
    await control.query("select pg_advisory_unlock(9240027,123)");
  }
  const url = new URL("postgres://postgres@127.0.0.1:54322/" + database);
  url.password = options.password;
  process.env.PACO_DATABASE_URL = url.href;
}
