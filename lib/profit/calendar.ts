import { z } from "zod";
import { codes } from "@/lib/billing/catalogue";
import type { Period } from "./contracts";

export const paris = "Europe/Paris";
const day = 86_400_000;
const dateFormat = new Intl.DateTimeFormat("sv-SE", {
  timeZone: paris,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});
export const parisDay = (instant: number | Date) => dateFormat.format(instant);
const midnightFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: paris,
  hour: "2-digit",
  hourCycle: "h23",
});
export function midnight(date: string) {
  const utc = Date.parse(date + "T00:00:00Z");
  // Paris is one or two hours ahead of UTC. At 00:00 UTC, the previous
  // Paris midnight still has the same offset, even on a clock-change Sunday.
  return new Date(
    utc - Number(midnightFormat.format(utc)) * 3600000,
  ).toISOString();
}
const calendar = (t: number) => new Date(t).toISOString().slice(0, 10);
export const shiftDays = (date: string, n: number) =>
  calendar(Date.parse(date) + n * day);
export function shiftMonths(date: string, n: number) {
  const [y, m, d] = date.split("-").map(Number);
  return calendar(
    Date.UTC(
      y,
      m - 1 + n,
      Math.min(d, new Date(Date.UTC(y, m + n, 0)).getUTCDate()),
    ),
  );
}

export const isoDay = z.iso
  .date()
  .refine((v) => v >= "2000-01-01" && v <= "2099-12-31");
export const filters = z.strictObject({
  span: z.enum(["month", "week", "30d", "previous", "custom"]).default("month"),
  from: isoDay.optional(),
  to: isoDay.optional(),
  offer: z.enum(codes).optional(),
  channel: z
    .string()
    .regex(/^[a-z0-9][a-z0-9_-]{0,40}$/)
    .optional(),
});
export type Filters = z.output<typeof filters>;
export function parseFilters(url: URL) {
  if (new Set(url.searchParams.keys()).size !== url.searchParams.size)
    throw new SyntaxError();
  return filters.parse(Object.fromEntries(url.searchParams));
}
export function periods(input: Filters, now = new Date()) {
  const today = parisDay(now);
  const first = today.slice(0, 8) + "01";
  let from = first,
    to = today;
  switch (input.span) {
    case "week":
      from = shiftDays(today, -6);
      break;
    case "30d":
      from = shiftDays(today, -29);
      break;
    case "previous":
      from = shiftMonths(first, -1);
      to = shiftDays(first, -1);
      break;
    case "custom":
      if (
        !input.from ||
        !input.to ||
        input.to > today ||
        input.from > input.to ||
        input.from < shiftMonths(input.to, -24)
      )
        throw new SyntaxError();
      from = input.from;
      to = input.to;
      break;
  }
  const days = (Date.parse(to) - Date.parse(from)) / day + 1;
  const period = (a: string, b: string): Period => ({
    start: midnight(a),
    end: b === today ? now.toISOString() : midnight(shiftDays(b, 1)),
    offer: input.offer,
    channel: input.channel,
  });
  const startOfLast = to.slice(0, 8) + "01";
  const months = Array.from({ length: 6 }, (_, i) => {
    const start = shiftMonths(startOfLast, i - 5);
    return period(start, i === 5 ? to : shiftDays(shiftMonths(start, 1), -1));
  });
  const current = period(from, to);
  const previous = period(shiftDays(from, -days), shiftDays(from, -1));
  return {
    current,
    previous,
    months,
    from,
    to,
    today,
    days,
    partial: to === today,
  };
}

const page = z
  .string()
  .regex(/^[1-9]\d{0,6}$/)
  .transform(Number);
const learnerFilters = filters.extend({
  tier: z.enum(["free", "trial", "pilot", "premium"]).optional(),
  feature: z
    .enum(["chat", "analysis", "transcribe", "oral", "voice"])
    .optional(),
  model: z
    .string()
    .regex(/^[a-zA-Z0-9][a-zA-Z0-9_./-]{0,99}$/)
    .optional(),
  state: z.enum(["actual", "estimated", "incomplete", "pending"]).optional(),
  search: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^(?:(?:MM-)?[0-9A-F]{1,16}|SANS-COMPTE)$/)
    .optional(),
  sort: z
    .enum(["cost", "reference", "revenue", "margin", "rate", "fees"])
    .default("cost"),
  order: z.enum(["asc", "desc"]).default("desc"),
  page: page.optional().default(1),
  detail: z
    .string()
    .regex(/^(?:MM-[0-9A-F]{16}|SANS-COMPTE)$/)
    .optional(),
  detailPage: page.optional(),
  format: z.literal("csv").optional(),
});
export type LearnerQuery = z.output<typeof learnerFilters>;
export function parseLearnerFilters(url: URL) {
  if (new Set(url.searchParams.keys()).size !== url.searchParams.size)
    throw new SyntaxError();
  const query = learnerFilters.parse(Object.fromEntries(url.searchParams));
  if ((query.detail && query.format) || (query.detailPage && !query.detail))
    throw new SyntaxError();
  return query;
}
