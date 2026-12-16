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
    for (const table of tables) {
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
    assert.equal(after.length, 6);
    for (const row of after) {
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
    for (const row of optedOut) {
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
