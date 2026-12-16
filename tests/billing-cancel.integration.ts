import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { createServerClient } from "@supabase/ssr";
import Stripe from "stripe";
import { POST as cancel } from "@/app/api/billing/cancel/route";
import { POST as reactivate } from "@/app/api/billing/reactivate/route";
import { GET as receipt } from "@/app/api/billing/receipt/route";
import { billingOptions, getPlan } from "@/lib/access";
import { lastCancellation } from "@/lib/billing/cancel";
import { billingConfig } from "@/lib/billing/policy";
import { dispatchReceipt } from "@/lib/billing/receipt-mail";
import { stripeProvider } from "@/lib/billing/stripe";
import { billingDiagnostics, claimMail, finishMail } from "@/lib/billing/sync";
import type { Database } from "@/lib/database.types";
import { admin } from "@/lib/server";
import { reconcileAccount } from "@/scripts/billing-reconcile";
import { stripeFixture } from "./stripe-fixture";

test("Résiliation et reprise · session, droits, rapprochement et file sur Supabase local, Stripe et messagerie simulés", async (t) => {
  const url = "http://127.0.0.1:54321";
  if (
    process.env.VERCEL ||
    process.env.SUPABASE_ENV !== "local" ||
    process.env.NEXT_PUBLIC_SUPABASE_URL !== url
  )
    throw Error("Supabase local requis");
  const unique = () => randomUUID().replaceAll("-", "");
  // Dedicated fake configuration for this process. No session or event can
  // come from an external project, even with billing enabled on the machine.
  Object.assign(process.env, {
    BILLING_MODE: "test",
    BILLING_ENABLED: "true",
    BILLING_SALES_ENABLED: "false",
    BILLING_EMAIL_ENABLED: "false",
    STRIPE_PREVIOUS_PRICE_IDS: "",
    STRIPE_PRICE_ID: "price_" + unique(),
    STRIPE_PRODUCT_ID: "prod_" + unique(),
    STRIPE_SECRET_KEY: "sk_test_" + unique(),
    STRIPE_WEBHOOK_SECRET: "whsec_" + unique(),
  });
  const cfg = billingConfig();
  assert.ok(cfg && cfg.mode === "test" && !cfg.sales);
  const db = admin();
  const credentials = {
    email: unique() + "@example.test",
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
  const customer_id = "cus_" + unique();
  const subscriptionId = "sub_" + unique();
  assert.ifError(
    (await db.from("entitlements").insert({ user_id, customer_id })).error,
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
  const download = () =>
    receipt(new Request(cfg.origin + "/api/billing/receipt"));
  assert.equal((await download()).status, 401);
  assert.ifError((await session.auth.signInWithPassword(credentials)).error);
  assert.equal((await download()).status, 404);

  const sdk = new Stripe(cfg.key);
  const api = stripeProvider(cfg);
  const fixture = stripeFixture(cfg, user_id, customer_id, subscriptionId);
  const sub = fixture.subscription;
  sub.latest_invoice.id = "in_" + unique();
  const end = sub.items.data[0].current_period_end;
  const periodEnd = new Date(end * 1000).toISOString();
  const action = (renew = false, id = user_id, price = 999) => {
    const path = "/api/billing/" + (renew ? "reactivate" : "cancel");
    return (renew ? reactivate : cancel)(
      new Request(cfg.origin + path, {
        method: "POST",
        headers: {
          origin: cfg.origin,
          "content-type": "application/json",
          "x-student": id,
        },
        body: JSON.stringify({
          confirmed: true,
          periodEnd,
          ...(renew ? { priceCents: price } : {}),
        }),
      }),
    );
  };
  let outage = false;
  const updates: boolean[] = [];
  const keys = new Set<string>();
  t.mock.method(
    Object.getPrototypeOf(sdk.customers),
    "retrieve",
    async (id: string) => {
      if (outage) throw Error("simulated_outage");
      assert.equal(id, customer_id);
      return fixture.customer;
    },
  );
  t.mock.method(
    Object.getPrototypeOf(sdk.paymentIntents),
    "retrieve",
    async () => fixture.intent,
  );
  const subscriptions = Object.getPrototypeOf(sdk.subscriptions);
  t.mock.method(subscriptions, "list", async () => ({
    data: [sub],
    has_more: false,
  }));
  t.mock.method(
    subscriptions,
    "update",
    async (
      id: string,
      body: { cancel_at_period_end: boolean },
      opt: { idempotencyKey: string },
    ) => {
      assert.equal(id, subscriptionId);
      assert.deepEqual(body, {
        cancel_at_period_end: body.cancel_at_period_end,
        proration_behavior: "none",
      });
      assert.ok(opt.idempotencyKey);
      if (!keys.has(opt.idempotencyKey)) {
        keys.add(opt.idempotencyKey);
        updates.push(body.cancel_at_period_end);
        sub.cancel_at_period_end = body.cancel_at_period_end;
        sub.cancel_at = sub.cancel_at_period_end ? end : null;
      }
      // The operation reached the provider but its response was lost.
      throw Error("simulated_response_loss");
    },
  );
  const replay = () =>
    reconcileAccount(db, "test", api, { user_id, customer_id });
  await replay();
  assert.equal(await getPlan(user_id), "premium");
  assert.equal((await action(false, randomUUID())).status, 400);
  assert.equal((await action(true, user_id, 9999)).status, 400);
  assert.deepEqual(updates, []);

  outage = true;
  const waiting = await action();
  assert.equal(waiting.status, 202);
  const body = await waiting.json();
  assert.ok(body.pending && Number.isFinite(Date.parse(body.requestedAt)));
  assert.equal((await download()).status, 404);
  assert.equal((await billingOptions(user_id)).pending, true);
  assert.ok((await billingDiagnostics(db, "test")).pending > 0);
  const failure = await db
    .from("billing_failures")
    .select("id")
    .eq("user_id", user_id)
    .single();
  assert.ifError(failure.error);
  outage = false;
  await replay();
  assert.equal(
    (await db.from("billing_failures").select().eq("user_id", user_id)).data
      ?.length,
    0,
  );
  assert.equal((await billingOptions(user_id)).pending, true);

  const saved = await action();
  assert.equal(saved.status, 200);
  assert.equal(
    Date.parse((await saved.json()).effectiveAt),
    Date.parse(periodEnd),
  );
  assert.equal((await action()).status, 200);
  assert.deepEqual(updates, [true]);
  assert.equal(await getPlan(user_id), "premium");
  const membership = await billingOptions(user_id);
  assert.ok(
    membership.cancellation &&
      membership.receipt &&
      !membership.pending &&
      !membership.checkout,
  );
  const confirmation = await lastCancellation(db, "test", user_id);
  assert.equal(confirmation?.email_state, "queued");
  assert.equal(await lastCancellation(db, "live", user_id), null);
  assert.equal(await lastCancellation(db, "test", randomUUID()), null);
  const file = await download();
  assert.equal(file.status, 200);
  assert.match(file.headers.get("content-disposition") ?? "", /attachment/);
  assert.match(file.headers.get("cache-control") ?? "", /private.*no-store/);
  const text = await file.text();
  assert.match(text, /SIMULATION/);
  assert.ok(
    !text.includes(user_id) &&
      !text.includes(customer_id) &&
      !text.includes(credentials.email),
  );

  const id = confirmation!.id;
  assert.equal(await dispatchReceipt(db, id, "mail"), "disabled");
  const claimed = await claimMail(db, id);
  assert.equal(claimed?.email_attempts, 1);
  assert.equal(await claimMail(db, id), null);
  await finishMail(db, id, 1, "queued");
  const sends = await Promise.all([
    dispatchReceipt(db, id, "simulate-mail"),
    dispatchReceipt(db, id, "simulate-mail"),
  ]);
  assert.deepEqual(sends.sort(), ["simulated", "skipped"]);
  assert.equal(
    (await lastCancellation(db, "test", user_id))?.email_state,
    "simulated",
  );

  assert.equal((await action(true)).status, 200);
  assert.deepEqual(updates, [true, false]);
  assert.equal((await billingOptions(user_id)).cancellation, false);
  assert.equal((await download()).status, 200);
  const current = await db
    .from("entitlements")
    .select("subscription_id,invoice_id,paid_until")
    .eq("user_id", user_id)
    .single();
  assert.equal(current.data?.subscription_id, subscriptionId);
  assert.equal(current.data?.invoice_id, sub.latest_invoice.id);
  assert.equal(Date.parse(current.data!.paid_until!), Date.parse(periodEnd));

  // A missing portal event is recovered exactly once. No new mutation is
  // needed for a terminal subscription even after another reconciliation.
  sub.cancel_at_period_end = true;
  sub.cancel_at = end;
  await replay();
  await replay();
  assert.equal(
    (
      await db
        .from("billing_requests")
        .select()
        .eq("user_id", user_id)
        .eq("kind", "cancel")
    ).data?.length,
    2,
  );
  sub.status = "canceled";
  sub.cancel_at = null;
  sub.cancel_at_period_end = false;
  await replay();
  assert.equal(await getPlan(user_id), "free");
  assert.equal((await download()).status, 200);
  assert.notEqual((await action(true)).status, 200);
  assert.deepEqual(updates, [true, false]);
});
