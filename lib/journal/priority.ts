import { activeGoal } from "../coach";
import type { Data } from "../model";
import type { Day } from "./facts";
import type { GoalRecord } from "./goals";
import { summary } from "./presentation";

/** New screens use the persisted timeline. A legacy day may only supply
 * its former suggestion when no explicit student priority exists. */
export function studentGoal(data: Data, last?: Day, history?: GoalRecord[]) {
  if (history) {
    const current = history.find((g) => g.active);
    return current
      ? { goal: current.goal, confirmed: current.origin === "student" }
      : null;
  }
  const validated = activeGoal(data);
  const proposed = last && summary(last).goal;
  if (validated) {
    return { goal: validated.goal, confirmed: true };
  }
  return proposed ? { goal: proposed, confirmed: false } : null;
}

// A scheduled date alone is never evidence that a lesson took place.
export function pastLessonToConfirm(
  data: Data,
  last: Day | undefined,
  day: string,
) {
  const date = data.profile.nextLesson;
  if (!date || date >= day || (last && last.date >= date)) return null;
  return data.lessons.some((lesson) => lesson.date >= date) ? null : date;
}
