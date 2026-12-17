import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { activityFor, seal, unseal } from "../lib/billing/intent";
import { selectPlan, billingConfig, billingScope } from "../lib/billing/policy";
import { internalPath } from "../app/auth/config";

test("Le retour du suivi cible le journal après paiement ou annulation", () => {
  for (const paid of [true, false]) {
    const activity = activityFor({ context: "progress" }, paid);
    assert.equal(
      activity,
      "/app/progression?tab=progression&section=suivi#suivi",
    );
    assert.equal(internalPath(activity), activity);
  }
});

test("Intention temporaire liée au compte, reprise fermée, confirmation de paiement sans pouvoir de redirection", () => {
  const user = randomUUID(),
    key = randomUUID(),
    video = randomUUID();
  const value = { context: "video" as const, video };
  const token = seal(value, user, key, 100);
  assert.ok(!token.includes(video));
  assert.deepEqual(unseal(token, user, key, 101), value);
  assert.equal(unseal(token, randomUUID(), key, 101), null);
  assert.equal(unseal(token, user, key, 3600100), null);
  assert.equal(unseal("xyz" + token, user, key, 101), null);
  assert.equal(activityFor(value, false), "/app/videos");
  assert.equal(activityFor(value, true), "/app/videos?video=" + video);
  for (const p of [
    "/premium",
    "/premium?billing=returned",
    "/app/parametres#mon-abonnement",
  ])
    assert.equal(internalPath(p), p);
  for (const p of [
    "/premium?billing=returned&next=https://example.com",
    "/premium#callback",
    "/api/billing/checkout",
    "/app/parametres#//example.com",
  ])
    assert.equal(internalPath(p), "/app");
});
test("Droits payés indépendants de la disponibilité de Stripe, de la vente et du statut pilote", () => {
  const now = Date.now();
  const grant = {
    pilot: true,
    status: "past_due",
    current_period_end: new Date(now + 7200000).toISOString(),
    paid_from: new Date(now - 1000).toISOString(),
    paid_until: new Date(now + 10000).toISOString(),
    stripe_mode: "test" as const,
  };
  const options = { pilot: false, billing: true, scope: "test" as const };
  assert.equal(selectPlan(grant, options, now), "premium");
  assert.equal(selectPlan(grant, options, now + 10000), "free");
  assert.equal(
    selectPlan({ ...grant, paid_until: null }, options, now),
    "free",
  );
  assert.equal(selectPlan(grant, { ...options, pilot: true }, now), "premium");
  assert.equal(selectPlan(grant, { ...options, scope: "live" }, now), "free");
  const broken = {
    SUPABASE_ENV: "local",
    NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
  };
  assert.equal(billingConfig(broken), null);
  assert.equal(billingScope(broken), "test");
});
