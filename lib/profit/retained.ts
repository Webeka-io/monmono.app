import type { AICost } from "./contracts";
import type { CostTotals } from "./learners";
import { sum } from "./math";

// Old report rows included the hold in micros when the price was unknown.
// Never interpret it as evidence, including after a mixed-version upgrade.
export function retained(row: AICost): AICost {
  const legacy = row.actual === undefined && row.estimated === undefined;
  const actual =
    legacy && row.state === "actual" ? row.micros : (row.actual ?? null);
  const estimated =
    legacy && row.state === "estimated" ? row.micros : (row.estimated ?? null);
  const micros = actual ?? estimated;
  const held =
    row.provision ??
    (legacy && row.state === "incomplete" ? row.micros : null) ??
    0;
  const pending =
    row.pending ??
    (actual !== null && !row.byok ? 0 : Math.max(0, held - (micros ?? 0)));
  for (const amount of [actual, estimated, pending])
    if (amount !== null && (!Number.isSafeInteger(amount) || amount < 0))
      throw new RangeError("Montant IA invalide");
  const state =
    micros === null || row.byok === true || row.state === "incomplete"
      ? "incomplete"
      : actual === null
        ? "estimated"
        : "actual";
  return { ...row, micros, state, pending, actual, estimated };
}

export function costTotals(rows: AICost[], covered: boolean): CostTotals {
  const known = rows.filter((r) => r.micros !== null);
  const missing = rows.filter((r) => r.state === "incomplete").length;
  const confirmed = sum(known.map((r) => r.actual ?? 0)).round();
  const estimates = known.filter((r) => r.actual == null);
  const estimated = sum(estimates.map((r) => r.micros!)).round();
  return {
    cost:
      !known.length && (missing || !covered)
        ? null
        : sum([confirmed, estimated]).round(),
    confirmed,
    estimated,
    missing,
    pending: sum(rows.map((r) => r.pending ?? 0)).round(),
    attempts: rows.length,
    state:
      missing || !covered
        ? "incomplete"
        : estimates.length
          ? "estimated"
          : "actual",
  };
}

export function consumed(a: AICost) {
  return a.technical !== "reserved" && a.technical !== "unsent";
}

// SQL attaches the charged duration to the first attempt of the session.
// A model filter can select another step, so look up the whole session.
// A session that has not settled has no duration available yet.
export function sessionDuration(all: AICost[], rows: AICost[]) {
  const wanted = new Set(rows.map((a) => a.session ?? a.operation ?? a.id));
  const seconds = new Map<string, number>();
  for (const row of all) {
    const key = row.session ?? row.operation ?? row.id;
    if (
      row.feature === "voice" &&
      wanted.has(key) &&
      row.sessionSeconds != null
    )
      seconds.set(key, row.sessionSeconds);
  }
  return seconds.size === wanted.size
    ? sum([...seconds.values()]).round()
    : null;
}
