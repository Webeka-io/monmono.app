import { createHash } from "node:crypto";
import { z } from "zod";
import { admin } from "@/lib/server";
import { contexts, type PremiumContext } from "./offer";
import { today } from "@/lib/model";

type Metric = "view" | "click" | "checkout" | "activation";
export const premiumInteraction = z.strictObject({
  action: z.enum(["view", "click"]),
  context: z.enum(
    Object.keys(contexts) as [PremiumContext, ...PremiumContext[]],
  ),
});

export function premiumEvent(
  userId: string,
  action: Metric,
  context: PremiumContext,
  ref: string,
) {
  if (
    !Object.hasOwn(contexts, context) ||
    !["view", "click", "checkout", "activation"].includes(action) ||
    !ref
  )
    return null;
  const event = "premium_" + action + "_" + context;
  // Irreversible account-scoped fingerprint, never send a bank identifier.
  const hash = createHash("sha256")
    .update([userId, event, ref].join("\0"))
    .digest("hex");
  return {
    user_id: userId,
    event,
    ref: [
      hash.slice(0, 8),
      hash.slice(8, 12),
      "8" + hash.slice(13, 16),
      "a" + hash.slice(17, 20),
      hash.slice(20, 32),
    ].join("-"),
  };
}

// A view/click counts an account once per Paris day and placement. Checkout
// attempts and verified activations instead use their stable server reference.
export async function recordPremium(
  userId: string,
  action: Metric,
  context: PremiumContext,
  ref?: string,
) {
  if (process.env.PILOT_ANALYTICS === "false") return;
  try {
    const event = premiumEvent(
      userId,
      action,
      context,
      ref ?? (action === "view" || action === "click" ? today() : ""),
    );
    if (!event) return;
    const db = admin();
    const { data, error } = await db
      .from("profiles")
      .select("analytics:data->profile->analytics")
      .eq("user_id", userId)
      .abortSignal(AbortSignal.timeout(1500))
      .maybeSingle();
    if (error || data?.analytics !== true) return;
    await db
      .from("product_events")
      .upsert(event, { ignoreDuplicates: true })
      .abortSignal(AbortSignal.timeout(1500));
  } catch {
    // Statistics are optional and cannot fail a purchase or webhook.
  }
}
