import { test } from "node:test";
import assert from "node:assert/strict";
import { canTryPremium, trialOpen, trialUntil } from "@/lib/billing/trial";
import { eligibleOffer } from "@/lib/billing/invites";

const launch = "2027-03-26T14:00:00.000Z";
const env = { PACO_TRIAL_START: launch };
const first = Date.parse(launch);
const user = {
  email: "eleve@example.test",
  created_at: launch,
  email_confirmed_at: launch,
};

test("Essai · sept fois 24 heures à partir de la création, même au changement d’heure", () => {
  const end = "2027-04-02T14:00:00.000Z";
  const last = Date.parse(end);
  assert.equal(trialOpen(env, first - 1), false);
  assert.equal(trialOpen(env, first), true);
  assert.equal(trialUntil(user, env, first), end);
  assert.equal(trialUntil(user, env, last - 1), end);
  assert.equal(trialUntil(user, env, last), null);
  const late = { ...user, email_confirmed_at: "2027-04-02T10:00:00Z" };
  assert.equal(trialUntil(late, env, first), null);
  assert.equal(trialUntil(late, env, last - 1), end);
  assert.equal(trialUntil(late, env, last), null);
});

test("Essai · un compte gratuit antérieur au lancement dispose de sept jours à partir du lancement", () => {
  const existing = {
    ...user,
    created_at: "2027-03-26T13:59:59.999Z",
    email_confirmed_at: "2027-03-26T13:59:59.999Z",
  };
  const end = "2027-04-02T14:00:00.000Z";
  assert.equal(trialUntil(existing, env, first - 1), null);
  assert.equal(trialUntil(existing, env, first), end);
  assert.equal(trialUntil(existing, env, Date.parse(end) - 1), end);
  assert.equal(trialUntil(existing, env, Date.parse(end)), null);
  const later = {
    ...user,
    created_at: "2027-03-27T14:00:00Z",
    email_confirmed_at: "2027-03-27T14:00:00Z",
  };
  assert.equal(
    trialUntil(later, env, Date.parse(later.created_at)),
    "2027-04-03T14:00:00.000Z",
  );
});

test("Essai · configuration incorrecte, identité douteuse et abonnement", () => {
  for (const raw of [
    undefined,
    "",
    "2027-02-31T12:00:00Z",
    "2027-03-01",
    "2027-03-26T14:00:00",
    "true",
  ]) {
    const bad = { PACO_TRIAL_START: raw };
    assert.equal(trialOpen(bad, first), false);
    assert.equal(trialUntil(user, bad, first), null);
  }
  for (const account of [
    null,
    { ...user, email: undefined },
    { ...user, created_at: "2027-03-26T14:00:01.000Z" },
    { ...user, created_at: "malformed" },
    { ...user, email_confirmed_at: undefined },
    { ...user, is_anonymous: true },
  ])
    assert.equal(trialUntil(account, env, first), null);
  assert.ok(canTryPremium("free", null, env, first));
  assert.equal(canTryPremium("pilot", null, env, first), false);
  assert.equal(canTryPremium("premium", null, env, first), false);
  assert.equal(canTryPremium("free", { status: "unpaid" }, env, first), false);
  assert.equal(
    canTryPremium("free", { status: null, paid_until: launch }, env, first),
    false,
  );
  assert.equal(
    eligibleOffer("free", {
      active: false,
      subscribed: false,
      receipt: false,
      pilot: false,
      portal: false,
      cancellation: false,
      checkout: true,
      end: null,
      mode: "test",
      pending: false,
      status: null,
      trialUntil: launch,
    }),
    false,
  );
});
