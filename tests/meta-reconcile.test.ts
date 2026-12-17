import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import Stripe from "stripe";
import type { BillingConfig } from "@/lib/billing/policy";
import { stripeProvider } from "@/lib/billing/stripe";
import {
  reconcileCandidates,
  reconcileMarketing,
} from "@/lib/marketing/reconcile";
import { stripeFixture } from "./stripe-fixture";

function simulation(t: TestContext) {
  const config: BillingConfig = {
    mode: "live",
    account: "acct_localtest",
    key: "sk_live_" + randomUUID().replaceAll("-", ""),
    price: "price_month",
    product: "prod_premium",
    secret: "",
    origin: "https://example.test",
    previousPrices: [],
    sales: false,
  };
  const row = {
    user: randomUUID(),
    customer: "cus_simulation",
    subscription: "sub_simulation",
    invoice: "in_simulation",
  };
  const { customer, subscription, intent, price } = stripeFixture(
    config,
    row.user,
    row.customer,
    row.subscription,
  );
  subscription.latest_invoice.id = row.invoice;
  const paid = Math.floor(Date.now() / 1000) - 120;
  const invoice = {
    ...subscription.latest_invoice,
    billing_reason: "subscription_create",
    status_transitions: { paid_at: paid },
  };
  const history = { has_more: false, data: [invoice] };
  const checkout = {
    id: "cs_live_simulation",
    livemode: true,
    status: "complete",
    mode: "subscription",
    payment_status: "paid",
    created: paid - 25,
    currency: "eur",
    amount_total: 999,
    subscription: row.subscription,
    customer: row.customer,
    invoice: row.invoice,
    metadata: { ...subscription.metadata },
    line_items: {
      has_more: false,
      data: [{ price: { ...price }, quantity: 1 }],
    },
  };
  const completed = { has_more: false, data: [checkout] };
  // Catch any SDK request not explicitly handled by the doubles below.
  const network = t.mock.method(
    Object.getPrototypeOf(Stripe.createNodeHttpClient()),
    "makeRequest",
    async () => {
      throw new Error("Réseau désactivé");
    },
  );
  t.after(() => assert.equal(network.mock.callCount(), 0));
  const stripe = new Stripe(config.key);
  const resources = Stripe.resources;
  t.mock.method(resources.Accounts.prototype, "retrieve", async () => ({
    object: "account",
    id: config.account,
  }));
  t.mock.method(
    resources.Customers.prototype,
    "retrieve",
    async () => customer,
  );
  t.mock.method(resources.Subscriptions.prototype, "list", async () => ({
    data: [subscription],
    has_more: false,
  }));
  t.mock.method(
    resources.PaymentIntents.prototype,
    "retrieve",
    async () => intent,
  );
  const invoices = t.mock.method(
    resources.Invoices.prototype,
    "list",
    async () => history,
  );
  const sessions = t.mock.method(
    stripe.checkout.sessions,
    "list",
    async () => completed,
  );
  const { current } = stripeProvider(config);
  const actions: { action: string; input: Record<string, string> }[] = [];
  const store: Parameters<typeof reconcileCandidates>[3] = async (
    action,
    input,
  ) => {
    if (action === "candidates") return [row];
    actions.push({ action, input });
  };
  async function run() {
    actions.length = 0;
    await reconcileCandidates(config, stripe, current, store);
    return [...actions];
  }
  return {
    checkout,
    completed,
    history,
    invoice,
    invoices,
    subscription,
    customer,
    intent,
    sessions,
    run,
    paid,
    row,
    config,
    stripe,
    current,
    store,
    actions,
  };
}

test("Premier règlement vérifié après activation différée, date Stripe et preuve minimale", async (t) => {
  const { subscription, run, invoices, sessions, paid, row, checkout } =
    simulation(t);
  subscription.status = "incomplete";
  assert.deepEqual(await run(), [
    { action: "skip", input: { reason: "stripe_unverified" } },
  ]);
  assert.equal(invoices.mock.callCount(), 0);
  subscription.status = "active";
  subscription.latest_invoice.status = "open";
  assert.deepEqual(await run(), [
    { action: "skip", input: { reason: "stripe_unverified" } },
  ]);
  subscription.latest_invoice.status = "paid";
  const proof = [
    {
      action: "subscribe",
      input: {
        user: row.user,
        invoice: row.invoice,
        amount: "999",
        session: createHash("sha256").update(checkout.id).digest("hex"),
        paid_at: new Date(paid * 1000).toISOString(),
      },
    },
  ];
  assert.deepEqual(await run(), proof);
  assert.deepEqual(invoices.mock.calls[0].arguments[0], {
    customer: row.customer,
    limit: 100,
  });
  assert.equal(
    sessions.mock.calls[0].arguments[0]?.subscription,
    row.subscription,
  );
  assert.deepEqual(await run(), proof); // same key for the RPC's unique constraint
});

test("Retour, renouvellement, historique partiel ou ancien abonnement offert ne sont pas des acquisitions", async (t) => {
  const { invoice, history, run, sessions } = simulation(t);
  const skip = [{ action: "skip", input: { reason: "stripe_history" } }];
  invoice.billing_reason = "subscription_cycle";
  assert.deepEqual(await run(), skip);
  invoice.billing_reason = "subscription_create";
  history.has_more = true;
  assert.deepEqual(await run(), skip);
  history.has_more = false;
  const old = {
    ...invoice,
    id: "in_old",
    parent: {
      ...invoice.parent,
      subscription_details: { subscription: "sub_old" },
    },
  };
  history.data.push(old);
  assert.deepEqual(await run(), skip);
  old.amount_paid = 0;
  assert.deepEqual(await run(), skip);
  assert.equal(sessions.mock.callCount(), 0);
  old.status = "void";
  Object.assign(old, { status_transitions: { paid_at: null } });
  assert.equal((await run())[0].action, "subscribe");
});

