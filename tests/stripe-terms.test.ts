import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { randomUUID, randomBytes } from "node:crypto";
import Stripe from "stripe";
import { billingConfig, offerForPrice, priceFor } from "@/lib/billing/policy";
import { stripeProvider, verifyEvent } from "@/lib/billing/stripe";
import { catalogue, codes, type OfferCode } from "@/lib/billing/catalogue";
import { inspectCatalogue } from "@/scripts/stripe-catalogue";
import { stripeFixture } from "./stripe-fixture";

const id = () => randomBytes(8).toString("hex");
const env = {
  SUPABASE_ENV: "local",
  APP_URL: "http://127.0.0.1:3000",
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
  STRIPE_MODE: "test",
  BILLING_SALES_ENABLED: "true",
  STRIPE_PRODUCT_ID: "prod_" + id(),
  STRIPE_ACCOUNT_ID: "acct_" + id(),
  STRIPE_SECRET_KEY: "sk_test_" + id(),
  STRIPE_WEBHOOK_SECRET: "whsec_" + id(),
  STRIPE_PRICE_PREMIUM_1M: "price_" + id(),
  STRIPE_PRICE_PREMIUM_3M: "price_" + id(),
  STRIPE_PRICE_PREMIUM_6M: "price_" + id(),
  STRIPE_PREVIOUS_PRICE_IDS: "price_" + id(),
  BILLING_CGV_VERSION: "v1",
  BILLING_CGV_URL: "https://example.test/cgv",
};
const config = billingConfig(env)!;
const student = randomUUID(),
  customerId = "cus_" + id();
const product = {
  id: config.product,
  name: "Mon Mono Premium",
  active: true,
  livemode: false,
};
function fixture(code: OfferCode, live = false) {
  const fix = stripeFixture(
    { ...config, mode: live ? "live" : "test", price: priceFor(config, code)! },
    student,
    customerId,
  );
  const { price, intent, subscription } = fix;
  const { months, cents } = catalogue[code];
  Object.assign(price, {
    unit_amount: cents,
    unit_amount_decimal: String(cents),
  });
  price.recurring.interval_count = months;
  const item = subscription.items.data[0];
  item.current_period_end =
    item.current_period_start + { 1: 30, 3: 90, 6: 182 }[months] * 86400;
  const invoice = subscription.latest_invoice;
  Object.assign(invoice, {
    amount_paid: cents,
    amount_due: cents,
    total: cents,
  });
  invoice.lines.data[0].period.end = item.current_period_end;
  invoice.lines.data[0].amount = cents;
  invoice.payments.data[0].amount_paid = cents;
  intent.amount_received = cents;
  intent.latest_charge.amount = cents;
  return fix;
}

function provider(t: TestContext, code: OfferCode, live = false) {
  const cfg = live
    ? { ...config, key: "sk_live_" + id(), mode: "live" as const }
    : config;
  const api = stripeProvider(cfg);
  const { stripe } = api;
  const fix = fixture(code, live);
  const subscriptions = [fix.subscription];
  const prices = codes.map((code) => ({
    ...fixture(code, live).price,
    product: { ...product, livemode: live },
  }));
  t.mock.method(stripe.accounts, "retrieve", async () => ({
    object: "account",
    id: cfg.account,
  }));
  t.mock.method(stripe.customers, "retrieve", async () => fix.customer);
  t.mock.method(stripe.prices, "retrieve", async (id: string) =>
    prices.find((p) => p.id === id),
  );
  t.mock.method(stripe.paymentIntents, "retrieve", async () => fix.intent);
  t.mock.method(
    stripe.subscriptions,
    "list",
    async ({ starting_after }: { starting_after?: string }) => {
      const i = starting_after
        ? subscriptions.findIndex((s) => s.id === starting_after) + 1
        : 0;
      return {
        data: subscriptions.slice(i, i + 1),
        has_more: subscriptions.length > i + 1,
      };
    },
  );
  return {
    api,
    prices,
    subscriptions,
    current: () => api.current(customerId, student),
    ...fix,
  };
}

