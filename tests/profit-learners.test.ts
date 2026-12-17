import { test } from "node:test";
import assert from "node:assert/strict";
import { euroMicros } from "@/lib/ai/ledger-rates";
import { privateHeaders } from "@/app/auth/config";
import { midnight, parseLearnerFilters, periods } from "@/lib/profit/calendar";
import type { AICost, Expense, Facts, Invoice } from "@/lib/profit/contracts";
import { exportLearnerCSV } from "@/lib/profit/export";
import { expenses } from "@/lib/profit/journal";
import { learnerDetail, learnerReport } from "@/lib/profit/learner-report";
import { report } from "@/lib/profit/report";
import { summarize } from "@/lib/profit/dashboard";
import { checkProfitSession, requireProfitSources } from "@/lib/profit/session";

const anchor = new Date("2027-02-14T05:30:00Z");
const query = (extra = "") =>
  parseLearnerFilters(new URL("https://example.test/?span=previous&" + extra));
const period = periods(query(), anchor).current;
const since = midnight("2026-01-01");
const { start, end } = period;
const a = "a".repeat(64),
  b = "b".repeat(64);
const invoice: Invoice = {
  account: a,
  id: "in_private",
  subscription: "sub_private",
  offer: "premium_1m",
  start,
  end,
  at: start,
  gross: 1200,
  tax: 200,
  fee: 40,
  billing: 10,
  channel: "meta",
};
const direct: Expense = {
  id: "direct",
  at: start,
  account: a,
  category: "variable",
  micros: 300000,
  state: "actual",
  source: "Pièce",
};
const call: AICost = {
  account: a,
  id: "private-call",
  at: start,
  tier: "premium",
  plan: "premium",
  feature: "chat",
  state: "actual",
  micros: 2000000,
  actual: 2000000,
  transport: "gateway",
  model: "openai/gpt-4.1-mini",
  step: "text",
  operation: "private-operation",
  technical: "success",
  outcome: "accepted",
  attempt: 1,
};
const facts: Facts = {
  invoices: [invoice],
  expenses: [
    direct,
    {
      ...direct,
      account: undefined,
      id: "studio",
      category: "studio",
      micros: 1000000,
    },
  ],
  ai: [
    call,
    {
      ...call,
      id: "second",
      account: b,
      tier: "free",
      plan: "free",
      actual: 400000,
      micros: 400000,
    },
  ],
  coverageStart: since,
  costCoverageStart: since,
  activity: [
    { account: a, at: start },
    { account: "third", at: start },
  ],
};
const read = (f: Facts, extra = "") =>
  learnerReport(f, query(extra), "test", anchor);
const detail = (f: Facts, ref = read(f).rows[0].reference, extra = "") =>
  learnerDetail(f, query("detail=" + ref + "&" + extra), "test", anchor)!;

test("IA élèves · deux contributions, frais rattachés, production Studio déduite une seule fois", () => {
  const d = read(facts);
  assert.deepEqual(
    d.rows.map((r) => [r.revenue, r.fees, r.direct, r.cost, r.margin, r.rate]),
    [
      [10000000, 500000, 300000, 2000000, 7200000, 72],
      [0, 0, 0, 400000, -400000, null],
    ],
  );
  assert.equal(d.current.cost, 2400000);
  assert.equal(d.current.confirmed, 2400000);
  assert.equal(d.current.users, 2);
  assert.equal(d.current.sample, 2);
  assert.equal(d.current.mean, 1200000);
  assert.equal(d.current.median, 1200000);
  assert.equal(d.current.p95, 2000000);
  assert.equal(d.bridge.learners, 6800000);
  assert.equal(d.bridge.margin, 6800000);
  assert.equal(d.bridge.common, 1000000);
  assert.equal(d.bridge.result, 5800000);
  assert.equal(d.bridge.result, report(facts, period).result);
  const onlyA = read(facts, "tier=premium");
  assert.equal(onlyA.bridge.excluded, -400000);
  assert.equal(onlyA.bridge.margin, d.bridge.margin);
  assert.equal(onlyA.current.active, 2);
  assert.equal(onlyA.current.users, 1);
});

