import { z } from "zod";

export type Plan = "free" | "pilot" | "premium";
export type Usage = "chat" | "analysis" | "transcribe" | "exercise";

export class AccessError extends Error {
  constructor(
    public readonly status: 403 | 429 | 503,
    message: string,
  ) {
    super(message);
  }
}

type Env = Record<string, string | undefined>;
export type BillingConfig = {
  mode: "test" | "live";
  key: string;
  price: string;
  product: string;
  secret: string;
  origin: string;
  previousPrices: string[];
  sales: boolean;
};
const canonical = "https://www.monmono.app";
const prodDb = "https://rnlcflixvukjyrkcpqof.supabase.co";
function originOf(raw?: string) {
  if (!raw || !URL.canParse(raw)) return null;
  const url = new URL(raw);
  return raw === url.origin || raw === url.origin + "/" ? url.origin : null;
}
export function commerceLinks(env: Env = process.env) {
  function safe(raw?: string) {
    if (!raw || !URL.canParse(raw)) return null;
    const url = new URL(raw);
    return url.protocol === "https:" && !url.username && !url.password
      ? url.href
      : null;
  }
  return {
    cgv: safe(env.BILLING_CGV_URL),
    support: safe(env.BILLING_SUPPORT_URL),
    withdrawal: safe(env.BILLING_WITHDRAWAL_URL),
  };
}
// The database scope is independent of Stripe availability and the sales switch.
// A misconfigured API key must not remove access to an already paid period.
export function billingScope(
  env: Env = process.env,
): BillingConfig["mode"] | null {
  const db = originOf(env.NEXT_PUBLIC_SUPABASE_URL);
  const origin = originOf(env.APP_URL);
  if (!db) return null;
  if (
    env.SUPABASE_ENV === "production" &&
    db === prodDb &&
    env.VERCEL_ENV === "production"
  )
    return "live";
  if (
    env.SUPABASE_ENV === "local" &&
    !env.VERCEL &&
    (!env.VERCEL_ENV || env.VERCEL_ENV === "development") &&
    /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:[0-9]+)?$/.test(db)
  )
    return "test";
  if (
    env.SUPABASE_ENV === "preview" &&
    env.VERCEL_ENV === "preview" &&
    db !== prodDb &&
    /^[a-z0-9]+$/.test(env.SUPABASE_PREVIEW_PROJECT_REF ?? "") &&
    db === "https://" + env.SUPABASE_PREVIEW_PROJECT_REF + ".supabase.co" &&
    origin !== canonical &&
    origin !== "https://monmono.app"
  )
    return "test";
  return null;
}
export function billingConfig(env: Env = process.env): BillingConfig | null {
  const mode = billingScope(env);
  if (!mode || env.BILLING_ENABLED !== "true" || env.BILLING_MODE !== mode)
    return null;
  const origin = originOf(env.APP_URL);
  if (!origin) return null;
  if (
    mode === "live" &&
    (env.BILLING_LIVE_AUTHORIZED !== "true" ||
      env.VERCEL !== "1" ||
      origin !== canonical)
  )
    return null;
  if (
    mode === "test" &&
    (env.SUPABASE_ENV === "preview"
      ? !origin.startsWith("https://") ||
        origin === "https://monmonoapp.vercel.app"
      : !/^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:[0-9]+)?$/.test(origin))
  )
    return null;
  const key = env.STRIPE_SECRET_KEY,
    price = env.STRIPE_PRICE_ID,
    product = env.STRIPE_PRODUCT_ID,
    secret = env.STRIPE_WEBHOOK_SECRET;
  const pricePattern = /^price_[a-zA-Z0-9]+$/;
  const previousPrices = (env.STRIPE_PREVIOUS_PRICE_IDS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (
    !key ||
    !new RegExp("^sk_" + mode + "_[a-zA-Z0-9]+$").test(key) ||
    !secret ||
    !/^whsec_[a-zA-Z0-9]+$/.test(secret) ||
    !price ||
    !pricePattern.test(price) ||
    !product ||
    !/^prod_[a-zA-Z0-9]+$/.test(product) ||
    !previousPrices.every((p) => pricePattern.test(p))
  )
    return null;
  const { cgv, support, withdrawal } = commerceLinks(env);
  const sales =
    env.BILLING_SALES_ENABLED === "true" &&
    (mode === "test" ||
      !!(
        cgv &&
        support &&
        withdrawal &&
        env.BILLING_EMAIL_ENABLED === "true" &&
        env.BILLING_RESEND_KEY &&
        env.BILLING_EMAIL_FROM?.endsWith("@monmono.app") &&
        env.BILLING_LEGAL_APPROVED === "true"
      ));
  return { mode, key, price, product, secret, origin, previousPrices, sales };
}
type Entitlement = {
  status: string | null;
  current_period_end: string | null;
  pilot: boolean;
  stripe_mode?: "test" | "live" | null;
  paid_from?: string | null;
  paid_until?: string | null;
};
export function selectPlan(
  row: Entitlement | null,
  options: { pilot: boolean; billing: boolean; scope?: "test" | "live" | null },
  now: number,
): Plan {
  if (options.pilot && row?.pilot) return "pilot";
  if (
    !options.billing ||
    !row ||
    ("scope" in options &&
      (!options.scope || row.stripe_mode !== options.scope))
  )
    return "free";
  const paidEnd =
    "paid_until" in row
      ? row.paid_until
      : row.status === "active"
        ? row.current_period_end
        : null;
  if (
    !paidEnd ||
    !(Date.parse(paidEnd) > now) ||
    (row.paid_from && !(Date.parse(row.paid_from) <= now))
  )
    return "free";
  return ["active", "past_due", "unpaid"].includes(row.status ?? "")
    ? "premium"
    : "free";
}

