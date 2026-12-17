import { catalogue, codes } from "../lib/billing/catalogue";
import { midnight, shiftMonths } from "../lib/profit/calendar";
import type { Facts } from "../lib/profit/contracts";
import { summarize } from "../lib/profit/dashboard";

// Never imported into the application. Synthetic movements exercise the
// complete report engine, including annual clock changes and long subscriptions.
export function demo() {
  const facts: Facts = {
    invoices: [],
    ai: [],
    expenses: [],
    activity: [],
    registrations: [],
    coverageStart: midnight("2026-01-01"),
  };
  for (let month = 0; month < 6; month++) {
    const day = shiftMonths("2026-07-02", month);
    const at = midnight(day);
    for (let i = 0; i < 32 + month * 6; i++) {
      const offer = codes[i % 3];
      const account = "example-account-" + i;
      const { months, cents: gross } = catalogue[offer];
      const enrolled = Math.max(0, Math.ceil((i - 31) / 6));
      if (month === enrolled) facts.registrations!.push({ account, at });
      facts.activity!.push({ account, at });
      if ((month - enrolled) % months === 0)
        facts.invoices.push({
          id: account + "-" + month,
          account,
          subscription: "sub-" + account,
          offer,
          at,
          start: at,
          end: midnight(shiftMonths(day, months)),
          gross,
          tax: Math.round(gross / 6),
          fee: 25 + Math.round((gross * 15) / 1000),
          billing: Math.round((gross * 7) / 1000),
          channel: i % 4 ? "meta" : null,
          cancelRequested:
            month === 5 && i === 0 ? midnight("2026-12-19") : null,
          failed: month === 5 && i === 3 ? midnight("2026-12-27") : null,
          adjustments:
            month === 5 && i === 6
              ? [
                  {
                    id: "example-credit",
                    at: midnight("2026-12-07"),
                    kind: "refund",
                    gross: 300,
                    tax: 50,
                  },
                ]
              : [],
        });
      facts.ai.push({
        id: account + month,
        account,
        at,
        plan: "premium",
        feature: "chat",
        micros: 200000,
        units: 12 + i,
        state: "estimated",
        offer,
      });
    }
    for (let i = 0; i < 100; i++) {
      const account = "example-free-" + i;
      facts.activity!.push({ account, at });
      if (month === 0) facts.registrations!.push({ account, at });
      facts.ai.push({
        id: account + "-" + month,
        account,
        at,
        plan: i === 99 ? "pilot" : "free",
        feature: "analysis",
        micros: 32000,
        units: 4,
        state: "estimated",
        capped: i % 10 === 0,
      });
    }
    for (const [category, micros] of [
      ["advertising", 125000000],
      ["studio", 18000000],
      ["hosting", 40000000],
      ["fixed", 39000000],
      ["variable", 5100000],
    ] as const) {
      facts.expenses.push({
        id: category + month,
        at,
        source: "Exemple de facture",
        category,
        micros,
        state: "actual",
        channel: category === "advertising" ? "meta" : null,
      });
    }
  }
  return summarize(
    facts,
    { span: "month" },
    {
      mode: "test",
      lastSync: "2026-12-29T15:15:00Z",
      pending: 0,
      alerts: 0,
      failures: [],
      variants: [],
      journal: [],
      tariffs: {},
    },
    new Date("2026-12-29T15:25:00Z"),
  );
}
