import { z } from "zod";
import type { GatewayPrice } from "./ledger-contracts";

// The SQL columns keep up to 12 fractional digits in the native unit. Keep
// decimal strings at the RPC boundary, including the very small per-token rates.
export const decimal = z.string().regex(/^(?:0|[1-9]\d{0,7})(?:\.\d{1,12})?$/);
export const nativeUsd = z
  .string()
  .regex(/^(?:0|[1-9]\d{0,7})(?:\.\d{1,15})?$/);
const scale = 10n ** 15n;
function units(s: string) {
  const [whole, fraction = ""] = s.split(".");
  return BigInt(whole + fraction.padEnd(15, "0"));
}
export function euroMicros(usd: string, fx: string, reserve = false) {
  const divisor = (scale * scale) / 1_000_000n;
  const numerator = units(nativeUsd.parse(usd)) * units(decimal.parse(fx));
  const rounded =
    (numerator + (reserve ? divisor - 1n : divisor / 2n)) / divisor;
  return z.int().nonnegative().parse(Number(rounded));
}
const positive = (max: bigint) =>
  decimal.pipe(
    z.string().refine((s) => units(s) > 0n && units(s) <= max * scale),
  );
const price = positive(10n);
const base = {
  source: z.enum(["provider", "contract", "simulation"]),
  effective: z.iso.datetime({ offset: true }),
  fx: positive(2n),
  fxSource: z.string().regex(/^[A-Za-z0-9._:-]{1,64}$/),
  serviceTier: z.literal("standard"),
  maxUsd: price,
};
// Keep in sync with the capabilities whose billing units we can actually
// verify. A new model requires a review of the bounds in reserve as well.
export const priceSchema = z
  .discriminatedUnion("step", [
    z.strictObject({
      ...base,
      model: z.literal("openai/gpt-4.1-mini"),
      step: z.literal("text"),
      input: price,
      cached: decimal,
      output: price,
    }),
    z.strictObject({
      ...base,
      model: z.literal("openai/gpt-transcribe"),
      step: z.literal("transcription"),
      second: price,
      minimumMs: z.int().min(0).max(90000),
      incrementMs: z.int().min(1).max(90000),
    }),
    z.strictObject({
      ...base,
      model: z.enum(["elevenlabs/eleven-flash-v2.5", "elevenlabs/eleven-v4"]),
      step: z.literal("speech"),
      character: price,
    }),
  ])
  .refine(
    (p) =>
      p.step !== "text" ||
      !decimal.safeParse(p.cached).success ||
      !decimal.safeParse(p.input).success ||
      units(p.cached) <= units(p.input),
  );

// Strip internal IDs, user IDs and unused null columns on the way out of SQL.
const publicColumns = z
  .object({
    ...base,
    step: z.string(),
    model: z.string(),
    input: price.nullish(),
    output: price.nullish(),
    cached: decimal.nullish(),
    second: price.nullish(),
    character: price.nullish(),
    minimumMs: z.int().nullish(),
    incrementMs: z.int().nullish(),
  })
  .transform((row) =>
    Object.fromEntries(Object.entries(row).filter(([, n]) => n != null)),
  );
export function publicRate(row: unknown): GatewayPrice {
  return priceSchema.parse(publicColumns.parse(row));
}
