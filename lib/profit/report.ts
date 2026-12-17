import { catalogue, codes } from "@/lib/billing/catalogue";
import { midnight, parisDay, shiftMonths } from "./calendar";
import type {
  Invoice,
  Facts,
  Period,
  Report,
  Line,
  Evidence,
  AICost,
  Expense,
} from "./contracts";
import { Fraction, micros, prorate, sum } from "./math";
import { consumed, retained, costTotals, sessionDuration } from "./retained";
export type * from "./contracts";

const day = 86400000;
function instant(value: string) {
  const t = Date.parse(value);
  if (!Number.isFinite(t)) throw new RangeError("Horodatage invalide");
  return t;
}
function unique<T extends { id: string }>(values: T[]) {
  // For revisions (fee or provider estimate replaced by an actual figure),
  // the upstream reader supplies the latest revision last.
  return [...new Map(values.map((v) => [v.id, v])).values()];
}
const percent = (value: number, total: number) =>
  total > 0 ? new Fraction(value, total).mul(10000).round() / 100 : null;
const average = (value: number, count: number) =>
  count > 0 ? new Fraction(value, count).mul(100).round() / 100 : null;
const partial = (values: (number | null)[]) =>
  values.includes(null) ? null : sum(values as number[]).round();
const canPay = (v: Invoice) =>
  v.gross > 0 &&
  Number.isSafeInteger(v.gross) &&
  instant(v.start) < instant(v.end);
const schedule = (v: Invoice) =>
  unique(v.adjustments ?? []).sort((a, b) => instant(a.at) - instant(b.at));
const sign = (kind: string) =>
  kind === "reversal" ? -1 : kind === "dispute" ? 0 : 1;
function cancellation(v: Invoice) {
  let balance = v.gross;
  for (const a of schedule(v)) {
    balance -= sign(a.kind) * a.gross;
    if (balance <= 0) return instant(a.at);
  }
  return Infinity;
}
function effectiveEnd(v: Invoice) {
  return Math.min(
    instant(v.end),
    v.canceled ? instant(v.canceled) : Infinity,
    cancellation(v),
  );
}
function granted(v: Invoice, at: number) {
  return instant(v.at) <= at && instant(v.start) <= at && at < effectiveEnd(v);
}
function service(v: Invoice, start: number, end: number) {
  // Corrections amend the original service line, even when paid back later.
  // Cash movements are reported separately at their own dates.
  const net = v.tax === null ? null : v.gross - v.tax;
  const adjustments = schedule(v).filter((a) => a.kind !== "dispute");
  const unknown = adjustments.some((a) => a.tax === null);
  const adjusted =
    net === null || unknown
      ? null
      : net -
        sum(adjustments.map((a) => sign(a.kind) * (a.gross - a.tax!))).round();
  const spread = (cents: number | null) =>
    cents === null
      ? null
      : micros(prorate(cents, instant(v.start), instant(v.end), start, end));
  const revenue = spread(adjusted),
    fee = spread(v.fee),
    billing = spread(v.billing);
  return {
    revenue,
    fee,
    billing,
    margin:
      revenue === null || fee === null || billing === null
        ? null
        : revenue - fee - billing,
  };
}
function atRisk(v: Invoice, at: number) {
  return (
    !!v.failed && instant(v.failed) <= at && instant(v.failed) > instant(v.at)
  );
}
function scheduled(v: Invoice, at: number) {
  return !!v.cancelRequested && instant(v.cancelRequested) <= at;
}
function rateOf(v: Invoice) {
  const ht =
    v.recurringNet === undefined
      ? v.tax === null
        ? null
        : v.gross - v.tax
      : v.recurringNet;
  return ht === null
    ? null
    : new Fraction(micros(ht), catalogue[v.offer].months);
}
function totalMrr(values: Invoice[]) {
  const rates = values.map(rateOf);
  return rates.includes(null) ? null : sum(rates as Fraction[]).round();
}
function monthlyContribution(v: Invoice) {
  const rate = rateOf(v);
  if (!rate || v.fee === null || v.billing === null) return null;
  return rate.sub(
    new Fraction(micros(v.fee + v.billing), catalogue[v.offer].months),
  );
}
function spanMonths(start: number, end: number) {
  let first = parisDay(start).slice(0, 8) + "01",
    t = instant(midnight(first));
  let span = new Fraction(0);
  for (let i = 0; t < end && i < 27; i++) {
    first = shiftMonths(first, 1);
    const next = instant(midnight(first));
    span = span.add(
      new Fraction(Math.min(next, end) - Math.max(t, start), next - t),
    );
    t = next;
  }
  if (t < end || !span.positive) throw new RangeError("Période invalide");
  return span;
}

