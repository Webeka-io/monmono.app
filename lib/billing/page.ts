import { z } from "zod";
import { replyAvailable } from "@/lib/vocal/reply-access";
import { replyConfigured } from "@/lib/voice-offer";
import { availability } from "@/lib/ai/costs";
import { admin, configured, identity, readData } from "@/lib/server";
import { billingOptions, publicMembership } from "@/lib/access";
import { gatewaySettings } from "@/lib/ai/config";
import { audioConfig } from "@/lib/ai/audio-config";
import { authorizedVoice } from "@/lib/vocal/policy";
import { voiceBudget } from "@/lib/vocal/ledger";
import { commerceLinks, billingConfig, enabledOffers } from "./policy";
import { quotaRules } from "./quotas";
import type { OfferCode } from "./catalogue";
import { currentIntent, activityFor } from "./intent";
import { stripeProvider } from "./stripe";

// Read the same two rows that enforce the limits. Never promise a fallback
// allowance if the database is unavailable or has not yet been migrated.
const limit = z.object({
  generations: z.int().nonnegative(),
  characters: z.int().nonnegative(),
});
async function replyPlans() {
  const { data, error } = await admin()
    .rpc("paco_reply_limits")
    .abortSignal(AbortSignal.timeout(2500));
  if (error) return null;
  const [free, paid] = z
    .tuple([
      limit.extend({ paid: z.literal(false) }),
      limit.extend({ paid: z.literal(true) }),
    ])
    .parse(data);
  return { free, paid };
}

export async function getPremiumPage() {
  let unavailable = false;
  const me = await identity().catch(() => {
    unavailable = true;
    return null;
  });
  const userId = me?.userId ?? null;
  const intent = await currentIntent(userId);
  const [billing, profile] = await Promise.all([
    me
      ? billingOptions(me.userId).catch(() => {
          unavailable = true;
          return publicMembership();
        })
      : publicMembership(),
    me
      ? readData(me.userId, me.db)
          .then((row) => row.data.profile)
          .catch(() => {
            unavailable = true;
            return null;
          })
      : null,
  ]);
  if (unavailable) {
    billing.checkout = false;
    billing.status = "unavailable";
  }
  const config = billingConfig();
  let availableOffers: OfferCode[] = [];
  if (billing.checkout && config) {
    const stripe = stripeProvider(config);
    const enabled = enabledOffers(config);
    const valid = await Promise.all(
      enabled.map((code) => stripe.validatePrice(code).catch(() => false)),
    );
    availableOffers = enabled.filter((_, index) => valid[index]);
    billing.checkout = availableOffers.length > 0;
  }
  const free = quotaRules("free"),
    full = quotaRules("premium");
  const [budget, replyLimits, replies] = await Promise.all([
    availability(),
    replyPlans().catch(() => null),
    (userId ? replyConfigured(userId) : replyAvailable("")).catch(() => false),
  ]);
  const chat = budget.text && !!gatewaySettings("chat") && !!full.perMinute;
  const video = !!(
    profile?.ready &&
    process.env.PACO_APP_ENABLED === "true" &&
    (await import("./preview")
      .then(({ availablePreview }) => availablePreview(profile))
      .catch(() => null))
  );
  return {
    userId,
    canSignUp: !userId && !unavailable && configured(),
    billing,
    context: intent.context,
    selectedOffer: intent.offer,
    termsVersion: config?.termsVersion,
    availableOffers,
    activity: activityFor(intent, billing.active || billing.pilot),
    replies: !!replyLimits && replies,
    replyLimits,
    voice: budget.voice && authorizedVoice(userId ?? "") && !!voiceBudget(),
    video,
    dictationSeconds:
      budget.audio && full.perMinute
        ? audioConfig()?.limits.seconds
        : undefined,
    chat,
    analysis: budget.text && !!gatewaySettings("analysis") && !!full.perMinute,
    limits: { free, paid: full },
    ...commerceLinks(),
    analytics: !!profile?.analytics && process.env.PILOT_ANALYTICS !== "false",
    ready: !!profile?.ready,
  };
}
