import { z } from "zod";
import { exercises, skills, type Skill } from "../catalog";
import { safeSentence } from "./safety";

const uuid = z.uuid();
export const chatInput = z.strictObject({
  conversationId: uuid,
  id: uuid,
  text: z.string().trim().min(1).max(1200),
});

export const analysisInput = z.strictObject({
  userId: uuid,
  lessonId: uuid,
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
// Do not let a model recommend a regulatory card. Only the server can
// choose a verified source in response to a matched question.
export const reflectionExercises = exercises.filter(
  (e) => e.status === "published" && !e.source,
);
const ids = reflectionExercises.map((e) => e.id);
export const analysisOutput = z.strictObject({
  successes: z.array(observation).max(4),
  difficulties: z.array(observation).max(4),
  reportedFeedback: z
    .array(observation.extend({ source: z.literal("reported") }))
    .max(4),
  clarifyingQuestion: suggestion,
  proposedGoal: suggestion,
  exerciseId: z.enum(ids as [string, ...string[]]).nullable(),
  nextLessonQuestion: suggestion,
});

export type Analysis = z.infer<typeof analysisOutput>;

export function validateAnalysis(raw: unknown, story: string, gearbox: string) {
  const result = analysisOutput.parse(raw);
  const observations = [
    ...result.successes,
    ...result.difficulties,
    ...result.reportedFeedback,
  ];
  const quoted = story.toLocaleLowerCase("fr-FR");
  for (const obs of observations) {
    if (
      !quoted.includes(obs.text.toLocaleLowerCase("fr-FR")) ||
      (obs.skill === "embrayage" && gearbox !== "manual")
    ) {
      throw new Error("inconsistent_observation");
    }
  }
  for (const text of [
    result.proposedGoal,
    result.clarifyingQuestion,
    result.nextLessonQuestion,
  ]) {
    if (
      text &&
      (!safeSentence(text, gearbox !== "manual") || text.split("?").length > 2)
    ) {
      throw new Error("invalid_suggestion");
    }
  }
  if (
    result.exerciseId &&
    !reflectionExercises.some(
      (e) =>
        e.id === result.exerciseId &&
        e.status === "published" &&
        (e.gearbox === "all" || e.gearbox === gearbox),
    )
  ) {
    throw new Error("invalid_exercise");
  }
  return result;
}