function usageByFeature(costs: AICost[]): Report["usage"] {
  return [...new Set(costs.map((v) => v.feature))].sort().map((feature) => {
    const rows = costs.filter((v) => v.feature === feature);
    const users = new Map<string, AICost[]>(),
      capped = new Set<string>();
    for (const item of rows) {
      if (!item.account || !consumed(item)) continue;
      if (!users.has(item.account)) users.set(item.account, []);
      users.get(item.account)!.push(item);
      if (item.capped) capped.add(item.account);
    }
    const volumes = [...users.values()].map((items) =>
      feature === "voice" && items.some((r) => r.transport !== undefined)
        ? sessionDuration(items, items)
        : sum(items.map((r) => r.units ?? 1)).round(),
    );
    const samples = volumes
      .filter((n): n is number => n !== null)
      .sort((a, b) => a - b);
    const allUsers =
      rows.every((v) => !!v.account) && samples.length === users.size;
    return {
      feature,
      micros: partial(rows.map((v) => v.micros)),
      users: users.size,
      mean: allUsers ? average(sum(samples).round(), samples.length) : null,
      p95: allUsers
        ? (samples[Math.ceil((samples.length * 95) / 100) - 1] ?? null)
        : null,
      cappedPct:
        allUsers && rows.every((v) => v.capped != null)
          ? percent(capped.size, users.size)
          : null,
    };
  });
}

function cohortRows(
  invoices: Invoice[],
  costs: AICost[],
  end: number,
  costCoverageStart?: string | null,
) {
  const beginning = new Map<string, number>();
  const groups = new Map<string, Set<string>>(),
    margin = new Map<string, number | null>();
  const retained = new Set<string>();
  function add(account: string, value: number | null) {
    const current = margin.get(account);
    margin.set(
      account,
      value === null || current === null ? null : (current ?? 0) + value,
    );
  }
  for (const v of invoices) {
    if (instant(v.at) >= end) continue;
    if (!margin.has(v.account)) {
      beginning.set(v.account, instant(v.at));
      const month = parisDay(instant(v.at)).slice(0, 7);
      if (!groups.has(month)) groups.set(month, new Set());
      groups.get(month)!.add(v.account);
    }
    if (granted(v, end - 1)) retained.add(v.account);
    add(
      v.account,
      instant(v.start) < end ? service(v, instant(v.start), end).margin : 0,
    );
  }
  for (const item of costs) {
    if (
      item.account &&
      instant(item.at) >= (beginning.get(item.account) ?? Infinity) &&
      instant(item.at) < end
    )
      add(
        item.account,
        item.state === "incomplete" || item.micros === null
          ? null
          : -item.micros,
      );
  }
  return [...groups].map(([month, accounts]) => {
    const n = [...accounts].filter((a) => retained.has(a)).length;
    return {
      month,
      size: accounts.size,
      retained: n,
      retentionPct: percent(n, accounts.size),
      observedMargin:
        costCoverageStart === null ||
        (costCoverageStart &&
          [...accounts].some(
            (a) => beginning.get(a)! < instant(costCoverageStart),
          ))
          ? null
          : partial([...accounts].map((a) => margin.get(a) ?? null)),
    };
  });
}

function estimate(
  rows: { state: Evidence; micros: number | null }[],
): Evidence {
  if (rows.some((r) => r.state === "incomplete" || r.micros === null))
    return "incomplete";
  return rows.some((r) => r.state === "estimated") ? "estimated" : "actual";
}
const meta = (raw?: string | null) => raw?.toLowerCase() === "meta";

