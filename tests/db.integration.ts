import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { Client } from "pg";
import type { Database } from "../lib/database.types";

process.loadEnvFile(".env.local");
const url = "http://127.0.0.1:54321";
const publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const serviceKey = process.env.SUPABASE_SECRET_KEY;
if (
  process.env.VERCEL ||
  process.env.SUPABASE_ENV !== "local" ||
  process.env.NEXT_PUBLIC_SUPABASE_URL !== url ||
  !publicKey ||
  !serviceKey
)
  throw new Error("Cette suite exige le projet Supabase local de Mon Mono.");

function client(key: string) {
  return createClient<Database>(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

const visitor = client(publicKey);
const admin = client(serviceKey);
const tables = [
  "profiles",
  "conversations",
  "messages",
  "exercise_attempts",
  "entitlements",
  "stripe_events",
  "quotas",
  "product_events",
] as const;

async function student(t: TestContext) {
  const credentials = {
    email: randomUUID() + "@example.test",
    password: randomUUID(),
  };
  const created = await admin.auth.admin.createUser({
    ...credentials,
    email_confirm: true,
  });
  assert.ifError(created.error);
  const id = created.data.user!.id;
  t.after(async () => {
    assert.ifError((await admin.auth.admin.deleteUser(id)).error);
    for (const table of [...tables, ...practiceTables, ...internalTables]) {
      const result = await admin
        .from(table)
        .select("user_id")
        .eq("user_id", id);
      assert.ifError(result.error);
      assert.deepEqual(result.data, [], table + " doit être purgée");
    }
  });
  const db = client(publicKey!);
  const login = await db.auth.signInWithPassword(credentials);
  assert.ifError(login.error);
  assert.equal(login.data.user?.id, id);
  return { id, db };
}

test("Deux sessions Auth locales, un visiteur et l’export limité au propriétaire", async (t) => {
  const a = await student(t);
  const b = await student(t);
  const denied = "42501";
  assert.equal(
    (await visitor.from("profiles").insert({ user_id: a.id })).error?.code,
    denied,
  );
  assert.equal(
    (await b.db.from("profiles").insert({ user_id: a.id })).error?.code,
    denied,
  );

  for (const { id: user_id, db } of [a, b]) {
    const id = randomUUID();
    assert.ifError(
      (
        await db
          .from("profiles")
          .insert({ user_id, data: { lessons: [{ id }] } })
      ).error,
    );
    assert.ifError(
      (await admin.from("conversations").insert({ user_id, id })).error,
    );
    assert.ifError(
      (
        await admin.from("messages").insert({
          user_id,
          conversation_id: id,
          id,
          role: "assistant",
          status: "complete",
          content: "Courage",
        })
      ).error,
    );
    assert.ifError(
      (await admin.from("entitlements").insert({ user_id })).error,
    );
    assert.ifError(
      (
        await admin.from("exercise_attempts").insert({
          user_id,
          id,
          exercise_id: "test",
          version: 1,
          choice: 0,
          correct: true,
        })
      ).error,
    );
    assert.ifError(
      (await admin.from("quotas").insert({ user_id, feature: "audio" })).error,
    );
    const stripe = { id, user_id, event_type: "invoice.paid" };
    assert.ifError((await admin.from("stripe_events").insert(stripe)).error);
    assert.equal(
      (await admin.from("stripe_events").insert(stripe)).error?.code,
      "23505",
    );
    const event = { user_id, event: "debrief", ref: id };
    assert.ifError((await admin.from("product_events").insert(event)).error);
    assert.equal(
      (await admin.from("product_events").insert(event)).error?.code,
      "23505",
    );
  }
  for (const table of tables) {
    assert.equal(
      (await visitor.from(table).select("*")).error?.code,
      denied,
      table,
    );
    for (const { id, db } of [a, b]) {
      // Même une requête d'export sans filtre ne doit retourner que sa ligne.
      const result = await db.from(table).select("*");
      assert.ifError(result.error);
      assert.deepEqual(
        result.data?.map((row) => row.user_id),
        [id],
        table,
      );
    }
    assert.equal(
      (await b.db.from(table).delete().eq("user_id", a.id)).error?.code,
      denied,
      table,
    );
    if (table !== "profiles") {
      assert.equal(
        (await a.db.from(table).update({ user_id: b.id }).eq("user_id", a.id))
          .error?.code,
        denied,
        table,
      );
    }
  }

  const other = await b.db
    .from("profiles")
    .update({ data: {}, revision: 2 })
    .eq("user_id", a.id)
    .select();
  assert.ifError(other.error);
  assert.deepEqual(other.data, []);
  const transfer = await a.db
    .from("profiles")
    .update({ user_id: randomUUID(), revision: 2 })
    .eq("user_id", a.id);
  assert.equal(transfer.error?.code, denied);
  const erase = () =>
    a.db
      .from("profiles")
      .update({ data: { lessons: [] }, revision: 2 })
      .eq("user_id", a.id)
      .eq("revision", 1)
      .select("data");
  const results = await Promise.all([erase(), erase()]);
  for (const result of results) assert.ifError(result.error);
  assert.deepEqual(
    results.flatMap((result) => result.data),
    [{ data: { lessons: [] } }],
  );

  const conversation = await a.db.from("conversations").select("id").single();
  assert.ifError(conversation.error);
  const crossOwner = {
    user_id: b.id,
    conversation_id: conversation.data!.id,
    id: randomUUID(),
    content: "test",
    role: "assistant",
    status: "complete",
  };
  assert.equal(
    (await b.db.from("messages").insert(crossOwner)).error?.code,
    denied,
  );
  assert.equal(
    (await admin.from("messages").insert(crossOwner)).error?.code,
    "23503",
  );
  const grant = { user_id: b.id, pilot: true, status: "active" };
  assert.equal(
    (await b.db.from("entitlements").insert(grant)).error?.code,
    denied,
  );
  assert.equal(
    (await b.db.from("entitlements").update(grant).eq("user_id", b.id)).error
      ?.code,
    denied,
  );
  assert.equal(
    (
      await b.db
        .from("exercise_attempts")
        .update({ correct: false })
        .eq("user_id", b.id)
    ).error?.code,
    denied,
  );
  assert.equal(
    (
      await b.db.rpc("reserve_quota", {
        p_user_id: b.id,
        p_feature: "chat",
        p_limit: 100,
        p_rate: 100,
      })
    ).error?.code,
    denied,
  );
  assert.equal(
    (await b.db.rpc("finish_quota", { p_id: randomUUID(), p_success: false }))
      .error?.code,
    denied,
  );
});

test("Réservations concurrentes, libération, expiration et limite de fréquence", async (t) => {
  const { id } = await student(t);
  async function reserve(feature = "analysis", rate = 10) {
    const result = await admin.rpc("reserve_quota", {
      p_user_id: id,
      p_feature: feature,
      p_limit: 1,
      p_rate: rate,
    });
    assert.ifError(result.error);
    return result.data;
  }
  const slots = (await Promise.all([reserve(), reserve(), reserve()])).filter(
    Boolean,
  );
  assert.equal(slots.length, 1);
  assert.ifError(
    (await admin.rpc("finish_quota", { p_id: slots[0]!, p_success: false }))
      .error,
  );
  assert.equal(await reserve("analysis", 1), null);
  const slot = await reserve();
  assert.ok(slot);
  assert.ifError(
    (
      await admin.rpc("finish_quota", {
        p_id: slot,
        p_success: true,
        p_duration_ms: 940,
        p_units: 120,
      })
    ).error,
  );
  assert.ifError(
    (await admin.rpc("finish_quota", { p_id: slot, p_success: false })).error,
  );
  assert.equal(await reserve(), null);
  const usage = await admin
    .from("quotas")
    .select("success,duration_ms,units")
    .eq("id", slot)
    .single();
  assert.ifError(usage.error);
  assert.deepEqual(usage.data, { success: true, duration_ms: 940, units: 120 });
  const old = await reserve("chat");
  assert.ok(old);
  assert.equal(await reserve("chat"), null);
  const created_at = new Date(Date.now() - 11 * 60_000).toISOString();
  assert.ifError(
    (await admin.from("quotas").update({ created_at }).eq("id", old)).error,
  );
  assert.ok(await reserve("chat"));
});

test("Mesure du pilote sans double compte ni déduction d’abandon", async (t) => {
  const a = await student(t);
  const b = await student(t);
  const db = new Client({
    host: "127.0.0.1",
    port: 54322,
    user: "postgres",
    database: "postgres",
    password: process.env.LOCAL_DB_PASSWORD ?? "postgres",
  });
  await db.connect();
  try {
    await db.query("begin");
    const sql = readFileSync("supabase/cohorte_pilote.sql", "utf8");
    const before = (await db.query(sql)).rows;
    await db.query(
      "insert into public.entitlements(user_id,pilot) values ($1,true),($2,true)",
      [a.id, b.id],
    );
    await db.query(
      "update public.entitlements set pilot_since = now()-interval '40 days' where user_id in ($1,$2)",
      [a.id, b.id],
    );
    for (const id of [a.id, b.id]) {
      await db.query(
        `insert into public.profiles(user_id,data) values ($1,'{"profile":{"analytics":true}}')`,
        [id],
      );
      await db.query(
        `insert into public.product_events(user_id,event,ref,created_at)
        select $1, event, gen_random_uuid(), now() - interval '39 days'
          from unnest(array['onboarding','debrief','preparation','preparation','recommended']) event`,
        [id],
      );
    }
    await db.query(
      `insert into public.product_events(user_id,event,ref,created_at) values
      ($1,'debrief',gen_random_uuid(),now()-interval '25 days'),
      ($2,'debrief',gen_random_uuid(),now())`,
      [a.id, b.id],
    );
    const after = (await db.query(sql)).rows;
    assert.equal(after.length, 8);
    const historical = after.filter((row) => !row.indicateur.includes("V2"));
    assert.equal(historical.length, 6);
    for (const row of historical) {
      const base = before.find((b) => b.indicateur === row.indicateur);
      assert.equal(row.denominateur - base.denominateur, 2);
      assert.equal(
        row.numerateur - base.numerateur,
        row.indicateur.toLowerCase().includes("deuxième") ? 1 : 2,
      );
    }
    await db.query(
      `update public.profiles set revision=revision+1, data='{"profile":{"analytics":false}}' where user_id=$1`,
      [b.id],
    );
    const optedOut = (await db.query(sql)).rows;
    for (const row of optedOut.filter(
      (row) => !row.indicateur.includes("V2"),
    )) {
      const base = before.find((b) => b.indicateur === row.indicateur);
      assert.equal(row.denominateur - base.denominateur, 1);
      assert.equal(
        row.numerateur - base.numerateur,
        row.indicateur.startsWith("Sans") ? 0 : 1,
      );
    }
  } finally {
    await db.query("rollback");
    await db.end();
  }
});

test("Stripe de test, webhook concurrent et livraison tardive", async (t) => {
  const { id: user_id, db } = await student(t);
  const event = {
    p_id: randomUUID(),
    p_customer: randomUUID(),
    p_subscription: randomUUID(),
    p_status: "active",
    p_end: "2030-10-15T00:00:00Z",
    p_type: "invoice.paid",
    p_revision: 0,
  };
  async function sync(
    args: Database["public"]["Functions"]["sync_billing"]["Args"],
  ) {
    const response = await admin.rpc("sync_billing", args);
    assert.ifError(response.error);
    return response.data;
  }
  assert.equal((await db.rpc("sync_billing", event)).error?.code, "42501");
  assert.equal(await sync(event), "unknown");
  const account = { user_id, customer_id: event.p_customer };
  assert.ifError((await admin.from("entitlements").insert(account)).error);

  // Deux requêtes identiques se disputent le même reçu.
  const concurrent = await Promise.all([sync(event), sync(event)]);
  assert.deepEqual(concurrent.sort(), ["duplicate", "saved"]);
  const changed = {
    ...event,
    p_id: randomUUID(),
    p_type: "invoice.payment_failed",
    p_status: "past_due",
  };
  assert.equal(await sync(changed), "conflict");
  assert.equal(await sync({ ...changed, p_revision: 1 }), "saved");
  assert.equal(await sync(event), "duplicate");
  const result = await db
    .from("entitlements")
    .select("sync_revision,status")
    .single();
  assert.ifError(result.error);
  assert.deepEqual(result.data, { sync_revision: 2, status: "past_due" });
  const events = await db.from("stripe_events").select("event_type");
  assert.ifError(events.error);
  assert.deepEqual(events.data?.map((e) => e.event_type).sort(), [
    "invoice.paid",
    "invoice.payment_failed",
  ]);
});

const practiceTables = [
  "practice_sessions",
  "practice_attempts",
  "practice_preferences",
  "practice_reminders",
  "practice_quality",
] as const;
const internalTables = ["practice_requests", "practice_oral_locks"] as const;
type PracticeInput = import("../lib/v2/store").PracticeInput;
type Json = import("../lib/database.types").Json;

function practice(userId: string, input: PracticeInput, measure = true) {
  return admin.rpc("write_practice", {
    p_command: input as Json,
    p_user: userId,
    p_measure: measure,
  });
}
function question(correct: boolean | null, assisted = false): PracticeInput {
  const requestId = randomUUID();
  return {
    requestId,
    review: true,
    attempt: {
      id: requestId,
      kind: "programme",
      sessionId: null,
      itemId: "mm-c2-6-s2",
      version: "2.0.0",
      objectiveId: "C2.6",
      correct,
      assisted,
      details: { choice: 1 },
    },
  };
}

test("V2 • deux comptes et un visiteur, oral masqué, clé étrangère et clôture atomique", async (t) => {
  const a = await student(t);
  const b = await student(t);
  const user_id = a.id;
  assert.ifError(
    (
      await a.db
        .from("profiles")
        .insert({ user_id, data: { profile: { analytics: true } } })
    ).error,
  );
  assert.ifError(
    (await admin.from("entitlements").insert({ user_id, pilot: true })).error,
  );
  const session = {
    id: randomUUID(),
    kind: "oral" as const,
    revision: 0,
    complete: false,
    state: { mode: "exam", numero: "00", index: 0 },
  };
  const start = { requestId: randomUUID(), session };
  const calls = await Promise.all([
    practice(user_id, start),
    practice(user_id, start),
  ]);
  for (const result of calls) assert.ifError(result.error);
  assert.deepEqual(
    calls.map((r) => (r.data as { duplicate: boolean }).duplicate).sort(),
    [false, true],
  );
  assert.equal((await practice(b.id, start)).error?.code, "23505");
  const stolen = {
    requestId: randomUUID(),
    session: { ...session, revision: 1 },
  };
  assert.equal((await practice(b.id, stolen)).error?.code, "PT409");
  const response = question(false);
  response.attempt = {
    ...response.attempt!,
    kind: "oral",
    sessionId: session.id,
    itemId: "vs01",
    objectiveId: null,
    details: { recognized: ["c1"], missing: ["c2"] },
  };
  response.session = {
    ...session,
    revision: 1,
    state: { mode: "exam", numero: "00", index: 1 },
  };
  assert.equal(
    (
      await admin.from("practice_attempts").insert({
        user_id: b.id,
        kind: "oral",
        id: randomUUID(),
        session_id: session.id,
        item_id: "vs01",
        version: "2.0.0",
        assisted: false,
        correct: true,
        review: true,
        details: {},
      })
    ).error?.code,
    "23503",
  );
  for (const client of [visitor, a.db, b.db]) {
    const target = { p_user: user_id };
    assert.equal(
      (
        await client.rpc("write_practice", {
          ...target,
          p_command: response as Json,
          p_measure: true,
        })
      ).error?.code,
      "42501",
    );
    assert.equal(
      (await client.rpc("set_practice_days", { ...target, p_days: [1] })).error
        ?.code,
      "42501",
    );
    assert.equal(
      (await client.rpc("forget_practice", target)).error?.code,
      "42501",
    );
    assert.equal(
      (
        await client.rpc("lock_practice_oral", {
          ...target,
          p_session: session.id,
          p_request: randomUUID(),
          p_revision: 1,
        })
      ).error?.code,
      "42501",
    );
    for (const table of internalTables) {
      assert.equal((await client.from(table).select("*")).error?.code, "42501");
    }
    for (const table of practiceTables) {
      assert.equal(
        (await client.from(table).delete().eq("user_id", user_id)).error?.code,
        "42501",
      );
      assert.equal(
        (
          await client
            .from(table)
            .update({ user_id: b.id })
            .eq("user_id", user_id)
        ).error?.code,
        "42501",
      );
    }
    assert.equal(
      (
        await client
          .from("practice_attempts")
          .update({ correct: true })
          .eq("user_id", user_id)
      ).error?.code,
      "42501",
    );
  }
  for (const table of practiceTables)
    assert.equal((await visitor.from(table).select("*")).error?.code, "42501");
  const updated = await practice(user_id, response);
  assert.ifError(updated.error);
  assert.deepEqual(updated.data, { revision: 2, duplicate: false });
  assert.deepEqual((await practice(user_id, response)).data, {
    revision: 2,
    duplicate: true,
  });
  assert.equal(
    (
      await practice(user_id, {
        ...response,
        attempt: { ...response.attempt!, correct: true },
      })
    ).error?.code,
    "PT409",
  );
  assert.equal(
    (
      await admin
        .from("practice_attempts")
        .update({ correct: true })
        .eq("id", response.requestId)
    ).error?.code,
    "42501",
  );
  for (const table of practiceTables) {
    const hidden = await a.db.from(table).select("*");
    assert.ifError(hidden.error);
    assert.deepEqual(
      hidden.data,
      [],
      table + " doit rester masquée tant que la série est en cours",
    );
  }
  const finish = {
    requestId: randomUUID(),
    session: {
      ...session,
      revision: 2,
      complete: true,
      state: { mode: "exam", numero: "00", index: 2 },
    },
  };
  const race = await Promise.all([
    practice(user_id, finish),
    practice(user_id, { ...finish, requestId: randomUUID() }),
  ]);
  assert.equal(race.filter((r) => r.error?.code === "PT409").length, 1);
  assert.deepEqual(race.find((r) => !r.error)?.data, {
    revision: 3,
    duplicate: false,
  });
  assert.ifError(
    (
      await admin.rpc("set_practice_days", {
        p_user: user_id,
        p_days: [2, 4, 8],
      })
    ).error,
  );
  for (const table of practiceTables) {
    const own = await a.db.from(table).select("user_id");
    assert.ifError(own.error);
    assert.deepEqual(own.data, [{ user_id }], table);
    const foreign = await b.db.from(table).select("*");
    assert.ifError(foreign.error);
    assert.deepEqual(foreign.data, []);
  }
  assert.equal(
    (
      await practice(user_id, {
        ...stolen,
        session: { ...session, revision: 3 },
      })
    ).error?.code,
    "PT409",
  );
  assert.ifError((await practice(b.id, question(false))).error);
  assert.ifError(
    (await admin.rpc("forget_practice", { p_user: user_id })).error,
  );
  for (const table of [...practiceTables, ...internalTables]) {
    const rows = await admin
      .from(table)
      .select("user_id")
      .eq("user_id", user_id);
    assert.ifError(rows.error);
    assert.deepEqual(rows.data, []);
  }
  assert.deepEqual(
    (await b.db.from("practice_attempts").select("user_id")).data,
    [{ user_id: b.id }],
  );
  assert.deepEqual((await a.db.from("profiles").select("user_id")).data, [
    { user_id },
  ]);
});

test("V2 • verrou oral, coupure, reprise manuelle et refus de double facturation", async (t) => {
  const { id: user_id } = await student(t);
  const session = {
    id: randomUUID(),
    kind: "oral" as const,
    complete: false,
    revision: 0,
    state: { numero: "09" },
  };
  assert.ifError(
    (await practice(user_id, { requestId: randomUUID(), session })).error,
  );
  const reserve = (revision: number, requestId: string) =>
    admin.rpc("lock_practice_oral", {
      p_user: user_id,
      p_session: session.id,
      p_revision: revision,
      p_request: requestId,
    });
  const requestId = randomUUID();
  const reserved = await Promise.all([
    reserve(1, requestId),
    reserve(1, requestId),
  ]);
  for (const r of reserved) assert.ifError(r.error);
  const leases = reserved.map((r) => r.data).filter(Boolean);
  assert.equal(leases.length, 1);
  const move = { requestId, session: { ...session, revision: 1 } };
  assert.equal((await practice(user_id, move)).error?.code, "PT409");
  assert.equal(
    (await practice(user_id, { ...move, lease: randomUUID() })).error?.code,
    "PT409",
  );
  assert.ifError(
    (await practice(user_id, { ...move, lease: leases[0]! })).error,
  );
  assert.deepEqual((await practice(user_id, move)).data, {
    revision: 2,
    duplicate: true,
  });
  assert.equal((await reserve(1, randomUUID())).data, null);
  assert.equal((await reserve(2, requestId)).data, null);
  const interrupted = randomUUID();
  const lease = await reserve(2, interrupted);
  assert.ok(lease.data);
  assert.ifError(
    (
      await admin
        .from("practice_oral_locks")
        .update({ expires_at: "1970-01-01T00:00:00Z" })
        .eq("user_id", user_id)
        .eq("lease", lease.data)
    ).error,
  );
  assert.equal((await reserve(2, randomUUID())).data, null);
  const fallback = {
    requestId: interrupted,
    session: { ...session, revision: 2 },
  };
  assert.equal(
    (await practice(user_id, { ...fallback, lease: lease.data })).error?.code,
    "PT409",
  );
  assert.ifError((await practice(user_id, fallback)).error);
});

function dayPlus(day: string, n: number) {
  const date = new Date(day + "T12:00:00Z");
  date.setUTCDate(date.getUTCDate() + n);
  return date.toISOString().slice(0, 10);
}

test("V2 • erreur, rappels de Paris J+1/3/7/14, aide et réglages", async (t) => {
  const { id: user_id, db } = await student(t);
  async function remind() {
    const row = await db.from("practice_reminders").select("*").maybeSingle();
    assert.ifError(row.error);
    return row.data;
  }
  async function answer(correct: boolean | null, assisted = false) {
    const result = await practice(user_id, question(correct, assisted));
    assert.ifError(result.error);
  }
  await answer(null);
  await answer(true);
  assert.equal(await remind(), null);
  const wrong = question(false);
  assert.ifError((await practice(user_id, wrong)).error);
  const first = (await remind())!;
  const paris = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Paris",
  }).format(new Date());
  assert.equal(first.last_day, paris);
  assert.equal(first.due, dayPlus(paris, 1));
  assert.equal(first.level, 0);
  await answer(true);
  assert.deepEqual(await remind(), first);
  async function due() {
    // Avance l'échéance du seul compte temporaire pour le test de chaque palier.
    assert.ifError(
      (
        await admin
          .from("practice_reminders")
          .update({ last_day: dayPlus(paris, -1), due: paris })
          .eq("user_id", user_id)
      ).error,
    );
  }
  for (const [level, days] of [
    [1, 2],
    [2, 4],
    [3, 7],
  ]) {
    await due();
    await answer(true, true);
    assert.equal((await remind())?.level, level - 1);
    await Promise.all([answer(true), answer(true)]);
    const reminder = await remind();
    assert.equal(reminder?.level, level);
    assert.equal(reminder?.due, dayPlus(paris, days));
  }
  await due();
  await answer(true);
  assert.equal(await remind(), null);
  assert.deepEqual((await practice(user_id, wrong)).data, {
    revision: null,
    duplicate: true,
  });
  assert.equal(await remind(), null);
  await answer(false);
  await due();
  await answer(true);
  assert.equal((await remind())?.level, 1);
  await answer(false, true);
  assert.equal((await remind())?.level, 0);
  assert.equal((await remind())?.due, dayPlus(paris, 1));
  const setDays = (p_days: number[]) =>
    admin.rpc("set_practice_days", { p_user: user_id, p_days });
  for (const invalid of [[-1], [0], [3, 3], [3, 2], [1, 2, 3, 4, 5], [366]]) {
    assert.equal((await setDays(invalid)).error?.code, "23514");
  }
  assert.ifError((await setDays([2, 4, 6])).error);
  assert.equal((await remind())?.due, dayPlus(paris, 2));
  assert.ifError((await setDays([])).error);
  assert.deepEqual(
    (await db.from("practice_preferences").select("days").single()).data,
    { days: [] },
  );
  assert.ok(await remind(), "Désactiver les rappels conserve l'historique");
});

