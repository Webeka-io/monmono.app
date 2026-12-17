import "server-only";
import { generateSpeech } from "ai";
import agent from "../../config/paco-vocal-v1.json";
import { asIssue, ProviderIssue } from "../ai/issues";
import { metered } from "../ai/metered";
import { realVoiceReady } from "./policy";

const { voice_id: voice } = agent.conversation_config.tts;

// Local preflight only. No account lookup with a provider key, generated
// sample, or account-level billing side effect when opening the dialog.
export async function checkSynthesis(signal: AbortSignal, characters = 1) {
  signal.throwIfAborted();
  if (
    !realVoiceReady() ||
    !Number.isSafeInteger(characters) ||
    characters < 1 ||
    characters > 240
  )
    throw new ProviderIssue("configuration");
}

// Reject an empty ID3 tag or a different codec disguised as an MP3. Check
// MPEG-1, Layer III, 128 kbit/s, 44.1 kHz and two complete contiguous frames.
function validAudio(bytes: Uint8Array) {
  if (bytes.length > 1_000_000) return false;
  let start = 0;
  if (bytes[0] === 73 && bytes[1] === 68 && bytes[2] === 51) {
    if (bytes.length < 10 || bytes.subarray(6, 10).some((n) => n > 127))
      return false;
    const tagSize = bytes.subarray(6, 10).reduce((n, b) => n * 128 + b, 0);
    start = 10 + tagSize + (bytes[3] === 4 && bytes[5] & 16 ? 10 : 0);
  }
  for (let frame = 0; frame < 2; frame++) {
    if (
      bytes[start] !== 255 ||
      (bytes[start + 1] & 254) !== 250 ||
      (bytes[start + 2] & 252) !== 144
    )
      return false;
    start += 417 + ((bytes[start + 2] >> 1) & 1);
    if (start > bytes.length) return false;
  }
  return true;
}

export async function synthesize(
  text: string,
  signal: AbortSignal,
  stillActive: () => Promise<void>,
): Promise<string> {
  const phrase = text.trim().normalize("NFC");
  await checkSynthesis(signal, phrase.length);
  await stillActive();
  signal.throwIfAborted();
  const abortSignal = AbortSignal.any([signal, AbortSignal.timeout(9000)]);
  return generateMp3("speech", phrase, phrase.length, abortSignal, validAudio);
}

// The two routes share the wire format only. They keep separate access checks,
// prices, duration limits and operation types.
export async function generateMp3(
  task: "speech" | "reply",
  phrase: string,
  characters: number,
  abortSignal: AbortSignal,
  valid: (audio: Uint8Array) => boolean,
): Promise<string> {
  try {
    return await metered(
      task,
      { signal: abortSignal, characters },
      async ({ gateway, route, providerOptions, capture }) => {
        if (
          route.model !==
          (task === "reply"
            ? "elevenlabs/eleven-v4"
            : "elevenlabs/eleven-flash-v2.5")
        )
          throw new ProviderIssue("model");
        const configuredVoice =
          task === "reply" ? process.env.PACO_GATEWAY_PRIVATE_VOICE_ID : voice;
        if (!configuredVoice || configuredVoice !== voice)
          throw new ProviderIssue("configuration");
        const model = gateway.speechModel(route.model);
        const result = await generateSpeech({
          model: {
            specificationVersion: model.specificationVersion,
            modelId: model.modelId,
            provider: model.provider,
            async doGenerate(request) {
              const raw = await model.doGenerate(request);
              // Capture usage before the public SDK drops it. Never let
              // provider warnings (which may echo input) reach SDK logs.
              await capture(raw);
              if (raw.warnings.length) throw new ProviderIssue("policy");
              const details = raw.providerMetadata?.elevenlabs;
              if (
                task === "reply" &&
                details?.modelId != null &&
                details.modelId !== "eleven_v4" &&
                details.modelId !== route.model
              )
                throw new ProviderIssue("model");
              if (
                task === "reply" &&
                Array.isArray(details?.voiceSegments) &&
                details.voiceSegments.some(
                  (segment) =>
                    !segment ||
                    typeof segment !== "object" ||
                    !("voiceId" in segment) ||
                    segment.voiceId !== voice,
                )
              )
                throw new ProviderIssue("model");
              if (details?.voiceId != null && details.voiceId !== voice)
                throw new ProviderIssue("model");
              if (
                details?.outputFormat != null &&
                details.outputFormat !== "mp3_44100_128"
              )
                throw new ProviderIssue("invalid_output");
              if (raw.audio.length > 1_333_336)
                throw new ProviderIssue("invalid_output");
              return raw;
            },
          },
          text: phrase,
          voice: configuredVoice,
          language: "fr",
          outputFormat: "mp3_44100_128",
          providerOptions: {
            ...providerOptions,
            elevenlabs: { applyTextNormalization: "off", enableLogging: false },
          },
          abortSignal,
          maxRetries: 0,
          telemetry: {
            isEnabled: false,
            recordInputs: false,
            recordOutputs: false,
          },
        });
        abortSignal.throwIfAborted();
        const bytes = result.audio.uint8Array;
        if (!valid(bytes)) throw new ProviderIssue("invalid_output");
        return Buffer.from(bytes).toString("base64");
      },
    );
  } catch (error) {
    throw asIssue(error);
  }
}
