import "server-only";
import { trialOpen } from "@/lib/billing/trial";
import { quotaRules } from "@/lib/billing/quotas";
import { invoiceFacts } from "@/lib/billing/finance";
import { coverageAI, reportAI, stressRates } from "@/lib/ai/costs";
import { readRecords, scope, participation } from "./storage";
import { periods, type Filters, type LearnerQuery } from "./calendar";
import { summarize } from "./dashboard";
import { requireProfitSources } from "./session";
import type { Facts } from "./contracts";

// One bulk read per source (plus fixed-size pages), never one per account.
// A disabled model or an absent future rate must not erase the ledger.
async function sources(userId: string, from: string, to: string) {
  const mode = scope();
  const [sales, records, students, costs, coverage] = await Promise.all([
    invoiceFacts(mode).catch(() => null),
    readRecords(userId, from, to).catch(() => null),
    participation(userId, from, to).catch(() => null),
    reportAI(from, to, userId).catch(() => null),
    coverageAI(userId).catch(() => null),
  ]);
  const failures: string[] = [];
  if (!sales) failures.push("Factures Stripe");
  if (!records) failures.push("Journal des dépenses et variantes");
  if (!students) failures.push("Activité et inscriptions");
  if (!costs || !coverage) failures.push("Coûts IA");
  const facts: Facts = {
    ...students,
    costCoverageStart: costs && coverage ? coverage.costCoverageStart : null,
    costLoadedFrom: from,
    lastReconciliation: coverage?.lastReconciliation ?? null,
    coverageStart: sales?.coverageStart ?? null,
    invoices: sales?.invoices ?? [],
    expenses: records?.expenses ?? [],
    ai: costs ?? [],
  };
  return { facts, mode, failures, sales, records };
}

export async function learnerFacts(
  userId: string,
  input: LearnerQuery,
  anchor: Date,
) {
  const range = periods(input, anchor);
  const { facts, mode, failures } = await sources(
    userId,
    input.detail ? range.current.start : range.previous.start,
    range.current.end,
  );
  requireProfitSources(failures);
  if (input.channel && !facts.invoices.some((i) => i.channel === input.channel))
    throw new SyntaxError();
  return { facts, mode };
}

export async function overview(userId: string, input: Filters) {
  const anchor = new Date();
  const range = periods(input, anchor);
  const from = [range.months[0].start, range.previous.start].sort()[0];
  const [{ facts, mode, failures, sales, records }, tariffs] =
    await Promise.all([
      sources(userId, from, range.current.end),
      stressRates().catch(() => null),
    ]);
  if (!tariffs) failures.push("Tarifs IA");
  return summarize(
    facts,
    input,
    {
      mode,
      failures,
      lastSync: sales?.lastSync ?? null,
      pending: sales?.pending ?? null,
      alerts: sales?.alerts ?? null,
      variants: records?.variants ?? [],
      journal: records?.journal ?? [],
      tariffs: {
        ...tariffs,
        trialOpen: trialOpen(),
        quotas: { free: quotaRules("free"), premium: quotaRules("premium") },
      },
    },
    anchor,
  );
}
