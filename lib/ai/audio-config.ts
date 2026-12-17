import { z } from "zod";
import { legacySchema } from "@/lib/billing/policy";
import { gatewayRoute } from "./gateway";

export const audioSettings = z.object({
  seconds: z.coerce.number().int().min(2).max(90),
  bytes: z.coerce.number().int().min(1000).max(4_000_000),
});
export type AudioLimits = z.infer<typeof audioSettings>;

export function audioConfig(
  env: Record<string, string | undefined> = process.env,
) {
  if (legacySchema(env)) return null;
  const route = gatewayRoute("transcription", env);
  if (!route.ok || route.model !== "openai/gpt-transcribe") return null;
  const limits = audioSettings.safeParse({
    seconds: env.PACO_AUDIO_SECONDS ?? 90,
    bytes: env.PACO_AUDIO_BYTES ?? 4_000_000,
  });
  return limits.success ? { limits: limits.data, model: route.model } : null;
}
