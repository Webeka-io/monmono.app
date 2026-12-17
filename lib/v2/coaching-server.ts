import "server-only";
import { identity, renderProfile } from "../server";
import { getPlan, permissions } from "../access";
import { activeGoal, priority } from "../coach";
import type { Data } from "../model";
import { objectives } from "./objectives";
import { nextCase, revisionProgress } from "./coaching";
import { examReview } from "./programme-dates";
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
  return { me, data, available, practice: { ...practice, reminders } };
}

// The home and progress pages receive only per-objective aggregates and links.
// Never serialize raw sessions (in particular, unfinished oral exams).
export async function homeSummary() {
  const result = await studentPractice().catch(() => null);
  if (!result) return null;
  const { me, practice, data, available } = result;
  const preferred = data.theme ? null : activeGoal(data)?.exerciseId;
  return {
    userId: me.userId,
    oralResume: practice.sessions
      .filter((x) => x.kind === "oral" && !x.complete)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0]?.id,
    activities: Object.fromEntries(
      objectives.map((o) => [
        o.id,
        nextCase(o.id, available, practice.attempts, preferred),
      ]),
    ),
    exam: data.profile.exam,
    outcome: examReview(practice.sessions, data.profile.exam)?.outcome ?? null,
    nextReminder: practice.reminders.map((r) => r.due).sort()[0] ?? null,
  };
}
export async function progressSummary() {
  const result = await studentPractice().catch(() => null);
  if (!result) return null;
  const {
    me,
    practice: { attempts, reminders },
  } = result;
  return {
    userId: me.userId,
    revisions: Object.fromEntries(
      objectives.map((o) => [
        o.id,
        revisionProgress(o.id, attempts, reminders),
      ]),
    ),
  };
}
