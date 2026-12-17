import { z } from "zod";
import { quotaRules } from "@/lib/billing/quotas";
import { offer } from "@/lib/billing/offer";
import { catalogue, codes } from "@/lib/billing/catalogue";
import { Fraction, micros, sum } from "./math";
import type { StressRates } from "./contracts";
export type { StressRates } from "./contracts";

const count = z.int().min(0).max(1_000_000);
const bps = z.int().min(0).max(10000);
const cents = z.int().min(0).max(100_000_000);
const voice = z.strictObject({
  rate: bps,
  seconds: z.int().min(0).max(1200),
  microsPerMinute: z.int().min(0).max(10_000_000),
});
export const fixedLabels = [
  "Vercel",
  "Supabase",
  "Domaine",
  "ElevenLabs",
  "Make",
  "Rendu",
  "Stockage",
  "E-mails",
  "API Studio",
  "Sécurité",
] as const;
// Amounts are cents, voice prices micro-euros, rates basis points. A saved
// variant can contain neither a Price ID nor a mutation on any real account.
export const scenarioSchema = z
  .strictObject({
    mode: z.enum(["population", "paid", "independent"]),
    active: count,
    paid: count,
    free: count,
    conversion: bps,
    mix: z.tuple([bps, bps, bps]),
    vat: bps,
    card: bps,
    billing: bps,
    transaction: cents,
    paidAi: cents.max(10000),
    freeAi: cents.max(10000),
    ads: cents,
    fixed: z.array(cents).length(fixedLabels.length),
    voice: z.enum(["outside", "extra", "included"]),
    paidVoice: voice,
    freeVoice: voice.extend({ seconds: z.int().min(0).max(120) }),
    targetCac: cents.min(1),
    retention: z.tuple([
      z.int().min(1).max(120),
      z.int().min(3).max(120),
      z.int().min(6).max(120),
    ]),
    rows: z.array(count.min(1)).min(1).max(16),
    newFree: count,
  })
  .superRefine((s, ctx) => {
    if (s.mix[0] + s.mix[1] + s.mix[2] !== 10000)
      ctx.addIssue({
        code: "custom",
        message: "La répartition des trois formules doit totaliser 100 %.",
        path: ["mix"],
      });
    if (s.mode === "paid" && !s.conversion && s.paid > 0)
      ctx.addIssue({
        code: "custom",
        message: "La part de Premium ne peut pas être nulle avec des abonnés.",
        path: ["conversion"],
      });
    if (
      s.mode === "paid" &&
      s.conversion &&
      s.paid * 10000 > 1000000 * s.conversion
    )
      ctx.addIssue({
        code: "custom",
        message: "Ce scénario dépasse un million d’actifs.",
        path: ["paid"],
      });
  });
export type Scenario = z.infer<typeof scenarioSchema>;
export const reference: Scenario = {
  mode: "population",
  active: 1000,
  paid: 50,
  free: 950,
  conversion: 500,
  mix: [2000, 6000, 2000],
  vat: 2000,
  card: 150,
  billing: 70,
  transaction: 25,
  paidAi: 20,
  freeAi: 2,
  ads: 20000,
  fixed: [2000, 2500, 200, 600, 1000, 1500, 500, 500, 500, 700],
  voice: "outside",
  paidVoice: { rate: 10000, seconds: 60, microsPerMinute: 100000 },
  freeVoice: { rate: 0, seconds: 60, microsPerMinute: 100000 },
  targetCac: 700,
  retention: [3, 3, 6],
  rows: [600, 840, 1000, 2000, 5000, 10000],
  newFree: 0,
};
const rate = (value: number) => new Fraction(value, 10000);
function voiceCost(v: Scenario["paidVoice"]) {
  return rate(v.rate).mul(v.seconds).mul(v.microsPerMinute).div(60);
}
export function actualMix(
  counts: [number, number, number],
): Scenario["mix"] | null {
  const total = sum(counts).round();
  if (!total || counts.some((n) => n < 0)) return null;
  const a = new Fraction(counts[0] * 10000, total).round();
  const b = new Fraction((counts[0] + counts[1]) * 10000, total).round();
  return [a, b - a, 10000 - b];
}
export function simulate(input: Scenario) {
  const s = scenarioSchema.parse(input);
  const p = rate(s.conversion);
  const paid = s.mode === "population" ? p.mul(s.active).round() : s.paid;
  const free =
    s.mode === "independent"
      ? s.free
      : (s.mode === "paid" && p.positive
          ? new Fraction(paid).div(p).ceil()
          : s.active) - paid;
  const active = free + paid;
  const paidVoice =
    s.voice === "extra" ? voiceCost(s.paidVoice) : new Fraction(0);
  const freeVoice =
    s.voice === "extra" ? voiceCost(s.freeVoice) : new Fraction(0);
  const paidCost = paidVoice.add(micros(s.paidAi)),
    freeCost = freeVoice.add(micros(s.freeAi));
  const variableFree = s.mode !== "independent" && p.positive;
  const share = variableFree
    ? freeCost.mul(10000 - s.conversion).div(s.conversion)
    : new Fraction(0);
  const fixed = sum(s.fixed).mul(10000),
    ads = micros(s.ads);
  const pool = fixed.add(ads).add(variableFree ? 0 : freeCost.mul(free));
  const estimates = codes.map((code, i) => {
    const { months, cents } = catalogue[code];
    const price = micros(cents);
    const monthlyNet = new Fraction(price).div(rate(s.vat).add(1)).div(months);
    const fee = rate(s.card + s.billing)
      .mul(price)
      .add(micros(s.transaction))
      .div(months);
    const margin = monthlyNet.sub(fee).sub(paidCost);
    const unit = margin.sub(share);
    return {
      code,
      monthlyNet,
      fee,
      unit,
      margin,
      lifetime: unit.mul(s.retention[i]),
      weight: rate(s.mix[i]),
    };
  });
  const weighted = (
    name: "unit" | "margin" | "monthlyNet" | "fee" | "lifetime",
  ) => sum(estimates.map((o) => o[name].mul(o.weight)));
  const contribution = weighted("unit");
  const threshold =
    (!p.positive && s.mode !== "independent") || !contribution.positive
      ? null
      : pool.div(contribution).ceil();
  const gap = threshold === null ? null : Math.max(0, threshold - paid);
  const usersNeeded =
    threshold === null
      ? null
      : variableFree
        ? new Fraction(threshold).div(p).ceil()
        : threshold + free;
  const monthlyMargin = weighted("margin").mul(paid).sub(freeCost.mul(free));
  const result = monthlyMargin.sub(fixed).sub(ads);
  return {
    active,
    paid,
    free,
    threshold,
    gap,
    usersNeeded,
    result: result.round(),
    contribution: contribution.round(),
    ads,
    fixed: fixed.round(),
    acquisitions: new Fraction(s.ads, s.targetCac).ceil(),
    ai: paidCost.mul(paid).add(freeCost.mul(free)).round(),
    voice: paidVoice.mul(paid).add(freeVoice.mul(free)).round(),
    net: weighted("monthlyNet").mul(paid).round(),
    fees: weighted("fee").mul(paid).round(),
    lifetime: weighted("lifetime").round(),
    offers: estimates.map(({ code, monthlyNet, unit, fee, lifetime }) => ({
      code,
      net: monthlyNet.round(),
      unit: unit.round(),
      fee: fee.round(),
      lifetime: lifetime.round(),
    })),
  };
}

