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

// Do not accept live keys, even if BILLING_ENABLED was turned on by mistake.
export const testKey = z.string().regex(/^sk_test_[a-zA-Z0-9]+$/);
const billingSchema = z.object({
  BILLING_ENABLED: z.literal("true"),
  STRIPE_SECRET_KEY: testKey,
  STRIPE_WEBHOOK_SECRET: z.string().regex(/^whsec_[a-zA-Z0-9]+$/),
  STRIPE_PRICE_ID: z.string().regex(/^price_[a-zA-Z0-9]+$/),
});

export function billingConfig(
  env: Record<string, string | undefined> = process.env,
) {
  if (env.VERCEL_ENV === "production" || env.SUPABASE_ENV === "production")
    return null;
  const parsed = billingSchema.safeParse(env);
  return parsed.success ? parsed.data : null;
}

type Entitlement = {
  status: string | null;
  current_period_end: string | null;
  pilot: boolean;
};

export function selectPlan(
  row: Entitlement | null,
  options: { pilot: boolean; billing: boolean },
  now: number,
): Plan {
  if (options.pilot && row?.pilot) return "pilot";
  if (
    options.billing &&
    row?.status === "active" &&
    row.current_period_end &&
    Date.parse(row.current_period_end) > now
  )
    return "premium";
  return "free";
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
