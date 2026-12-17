import { createHash } from "node:crypto";
import { parisDay, periods, type LearnerQuery } from "./calendar";
import type { Expense, Facts, Period } from "./contracts";
import type {
  Feature,
  LearnerAttempt,
  LearnerDetail,
  LearnerReport,
  LearnerRow,
  LearnerSummary,
  Tier,
} from "./learners";
import { Fraction, sum } from "./math";
import { periodFacts, report } from "./report";
import { consumed, costTotals, sessionDuration } from "./retained";

type Mode = LearnerReport["mode"];
type Selection = ReturnType<typeof periodFacts>;
type Attempt = Selection["costs"][number];
type Account = {
  services: Selection["services"];
  costs: Attempt[];
  direct: Expense[];
};
const features: Feature[] = ["chat", "analysis", "oral", "transcribe", "voice"];
const pageSize = 25;
const unassigned = "SANS-COMPTE";

// Input is already a private high-entropy financial digest. A separate
// domain per mode prevents cross-environment joins with any public digest.
function reference(account: string, mode: Mode) {
  return account
    ? "MM-" +
        createHash("sha256")
          .update("monmono:profit:learner:v1:" + mode + ":" + account)
          .digest("hex")
          .slice(0, 16)
          .toUpperCase()
    : unassigned;
}

function complete(values: (number | null)[]) {
  return values.some((v) => v === null)
    ? null
    : sum(values as number[]).round();
}
function expenseTotal(costs: Expense[]) {
  return complete(
    costs.map((e) => (e.state === "incomplete" ? null : e.micros)),
  );
}
function selected(a: Attempt, query: LearnerQuery) {
  return (
    (!query.tier || a.tier === query.tier) &&
    (!query.feature || a.feature === query.feature) &&
    (!query.model ||
      a.model === query.model ||
      a.servedModel === query.model) &&
    (!query.state ||
      (query.state === "pending"
        ? (a.pending ?? 0) > 0
        : a.state === query.state))
  );
}

function accounts(s: Selection, mode: Mode) {
  const groups = new Map<string, Account>();
  const references = new Map<string, string>();
  function group(key = "") {
    if (!groups.has(key)) {
      const ref = reference(key, mode);
      if (references.has(ref)) throw Error("Référence ambiguë");
      references.set(ref, key);
      groups.set(key, { services: [], costs: [], direct: [] });
    }
    return groups.get(key)!;
  }
  for (const service of s.services)
    group(service.v.account).services.push(service);
  for (const row of s.costs) group(row.account).costs.push(row);
  for (const e of s.expenses)
    if (e.category === "variable") group(e.account).direct.push(e);
  return [...references].map(([ref, key]) => ({ ref, data: groups.get(key)! }));
}

function rowFor(
  ref: string,
  data: Account,
  selection: Attempt[],
  covered: boolean,
  paymentsKnown: boolean,
): LearnerRow {
  const { services, direct, costs } = data;
  const amount = costTotals(costs, covered);
  const visible =
    selection.length === costs.length ? amount : costTotals(selection, covered);
  const income = complete(services.map((s) => s.revenue));
  const fees = complete(services.flatMap((s) => [s.fee, s.billing]));
  const other = expenseTotal(direct);
  const orphan = ref === unassigned;
  const margin =
    orphan ||
    !paymentsKnown ||
    income === null ||
    fees === null ||
    other === null ||
    amount.cost === null ||
    amount.state === "incomplete"
      ? null
      : sum([income, -fees, -other, -amount.cost]).round();
  return {
    ...visible,
    reference: ref,
    tiers: [
      ...new Set<Tier>([
        ...costs.map((c) => c.tier),
        ...(services.length ? ["premium" as const] : []),
      ]),
    ],
    offers: [
      ...new Set([
        ...services.map((s) => s.v.offer),
        ...costs.flatMap((c) => (c.offer ? [c.offer] : [])),
      ]),
    ],
    amountForMargin: amount.cost,
    revenue: orphan || (!paymentsKnown && !services.length) ? null : income,
    fees: orphan || (!paymentsKnown && !services.length) ? null : fees,
    direct: other,
    margin,
    rate:
      margin !== null && income !== null && income > 0
        ? new Fraction(margin, income).mul(10000).round() / 100
        : null,
    state:
      (!orphan && margin === null) || other === null
        ? "incomplete"
        : direct.some((e) => e.state === "estimated") &&
            amount.state === "actual"
          ? "estimated"
          : amount.state,
  };
}

function operations(rows: Attempt[]) {
  return new Set(rows.filter(consumed).map((a) => a.operation ?? a.id)).size;
}

function billedFailure(a: Attempt) {
  return (
    (a.actual ?? 0) > 0 &&
    (a.outcome === "rejected" ||
      a.outcome === "aborted" ||
      a.technical === "failed" ||
      a.technical === "aborted")
  );
}

