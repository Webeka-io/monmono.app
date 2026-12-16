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

export function audioConfig() {
  const limits = audioSettings.safeParse({
    seconds: process.env.PACO_AUDIO_SECONDS || 90,
    bytes: process.env.PACO_AUDIO_BYTES || 4_000_000,
  });
  const access = z
    .object({
      apiKey: z.string().trim().min(1),
      model: z.enum([
        "gpt-4o-mini-transcribe",
        "gpt-4o-transcribe",
        "whisper-1",
      ]),
    })
    .safeParse({
      model: process.env.PACO_TRANSCRIPTION_MODEL,
      apiKey: process.env.OPENAI_API_KEY,
    });
  return limits.success && access.success
    ? { limits: limits.data, ...access.data }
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
  form.set("language", "fr");
  form.set("response_format", "json");
  const result = await fetch("https://api.openai.com/v1/audio/transcriptions", {
    method: "POST",
    headers: { Authorization: "Bearer " + config.apiKey },
    body: form,
    signal: AbortSignal.any([signal, AbortSignal.timeout(35_000)]),
    cache: "no-store",
    redirect: "error",
  });
  if (!result.ok) throw new Error("provider_error");
  return z
    .object({ text: z.string().trim().min(1).max(5000) })
    .parse(await result.json()).text;
}