test("Refus, remboursement, période hors délai et identité incohérente ne sont jamais mis en file", async (t) => {
  const { customer, intent, subscription, invoice, run, sessions } =
    simulation(t);
  const skip = [{ action: "skip", input: { reason: "stripe_unverified" } }];
  const owner = customer.metadata.owner;
  customer.metadata.owner = "other";
  assert.deepEqual(await run(), skip);
  customer.metadata.owner = owner;
  intent.latest_charge.amount_refunded = 999;
  assert.deepEqual(await run(), skip);
  intent.latest_charge.amount_refunded = 0;
  subscription.latest_invoice.amount_paid = 0;
  assert.deepEqual(await run(), skip);
  subscription.latest_invoice.amount_paid = 999;
  invoice.status_transitions.paid_at -= 7 * 86400;
  assert.deepEqual(await run(), [
    { action: "skip", input: { reason: "stripe_expired" } },
  ]);
  assert.equal(sessions.mock.callCount(), 0);
});

test("La session complète et payée correspond à l'abonnement, au compte et au prix", async (t) => {
  const { completed, checkout, run } = simulation(t);
  const skip = [{ action: "skip", input: { reason: "stripe_checkout" } }];
  for (const modify of [
    () => (checkout.livemode = false),
    () => (checkout.subscription = "sub_other"),
    () => (checkout.invoice = "in_other"),
    () => (checkout.amount_total = 1000),
    () => (checkout.payment_status = "unpaid"),
    () => (checkout.customer = "cus_other"),
    () => (checkout.metadata.owner = "other"),
    () => (checkout.line_items.data[0].quantity = 2),
    () => (checkout.line_items.data[0].price.product = "prod_studio"),
  ]) {
    const before = structuredClone(checkout);
    modify();
    assert.deepEqual(await run(), skip);
    Object.assign(checkout, before);
  }
  completed.data.push(checkout);
  assert.deepEqual(await run(), skip);
});

test("Une erreur Stripe produit un motif agrégé sans détail, le rapprochement suivant peut reprendre", async (t) => {
  const { invoices, run } = simulation(t);
  invoices.mock.mockImplementationOnce(async () => {
    throw new Stripe.errors.StripeConnectionError({ message: "private" });
  });
  assert.deepEqual(await run(), [
    { action: "skip", input: { reason: "stripe_temporary" } },
  ]);
  assert.equal((await run())[0].action, "subscribe");
});

test("Le travail est borné par pages et interdit en test et sans configuration", async (t) => {
  const { config, stripe, current, store, actions, row, invoices } =
    simulation(t);
  const env = process.env;
  process.env = { NODE_ENV: "test" };
  t.after(() => {
    process.env = env;
  });
  await reconcileMarketing();
  await reconcileCandidates(
    { ...config, mode: "test" },
    stripe,
    current,
    store,
  );
  assert.deepEqual(actions, []);
  assert.equal(invoices.mock.callCount(), 0);
  const rows = Array.from({ length: 50 }, () => ({
    ...row,
    user: randomUUID(),
  })).sort((a, b) => a.user.localeCompare(b.user));
  const reads: Record<string, string>[] = [];
  let skipped = 0;
  await reconcileCandidates(config, stripe, current, async (action, input) => {
    if (action === "candidates") {
      reads.push(input);
      return input.after ? [] : rows;
    }
    assert.deepEqual(
      { action, input },
      { action: "skip", input: { reason: "stripe_unverified" } },
    );
    skipped++;
  });
  assert.equal(skipped, 50);
  assert.deepEqual(reads, [{}, { after: rows.at(-1)!.user }]);
});

for (const [months, code, cents] of [
  [3, "premium_3m", 2499],
  [6, "premium_6m", 3999],
] as const) {
  test(
    "Le premier règlement de " +
      months +
      " mois reprend le total vérifié de la facture",
    async (t) => {
      const { run, checkout, subscription, intent, invoice, config } =
        simulation(t);
      const id = "price_" + code;
      config.prices = { [code]: id };
      const item = subscription.items.data[0];
      item.current_period_end =
        item.current_period_start + (months === 3 ? 90 : 182) * 86400;
      Object.assign(item.price, {
        id,
        unit_amount: cents,
        unit_amount_decimal: String(cents),
      });
      item.price.recurring.interval_count = months;
      Object.assign(checkout.line_items.data[0].price, item.price);
      checkout.metadata.price = subscription.metadata.price = id;
      checkout.amount_total =
        intent.amount_received =
        intent.latest_charge.amount =
          cents;
      for (const f of [subscription.latest_invoice, invoice]) {
        f.amount_paid =
          f.amount_due =
          f.total =
          f.payments.data[0].amount_paid =
            cents;
        const line = f.lines.data[0];
        line.period.end = item.current_period_end;
        line.pricing.price_details.price = id;
        line.amount = cents;
      }
      const [payment] = await run();
      assert.equal(payment.action, "subscribe");
      assert.equal(payment.input.amount, String(cents));
      checkout.amount_total = 999;
      assert.equal((await run())[0].action, "skip");
    },
  );
}
