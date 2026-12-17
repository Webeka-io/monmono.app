import { test } from "node:test";
import assert from "node:assert/strict";
import { offer } from "@/lib/billing/offer";
import { permissions, selectPlan } from "@/lib/billing/policy";
import { quotaRules } from "@/lib/billing/quotas";

const now = Date.parse("2027-03-26T14:00:00Z");
const scope = { pilot: true, billing: true, scope: "test" as const };
const active = {
  pilot: false,
  stripe_mode: "test" as const,
  status: "active",
  current_period_end: "2027-04-26T14:00:00Z",
};

test("Freemium dès l’inscription, même si l’ancienne date d’essai reste configurée", () => {
  const legacy = { PACO_TRIAL_START: new Date(now).toISOString() };
  for (const days of [0, 1, 6, 7, 30]) {
    const plan = selectPlan(null, scope, now + days * 86_400_000);
    assert.equal(plan, "free");
    const access = permissions(plan, legacy);
    assert.equal(
      access.exam || access.personalized || access.fullHistory,
      false,
    );
    assert.equal(quotaRules(plan, legacy).transcribe.lifetime, 1);
    assert.deepEqual(quotaRules(plan, legacy).chat, { day: 3, month: 30 });
    assert.equal(quotaRules(plan, legacy).analysis.month, 2);
  }
  assert.equal(offer.free, 120);
});

test("Une échéance future, un essai Stripe ou un paiement en attente n’ouvrent pas Premium", () => {
  assert.equal(selectPlan(active, scope, now), "free");
  for (const status of [
    "active",
    "incomplete",
    "trialing",
    "past_due",
    "unpaid",
  ]) {
    assert.equal(
      selectPlan({ ...active, status, paid_until: null }, scope, now),
      "free",
    );
  }
  assert.equal(
    selectPlan(
      { ...active, status: "trialing", paid_until: active.current_period_end },
      scope,
      now,
    ),
    "free",
  );
});

test("Seule la période acquittée ouvre Premium, le pilote reste un droit distinct", () => {
  const paid = {
    ...active,
    paid_from: new Date(now).toISOString(),
    paid_until: active.current_period_end,
    invoice_id: "in_local",
  };
  assert.equal(selectPlan(paid, scope, now - 1), "free");
  assert.equal(selectPlan(paid, scope, now), "premium");
  assert.equal(selectPlan(paid, scope, Date.parse(paid.paid_until)), "free");
  assert.equal(selectPlan({ ...paid, paid_until: null }, scope, now), "free");
  assert.equal(selectPlan({ ...active, pilot: true }, scope, now), "pilot");
  assert.equal(
    selectPlan({ ...active, pilot: true }, { ...scope, pilot: false }, now),
    "free",
  );
  assert.equal(selectPlan({ ...paid, pilot: true }, scope, now), "premium");
});
