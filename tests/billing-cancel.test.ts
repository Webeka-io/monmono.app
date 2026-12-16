import { test } from "node:test";
import assert from "node:assert/strict";
import { changeSchema, renewalDecision } from "@/lib/billing/cancel";
import { receiptText } from "@/lib/billing/receipt-mail";
import type { BillingRequest } from "@/lib/billing/sync";
import type { Snapshot } from "@/lib/billing/stripe";
import { POST as cancel } from "@/app/api/billing/cancel/route";
import { POST as reactivate } from "@/app/api/billing/reactivate/route";
import { GET as receipt } from "@/app/api/billing/receipt/route";

const periodEnd = "2026-07-14T12:23:00Z";
const start = "2026-06-14T12:23:00Z";
const row: BillingRequest = {
  id: "fixture",
  user_id: "student",
  customer_id: "cus_local",
  subscription_id: "sub_local",
  kind: "cancel",
  mode: "test",
  requested_at: start,
  status: "pending",
  effective_at: null,
  confirmed_at: null,
  expected_end: periodEnd,
  attempts: 0,
  last_checked: null,
  reason: null,
  email_state: null,
  email_attempts: 0,
  first_attempt_at: null,
  last_attempt_at: null,
};
const paid: Snapshot = {
  status: "active",
  subscription_id: row.subscription_id,
  mode: "test",
  current_period_start: start,
  current_period_end: periodEnd,
  cancel_at_period_end: false,
  cancel_at: null,
  invoice_id: "in_local",
  price_id: "price_local",
};
const now = Date.parse(start) + 86400000;
const stopped = { ...paid, cancel_at_period_end: true, cancel_at: periodEnd };
const resume = { ...row, kind: "reactivate" } as const;

test("Confirmation explicite du prix et de l’échéance, sans paramètres Stripe fournis par le navigateur", () => {
  const confirmed = { confirmed: true, periodEnd };
  const { cancel, reactivate } = changeSchema;
  assert.ok(cancel.safeParse(confirmed).success);
  assert.ok(cancel.safeParse({ ...confirmed, periodEnd: null }).success);
  for (const body of [
    {},
    { ...confirmed, confirmed: false },
    { ...confirmed, customer: "cus_other" },
    { ...confirmed, periodEnd: "demain" },
  ])
    assert.equal(cancel.safeParse(body).success, false);
  assert.equal(reactivate.safeParse(confirmed).success, false);
  assert.equal(
    reactivate.safeParse({ ...confirmed, priceCents: 1000 }).success,
    false,
  );
  assert.equal(
    reactivate.safeParse({ ...confirmed, priceCents: 999, periodEnd: null })
      .success,
    false,
  );
  assert.ok(reactivate.safeParse({ ...confirmed, priceCents: 999 }).success);
});

test("Contrôle d’origine et confidentialité des réponses, y compris les refus", async () => {
  const foreign = new Request("https://example.invalid/", {
    method: "POST",
    headers: {
      origin: "https://other.invalid",
      "sec-fetch-site": "cross-site",
    },
  });
  for (const route of [cancel, reactivate, receipt]) {
    const result = await route(foreign.clone());
    assert.ok(result.status === 400 || result.status === 403);
    assert.match(result.headers.get("cache-control") ?? "", /no-store/);
  }
});

test("Résiliation et reprise liées à l’abonnement vérifié, jamais à une nouvelle période", () => {
  assert.equal(renewalDecision(row, paid, now), "update");
  assert.equal(renewalDecision(row, stopped, now), "verified");
  assert.equal(
    renewalDecision(row, { ...paid, mode: "live" }, now),
    "mismatch",
  );
  assert.equal(
    renewalDecision(row, { ...paid, subscription_id: "other" }, now),
    "mismatch",
  );
  assert.equal(
    renewalDecision({ ...row, status: "confirmed" }, paid, now),
    "mismatch",
  );
  assert.equal(
    renewalDecision(
      { ...row, expected_end: null },
      { ...paid, status: "past_due" },
      now,
    ),
    "update",
  );
  assert.equal(
    renewalDecision(
      row,
      { ...paid, current_period_end: "2026-08-14T12:23:00Z" },
      now,
    ),
    "retry",
  );
  assert.equal(renewalDecision(resume, stopped, now), "update");
  assert.equal(renewalDecision(resume, paid, now), "verified");
  assert.equal(
    renewalDecision(resume, { ...stopped, status: "past_due" }, now),
    "expired",
  );
  assert.equal(
    renewalDecision(resume, stopped, Date.parse(periodEnd)),
    "expired",
  );
  assert.equal(renewalDecision(resume, paid, Date.parse(periodEnd)), "expired");
  assert.equal(
    renewalDecision(resume, { ...stopped, current_period_end: start }, now),
    "expired",
  );
});

test("Justificatif daté en heure de Paris réservé aux demandes confirmées", () => {
  assert.throws(() => receiptText(row));
  const approved = {
    ...row,
    status: "confirmed",
    effective_at: periodEnd,
    confirmed_at: start,
  } as const;
  assert.throws(() => receiptText({ ...approved, kind: "reactivate" }));
  assert.throws(() => receiptText({ ...approved, effective_at: null }));
  const text = receiptText(approved);
  assert.match(text, /SIMULATION/);
  assert.match(text, /14 juin 2026/);
  assert.match(text, /14 juillet 2026.*14:23/);
  assert.doesNotMatch(text, /cus_|sub_|student|livré|délivré|envoyé/i);
});
