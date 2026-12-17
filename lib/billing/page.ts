import { identity, readData } from "@/lib/server";
import { billingOptions, publicMembership, permissions } from "@/lib/access";
import { gatewaySettings } from "@/lib/ai/config";
import { audioConfig } from "@/lib/ai/audio";
import { authorizedVoice } from "@/lib/vocal/policy";
import { voiceBudget } from "@/lib/vocal/ledger";
import { commerceLinks, billingConfig } from "./policy";
import { currentIntent, activityFor } from "./intent";
import { stripeProvider } from "./stripe";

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
  if (billing.checkout && config)
    billing.checkout = await stripeProvider(config)
      .validatePrice()
      .catch(() => false);
  const free = permissions("free"),
    full = permissions("premium");
  const chat = !!gatewaySettings("chat") && !!full.perMinute;
  const video = !!(
    profile?.ready &&
    process.env.PACO_APP_ENABLED === "true" &&
    (await import("./preview")
      .then(({ availablePreview }) => availablePreview(profile))
      .catch(() => null))
  );
  return {
    userId,
    billing,
    context: intent.context,
    activity: activityFor(
      intent,
      billing.active || billing.pilot || !!billing.trialUntil,
    ),
    voice: authorizedVoice(userId ?? "") && !!voiceBudget(),
    video,
    dictation: !!audioConfig() && !!full.transcribeLimit && !!full.perMinute,
    chatFree: chat ? free.chatLimit : 0,
    chatPremium: chat ? full.chatLimit : 0,
    ...commerceLinks(),
    analytics: !!profile?.analytics && process.env.PILOT_ANALYTICS !== "false",
    ready: !!profile?.ready,
  };
}
