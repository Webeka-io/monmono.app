import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { billingConfig, portalConfigured } from "@/lib/billing/policy";
import { stripeProvider } from "@/lib/billing/stripe";
import { stripeFixture } from "./stripe-fixture";

const id = (prefix: string) => prefix + "_" + randomBytes(10).toString("hex");
const env = {
  VERCEL: "1",
  VERCEL_ENV: "production",
  SUPABASE_ENV: "production",
  NEXT_PUBLIC_SUPABASE_URL: "https://rnlcflixvukjyrkcpqof.supabase.co",
  APP_URL: "https://www.monmono.app",
  BILLING_LIVE_AUTHORIZED: "true",
  BILLING_SALES_ENABLED: "false",
  STRIPE_MODE: "live",
  STRIPE_ACCOUNT_ID: id("acct"),
  STRIPE_SECRET_KEY: id("sk_live"),
  STRIPE_WEBHOOK_SECRET: id("whsec"),
  STRIPE_PRODUCT_ID: id("prod"),
  STRIPE_PRICE_PREMIUM_1M: id("price"),
  STRIPE_PRICE_PREMIUM_3M: id("price"),
  STRIPE_PRICE_PREMIUM_6M: id("price"),
  STRIPE_PORTAL_CONFIGURATION_ID: id("bpc"),
};
const config = billingConfig(env)!;
const student = randomUUID();
const customer = id("cus");
const returnUrl = env.APP_URL + "/app/parametres#mon-abonnement";

function harness(t: TestContext) {
  const api = stripeProvider(config);
  const { stripe } = api;
  const fix = stripeFixture(config, student, customer);
  const settings = {
    id: env.STRIPE_PORTAL_CONFIGURATION_ID,
    application: null,
    is_default: false,
    active: true,
    livemode: true,
    default_return_url: returnUrl,
    login_page: { enabled: false, url: null },
    metadata: { app: "monmono", product: config.product },
    features: {
      invoice_history: { enabled: true },
      payment_method_update: { enabled: true },
      customer_update: { enabled: false },
      subscription_update: { enabled: false },
      subscription_cancel: { enabled: false },
      subscription_pause: { enabled: false },
    },
  };
  const account = t.mock.method(stripe.accounts, "retrieve", async () => ({
    object: "account",
    id: config.account,
  }));
  const list = t.mock.method(stripe.billingPortal.configurations, "list", () =>
    assert.fail("Le portail partagé ne doit jamais être recherché"),
  );
  const read = t.mock.method(
    stripe.billingPortal.configurations,
    "retrieve",
    async (key: string): Promise<Record<string, unknown>> => {
      assert.equal(key, env.STRIPE_PORTAL_CONFIGURATION_ID);
      return settings;
    },
  );
  t.mock.method(stripe.customers, "retrieve", async () => fix.customer);
  const subscriptions = [fix.subscription];
  t.mock.method(stripe.subscriptions, "list", async () => ({
    data: subscriptions,
    has_more: false,
  }));
  const invoices = [fix.subscription.latest_invoice];
  t.mock.method(
    stripe.invoices,
    "list",
    async function* (params: { customer: string }) {
      assert.equal(params.customer, customer);
      yield* invoices;
    },
  );
  const result = {
    configuration: settings.id,
    customer,
    livemode: true,
    url: "https://billing.stripe.com/p/session/fixture",
  };
  const create = t.mock.method(
    stripe.billingPortal.sessions,
    "create",
    async () => result,
  );
  return {
    api,
    settings,
    result,
    list,
    read,
    create,
    account,
    subscriptions,
    invoices,
    ...fix,
  };
}

test("Ventes fermées · seul le portail dédié du titulaire est demandé", async (t) => {
  const { api, result, list, read, create } = harness(t);
  assert.equal(config.sales, false);
  assert.equal(await api.portal(customer, student), result.url);
  assert.equal(read.mock.callCount(), 1);
  assert.deepEqual(create.mock.calls[0].arguments[0], {
    configuration: env.STRIPE_PORTAL_CONFIGURATION_ID,
    customer,
    locale: "fr",
    return_url: returnUrl,
  });
  result.configuration = id("bpc");
  await assert.rejects(api.portal(customer, student), /invalid_portal/);
  assert.equal(list.mock.callCount(), 0);
});

