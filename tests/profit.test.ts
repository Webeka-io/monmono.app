import { test } from "node:test";
import assert from "node:assert/strict";
import {
  report,
  type Facts,
  type Invoice,
  type Period,
  type AICost,
  type Expense,
} from "@/lib/profit/report";
import {
  actualMix,
  exhaustion,
  reference,
  scenarioSchema,
  simulate,
  type Scenario,
} from "@/lib/profit/simulator";
import { Fraction, prorate } from "@/lib/profit/math";
import { midnight } from "@/lib/profit/calendar";

const cents = (micros: number) => new Fraction(micros, 10000).round();
const monthly: Scenario["mix"] = [10000, 0, 0];
test("Rentabilité · toutes les références au centime, calcul intermédiaire sans arrondis", () => {
  const examples: [Scenario["mix"], number, number, number, number][] = [
    [monthly, 728, 42, 840, 6376],
    [[0, 10000, 0], 610, 50, 1000, 475],
    [[0, 0, 10000], 479, 63, 1260, -6071],
    [reference.mix, 607, 50, 1000, 346],
  ];
  for (const [mix, contribution, threshold, users, result] of examples) {
    const row = simulate({ ...reference, mix });
    assert.equal(cents(row.contribution), contribution);
    assert.equal(row.threshold, threshold);
    assert.equal(row.usersNeeded, users);
    assert.equal(cents(row.result), result);
    assert.equal(row.acquisitions, 29);
    assert.equal(row.voice, 0);
    assert.equal(row.fixed, 100_000_000);
    assert.equal(row.ads, 200_000_000);
  }
  assert.equal(simulate({ ...reference, mix: monthly }).contribution, 7275220);
  for (const [paid, result] of [
    [30, -8174],
    [42, 556],
    [100, 42752],
  ]) {
    assert.equal(
      cents(
        simulate({ ...reference, mode: "paid", paid, mix: monthly }).result,
      ),
      result,
    );
  }
  for (const active of reference.rows)
    assert.equal(simulate({ ...reference, active }).paid, active / 20);
  assert.equal(cents(simulate({ ...reference, voice: "extra" }).result), -154);
  assert.equal(
    simulate({ ...reference, voice: "included" }).result,
    simulate(reference).result,
  );
});
test("Rentabilité · taux limites, populations indépendantes, durée minimale et parts invalides", () => {
  const none = simulate({ ...reference, conversion: 0 });
  assert.deepEqual(
    [none.paid, none.result, none.threshold],
    [0, -320_000_000, null],
  );
  assert.equal(simulate({ ...reference, conversion: 10000 }).free, 0);
  assert.equal(simulate({ ...reference, paidAi: 9999 }).threshold, null);
  const independent = simulate({
    ...reference,
    mode: "independent",
    free: 1000,
    paid: 50,
  });
  assert.equal(independent.result, simulate(reference).result - 1_000_000);
  assert.ok(independent.contribution > simulate(reference).contribution);
  assert.equal(actualMix([0, 0, 0]), null);
  assert.deepEqual(actualMix([1, 1, 1]), [3333, 3334, 3333]);
  assert.deepEqual(actualMix([10, 30, 10]), reference.mix);
  for (const invalid of [
    { mix: [1, 2, 3] },
    { mix: [0, 0, 10001] },
    { retention: [3, 2, 5] },
    { ads: 20.9 },
    { priceId: "forged" },
    { freeVoice: { rate: 100, seconds: 121, microsPerMinute: 1000 } },
  ])
    assert.equal(
      scenarioSchema.safeParse({ ...reference, ...invalid }).success,
      false,
    );
});
test("Rentabilité · épuisement des quotas, tarif absent, crédits à vie et plafonds séparés", () => {
  const row = { ...reference, newFree: 25 };
  const unknown = exhaustion(row);
  assert.equal(unknown.total, null);
  assert.equal(unknown.missing.length, 4);
  assert.deepEqual(unknown.counts, {
    chat: 43500,
    analysis: 3400,
    audio: 1525,
    voice: 1050,
  });
  const rates = {
    chat: 10,
    analysis: 50,
    audio: 100,
    voice: 500,
    textCap: 650000,
    audioCap: 200000,
    voiceCap: 0,
    globalCap: 700000,
  };
  const stress = exhaustion(row, rates);
  assert.equal(stress.total, 1282500);
  assert.equal(stress.after, 700000);
  assert.deepEqual(stress.risk, ["direct", "global"]);
  assert.equal(
    exhaustion({ ...row, paid: 0, mode: "paid", newFree: 0 }).total,
    0,
  );
  assert.equal(exhaustion(row, { ...rates, audioCap: undefined }).after, null);
  assert.equal(exhaustion(row, { ...rates, voice: 0 }).total, null);
});
const d = midnight;
const month: Period = { start: d("2027-01-01"), end: d("2027-02-01") };
const payment: Invoice = {
  id: "invoice1",
  account: "acct1",
  subscription: "subscription1",
  offer: "premium_1m",
  at: month.start,
  start: month.start,
  end: month.end,
  gross: 999,
  tax: 167,
  fee: 40,
  billing: 7,
  channel: "meta",
};
const fixed: Expense = {
  id: "base",
  at: month.start,
  micros: 5_000_000,
  category: "fixed",
  state: "actual",
  source: "Hébergement",
};
const paid: AICost = {
  id: "charge1",
  at: d("2027-01-05"),
  plan: "premium",
  account: "acct1",
  feature: "chat",
  micros: 100000,
  state: "estimated",
  units: 2,
  capped: true,
};
const facts: Facts = {
  coverageStart: month.start,
  invoices: [payment],
  expenses: [fixed],
  ai: [paid],
};
const metric = (rows: ReturnType<typeof report>, key: string) =>
  rows.lines.find((line) => line.key === key)!.amount;
