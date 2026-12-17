import "server-only";
import { trialOpen } from "@/lib/billing/trial";
import { quotaRules } from "@/lib/billing/quotas";
import { invoiceFacts } from "@/lib/billing/finance";
import { reportAI, stressRates } from "@/lib/ai/costs";
import { readRecords, scope, participation } from "./storage";
import { periods, type Filters } from "./calendar";
import { summarize } from "./dashboard";

export async function overview(userId: string, input: Filters) {
  const mode = scope();
  const anchor = new Date();
  const range = periods(input, anchor);
  const from = [range.months[0].start, range.previous.start].sort()[0];
  const to = range.current.end;
  const [sales, records, students, costs, tariffs] = await Promise.all([
    invoiceFacts(mode).catch(() => null),
    readRecords(userId, from, to).catch(() => null),
    participation(userId, from, to).catch(() => null),
    reportAI(from, to).catch(() => null),
    stressRates().catch(() => null),
  ]);
  const failures: string[] = [];
  if (!sales) failures.push("Factures Stripe");
  if (!records) failures.push("Journal des dépenses et variantes");
  if (!students) failures.push("Activité et inscriptions");
  if (!costs) failures.push("Coûts IA");
  if (!tariffs) failures.push("Tarifs IA");
  return summarize(
    {
      ...students,
      costCoverageStart: from,
      coverageStart: sales?.coverageStart ?? null,
      invoices: sales?.invoices ?? [],
      expenses: records?.expenses ?? [],
      ai: costs ?? [],
    },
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
