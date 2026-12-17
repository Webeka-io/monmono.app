import { z } from "zod";
import { euroMicros, nativeUsd } from "@/lib/ai/ledger-rates";
import { isoDay, midnight, parisDay, shiftMonths } from "./calendar";
import type { Expense } from "./contracts";
import { scenarioSchema } from "./simulator";

export const categories = {
  hosting: "Hébergement",
  fixed: "Autres charges fixes",
  variable: "Coût variable",
  advertising: "Acquisition",
  studio: "Studio Paco",
} as const;
const source = z
  .string()
  .trim()
  .min(1)
  .max(90)
  .regex(/^[\p{L}\p{N}][\p{L}\p{N} ._/'()é+&’#-]*$/u);
const amount = z.int().min(0).max(100_000_000);
const charge = z
  .strictObject({
    day: isoDay,
    source,
    category: z.enum(categoriesKeys()),
    currency: z.enum(["EUR", "USD"]),
    cents: amount,
    basis: z.enum(["HT", "TTC"]),
    netCents: amount.nullable(),
    channel: z
      .string()
      .regex(/^[a-z0-9][a-z0-9_-]{0,40}$/)
      .nullable(),
    months: z.int().min(1).max(120),
    includesVoice: z.boolean(),
  })
  .refine(
    (row) =>
      (row.basis === "HT"
        ? row.netCents === null
        : row.netCents === null || row.netCents <= row.cents) &&
      (row.category === "advertising" ? !!row.channel : row.channel === null) &&
      (!row.includesVoice || row.category === "studio"),
  );
function categoriesKeys() {
  return Object.keys(categories) as [
    keyof typeof categories,
    ...(keyof typeof categories)[],
  ];
}
const fx = z.strictObject({
  day: isoDay,
  source,
  micros: z.int().min(1).max(10000000),
});
export type Charge = z.infer<typeof charge>;
export type Rate = z.infer<typeof fx>;
export type Entry =
  { kind: "expense"; details: Charge } | { kind: "rate"; details: Rate };
export const commands = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("expense"), details: charge }),
  z.strictObject({ kind: z.literal("rate"), details: fx }),
  z.strictObject({
    kind: z.literal("scenario"),
    reference: source.max(60),
    details: scenarioSchema,
  }),
  z.strictObject({ kind: z.literal("import"), csv: z.string().max(80000) }),
]);
export type Command = z.infer<typeof commands>;
export function record(input: Entry) {
  const ref =
    input.details.day +
    (input.kind === "rate"
      ? ""
      : "/" +
        input.details.source
          .normalize("NFC")
          .toLowerCase()
          .replace(/ +/g, " "));
  return { ...input, reference: ref };
}
export function scaled(value: string, digits: number) {
  const [whole, fraction = ""] = value.trim().replace(",", ".").split(".");
  if (!/^\d{1,8}([.,]\d+)?$/.test(value.trim()) || fraction.length > digits)
    throw new SyntaxError();
  return Number(whole + fraction.padEnd(digits, "0"));
}
export const marketingHeader =
  "date;canal;source;devise;base;montant;montant_ht";
export function marketingExpenses(csv: string) {
  const [head, ...lines] = csv
    .replace(/^\uFEFF/, "")
    .trim()
    .split(/\r?\n/);
  if (head !== marketingHeader || !lines.length || lines.length > 200)
    throw new SyntaxError();
  return lines.map((line) => {
    const cells = line.split(";").map((c) => c.trim());
    if (cells.length !== 7) throw new SyntaxError();
    const [day, channel, source, currency, basis, total, net] = cells;
    return charge.parse({
      day,
      channel,
      source,
      currency,
      basis,
      category: "advertising",
      months: 1,
      includesVoice: false,
      cents: scaled(total, 2),
      netCents: net ? scaled(net, 2) : null,
    });
  });
}

type ProductionCost = {
  id: string;
  at: Date;
  provider: "voice" | "astra" | "search";
  rated: boolean;
  gateway?:
    "reserved" | "cancelled" | "estimated" | "confirmed" | "byok" | null;
  native?: string | null;
  micros: string | null;
};
export function expenses(
  entries: Entry[],
  productions: ProductionCost[],
  from: string,
  to: string,
) {
  const rates = entries
    .flatMap((e) => (e.kind === "rate" ? [e.details] : []))
    .sort((a, b) => b.day.localeCompare(a.day));
  const result: Expense[] = [];
  const covers: { start: string; end: string }[] = [];
  function convert(micros: bigint | null, day: string, usd: boolean) {
    const fx = usd ? rates.find((rate) => rate.day <= day)?.micros : 1000000;
    if (!fx || micros === null) return null;
    const value = Number((micros * BigInt(fx) + 500000n) / 1000000n);
    return Number.isSafeInteger(value) ? value : null;
  }
  for (const entry of entries) {
    if (entry.kind !== "expense") continue;
    const {
      day,
      category,
      channel,
      source,
      basis,
      netCents,
      cents,
      currency,
      months,
      includesVoice,
    } = entry.details;
    if (includesVoice)
      covers.push({
        start: midnight(day),
        end: midnight(shiftMonths(day, months)),
      });
    for (let i = 0; i < months; i++) {
      const posting = shiftMonths(day, i),
        at = midnight(posting);
      if (at < from || at >= to) continue;
      const base = basis === "HT" ? cents : netCents;
      const micros = convert(
        base === null ? null : BigInt(base) * 10000n,
        posting,
        currency === "USD",
      );
      result.push({
        id: "manual/" + day + "/" + source + "/" + i,
        at,
        category,
        channel,
        source,
        micros,
        state:
          micros === null
            ? "incomplete"
            : currency === "USD"
              ? "estimated"
              : "actual",
      });
    }
  }
  for (const item of productions) {
    const at = item.at.toISOString();
    if (at < from || at >= to) continue;
    const covered =
      item.provider === "voice" &&
      covers.some((c) => c.start <= at && at < c.end);
    const day = parisDay(item.at);
    const fx = rates.find((rate) => rate.day <= day)?.micros;
    // Studio voice has already been converted using its stored quote.
    // Monetary text totals include any tools charged on the same generation.
    const micros =
      item.gateway === "reserved"
        ? null
        : item.gateway === "cancelled"
          ? 0
          : item.gateway && item.provider !== "voice"
            ? fx && nativeUsd.safeParse(item.native).success
              ? euroMicros(item.native!, (fx / 1_000_000).toFixed(6))
              : null
            : convert(
                item.micros === null ? null : BigInt(item.micros),
                day,
                item.provider !== "voice",
              );
    result.push({
      id: "studio/" + item.id,
      at,
      source: "Studio Paco · " + item.provider,
      category: "studio",
      micros,
      covered,
      state:
        micros === null ||
        item.gateway === "byok" ||
        (!item.gateway && !item.rated)
          ? "incomplete"
          : item.gateway === "confirmed" || item.gateway === "cancelled"
            ? "actual"
            : "estimated",
    });
  }
  return result;
}