test("Rentabilité · aucune acquisition fictive, aucun frais inconnu remplacé par le simulateur", () => {
  const empty = report({ invoices: [], expenses: [], ai: [] }, month);
  assert.equal(
    empty.lines.find((line) => line.key === "free")!.label,
    "IA Freemium",
  );
  assert.equal(empty.acquisition.cac, null);
  assert.equal(empty.acquisition.metaCac, null);
  assert.equal(empty.mrr, 0);
  assert.equal(empty.result, null);
  assert.equal(empty.threshold, null);
  assert.equal(empty.decision, "À compléter");
  for (const data of [{ fee: null }, { billing: null }, { tax: null }]) {
    const row = report(
      { ...facts, invoices: [{ ...payment, ...data }] },
      month,
    );
    assert.equal(row.result, null);
    assert.equal(row.threshold, null);
    assert.ok(row.incomplete.length);
  }
  const complete = report(
    { ...facts, invoices: [{ ...payment, fee: null }, payment] },
    month,
  );
  assert.equal(complete.acquisition.first, 1);
  assert.equal(complete.cash, 9990000);
  assert.equal(complete.mrr, 8320000);
  assert.equal(complete.margin, 7750000);
  assert.equal(complete.result, 2750000);
  assert.equal(complete.threshold, 1);
  assert.equal(complete.acquisition.paybackMonths, null);
  assert.equal(complete.cohorts[0]?.observedMargin, 7750000);
  assert.equal(metric(complete, "feesCash"), 470000);
  const negative = report(
    { ...facts, ai: [{ ...paid, micros: 10000000 }] },
    month,
  );
  assert.equal(negative.threshold, null);
  assert.equal(negative.decision, "Aucun seuil atteignable à ces conditions");
  assert.ok(!JSON.stringify(complete).includes(payment.account));
});
test("Rentabilité · prorata trimestriel exact, correction tardive, frais et trésorerie distincts", () => {
  const late = {
    id: "r1",
    kind: "refund" as const,
    at: d("2027-04-04"),
    gross: 300,
    tax: 50,
  };
  const quarter: Invoice = {
    ...payment,
    offer: "premium_3m",
    gross: 2499,
    tax: 416,
    fee: 62,
    billing: 17,
    end: d("2027-04-01"),
    adjustments: [late, late],
  };
  const ranges = ["01", "02", "03", "04", "05"].map((m) =>
    d("2027-" + m + "-01"),
  );
  const months = ranges
    .slice(0, -1)
    .map((start, i) =>
      report({ ...facts, invoices: [quarter] }, { start, end: ranges[i + 1] }),
    );
  const total = (key: string) =>
    months.reduce((value, m) => value + metric(m, key)!, 0);
  assert.equal(total("revenue"), 18330000);
  assert.equal(total("fees"), 620000);
  assert.equal(total("billing"), 170000);
  assert.equal(total("tax"), 3660000);
  assert.equal(months[0].mrr, 6943333);
  assert.deepEqual(
    months.map((v) => v.netCash),
    [24990000, 0, 0, -3000000],
  );
  assert.equal(months[3].mrr, 0);
  assert.equal(metric(months[3], "refunds"), 3000000);
  for (let n = -17; n < 20; n++) {
    let amount = 0;
    for (let i = 0; i < 6; i++) amount += prorate(n, 0, 6, i, i + 1);
    assert.equal(amount, n);
  }
});
test("Rentabilité · paiement initial unique, renouvellement, retour payant, activité réelle et cohortes", () => {
  const base = {
    ...payment,
    id: "before",
    at: d("2026-12-01"),
    start: d("2026-12-01"),
    end: month.start,
  };
  const returning = {
    ...payment,
    id: "return",
    subscription: "subscription2",
    at: d("2027-01-28"),
    start: d("2027-01-28"),
    end: d("2027-02-28"),
  };
  const newcomer = {
    ...payment,
    id: "first",
    subscription: "subscription3",
    account: "acct2",
    at: d("2027-01-02"),
    start: d("2027-01-02"),
    end: d("2027-02-02"),
    cancelRequested: d("2027-01-15"),
  };
  const ads = {
    ...fixed,
    category: "advertising" as const,
    id: "ads",
    channel: "meta",
    micros: 1_000_000,
  };
  const row = report(
    {
      ...facts,
      invoices: [
        newcomer,
        returning,
        base,
        { ...payment, canceled: d("2027-01-23") },
        newcomer,
      ],
      expenses: [fixed, ads],
      activity: [
        { account: newcomer.account, at: d("2027-01-10") },
        { account: "free", at: d("2027-01-09") },
      ],
      registrations: [
        { account: "acct2", at: month.start },
        { account: "free", at: d("2027-01-28") },
      ],
    },
    month,
  );
  const a = row.acquisition;
  assert.equal(a.cac, 1_000_000);
  assert.equal(a.metaCac, 1_000_000);
  assert.equal(a.first, 1);
  assert.equal(a.reactivations, 1);
  assert.equal(a.starting, 1);
  assert.equal(a.lost, 1);
  assert.equal(a.churnPct, 100);
  assert.equal(a.ended, 1);
  assert.equal(a.learners, 2);
  assert.equal(a.payingLearners, 1);
  assert.equal(a.paidPct, 50);
  assert.equal(a.registrations, 2);
  assert.equal(a.mature, 1);
  assert.equal(a.conversionPct, 100);
  assert.equal(row.offers[0].renewals, 1);
  assert.equal(row.scheduledMrr, row.mrr! / 2);
  assert.equal(row.cohorts.length, 2);
});
test("Rentabilité · coûts réels révisés, pilote payant, anciens essais et Studio facturés une seule fois", () => {
  const fee = {
    ...fixed,
    id: "studio",
    category: "studio" as const,
    micros: 1_000_000,
  };
  const pilot = {
    ...paid,
    plan: "pilot" as const,
    micros: 200000,
    state: "actual" as const,
  };
  const row = report(
    {
      ...facts,
      expenses: [fixed, fee, fee, { ...fee, id: "included", covered: true }],
      ai: [
        paid,
        pilot,
        { ...pilot, id: "pilot", account: "pilot2", units: 3, capped: false },
        {
          ...paid,
          id: "trial",
          account: "trial",
          plan: "free",
          tier: "trial",
          units: 4,
          capped: false,
        },
      ],
    },
    month,
  );
  assert.equal(metric(row, "studio"), 1_000_000);
  assert.equal(metric(row, "free"), 100000);
  assert.match(
    row.lines.find((line) => line.key === "free")!.label,
    /anciens essais/,
  );
  assert.equal(metric(row, "pilot"), 200000);
  assert.equal(metric(row, "premium"), 200000);
  assert.equal(row.usage[0].p95, 4);
  assert.equal(row.usage[0].mean, 3);
  assert.equal(row.usage[0].cappedPct, 33.33);
  assert.equal(row.margin, 7350000);
  assert.equal(row.result, 1350000);
  assert.equal(row.offers[0].margin, 7650000);
});