test("V2 • rapport pilote, une erreur revue deux fois, aide, dédoublonnage et retrait", async (t) => {
  const { id: user_id, db } = await student(t);
  const event = (answer: boolean, assisted = false) =>
    question(answer, assisted);
  const profile = (analytics: boolean) => ({ profile: { analytics } });
  assert.ifError(
    (await db.from("profiles").insert({ user_id, data: profile(false) })).error,
  );
  assert.ifError(
    (await admin.from("entitlements").insert({ user_id, pilot: true })).error,
  );
  assert.ifError((await practice(user_id, event(false))).error);
  assert.ifError(
    (
      await db
        .from("profiles")
        .update({ revision: 2, data: profile(true) })
        .eq("user_id", user_id)
    ).error,
  );
  assert.ifError((await practice(user_id, event(true), false)).error);
  const wrong = { ...event(false), recommended: true };
  const retry = event(true, true);
  for (const input of [wrong, retry, retry, event(true), question(null)])
    assert.ifError((await practice(user_id, input)).error);

  const measured = await db.from("practice_quality").select("id,review_of");
  assert.ifError(measured.error);
  assert.equal(measured.data?.length, 3);
  assert.equal(
    measured.data?.filter((e) => e.review_of === wrong.requestId).length,
    2,
  );
  const sql = readFileSync("supabase/cohorte_pilote.sql", "utf8");
  const pg = new Client({
    host: "127.0.0.1",
    port: 54322,
    user: "postgres",
    database: "postgres",
    password: process.env.LOCAL_DB_PASSWORD ?? "postgres",
  });
  await pg.connect();
  try {
    await pg.query("begin");
    const baseline = (await pg.query(sql)).rows;
    await pg.query(
      "update public.entitlements set pilot_since=now()-interval '40 days' where user_id=$1",
      [user_id],
    );
    await pg.query(
      "update public.practice_attempts set created_at=created_at-interval '39 days' where user_id=$1",
      [user_id],
    );
    const measured = (await pg.query(sql)).rows;
    function variation(label: string) {
      const row = measured.find((r) => r.indicateur === label);
      const base = baseline.find((r) => r.indicateur === label);
      return [
        row.numerateur - base.numerateur,
        row.denominateur - base.denominateur,
      ];
    }
    assert.deepEqual(variation("Exercice recommandé terminé"), [1, 1]);
    assert.deepEqual(variation("Erreurs V2 revues"), [1, 1]);
    assert.deepEqual(variation("Réponses V2 sans aide"), [2, 3]);
  } finally {
    await pg.query("rollback");
    await pg.end();
  }
  assert.ifError(
    (
      await db
        .from("profiles")
        .update({ revision: 3, data: profile(false) })
        .eq("user_id", user_id)
    ).error,
  );
  assert.ifError(
    (
      await db
        .from("profiles")
        .update({ revision: 4, data: profile(true) })
        .eq("user_id", user_id)
    ).error,
  );
  assert.deepEqual(
    (await admin.from("practice_quality").select("*").eq("user_id", user_id))
      .data,
    [],
  );
  assert.equal(
    (await db.from("practice_attempts").select("id")).data?.length,
    6,
  );
});