// The global and per-learner views must use the same service periods,
// refunds, first-payment channel, fee rounding and cost revisions.
// Contains PRIVATE join keys. Never serialize this intermediate result.
export function periodFacts(facts: Facts, period: Period) {
  const start = instant(period.start),
    end = instant(period.end);
  const window = (iso: string) => instant(iso) >= start && instant(iso) < end;
  const all = unique(facts.invoices)
    .filter(canPay)
    .sort((a, b) => instant(a.at) - instant(b.at) || a.id.localeCompare(b.id));
  const attributed = new Map<string, string | null>();
  for (const invoice of all)
    if (!attributed.has(invoice.account))
      attributed.set(invoice.account, invoice.channel ?? null);
  const matches = (v: Invoice) =>
    (!period.offer || period.offer === v.offer) &&
    (!period.channel || period.channel === attributed.get(v.account));
  const buckets = new Map<string, Invoice[]>();
  for (const v of all) {
    if (!buckets.has(v.account)) buckets.set(v.account, []);
    buckets.get(v.account)!.push(v);
  }
  const first = (v: Invoice) => buckets.get(v.account)![0] === v;
  const paidAt = (account: string, at: number) =>
    buckets.get(account)?.findLast((v) => granted(v, at));
  const selected = all.filter(matches);
  const filtered = !!period.offer || !!period.channel;
  const services = selected
    .filter((v) => instant(v.start) < end && instant(v.end) > start)
    .map((v) => ({ v, ...service(v, start, end) }));
  const allCosts = unique(facts.ai)
    .filter((item) => instant(item.at) < end)
    .flatMap((raw) => {
      const item = retained(raw);
      // The ledger captures the tier at dispatch. A later purchase must
      // never turn a free or trial operation into a subscription expense.
      const paid =
        item.account &&
        (item.tier === "premium" || (!item.tier && item.plan !== "free"))
          ? paidAt(item.account, instant(item.at))
          : undefined;
      const tier = item.tier ?? (paid ? "premium" : item.plan);
      // A late refund can remove the qualifying invoice from paidAt.
      // Keep the offer captured by the server before dispatch.
      const offer =
        tier === "premium" ? (item.offer ?? paid?.offer ?? null) : null;
      if (period.offer && offer !== period.offer) return [];
      if (
        period.channel &&
        (tier !== "premium" ||
          !item.account ||
          attributed.get(item.account) !== period.channel)
      )
        return [];
      const plan: AICost["plan"] = tier === "trial" ? "free" : tier;
      return [{ ...item, plan, tier, offer }];
    });
  const costs = allCosts.filter((v) => window(v.at));
  const expenses = unique(facts.expenses)
    .filter((row) => {
      if (row.covered) return false;
      if (row.category === "variable" && row.account && filtered) {
        const paid = paidAt(row.account, instant(row.at));
        return !!paid && matches(paid);
      }
      return (
        !period.offer && (!period.channel || row.channel === period.channel)
      );
    })
    .filter((row) =>
      row.until
        ? instant(row.at) < end && instant(row.until) > start
        : window(row.at),
    )
    .map((row) => ({
      ...row,
      micros:
        row.until && row.micros !== null
          ? prorate(row.micros, instant(row.at), instant(row.until), start, end)
          : row.micros,
    }));
  const costsCovered =
    facts.costCoverageStart !== null &&
    (!facts.costCoverageStart || instant(facts.costCoverageStart) <= start) &&
    (!facts.costLoadedFrom || instant(facts.costLoadedFrom) <= start);
  return {
    start,
    end,
    window,
    matches,
    buckets,
    first,
    paidAt,
    selected,
    filtered,
    services,
    allCosts,
    costs,
    expenses,
    costsCovered,
  };
}

/** Server-side aggregate. The caller has already enforced the account,
 * environment and admin scope. Neither IDs nor customer references escape. */