test("Rentabilité · les nouveaux comptes utilisent les quotas Freemium dès le premier jour", async () => {
  const { quotaRules } = await import("@/lib/billing/quotas");
  const rates = {
    quotas: {
      free: quotaRules("free", { PACO_V2_FREE_CHAT_DAY: "0" }),
      premium: quotaRules("premium", { PACO_V2_PREMIUM_CHAT_DAY: "5" }),
    },
  };
  const counts = exhaustion(
    {
      ...reference,
      mode: "independent",
      free: 2,
      paid: 1,
      newFree: 1,
    },
    rates,
  ).counts;
  assert.deepEqual(counts, {
    chat: 155,
    analysis: 34,
    audio: 31,
    voice: 22,
  });
  const free = { ...reference, mode: "independent" as const, free: 1, paid: 0 };
  assert.deepEqual(exhaustion({ ...free, newFree: 1 }).counts, {
    chat: 30,
    analysis: 2,
    audio: 1,
    voice: 2,
  });
  assert.deepEqual(exhaustion({ ...free, newFree: 0 }).counts, {
    chat: 30,
    analysis: 2,
    audio: 0,
    voice: 0,
  });
  assert.equal(
    exhaustion(reference, {
      chat: Number.MAX_SAFE_INTEGER,
      analysis: 1,
      voice: 1,
      audio: 1,
    }).total,
    null,
  );
});
test("Rentabilité · canal du premier achat, MRR incomplet, échéance à risque et historique de coûts", () => {
  const previous = {
    ...payment,
    id: "previous",
    at: d("2026-12-01"),
    start: d("2026-12-01"),
    end: month.start,
  };
  const revised = { ...payment, channel: null, recurringNet: null };
  const row = report(
    { ...facts, invoices: [revised, previous], costCoverageStart: month.start },
    { ...month, channel: "meta" },
  );
  assert.equal(row.offers[0].renewals, 1);
  assert.equal(row.acquisition.first, 0);
  assert.equal(row.cohorts[0]?.observedMargin, null);
  assert.equal(row.mrr, null);
  assert.equal(row.result, null);
  assert.equal(row.threshold, null);
  assert.equal(row.active, 1);
  assert.equal(metric(row, "fixed"), 0);
  const overdue = report(
    { ...facts, invoices: [{ ...previous, failed: d("2027-01-03") }] },
    month,
  );
  assert.equal(overdue.mrr, 0);
  assert.equal(overdue.active, 0);
  assert.equal(overdue.atRiskMrr, 8320000);
  assert.equal(overdue.offers[0].failed, 1);
});
