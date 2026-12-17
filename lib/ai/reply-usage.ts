import "server-only";
import { billingScope } from "../billing/policy";
import { admin } from "../server";
import { reportAI } from "./costs";
import { replyTotals, parisMonth } from "./reply-totals";

// Refuse incomplete pages instead of displaying artificially low costs.
// reportAI enforces the admin role in SQL before any privileged read.
const bound = 5000;
export async function replyUsage(user: string) {
  const mode = billingScope();
  if (!mode) throw Error("PACO_REPORT_UNAVAILABLE");
  const now = new Date();
  const { first, from, to } = parisMonth(now);
  const costs = await reportAI(from, to, user, bound);
  const eligible = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Paris",
  }).format(now);
  const db = admin();
  const offers = [];
  for (let offset = 0; offset <= bound; offset += 500) {
    const { data, error } = await db
      .from("paco_reply_decisions")
      .select("user_id,listened_at,outcome")
      .eq("offered", true)
      .gte("practice_day", first)
      .lte("practice_day", eligible)
      .order("practice_day")
      .order("user_id")
      .range(offset, offset + 499)
      .abortSignal(AbortSignal.timeout(3000));
    if (error || !data || offers.length + data.length > bound)
      throw Error("PACO_REPORT_INCOMPLETE");
    offers.push(...data);
    if (data.length < 500) break;
  }
  return { from, to, students: replyTotals(costs, offers, mode) };
}
