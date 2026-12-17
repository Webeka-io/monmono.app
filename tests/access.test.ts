import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { randomUUID, randomBytes } from "node:crypto";
import Stripe from "stripe";
import {
  billingConfig,
  canPractice,
  canSubscribe,
  permissions,
  quotaFor,
  selectPlan,
} from "@/lib/billing/policy";
import {
  stripeProvider,
  closeCustomer,
  verifyEvent,
} from "@/lib/billing/stripe";

import { stripeFixture } from "./stripe-fixture";

const fake = () => randomBytes(16).toString("hex");
const env = {
  SUPABASE_ENV: "local",
  APP_URL: "http://127.0.0.1:3000",
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
  BILLING_MODE: "test",
  BILLING_SALES_ENABLED: "true",
  STRIPE_PRODUCT_ID: "prod_" + fake(),
  BILLING_ENABLED: "true",
  STRIPE_SECRET_KEY: "sk_test_" + fake(),
  STRIPE_WEBHOOK_SECRET: "whsec_" + fake(),
  STRIPE_PRICE_ID: "price_" + fake(),
} as const;
const config = billingConfig(env)!;
const account = randomUUID(),
  customerId = "cus_" + fake();
function provider(t: TestContext) {
  const { customer, subscription, intent, price } = stripeFixture(
    config,
    account,
    customerId,
  );
  const subscriptions = [subscription];
  t.mock.method(
    Stripe.resources.Customers.prototype,
    "retrieve",
    async () => customer,
  );
  t.mock.method(Stripe.resources.Subscriptions.prototype, "list", async () => ({
    data: subscriptions,
    has_more: false,
  }));
  t.mock.method(
    Stripe.resources.PaymentIntents.prototype,
    "retrieve",
    async () => intent,
  );
  const api = stripeProvider(config);
  return {
    customer,
    subscription,
    subscriptions,
    intent,
    price,
    api,
    current: () => api.current(customerId, account),
  };
}

test("Les droits pilote exigent un accès individuel même sans Stripe", () => {
  const grant = { pilot: true, current_period_end: null, status: null };
  const enabled = { pilot: true, billing: false };
  assert.equal(selectPlan(null, enabled, 0), "free");
  assert.equal(selectPlan(grant, { ...enabled, pilot: false }, 0), "free");
  assert.equal(selectPlan(grant, enabled, 0), "pilot");
  assert.deepEqual(permissions("pilot"), permissions("premium"));
  assert.equal(permissions("free").voice, true);
  assert.equal(quotaFor("free", "transcribe").lifetime, 1);
  assert.equal(
    permissions("free", { PACO_V2_FREE_CHAT_DAY: "2" }).chatLimit,
    2,
  );
  assert.equal(
    permissions("premium", { PACO_V2_PREMIUM_CHAT_DAY: "-1" }).chatLimit,
    0,
  );
});

test("Entraînement public, défi quotidien et recommandations", () => {
  assert.ok(canPractice("free", "cycliste", "jour", ["cycliste"]));
  assert.ok(canPractice("free", "jour", "jour", []));
  assert.ok(!canPractice("free", "autre", "jour", []));
  assert.ok(canPractice("pilot", "autre", "jour", []));
  assert.ok(canPractice("premium", "autre", "jour", []));
});

test("Configuration fermée par défaut, origines vérifiées, test et réel séparés", () => {
  assert.ok(config.sales);
  assert.equal(billingConfig({}), null);
  for (const change of [
    { BILLING_ENABLED: "false" },
    { BILLING_MODE: "live" },
    { STRIPE_PRODUCT_ID: undefined },
    { STRIPE_PRICE_ID: undefined },
    { STRIPE_SECRET_KEY: "sk_live_" + fake() },
    { SUPABASE_ENV: "production" },
    { VERCEL_ENV: "production" },
    { APP_URL: "https://www.monmono.app" },
  ])
    assert.equal(billingConfig({ ...env, ...change }), null);
  const closed = billingConfig({ ...env, BILLING_SALES_ENABLED: "false" });
  assert.ok(closed && !closed.sales);
  assert.throws(
    () => stripeProvider({ ...config, mode: "live" }),
    /mode_mismatch/,
  );
  assert.equal(
    selectPlan(
      {
        pilot: false,
        status: "active",
        stripe_mode: "test",
        current_period_end: "2030-01-01",
      },
      { pilot: false, billing: true, scope: "live" },
      0,
    ),
    "free",
  );
});

