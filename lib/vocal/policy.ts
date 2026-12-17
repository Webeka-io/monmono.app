import { z } from "zod";
import { voiceBudgetReady } from "../ai/coach-budget";
import { directCredentials } from "../ai/config";
import type { Credit, VoiceState } from "./ledger";
import type { VoiceInfo } from "./types";
import type { Plan } from "@/lib/billing/policy";
type Env = Record<string, string | undefined>;
import { offer } from "../billing/offer";
export { offer };
export const unavailable =
  "Les appels à Paco sont temporairement indisponibles. Tes minutes restantes sont conservées.";
export function voiceMode(env: Env = process.env): VoiceInfo["mode"] {
  const mode = env.PACO_VOICE_MODE;
  if (
    mode === "mock" &&
    env.SUPABASE_ENV === "local" &&
    !env.VERCEL &&
    !env.VERCEL_ENV &&
    env.NEXT_PUBLIC_SUPABASE_URL === "http://127.0.0.1:54321" &&
    /^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(env.APP_URL ?? "")
  )
    return "mock";
  if (
    mode === "test" &&
    env.SUPABASE_ENV === "preview" &&
    env.VERCEL_ENV === "preview"
  )
    return "test";
  if (
    mode === "live" &&
    env.SUPABASE_ENV === "production" &&
    env.VERCEL_ENV === "production"
  )
    return "live";
  return "off";
}
// Direct calls use one bounded server request per turn. No client token.
export function realVoiceReady(env: Env = process.env): boolean {
  const mode = voiceMode(env);
  return (
    (mode === "live" || mode === "test") &&
    env.PACO_VOICE_TRANSPORT === "direct" &&
    !!directCredentials(env) &&
    !!env.ELEVENLABS_API_KEY?.trim() &&
    voiceBudgetReady(env)
  );
}
export function authorizedVoice(userId: string, env: Env = process.env) {
  const mode = voiceMode(env);
  if (
    mode === "test" &&
    !(env.PACO_VOICE_TEST_USER_IDS ?? "")
      .split(",")
      .map((s) => s.trim())
      .includes(userId)
  )
    return false;
  return (
    mode === "mock" ||
    ((mode === "test" || mode === "live") && realVoiceReady(env))
  );
}
export function allowance(plan: Plan, env: Env = process.env) {
  if (plan !== "pilot") return offer[plan];
  const v = env.PACO_VOICE_PILOT_SECONDS ?? "";
  return /^[1-9]\d{0,3}$/.test(v) && Number(v) <= 7200 ? Number(v) : 0;
}
const priceSchema = z.object({
  id: z.string(),
  product: z.string(),
  active: z.literal(true),
  livemode: z.literal(false),
  currency: z.literal(offer.currency),
  unit_amount: z.literal(offer.cents),
  tax_behavior: z.literal("inclusive"),
  recurring: z.object({
    interval: z.literal("month"),
    interval_count: z.literal(1),
  }),
});
export function validVoicePrice(price: unknown, id: string, product?: string) {
  const result = priceSchema.safeParse(price);
  return (
    !!product &&
    /^prod_[a-zA-Z0-9]+$/.test(product) &&
    result.success &&
    result.data.id === id &&
    result.data.product === product
  );
}
const subSchema = z.object({
  id: z.string(),
  customer: z.string(),
  status: z.literal("active"),
  livemode: z.literal(false),
  pause_collection: z.null(),
  latest_invoice: z.object({
    status: z.literal("paid"),
    currency: z.literal("eur"),
    amount_paid: z.literal(offer.cents),
  }),
  items: z.object({
    data: z
      .array(
        z.object({
          price: priceSchema,
          quantity: z.literal(1),
          current_period_start: z.int().positive(),
          current_period_end: z.int().positive(),
        }),
      )
      .length(1),
  }),
});
export type PaidProof = {
  customer: string;
  subscription: string;
  price: string;
  product: string;
  end: string;
};
export function paidCredit(
  subscription: unknown,
  expected: PaidProof,
  now = Date.now(),
): Credit | null {
  const parsed = subSchema.safeParse(subscription);
  if (!parsed.success) return null;
  const s = parsed.data;
  const item = s.items.data[0];
  const start = item.current_period_start * 1000,
    end = item.current_period_end * 1000;
  if (
    s.customer !== expected.customer ||
    s.id !== expected.subscription ||
    !validVoicePrice(item.price, expected.price, expected.product) ||
    start > now ||
    end <= now ||
    end !== Date.parse(expected.end) ||
    end - start > 32 * 86400000
  )
    return null;
  return {
    plan: "premium",
    limit: offer.premium,
    start: new Date(start).toISOString(),
    end: new Date(end).toISOString(),
  };
}
export function describeVoice(
  credit: Credit,
  state: VoiceState,
  ai: boolean,
  permitted: boolean,
  checkout: boolean,
  mode = voiceMode(),
): VoiceInfo {
  const { plan, limit } = credit;
  const label =
    plan === "pilot"
      ? "Temps pilote"
      : plan === "free"
        ? offer.free / 60 + " min offertes à vie"
        : offer.premium / 60 + " min incluses par mois";
  const canUse = permitted && !!limit;
  const noTime = state.remaining <= 0;
  const offerVisible =
    noTime &&
    canUse &&
    state.available &&
    plan === "free" &&
    checkout &&
    !state.active;
  let message: string | undefined;
  if (!ai)
    message =
      "Active l’aide de Paco dans tes paramètres pour appeler. Tu peux toujours écrire ton bilan.";
  else if (!canUse) message = unavailable;
  else if (state.active)
    message = "Un appel est déjà en cours. Termine-le sur l’autre écran.";
  else if (!state.available) message = unavailable;
  else if (noTime)
    message =
      plan === "free"
        ? "Tu as utilisé tes 2 minutes offertes. On continue par écrit ?"
        : plan === "premium" && credit.end
          ? "Tu as utilisé tes 20 minutes. Ton crédit revient le " +
            new Date(credit.end).toLocaleDateString("fr-FR", {
              timeZone: "Europe/Paris",
              dateStyle: "long",
            }) +
            ". On continue par écrit ?"
          : "Ton temps pilote est épuisé. On continue par écrit ?";
  else if (state.maxSeconds < 1) message = unavailable;
  return {
    mode,
    plan,
    label,
    consent: state.consent,
    ai,
    remaining: state.remaining,
    maxSeconds: state.maxSeconds,
    renewal: credit.end ?? null,
    available: !message,
    message,
    offer: offerVisible && ai,
  };
}