test("Identifiant absent ou invalide · gestion conservée, aucun accès au portail partagé", async (t) => {
  const complete = {
    ...env,
    BILLING_SALES_ENABLED: "true",
    BILLING_CGV_VERSION: "v1",
    BILLING_CGV_URL: "https://example.test/terms",
    BILLING_SUPPORT_URL: "https://example.test/help",
    BILLING_WITHDRAWAL_URL: "https://example.test/withdrawal",
    BILLING_EMAIL_ENABLED: "true",
    BILLING_RESEND_KEY: id("re"),
    BILLING_EMAIL_FROM: "fixture@monmono.app",
    BILLING_LEGAL_APPROVED: "true",
  };
  assert.equal(billingConfig(complete)?.sales, true);
  assert.equal(
    billingConfig({ ...env, MONMONO_BILLING_SCHEMA: "20261216" }),
    null,
  );
  assert.equal(
    billingConfig({ ...env, BILLING_LIVE_AUTHORIZED: "false" }),
    null,
  );
  for (const bad of [undefined, "", " ", "bpc_", "bpc_foo/other", id("prod")]) {
    const cfg = billingConfig({
      ...complete,
      STRIPE_PORTAL_CONFIGURATION_ID: bad,
    });
    assert.ok(cfg && !cfg.sales);
    assert.equal(portalConfigured(cfg.mode, cfg.portalConfigurationId), false);
    const api = stripeProvider(cfg);
    const read = t.mock.method(api.stripe.accounts, "retrieve", () =>
      assert.fail(),
    );
    await assert.rejects(api.validatePortal(), /invalid_portal/);
    assert.equal(read.mock.callCount(), 0);
  }
  assert.equal(portalConfigured("test"), true);
  assert.equal(portalConfigured("test", "bad"), false);
});

test("Le portail général, un autre produit, un lien public ou des options non autorisées sont refusés", async (t) => {
  const { api, settings, read, list, create } = harness(t);
  for (const mismatch of [
    { id: id("bpc") },
    { active: false },
    { is_default: true },
    { livemode: false },
    { application: id("ca") },
    { metadata: null },
    { metadata: { ...settings.metadata, app: "other" } },
    { metadata: { ...settings.metadata, product: id("prod") } },
    { default_return_url: "https://example.test/" },
    { login_page: { enabled: true, url: "https://example.test/" } },
    ...Object.entries(settings.features).map(([field, value]) => ({
      features: { ...settings.features, [field]: { enabled: !value.enabled } },
    })),
  ]) {
    read.mock.mockImplementation(async () => ({ ...settings, ...mismatch }));
    await assert.rejects(api.portal(customer, student), /invalid_portal/);
  }
  read.mock.mockImplementation(async () => {
    throw Error("offline");
  });
  await assert.rejects(api.portal(customer, student), /offline/);
  assert.equal(list.mock.callCount(), 0);
  assert.equal(create.mock.callCount(), 0);
});

test("La session reste inaccessible si le client, un abonnement ou une facture appartient à une autre activité", async (t) => {
  const {
    api,
    subscriptions,
    invoices,
    create,
    customer: profile,
  } = harness(t);
  await assert.rejects(
    api.portal(customer, randomUUID()),
    /unmanaged_customer/,
  );
  const foreign = structuredClone(subscriptions[0]);
  foreign.status = "canceled";
  foreign.id = id("sub");
  foreign.metadata.app = "other";
  subscriptions.push(foreign);
  await assert.rejects(api.portal(customer, student), /unmanaged_subscription/);
  subscriptions.pop();
  const extra = structuredClone(invoices[0]);
  extra.lines.data[0].pricing.price_details.product = id("prod");
  invoices.push(extra);
  await assert.rejects(api.portal(customer, student), /unmanaged_invoice/);
  profile.metadata.app = "other";
  await assert.rejects(api.portal(customer, student), /unmanaged_customer/);
  assert.equal(create.mock.callCount(), 0);
});

test("Le compte Stripe est vérifié avant de récupérer la configuration", async (t) => {
  const { account, api, read, create } = harness(t);
  account.mock.mockImplementation(async () => ({
    object: "account",
    id: id("acct"),
  }));
  await assert.rejects(api.portal(customer, student), /unexpected_account/);
  assert.equal(read.mock.callCount(), 0);
  assert.equal(create.mock.callCount(), 0);
});
