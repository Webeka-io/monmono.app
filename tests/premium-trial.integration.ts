import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { createServerClient } from "@supabase/ssr";
import { Client } from "pg";
import { admin } from "@/lib/server";
import { getPlan, planWithPeriod, studentAccess } from "@/lib/access";
import { offer } from "@/lib/billing/offer";
import { permissions } from "@/lib/billing/policy";
import { voiceCredit } from "@/lib/vocal/credit";
import type { Database } from "@/lib/database.types";

test("Découverte Premium · vrai compte Supabase local, examen et dictée, mêmes deux minutes à vie, retour gratuit sans facture", async (t) => {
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
  const user = created.data.user!;
  const id = user.id;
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
  assert.equal(plan, "premium");
  assert.ok(
    permissions(plan).exam &&
      permissions(plan).voice &&
      permissions(plan).fullHistory,
  );
  assert.equal(
    billing.trialUntil,
    new Date(Date.parse(user.created_at) + 7 * 86400000).toISOString(),
  );
  assert.equal(
    billing.active || billing.subscribed || billing.checkout || billing.pilot,
    false,
  );
  assert.deepEqual(await planWithPeriod(id), { plan: "free", paid: null });
  const credit = await voiceCredit(id);
  assert.deepEqual(credit, { plan: "free", limit: 120 });
  await assert.rejects(getPlan(randomUUID()), { status: 503 });

  // Exercise expiration without moving Supabase's clock or changing any other
  // account. Backdate only the synthetic account created in this process.
  const sql = new Client({
    host: "127.0.0.1",
    port: 54322,
    user: "postgres",
    database: "postgres",
    password: process.env.LOCAL_DB_PASSWORD ?? "postgres",
  });
  await sql.connect();
  try {
    assert.equal(
      (
        await sql.query(
          "update auth.users set created_at=created_at-interval '7 days' where id=$1 and email=$2",
          [id, credentials.email],
        )
      ).rowCount,
      1,
    );
  } finally {
    await sql.end();
  }
  assert.ifError(
    (
      await session.auth.updateUser({
        data: { created_at: user.created_at, trialUntil: billing.trialUntil },
      })
    ).error,
  );
  const expired = await studentAccess(id);
  assert.equal(expired.plan, "free");
  assert.ok(
    !expired.billing.trialUntil &&
      !expired.billing.active &&
      !expired.billing.subscribed,
  );
  assert.deepEqual(await voiceCredit(id), credit);
  const rows = await db
    .from("entitlements")
    .select("user_id")
    .eq("user_id", id);
  assert.ifError(rows.error);
  assert.deepEqual(rows.data, []);

  // A real paid grant remains separate from the discovery window.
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
  assert.equal((await studentAccess(id)).billing.active, true);
  assert.equal((await voiceCredit(id)).limit, offer.premium);
});
