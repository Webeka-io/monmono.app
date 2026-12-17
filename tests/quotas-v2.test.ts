import { test } from "node:test";
import assert from "node:assert/strict";
import { catalogue, codes } from "@/lib/billing/catalogue";
import { permissions } from "@/lib/billing/policy";
import { quotaRules, quotaVersion } from "@/lib/billing/quotas";
import { paidCredit } from "@/lib/vocal/policy";
import { context } from "@/lib/ai/context";
import { emptyData } from "@/lib/model";

test("V2 — anciennes variables ignorées, quotas distincts, coupure ciblée", () => {
  const deployed = {
    PACO_FREE_CHAT_LIMIT: "5",
    PACO_CHAT_LIMIT: "50",
    PACO_ANALYSIS_LIMIT: "12",
    PACO_TRANSCRIBE_LIMIT: "10",
  };
  assert.equal(quotaVersion, "launch-2");
  assert.deepEqual(quotaRules("free", deployed), {
    chat: { day: 3, month: 30 },
    analysis: { month: 2 },
    transcribe: { day: null, month: null, lifetime: 1 },
    perMinute: 5,
  });
  const premium = {
    chat: { day: 30, month: 300 },
    analysis: { month: 30 },
    transcribe: { day: 10, month: 30, lifetime: null },
    perMinute: 5,
  };
  for (const plan of ["premium", "pilot"] as const)
    assert.deepEqual(quotaRules(plan, deployed), premium);
  for (const n of ["-1", "1.5", " 2", "0", "", "1e2", "10001"]) {
    const rules = permissions("premium", { PACO_V2_PREMIUM_ANALYSIS_MONTH: n });
    assert.equal(rules.analysisLimit, 0);
    assert.equal(rules.chatLimit, 30);
    assert.equal(rules.transcribeLimit, 10);
    assert.equal(
      permissions("free", { PACO_V2_FREE_CHAT_MONTH: n }).chatLimit,
      0,
    );
    assert.equal(
      permissions("free", { PACO_V2_FREE_TRANSCRIBE_LIFETIME: n }).voice,
      false,
    );
  }
  assert.equal(
    permissions("free", { PACO_V2_FREE_TRANSCRIBE_LIFETIME: "2" }).voice,
    false,
  );
  assert.equal(
    quotaRules("pilot", { PACO_RATE_PER_MINUTE: "61" }).perMinute,
    0,
  );
});

test("V2 — aucune mémoire des leçons ni de la conversation en Découverte", () => {
  const data = emptyData();
  const free = context(
    data,
    1,
    [
      {
        role: "user",
        revision: 1,
        status: "complete",
        content: "un message",
        id: "a",
        created_at: "",
        user_id: "",
        conversation_id: "",
      },
    ],
    false,
  );
  assert.deepEqual(free.échanges, []);
  assert.deepEqual(free.leçons, []);
  assert.equal(free.dernierObjectif, null);
});

test("V2 — mois anniversaires UTC bornés par les échéances payées, trois durées", () => {
  const dates = [
    "2027-01-31",
    "2027-02-28",
    "2027-03-31",
    "2027-04-30",
    "2027-05-31",
    "2027-06-30",
    "2027-07-31",
  ].map((x) => x + "T21:15:00.000Z");
  for (const code of codes) {
    const { months, cents } = catalogue[code];
    const end = dates[months];
    const price = {
      id: "price_test",
      livemode: false,
      unit_amount: cents,
      currency: "eur",
      product: "prod_test",
      active: true,
      tax_behavior: "inclusive",
      recurring: { interval: "month", interval_count: months },
    };
    const subscription = {
      id: "sub_test",
      customer: "cus_test",
      status: "active",
      livemode: false,
      pause_collection: null,
      latest_invoice: { status: "paid", currency: "eur", amount_paid: cents },
      items: {
        data: [
          {
            price,
            quantity: 1,
            current_period_start: Date.parse(dates[0]) / 1000,
            current_period_end: Date.parse(end) / 1000,
          },
        ],
      },
    };
    const proof = {
      price: price.id,
      product: price.product,
      offerCode: code,
      subscription: subscription.id,
      customer: subscription.customer,
      end,
    };
    for (let i = 0; i < months; i++) {
      const expected = {
        plan: "premium",
        limit: 1200,
        start: dates[i],
        end: dates[i + 1],
      };
      assert.deepEqual(
        paidCredit(subscription, proof, Date.parse(dates[i])),
        expected,
      );
      assert.deepEqual(
        paidCredit(subscription, proof, Date.parse(dates[i + 1]) - 1),
        expected,
      );
    }
    assert.equal(paidCredit(subscription, proof, Date.parse(end)), null);
    assert.equal(
      paidCredit(subscription, { ...proof, live: true }, Date.parse(dates[0])),
      null,
    );
    assert.equal(
      paidCredit(
        {
          ...subscription,
          latest_invoice: { ...subscription.latest_invoice, amount_paid: 1 },
        },
        proof,
        Date.parse(dates[0]),
      ),
      null,
    );
  }
});
