import { readFileSync } from "node:fs";
import type { Client } from "pg";

// Fixtures run only in createStudioDatabase’s temporary database.
export async function prepareJournal(db: Client) {
  const name = (await db.query("select current_database() as name")).rows[0]
    .name;
  if (!/^test_[a-f0-9]{32}$/.test(name))
    throw new Error("Base de test requise");
  await db.query(`alter table auth.users add column created_at timestamptz not null default now(), add column email_confirmed_at timestamptz default now(),add column deleted_at timestamptz,add column is_anonymous boolean not null default false;
      create table public.exercise_attempts(user_id uuid,created_at timestamptz);
      create table public.practice_attempts(user_id uuid,created_at timestamptz,kind text);
      create table public.product_events(user_id uuid,created_at timestamptz,event text);
      create table public.quotas(user_id uuid,created_at timestamptz,success boolean)`);
  await db.query(
    readFileSync("supabase/migrations/20261217000500_rentabilite.sql", "utf8"),
  );
}
