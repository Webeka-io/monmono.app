import { report } from "./report";
import type { Filters } from "./calendar";
import { periods, shiftMonths, midnight } from "./calendar";
import type { Facts, Period, StressRates } from "./contracts";
import type { Scenario } from "./simulator";
import type { Entry } from "./journal";
import { Fraction } from "./math";

export type Health = {
  mode: "test" | "live";
  lastSync: string | null;
  pending: number | null;
  alerts: number | null;
  failures: string[];
  variants: { name: string; scenario: Scenario }[];
  journal: (Entry & { recorded: string })[];
  tariffs: StressRates;
};

export function summarize(
  facts: Facts,
  input: Filters,
  health: Health,
  now = new Date(),
) {
  const window = periods(input, now);
  const channels = [
    ...new Set(
      facts.invoices
        .map((row) => row.channel)
        .filter(
          (channel): channel is string =>
            !!channel && /^[a-z0-9][a-z0-9_-]{0,40}$/.test(channel),
        ),
    ),
  ].sort();
  if (input.channel && !channels.includes(input.channel))
    throw new SyntaxError();
  const slice = (p: Period) => report(facts, p);
  const current = slice(window.current);
  const previous = slice(window.previous);
  const months = window.months.map((p) => {
    const period = slice(p);
    return {
      start: p.start,
      end: p.end,
      result: period.result,
      cash: period.cash,
      netCash: period.netCash,
      lines: period.lines,
    };
  });
  let projection: number | null = null;
  if (
    input.span === "month" &&
    current.result !== null &&
    current.margin !== null &&
    !health.failures.length &&
    !current.incomplete.length
  ) {
    // Hold non-variable commitments constant. Extrapolate only the accrued
    // contribution; never post this forecast into a historical month.
    const begin = Date.parse(window.current.start);
    const elapsed = now.getTime() - begin;
    const duration = Date.parse(midnight(shiftMonths(window.from, 1))) - begin;
    if (elapsed >= 86400000)
      projection = new Fraction(current.margin)
        .mul(duration)
        .div(elapsed)
        .add(current.result - current.margin)
        .round();
  }
  return {
    ...health,
    updatedAt: now.toISOString(),
    coverageStart: facts.coverageStart ?? null,
    costCoverageStart: facts.costCoverageStart ?? null,
    lastReconciliation: facts.lastReconciliation ?? null,
    channels,
    current,
    previous,
    months,
    projection,
    window,
    input,
  };
}
export type Dashboard = ReturnType<typeof summarize>;
