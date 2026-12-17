import { billingConfig } from "../billing/policy";
import { pixelId } from "./policy";
export const canonical = "https://www.monmono.app";
export const fbpPattern = /^fb\.[0-3]\.\d{13}\.\d{1,20}$/;
export const fbcPattern = /^fb\.[0-3]\.\d{13}\.[a-zA-Z0-9._-]{1,500}$/;
export const uaPattern = /^(?!.*@)[\x20-\x7e]{8,512}$/;
type Env = Record<string, string | undefined>;
export function production(env: Env = process.env) {
  return (
    env.VERCEL === "1" &&
    env.VERCEL_ENV === "production" &&
    env.SUPABASE_ENV === "production" &&
    env.APP_URL?.replace(/\/$/, "") === canonical &&
    env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "") ===
      "https://rnlcflixvukjyrkcpqof.supabase.co" &&
    !env.META_TEST_EVENT_CODE &&
    (!env.META_PIXEL_ID || env.META_PIXEL_ID === pixelId)
  );
}
export function pixelEnabled(env: Env = process.env) {
  return !!production(env) && env.META_PIXEL_ENABLED === "true";
}
export function capiConfig(env: Env = process.env) {
  const token = env.META_CAPI_ACCESS_TOKEN,
    version = env.META_GRAPH_API_VERSION;
  if (
    !production(env) ||
    env.META_CAPI_ENABLED !== "true" ||
    !token ||
    !/^\S+$/.test(token) ||
    version !== "v27.0" ||
    billingConfig(env)?.mode !== "live"
  )
    return null;
  return { version, token, pixel: pixelId };
}
