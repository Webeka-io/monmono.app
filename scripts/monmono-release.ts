// Release branch only. Database and membership checks are performed via
// Supabase MCP before uploading this build and before promoting it.
// Keep all checks here offline. Never print environment values.
import { authConfig } from "../app/auth/config";
import { previewFingerprint } from "../lib/ai/preview";
import { gatewayRoute } from "../lib/ai/gateway";
import { voiceReleaseReady } from "../lib/vocal/release";
import { checkCommerceRelease } from "../lib/billing/commerce-release";
import { validStripeKey, validWebhookSecret } from "../lib/billing/policy";

const env = process.env;
const config = authConfig();
function requireRelease(condition: unknown, reason: string) {
  if (!condition) throw new Error("MONMONO_RELEASE_" + reason);
}
if (env.VERCEL_ENV === "preview") {
  requireRelease(
    config?.SUPABASE_ENV === "preview" &&
      previewFingerprint(config.SUPABASE_PREVIEW_PROJECT_REF ?? "") &&
      env.VERCEL_PROJECT_ID === "prj_9tuKqqlpeH1I0bbouWCSYdLs9cPo" &&
      env.BILLING_ENABLED === "false" &&
      env.BILLING_SALES_ENABLED === "false" &&
      !env.STRIPE_SECRET_KEY &&
      env.BILLING_LIVE_AUTHORIZED !== "true" &&
      env.PACO_PUBLISH_ENABLED === "false" &&
      env.PACO_TIKTOK_ENABLED !== "true" &&
      env.PACO_EMAIL_ENABLED !== "true" &&
      env.PACO_VOICE_MODE !== "live" &&
      (env.PACO_AI_MODE === "off" ||
        (env.PACO_AI_MODE === "gateway" && env.PACO_GATEWAY_ENV === "test")),
    "ISOLATED_PREVIEW",
  );
  console.log("MONMONO_ISOLATED_PREVIEW_SALES_CLOSED");
} else {
  requireRelease(
    env.VERCEL_ENV === "production" &&
      config?.SUPABASE_ENV === "production" &&
      config.APP_URL === "https://www.monmono.app" &&
      config.NEXT_PUBLIC_SUPABASE_URL ===
        "https://rnlcflixvukjyrkcpqof.supabase.co",
    "SCOPE",
  );
  const commerce = checkCommerceRelease(env);
  if (!commerce && env.BILLING_LIVE_AUTHORIZED === "true") {
    // Report the failing prerequisite only. Do not log inputs or errors
    // from a payment provider. This release check never calls Stripe.
    requireRelease(env.VERCEL === "1", "PLATFORM");
    requireRelease(
      validStripeKey("live", env.STRIPE_SECRET_KEY),
      "STRIPE_API_CONFIGURATION",
    );
    requireRelease(
      validWebhookSecret(env.STRIPE_WEBHOOK_SECRET),
      "STRIPE_SIGNATURE_CONFIGURATION",
    );
  }
  requireRelease(commerce !== null, "COMMERCE");
  requireRelease(
    (env.PACO_AI_MODE === "off" ||
      (env.PACO_AI_MODE === "gateway" &&
        env.MONMONO_BILLING_SCHEMA === "20261217130000" &&
        (
          [
            "chat",
            "analysis",
            "transcription",
            "speech",
            "reply",
            "studio",
            "studioSearch",
            "alignment",
          ] as const
        ).some((task) => gatewayRoute(task).ok))) &&
      voiceReleaseReady(env),
    "AI_CONFIGURATION",
  );
  requireRelease(
    env.PACO_PUBLISH_ENABLED !== "true" &&
      env.PACO_TIKTOK_ENABLED !== "true" &&
      env.PACO_MAKE_PAIRING === "enabled" &&
      /^[0-9a-f]{64}$/.test(env.PACO_REVIEWER_SHA256 ?? "") &&
      env.PACO_MAKE_KEY === undefined &&
      !!env.PACO_MAKE_DATABASE_URL,
    "PAIRING",
  );
  // Distinguish an explicitly verified release from a successful text-only build.
  if (
    env.PACO_VOICE_MODE === "live" &&
    env.PACO_GATEWAY_VERIFIED_REPLY_V4 === "true" &&
    env.PACO_REPLY_FUNDING === "elevenlabs"
  )
    console.log("MONMONO_PACO_REPLY_V4_ELEVENLABS_READY");
  console.log(
    commerce === "sales"
      ? "MONMONO_RELEASE_SALES_OPEN"
      : commerce === "management"
        ? "MONMONO_RELEASE_MANAGEMENT_SALES_CLOSED"
        : "MONMONO_RELEASE_SALES_CLOSED_PORTAL_CONFIGURED",
  );
}
