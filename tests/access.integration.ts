import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import Stripe from "stripe";
import type { Database } from "@/lib/database.types";
import { reserveUsage } from "@/lib/access";
import { POST as webhook } from "@/app/api/billing/webhook/route";
import { syncEvent } from "@/lib/billing/sync";
import { verifyEvent, type Snapshot } from "@/lib/billing/stripe";

process.loadEnvFile(".env.local");
const url = "http://127.0.0.1:54321";
const key = process.env.SUPABASE_SECRET_KEY;
if (
  process.env.VERCEL ||
  process.env.SUPABASE_ENV !== "local" ||
  process.env.NEXT_PUBLIC_SUPABASE_URL !== url ||
  !key
) {
  throw new Error("Ces tests exigent le projet Supabase local.");
}
const db = createClient<Database>(url, key, {
  auth: { autoRefreshToken: false, persistSession: false },
});

test("Synchronisation de webhooks signés simulés et réservations dans Supabase local", async (t) => {
  const created = await db.auth.admin.createUser({
    email: randomUUID() + "@example.test",
    email_confirm: true,
  });
  assert.ifError(created.error);
  const user_id = created.data.user!.id;
  t.after(async () =>
    assert.ifError((await db.auth.admin.deleteUser(user_id)).error),
  );
  const customer_id = "cus_" + randomUUID();
  assert.ifError(
    (await db.from("entitlements").insert({ user_id, customer_id })).error,
  );

  const fake = () => randomUUID().replaceAll("-", "");
  const config = {
    BILLING_ENABLED: "true",
    STRIPE_SECRET_KEY: "sk_test_" + fake(),
    STRIPE_WEBHOOK_SECRET: "whsec_" + fake(),
    STRIPE_PRICE_ID: "price_" + fake(),
  } as const;
  const stripe = new Stripe(config.STRIPE_SECRET_KEY);
  Object.assign(process.env, config);
  function signed(type: string) {
    const payload = JSON.stringify({
      id: "evt_" + fake(),
      type,
      livemode: false,
      data: { object: { customer: customer_id } },
    });
    const signature = stripe.webhooks.generateTestHeaderString({
      payload,
      secret: config.STRIPE_WEBHOOK_SECRET,
    });
    return { payload, signature };
  }
  function notification(type: string) {
    const { payload, signature } = signed(type);
    return verifyEvent(Buffer.from(payload), signature, config)!;
  }
  const paid: Snapshot = {
    subscription_id: "sub_" + fake(),
    status: "active",
    current_period_end: new Date(Date.now() + 86400000).toISOString(),
  };
  const failed = { ...paid, status: "past_due" };
  const endpoint = "http://127.0.0.1:3000/api/billing/webhook";
  const { payload, signature } = signed("checkout.session.completed");
  const receive = (body: string) =>
    webhook(
      new Request(endpoint, {
        method: "POST",
        body,
        headers: {
          "content-type": "application/json",
          "stripe-signature": signature,
        },
      }),
    );
  const provider = t.mock.method(
    Stripe.resources.Subscriptions.prototype,
    "list",
    async () => ({
      data: [
        {
          status: "active",
          id: paid.subscription_id,
          livemode: false,
          latest_invoice: { status: "paid" },
          items: {
            data: [
              {
                price: { id: config.STRIPE_PRICE_ID },
                current_period_end: Math.floor(Date.now() / 1000) + 60,
              },
            ],
          },
        },
      ],
    }),
  );
  assert.equal((await receive(payload + " ")).status, 400);
  assert.equal((await receive("x".repeat(513 * 1024))).status, 413);
  assert.equal((await receive(payload)).status, 204);
  assert.equal((await receive(payload)).status, 204);
  assert.equal(provider.mock.callCount(), 1);
  assert.equal(provider.mock.calls[0].arguments[0]?.customer, customer_id);

  const event = notification("invoice.paid");
  const results = await Promise.all(
    [0, 1].map(() => syncEvent(db, event, async () => paid)),
  );
  assert.deepEqual(results.sort(), ["duplicate", "saved"]);
  const outage = notification("invoice.payment_failed");
  await assert.rejects(
    syncEvent(db, outage, async () => {
      throw new Error("provider");
    }),
  );
  assert.equal(await syncEvent(db, outage, async () => failed), "saved");

  const late = notification("customer.subscription.deleted");
  let reads = 0;
  assert.equal(
    await syncEvent(db, late, async () => {
      // Stripe reports a newer renewal during the first read of this older event.
      if (++reads === 1) {
        await syncEvent(db, notification("invoice.paid"), async () => paid);
        return failed;
      }
      return paid;
    }),
    "saved",
  );
  assert.equal(reads, 2);
  const row = await db
    .from("entitlements")
    .select("status,sync_revision")
    .eq("user_id", user_id)
    .single();
  assert.deepEqual(row.data, { status: "active", sync_revision: 5 });

  process.env.PACO_FREE_CHAT_LIMIT = "1";
  process.env.PACO_RATE_PER_MINUTE = "5";
  // The SQL quota check now prevents mismatched plans. Keep the existing
  // free-credit checks on an actual free account.
  await assert.rejects(reserveUsage(user_id, "free", "chat"), { status: 403 });
  const paidTurn = await reserveUsage(user_id, "premium", "chat");
  assert.equal(paidTurn.tier, "premium");
  await paidTurn.release();
  const free = await db.auth.admin.createUser({
    email: randomUUID() + "@example.test",
    email_confirm: true,
  });
  assert.ifError(free.error);
  const freeId = free.data.user!.id;
  t.after(async () =>
    assert.ifError((await db.auth.admin.deleteUser(freeId)).error),
  );
  const first = await reserveUsage(freeId, "free", "chat");
  await assert.rejects(reserveUsage(freeId, "free", "chat"), { status: 429 });
  await first.release();
  const next = await reserveUsage(freeId, "free", "chat");
  await next.commit(68);
  await next.release();
  await assert.rejects(reserveUsage(freeId, "free", "chat"), { status: 429 });
  const quota = await db
    .from("quotas")
    .select("units")
    .eq("user_id", freeId)
    .eq("success", true);
  assert.deepEqual(quota.data, [{ units: 68 }]);
  // The monthly allowance is still available. The stricter daily analysis
  // limit must be applied atomically even for two different request IDs.
  process.env.PACO_ANALYSIS_LIMIT = "1";
  const analysis = await reserveUsage(freeId, "free", "analysis", randomUUID());
  await assert.rejects(reserveUsage(freeId, "free", "analysis", randomUUID()), {
    status: 429,
    code: "quota",
  });
  await analysis.release();
});
