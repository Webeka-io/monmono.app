import { z } from "zod";
import { objectiveIdSchema } from "./coaching";

export const helpLabels = {
  verbal: "Aide verbale",
  intervention: "Intervention sur les commandes",
  alone: "Essai autonome",
  unseen: "Exercice non travaillé",
} as const;

export const reviewDays = z
  .array(z.int().min(1).max(365))
  .max(4)
  .refine((days) => days.every((value, i) => i === 0 || value > days[i - 1]));

export const examState = z
  .strictObject({
    exam: z.union([z.iso.date(), z.literal("")]),
    outcome: z.enum(["waiting", "passed", "failed"]),
    feedback: z.string().trim().max(2000),
    objectives: z.array(objectiveIdSchema).max(32),
  })
  .refine(
    (value) =>
      new Set(value.objectives).size === value.objectives.length &&
      (value.outcome === "failed" ||
        (!value.feedback && !value.objectives.length)),
  );
export type ExamReview = z.infer<typeof examState> & { revision: number };

const requestId = z.uuid();
const itemId = z.string().min(1).max(80);
const version = z.string().min(1).max(30);
export const programmeCommand = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("answer"),
    requestId,
    itemId,
    version,
    gearbox: z.enum(["auto", "manual", ""]),
    choice: z.int().min(0).max(2),
  }),
  z.strictObject({ action: z.literal("prepare"), requestId, itemId, version }),
  z.strictObject({
    action: z.literal("return"),
    requestId,
    itemId,
    version,
    help: z.enum(Object.keys(helpLabels) as (keyof typeof helpLabels)[]),
  }),
  z.strictObject({
    action: z.literal("exam"),
    requestId,
    revision: z.int().nonnegative(),
    state: examState,
  }),
  z.strictObject({
    action: z.literal("reminders"),
    requestId,
    days: reviewDays,
  }),
]);
type WithoutId<T> = T extends unknown ? Omit<T, "requestId"> : never;
export type ProgrammeAction = WithoutId<z.infer<typeof programmeCommand>>;
