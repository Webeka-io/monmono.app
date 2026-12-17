import { catalogue, type OfferCode } from "../billing/catalogue";
import { z } from "zod";
import { legacySchema } from "../billing/policy";
import { voiceBudgetReady } from "../ai/coach-budget";
import { audioConfig } from "../ai/audio-config";
import agent from "../../config/paco-vocal-v1.json";
import type { Credit, VoiceState } from "./ledger";
import type { VoiceInfo } from "./types";
import type { Plan } from "@/lib/billing/policy";
type Env = Record<string, string | undefined>;
import { offer } from "../billing/offer";
export { offer };
export const unavailable =
  "Les appels à Paco sont temporairement indisponibles. Tes minutes restantes sont conservées.";
export function voiceMode(env: Env = process.env): VoiceInfo["mode"] {
  if (legacySchema(env)) return "off";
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
// "direct" only means browser → Mon Mono, never a provider connection.
// Voice ownership and rights cannot be inferred from Gateway model listings.
export function realVoiceReady(env: Env = process.env): boolean {
  const mode = voiceMode(env);
  const tts = agent.conversation_config.tts;
  return (
    (mode === "live" || mode === "test") &&
    env.PACO_VOICE_TRANSPORT === "direct" &&
    tts.model_id === "eleven_flash_v2_5" &&
    tts.voice_id === "2obo5BDZJao0uNveDo1G" &&
    env.PACO_GATEWAY_PRIVATE_VOICE_ID === tts.voice_id &&
    env.PACO_GATEWAY_VOICE_RIGHTS_VERIFIED === "true" &&
    env.PACO_SPEECH_MODEL === "elevenlabs/eleven-flash-v2.5" &&
    !!audioConfig(env) &&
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
  const v = env.PACO_VOICE_PILOT_SECONDS ?? String(offer.premium);
  return /^[1-9]\d{0,3}$/.test(v) && Number(v) <= offer.premium ? Number(v) : 0;
}
const priceSchema = z.object({
  id: z.string(),
  product: z.string(),
  active: z.literal(true),
  livemode: z.boolean(),
  currency: z.literal(offer.currency),
  unit_amount: z.int().positive(),
  tax_behavior: z.literal("inclusive"),
  recurring: z.object({
    interval: z.literal("month"),
    interval_count: z.int().positive(),
  }),
});
export function validVoicePrice(
  price: unknown,
  id: string,
  product?: string,
  code: OfferCode = "premium_1m",
  live = false,
) {
  const result = priceSchema.safeParse(price);
  return (
    !!product &&
    /^prod_[a-zA-Z0-9]+$/.test(product) &&
    result.success &&
    result.data.id === id &&
    result.data.livemode === live &&
    result.data.unit_amount === catalogue[code].cents &&
    result.data.recurring.interval_count === catalogue[code].months &&
    result.data.product === product
  );
}
const subSchema = z.object({
  id: z.string(),
  customer: z.string(),
  status: z.literal("active"),
  livemode: z.boolean(),
  pause_collection: z.null(),
  latest_invoice: z.object({
    status: z.literal("paid"),
    currency: z.literal("eur"),
    amount_paid: z.int().positive(),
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
  offerCode?: OfferCode;
  live?: boolean;
  anchor?: string;
};

// For standalone Stripe snapshots. The actual session uses the corresponding
// SQL interval and the database clock (quota_v2 period).
function anniversary(anchor: number, months: number) {
  const first = new Date(anchor);
  const target = new Date(anchor);
  target.setUTCDate(1);
  target.setUTCMonth(first.getUTCMonth() + months + 1, 0);
  target.setUTCDate(Math.min(first.getUTCDate(), target.getUTCDate()));
  return target.getTime();
}
export function paidCredit(
  subscription: unknown,
  expected: PaidProof,
  now = Date.now(),
): Credit | null {
  const parsed = subSchema.safeParse(subscription);
  if (!parsed.success) return null;
  const s = parsed.data;
  const item = s.items.data[0];
  const code = expected.offerCode ?? "premium_1m";
  const start = item.current_period_start * 1000,
    end = item.current_period_end * 1000;
  if (
    s.customer !== expected.customer ||
    s.id !== expected.subscription ||
    !validVoicePrice(
      item.price,
      expected.price,
      expected.product,
      code,
      expected.live,
    ) ||
    s.livemode !== (expected.live ?? false) ||
    s.latest_invoice.amount_paid !== catalogue[code].cents ||
    start > now ||
    end <= now ||
    end !== Date.parse(expected.end) ||
    end - start > 32 * catalogue[code].months * 86400000
  )
    return null;
  const anchor = expected.anchor ? Date.parse(expected.anchor) : start;
  if (!Number.isFinite(anchor) || anchor > start) return null;
  const initial = new Date(anchor),
    current = new Date(now);
  let i =
    (current.getUTCFullYear() - initial.getUTCFullYear()) * 12 +
    current.getUTCMonth() -
    initial.getUTCMonth();
  if (anniversary(anchor, i) > now) i--;
  return {
    plan: "premium",
    limit: offer.premium,
    start: new Date(Math.max(start, anniversary(anchor, i))).toISOString(),
    end: new Date(Math.min(end, anniversary(anchor, i + 1))).toISOString(),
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
    limit,
    remaining: state.remaining,
    maxSeconds: state.maxSeconds,
    renewal: credit.end ?? null,
    available: !message,
    message,
    offer: offerVisible && ai,
  };
}
