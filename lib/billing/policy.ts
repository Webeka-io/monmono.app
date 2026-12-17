import { z } from "zod";
import { quotaRules } from "./quotas";
import { codes, type OfferCode } from "./catalogue";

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

// Shared with the worker, which packages billing policy without the web pages.
export const termsRevision = "2026-12-17-v2";

// Only fields explicitly supplied for publication. Never copy a contact from
// the account owner's login, SMTP credentials or the Stripe dashboard.
export function seller(env: Env = process.env) {
  function text(input?: string) {
    const value = input?.trim();
    return value && value.length < 500 && !/[\r\n]/.test(value) ? value : null;
  }
  const email = z.email().safeParse(env.BILLING_SUPPORT_EMAIL);
  const phone = text(env.BILLING_SUPPORT_PHONE);
  const url = z
    .url({ protocol: /^https$/ })
    .safeParse(env.BILLING_MEDIATOR_URL);
  const mediator = url.success ? new URL(url.data) : null;
  return {
    name: text(env.BILLING_SELLER_NAME),
    registration: text(env.BILLING_SELLER_REGISTRATION),
    address: text(env.BILLING_SELLER_ADDRESS),
    vat: text(env.BILLING_SELLER_VAT),
    email: email.success ? email.data : null,
    phone: phone && /^\+?[0-9 .()-]{8,28}$/.test(phone) ? phone : null,
    mediatorName: text(env.BILLING_MEDIATOR_NAME),
    mediatorAddress: text(env.BILLING_MEDIATOR_ADDRESS),
    mediatorUrl:
      mediator && !mediator.username && !mediator.password
        ? mediator.href
        : null,
  };
}

export function approvedTerms(env: Env = process.env) {
  return (
    env.BILLING_LEGAL_APPROVED === "true" &&
    env.BILLING_CGV_VERSION === termsRevision &&
    Object.values(seller(env)).every(Boolean)
  );
}

export function receiptSenderReady(env: Env = process.env) {
  const from = env.BILLING_EMAIL_FROM;
  return !!(
    env.BILLING_EMAIL_ENABLED === "true" &&
    /^re_[A-Za-z0-9._-]{8,}$/.test(env.BILLING_RESEND_KEY ?? "") &&
    from &&
    z.email().safeParse(from).success &&
    from.endsWith("@monmono.app")
  );
}

export type BillingConfig = {
  mode: "test" | "live";
  key: string;
  price: string;
  product: string;
  secret: string;
  origin: string;
  previousPrices: string[];
  sales: boolean;
  account?: string;
  portalConfigurationId?: string;
  termsVersion?: string;
  prices?: Partial<Record<OfferCode, string>>;
};
// Only an isolated sandbox may omit the ID and use its default portal.
export function portalConfigured(mode: BillingConfig["mode"], id?: string) {
  return id === undefined
    ? mode === "test"
    : /^bpc_[a-zA-Z0-9]{1,128}$/.test(id);
}
export function priceFor(cfg: BillingConfig, code: OfferCode) {
  return code === "premium_1m" ? cfg.price : cfg.prices?.[code];
}
export function enabledOffers(cfg: BillingConfig) {
  return codes.filter((code) => !!priceFor(cfg, code));
}
export function offerForPrice(
  cfg: BillingConfig,
  id: string,
): OfferCode | null {
  return (
    codes.find((code) => priceFor(cfg, code) === id) ??
    (cfg.previousPrices.includes(id) ? "premium_1m" : null)
  );
}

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
// Temporary read compatibility for the 17-migration installation. It is
// independent of the sales switch, which must not stop paid account management.
export function legacySchema(env: Env = process.env) {
  return env.MONMONO_BILLING_SCHEMA === "20261216";
}

// Existing launch-2 counters remain readable on the compatibility build.
// The historical credit flag cannot authorize any new inference.
export function quotasOffline() {
  return legacySchema() && process.env.PACO_TEXT_GRANT !== "true";
}

export function validStripeKey(mode: BillingConfig["mode"], key?: string) {
  const value = key?.trim() ?? "";
  if (mode === "live") return /^(?:rk|sk)_live_[a-zA-Z0-9]+$/.test(value);
  return mode === "test" && /^sk_test_[a-zA-Z0-9]+$/.test(value);
}

export function validWebhookSecret(secret?: string) {
  return /^whsec_[a-zA-Z0-9]+$/.test(secret?.trim() ?? "");
}