test("Stripe · séparation des modes, des comptes et des Price IDs", async (t) => {
  assert.ok(config.sales);
  for (const change of [
    { STRIPE_MODE: "off" },
    { STRIPE_MODE: "live" },
    { STRIPE_ACCOUNT_ID: "" },
    { STRIPE_PRICE_ID: env.STRIPE_PRICE_PREMIUM_6M },
    { STRIPE_PRICE_PREMIUM_3M: env.STRIPE_PRICE_PREMIUM_1M },
    { VERCEL_ENV: "production" },
  ])
    assert.equal(billingConfig({ ...env, ...change }), null);
  for (const change of [
    { BILLING_SALES_ENABLED: "false" },
    { BILLING_CGV_VERSION: "" },
    { STRIPE_PRICE_PREMIUM_6M: "" },
  ]) {
    const cfg = billingConfig({ ...env, ...change });
    assert.ok(cfg && !cfg.sales);
  }
  for (const code of codes)
    assert.equal(offerForPrice(config, priceFor(config, code)!), code);
  assert.equal(
    offerForPrice(config, env.STRIPE_PREVIOUS_PRICE_IDS),
    "premium_1m",
  );
  const api = stripeProvider(config);
  t.mock.method(api.stripe.accounts, "retrieve", async () => ({
    object: "account",
    id: "acct_other",
  }));
  await assert.rejects(api.checkAccount(), /unexpected_account/);
});

for (const code of codes) {
  test(
    "Stripe · échéance payée et remboursement partiel puis intégral " + code,
    async (t) => {
      const {
        api,
        current,
        intent,
        subscription,
        subscriptions,
        prices,
        customer,
      } = provider(t, code);
      assert.ok(await api.validatePrice(code));
      subscriptions.unshift({
        ...subscription,
        status: "canceled",
        id: "sub_old",
      });
      const verified = await current();
      assert.equal(verified.status, "active");
      assert.equal(verified.offer_code, code);
      assert.equal(verified.invoice_id, subscription.latest_invoice.id);
      assert.equal(verified.stripe_account, config.account);
      intent.latest_charge.amount_refunded = 111;
      assert.equal((await current()).status, "active");
      intent.latest_charge.amount_refunded = catalogue[code].cents;
      intent.latest_charge.refunded = true;
      const refunded = await current();
      assert.equal(refunded.reversed, true);
      assert.equal(refunded.invoice_id, null);
      assert.equal(refunded.status, "past_due");
      subscriptions[0].status = "incomplete";
      await assert.rejects(current(), /ambiguous_subscription/);
      const p = prices.find((x) => x.id === priceFor(config, code))!;
      for (const bad of [
        { currency: "usd" },
        { unit_amount: 123 },
        { livemode: true },
        { tax_behavior: "exclusive" },
        { recurring: { ...p.recurring, interval_count: 12 } },
        { product: { ...product, name: "Autre" } },
      ]) {
        const saved = { ...p };
        Object.assign(p, bad);
        assert.ok(!(await api.validatePrice(code)));
        Object.assign(p, saved);
      }
      Object.assign(customer, { deleted: true });
      assert.equal((await current()).customer_deleted, true);
    },
  );
}

