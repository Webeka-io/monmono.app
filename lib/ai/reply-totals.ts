import { createHash } from "node:crypto";
import { midnight, parisDay } from "../profit/calendar";
import type { AICost } from "../profit/contracts";
import type { Database } from "../database.types";

type Decision = Pick<
  Database["public"]["Tables"]["paco_reply_decisions"]["Row"],
  "user_id" | "listened_at" | "outcome"
>;
// The daily reply uses its own operation UUID for the speech-only
// session. A continuous call always has a distinct server-issued session.
export function isVoiceReply(row: AICost) {
  return (
    row.feature === "voice" &&
    row.step === "speech" &&
    !!row.session &&
    row.session === row.operation
  );
}

const amount = () => ({
  actual: 0,
  estimated: 0,
  pending: 0,
  attempts: 0,
  missing: 0,
});
function summary(account: string) {
  return {
    account,
    offered: 0,
    listened: 0,
    success: 0,
    fallback: 0,
    chat: amount(),
    transcription: amount(),
    analysis: amount(),
    voiceReply: amount(),
    call: amount(),
  };
}

const hash = (text: string) => createHash("sha256").update(text).digest("hex");

// Match the ledger's actor_hash internally. Expose only the same separate,
// environment-scoped reference used by the learner profitability report.
export function replyTotals(
  costs: AICost[],
  offers: Decision[],
  mode: "test" | "live",
) {
  const students = new Map<string, ReturnType<typeof summary>>();
  function person(key?: string) {
    const actor = key ?? "";
    let row = students.get(actor);
    if (!row) {
      const reference = actor
        ? "MM-" +
          hash("monmono:profit:learner:v1:" + mode + ":" + actor)
            .slice(0, 16)
            .toUpperCase()
        : "SANS-COMPTE";
      row = summary(reference);
      students.set(actor, row);
    }
    return row;
  }
  for (const entry of offers) {
    const row = person(hash("monmono:finance:v1:" + entry.user_id));
    row.offered++;
    if (entry.listened_at) row.listened++;
    if (entry.outcome === "success") row.success++;
    if (entry.outcome === "fallback") row.fallback++;
  }
  for (const expense of costs) {
    const row = person(expense.account);
    const bucket = isVoiceReply(expense)
      ? row.voiceReply
      : expense.feature === "voice"
        ? row.call
        : expense.feature === "transcribe"
          ? row.transcription
          : expense.feature === "chat"
            ? row.chat
            : row.analysis;
    bucket.attempts++;
    if (expense.actual != null) bucket.actual += expense.actual;
    else if (expense.estimated != null) bucket.estimated += expense.estimated;
    if (expense.state === "incomplete") bucket.missing++;
    // Pending is the uncovered remainder in the existing SQL report.
    bucket.pending += expense.pending ?? 0;
  }
  return [...students.values()].sort((a, b) =>
    a.account.localeCompare(b.account),
  );
}

export function parisMonth(now: Date) {
  const today = parisDay(now);
  const first = today.slice(0, 8) + "01";
  return { first, today, from: midnight(first), to: now.toISOString() };
}
