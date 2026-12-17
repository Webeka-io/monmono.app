import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import { createServerClient } from "@supabase/ssr";
import { admin } from "@/lib/server";
import { bootstrap } from "@/lib/student-server";
import { GET } from "@/app/api/attempt/route";
import { type Attempt, emptyData } from "@/lib/model";
import { theoryHistory } from "@/lib/coach";

test("Suivi · pagination au-delà de 1 000, dates identiques, droits et totaux", async (t) => {
  const url = "http://127.0.0.1:54321";
  if (
    process.env.VERCEL ||
    process.env.SUPABASE_ENV !== "local" ||
    process.env.NEXT_PUBLIC_SUPABASE_URL !== url
  )
    throw Error("Supabase local requis");
  Object.assign(process.env, { PACO_TRIAL_START: "", PILOT_ENABLED: "true" });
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
  const user_id = created.data.user!.id;
  t.after(async () =>
    assert.ifError((await db.auth.admin.deleteUser(user_id)).error),
  );
  const jar = new Map<string, string>();
  const getAll = () => Array.from(jar, ([name, value]) => ({ name, value }));
  const session = createServerClient(
    url,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll,
        setAll: (cookies) =>
          cookies.forEach(({ name, value }) => jar.set(name, value)),
      },
    },
  );
  const next = createRequire(import.meta.url)("next/headers");
  t.mock.method(next, "cookies", async () => ({ getAll }));
  assert.ifError((await session.auth.signInWithPassword(credentials)).error);
  const data = emptyData();
  data.profile.ready = true;
  assert.ifError((await db.from("profiles").insert({ user_id, data })).error);
  assert.ifError(
    (await db.from("entitlements").upsert({ user_id, pilot: true })).error,
  );
  const created_at = new Date(Date.now() - 60000).toISOString();
  const rows = Array.from({ length: 1002 }, (_, i) => ({
    id: randomUUID(),
    user_id,
    created_at,
    exercise_id: "cycliste",
    version: (i % 2) + 1,
    correct: i % 3 !== 0,
    choice: i % 3 === 0 ? 0 : 1,
  }));
  assert.ifError((await db.from("exercise_attempts").insert(rows)).error);
  const expected = theoryHistory(rows);
  const latest = (await bootstrap()).attempts;
  assert.equal(latest.length, 1);
  assert.equal(latest[0].id, expected.rows[0].id);
  const page = (params = "", id = user_id) =>
    GET(
      new Request("http://127.0.0.1:3000/api/attempt?" + params, {
        headers: { "x-student": id },
      }),
    );
  assert.equal((await page("", randomUUID())).status, 403);
  assert.equal((await page("before=malformed")).status, 400);
  const first = await page();
  assert.equal(first.status, 200);
  assert.match(first.headers.get("cache-control")!, /private.*no-store/);
  const { rows: partial, more } = (await first.json()) as {
    rows: Attempt[];
    more: boolean;
  };
  assert.equal(more, true);
  assert.equal(partial.length, 1000);
  const last = partial.at(-1)!;
  const cursor = new URLSearchParams({
    before: last.created_at,
    id: last.id,
  }).toString();
  const second = await page(cursor);
  assert.equal(second.status, 200);
  const nextPage = await second.json();
  assert.equal(nextPage.more, false);
  const all = [...partial, ...nextPage.rows];
  assert.deepEqual(
    all.map((a) => a.id),
    expected.rows.map((a) => a.id),
  );
  const totals = theoryHistory(all);
  assert.deepEqual(totals.first, expected.first);
  assert.deepEqual(totals.retries, expected.retries);
  assert.ifError(
    (
      await db
        .from("entitlements")
        .update({ pilot: false })
        .eq("user_id", user_id)
    ).error,
  );
  assert.equal((await page(cursor)).status, 403);
  assert.equal((await bootstrap()).attempts.length, 1);
});