test("Signature des octets bruts, fraîcheur, rattachement, mode et version Stripe", async (t) => {
  const stripe = new Stripe(config.key);
  const object = { object: "invoice", customer: customerId, livemode: false };
  const event = {
    id: "evt_" + fake(),
    type: "invoice.paid",
    api_version: Stripe.API_VERSION,
    livemode: false,
    data: { object },
  };
  const raw = JSON.stringify(event, null, 2);
  const sign = (payload: string, timestamp?: number) =>
    stripe.webhooks.generateTestHeaderString({
      payload,
      timestamp,
      secret: config.secret,
    });
  function verify(e: unknown) {
    const payload = JSON.stringify(e);
    return verifyEvent(Buffer.from(payload), sign(payload), config);
  }
  assert.deepEqual(verify(event), {
    id: event.id,
    type: event.type,
    customerId,
    mode: "test",
  });
  assert.throws(() =>
    verifyEvent(Buffer.from(JSON.stringify(event)), sign(raw), config),
  );
  for (const delay of [-305, 305])
    assert.throws(() =>
      verifyEvent(
        Buffer.from(raw),
        sign(raw, Math.floor(Date.now() / 1000) + delay),
        config,
      ),
    );
  for (const change of [
    { livemode: true },
    { api_version: "obsolete" },
    { account: "acct_other" },
    { data: { object: { ...object, livemode: true } } },
    { data: { object: { ...object, customer: "sub_a" } } },
    { data: { object: { ...object, object: "charge" } } },
  ])
    assert.throws(() => verify({ ...event, ...change }));
  assert.equal(verify({ ...event, type: "customer.created" }), null);
  const dispute = verify({
    ...event,
    type: "charge.dispute.created",
    data: { object: { object: "dispute", livemode: false, charge: "ch_test" } },
  })!;
  t.mock.method(Stripe.resources.Charges.prototype, "retrieve", async () => ({
    id: "ch_test",
    livemode: false,
    customer: customerId,
  }));
  assert.equal(
    (await stripeProvider(config).resolveEvent(dispute))?.customerId,
    customerId,
  );
});

test("Paiement vérifié, incidents et échéance de la période réellement payée", async (t) => {
  const { subscription, subscriptions, current } = provider(t);
  const paid = await current();
  assert.equal(paid.invoice_id, subscription.latest_invoice.id);
  const end = Date.parse(paid.current_period_end!);
  const plan = (now: number) =>
    selectPlan({ ...paid, pilot: false }, { billing: true, pilot: false }, now);
  assert.equal(plan(end - 1), "premium");
  assert.equal(plan(end), "free");
  const old = { ...subscription, id: "sub_old", status: "canceled" };
  subscriptions.unshift(old);
  assert.deepEqual(await current(), paid);
  subscriptions.reverse();
  assert.deepEqual(await current(), paid);
  for (const status of [
    "incomplete",
    "past_due",
    "unpaid",
    "paused",
    "trialing",
  ]) {
    subscription.status = status;
    const state = await current();
    assert.equal(state.invoice_id, null);
    assert.equal(state.status, status);
    assert.ok(!canSubscribe(status));
  }
  subscription.status = "active";
  subscription.latest_invoice.status = "open";
  const outstanding = await current();
  assert.equal(outstanding.status, "past_due");
  assert.equal(outstanding.invoice_id, null);
  assert.equal(
    selectPlan(
      { ...outstanding, pilot: false, paid_until: paid.current_period_end },
      { billing: true, pilot: false },
      end - 1,
    ),
    "premium",
  );
  assert.equal(
    selectPlan(
      { ...outstanding, pilot: false, paid_until: paid.current_period_end },
      { billing: true, pilot: false },
      end,
    ),
    "free",
  );
  assert.ok(canSubscribe("canceled") && canSubscribe("incomplete_expired"));
});

test("Aucun droit nouveau sur facture incohérente, double abonnement, remboursement ou litige", async (t) => {
  const { subscription, subscriptions, intent, current, api, customer } =
    provider(t);
  const invoice = subscription.latest_invoice;
  await assert.rejects(
    api.current(customerId, randomUUID()),
    /unmanaged_customer/,
  );
  subscriptions.push({ ...subscription, id: "sub_bad" });
  await assert.rejects(current(), /ambiguous_subscription/);
  subscriptions.pop();
  for (const modify of [
    () => (invoice.amount_paid = 0),
    () => (invoice.amount_paid_off_stripe = 999),
    () => invoice.lines.data[0].period.end++,
    () => (invoice.parent.subscription_details.subscription = "sub_other"),
    () => (invoice.payments.data[0].status = "open"),
    () => (invoice.customer = "cus_other"),
  ]) {
    const saved = structuredClone(invoice);
    modify();
    await assert.rejects(current(), /mismatch/);
    Object.assign(invoice, saved);
  }
  intent.latest_charge.amount_refunded = 999;
  await assert.rejects(current(), /payment_review/);
  intent.latest_charge.amount_refunded = 0;
  intent.latest_charge.disputed = true;
  await assert.rejects(current(), /payment_review/);
  intent.latest_charge.disputed = false;
  const next = { ...config, price: "price_next" };
  await assert.rejects(
    stripeProvider(next).current(customerId, account),
    /unmanaged_subscription/,
  );
  assert.equal(
    (
      await stripeProvider({ ...next, previousPrices: [config.price] }).current(
        customerId,
        account,
      )
    ).status,
    "active",
  );
  customer.livemode = true;
  await assert.rejects(current(), /unmanaged_customer/);
});

