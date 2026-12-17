import { activeGoal } from "../coach";
import type { Data } from "../model";
import type { Day } from "./facts";
import { summary } from "./presentation";

/** An explicitly confirmed goal takes precedence over a same-day journal suggestion. */
export function studentGoal(data: Data, last?: Day) {
  const validated = activeGoal(data);
  const proposed = last && summary(last).goal;
  if (validated && (!last || !proposed || validated.date >= last.date)) {
    return { goal: validated.goal, confirmed: true };
  }
  return proposed ? { goal: proposed, confirmed: false } : null;
}
