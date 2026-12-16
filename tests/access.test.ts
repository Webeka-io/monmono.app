import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import Stripe from "stripe";
import {
  billingConfig,
  canPractice,
  canSubscribe,
  permissions,
  quotaFor,
  selectPlan,
} from "@/lib/billing/policy";
import { snapshot, verifyEvent } from "@/lib/billing/stripe";

const fake = () => randomBytes(16).toString("hex");
const config = {
  BILLING_ENABLED: "true",
  STRIPE_SECRET_KEY: "sk_test_" + fake(),
  STRIPE_WEBHOOK_SECRET: "whsec_" + fake(),
  STRIPE_PRICE_ID: "price_" + fake(),
} as const;

test("Les droits pilote exigent un accès individuel même sans Stripe", () => {
  const grant = { pilot: true, current_period_end: null, status: null };
  const enabled = { pilot: true, billing: false };
  assert.equal(selectPlan(null, enabled, 0), "free");
  assert.equal(selectPlan(grant, { ...enabled, pilot: false }, 0), "free");
  assert.equal(selectPlan(grant, enabled, 0), "pilot");
  assert.deepEqual(permissions("pilot"), permissions("premium"));
  assert.equal(permissions("free").voice, false);
  assert.throws(() => quotaFor("free", "transcribe"), { status: 403 });
  assert.equal(permissions("free", { PACO_FREE_CHAT_LIMIT: "2" }).chatLimit, 2);
  assert.equal(permissions("premium", { PACO_CHAT_LIMIT: "-1" }).chatLimit, 0);
});

test("Entraînement public, défi quotidien et recommandations", () => {
  assert.ok(canPractice("free", "cycliste", "jour", ["cycliste"]));
  assert.ok(canPractice("free", "jour", "jour", []));
  assert.ok(!canPractice("free", "autre", "jour", []));
  assert.ok(canPractice("pilot", "autre", "jour", []));
  assert.ok(canPractice("premium", "autre", "jour", []));
});

test("Paiement inaccessible par défaut, sans configuration complète ou en réel", () => {
  assert.equal(billingConfig({}), null);
  assert.equal(billingConfig({ ...config, BILLING_ENABLED: "false" }), null);
  assert.equal(billingConfig({ ...config, STRIPE_PRICE_ID: undefined }), null);
  assert.equal(
    billingConfig({ ...config, STRIPE_SECRET_KEY: "sk_live_" + fake() }),
    null,
  );
  assert.equal(billingConfig({ ...config, VERCEL_ENV: "production" }), null);
  assert.equal(billingConfig({ ...config, SUPABASE_ENV: "production" }), null);
  assert.ok(billingConfig(config));
});

test("La signature Stripe porte sur les octets reçus, et un événement réel est refusé", () => {
  const stripe = new Stripe(config.STRIPE_SECRET_KEY);
  const event = {
    type: "invoice.paid",
    id: "evt_a",
    livemode: false,
    data: { object: { customer: "cus_a" } },
  };
  const sign = (payload: string) =>
    stripe.webhooks.generateTestHeaderString({
      payload,
      secret: config.STRIPE_WEBHOOK_SECRET,
    });
  const raw = JSON.stringify(event, null, 2);
  const signature = sign(raw);
  assert.deepEqual(verifyEvent(Buffer.from(raw), signature, config), {
    id: event.id,
    type: event.type,
    customerId: "cus_a",
  });
  assert.throws(() =>
    verifyEvent(Buffer.from(JSON.stringify(event)), signature, config),
  );
  const live = JSON.stringify({ ...event, livemode: true });
  assert.throws(
    () => verifyEvent(Buffer.from(live), sign(live), config),
    /test_only/,
  );
  const other = JSON.stringify({ ...event, type: "customer.created" });
  assert.equal(verifyEvent(Buffer.from(other), sign(other), config), null);
});