test("Checkout hébergé en français, 999 centimes TTC, prix et client vérifiés, reprise sans doublon", async (t) => {
  const { customer, subscription, subscriptions, price, api } = provider(t);
  subscriptions.length = 0;
  const sdk = new Stripe(config.key);
  const sessions: typeof sdk.checkout.sessions = Object.getPrototypeOf(
    sdk.checkout.sessions,
  );
  const customerCreate = t.mock.method(
    Stripe.resources.Customers.prototype,
    "create",
    async () => customer,
  );
  assert.equal(await api.createCustomer(account), customerId);
  await api.createCustomer(account);
  assert.equal(
    customerCreate.mock.calls[0].arguments[1]?.idempotencyKey,
    customerCreate.mock.calls[1].arguments[1]?.idempotencyKey,
  );
  assert.deepEqual(customerCreate.mock.calls[0].arguments[0], {
    metadata: customer.metadata,
  });
  const product = { id: config.product, active: true, livemode: false };
  t.mock.method(Stripe.resources.Prices.prototype, "retrieve", async () => ({
    ...price,
    product,
  }));
  const options = {
    success: config.origin + "/premium?billing=returned",
    cancel: config.origin + "/premium?billing=cancelled",
    key: randomUUID(),
  };
  const metadata = { ...customer.metadata, price: config.price };
  const session = {
    livemode: false,
    customer: customerId,
    status: "open",
    expires_at: Math.floor(Date.now() / 1000) + 60,
    mode: "subscription",
    payment_method_types: ["card"],
    locale: "fr",
    metadata,
    amount_total: 999,
    currency: "eur",
    success_url: options.success,
    cancel_url: options.cancel,
    line_items: { has_more: false, data: [{ price, quantity: 1 }] },
    url: "https://checkout.stripe.com/c/pay/cs_test_fake",
  };
  const data: (typeof session)[] = [];
  t.mock.method(sessions, "list", async () => ({ data, has_more: false }));
  const create = t.mock.method(sessions, "create", async () => {
    data.push(session);
    return session;
  });
  const pay = () => api.checkout(customerId, account, options);
  for (const change of [
    { active: false },
    { livemode: true },
    { currency: "usd" },
    { unit_amount: 998 },
    { tax_behavior: "exclusive" },
    { recurring: { ...price.recurring, interval_count: 2 } },
  ]) {
    const saved = { ...price };
    Object.assign(price, change);
    await assert.rejects(pay(), /invalid_monthly_price/);
    Object.assign(price, saved);
  }
  product.id = "prod_bad";
  await assert.rejects(pay(), /invalid_monthly_price/);
  product.id = config.product;
  await assert.rejects(
    api.checkout(customerId, account, {
      ...options,
      cancel: "https://example.test/",
    }),
    /invalid_return/,
  );
  await assert.rejects(
    stripeProvider({ ...config, sales: false }).checkout(
      customerId,
      account,
      options,
    ),
    /sales_closed/,
  );
  subscriptions.push(subscription);
  for (const status of ["active", "past_due", "incomplete", "unpaid"]) {
    subscription.status = status;
    await assert.rejects(pay(), /subscription_exists/);
  }
  subscriptions.length = 0;
  assert.equal(create.mock.callCount(), 0);
  const initial = await pay(),
    again = await pay();
  assert.equal(initial.url, session.url);
  assert.equal(initial.reused, false);
  assert.equal(again.url, session.url);
  assert.equal(again.reused, true);
  assert.equal(create.mock.callCount(), 1);
  const params = create.mock.calls[0].arguments[0]!;
  assert.deepEqual(params.line_items, [{ price: config.price, quantity: 1 }]);
  assert.equal(params.locale, "fr");
  assert.deepEqual(params.subscription_data, { metadata });
  assert.deepEqual(params.automatic_tax, { enabled: false });
  session.amount_total = 1000;
  await assert.rejects(pay(), /ambiguous_checkout/);
  session.amount_total = 999;
  session.url = "https://checkout.stripe.com.example.test/";
  await assert.rejects(pay(), /stripe_url/);
  assert.equal(create.mock.callCount(), 1);
});

