import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import Stripe from "stripe";
import type { Database } from "@/lib/database.types";
import { reserveUsage } from "@/lib/access";
import { POST as webhook } from "@/app/api/billing/webhook/route";
import { billingConfig } from "@/lib/billing/policy";
import { stripeFixture } from "./stripe-fixture";
import {
  syncEvent,
  reserveCheckout,
  releaseCheckout,
  attachCustomer,
} from "@/lib/billing/sync";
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
  const lock = await reserveCheckout(db, user_id, "test", "checkout", "voice");
  assert.ok(lock);
  assert.equal(await reserveCheckout(db, user_id, "test"), null);
  await attachCustomer(db, user_id, "test", lock.lease, customer_id);
  await releaseCheckout(db, user_id, "test", lock.lease);

  const fake = () => randomUUID().replaceAll("-", "");
  const env = {
    BILLING_MODE: "test",
    STRIPE_PRODUCT_ID: "prod_" + fake(),
    BILLING_ENABLED: "true",
    STRIPE_SECRET_KEY: "sk_test_" + fake(),
    STRIPE_WEBHOOK_SECRET: "whsec_" + fake(),
    STRIPE_PRICE_ID: "price_" + fake(),
  } as const;
  const stripe = new Stripe(env.STRIPE_SECRET_KEY);
  Object.assign(process.env, env);
  const config = billingConfig()!;
  const fixture = stripeFixture(config, user_id, customer_id, "sub_" + fake());
  fixture.subscription.latest_invoice.id = "in_" + fake();
  const item = fixture.subscription.items.data[0];
  function signed(type: string) {
    const payload = JSON.stringify({
      id: "evt_" + fake(),
      type,
      livemode: false,
      api_version: Stripe.API_VERSION,
      data: {
        object: {
          customer: customer_id,
          livemode: false,
          object: type.startsWith("checkout.")
            ? "checkout.session"
            : type.startsWith("invoice.")
              ? "invoice"
              : "subscription",
          mode: "subscription",
        },
      },
    });
    const signature = stripe.webhooks.generateTestHeaderString({
      payload,
      secret: config.secret,
    });
    return { payload, signature };
  }
  function notification(type: string) {
    const { payload, signature } = signed(type);
    const event = verifyEvent(Buffer.from(payload), signature, config);
    assert.ok(event && "customerId" in event);
    return event;
  }
  const paid: Snapshot = {
    subscription_id: fixture.subscription.id,
    status: "active",
    mode: "test",
    invoice_id: fixture.subscription.latest_invoice.id,
    price_id: fixture.price.id,
    cancel_at: null,
    cancel_at_period_end: false,
    current_period_start: new Date(
      item.current_period_start * 1000,
    ).toISOString(),
    current_period_end: new Date(item.current_period_end * 1000).toISOString(),
  };
  const failed = { ...paid, status: "past_due", invoice_id: null };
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
  t.mock.method(
    Stripe.resources.Customers.prototype,
    "retrieve",
    async () => fixture.customer,
  );
  t.mock.method(
    Stripe.resources.PaymentIntents.prototype,
    "retrieve",
    async () => fixture.intent,
  );
  const provider = t.mock.method(
    Stripe.resources.Subscriptions.prototype,
    "list",
    async () => ({ data: [fixture.subscription], has_more: false }),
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

  process.env.PACO_V2_PREMIUM_CHAT_DAY = "1";
  process.env.PACO_RATE_PER_MINUTE = "5";
  await assert.rejects(reserveUsage(user_id, "free", "chat"), { status: 403 });
  const first = await reserveUsage(user_id, "premium", "chat");
  assert.equal(first.tier, "premium");
  await assert.rejects(reserveUsage(user_id, "premium", "chat"), {
    status: 429,
  });
  await first.release();
  const next = await reserveUsage(user_id, "premium", "chat");
  await next.commit(68);
  await next.release();
  await assert.rejects(reserveUsage(user_id, "premium", "chat"), {
    status: 429,
  });
  const quota = await db
    .from("quotas")
    .select("units")
    .eq("user_id", user_id)
    .eq("success", true);
  assert.deepEqual(quota.data, [{ units: 68 }]);
});

test("Une réservation concurrente utilise les limites V2 du compte Découverte", async (t) => {
  const account = await db.auth.admin.createUser({
    email: randomUUID() + "@example.test",
    email_confirm: true,
  });
  assert.ifError(account.error);
  const userId = account.data.user!.id;
  t.after(async () =>
    assert.ifError((await db.auth.admin.deleteUser(userId)).error),
  );
  // Keep the new account outside the discovery week for this test.
  process.env.PACO_TRIAL_START = "";
  process.env.PACO_V2_FREE_CHAT_DAY = "1";
  process.env.PACO_V2_FREE_ANALYSIS_MONTH = "1";
  process.env.PACO_V2_FREE_TRANSCRIBE_LIFETIME = "1";

  await assert.rejects(reserveUsage(userId, "premium", "chat"), {
    status: 403,
  });
  for (const resource of ["chat", "analysis", "transcribe"] as const) {
    const reserve = () => reserveUsage(userId, "free", resource, randomUUID());
    const held = await reserve();
    assert.equal(held.tier, "free");
    await assert.rejects(reserve(), { status: 429, code: "quota" });
    await held.release();
    const next = await reserve();
    await next.commit(68);
    await next.release();
    await assert.rejects(reserve(), { status: 429, code: "quota" });
  }
});
