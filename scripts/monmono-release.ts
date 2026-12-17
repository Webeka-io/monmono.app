// Release branch only. Database and membership checks are performed via
// Supabase MCP before uploading this build and before promoting it.
// Keep all checks here offline. Never print environment values.
import { authConfig } from "../app/auth/config";
import { previewFingerprint } from "../lib/ai/preview";
import { gatewayRoute } from "../lib/ai/gateway";
import { billingConfig, portalConfigured } from "../lib/billing/policy";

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
  requireRelease(
    env.BILLING_SALES_ENABLED === "false" &&
      env.BILLING_LIVE_AUTHORIZED === undefined &&
      (env.MONMONO_BILLING_SCHEMA === "20261216" ||
        env.MONMONO_BILLING_SCHEMA === "20261217130000") &&
      env.STRIPE_MODE === "live" &&
      portalConfigured("live", env.STRIPE_PORTAL_CONFIGURATION_ID) &&
      billingConfig() === null,
    "CLOSED_PORTAL",
  );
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
            "studio",
            "studioSearch",
            "alignment",
          ] as const
        ).some((task) => gatewayRoute(task).ok))) &&
      (env.PACO_VOICE_MODE !== "live" ||
        (gatewayRoute("speech").ok &&
          gatewayRoute("transcription").ok &&
          gatewayRoute("chat").ok)) &&
      Number.isFinite(Date.parse(env.PACO_TRIAL_START || "")),
    "TRIAL",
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
  console.log("MONMONO_RELEASE_SALES_CLOSED_PORTAL_CONFIGURED");
}
