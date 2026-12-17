import "server-only";
import { z } from "zod";
import agent from "../../config/paco-vocal-v1.json";
import { measureSpeech } from "../ai/costs";
import { reserveEleven } from "../ai/coach-budget";

const { voice_id: voice, model_id: model } = agent.conversation_config.tts;
const base = "https://api.elevenlabs.io/v1/";
const profile = z.object({
  voice_id: z.literal(voice),
  is_owner: z.literal(true),
  sharing: z
    .object({
      status: z.literal("disabled"),
      rate: z.literal(0).nullish(),
      fiat_rate: z.literal(0).nullish(),
    })
    .nullable(),
});
const atMostOne = z.number().positive().max(1);
const rate = z.object({
  model_id: z.literal(model),
  can_do_text_to_speech: z.literal(true),
  token_cost_factor: atMostOne.optional(),
  model_rates: z.object({
    character_cost_multiplier: atMostOne,
    cost_discount_multiplier: atMostOne.optional(),
  }),
});
const included = z.object({
  status: z.enum(["active", "trialing", "free"]),
  character_count: z.int().nonnegative(),
  character_limit: z.int().positive(),
  max_credit_limit_extension: z.literal(0),
  max_character_limit_extension: z.literal(0).nullish(),
  allowed_to_extend_character_limit: z.literal(false).optional(),
  current_overage: z.object({ amount: z.string().regex(/^0+(?:\.0+)?$/) }),
});

function key() {
  const value = process.env.ELEVENLABS_API_KEY?.trim();
  if (
    !value ||
    model !== "eleven_flash_v2_5" ||
    voice !== "2obo5BDZJao0uNveDo1G"
  )
    throw Error("VOICE_CONFIG");
  return value;
}

// Only fixed paths and status codes can enter a diagnostic. Never propagate
// credentials, account metadata, provider bodies or synthesized speech.
export async function checkSynthesis(signal: AbortSignal, credits = 1) {
  const secret = key();
  if (!Number.isSafeInteger(credits) || credits < 1 || credits > 240)
    throw Error("VOICE_CONFIG");
  async function read(
    path: string,
    label: "PROFILE" | "RATES" | "PLAN",
  ): Promise<unknown> {
    signal.throwIfAborted();
    const failure = "VOICE_" + label;
    const result = await fetch(base + path, {
      method: "GET",
      headers: { "xi-api-key": secret },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]),
    }).catch(() => {
      throw Error(failure);
    });
    if (!result.ok || result.redirected)
      throw Error(failure + "_" + result.status);
    return result.json().catch(() => {
      throw Error(failure);
    });
  }
  const [detail, models, plan] = await Promise.all([
    read("voices/" + voice, "PROFILE"),
    read("models", "RATES"),
    read("user/subscription", "PLAN"),
  ]);
  if (!profile.safeParse(detail).success) throw Error("VOICE_PROFILE");
  const matches = Array.isArray(models)
    ? models.filter((m) => m?.model_id === model)
    : [];
  if (matches.length !== 1 || !rate.safeParse(matches[0]).success)
    throw Error("VOICE_RATES");
  const subscription = included.safeParse(plan);
  if (!subscription.success) throw Error("VOICE_PLAN");
  if (
    subscription.data.character_limit - subscription.data.character_count <
    credits
  )
    throw Error("VOICE_CREDIT");
}

// One short response only. No raw microphone data, learner text, conversation
// token or previous/next text is sent to the speech synthesizer.
export async function synthesize(
  text: string,
  signal: AbortSignal,
  stillActive?: () => Promise<void>,
): Promise<string> {
  const phrase = text.trim().normalize("NFC");
  await checkSynthesis(signal, phrase.length);
  await stillActive?.();
  signal.throwIfAborted();
  // Reserve one full credit per UTF-16 code unit even on discounted plans.
  const attempt = await reserveEleven(phrase.length);
  signal.throwIfAborted();
  const response = await fetch(
    base + "text-to-speech/" + voice + "?output_format=mp3_44100_128",
    {
      method: "POST",
      headers: {
        "xi-api-key": key(),
        "Content-Type": "application/json",
        Accept: "audio/mpeg",
      },
      body: JSON.stringify({
        model_id: model,
        language_code: "fr",
        text: phrase,
        apply_text_normalization: "off",
      }),
      signal: AbortSignal.any([signal, AbortSignal.timeout(9000)]),
      redirect: "error",
      cache: "no-store",
    },
  ).catch(() => {
    throw Error("VOICE_TTS");
  });
  await measureSpeech(attempt, response);
  if (!response.ok || response.redirected)
    throw Error("VOICE_TTS_" + response.status);
  if (!/^audio\/(mpeg|mp3)\b/i.test(response.headers.get("content-type") ?? ""))
    throw Error("VOICE_FORMAT");
  const bytes = Buffer.from(
    await response.arrayBuffer().catch(() => {
      throw Error("VOICE_FORMAT");
    }),
  );
  if (
    bytes.length < 128 ||
    bytes.length > 1_000_000 ||
    (bytes.toString("latin1", 0, 3) !== "ID3" &&
      !(bytes[0] === 255 && (bytes[1] & 224) === 224))
  )
    throw Error("VOICE_FORMAT");
  signal.throwIfAborted();
  return bytes.toString("base64");
}
