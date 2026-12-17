import { z } from "zod";
import { activeGoal } from "../coach";
import { fold } from "../ai/stop";
import { guard } from "../ai/safety";
import type { Database } from "../database.types";
import { type Data } from "../model";
import { localDay, practiceDate } from "./dates";
import type { Day, JournalMessage } from "./facts";
import { summary } from "./presentation";
import { studentGoal } from "./priority";

const goalText = z
  .string()
  .trim()
  .min(1)
  .max(200)
  .refine((text) => {
    const notice = guard(text);
    return !notice?.rejected && !notice?.stop && !/[{}<>`\u0000]/.test(text);
  });
const wording = z.strictObject({ goal: goalText, criterion: goalText });
const changeSchema = z.strictObject({
  proposal: wording.extend({ chosen: z.boolean().optional() }).optional(),
  outcome: z.enum(["tried", "retry", "success", "missed"]).optional(),
  asked: z.enum(["lesson", "trial"]).optional(),
});
export const goalEditSchema = z.discriminatedUnion("action", [
  wording.extend({
    action: z.literal("editGoal"),
    goalId: z.uuid(),
    version: z.int().positive(),
  }),
  z.strictObject({
    action: z.literal("missed"),
    goalId: z.uuid(),
    version: z.int().positive(),
  }),
]);
export type GoalChange = z.infer<typeof changeSchema>;
export type GoalEdit = z.infer<typeof goalEditSchema>;
export type GoalRecord = {
  id: string;
  goal: string;
  criterion: string;
  origin: "student" | "paco";
  date: string;
  lessonDate: string | null;
  lessonDates: string[];
  turn: string | null;
  status: "open" | "tried" | "retry" | "success" | "replaced";
  active: boolean;
  version: number;
  missed: boolean;
  asked: "lesson" | "trial" | null;
  lastAt: string;
};
export type GoalEvent = Database["public"]["Tables"]["paco_goal_events"]["Row"];
export type GoalConclusion = {
  epoch: number;
  active: GoalRecord | null;
  change: GoalChange;
};

export function goalWindowMinutes(
  value = process.env.PACO_GOAL_WINDOW_MINUTES,
) {
  const minutes = Number(value);
  return Number.isInteger(minutes) && minutes >= 1 && minutes <= 1440
    ? minutes
    : 30;
}

export function isRetraction(text: string) {
  const words = fold(text);
  return (
    !/[?«»"]/.test(words) &&
    /(?:pas moi|c'etait (?:mon frere|ma soeur|mon pere|ma mere|mon ami|ma copine|mon copain|quelqu'un d'autre)|(?:en fait|je corrige|en realite).*j(?:e n)?'ai pas conduit)/.test(
      words,
    )
  );
}

// The day resolver cannot see undated stories. A correction about the
// immediately preceding one must not remove an unrelated earlier lesson.
export function retractUndated(message: JournalMessage, days: Day[]) {
  const prior = message.previous;
  if (
    !prior ||
    !isRetraction(message.text) ||
    prior.revision !== message.revision ||
    practiceDate(fold(message.text), localDay(message.created_at)) ||
    days.some((d) =>
      d.facts.some((f) => f.turn === prior.id || f.replaces === prior.id),
    )
  )
    return null;
  const elapsed = Date.parse(message.created_at) - Date.parse(prior.created_at);
  const words = fold(prior.text);
  if (
    elapsed <= 0 ||
    elapsed > goalWindowMinutes() * 60_000 ||
    /[?«»"]|(?:quiz|theorie|exemple|imagine|simulation)/.test(words) ||
    !/(?:j'ai|je n'ai|je (?:viens|sors|me suis|cale|galere)|on a )/.test(words)
  )
    return null;
  return prior.id;
}

function canonical(goal: string) {
  return fold(goal)
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

// Only server-created decisions enter this function. Never let a malformed
// suggestion alter the existing objective or discard a safe final answer.
export function goalDecision(
  { active, change, epoch }: GoalConclusion,
  at: string,
  newId: string,
) {
  const valid = changeSchema.safeParse(change);
  if (!valid.success || (active && active.version !== epoch)) return null;
  const { proposal, outcome, asked } = valid.data;
  if ((outcome || asked) && !active) return null;
  if (asked && (proposal || outcome || active?.asked === asked)) return null;
  if (outcome === "missed" && (proposal || active?.missed)) return null;
  const target = active?.id ?? null;
  if (!proposal) return outcome || asked ? { target, outcome, asked } : null;
  const same = active && canonical(active.goal) === canonical(proposal.goal);
  if (
    active &&
    !proposal.chosen &&
    (same || (active.origin === "student" && !outcome))
  )
    return outcome ? { target, outcome } : null;

  const elapsed = active
    ? Date.parse(at) - Date.parse(active.lastAt)
    : Infinity;
  const revise =
    active &&
    !outcome &&
    !active.missed &&
    !active.asked &&
    active.status === "open" &&
    active.origin === "paco" &&
    elapsed >= 0 &&
    elapsed < goalWindowMinutes() * 60_000;
  return {
    target,
    outcome,
    goalId: active && (same || revise) ? active.id : newId,
    goal: proposal.goal,
    criterion: proposal.criterion,
    chosen: proposal.chosen ?? false,
  };
}

function makeRecord(
  id: string,
  goal: string,
  criterion: string,
  origin: GoalRecord["origin"],
  at: string,
  turn: string | null,
  version: number,
): GoalRecord {
  return {
    id,
    goal,
    criterion,
    origin,
    date: localDay(at),
    lessonDate: null,
    lessonDates: [],
    turn,
    status: "open",
    active: false,
    version,
    missed: false,
    asked: null,
    lastAt: at,
  };
}

function linkLesson(record: GoalRecord, date: string | null) {
  if (!date) return;
  if (!record.lessonDates.includes(date)) record.lessonDates.push(date);
  record.lessonDate = date;
}

// Only real, linked reports can change the practice state. Each event is read
// once, in DB insertion order. No date, quiz, offer or replay implies practice.
export function goalHistory(
  data: Data,
  events: GoalEvent[],
  version: number,
  legacy?: Day,
) {
  const records = new Map<string, GoalRecord>();
  const confirmed = activeGoal(data);
  const old = [...data.notes, ...data.lessons].sort((a, b) =>
    a.date.localeCompare(b.date),
  );
  for (const item of old) {
    if ("followUp" in item && item.followUp) {
      const prior = records.get(item.followUp.id);
      if (prior) {
        const { result } = item.followUp;
        prior.missed = result === "skipped";
        if (!prior.missed)
          prior.status =
            result === "alone"
              ? "success"
              : result === "other"
                ? "tried"
                : "retry";
      }
    }
    const goal =
      "kind" in item ? (item.kind === "goal" ? item.text : "") : item.goal;
    if (!goal.trim()) continue;
    const criterion =
      ("question" in item && item.question.trim()) ||
      "Décrire au moniteur un essai précis et ce que j’ai observé.";
    records.set(
      item.id,
      makeRecord(
        item.id,
        goal,
        criterion,
        "student",
        item.date + "T12:00:00Z",
        null,
        version,
      ),
    );
  }

  let current = confirmed?.id ?? null;
  // A fresh user priority can only be superseded by a decision that
  // actually addressed it. Old suggestions are retained in the history.
  let protectedId = current;
  for (const e of events) {
    const target = e.target ? records.get(e.target) : undefined;
    if (e.turn === null && !target) continue;
    if (target && (e.asked || e.outcome || !e.turn)) {
      target.lastAt = e.at;
      if (e.asked === "lesson" || e.asked === "trial") target.asked = e.asked;
      if (e.outcome) {
        target.missed = e.outcome === "missed";
        target.asked = null;
        if (
          e.outcome === "success" ||
          e.outcome === "retry" ||
          e.outcome === "tried"
        ) {
          target.status = e.outcome;
          linkLesson(target, e.lesson_date);
          if (e.outcome === "success" && current === target.id) current = null;
          if (protectedId === target.id) protectedId = null;
        }
      }
    }
    if (!e.goal_id) continue;
    let { goal, criterion } = e;
    if (e.legacy && legacy) {
      // Later observations on that civil day cannot rewrite the original
      // suggestion or silently create one for an unfinished reply.
      const facts = legacy.facts.filter((fact) => fact.turn === e.source_turn);
      if (!facts.length) continue;
      const source = { ...legacy, facts };
      const suggestion = studentGoal(data, source);
      if (suggestion?.confirmed) continue;
      goal = suggestion?.goal ?? null;
      criterion = summary(source).next;
    }
    if (!goal || !criterion) continue;
    let record = records.get(e.goal_id);
    if (!record) {
      record = makeRecord(
        e.goal_id,
        goal,
        criterion,
        e.chosen ? "student" : "paco",
        e.at,
        e.turn,
        version,
      );
      records.set(record.id, record);
    } else {
      record.goal = goal;
      record.criterion = criterion;
      record.lastAt = e.at;
      record.turn = e.turn ?? record.turn;
      if (e.chosen) record.origin = "student";
      record.asked = null;
    }
    linkLesson(record, e.lesson_date);
    if (!e.turn) continue; // Correcting history cannot make an old goal active.
    if (protectedId && !(e.chosen && e.target === protectedId)) continue;
    if (e.chosen) protectedId = record.id;
    current = record.id;
  }
  for (const record of records.values()) {
    record.active = record.id === current && record.status !== "success";
    if (!record.active && record.status === "open") record.status = "replaced";
  }
  return [...records.values()].sort(
    (a, b) =>
      Date.parse(b.lastAt) - Date.parse(a.lastAt) ||
      Number(b.active) - Number(a.active),
  );
}
