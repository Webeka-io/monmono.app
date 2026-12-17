import { voiceId } from "../worker/engine";
import { gatewayEnv } from "./gateway-fixture";

export function studioEnv(
  context: "worker" | "app" = "worker",
): Record<string, string> {
  return {
    ...gatewayEnv(context),
    PACO_STUDIO_RATE_DATE: "2025-01-01",
    PACO_STUDIO_INPUT_USD_PER_MILLION: "8",
    PACO_STUDIO_OUTPUT_USD_PER_MILLION: "40",
    PACO_STUDIO_SEARCH_USD: "0.01",
    PACO_STUDIO_VOICE_USD_PER_CHARACTER: "0.001",
    PACO_STUDIO_EUR_PER_USD: "1",
    PACO_STUDIO_FX_SOURCE: "test",
    PACO_STUDIO_DAILY_USD: "5",
    PACO_STUDIO_MONTHLY_USD: "30",
    PACO_ASTRA_DAILY_BUDGET: "30",
    PACO_ASTRA_MONTHLY_BUDGET: "120",
    PACO_SEARCH_DAILY_BUDGET: "10",
    PACO_SEARCH_MONTHLY_BUDGET: "40",
    PACO_DAILY_BUDGET: "5",
    PACO_MONTHLY_BUDGET: "20",
    PACO_ELEVENLABS_CHARACTER_LIMIT: "90000",
    ELEVENLABS_VOICE_ID: voiceId,
    PACO_RENDER_OFFLINE: "false",
  };
}

export function aligned(text: string) {
  const frame = Buffer.alloc(417);
  frame.set([255, 251, 144, 0]);
  return {
    audio: Buffer.concat([frame, frame]).toString("base64"),
    providerMetadata: {
      gateway: { generationId: "gen_voice" },
      elevenlabs: {
        outputFormat: "mp3_44100_128",
        voiceId,
        alignment: {
          characters: [...text],
          characterStartTimesSeconds: [...text].map((_, i) => i / 10),
          characterEndTimesSeconds: [...text].map((_, i) => (i + 1) / 10),
        },
      },
    },
  };
}

export function reserved(record: (message: string) => void = () => {}) {
  return {
    amount: 0.01,
    async valid() {},
    async observe(id: string) {
      record("id " + id);
    },
    async finish(units: 0 | 1) {
      record("coût " + units);
    },
  };
}
