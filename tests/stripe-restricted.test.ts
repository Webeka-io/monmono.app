import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { test, type TestContext } from "node:test";
import Stripe from "stripe";
import { checkCommerceRelease } from "../lib/billing/commerce-release";
import {
  billingConfig,
  validStripeKey,
  type BillingConfig,
} from "../lib/billing/policy";
import { stripeProvider, verifyEvent } from "../lib/billing/stripe";

const fake = (prefix: string) => prefix + "_" + randomBytes(16).toString("hex");
const restricted = fake("rk_live");
const standard = fake("sk_live");
const sandbox = fake("sk_test");
const production = {
  VERCEL: "1",
  VERCEL_ENV: "production",
  SUPABASE_ENV: "production",
  NEXT_PUBLIC_SUPABASE_URL: "https://rnlcflixvukjyrkcpqof.supabase.co",
  APP_URL: "https://www.monmono.app",
  MONMONO_BILLING_SCHEMA: "20261217130000",
  BILLING_LIVE_AUTHORIZED: "true",
  BILLING_SALES_ENABLED: "false",
  STRIPE_MODE: "live",
  STRIPE_SECRET_KEY: restricted,
  STRIPE_WEBHOOK_SECRET: fake("whsec"),
  STRIPE_ACCOUNT_ID: fake("acct"),
  STRIPE_PORTAL_CONFIGURATION_ID: fake("bpc"),
  STRIPE_PRODUCT_ID: fake("prod"),
  STRIPE_PRICE_PREMIUM_1M: fake("price"),
  STRIPE_PRICE_PREMIUM_3M: fake("price"),
  STRIPE_PRICE_PREMIUM_6M: fake("price"),
};

function offline(t: TestContext) {
  const block = () => assert.fail("Appel réseau interdit");
  const sdk = t.mock.method(
    Stripe.StripeResource.prototype,
    "_makeRequest",
    block,
  );
  const http = t.mock.method(globalThis, "fetch", block);
  t.after(() => {
    assert.equal(sdk.mock.callCount(), 0);
    assert.equal(http.mock.callCount(), 0);
  });
}

function signedEvent(config: BillingConfig, live: boolean) {
  const payload = JSON.stringify({
    id: fake("evt"),
    api_version: Stripe.API_VERSION,
    livemode: live,
    type: "invoice.paid",
    data: {
      object: {
        object: "invoice",
        id: fake("in"),
        customer: fake("cus"),
        livemode: live,
      },
    },
  });
  const signature = stripeProvider(
    config,
  ).stripe.webhooks.generateTestHeaderString({
    payload,
    secret: config.secret,
  });
  return { raw: Buffer.from(payload), signature };
}

test("Stripe réel · clés restreinte et standard, gestion seule et webhook signé hors ligne", async (t) => {
  offline(t);
  for (const key of [restricted, standard]) {
    const env = { ...production, STRIPE_SECRET_KEY: key };
    assert.equal(validStripeKey("live", key), true);
    assert.equal(checkCommerceRelease(env), "management");
    const config = billingConfig(env);
    assert.ok(config);
    assert.equal(config.mode, "live");
    assert.equal(config.sales, false);
    assert.equal(config.key === key, true);
    const provider = stripeProvider(config);
    await assert.rejects(provider.createCustomer("fixture"), /sales_closed/);
    const { raw, signature } = signedEvent(config, true);
    const event = verifyEvent(raw, signature, config);
    assert.equal(event?.mode, "live");
    assert.equal(event?.type, "invoice.paid");
    assert.equal(event?.account, production.STRIPE_ACCOUNT_ID);
    assert.throws(() =>
      verifyEvent(raw, signature, { ...config, secret: fake("whsec") }),
    );
    const testEvent = signedEvent(config, false);
    assert.throws(
      () => verifyEvent(testEvent.raw, testEvent.signature, config),
      /mode_mismatch/,
    );
    assert.equal(
      checkCommerceRelease({ ...env, BILLING_LIVE_AUTHORIZED: undefined }),
      "closed",
    );
    assert.equal(
      checkCommerceRelease({ ...env, BILLING_SALES_ENABLED: "true" }),
      null,
    );
  }
});

test("Stripe réel · les clés publiques, de test et malformées échouent aussi à la frontière du SDK", (t) => {
  offline(t);
  const config = billingConfig(production);
  assert.ok(config);
  for (const key of [
    fake("pk"),
    fake("pk_live"),
    fake("pk_test"),
    fake("rk_test"),
    sandbox,
    "",
    "   ",
    "rk_live_",
    "sk_live_",
    restricted + "-x",
    standard + "_x",
    restricted + "\nextra",
    standard + " extra",
    fake("rk_LIVE"),
    "x" + restricted,
  ]) {
    const env = { ...production, STRIPE_SECRET_KEY: key };
    assert.equal(validStripeKey("live", key), false);
    assert.equal(billingConfig(env) === null, true);
    assert.equal(checkCommerceRelease(env), null);
    assert.throws(() => stripeProvider({ ...config, key }), /mode_mismatch/);
  }
});

test("Stripe local et preview · seule la clé secrète de test passe les deux contrôles", (t) => {
  offline(t);
  const environments = [
    {
      VERCEL: undefined,
      VERCEL_ENV: "development",
      SUPABASE_ENV: "local",
      APP_URL: "http://127.0.0.1:3000",
      NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
    },
    {
      VERCEL: "1",
      VERCEL_ENV: "preview",
      SUPABASE_ENV: "preview",
      APP_URL: "https://preview.example.invalid",
      SUPABASE_PREVIEW_PROJECT_REF: "fiction",
      NEXT_PUBLIC_SUPABASE_URL: "https://fiction.supabase.co",
    },
  ];
  for (const scope of environments) {
    const env = {
      ...production,
      ...scope,
      STRIPE_MODE: "test",
      STRIPE_SECRET_KEY: sandbox,
    };
    const config = billingConfig(env);
    assert.ok(config);
    assert.equal(config.mode, "test");
    assert.equal(config.sales, false);
    const { raw, signature } = signedEvent(config, false);
    assert.equal(verifyEvent(raw, signature, config)?.mode, "test");
    for (const key of [
      restricted,
      standard,
      fake("rk_test"),
      fake("pk_test"),
      fake("pk_live"),
    ]) {
      assert.equal(validStripeKey("test", key), false);
      assert.equal(
        billingConfig({ ...env, STRIPE_SECRET_KEY: key }) === null,
        true,
      );
      assert.throws(() => stripeProvider({ ...config, key }), /mode_mismatch/);
      assert.throws(
        () => verifyEvent(raw, signature, { ...config, key }),
        /mode_mismatch/,
      );
    }
    const forced = {
      ...env,
      STRIPE_MODE: "live",
      STRIPE_SECRET_KEY: restricted,
    };
    assert.equal(billingConfig(forced) === null, true);
    assert.equal(checkCommerceRelease(forced), null);
  }
});