// Input rates are ceilings for a full, bounded request. A rate of zero
// cannot stand for missing coverage. A zero budget, however, disables usage.
export function exhaustion(input: Scenario, prices: StressRates = {}) {
  const s = scenarioSchema.parse(input);
  const { free, paid } = simulate(s);
  const newUsers = Math.min(free, s.newFree);
  const low = prices.quotas?.free ?? quotaRules("free", {});
  const high = prices.quotas?.premium ?? quotaRules("premium", {});
  const quota = (r: typeof low, days = 31) => {
    const bounded = (day: number | null, month: number | null) =>
      Math.min((day ?? 0) * days, month ?? 0, r.perMinute * days * 1440);
    return {
      chat: bounded(r.chat.day, r.chat.month),
      analysis: Math.min(r.analysis.month, r.perMinute * days * 1440),
      audio: bounded(r.transcribe.day, r.transcribe.month),
    };
  };
  // Upper bound in a 31-day reference month. A trial starting at midday
  // can span eight civil dates, then the account returns to Discovery.
  // Its two voice minutes remain a lifetime allowance in either case.
  const trialUsers = prices.trialOpen ? newUsers : 0;
  const lower = quota(low),
    upper = quota(high),
    trial = quota(high, offer.trialDays + 1),
    remaining = quota(low, 31 - offer.trialDays);
  const written = (key: "chat" | "analysis") =>
    (free - trialUsers) * lower[key] +
    trialUsers * (trial[key] + remaining[key]) +
    paid * upper[key];
  const counts = {
    chat: written("chat"),
    analysis: written("analysis"),
    audio:
      (low.perMinute ? newUsers * (low.transcribe.lifetime ?? 0) : 0) +
      trialUsers * trial.audio +
      paid * upper.audio,
    voice: (newUsers * offer.free + paid * offer.premium) / 60,
  };
  const labels = {
    chat: "question écrite",
    analysis: "analyse de leçon",
    audio: "dictée de 90 secondes",
    voice: "minute de conversation",
  };
  const missing = (Object.keys(counts) as (keyof typeof counts)[])
    .filter(
      (key) =>
        counts[key] && !(Number.isSafeInteger(prices[key]) && prices[key]! > 0),
    )
    .map((k) => labels[k]);
  const none = {
    counts,
    missing,
    total: null,
    after: null,
    risk: [] as string[],
  };
  if (missing.length) return none;
  const worst = (Object.keys(counts) as (keyof typeof counts)[]).reduce(
    (total, key) =>
      total + BigInt(counts[key]) * BigInt(counts[key] ? prices[key]! : 0),
    0n,
  );
  if (worst > BigInt(Number.MAX_SAFE_INTEGER)) {
    missing.push("montant hors limites, réduire le nombre d’actifs");
    return none;
  }
  const fee = (key: keyof typeof counts) =>
    counts[key] ? new Fraction(counts[key]).mul(prices[key]!).round() : 0;
  const text = fee("chat") + fee("analysis"),
    audio = fee("audio"),
    direct = fee("voice");
  const total = sum([text, audio, direct]).round();
  const risk: string[] = [];
  let incomplete = false;
  function cap(name: string, cost: number, limit: number | undefined) {
    if (!cost) return 0;
    if (limit == null || !Number.isSafeInteger(limit) || limit < 0) {
      missing.push("plafond " + name);
      incomplete = true;
      return cost;
    }
    if (cost >= limit) risk.push(name);
    return Math.min(cost, limit);
  }
  const left =
    cap("texte", text, prices.textCap) +
    cap("dictée", audio, prices.audioCap) +
    cap("direct", direct, prices.voiceCap);
  const after = cap("global", left, prices.globalCap);
  return { counts, missing, total, after: incomplete ? null : after, risk };
}
