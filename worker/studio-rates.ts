import { StudioError } from "../lib/studio/db";

type Env = Record<string, string | undefined>;
export const ceilings = {
  research: 3500,
  script: 8000,
  check: 2500,
  manual: 1500,
};
export type Phase = keyof typeof ceilings;
export function positive(env: Env, key: string) {
  const raw = env[key] ?? "";
  return /^(?:0|[1-9]\d{0,7})(?:\.\d{1,9})?$/.test(raw) && Number(raw) > 0
    ? Number(raw)
    : null;
}

function rateDate(env: Env, now: Date) {
  const date = env.PACO_STUDIO_RATE_DATE ?? "";
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !Number.isFinite(Date.parse(date)) ||
    new Date(date).toISOString().slice(0, 10) !== date ||
    Date.parse(date) > now.getTime()
  )
    throw new StudioError(
      "PACO_STUDIO_RATE_DATE absent, futur ou invalide.",
      503,
    );
  return date;
}

// Fixed-point, rounded up to the nearest nano-unit. Never assume a cache discount.
const scale = 1_000_000_000n;
const nano = (n: number) => BigInt(n.toFixed(9).replace(".", ""));
const up = (n: bigint, divisor: bigint) => (n + divisor - 1n) / divisor;
const amount = (n: bigint) => {
  if (n <= 0n || n > BigInt(Number.MAX_SAFE_INTEGER))
    throw new StudioError("Montant Studio hors limites.", 503);
  return Number(n) / Number(scale);
};

export function textRates(
  search: boolean,
  env: Env = process.env,
  now = new Date(),
) {
  const input = positive(env, "PACO_STUDIO_INPUT_USD_PER_MILLION");
  const output = positive(env, "PACO_STUDIO_OUTPUT_USD_PER_MILLION");
  const tool =
    search && env.PACO_STUDIO_SEARCH_USD !== "included"
      ? positive(env, "PACO_STUDIO_SEARCH_USD")
      : 0;
  if (!input || !output || tool === null)
    throw new StudioError(
      "Vérifiez les tarifs Gateway de rédaction et de recherche du Studio.",
      503,
    );
  return { date: rateDate(env, now), input, output, tool };
}
export function textUSD(
  rates: ReturnType<typeof textRates>,
  input: number,
  output: number,
) {
  return amount(
    up(
      nano(rates.input) * BigInt(input) + nano(rates.output) * BigInt(output),
      1_000_000n,
    ) + nano(rates.tool),
  );
}
export function allowance(
  phase: Phase,
  env: Env = process.env,
  now = new Date(),
) {
  const search = phase === "research";
  // Body capped at 48 kB plus protocol overhead and one bounded search context.
  return textUSD(
    textRates(search, env, now),
    49024 + (search ? 128000 : 0),
    ceilings[phase],
  );
}
export function voiceQuote(
  characters: number,
  env: Env = process.env,
  now = new Date(),
) {
  const usd = positive(env, "PACO_STUDIO_VOICE_USD_PER_CHARACTER");
  const eurPerUSD = positive(env, "PACO_STUDIO_EUR_PER_USD");
  const fxSource = env.PACO_STUDIO_FX_SOURCE ?? "";
  if (
    !usd ||
    !eurPerUSD ||
    !/^[A-Za-z0-9._:-]{1,64}$/.test(fxSource) ||
    !Number.isSafeInteger(characters) ||
    characters < 1
  )
    throw new StudioError(
      "Vérifiez le tarif de la voix Studio, le change et la longueur de la prise.",
      503,
    );
  const total = nano(usd) * BigInt(characters);
  return {
    date: rateDate(env, now),
    usd,
    eurPerUSD,
    fxSource,
    provisionUSD: amount(total),
    eur: amount(up(total * nano(eurPerUSD), scale)),
  };
}
export function episodeEstimate(env: Env = process.env, now = new Date()) {
  try {
    return (
      allowance("research", env, now) +
      allowance("script", env, now) +
      allowance("check", env, now)
    );
  } catch {
    return null;
  }
}
export function voiceEstimate(
  characters: number,
  env: Env = process.env,
  now = new Date(),
) {
  try {
    return voiceQuote(characters, env, now).eur;
  } catch {
    return null;
  }
}