test("Stripe · deux onglets réutilisent une seule session, jamais avec une autre durée", async (t) => {
  const { api, subscriptions, customer, price } = provider(t, "premium_3m");
  const old = subscriptions.pop()!;
  const options = {
    offer: "premium_3m" as const,
    key: randomUUID(),
    success: config.origin + "/premium?billing=returned",
    cancel: config.origin + "/premium?billing=cancelled",
  };
  const session = {
    id: "cs_test_" + id(),
    livemode: false,
    customer: customerId,
    mode: "subscription",
    locale: "fr",
    status: "open",
    currency: "eur",
    expires_at: Math.floor(Date.now() / 1000) + 60,
    metadata: {
      ...customer.metadata,
      price: price.id,
      terms: config.termsVersion,
    },
    amount_total: 2499,
    payment_method_types: ["card"],
    success_url: options.success,
    cancel_url: options.cancel,
    line_items: { has_more: false, data: [{ price, quantity: 1 }] },
    url: "https://checkout.stripe.com/c/pay/cs_test_example",
  };
  const open: (typeof session)[] = [];
  let pending = false;
  t.mock.method(
    api.stripe.checkout.sessions,
    "list",
    async ({ status }: { status: string }) => ({
      data:
        pending && status === "complete"
          ? [{ ...session, status: "complete", payment_status: "unpaid" }]
          : open,
      has_more: false,
    }),
  );
  const create = t.mock.method(
    api.stripe.checkout.sessions,
    "create",
    async () => {
      open.push(session);
      return session;
    },
  );
  const pay = (offer: OfferCode) =>
    api.checkout(customerId, student, { ...options, offer });
  assert.equal((await pay("premium_3m")).reused, false);
  assert.equal((await pay("premium_3m")).reused, true);
  await assert.rejects(pay("premium_6m"), /checkout_pending/);
  open.pop();
  pending = true;
  await assert.rejects(pay("premium_3m"), /checkout_pending/);
  pending = false;
  subscriptions.push(
    { ...old, status: "canceled", id: "sub_old" },
    fixture("premium_6m").subscription,
  );
  await assert.rejects(pay("premium_3m"), /subscription_exists/);
  assert.equal(create.mock.callCount(), 1);
  assert.deepEqual(create.mock.calls[0].arguments[0]?.line_items, [
    { price: price.id, quantity: 1 },
  ]);
});

test("Stripe · webhooks de remboursement signés localement, relecture de la charge dans le bon compte", async (t) => {
  const { api } = provider(t, "premium_6m");
  const event = {
    id: "evt_" + id(),
    type: "refund.updated",
    api_version: Stripe.API_VERSION,
    livemode: false,
    data: { object: { object: "refund", id: "re_test", charge: "ch_test" } },
  };
  const payload = JSON.stringify(event);
  const signature = api.stripe.webhooks.generateTestHeaderString({
    payload,
    secret: config.secret,
  });
  const notice = verifyEvent(Buffer.from(payload), signature, config)!;
  assert.throws(() =>
    verifyEvent(Buffer.from(payload + " "), signature, config),
  );
  const charge = { id: "ch_test", livemode: false, customer: customerId };
  t.mock.method(api.stripe.charges, "retrieve", async () => charge);
  const resolved = await api.resolveEvent(notice);
  assert.equal(resolved?.account, config.account);
  assert.equal(resolved?.objectId, "re_test");
  assert.equal(resolved?.customerId, customerId);
  charge.livemode = true;
  await assert.rejects(api.resolveEvent(notice), /mode_mismatch/);
  t.mock.method(api.stripe.invoices, "retrieve", async () => ({
    id: "in_test",
    livemode: false,
    customer: customerId,
  }));
  for (const [type, object] of [
    [
      "credit_note.updated",
      {
        object: "credit_note",
        id: "cn_test",
        livemode: false,
        invoice: "in_test",
      },
    ],
    [
      "refund.created",
      { object: "refund", id: "re_test", payment_intent: "pi_test" },
    ],
  ] as const) {
    const text = JSON.stringify({ ...event, type, data: { object } });
    const signature = api.stripe.webhooks.generateTestHeaderString({
      payload: text,
      secret: config.secret,
    });
    const notice = verifyEvent(Buffer.from(text), signature, config)!;
    assert.equal((await api.resolveEvent(notice))?.customerId, customerId);
  }
});