test("IA élèves · révisions idempotentes, échecs facturés, estimation et provision séparées", () => {
  const reserved = {
    ...call,
    actual: null,
    estimated: null,
    micros: null,
    provision: 100000,
    pending: 100000,
  };
  const estimate = { ...reserved, estimated: 60000, pending: 40000 };
  const settled = {
    ...estimate,
    actual: 40000,
    pending: 0,
    outcome: "rejected" as const,
  };
  const unknown = read({ ...facts, ai: [reserved] });
  assert.equal(unknown.current.pending, 100000);
  assert.equal(unknown.current.missing, 1);
  assert.equal(unknown.current.cost, null);
  assert.equal(unknown.rows[0].margin, null);
  assert.equal(unknown.rows[0].rate, null);
  assert.equal(unknown.bridge.result, null);
  const provisional = read({ ...facts, ai: [reserved, estimate] });
  assert.equal(provisional.current.cost, 60000);
  assert.equal(provisional.current.estimated, 60000);
  assert.equal(provisional.current.pending, 40000);
  const corrected = { ...facts, ai: [reserved, estimate, settled, settled] };
  const final = read(corrected);
  assert.equal(final.current.cost, 40000);
  assert.equal(final.current.confirmed, 40000);
  assert.equal(final.current.estimated, 0);
  assert.equal(final.current.pending, 0);
  assert.equal(final.current.attempts, 1);
  assert.equal(detail(corrected).attempts[0].delta, -20000);
  assert.equal(detail(corrected).functions[0].billedFailures, 1);
  assert.equal(read(corrected, "state=pending").total, 0);
  assert.equal(
    read({ ...facts, ai: [{ ...call, actual: 0, estimated: 60000 }] }).current
      .cost,
    0,
  );
});

test("IA élèves · change absent, BYOK, prix manquant et couverture antérieure sans reconstitution", () => {
  assert.equal(euroMicros("0.012500", "0.920000"), 11500);
  const missing = {
    ...call,
    actual: null,
    estimated: null,
    usd: "0.012500",
    provision: 12000,
  };
  const f = { ...facts, ai: [missing, facts.ai[1]] };
  const d = read(f);
  assert.equal(d.current.cost, 400000);
  assert.equal(d.current.missing, 1);
  assert.equal(d.current.pending, 12000);
  assert.equal(d.current.sample, 1);
  assert.equal(d.current.state, "incomplete");
  assert.equal(d.bridge.margin, null);
  assert.equal(detail(f, d.rows[1].reference).attempts[0].usd, "0.012500");
  const byok = read({
    ...facts,
    ai: [{ ...call, byok: true, upstreamUsd: "0.5", actual: 15000 }],
  });
  assert.equal(byok.current.confirmed, 15000);
  assert.equal(byok.current.missing, 1);
  assert.equal(byok.bridge.result, null);
  for (const costCoverageStart of [null, midnight("2027-01-15")]) {
    const historical = { ...facts, costCoverageStart, ai: [] };
    const totals = read(historical);
    assert.equal(totals.current.cost, null);
    assert.equal(totals.rows[0].margin, null);
    assert.equal(totals.bridge.result, null);
    const original = report(historical, period);
    assert.equal(original.margin, null);
    assert.equal(original.threshold, null);
    assert.equal(original.cohorts[0]?.observedMargin, null);
    assert.equal(original.lines.find((l) => l.key === "premium")?.amount, null);
  }
  const old = read({
    ...facts,
    ai: [{ ...call, actual: undefined, state: "incomplete", micros: 100000 }],
  });
  assert.equal(old.current.cost, null);
  assert.equal(old.current.pending, 100000);
});

test("IA élèves · un tour de huit secondes, trois étapes et aucune dictée", () => {
  const voice = {
    ...call,
    feature: "voice",
    session: "hidden-session",
    bucket: "voice" as const,
  };
  const ai: AICost[] = [
    {
      ...voice,
      step: "transcription",
      model: "openai/gpt-transcribe",
      actual: 1000,
      sessionSeconds: 8,
      durationMs: 3000,
      units: 8,
    },
    { ...voice, id: "answer", step: "text", actual: 2000, units: 0 },
    {
      ...voice,
      id: "say",
      step: "speech",
      model: "elevenlabs/eleven-flash-v2.5",
      actual: 3000,
      units: 0,
    },
  ];
  const f = { ...facts, ai };
  const d = detail(f);
  assert.equal(d.row.cost, 6000);
  assert.equal(d.functions.length, 1);
  assert.equal(d.functions[0].operations, 1);
  assert.equal(d.functions[0].attempts, 3);
  assert.equal(d.functions[0].seconds, 8);
  assert.equal(d.daily.length, 1);
  assert.equal(report(f, period).usage[0].mean, 8);
  const onlyText = detail(f, d.row.reference, "model=openai%2Fgpt-4.1-mini");
  assert.equal(onlyText.row.cost, 2000);
  assert.equal(onlyText.row.amountForMargin, 6000);
  assert.equal(onlyText.row.margin, d.row.margin);
  assert.equal(onlyText.functions[0].seconds, 8);
  const csv = exportLearnerCSV(read(f, "format=csv"), query("format=csv"));
  assert.match(csv, /;3;0;0;0;0;0;1;8;0;0;0,006000;/);
  const unsettled = {
    ...f,
    ai: ai.map((r) => ({ ...r, sessionSeconds: null })),
  };
  assert.equal(report(unsettled, period).usage[0].mean, null);
  assert.equal(detail(unsettled).functions[0].seconds, null);
});