export function report(
  facts: Facts,
  period: Period,
  selection = periodFacts(facts, period),
): Report {
  const {
    start,
    end,
    window,
    matches,
    buckets,
    first,
    paidAt,
    selected,
    filtered,
    services,
    allCosts,
    costs,
    expenses,
    costsCovered,
  } = selection;
  const close = end - 1;
  const optional = (iso?: string | null) => !!iso && window(iso);
  const reasons = new Set<string>();
  const coverage = facts.coverageStart && instant(facts.coverageStart) <= start;
  if (!coverage)
    reasons.add("Historique des paiements incomplet sur cette période.");
  if (!costsCovered)
    reasons.add("Historique des coûts IA incomplet sur cette période.");
  const activeAt = (at: number) =>
    [...buckets.keys()]
      .map((id) => paidAt(id, at))
      .filter((v): v is Invoice => !!v && matches(v));
  const active = activeAt(close),
    opening = activeAt(start - 1);
  const captured = selected.filter((v) => window(v.at));
  const purchases = captured.filter(first);
  const renewals = captured.filter(
    (v) =>
      !first(v) &&
      buckets
        .get(v.account)!
        .some(
          (prior) =>
            prior !== v &&
            prior.subscription === v.subscription &&
            instant(prior.at) < instant(v.at),
        ),
  );
  const events = selected
    .flatMap((v) => schedule(v))
    .filter((a) => window(a.at));
  const refund = micros(sum(events.map((v) => sign(v.kind) * v.gross)).round());
  const disputed = micros(
    sum(events.filter((v) => v.kind === "dispute").map((v) => v.gross)).round(),
  );
  const capturedTax = partial([
    ...captured.map((v) => v.tax),
    ...events
      .filter((v) => v.kind !== "dispute")
      .map((v) => (v.tax === null ? null : -sign(v.kind) * v.tax)),
  ]);
  const tax = capturedTax === null ? null : micros(capturedTax);
  const cash = micros(sum(captured.map((v) => v.gross)).round());
  const revenue = partial(services.map((v) => v.revenue)),
    fees = partial(services.map((v) => v.fee)),
    billing = partial(services.map((v) => v.billing));
  const paidFees = selected.filter((v) => window(v.feesAt ?? v.at));
  const feesCash = partial(
    paidFees.map((v) =>
      v.fee === null || v.billing === null ? null : micros(v.fee + v.billing),
    ),
  );
  if (active.some((v) => !rateOf(v)))
    reasons.add("Montant récurrent HT à confirmer.");
  if (revenue === null || tax === null)
    reasons.add("TVA ou avoir à rapprocher sur les factures.");
  if (fees === null || billing === null || feesCash === null)
    reasons.add("Frais de paiement ou Stripe Billing en attente.");
  if (disputed) reasons.add("Litige à rapprocher, sans double déduction.");
  if (!expenses.length) reasons.add("Charges de la période à renseigner.");
  if (estimate([...expenses, ...costs]) === "incomplete")
    reasons.add("Certains tarifs ou coûts restent à rapprocher.");
  if (filtered)
    reasons.add(
      "Segment filtré. Les charges communes ne sont pas réparties entre offres et canaux.",
    );
  const ai = (plan: AICost["plan"]) => costs.filter((v) => v.plan === plan);
  const charges = (category: Expense["category"]) =>
    expenses.filter((v) => v.category === category);
  const amount = (rows: { micros: number | null }[]) =>
    partial(rows.map((v) => v.micros));
  const directRows = [...costs, ...charges("variable")];
  const direct =
    !costsCovered || estimate(directRows) === "incomplete"
      ? null
      : amount(directRows);
  const overhead = amount(expenses.filter((v) => v.category !== "variable"));
  const margin =
    !coverage ||
    revenue === null ||
    fees === null ||
    billing === null ||
    direct === null
      ? null
      : revenue - fees - billing - direct;
  const result =
    margin === null ||
    overhead === null ||
    estimate(expenses) === "incomplete" ||
    !expenses.length ||
    !coverage ||
    filtered
      ? null
      : margin - overhead;
  const lines: Line[] = [];
  function line(
    key: string,
    label: string,
    value: number | null,
    source: string,
    info: boolean,
    state: Evidence = "actual",
    details: string[] = [],
  ) {
    lines.push({
      key,
      label,
      amount: value,
      source,
      info,
      state: value === null ? "incomplete" : state,
      details,
    });
  }
  const stripe: Evidence = coverage ? "actual" : "incomplete";
  line("cash", "Encaissements TTC", cash, "Stripe", true, stripe, [
    captured.length + " paiements capturés",
  ]);
  line("refunds", "Remboursements et avoirs", refund, "Stripe", true, stripe, [
    events.filter((v) => v.kind !== "dispute").length + " ajustements",
  ]);
  line(
    "netCash",
    "Trésorerie TTC hors frais",
    cash - refund,
    "Stripe",
    true,
    stripe,
  );
  line(
    "disputes",
    "Litiges à rapprocher",
    disputed,
    "Stripe",
    true,
    disputed ? "incomplete" : stripe,
  );
  line(
    "tax",
    "Taxes nettes en trésorerie",
    tax,
    "Factures et avoirs",
    true,
    stripe,
  );
  line(
    "feesCash",
    "Frais en trésorerie",
    feesCash,
    "Transactions Stripe",
    true,
    stripe,
    [paidFees.length + " paiements et frais associés"],
  );
  line(
    "revenue",
    "Revenu HT rattaché",
    revenue,
    "Factures payées",
    false,
    stripe,
    [services.length + " périodes de service au prorata du temps couvert"],
  );
  line("fees", "Frais de paiement", fees, "Transactions Stripe", false, stripe);
  line(
    "billing",
    "Stripe Billing",
    billing,
    "Transactions Stripe",
    false,
    stripe,
  );
  for (const [key, label] of [
    [
      "free",
      costs.some((row) => row.tier === "trial")
        ? "IA Freemium et anciens essais Premium"
        : "IA Freemium",
    ],
    ["premium", "IA Premium"],
    ["pilot", "IA pilote"],
  ] as const) {
    const entries = ai(key);
    const totals = costTotals(entries, costsCovered);
    line(key, label, totals.cost, "Journal IA", false, totals.state, [
      entries.length + " tentatives fournisseur",
      ...(totals.state === "incomplete"
        ? ["Sous-total connu uniquement. Couverture ou prix à vérifier."]
        : []),
    ]);
  }
  for (const [key, label] of [
    ["variable", "Autres coûts variables"],
    ["studio", "Studio Paco"],
    ["hosting", "Hébergement"],
    ["fixed", "Autres charges fixes"],
    ["advertising", "Acquisition"],
  ] as const) {
    const entries = charges(key);
    line(
      key,
      label,
      amount(entries),
      "Registre des charges",
      false,
      !expenses.length ? "incomplete" : estimate(entries),
      [...new Set(entries.map((v) => v.source))].slice(0, 8),
    );
  }
  line(
    "margin",
    "Marge contributive",
    margin,
    "Calcul de gestion",
    true,
    margin === null || reasons.size ? "incomplete" : "estimated",
  );
  line(
    "result",
    "Résultat de gestion",
    result,
    "Calcul de gestion",
    true,
    reasons.size ? "incomplete" : "estimated",
    [...reasons],
  );
  const monthSpan = spanMonths(start, end);
  // Fixed commitments are accounted in full when entered during the
  // current partial month. Only recurring usage scales with elapsed time.
  const currentMonth =
    period.start === midnight(parisDay(start).slice(0, 8) + "01") &&
    parisDay(start).slice(0, 7) === parisDay(close).slice(0, 7);
  const monthly = (n: number) => new Fraction(n).div(monthSpan);
  const stock = active.map(monthlyContribution);
  const variable = amount([...ai("premium"), ...charges("variable")]);
  const freeAndPilot = amount([...ai("free"), ...ai("pilot")]);
  const fixed =
    overhead === null || freeAndPilot === null
      ? null
      : monthly(freeAndPilot).add(currentMonth ? overhead : monthly(overhead));
  const unit =
    !costsCovered ||
    direct === null ||
    !stock.length ||
    stock.includes(null) ||
    variable === null
      ? null
      : sum(stock as Fraction[])
          .sub(monthly(variable))
          .div(stock.length);
  const threshold =
    !unit?.positive || fixed === null || reasons.size
      ? null
      : fixed.div(unit).ceil();
  const gap =
    threshold === null ? null : Math.max(0, threshold - active.length);
  const decision =
    reasons.size || !unit
      ? "À compléter"
      : !unit.positive
        ? "Aucun seuil atteignable à ces conditions"
        : gap
          ? "Encore " +
            gap +
            " abonné" +
            (gap === 1 ? "" : "s") +
            " au mix actuel pour couvrir les dépenses mensuelles."
          : "Le stock actuel couvre les dépenses mensuelles estimées.";
  const offers = codes.map((code) => {
    const members = active.filter((v) => v.offer === code);
    const rows = services.filter((item) => item.v.offer === code);
    const earnings = partial(rows.map((v) => v.revenue));
    const offerCosts = costs.filter((v) => v.offer === code);
    const cost =
      !costsCovered || estimate(offerCosts) === "incomplete"
        ? null
        : partial([
            ...rows.flatMap((row) => [row.fee, row.billing]),
            ...offerCosts.map((v) => v.micros),
          ]);
    const of = (invoices: Invoice[]) =>
      invoices.filter((v) => v.offer === code);
    const count = (f: (v: Invoice) => boolean) =>
      new Set(
        of(selected)
          .filter(f)
          .map((v) => v.subscription),
      ).size;
    return {
      code,
      active: members.length,
      first: of(purchases).length,
      renewals: of(renewals).length,
      scheduled: count((v) => optional(v.cancelRequested)),
      canceled: count((v) => optional(v.canceled)),
      failed: count((v) => optional(v.failed)),
      cash: micros(sum(of(captured).map((v) => v.gross)).round()),
      mrr: totalMrr(members),
      costs: cost,
      margin: earnings === null || cost === null ? null : earnings - cost,
    };
  });
  const ads = charges("advertising");
  const cacFor = (rows: Expense[], n: number) => {
    const spend = amount(rows);
    return !n || !rows.length || spend === null
      ? null
      : new Fraction(spend, n).round();
  };
  const metaPaid = purchases.filter((v) => meta(v.channel)).length;
  const cac = cacFor(ads, purchases.length);
  const activeLearners = facts.activity
    ? new Set(
        facts.activity
          .filter(
            (v) =>
              window(v.at) &&
              (!filtered || matchesAccount(v.account, instant(v.at))),
          )
          .map((v) => v.account),
      )
    : null;
  function matchesAccount(account: string, t: number) {
    const v = paidAt(account, t);
    return !!v && matches(v);
  }
  const payingLearners = facts.activity
    ? new Set(
        facts.activity
          .filter(
            (v) => window(v.at) && matchesAccount(v.account, instant(v.at)),
          )
          .map((v) => v.account),
      ).size
    : null;
  const signed =
    facts.registrations && !filtered
      ? unique(
          facts.registrations.map((v) => ({ ...v, id: v.account })),
        ).filter((v) => window(v.at))
      : null;
  const mature = signed?.filter((v) => instant(v.at) + 30 * day <= end) ?? null;
  const converted =
    mature?.filter((v) => {
      const initial = buckets.get(v.account)?.[0];
      return (
        initial &&
        instant(initial.at) >= instant(v.at) &&
        instant(initial.at) < instant(v.at) + 30 * day
      );
    }).length ?? null;
  const latestBySubscription = new Map<string, Invoice>();
  for (const v of selected)
    if (instant(v.at) < end) latestBySubscription.set(v.subscription, v);
  const terminated = [...latestBySubscription.values()].filter((v) =>
    optional(v.canceled),
  );
  const expired = [...latestBySubscription.values()].filter(
    (v) =>
      !optional(v.canceled) &&
      effectiveEnd(v) >= start &&
      effectiveEnd(v) < end,
  );
  const lost = opening.filter((v) =>
    terminated.some((x) => x.subscription === v.subscription),
  ).length;
  const age = (v: Invoice, at: number) => {
    const began = buckets
      .get(v.account)!
      .find((x) => x.subscription === v.subscription)!;
    return Math.max(0, at - instant(began.start));
  };
  const ageDays = (values: number[]) =>
    values.length
      ? sum(values).div(day).div(values.length).mul(10).round() / 10
      : null;
  return {
    result,
    active: active.length,
    mrr: totalMrr(active),
    threshold,
    gap,
    decision,
    contribution: unit?.round() ?? null,
    margin,
    marginRate:
      margin === null || revenue === null ? null : percent(margin, revenue),
    incomplete: [...reasons],
    cash,
    netCash: cash - refund,
    scheduledMrr: totalMrr(active.filter((v) => scheduled(v, close))),
    atRiskMrr: totalMrr(
      [...latestBySubscription.values()].filter(
        (v) => atRisk(v, close) && (!v.canceled || instant(v.canceled) > close),
      ),
    ),
    lines,
    offers,
    usage: usageByFeature(costs),
    cohorts: cohortRows(
      selected,
      allCosts,
      end,
      facts.costCoverageStart === null
        ? null
        : [facts.costCoverageStart, facts.costLoadedFrom]
            .filter((x): x is string => !!x)
            .sort((a, b) => instant(b) - instant(a))[0],
    ),
    acquisition: {
      first: purchases.length,
      meta: metaPaid,
      unattributed: purchases.filter((v) => !v.channel).length,
      cac,
      metaCac: cacFor(
        ads.filter((v) => meta(v.channel)),
        metaPaid,
      ),
      paybackMonths:
        cac !== null && unit?.positive
          ? new Fraction(cac).div(unit).mul(100).round() / 100
          : null,
      learners: activeLearners?.size ?? null,
      payingLearners,
      paidPct:
        activeLearners && payingLearners !== null
          ? percent(payingLearners, activeLearners.size)
          : null,
      registrations: signed?.length ?? null,
      mature: mature?.length ?? null,
      converted,
      conversionPct:
        mature && converted !== null ? percent(converted, mature.length) : null,
      starting: opening.length,
      lost,
      churnPct: percent(lost, opening.length),
      reactivations: captured.length - renewals.length - purchases.length,
      expired: expired.length,
      ended: terminated.length,
      meanDays: ageDays(terminated.map((v) => age(v, instant(v.canceled!)))),
      activeDays: ageDays(active.map((v) => age(v, close))),
    },
  };
}
