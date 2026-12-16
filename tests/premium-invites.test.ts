import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  claimInvitation,
  declineInvitation,
  eligibleOffer,
  exhausted,
  firstDebrief,
  invitationKey,
} from "@/lib/billing/invites";
import { premiumEvent, premiumInteraction } from "@/lib/billing/metrics";
import type { Membership } from "@/lib/billing/offer";
import type { VoiceInfo } from "@/lib/vocal/types";
import { examAvailable } from "@/lib/vocal/context";

const free: Membership = {
  checkout: true,
  portal: false,
  status: null,
  subscribed: false,
  active: false,
  cancellation: false,
  end: null,
  pending: false,
  receipt: false,
  pilot: false,
  mode: "test",
};
test("Les suggestions concernent seulement un élève libre de souscrire", () => {
  assert.equal(eligibleOffer("free", free), true);
  for (const plan of ["premium", "pilot"] as const)
    assert.equal(eligibleOffer(plan, free), false);
  for (const flag of ["subscribed", "active", "pending", "pilot"] as const)
    assert.equal(eligibleOffer("free", { ...free, [flag]: true }), false);
  assert.equal(eligibleOffer("free", { ...free, checkout: false }), false);
  assert.ok(examAvailable(new Date("2026-12-16T12:00:00Z")));
});
test("Premier bilan sauvegardé et épuisement réellement confirmé", () => {
  const only = [{ id: "A" }];
  assert.ok(firstDebrief("debrief", "A", 0, only));
  assert.ok(!firstDebrief("debrief", "A", 1, only));
  assert.ok(!firstDebrief("debrief", "B", 0, only));
  assert.ok(!firstDebrief("preparation", "A", 0, only));
  assert.ok(!firstDebrief("debrief", "A", 0, [...only, { id: "B" }]));
  const info: VoiceInfo = {
    mode: "mock",
    plan: "free",
    label: "Paco",
    remaining: 0,
    maxSeconds: 0,
    renewal: null,
    consent: true,
    available: false,
    offer: true,
    ai: true,
  };
  assert.ok(exhausted(info));
  for (const other of [
    { remaining: 1 },
    { plan: "premium" },
    { ai: false },
    { offer: false },
  ] as const)
    assert.ok(!exhausted({ ...info, ...other }));
  assert.ok(!exhausted(undefined));
});
function storage() {
  const m = new Map<string, string>();
  return {
    getItem: (key: string) => m.get(key) ?? null,
    setItem: (key: string, v: string) => m.set(key, v),
    removeItem: (key: string) => m.delete(key),
  };
}
test("Une invitation spontanée par session et compte, puis sept jours après refus", async () => {
  const student = randomUUID();
  const key = await invitationKey(student);
  assert.ok(!key.includes(student));
  assert.equal(key, await invitationKey(student));
  const session = storage(),
    local = storage(),
    now = Date.now();
  assert.ok(claimInvitation(key, session, local, now));
  assert.ok(!claimInvitation(key, session, local, now + 1));
  declineInvitation(key, local, now);
  assert.ok(
    claimInvitation(await invitationKey(randomUUID()), session, local, now),
  );
  assert.ok(!claimInvitation(key, storage(), local, now + 7 * 86400000 - 1));
  assert.ok(claimInvitation(key, storage(), local, now + 7 * 86400000));
  assert.ok(
    !claimInvitation(
      key,
      storage(),
      {
        ...local,
        getItem() {
          throw Error();
        },
      },
      now,
    ),
  );
});
test("Seules les interactions prévues sont déclarables par le client", () => {
  for (const action of ["view", "click"])
    assert.ok(
      premiumInteraction.safeParse({ action, context: "voice" }).success,
    );
  for (const action of ["checkout", "activation", "other"])
    assert.ok(
      !premiumInteraction.safeParse({ action, context: "exam" }).success,
    );
  for (const obj of [
    { context: "other" },
    { context: "progress", message: "private" },
  ])
    assert.ok(
      !premiumInteraction.safeParse({ action: "click", ...obj }).success,
    );
  const user = randomUUID(),
    ref = "sub_" + randomUUID();
  const event = premiumEvent(user, "activation", "debrief", ref);
  assert.equal(event?.event, "premium_activation_debrief");
  assert.ok(!JSON.stringify(event).includes(ref));
  assert.deepEqual(premiumEvent(user, "activation", "debrief", ref), event);
  assert.notEqual(
    premiumEvent(randomUUID(), "activation", "debrief", ref)?.ref,
    event?.ref,
  );
});