test("Résiliation et réactivation sur le même abonnement, y compris réponse réseau perdue", async (t) => {
  const { subscription, current } = provider(t);
  const api = stripeProvider({ ...config, sales: false });
  const paid = await current();
  const update = t.mock.method(
    Stripe.resources.Subscriptions.prototype,
    "update",
    async (_id: string, params: { cancel_at_period_end: boolean }) => {
      subscription.cancel_at_period_end = params.cancel_at_period_end;
      throw new Error("transport");
    },
  );
  const cancel = () =>
    api.setRenewal(
      customerId,
      account,
      subscription.id,
      false,
      "cancel",
      paid.current_period_end,
    );
  await assert.rejects(
    api.setRenewal(
      customerId,
      account,
      subscription.id,
      false,
      "cancel",
      "2021-01-01",
    ),
    /period_mismatch/,
  );
  await assert.rejects(
    api.setRenewal(customerId, account, "sub_other", false, "cancel", null),
    /subscription_mismatch/,
  );
  assert.equal(update.mock.callCount(), 0);
  const stopped = await cancel();
  assert.equal(stopped.cancel_at, paid.current_period_end);
  assert.equal(stopped.invoice_id, paid.invoice_id);
  assert.deepEqual(await cancel(), stopped);
  assert.equal(update.mock.callCount(), 1);
  assert.deepEqual(update.mock.calls[0].arguments[1], {
    cancel_at_period_end: true,
    proration_behavior: "none",
  });
  await assert.rejects(
    api.setRenewal(customerId, account, subscription.id, true, "resume", null),
    /period_mismatch/,
  );
  const restored = await api.setRenewal(
    customerId,
    account,
    subscription.id,
    true,
    "resume",
    paid.current_period_end,
  );
  assert.deepEqual(restored, paid);
  assert.equal(update.mock.callCount(), 2);
  update.mock.mockImplementation(async () => {
    throw new Error("offline");
  });
  await assert.rejects(cancel(), /unconfirmed_renewal/);
});

test("Portail du titulaire et suppression de compte distincte, ventes suspendues", async (t) => {
  const { customer } = provider(t);
  const api = stripeProvider({ ...config, sales: false });
  const sdk = new Stripe(config.key);
  const portal: typeof sdk.billingPortal.sessions = Object.getPrototypeOf(
    sdk.billingPortal.sessions,
  );
  const configuration = {
    id: "bpc_test",
    livemode: false,
    active: true,
    is_default: true,
    features: {
      subscription_update: { enabled: false },
      payment_method_update: { enabled: true },
      invoice_history: { enabled: true },
      subscription_cancel: { enabled: true, mode: "at_period_end" },
    },
  };
  t.mock.method(
    Object.getPrototypeOf(sdk.billingPortal.configurations),
    "list",
    async () => ({ data: [configuration], has_more: false }),
  );
  const result = {
    url: "https://billing.stripe.com/p/session/test",
    customer: customerId,
    livemode: false,
    configuration: configuration.id,
  };
  const manage = t.mock.method(portal, "create", async () => result);
  await assert.rejects(
    api.portal(customerId, randomUUID()),
    /unmanaged_customer/,
  );
  assert.equal(manage.mock.callCount(), 0);
  assert.equal(await api.portal(customerId, account), result.url);
  assert.equal(
    manage.mock.calls[0].arguments[0]?.return_url,
    config.origin + "/app/parametres#mon-abonnement",
  );
  configuration.features.subscription_cancel.mode = "immediately";
  await assert.rejects(api.portal(customerId, account), /invalid_portal/);
  const remove = t.mock.method(
    Stripe.resources.Customers.prototype,
    "del",
    async () => ({ id: customerId, deleted: true }),
  );
  t.mock.method(
    Object.getPrototypeOf(sdk.checkout.sessions),
    "list",
    async () => ({ data: [], has_more: false }),
  );
  const original = process.env;
  process.env = { NODE_ENV: "test", ...env, BILLING_SALES_ENABLED: "false" };
  t.after(() => {
    process.env = original;
  });
  await assert.rejects(
    closeCustomer(customerId, account, "live"),
    /mode_mismatch/,
  );
  customer.metadata.app = "other";
  await assert.rejects(
    closeCustomer(customerId, account, "test"),
    /unmanaged_customer/,
  );
  assert.equal(remove.mock.callCount(), 0);
  customer.metadata.app = "monmono-test-v1";
  customer.metadata.owner = "";
  await closeCustomer(customerId, account, "test");
  assert.equal(remove.mock.callCount(), 1);
  assert.equal(remove.mock.calls[0].arguments[0], customerId);
});
