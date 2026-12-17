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
