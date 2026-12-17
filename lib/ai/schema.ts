import { z } from "zod";
import { exercises, skills, type Skill } from "../catalog";
import type { Candidate } from "./revision";
import { redact, safeSentence } from "./safety";

const uuid = z.uuid();
export const chatInput = z.strictObject({
  conversationId: uuid,
  vocal: z.boolean().optional(),
  localOnly: z.literal(true).optional(),
  intent: z
    .enum(["raconter", "preparer", "commencer", "revoir", "bilan"])
    .optional(),
  goalId: uuid.optional(),
  date: z.iso.date().optional(),
  id: uuid,
  text: z.string().trim().min(1).max(1200),
});

export const analysisInput = z.strictObject({
  userId: uuid,
  lessonId: uuid,
  requestId: uuid.optional(),
  text: z.string().trim().min(1).max(5000),
  clarification: z.string().trim().max(800).optional(),
});

const skill = z.enum(Object.keys(skills) as [Skill, ...Skill[]]).nullable();

const observation = z.strictObject({
  text: z.string().trim().min(1).max(400),
  skill,
  source: z.literal("student"),
});

const suggestion = z.string().trim().min(1).max(300).nullable();
// A published source and a permitted use are independent conditions.
const coachingIds = new Set([
  "cycliste",
  "giratoire-decision",
  "giratoire-regard",
  "angles-morts",
  "anticiper-ballon",
  "creneau",
  "stress",
  "preparer-examen",
  "premiere-lecon",
  "demarrage-manuel",
]);
export const reflectionExercises = exercises.filter(
  (e) => e.status === "published" && coachingIds.has(e.id),
);
export const analysisOutput = z.strictObject({
  successes: z.array(observation).max(4),
  difficulties: z.array(observation).max(4),
  reportedFeedback: z
    .array(observation.extend({ source: z.literal("reported") }))
    .max(4),
  clarifyingQuestion: suggestion,
  proposedGoal: suggestion,
  exerciseId: z.string().min(1).max(128).nullable(),
  nextLessonQuestion: suggestion,
});
export type Analysis = z.infer<typeof analysisOutput>;

export function excerptFits(excerpt: string, story: string) {
  return (
    !!excerpt.trim() &&
    story.includes(excerpt) &&
    redact(story).includes(excerpt) &&
    !/\[(?:personne|masqué)\]/u.test(excerpt)
  );
}

export function validateAnalysis(
  raw: unknown,
  story: string,
  gearbox: string,
  candidates?: readonly Candidate[],
) {
  const result = analysisOutput.parse(raw);
  const observations = [
    ...result.successes,
    ...result.difficulties,
    ...result.reportedFeedback,
  ];
  for (const obs of observations) {
    if (
      !excerptFits(obs.text, story) ||
      (obs.skill === "embrayage" && gearbox !== "manual")
    )
      throw new Error("inconsistent_observation");
  }
  for (const text of [
    result.proposedGoal,
    result.clarifyingQuestion,
    result.nextLessonQuestion,
  ]) {
    if (
      text &&
      (!safeSentence(text, gearbox !== "manual") || text.split("?").length > 2)
    )
      throw new Error("invalid_suggestion");
  }
  if (result.exerciseId) {
    const allowed =
      candidates ??
      reflectionExercises.filter(
        (e) => e.gearbox === "all" || e.gearbox === gearbox,
      );
    if (!allowed.some((e) => e.id === result.exerciseId))
      throw new Error("invalid_exercise");
  }
  return result;
}

export type OralInput = {
  question: string;
  answer: string;
  criteria: { id: string; text: string }[];
  minimum: number;
};

export const oralOutput = z.strictObject({
  verdict: z.enum(["correct", "incomplet", "incorrect", "incertain"]),
  recognized: z.array(
    z.strictObject({ id: z.string(), quote: z.string().min(1) }),
  ),
  missing: z.array(z.string()),
});

export function validateOral(raw: unknown, input: OralInput) {
  const grade = oralOutput.parse(raw);
  const remaining = new Set(input.criteria.map((c) => c.id));
  for (const { id, quote } of grade.recognized) {
    if (!remaining.delete(id) || !excerptFits(quote, input.answer))
      throw new Error("invalid_evidence");
  }
  for (const id of grade.missing)
    if (!remaining.delete(id)) throw new Error("invalid_criterion");
  if (remaining.size) throw new Error("missing_criterion");
  return grade;
}
