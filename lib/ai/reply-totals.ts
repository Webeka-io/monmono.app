import { createHash } from "node:crypto";
import { midnight, parisDay } from "../profit/calendar";
import type { AICost, Period } from "../profit/contracts";
import type { Database } from "../database.types";

type Tables = Database["public"]["Tables"];
type Decision = Pick<
  Tables["paco_reply_decisions"]["Row"],
  | "user_id"
  | "operation"
  | "practice_day"
  | "listened_at"
  | "completed_at"
  | "outcome"
  | "model"
  | "characters"
>;
type Replay = Pick<
  Tables["paco_reply_replays"]["Row"],
  "user_id" | "requested_at" | "seq"
>;

// The speech-only operation shares its UUID with its synthetic session.
// Continuous calls use a distinct session even for a single spoken turn.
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
  provision: 0,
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
    flashSuccess: 0,
    characters: 0,
    unknownCharacters: 0,
    replays: 0,
    fallback: 0,
    chat: amount(),
    transcription: amount(),
    analysis: amount(),
    voiceReply: amount(),
    call: amount(),
  };
}

const hash = (text: string) => createHash("sha256").update(text).digest("hex");
const actorKey = (id: string) => hash("monmono:finance:v1:" + id);

// A request, its outcome and later downloads can fall in different periods.
// Count each event on its own date. No client playback telemetry is collected.
export function replyTotals(
  costs: AICost[],
  offers: Decision[],
  mode: "test" | "live",
  period?: Period,
  replays: Replay[] = [],
) {
  const students = new Map<string, ReturnType<typeof summary>>();
  const start = period ? Date.parse(period.start) : -Infinity;
  const end = period ? Date.parse(period.end) : Infinity;
  const within = (value: string | null) =>
    value != null && Date.parse(value) >= start && Date.parse(value) < end;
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

  const decisions = new Set<string>();
  for (const entry of offers) {
    if (decisions.has(entry.operation)) continue;
    decisions.add(entry.operation);
    const offered = within(midnight(entry.practice_day));
    const requested = within(entry.listened_at);
    // Historical Flash rows only recorded the timestamp of the request.
    const completed = within(entry.completed_at ?? entry.listened_at);
    if (!offered && !requested && !completed) continue;
    const row = person(actorKey(entry.user_id));
    if (offered) row.offered++;
    if (requested) row.listened++;
    if (completed && entry.outcome === "success") {
      row.success++;
      if (entry.model === "elevenlabs/eleven-flash-v2.5") row.flashSuccess++;
      if (entry.characters > 0) row.characters += entry.characters;
      else row.unknownCharacters++;
    }
    if (completed && entry.outcome === "fallback") row.fallback++;
  }
  const downloads = new Set<number>();
  for (const entry of replays) {
    if (downloads.has(entry.seq) || !within(entry.requested_at)) continue;
    downloads.add(entry.seq);
    person(actorKey(entry.user_id)).replays++;
  }
  const attempts = new Set<string>();
  for (const expense of costs) {
    if (attempts.has(expense.id) || !within(expense.at)) continue;
    attempts.add(expense.id);
    const row = person(expense.account);
    const reply = isVoiceReply(expense);
    const bucket = reply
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
    // A zero Gateway charge does not settle the ElevenLabs share.
    if (
      expense.estimated != null &&
      (expense.actual == null ||
        (reply && expense.byok && expense.actual === 0))
    )
      bucket.estimated += expense.estimated;
    if (expense.state === "incomplete") bucket.missing++;
    // Initial provision and outstanding remainder are separate indicators.
    bucket.provision += expense.provision ?? 0;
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
