import { transcribe as sdkTranscribe } from "ai";
import { asIssue, ProviderIssue } from "./issues";
import { z } from "zod";
import {
  BufferSource,
  EncodedPacketSink,
  Input,
  MP4,
  OGG,
  WEBM,
} from "mediabunny";

import {
  audioSettings,
  type AudioLimits,
  type audioConfig,
} from "./audio-config";
export { audioConfig, audioSettings, type AudioLimits } from "./audio-config";

// Chrome may omit the WebM duration, Safari can supply a fragmented MP4.
// Inspect packet timestamps and durations in both cases.
export async function inspectAudio(file: File, limits: AudioLimits) {
  if (
    !audioSettings.safeParse(limits).success ||
    !file.size ||
    file.size > limits.bytes
  )
    throw new RangeError("size");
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
      if (
        ++count > 40_000 ||
        packet.byteLength < 1 ||
        packet.duration < 0 ||
        !Number.isFinite(packet.timestamp) ||
        !Number.isFinite(packet.duration)
      )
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
  const turn = audio.ext === "wav";
  if (
    config.model !== "openai/gpt-transcribe" ||
    !["webm", "ogg", "mp4", "wav"].includes(audio.ext) ||
    !Number.isFinite(audio.duration) ||
    audio.duration <= 0 ||
    audio.duration > Math.min(config.limits.seconds, turn ? 15 : 90) ||
    !(audio.data instanceof Blob) ||
    !audio.data.size ||
    audio.data.size > Math.min(config.limits.bytes, turn ? 480044 : 4_000_000)
  )
    throw new ProviderIssue("configuration");
  try {
    signal.throwIfAborted();
    const bytes = new Uint8Array(await audio.data.arrayBuffer());
    const abortSignal = AbortSignal.any([signal, AbortSignal.timeout(35_000)]);
    // inspectAudio is also used alone by the browser test harness. Keep the
    // metering implementation and its server-only dependencies out of it.
    const { metered } = await import("./metered");
    return await metered(
      "transcription",
      { signal: abortSignal, durationMs: Math.ceil(audio.duration * 1000) },
      async ({ gateway, route, providerOptions, capture }) => {
        if (route.model !== config.model) throw new ProviderIssue("model");
        const model = gateway.transcriptionModel("openai/gpt-transcribe");
        const result = await sdkTranscribe({
          model: {
            specificationVersion: model.specificationVersion,
            modelId: model.modelId,
            provider: model.provider,
            async doGenerate(request) {
              // SDK sniffing falls back to WAV. Use the actual container
              // validated by MediaBunny or the PCM header, never the upload type.
              const raw = await model.doGenerate({
                ...request,
                mediaType: "audio/" + audio.ext,
              });
              // V4 usage is omitted from the public TranscriptionResult.
              // Capture before the SDK logs warnings or drops these metrics.
              await capture(raw);
              if (raw.warnings.length) throw new ProviderIssue("policy");
              return raw;
            },
          },
          audio: bytes,
          providerOptions: {
            ...providerOptions,
            openai: { languages: ["fr"] },
          },
          abortSignal,
          maxRetries: 0,
          telemetry: {
            isEnabled: false,
            recordInputs: false,
            recordOutputs: false,
          },
          download: async () => {
            throw new ProviderIssue("configuration");
          },
        });
        abortSignal.throwIfAborted();
        const text = z
          .string()
          .trim()
          .min(turn ? 0 : 1)
          .max(5000)
          .safeParse(result.text);
        if (!text.success) throw new ProviderIssue("invalid_output");
        return text.data;
      },
    );
  } catch (error) {
    throw asIssue(error);
  }
}
