import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { test, type TestContext } from "node:test";
import Stripe from "stripe";
import { POST } from "@/app/api/billing/webhook/route";

function fixture(t: TestContext, peek: unknown, legacy = false) {
  const id = () => randomBytes(12).toString("hex");
  const account = "acct_" + id();
  const customer = "cus_" + id();
  const secret = "whsec_" + id();
  const key = "sk_test_" + id();
  const original = process.env;
  process.env = {
    NODE_ENV: "test",
    APP_URL: "http://127.0.0.1:3000",
    SUPABASE_ENV: "local",
    NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: id(),
    SUPABASE_SECRET_KEY: id(),
    BILLING_ENABLED: "true",
    BILLING_MODE: "test",
    BILLING_SALES_ENABLED: "false",
    STRIPE_SECRET_KEY: key,
    STRIPE_WEBHOOK_SECRET: secret,
    STRIPE_PRODUCT_ID: "prod_" + id(),
    STRIPE_PRICE_ID: "price_" + id(),
    ...(!legacy && { STRIPE_ACCOUNT_ID: account, STRIPE_MODE: "test" }),
  };
  t.after(() => {
    process.env = original;
  });
  const calls: string[] = [];
  t.mock.method(
    Stripe.StripeResource.prototype,
    "_makeRequest",
    async (method: string, path: string) => {
      calls.push(path);
      assert.equal(method, "GET");
      if (path === "/v1/account") return { object: "account", id: account };
      if (path === "/v1/customers/" + customer)
        return { deleted: true, id: customer };
      if (path === "/v1/subscriptions" || path === "/v1/invoices")
        return { data: [], has_more: false };
      assert.fail("Appel Stripe inattendu");
    },
  );
  t.mock.method(globalThis, "fetch", async (input: string, init: RequestInit) => {
    const path = new URL(input).pathname;
    if (path === "/rest/v1/entitlements") {
      calls.push("entitlements");
      assert.equal(init.method, "GET");
      return Response.json([]); // No student remains after account erasure.
    }
    assert.equal(path, "/rest/v1/rpc/invoice_book");
    const { p_action, p_input } = JSON.parse(String(init.body));
    calls.push(p_action);
    if (p_action === "peek") {
      assert.deepEqual(p_input, { account, mode: "test", customer });
      if (peek instanceof Error)
        return Response.json({ message: "unavailable" }, { status: 403 });
      return Response.json(peek);
    }
    if (p_action === "load") return Response.json(peek);
    if (p_action === "save") return Response.json({ count: 0 });
    assert.fail("Écriture inattendue");
  });
  const payload = JSON.stringify({
    id: "evt_" + id(),
    type: "customer.deleted",
    livemode: false,
    api_version: Stripe.API_VERSION,
    data: { object: { object: "customer", id: customer, deleted: true } },
  });
  const signature = new Stripe(key).webhooks.generateTestHeaderString({
    payload,
    secret,
  });
  const send = () =>
    POST(
      new Request("http://127.0.0.1:3000/api/billing/webhook", {
        method: "POST",
        headers: { "stripe-signature": signature },
        body: payload,
      }),
    );
  return { calls, send, customer };
}

test("Webhook partagé · un client étranger est ignoré avant toute écriture", async (t) => {
  const { calls, send } = fixture(t, { pending: true });
  assert.equal((await send()).status, 204);
  assert.deepEqual(calls, ["/v1/account", "peek"]);
});

for (const peek of [new Error(), {}]) {
  const reason = peek instanceof Error ? "refusée" : "invalide";
  test("Webhook partagé · lecture " + reason, async (t) => {
    const { calls, send } = fixture(t, peek);
    t.mock.method(console, "error", () => {});
    assert.equal((await send()).status, 503);
    assert.deepEqual(calls, ["/v1/account", "peek"]);
  });
}

test("Webhook partagé · finance_sync conserve le rapprochement après suppression", async (t) => {
  const { calls, send, customer } = fixture(t, {
    owner: "a".repeat(64),
    marker: "b".repeat(64),
    revision: 1,
    at: new Date().toISOString(),
    existing: [],
  });
  assert.equal((await send()).status, 204);
  assert.deepEqual(calls.slice(0, 2), ["/v1/account", "peek"]);
  assert.deepEqual(calls.slice(2).sort(), [
    "/v1/customers/" + customer,
    "/v1/invoices",
    "/v1/subscriptions",
    "entitlements",
    "load",
    "save",
  ]);
});

test("Webhook · l’ancien bac à sable mensuel garde la synchronisation des droits", async (t) => {
  const { calls, send } = fixture(t, null, true);
  assert.equal((await send()).status, 204);
  assert.deepEqual(calls, ["entitlements"]);
});
