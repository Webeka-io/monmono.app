import { getVercelOidcTokenSync } from "@vercel/oidc";
import { coachBudgetReady } from "./coach-budget";
import { ProviderIssue } from "./issues";

type Env = Record<string, string | undefined>;

export function directCredentials(env: Env) {
  if (env.PACO_COACH_PROVIDER !== "openai" || !coachBudgetReady(env))
    return null;
  const apiKey = (
    env.PACO_COACH_OPENAI_API_KEY ?? env.PACO_OPENAI_API_KEY
  )?.trim();
  const organization = (
    env.PACO_COACH_OPENAI_ORG_ID ?? env.PACO_OPENAI_ORG_ID
  )?.trim();
  if (
    !apiKey ||
    !/^[!-~]{1,512}$/.test(apiKey) ||
    (organization !== undefined && !/^[\w-]{1,128}$/.test(organization))
  )
    return null;
  return { apiKey, organization };
}

// Always derive the credential from the function environment or the private
// @vercel/request-context. We never accept a Request, browser header or cookie.
// This preflight rejects stale or cross-project identities. The Gateway itself
// authenticates the signature on each inference request via the SDK.
export function resolveGateway(
  feature: "chat" | "analysis",
  env: Env = process.env,
  runtimeToken = getVercelOidcTokenSync,
) {
  // Only legacy deployments with no provider selection may use the Gateway.
  // Invalid direct settings, expired grants and typos fail closed.
  if (env.PACO_COACH_PROVIDER !== undefined) {
    const credentials = directCredentials(env);
    if (!credentials) throw new ProviderIssue("configuration");
    return {
      provider: "openai" as const,
      model: "gpt-4.1-mini" as const,
      ...credentials,
    };
  }
  if (env.VERCEL_ENV === "production" || env.SUPABASE_ENV === "production")
    throw new ProviderIssue("configuration");
  const provider = "gateway" as const;
  const model =
    feature === "chat" ? env.PACO_CHAT_MODEL : env.PACO_ANALYSIS_MODEL;
  if (!model || !/^[\w.-]+\/[\w.-]+$/.test(model) || model.length > 128)
    throw new ProviderIssue("model");
  const apiKey = env.AI_GATEWAY_API_KEY?.trim();
  if (apiKey) return { provider, model, apiKey };
  if (
    env.VERCEL !== "1" ||
    env.VERCEL_ENV !== "preview" ||
    env.SUPABASE_ENV !== "preview"
  )
    throw new ProviderIssue("configuration");
  try {
    const [header, payload, signature, extra] = runtimeToken().split(".");
    if (header && payload && signature && extra === undefined) {
      const claims = JSON.parse(
        Buffer.from(payload, "base64url").toString("utf8"),
      );
      const now = Date.now() / 1000;
      if (
        /^https:\/\/oidc\.vercel\.com(?:\/[\w.-]+)?$/.test(claims.iss) &&
        claims.environment === "preview" &&
        typeof claims.project_id === "string" &&
        claims.project_id &&
        (env.VERCEL_PROJECT_ID || env.VERCEL_DEPLOYMENT_ID) &&
        (!env.VERCEL_PROJECT_ID ||
          env.VERCEL_PROJECT_ID === claims.project_id) &&
        (!env.VERCEL_DEPLOYMENT_ID ||
          env.VERCEL_DEPLOYMENT_ID === claims.deployment_id) &&
        Number.isFinite(claims.exp) &&
        claims.exp > now &&
        (claims.nbf === undefined || claims.nbf <= now)
      )
        return { provider, model, apiKey: undefined };
    }
  } catch {
    // Includes an unavailable runtime, invalid token or disabled OIDC.
  }
  throw new ProviderIssue("identity");
}

export function gatewaySettings(feature: "chat" | "analysis") {
  try {
    return resolveGateway(feature);
  } catch {
    return null;
  }
}