test("IA élèves · évolution d’accès, canal, ancien compte, avoir et paiement sans usage", () => {
  const mid = midnight("2027-01-16");
  const paid = {
    ...invoice,
    at: mid,
    start: mid,
    offer: "premium_6m" as const,
    end: midnight("2027-07-16"),
    adjustments: [
      {
        at: midnight("2027-03-01"),
        id: "refund",
        gross: 300,
        tax: 50,
        kind: "refund" as const,
      },
    ],
  };
  const other = { ...invoice, id: "2", account: "deleted", channel: null };
  const f: Facts = {
    ...facts,
    invoices: [paid, other],
    expenses: [],
    ai: [
      { ...call, tier: "trial", plan: "free", actual: 20000 },
      { ...call, at: mid, id: "new", actual: 80000 },
      { ...call, at: mid, id: "older", account: undefined, actual: 30000 },
      { ...call, at: end, id: "later", actual: 1000 },
      {
        ...call,
        at: midnight("2026-12-20"),
        id: "prior",
        tier: "pilot",
        actual: 120000,
      },
    ],
  };
  const d = read(f);
  assert.equal(d.total, 2);
  assert.deepEqual(d.rows[0].tiers, ["trial", "premium"]);
  assert.equal(d.current.byTier.trial.cost, 20000);
  assert.equal(d.current.byTier.premium.cost, 110000);
  assert.equal(d.previous.byTier.pilot.cost, 120000);
  assert.equal(d.rows[1].cost, 0);
  assert.equal(d.rows[1].revenue, 10000000);
  assert.equal(d.unassigned?.cost, 30000);
  assert.equal(d.unassigned?.margin, null);
  assert.equal(d.bridge.learners! - d.bridge.unassignedAI!, d.bridge.margin);
  const segment = read(f, "channel=meta&offer=premium_6m");
  assert.equal(segment.current.cost, 80000);
  assert.equal(segment.rows[0].revenue, 660000); // 750 cents over 16 of 181 service days, DST included
  assert.equal(segment.rows[0].margin, segment.bridge.margin);
  assert.equal(segment.bridge.result, null);
  assert.equal(
    read({ ...f, invoices: [{ ...paid, billing: null }] }).rows[0].margin,
    null,
  );
  assert.equal(
    read({ ...f, invoices: [{ ...paid, tax: null }] }).rows[0].rate,
    null,
  );
});

test("IA élèves · références opaques, 1 101 tentatives, tri global, pagination, CSV protégé", () => {
  const ai = Array.from({ length: 1101 }, (_, i) => ({
    ...call,
    account: "private-" + (i % 31),
    id: "private-" + i,
    actual: i === 1100 ? 500 : 1,
    scope: "sk_forbidden",
    provider: "acct_forbidden",
    servedModel: "123e4567-e89b-12d3-a456-426614174000",
    rate: {
      id: "private-rate",
      source: "provider",
      effective: start,
      fxSource: "BCE",
      fx: "0.92",
      input: "0.000001",
      cached: null,
      output: null,
      second: null,
      character: null,
      minimumMs: null,
      incrementMs: null,
    },
  }));
  const f = { ...facts, invoices: [], expenses: [], ai };
  const first = read(f),
    next = read(f, "page=2");
  assert.equal(first.current.attempts, 1101);
  assert.equal(first.current.cost, 1600);
  assert.equal(first.total, 31);
  assert.equal(first.rows.length, 25);
  assert.equal(next.rows.length, 6);
  assert.equal(
    new Set([...first.rows, ...next.rows].map((r) => r.reference)).size,
    31,
  );
  assert.equal(first.rows[0].cost, 535);
  const ref = first.rows[0].reference;
  assert.match(ref, /^MM-[A-F0-9]{16}$/);
  assert.equal(read(f, "search=" + ref).total, 1);
  assert.equal(read(f, "order=asc&page=2").rows.at(-1)?.reference, ref);
  assert.equal(
    learnerReport(f, query("search=" + ref), "live", anchor).total,
    0,
  );
  assert.equal(
    learnerDetail(f, query("detail=" + ref + "&tier=trial"), "test", anchor),
    null,
  );
  const page = detail(f, ref);
  assert.equal(page.attempts.length, 25);
  assert.equal(detail(f, ref, "detailPage=2").attempts.length, 11);
  assert.equal(page.attempts[0].rate?.fxSource, "BCE");
  const csvData = read(f, "format=csv&page=2");
  const csv = exportLearnerCSV(csvData, query("format=csv"));
  assert.equal(csv.trim().split("\r\n").length, 32);
  assert.match(csv, /;0,000535;/);
  assert.doesNotMatch(
    JSON.stringify([first, page, csv]),
    /private-|forbidden|123e4567|sk_|acct_|in_private|sub_private|hidden-session/,
  );
  csvData.rows[0].reference = "\t=HYPERLINK(1)";
  assert.ok(exportLearnerCSV(csvData, query()).includes('"\'=HYPERLINK(1)"'));
});