test("Stripe · suppression en mode réel simulé, conservation du Customer et confirmation obligatoire de l’arrêt", async (t) => {
  const { api, subscription } = provider(t, "premium_6m", true);
  t.mock.method(api.stripe.checkout.sessions, "list", async () => ({
    data: [],
    has_more: false,
  }));
  const del = t.mock.method(api.stripe.customers, "del", async () => {
    throw Error("forbidden");
  });
  let confirmed = false;
  t.mock.method(api.stripe.subscriptions, "cancel", async () => {
    if (confirmed) subscription.status = "canceled";
    return subscription;
  });
  await assert.rejects(api.erase(customerId, student), /cancellation_failed/);
  confirmed = true;
  await api.erase(customerId, student);
  assert.equal(del.mock.callCount(), 0);
});

test("Stripe · catalogue simulé par défaut et préparation sandbox idempotente sur faux SDK", async (t) => {
  const account = t.mock.method(
    Stripe.resources.Accounts.prototype,
    "retrieve",
    async () => ({ id: config.account, object: "account" }),
  );
  assert.deepEqual((await inspectCatalogue([], {})).product, product.name);
  await assert.rejects(
    inspectCatalogue(["--apply-sandbox"], { ...env, STRIPE_MODE: "live" }),
    /sandbox_only/,
  );
  await assert.rejects(
    inspectCatalogue(["--apply-sandbox"], { ...env, VERCEL_ENV: "production" }),
    /sandbox_only/,
  );
  assert.equal(account.mock.callCount(), 0);
  const products: (typeof product)[] = [];
  const prices: ReturnType<typeof fixture>["price"][] = [];
  t.mock.method(Stripe.resources.Products.prototype, "list", () => products);
  const prod = t.mock.method(
    Stripe.resources.Products.prototype,
    "create",
    async () => {
      products.push(product);
      return product;
    },
  );
  t.mock.method(Stripe.resources.Prices.prototype, "list", () => prices);
  const create = t.mock.method(
    Stripe.resources.Prices.prototype,
    "create",
    async (params: { unit_amount: number }) => {
      const code = codes.find(
        (x) => catalogue[x].cents === params.unit_amount,
      )!;
      const { price } = fixture(code);
      prices.push(price);
      return price;
    },
  );
  const clean = {
    ...env,
    STRIPE_PRODUCT_ID: "",
    STRIPE_PRICE_PREMIUM_1M: "",
    STRIPE_PRICE_PREMIUM_3M: "",
    STRIPE_PRICE_PREMIUM_6M: "",
  };
  const result = await inspectCatalogue(["--apply-sandbox"], clean);
  assert.deepEqual(await inspectCatalogue(["--apply-sandbox"], env), result);
  assert.equal(prod.mock.callCount(), 1);
  assert.equal(create.mock.callCount(), 3);
  assert.ok(!JSON.stringify(result).includes(env.STRIPE_SECRET_KEY));
});

test("Stripe · contrôle en lecture seule des prix et du portail, y compris les anciens tarifs", async (t) => {
  const sdk = new Stripe(config.key);
  const portal = Object.getPrototypeOf(sdk.billingPortal.configurations);
  const features = {
    invoice_history: { enabled: true },
    payment_method_update: { enabled: true },
    subscription_update: { enabled: false },
    subscription_cancel: { enabled: true, mode: "at_period_end" },
  };
  t.mock.method(Stripe.resources.Accounts.prototype, "retrieve", async () => ({
    object: "account",
    id: config.account,
  }));
  t.mock.method(portal, "list", async () => ({
    has_more: false,
    data: [
      {
        active: true,
        id: "bpc_test",
        livemode: false,
        is_default: true,
        features,
      },
    ],
  }));
  const read = t.mock.method(
    Stripe.resources.Prices.prototype,
    "retrieve",
    async (id: string) => {
      const code = offerForPrice(config, id)!;
      return {
        ...fixture(code).price,
        id,
        product,
        active: id !== env.STRIPE_PREVIOUS_PRICE_IDS,
      };
    },
  );
  const result = await inspectCatalogue(["--check"], env);
  assert.ok("lectureSeule" in result && result.lectureSeule);
  assert.equal(read.mock.callCount(), 4);
  features.subscription_update.enabled = true;
  await assert.rejects(inspectCatalogue(["--check"], env), /invalid_portal/);
});
