import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { inspectReads } from "../scripts/stripe-permissions";
import { stripeProvider } from "../lib/billing/stripe";
import type { BillingConfig } from "../lib/billing/policy";

const fake = (prefix: string) => prefix + "_" + randomBytes(10).toString("hex");
const config: BillingConfig = {
  account: fake("acct"),
  key: fake("rk_live"),
  secret: fake("whsec"),
  mode: "live",
  origin: "https://www.monmono.app",
  product: fake("prod"),
  previousPrices: [],
  portalConfigurationId: fake("bpc"),
  price: fake("price"),
  sales: false,
};
const collections = [
  "customers",
  "subscriptions",
  "invoices",
  "checkout",
  "paymentIntents",
  "charges",
  "refunds",
  "creditNotes",
  "disputes",
  "balanceTransactions",
];
function fixture() {
  const calls: string[] = [];
  const lists = Object.fromEntries(
    collections.map((key) => [
      key,
      {
        async list(params: unknown) {
          assert.deepEqual(params, { created: { lt: 1 }, limit: 1 });
          calls.push(key);
          if (key === "charges")
            throw Object.assign(Error("sensitive"), { statusCode: 403 });
          if (key === "invoices")
            return {
              object: "list",
              data: [{ id: "unexpected" }],
              has_more: false,
            };
          return { object: "list", data: [], has_more: false };
        },
      },
    ]),
  );
  const provider = {
    async checkAccount() {
      calls.push("account");
    },
    async validatePrice(code: string) {
      calls.push(code);
      return true;
    },
    async validatePortal() {
      calls.push("portal");
      return config.portalConfigurationId;
    },
    stripe: { ...lists, checkout: { sessions: lists.checkout } },
  } as unknown as ReturnType<typeof stripeProvider>;
  return { provider, calls };
}
test("Clé restreinte · vérifications en lecture, filtres temporels et résultat sans donnée privée", async () => {
  const { provider, calls } = fixture();
  const result = await inspectReads(config, provider);
  assert.deepEqual(calls, [
    "account",
    "premium_1m",
    "premium_3m",
    "premium_6m",
    "portal",
    ...collections,
  ]);
  assert.equal(result.charges, "DENIED");
  assert.equal(result.invoices, "INVALID");
  assert.equal(Object.values(result).filter((r) => r === "OK").length, 13);
  assert.doesNotMatch(
    JSON.stringify(result),
    /sensitive|unexpected|rk_live|whsec/,
  );
});
test("Clé restreinte · arrêt avant toute autre lecture si le compte ne peut pas être confirmé", async () => {
  const { provider, calls } = fixture();
  for (const other of [
    { sales: true },
    { account: undefined },
    { mode: "test" as const },
    { key: fake("sk_live") },
    { portalConfigurationId: undefined },
  ])
    await assert.rejects(
      inspectReads({ ...config, ...other }, provider),
      /scope/,
    );
  provider.checkAccount = async () => {
    throw Object.assign(Error("sensitive"), { statusCode: 401 });
  };
  assert.deepEqual(await inspectReads(config, provider), { account: "AUTH" });
  assert.deepEqual(calls, []);
});
