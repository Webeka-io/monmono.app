import { z } from "zod";
import { skills, type Skill } from "./catalog";
import { objectiveIdSchema } from "./v2/coaching";
import { draftSchema, lessonSchema } from "./coach";
const skill = z.enum(Object.keys(skills) as Skill[]).nullable();
const date = z.union([z.iso.date(), z.literal("")]);
export const profileSchema = z.object({
  name: z.string().trim().max(40),
  stage: z.enum(["beginner", "learning", "exam", "retry", ""]),
  gearbox: z.enum(["manual", "auto", ""]),
  initialMinutes: z.number().int().min(0).max(600000).nullable(),
  nextLesson: date,
  exam: date,
  ai: z.boolean(),
  analytics: z.boolean().default(false),
  step: z.number().int().min(0).max(12),
  ready: z.boolean(),
});
export type Profile = z.infer<typeof profileSchema>;
const noteSchema = z.object({
  id: z.uuid(),
  date: z.iso.date(),
  text: z.string().max(2000),
  skill,
  kind: z.enum(["success", "difficulty", "feeling", "feedback", "goal"]),
  objectiveId: objectiveIdSchema.nullable().optional(),
  origin: z.enum(["chat", "welcome", "exam"]),
});
export type Note = z.infer<typeof noteSchema>;
export const dataSchema = z
  .object({
    profile: profileSchema,
    prepared: date.optional(),
    lessonReminder: date.optional(),
    themeDate: date.optional(),
    notes: z.array(noteSchema).max(500),
    theme: skill,
    draft: draftSchema.nullable(),
    lessons: z.array(lessonSchema).max(1000),
  })
  .refine(
    ({ lessons }) => new Set(lessons.map((l) => l.id)).size === lessons.length,
  );
export type Data = z.infer<typeof dataSchema>;
export type Attempt = {
  id: string;
  exercise_id: string;
  version: number;
  correct: boolean;
  choice: number;
  created_at: string;
};
export function emptyData(): Data {
  return {
    profile: {
      name: "",
      stage: "",
      gearbox: "",
      initialMinutes: null,
      nextLesson: "",
      exam: "",
      ai: false,
      analytics: false,
      step: 0,
      ready: false,
    },
    notes: [],
    draft: null,
    lessons: [],
    theme: null,
  };
}
// Formatting a long conversation used to construct a formatter per message
// on every keystroke. Reuse the locale rules only, never the date itself.
const parisDay = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" });
const parisLong = new Intl.DateTimeFormat("fr-FR", {
  timeZone: "Europe/Paris",
  day: "numeric",
  month: "long",
  year: "numeric",
});
export function today(now = new Date()) {
  return parisDay.format(now);
}
export function frenchDate(iso: string) {
  const date = new Date(iso.length === 10 ? iso + "T12:00Z" : iso);
  return Number.isNaN(date.valueOf())
    ? date.toString()
    : parisLong.format(date);
}
export const attemptSchema = z.object({
  id: z.uuid(),
  exercise_id: z.string().max(80),
  choice: z.int().nonnegative(),
  version: z.int().positive(),
});
export type Answer = z.infer<typeof attemptSchema>;
export { guestKey } from "./guest";
export const guestSchema = attemptSchema.extend({
  expires: z.int().positive(),
});
