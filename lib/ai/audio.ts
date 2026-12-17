import { measure } from "./costs";
import { asIssue, ProviderIssue } from "./issues";
import { directCredentials } from "./config";
import { reserveOpenAI } from "./coach-budget";
import { z } from "zod";
import {
  BufferSource,
  EncodedPacketSink,
  Input,
  MP4,
  OGG,
  WEBM,
} from "mediabunny";

export const audioSettings = z.object({
  seconds: z.coerce.number().int().min(2).max(90),
  bytes: z.coerce.number().int().min(1000).max(4_000_000),
});
export type AudioLimits = z.infer<typeof audioSettings>;

export function audioConfig(
  env: Record<string, string | undefined> = process.env,
  now = Date.now(),
) {
  const direct = directCredentials(env);
  if (
    !direct &&
    (env.PACO_COACH_PROVIDER !== undefined ||
      env.VERCEL_ENV === "production" ||
      env.SUPABASE_ENV === "production")
  )
    return null;
  const limits = audioSettings.safeParse({
    seconds: env.PACO_AUDIO_SECONDS || 90,
    bytes: env.PACO_AUDIO_BYTES || 4_000_000,
  });
  const access = z
    .object({
      apiKey: z.string().trim().min(1),
      model: z.enum([
        "gpt-transcribe",
        "gpt-4o-mini-transcribe",
        "gpt-4o-transcribe",
        "whisper-1",
      ]),
    })
    .safeParse({
      model: direct ? "gpt-4o-mini-transcribe" : env.PACO_TRANSCRIPTION_MODEL,
      apiKey: direct ? direct.apiKey : env.OPENAI_API_KEY,
    });
  if (
    access.success &&
    access.data.model !== "gpt-transcribe" &&
    now >= Date.parse("2027-02-26T00:00:00Z")
  )
    return null;
  return limits.success && access.success
    ? {
        limits: limits.data,
        ...access.data,
        coach: !!direct,
        organization: direct?.organization,
      }
    : null;
}

// Chrome may omit the WebM duration, Safari can supply a fragmented MP4.
// Inspect packet timestamps and durations in both cases.
export async function inspectAudio(file: File, limits: AudioLimits) {
  if (!file.size || file.size > limits.bytes) throw new RangeError("size");
  const input = new Input({
    source: new BufferSource(await file.arrayBuffer()),
    formats: [WEBM, MP4, OGG],
  });
  try {
    const format = await input.getFormat();
    const [audio, ...others] = await input.getTracks();
    if (
      !audio?.isAudioTrack() ||
      others.length ||
      (await audio.getNumberOfChannels()) > 2
    )
      throw new Error("tracks");
    const codec = await audio.getCodec();
    const ext = format === WEBM ? "webm" : format === OGG ? "ogg" : "mp4";
    if (codec !== "opus" && !(codec === "aac" && format === MP4))
      throw new Error("codec");
    let end = 0;
    let cumulative = 0;
    let count = 0;
    for await (const packet of new EncodedPacketSink(audio).packets(
      undefined,
      undefined,
      { metadataOnly: true, skipLiveWait: true },
    )) {
      if (++count > 40_000 || packet.byteLength < 1 || packet.duration < 0)
        throw new Error("packet");
      end = Math.max(end, packet.timestamp + packet.duration);
      cumulative += packet.duration;
      if (Math.max(end, cumulative) > limits.seconds)
        throw new RangeError("duration");
    }
    const duration = Math.max(end, cumulative);
    if (!count || !Number.isFinite(duration) || duration <= 0)
      throw new Error("empty");
    return { duration, data: file.slice(0, file.size, `audio/${ext}`), ext };
  } finally {
    input.dispose();
  }
}

export async function transcribe(
  audio: Awaited<ReturnType<typeof inspectAudio>>,
  config: NonNullable<ReturnType<typeof audioConfig>>,
  signal: AbortSignal,
) {
  const form = new FormData();
  form.set("file", audio.data, "audio." + audio.ext);
  form.set("model", config.model);
  if (config.model === "gpt-transcribe") {
    form.append("languages[]", "fr");
  } else {
    form.set("language", "fr");
    form.set("response_format", "json");
  }
  try {
    let attempt: string | undefined;
    if (config.coach) {
      if (
        config.model !== "gpt-4o-mini-transcribe" ||
        !Number.isFinite(audio.duration) ||
        audio.duration <= 0 ||
        audio.duration > config.limits.seconds ||
        !audio.data.size ||
        audio.data.size > config.limits.bytes
      )
        throw new ProviderIssue("configuration");
      signal.throwIfAborted();
      // Bound the *whole* model window, independent of container timestamps.
      // 16,384 input tokens at $3/M plus 2,048 output tokens at $5/M.
      attempt = await reserveOpenAI("transcription", 60_000, audio.duration);
      signal.throwIfAborted();
    }
    const result = await fetch(
      "https://api.openai.com/v1/audio/transcriptions",
      {
        method: "POST",
        headers: {
          Authorization: "Bearer " + config.apiKey,
          ...(config.organization && {
            "OpenAI-Organization": config.organization,
          }),
        },
        body: form,
        signal: AbortSignal.any([signal, AbortSignal.timeout(35_000)]),
        cache: "no-store",
        redirect: "error",
      },
    );
    await measure(attempt, result);
    const body: unknown = await result.json().catch(() => null);
    if (!result.ok) {
      const details = z
        .object({ error: z.object({ code: z.string() }) })
        .safeParse(body);
      throw asIssue({
        statusCode: result.status,
        message: details.data?.error.code,
      });
    }
    // The live microphone can legitimately return silence between turns.
    // Dictations never accept empty text as a successful transcription.
    const minimum = config.coach && audio.ext === "wav" ? 0 : 1;
    const transcript = z
      .object({ text: z.string().trim().min(minimum).max(5000) })
      .safeParse(body);
    if (!transcript.success) throw new ProviderIssue("invalid_output");
    return transcript.data.text;
  } catch (error) {
    throw asIssue(error);
  }
}