test("Renouvellement, incident, ancien abonnement, annulation et fin de période", () => {
  const paid = {
    id: "sub_a",
    status: "active",
    livemode: false,
    pause_collection: null,
    latest_invoice: { status: "paid" },
    items: {
      data: [
        { price: { id: config.STRIPE_PRICE_ID }, current_period_end: 2000 },
      ],
    },
  };
  const renewed = {
    ...paid,
    items: {
      data: [
        { price: { id: config.STRIPE_PRICE_ID }, current_period_end: 4000 },
      ],
    },
  };
  const old = { ...paid, id: "sub_old", status: "canceled" };
  const plan = (
    rows: Parameters<typeof snapshot>[0],
    second: number,
    billing = true,
  ) =>
    selectPlan(
      { ...snapshot(rows, config.STRIPE_PRICE_ID), pilot: false },
      { billing, pilot: false },
      second * 1000,
    );
  assert.equal(plan([paid], 1999), "premium");
  assert.equal(plan([paid], 2000), "free");
  assert.equal(plan([paid], 1500, false), "free");
  assert.equal(plan([renewed, old], 2000), "premium");
  assert.equal(plan([old, renewed], 2000), "premium");
  assert.equal(
    plan([{ ...paid, latest_invoice: { status: "open" } }], 1500),
    "free",
  );
  for (const status of [
    "incomplete",
    "canceled",
    "past_due",
    "unpaid",
    "paused",
    "trialing",
  ]) {
    assert.equal(plan([{ ...paid, status }], 1500), "free");
  }
  assert.equal(snapshot([paid], "other").status, null);
  assert.ok(!canSubscribe("past_due"));
  assert.ok(!canSubscribe("active"));
  assert.ok(canSubscribe("canceled"));
  assert.ok(canSubscribe("incomplete_expired"));
});

test("Stripe de test vérifie le prix avant Checkout, isole le portail et arrête le client dédié", async (t) => {
  const { stripeProvider, closeCustomer } =
    await import("@/lib/billing/stripe");
  const stripe = new Stripe(config.STRIPE_SECRET_KEY);
  const api = stripeProvider(config);
  const customerId = "cus_" + fake();
  const settings = "https://example.test/app/parametres";
  const price = {
    active: true,
    livemode: false,
    currency: "eur",
    unit_amount: 900,
    recurring: { interval: "month", interval_count: 1 },
  };
  t.mock.method(
    Stripe.resources.Prices.prototype,
    "retrieve",
    async () => price,
  );
  t.mock.method(Stripe.resources.Subscriptions.prototype, "list", async () => ({
    data: [],
  }));
  const sessions: typeof stripe.checkout.sessions = Object.getPrototypeOf(
    stripe.checkout.sessions,
  );
  const portal: typeof stripe.billingPortal.sessions = Object.getPrototypeOf(
    stripe.billingPortal.sessions,
  );
  t.mock.method(sessions, "list", async () => ({ data: [] }));
  const checkout = t.mock.method(sessions, "create", async () => ({
    url: "https://example.test/checkout",
  }));
  const manage = t.mock.method(portal, "create", async () => ({
    url: "https://example.test/portal",
  }));
  await assert.rejects(
    api.checkout(customerId, settings),
    /invalid_monthly_price/,
  );
  assert.equal(checkout.mock.callCount(), 0);
  price.unit_amount = 999;
  assert.equal(
    await api.checkout(customerId, settings),
    "https://example.test/checkout",
  );
  assert.deepEqual(checkout.mock.calls[0].arguments[0]?.line_items, [
    { price: config.STRIPE_PRICE_ID, quantity: 1 },
  ]);
  assert.equal(
    await api.portal(customerId, settings),
    "https://example.test/portal",
  );
  assert.deepEqual(manage.mock.calls[0].arguments[0], {
    customer: customerId,
    return_url: settings,
  });

  const customer = { livemode: false, metadata: { app: "other" } };
  t.mock.method(
    Stripe.resources.Customers.prototype,
    "retrieve",
    async () => customer,
  );
  const remove = t.mock.method(
    Stripe.resources.Customers.prototype,
    "del",
    async () => ({ deleted: true }),
  );
  const previous = process.env.STRIPE_SECRET_KEY;
  process.env.STRIPE_SECRET_KEY = config.STRIPE_SECRET_KEY;
  t.after(() => {
    if (previous === undefined) delete process.env.STRIPE_SECRET_KEY;
    else process.env.STRIPE_SECRET_KEY = previous;
  });
  await assert.rejects(closeCustomer(customerId), /unmanaged_customer/);
  assert.equal(remove.mock.callCount(), 0);
  customer.metadata.app = "monmono-test-v1";
  await closeCustomer(customerId);
  assert.equal(remove.mock.callCount(), 1);
  assert.equal(remove.mock.calls[0].arguments[0], customerId);
});
