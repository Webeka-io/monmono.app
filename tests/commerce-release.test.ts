import { randomBytes } from "node:crypto";
import test from "node:test";
import assert from "node:assert/strict";
import { checkCommerceRelease } from "../lib/billing/commerce-release";
import { termsRevision, commercePaths, seller } from "../lib/billing/commerce";
import { billingConfig } from "../lib/billing/policy";

const fake = (prefix: string) => prefix + "_" + randomBytes(16).toString("hex");
const env: Record<string, string | undefined> = {
  VERCEL: "1",
  VERCEL_ENV: "production",
  SUPABASE_ENV: "production",
  APP_URL: "https://www.monmono.app",
  NEXT_PUBLIC_SUPABASE_URL: "https://rnlcflixvukjyrkcpqof.supabase.co",
  STRIPE_MODE: "live",
  STRIPE_SECRET_KEY: fake("sk_" + "live"),
  STRIPE_PRODUCT_ID: fake("prod"),
  STRIPE_ACCOUNT_ID: fake("acct"),
  STRIPE_WEBHOOK_SECRET: fake("whsec"),
  STRIPE_PRICE_PREMIUM_1M: fake("price"),
  STRIPE_PRICE_PREMIUM_3M: fake("price"),
  STRIPE_PRICE_PREMIUM_6M: fake("price"),
  STRIPE_PORTAL_CONFIGURATION_ID: fake("bpc"),
  MONMONO_BILLING_SCHEMA: "20261217130000",
  BILLING_SALES_ENABLED: "false",
};
test("Livraison · paiement impossible en compatibilité ou en gestion, aucun prestataire appelé", () => {
  assert.equal(checkCommerceRelease(env), "closed");
  assert.equal(
    checkCommerceRelease({ ...env, MONMONO_BILLING_SCHEMA: "20261216" }),
    "closed",
  );
  assert.equal(
    checkCommerceRelease({ ...env, BILLING_SALES_ENABLED: "true" }),
    null,
  );
  const management = { ...env, BILLING_LIVE_AUTHORIZED: "true" };
  assert.equal(checkCommerceRelease(management), "management");
  assert.equal(billingConfig(management)?.sales, false);
  assert.equal(
    checkCommerceRelease({
      ...management,
      STRIPE_SECRET_KEY: env.STRIPE_SECRET_KEY + "\n",
      STRIPE_WEBHOOK_SECRET: " " + env.STRIPE_WEBHOOK_SECRET + "\r\n",
    }),
    "management",
  );
  for (const field of ["STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET"]) {
    for (const bad of [fake("sk_test"), " ", env[field] + "\nx"])
      assert.equal(checkCommerceRelease({ ...management, [field]: bad }), null);
  }
  assert.equal(
    checkCommerceRelease({ ...management, MONMONO_BILLING_SCHEMA: "20261216" }),
    null,
  );
  assert.equal(
    checkCommerceRelease({ ...management, BILLING_SALES_ENABLED: "true" }),
    null,
  );
  assert.equal(
    checkCommerceRelease({ ...management, STRIPE_PORTAL_CONFIGURATION_ID: "" }),
    null,
  );
  assert.equal(
    checkCommerceRelease({ ...management, STRIPE_WEBHOOK_SECRET: undefined }),
    null,
  );
  assert.ok(Object.values(seller(management)).every((v) => v === null));
});
test("Livraison · CGV de la version servie, vendeur, médiateur, liens et expéditeur requis ensemble", () => {
  const launch = {
    ...env,
    BILLING_LIVE_AUTHORIZED: "true",
    BILLING_SALES_ENABLED: "true",
    BILLING_LEGAL_APPROVED: "true",
    BILLING_CGV_VERSION: termsRevision,
    ...Object.fromEntries(
      Object.entries(commercePaths).map(([k, v]) => [k, env.APP_URL + v]),
    ),
    BILLING_SUPPORT_EMAIL: "test@example.invalid",
    BILLING_SUPPORT_PHONE: "0000000000",
    BILLING_SELLER_NAME: "Démonstration",
    BILLING_SELLER_ADDRESS: "Exemple",
    BILLING_SELLER_REGISTRATION: "Exemple",
    BILLING_SELLER_VAT: "Exemple",
    BILLING_MEDIATOR_NAME: "Exemple",
    BILLING_MEDIATOR_ADDRESS: "Exemple",
    BILLING_MEDIATOR_URL: "https://example.invalid",
    BILLING_EMAIL_ENABLED: "true",
    BILLING_EMAIL_FROM: "fixture@monmono.app",
    BILLING_RESEND_KEY: fake("re"),
  };
  assert.equal(checkCommerceRelease(launch), "sales");
  for (const key of Object.keys(launch).filter((k) => k.startsWith("BILLING_")))
    assert.equal(
      checkCommerceRelease({ ...launch, [key]: undefined }),
      null,
      key,
    );
  for (const [key, value] of Object.entries({
    BILLING_CGV_VERSION: "obsolete",
    BILLING_EMAIL_FROM: "test@example.invalid",
    BILLING_MEDIATOR_URL: "http://example.invalid",
    BILLING_SUPPORT_URL: "https://example.invalid",
    BILLING_EMAIL_ENABLED: "false",
    BILLING_RESEND_KEY: "invalid",
  }))
    assert.equal(checkCommerceRelease({ ...launch, [key]: value }), null, key);
});