function csvVolumes(all: Attempt[], rows: Attempt[]) {
  const count = (feature: Feature) =>
    operations(rows.filter((a) => a.feature === feature));
  return {
    chat: count("chat"),
    analysis: count("analysis"),
    transcribe: count("transcribe"),
    voice: count("voice"),
    oral: count("oral"),
    seconds: sessionDuration(
      all,
      rows.filter((a) => a.feature === "voice"),
    ),
    billedFailures: rows.filter(billedFailure).length,
    byok: rows.filter((a) => a.byok === true).length,
  };
}

function segment(
  facts: Facts,
  period: Period,
  query: LearnerQuery,
  mode: Mode,
) {
  const s = periodFacts(facts, period);
  const global = report(facts, period, s);
  const paymentsKnown =
    !!facts.coverageStart && Date.parse(facts.coverageStart) <= s.start;
  const rows: LearnerRow[] = [];
  const excluded: (number | null)[] = [];
  const visible: Attempt[] = [];
  const sample: number[] = [];
  let users = 0;
  let orphan: LearnerRow | null = null;
  let orphanAI: number | null = 0,
    orphanDirect: number | null = 0;
  let detail: LearnerDetail | null = null;
  const focus =
    !!query.feature || !!query.model || !!query.state || !!query.tier;
  for (const { ref, data } of accounts(s, mode)) {
    const attempts = data.costs.filter((a) => selected(a, query));
    // AI filters select spend without ever inflating margin by deducting
    // only one model's charges from a full subscription.
    const row = rowFor(ref, data, attempts, s.costsCovered, paymentsKnown);
    const isOrphan = ref === unassigned;
    if (isOrphan) {
      orphanAI = row.amountForMargin;
      orphanDirect = row.direct;
    }
    const includeServices =
      query.tier === "premium" &&
      data.services.length &&
      !query.model &&
      !query.feature &&
      !query.state;
    if (
      (query.search &&
        (isOrphan ? query.search !== ref : !ref.includes(query.search))) ||
      (focus && !attempts.length && !includeServices)
    ) {
      if (!isOrphan) excluded.push(row.margin);
      continue;
    }
    if (query.format === "csv") row.volumes = csvVolumes(data.costs, attempts);
    if (query.detail === ref)
      detail = detailFor(
        row,
        data.costs,
        attempts,
        query.detailPage ?? 1,
        s.costsCovered,
      );
    for (const a of attempts) visible.push(a);
    if (isOrphan) {
      orphan = row;
      continue;
    }
    rows.push(row);
    if (attempts.some(consumed)) {
      users++;
      if (s.costsCovered && row.cost !== null && !row.missing)
        sample.push(row.cost);
    }
  }
  sample.sort((a, b) => a - b);
  const n = sample.length;
  const tierTotal = (tier: Tier) =>
    costTotals(
      visible.filter((a) => a.tier === tier),
      s.costsCovered,
    );
  const summary: LearnerSummary = {
    ...costTotals(visible, s.costsCovered),
    active: global.acquisition.learners,
    users,
    sample: n,
    mean: n ? sum(sample).div(n).round() : null,
    median: n
      ? sum([sample[Math.floor((n - 1) / 2)], sample[Math.floor(n / 2)]])
          .div(2)
          .round()
      : null,
    p95: n ? sample[Math.ceil((n * 95) / 100) - 1] : null,
    byTier: {
      free: tierTotal("free"),
      trial: tierTotal("trial"),
      pilot: tierTotal("pilot"),
      premium: tierTotal("premium"),
    },
  };
  const bridge: LearnerReport["bridge"] = {
    learners: complete(rows.map((r) => r.margin)),
    excluded: complete(excluded),
    unassignedAI: orphanAI,
    unassignedDirect: orphanDirect,
    margin: global.margin,
    common:
      s.filtered || !s.expenses.length
        ? null
        : expenseTotal(s.expenses.filter((e) => e.category !== "variable")),
    result: global.result,
  };
  return { rows, summary, orphan, bridge, detail, warnings: global.incomplete };
}

function pageOf<T>(all: T[], requested: number) {
  const page = Math.max(
    1,
    Math.min(requested, Math.ceil(all.length / pageSize)),
  );
  const start = (page - 1) * pageSize;
  return {
    page,
    pageSize,
    total: all.length,
    items: all.slice(start, start + pageSize),
  };
}

export function learnerReport(
  facts: Facts,
  query: LearnerQuery,
  mode: Mode,
  now: Date,
): LearnerReport {
  const { current, previous } = periods(query, now);
  const { rows, summary, orphan, bridge, warnings } = segment(
    facts,
    current,
    query,
    mode,
  );
  function sortValue(row: LearnerRow) {
    if (query.sort !== "fees") return row[query.sort];
    return row.fees === null || row.direct === null
      ? null
      : row.fees + row.direct;
  }
  rows.sort((a, b) => {
    const x = sortValue(a),
      y = sortValue(b);
    if (x === null && y !== null) return 1;
    if (y === null && x !== null) return -1;
    if (x !== null && y !== null && x !== y)
      return (x < y ? -1 : 1) * (query.order === "asc" ? 1 : -1);
    return a.reference.localeCompare(b.reference);
  });
  const { page, total, items } = pageOf(rows, query.page);
  const models = new Set<string>();
  for (const row of facts.ai) {
    for (const name of [row.model, row.servedModel]) {
      const allowed = safeLabel(name);
      if (allowed) models.add(allowed);
    }
  }
  return {
    mode,
    updatedAt: now.toISOString(),
    costCoverageStart: facts.costCoverageStart ?? null,
    lastReconciliation: facts.lastReconciliation ?? null,
    warnings,
    models: [...models].sort(),
    features,
    current: summary,
    previous: segment(facts, previous, query, mode).summary,
    rows: query.format === "csv" ? rows : items,
    unassigned: orphan,
    page,
    total,
    pageSize,
    bridge,
  };
}

