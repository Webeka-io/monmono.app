import type { Membership } from "./offer";
import type { Plan } from "./policy";
import type { VoiceInfo } from "../vocal/types";

export function eligibleOffer(plan: Plan, billing: Membership) {
  return (
    plan === "free" &&
    billing.checkout &&
    !billing.subscribed &&
    !billing.active &&
    !billing.pilot &&
    !billing.trialUntil &&
    !billing.pending
  );
}

export function exhausted(info: VoiceInfo | undefined) {
  return info?.plan === "free" && info.remaining === 0 && info.ai && info.offer;
}

const week = 7 * 86400000;
type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

// This local preference carries no profile details, lesson or payment data.
// If the browser blocks storage, prefer skipping an unsolicited invitation.
export async function invitationKey(userId: string) {
  const input = new TextEncoder().encode("monmono-premium/" + userId);
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", input));
  return (
    "mm-offer-" +
    Array.from(bytes.slice(0, 12), (b) => b.toString(16).padStart(2, "0")).join(
      "",
    )
  );
}
export function claimInvitation(
  key: string,
  session: Store,
  local: Store,
  now = Date.now(),
) {
  try {
    if (session.getItem(key)) return false;
    const until = Number(local.getItem(key));
    if (until > now) return false;
    if (until) local.removeItem(key);
    session.setItem(key, "1");
    return true;
  } catch {
    return false;
  }
}
export function declineInvitation(key: string, local: Store, now = Date.now()) {
  try {
    local.setItem(key, String(now + week));
  } catch {
    /* storage can be revoked */
  }
}
export function firstDebrief(
  event: string | undefined,
  ref: string | undefined,
  before: number,
  after: { id: string }[],
) {
  return (
    event === "debrief" &&
    !!ref &&
    !before &&
    after.length === 1 &&
    after[0].id === ref
  );
}
