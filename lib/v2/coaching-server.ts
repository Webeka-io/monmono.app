import "server-only";
import { identity, renderProfile } from "../server";
import { getPlan, permissions } from "../access";
import { activeGoal, priority } from "../coach";
import type { Data } from "../model";
import { objectives } from "./objectives";
import { nextCase, revisionProgress } from "./coaching";
import { activities } from "./programme";
import { oral } from "./catalogue";
import { getReviewDays, readPractice, type PracticeAttempt } from "./store";

export function recommendedActivity(
  data: Data,
  attempts: PracticeAttempt[],
  day: string,
) {
  return nextCase(
    priority(data, [], day).objectiveId,
    activities(data.profile.gearbox),
    attempts,
    data.theme ? null : activeGoal(data)?.exerciseId,
  );
}

async function studentPractice() {
  const me = await identity();
  if (!me || !permissions(await getPlan(me)).personalized) return null;
  const [practice, days, { data }] = await Promise.all([
    readPractice(me.userId),
    getReviewDays(me.userId),
    renderProfile(me.userId, me.db),
  ]);
  const available = activities(data.profile.gearbox);
  const activeIds = new Set(available.map((a) => a.exerciceId));
  const oralIds = new Set(
    days.length && practice.reminders.some((r) => r.kind === "oral")
      ? oral().series.flatMap((row) => [
          row.vehiculeId,
          "geste-" + row.vehiculeId,
          row.secoursId,
        ])
      : [],
  );
  const reminders = days.length
    ? practice.reminders.filter((r) =>
        r.kind === "programme"
          ? activeIds.has(r.itemId)
          : r.kind === "oral" && oralIds.has(r.itemId),
      )
    : [];
  return { userId: me.userId, attempts: practice.attempts, reminders };
}

// Never serialize raw sessions (in particular, unfinished oral exams).
export async function progressSummary() {
  const result = await studentPractice().catch(() => null);
  if (!result) return null;
  const { userId, attempts, reminders } = result;
  return {
    userId,
    revisions: Object.fromEntries(
      objectives.map((o) => [
        o.id,
        revisionProgress(o.id, attempts, reminders),
      ]),
    ),
  };
}