export function learnerDetail(
  facts: Facts,
  query: LearnerQuery,
  mode: Mode,
  now: Date,
) {
  return segment(facts, periods(query, now).current, query, mode).detail;
}

// Only enumerated metrics and safe, public labels cross the server boundary.
// Raw row, rate, scope credentials and provider payloads are never forwarded.
function safeLabel(value?: string | null) {
  if (
    !value ||
    !/^[a-zA-Z0-9][a-zA-Z0-9_.:/-]{0,99}$/.test(value) ||
    /(?:[a-f0-9]{32}|[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-|(?:acct|cus|ch|pi|sub|in|sk|pk|price|prod|whsec|rk|team|prj)_|vck_|sk-)/i.test(
      value,
    )
  )
    return null;
  return value;
}
function decimal(value?: string | null) {
  return value && /^\d{1,15}(?:\.\d{1,30})?$/.test(value) ? value : null;
}
function publicAttempt(r: Attempt): LearnerAttempt {
  const rate = r.rate;
  const feature = features.find((f) => f === r.feature);
  if (!feature) throw Error("Parcours IA inconnu");
  return {
    at: new Date(r.at).toISOString(),
    feature,
    tier: r.tier,
    offer: r.offer,
    subscriptionStatus: safeLabel(r.subscriptionStatus),
    transport: r.transport ?? "direct",
    scope: safeLabel(r.scope),
    provider: safeLabel(r.provider),
    model: safeLabel(r.model),
    servedModel: safeLabel(r.servedModel),
    serviceTier: safeLabel(r.serviceTier),
    step: r.step ?? null,
    attempt: r.attempt ?? null,
    technical: r.technical ?? null,
    outcome: r.outcome ?? null,
    actual: r.actual ?? null,
    estimated: r.estimated ?? null,
    pending: r.pending ?? 0,
    delta:
      r.actual != null && r.estimated != null ? r.actual - r.estimated : null,
    cost: r.micros,
    state: r.state,
    usd: decimal(r.usd),
    byok: r.byok ?? null,
    upstreamUsd: decimal(r.upstreamUsd),
    input: r.input ?? null,
    cached: r.cached ?? null,
    output: r.output ?? null,
    reasoning: r.reasoning ?? null,
    durationMs: r.durationMs ?? null,
    billedMs: r.billedMs ?? null,
    characters: r.characters ?? null,
    credits: r.credits ?? null,
    tools: r.tools ?? null,
    rate: rate
      ? {
          source: safeLabel(rate.source),
          effective: rate.effective
            ? new Date(rate.effective).toISOString()
            : null,
          fx: decimal(rate.fx),
          fxSource: safeLabel(rate.fxSource),
          input: decimal(rate.input),
          cached: decimal(rate.cached),
          output: decimal(rate.output),
          second: decimal(rate.second),
          character: decimal(rate.character),
          audio: decimal(rate.audio),
          transcript: decimal(rate.transcript),
          creditEur: decimal(rate.creditEur),
          minimumMs: rate.minimumMs ?? null,
          incrementMs: rate.incrementMs ?? null,
        }
      : null,
  };
}

function detailFor(
  row: LearnerRow,
  all: Attempt[],
  selectedRows: Attempt[],
  requested: number,
  covered: boolean,
): LearnerDetail {
  const dates = new Map<string, Attempt[]>();
  for (const a of selectedRows) {
    const day = parisDay(Date.parse(a.at));
    if (!dates.has(day)) dates.set(day, []);
    dates.get(day)!.push(a);
  }
  const daily = [...dates.keys()].sort().map((day) => {
    const { cost, state } = costTotals(dates.get(day)!, covered);
    return { day, cost, state };
  });
  const functions = features.flatMap((feature) => {
    const rows = selectedRows.filter((a) => a.feature === feature);
    if (!rows.length) return [];
    return [
      {
        ...costTotals(rows, covered),
        feature,
        operations: operations(rows),
        seconds: feature === "voice" ? sessionDuration(all, rows) : null,
        billedFailures: rows.filter(billedFailure).length,
        capped: rows.some((a) => a.capped)
          ? true
          : rows.every((a) => a.capped === false)
            ? false
            : null,
      },
    ];
  });
  const sorted = [...selectedRows].sort(
    (a, b) => Date.parse(b.at) - Date.parse(a.at) || a.id.localeCompare(b.id),
  );
  const { page, items, total } = pageOf(sorted, requested);
  return {
    row,
    daily,
    functions,
    attempts: items.map(publicAttempt),
    page,
    pageSize,
    total,
  };
}