test("V2 • UUID du débrief et de l’audio, quota partagé V1 et rejouabilité après échec", async (t) => {
  const { DuplicateUsage, reserveUsage } = await import("../lib/access");
  const a = await student(t);
  const b = await student(t);
  const id = randomUUID();
  const params = {
    p_user_id: a.id,
    p_feature: "analysis",
    p_limit: 1,
    p_rate: 10,
  };
  const keyed = { ...params, p_request_id: id };
  for (const client of [visitor, a.db, b.db]) {
    assert.equal(
      (await client.rpc("reserve_identified_quota", keyed)).error?.code,
      "42501",
    );
  }
  const simultaneous = await Promise.all(
    Array.from({ length: 3 }, () =>
      admin.rpc("reserve_identified_quota", keyed),
    ),
  );
  assert.equal(simultaneous.filter((r) => r.error?.code === "PT409").length, 2);
  const first = simultaneous.find((r) => r.data)?.data;
  assert.ok(first);
  assert.equal((await admin.rpc("reserve_quota", params)).data, null);
  assert.equal(
    (
      await admin.rpc("reserve_identified_quota", {
        ...keyed,
        p_request_id: randomUUID(),
      })
    ).data,
    null,
  );
  assert.ifError(
    (await admin.rpc("finish_quota", { p_id: first, p_success: false })).error,
  );
  const again = await admin.rpc("reserve_identified_quota", keyed);
  assert.ok(again.data);
  assert.ifError(
    (await admin.rpc("finish_quota", { p_id: again.data, p_success: true }))
      .error,
  );
  assert.equal(
    (await admin.rpc("reserve_identified_quota", keyed)).error?.code,
    "PT409",
  );
  assert.ok(
    (await admin.rpc("reserve_identified_quota", { ...keyed, p_user_id: b.id }))
      .data,
  );
  // Les tests d’intégration n’utilisent ni modèle ni fichier. Le crédit
  // mentionné ici est une réservation technique locale pour cet UUID.
  // L'élévation de forfait est refusée, même avec une clé d'opération valide.
  await assert.rejects(reserveUsage(a.id, "pilot", "transcribe", id), {
    status: 403,
  });
  for (const client of [visitor, a.db, b.db]) {
    assert.equal(
      (
        await client.rpc("quota_v2", {
          p_user: a.id,
          p_input: { action: "read" },
        })
      ).error?.code,
      "42501",
    );
    assert.equal(
      (
        await client.rpc("finish_quota_v2", {
          p_id: first,
          p_success: true,
          p_duration_ms: 0,
          p_units: 0,
        })
      ).error?.code,
      "42501",
    );
  }
  const audio = await reserveUsage(a.id, "free", "transcribe", id);
  await assert.rejects(
    reserveUsage(a.id, "free", "transcribe", id),
    DuplicateUsage,
  );
  await audio.commit(2);
  await assert.rejects(
    reserveUsage(a.id, "free", "transcribe", id),
    DuplicateUsage,
  );
  assert.deepEqual(
    (await a.db.from("quotas").select("units").eq("feature", "audio")).data,
    [{ units: 2 }],
  );
});
