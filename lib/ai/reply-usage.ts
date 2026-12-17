import "server-only";
import { billingScope } from "../billing/policy";
import { periods } from "../profit/calendar";
import { admin } from "../server";
import { reportAI } from "./costs";
import { replyTotals } from "./reply-totals";

// Refuse incomplete pages instead of displaying artificially low costs.
// reportAI enforces the admin role in SQL before any privileged read.
const bound = 5000;
const size = 500;
type Dates = { from: string; to: string };

export async function replyUsage(user: string, dates?: Dates) {
  const mode = billingScope();
  if (!mode) throw Error("PACO_REPORT_UNAVAILABLE");
  const { current, from, to } = periods(
    dates ? { span: "custom", ...dates } : { span: "month" },
  );
  const { start, end } = current;
  const costs = await reportAI(start, end, user, bound);
  const db = admin();
  const offers = [];
  for (let offset = 0; offset <= bound; offset += size) {
    const { data, error } = await db
      .from("paco_reply_decisions")
      .select(
        "user_id,operation,practice_day,listened_at,completed_at,outcome,model,characters",
      )
      .eq("offered", true)
      .or(
        [
          `and(practice_day.gte.${from},practice_day.lte.${to})`,
          `and(listened_at.gte.${start},listened_at.lt.${end})`,
          `and(completed_at.gte.${start},completed_at.lt.${end})`,
        ].join(","),
      )
      .order("operation")
      .range(offset, offset + size - 1)
      .abortSignal(AbortSignal.timeout(3000));
    if (error || !data || offers.length + data.length > bound)
      throw Error("PACO_REPORT_INCOMPLETE");
    offers.push(...data);
    if (data.length < size) break;
  }
  const replays = [];
  for (let offset = 0; offset <= bound; offset += size) {
    const { data, error } = await db
      .from("paco_reply_replays")
      .select("user_id,requested_at,seq")
      .gte("requested_at", start)
      .lt("requested_at", end)
      .order("seq")
      .range(offset, offset + size - 1)
      .abortSignal(AbortSignal.timeout(3000));
    if (error || !data || replays.length + data.length > bound)
      throw Error("PACO_REPORT_INCOMPLETE");
    replays.push(...data);
    if (data.length < size) break;
  }
  return {
    from: start,
    to: end,
    students: replyTotals(costs, offers, mode, current, replays),
  };
}
