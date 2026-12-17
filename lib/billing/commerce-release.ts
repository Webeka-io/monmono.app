import { approvedTerms, commercePaths } from "./commerce";
import { billingConfig, portalConfigured } from "./policy";

// Called only after checking the project and the production database.
// A management-only deployment accepts verified events with purchases closed.
export function checkCommerceRelease(env: Record<string, string | undefined>) {
  const enabled = env.BILLING_SALES_ENABLED;
  const current = env.MONMONO_BILLING_SCHEMA === "20261217130000";
  if (
    (enabled !== "false" && enabled !== "true") ||
    (!current && env.MONMONO_BILLING_SCHEMA !== "20261216") ||
    env.STRIPE_MODE !== "live" ||
    !portalConfigured("live", env.STRIPE_PORTAL_CONFIGURATION_ID)
  )
    return null;
  const config = billingConfig(env);
  if (env.BILLING_LIVE_AUTHORIZED === undefined)
    return enabled === "false" && !config ? "closed" : null;
  if (
    !current ||
    env.BILLING_LIVE_AUTHORIZED !== "true" ||
    !config ||
    config.mode !== "live" ||
    !config.prices?.premium_3m ||
    !config.prices.premium_6m ||
    config.sales !== (enabled === "true")
  )
    return null;
  if (!config.sales) return "management";
  if (
    !approvedTerms(env) ||
    !Object.entries(commercePaths).every(
      ([key, path]) => env[key] === config.origin + path,
    )
  )
    return null;
  return "sales";
}