export function billingConfig(env: Env = process.env): BillingConfig | null {
  if (legacySchema(env)) return null;
  const mode = billingScope(env);
  // Support the legacy pair only when no new switch has been supplied.
  const explicit = env.STRIPE_MODE !== undefined;
  if (
    !mode ||
    (explicit
      ? env.STRIPE_MODE !== mode ||
        (!!env.BILLING_MODE && env.BILLING_MODE !== mode) ||
        (env.BILLING_ENABLED !== undefined && env.BILLING_ENABLED !== "true")
      : env.BILLING_ENABLED !== "true" || env.BILLING_MODE !== mode)
  )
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
  const key = env.STRIPE_SECRET_KEY?.trim(),
    price = env.STRIPE_PRICE_PREMIUM_1M || env.STRIPE_PRICE_ID,
    quarter = env.STRIPE_PRICE_PREMIUM_3M,
    half = env.STRIPE_PRICE_PREMIUM_6M,
    account = env.STRIPE_ACCOUNT_ID || undefined,
    portalConfigurationId = env.STRIPE_PORTAL_CONFIGURATION_ID || undefined,
    termsVersion = env.BILLING_CGV_VERSION || undefined,
    product = env.STRIPE_PRODUCT_ID,
    secret = env.STRIPE_WEBHOOK_SECRET?.trim();
  const pricePattern = /^price_[a-zA-Z0-9]+$/;
  const previousPrices = (env.STRIPE_PREVIOUS_PRICE_IDS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const multi = !!(explicit || env.STRIPE_PRICE_PREMIUM_1M || quarter || half);
  const known = [price, quarter, half, ...previousPrices].filter(Boolean);
  if (
    (env.STRIPE_PRICE_ID && env.STRIPE_PRICE_ID !== price) ||
    ((mode === "live" || multi || account) &&
      !/^acct_[a-zA-Z0-9]+$/.test(account ?? "")) ||
    !known.every((id) => pricePattern.test(id!)) ||
    new Set(known).size !== known.length ||
    !key ||
    !validStripeKey(mode, key) ||
    !secret ||
    !validWebhookSecret(secret) ||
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
    portalConfigured(mode, portalConfigurationId) &&
    ((mode === "test" && !multi) || (!!quarter && !!half)) &&
    (!cgv || /^[a-zA-Z0-9_.-]{1,64}$/.test(termsVersion ?? "")) &&
    (mode === "test" ||
      !!(
        cgv &&
        support &&
        withdrawal &&
        receiptSenderReady(env) &&
        env.BILLING_LEGAL_APPROVED === "true" &&
        (new URL(cgv).hostname !== "www.monmono.app" || approvedTerms(env))
      ));
  return {
    mode,
    key,
    price,
    product,
    secret,
    origin,
    previousPrices,
    sales,
    account,
    portalConfigurationId,
    termsVersion,
    ...(multi && {
      prices: { premium_1m: price, premium_3m: quarter, premium_6m: half },
    }),
  };
}
type Entitlement = {
  status: string | null;
  current_period_end: string | null;
  pilot: boolean;
  stripe_mode?: "test" | "live" | null;
  paid_from?: string | null;
  paid_until?: string | null;
  invoice_id?: string | null;
};
export function selectPlan(
  row: Entitlement | null,
  options: { pilot: boolean; billing: boolean; scope?: "test" | "live" | null },
  now: number,
): Plan {
  const fallback = options.pilot && row?.pilot ? "pilot" : "free";
  if (
    !options.billing ||
    !row ||
    ("scope" in options &&
      (!options.scope || row.stripe_mode !== options.scope))
  )
    return fallback;
  // Stored grants have a verified paid_until (including historical grants).
  // A freshly verified Stripe snapshot instead carries the paid invoice ID.
  // An active status and future renewal date alone are insufficient.
  const paidEnd =
    "paid_until" in row
      ? row.paid_until
      : row.status === "active" && row.invoice_id
        ? row.current_period_end
        : null;
  if (
    !paidEnd ||
    !(Date.parse(paidEnd) > now) ||
    (row.paid_from && !(Date.parse(row.paid_from) <= now))
  )
    return fallback;
  return ["active", "past_due", "unpaid"].includes(row.status ?? "")
    ? "premium"
    : fallback;
}

export function permissions(
  plan: Plan,
  env: Record<string, string | undefined> = process.env,
) {
  const full = plan === "pilot" || plan === "premium";
  const { chat, analysis, transcribe, perMinute } = quotaRules(plan, env);
  const transcribeLimit =
    transcribe.lifetime ?? (transcribe.month ? transcribe.day : 0);
  return {
    fullHistory: full,
    personalized: full,
    voice: transcribeLimit > 0,
    exam: full,
    chatLimit: chat.month ? chat.day : 0,
    analysisLimit: analysis.month,
    transcribeLimit,
    perMinute,
  };
}

export function quotaFor(plan: Plan, feature: Usage) {
  if (feature === "exercise") return { daily: 120, perMinute: 20 };
  const rules = quotaRules(plan);
  const rule = rules[feature];
  const values = Object.values(rule).filter((n) => n !== null);
  if (!rules.perMinute || values.some((n) => n === 0))
    throw new AccessError(
      503,
      "Cette fonction est désactivée. Tu peux continuer manuellement.",
    );
  return {
    daily: "day" in rule ? rule.day : null,
    monthly: rule.month,
    lifetime: "lifetime" in rule ? rule.lifetime : null,
    perMinute: rules.perMinute,
  };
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