test("IA élèves · changement de session, origine, requêtes ambiguës et privées", () => {
  for (const extra of [
    "page=0",
    "detail=private",
    "account=example",
    "sort=revenue&sort=fees",
    "tier=admin",
    "model=https://example.test",
    "search=nom@example.test",
    "mode=live",
    "detailPage=2",
    "detail=SANS-COMPTE&format=csv",
    "page=3.5",
    "format=json",
  ])
    assert.throws(() => query(extra));
  for (const headers of [
    {},
    { "x-studio-user": "wrong" },
    { "x-studio-user": "ok", origin: "https://other.invalid" },
    { "x-studio-user": "ok", "sec-fetch-site": "cross-site" },
  ] as HeadersInit[])
    assert.throws(
      () =>
        checkProfitSession(
          new Request("https://example.test/", { headers }),
          "ok",
          true,
        ),
      { status: 403 },
    );
  assert.match(privateHeaders["Cache-Control"], /private.*no-store/);
});

test("IA élèves · devises du Studio, confirmation ou BYOK sans double déduction", () => {
  const production = {
    provider: "astra" as const,
    rated: false,
    micros: "50000",
    at: new Date(start),
    native: "0.012500",
  };
  const rows = expenses(
    [
      {
        kind: "rate",
        details: { day: "2026-12-10", source: "BCE", micros: 920000 },
      },
      {
        kind: "rate",
        details: { day: "2027-01-12", source: "Futur", micros: 970000 },
      },
    ],
    ["reserved", "estimated", "confirmed", "byok", "cancelled"].map(
      (gateway, id) => ({
        ...production,
        id: String(id),
        gateway: gateway as
          "reserved" | "estimated" | "confirmed" | "byok" | "cancelled",
      }),
    ),
    start,
    end,
  );
  assert.deepEqual(
    rows.map((r) => [r.micros, r.state]),
    [
      [null, "incomplete"],
      [11500, "estimated"],
      [11500, "actual"],
      [11500, "incomplete"],
      [0, "actual"],
    ],
  );
});

test("IA élèves · source indisponible, synthèse et tendances suspendues sans export", () => {
  const d = summarize(
    { ...facts, ai: [], costCoverageStart: null },
    { span: "previous" },
    {
      mode: "test",
      lastSync: null,
      pending: null,
      alerts: null,
      variants: [],
      journal: [],
      tariffs: {},
      failures: ["Coûts IA"],
    },
    anchor,
  );
  assert.equal(d.costCoverageStart, null);
  assert.equal(d.projection, null);
  assert.equal(d.current.result, null);
  assert.equal(d.previous.margin, null);
  assert.equal(
    d.months.every((m) => m.result === null),
    true,
  );
  assert.equal(
    d.current.lines.find((row) => row.key === "premium")?.amount,
    null,
  );
  assert.throws(() => requireProfitSources(d.failures), { status: 503 });
  assert.doesNotThrow(() => requireProfitSources([]));
});

test("IA élèves · après remboursement, la formule historique conserve son coût", () => {
  const debited = { ...call, at: midnight("2027-01-15"), offer: invoice.offer };
  const refunded = {
    ...invoice,
    adjustments: [
      {
        id: "refund",
        kind: "refund" as const,
        gross: invoice.gross,
        tax: invoice.tax,
        at: midnight("2027-01-14"),
      },
    ],
  };
  const d = read(
    { ...facts, invoices: [refunded], ai: [debited] },
    "offer=premium_1m",
  );
  assert.equal(d.rows[0].cost, 2000000);
  assert.equal(d.rows[0].margin, -2800000);
  assert.equal(d.rows[0].rate, null);
  assert.equal(d.bridge.margin, -2800000);
});