const limit = z.coerce.number().int().min(0).max(500);
const limits = z.object({
  PACO_FREE_CHAT_LIMIT: limit.default(5),
  PACO_CHAT_LIMIT: limit.default(50),
  PACO_ANALYSIS_LIMIT: limit.default(12),
  PACO_TRANSCRIBE_LIMIT: limit.default(10),
  PACO_RATE_PER_MINUTE: limit.max(60).default(5),
});

export function permissions(
  plan: Plan,
  env: Record<string, string | undefined> = process.env,
) {
  const full = plan === "pilot" || plan === "premium";
  // A configuration error should suspend model calls, never block account access.
  const quota = limits.safeParse(env).data;
  return {
    fullHistory: full,
    personalized: full,
    voice: full,
    exam: full,
    chatLimit:
      (full ? quota?.PACO_CHAT_LIMIT : quota?.PACO_FREE_CHAT_LIMIT) ?? 0,
    analysisLimit: quota?.PACO_ANALYSIS_LIMIT ?? 0,
    transcribeLimit: full ? (quota?.PACO_TRANSCRIBE_LIMIT ?? 0) : 0,
    perMinute: quota?.PACO_RATE_PER_MINUTE ?? 0,
  };
}

export function quotaFor(plan: Plan, feature: Usage) {
  if (feature === "exercise") return { daily: 120, perMinute: 20 };
  const rights = permissions(plan);
  if (feature === "transcribe" && !rights.voice) {
    throw new AccessError(
      403,
      "Le vocal est réservé aux offres Pilote et Premium.",
    );
  }
  const daily = rights[`${feature}Limit`];
  if (!daily || !rights.perMinute) {
    throw new AccessError(
      503,
      "Cette fonction est désactivée. Tu peux continuer manuellement.",
    );
  }
  return { daily, perMinute: rights.perMinute };
}

export function canSubscribe(status: string | null) {
  return !status || status === "canceled" || status === "incomplete_expired";
}

export function canPractice(
  plan: Plan,
  exerciseId: string,
  dailyId: string,
  publicIds: readonly string[],
) {
  return (
    permissions(plan).personalized ||
    exerciseId === dailyId ||
    publicIds.includes(exerciseId)
  );
}
