import { z } from "zod";
import type { Plan } from "@/lib/billing/policy";
import { available } from "@/lib/practice";
import { exercises, skillList, skills } from "@/lib/catalog";
import {
  detectSkill,
  exerciseFor,
  monitorQuestion,
  draftSchema,
  emptyLesson,
  localReview,
  mergeLesson,
  type Draft,
  type Lesson,
} from "@/lib/coach";
import { type Attempt, type Data, today } from "@/lib/model";
import { guard } from "@/lib/ai/safety";
import { fold } from "@/lib/ai/stop";
import {
  activityObjective,
  matchesObjective,
  objectiveFor,
} from "@/lib/v2/coaching";

type ReviewOptions = {
  draft?: Draft;
  day: string;
  profile: Data["profile"];
  attempts: Attempt[];
  plan: Plan;
};
const fields = [
  "work",
  "success",
  "difficulty",
  "feedback",
  "feeling",
] as const;
type Field = (typeof fields)[number];

// Only explicit calendar references. An empty date remains a required input
// in the review, outside the validated Draft until the student fills it in.
function dateIn(s: string, day: string) {
  const match = s.match(
    /\b(\d{4}-\d{2}-\d{2})\b|\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/,
  );
  if (match) {
    const date =
      match[1] ??
      [match[4], match[3].padStart(2, "0"), match[2].padStart(2, "0")].join(
        "-",
      );
    return z.iso.date().safeParse(date).success ? date : "";
  }
  if (/\baujourd'hui\b/.test(s)) return day;
  if (/\bhier\b/.test(s)) {
    const days = /\bavant[- ]hier\b/.test(s) ? 2 : 1;
    return new Date(Date.parse(day) - days * 86400000)
      .toISOString()
      .slice(0, 10);
  }
  return "";
}

export function suggest(
  lesson: Lesson,
  { profile, attempts, plan }: ReviewOptions,
) {
  const next = localReview(lesson, "", profile.gearbox, attempts).lesson;
  // A reported remark can motivate an optional next step. It cannot
  // become a difficulty or a skill rating on the student's behalf.
  if (!next.skill && !next.goal) {
    const detail = next.feedback || next.work || next.success;
    const topic = detectSkill(detail, profile.gearbox);
    if (topic) {
      next.skill = topic;
      next.goal = "Revoir le thème « " + skills[topic] + " » avec mon moniteur";
      next.question = monitorQuestion(topic);
      next.objectiveId = objectiveFor(topic, detail);
      next.exerciseId =
        exerciseFor(topic, profile.gearbox, attempts, null, next.objectiveId)
          ?.id ?? null;
    }
  }
  if (plan === "free") {
    delete next.objectiveId;
    delete next.observations;
    next.exerciseId = null;
    delete next.exerciseVersion;
  }
  return next;
}

/** Local, temporary worksheet. Accept only final learner turns from the
 * adapter. Never send these turns to analysis, chat or the student API. */
export function voiceSummary(
  lines: readonly string[],
  options: ReviewOptions,
  id: string,
) {
  const { draft, day, profile } = options;
  const manual = draft?.lesson;
  const lesson = { ...(manual ?? emptyLesson(id, "")) };
  const quotes: Record<Field, string[]> = {
    work: [],
    success: [],
    difficulty: [],
    feedback: [],
    feeling: [],
  };
  const unassigned: string[] = [];
  let requestedGoal = "";
  let date = "",
    minutes: number | null = null;
  const manualStory = draft?.step === "story" ? draft.story : "";
  for (const [index, turn] of [manualStory, ...lines].entries()) {
    const correcting =
      /^(?:non\b|je (?:corrige|rectifie|voulais dire)\b|en fait\b|plutot\b)/.test(
        fold(turn.trim()),
      );
    const updated = new Set<Field>();
    for (const sentence of turn.split(/(?<=[.!?])\s+|\n+/)) {
      const text = sentence.trim();
      const words = fold(text);
      if (!text || /^(?:oui|non|merci|d'accord|ok)[.! ]*$/.test(words))
        continue;
      const warning = guard(text);
      if (warning?.stop || warning?.rejected) continue;
      if (text.length > 2000 || text.endsWith("?")) {
        unassigned.push(text);
        continue;
      }
      if (
        /^(?:(?:non|en fait|je corrige)[, ]+)?(?:mon (?:prochain )?objectif\b|(?:pour la prochaine lecon[, ]+)?je (?:veux|voudrais|souhaite) (?:mieux|revoir|retravailler|travailler|anticiper|apprendre|ameliorer|progresser|reussir)\b)/.test(
          words,
        )
      ) {
        if (!requestedGoal || correcting) requestedGoal = text;
        else if (requestedGoal !== text) unassigned.push(text);
        continue;
      }
      const when = dateIn(words, day);
      if (when) date = when;
      // One bounded sentence per call prevents localReview's historical
      // 2,000-character display cap from silently shortening a longer turn.
      const extracted = localReview(
        emptyLesson(lesson.id, ""),
        text,
        profile.gearbox,
        [],
      ).lesson;
      if (extracted.minutes) minutes = extracted.minutes;
      if (
        !extracted.difficulty &&
        !extracted.feedback &&
        /(?:j'ai hesite|j'ai oublie|je me suis trompe|ma difficulte|du mal a|c'etait difficile|je n'ai pas pu)/.test(
          words,
        )
      )
        extracted.difficulty = text;
      if (
        !extracted.success &&
        !extracted.feedback &&
        /(?:ma reussite|j'ai progresse|c'etait mieux)/.test(words)
      )
        extracted.success = text;
      let assigned = false;
      for (const field of fields) {
        const value = extracted[field];
        if (!value) continue;
        if (index === 0) {
          if (!lesson[field]) lesson[field] = value;
          else if (!lesson[field].includes(value)) unassigned.push(value);
          assigned = true;
          continue;
        }
        if (correcting && !updated.has(field)) quotes[field] = [];
        if (!quotes[field].includes(value)) quotes[field].push(value);
        updated.add(field);
        assigned = true;
      }
      if (!assigned && !when && !extracted.minutes) unassigned.push(text);
    }
  }
  if (!lesson.date) lesson.date = date;
  else if (date && date !== lesson.date) unassigned.push(date);
  if (!lesson.minutes) lesson.minutes = minutes;
  else if (minutes && minutes !== lesson.minutes)
    unassigned.push(minutes + " min");
  for (const field of fields) {
    const values = [lesson[field], ...quotes[field]].filter(Boolean);
    lesson[field] = [...new Set(values)].join("\n");
  }
  const proposed = suggest(lesson, options);
  if (requestedGoal) {
    const topic = detectSkill(requestedGoal, profile.gearbox) ?? proposed.skill;
    if (topic && !manual?.goal && (!manual?.skill || manual.skill === topic)) {
      proposed.goal = requestedGoal;
      proposed.skill = topic;
      proposed.question = manual?.question || monitorQuestion(topic);
      if (options.plan !== "free") {
        proposed.objectiveId =
          manual?.objectiveId ?? objectiveFor(topic, requestedGoal);
        const exercise = exerciseFor(
          topic,
          profile.gearbox,
          options.attempts,
          manual?.exerciseId,
          proposed.objectiveId,
        );
        proposed.exerciseId = exercise?.id ?? null;
        proposed.exerciseVersion = exercise?.version;
      }
    } else unassigned.push(requestedGoal);
  }
  return { lesson: proposed, unassigned, requestedGoal };
}

export function voiceConfirmation(
  data: Data,
  edited: Lesson,
  options: ReviewOptions,
  replace: boolean,
): { error: string } | { draft: Draft; data: Data } {
  const { draft, day, plan, profile } = options;
  if ((draft || data.draft) && !replace)
    return {
      error:
        "Confirme le remplacement du brouillon ou abandonne pour le garder.",
    };
  if (
    (data.draft && data.draft.lesson.id !== edited.id) ||
    data.lessons.some((x) => x.id === edited.id)
  )
    return {
      error:
        "Le suivi a changé. Vérifie le bilan déjà enregistré avant de continuer.",
    };
  const lesson = { ...edited };
  if (!lesson.date || lesson.date > day)
    return {
      error: "Précise la date de ta leçon, aujourd’hui ou un jour passé.",
    };
  const text = [
    ...fields.map((k) => lesson[k]),
    lesson.precision,
    lesson.followUp?.text,
    lesson.goal,
    lesson.question,
  ].join(" ");
  const warning = guard(text);
  if (warning?.stop || warning?.rejected) return { error: warning.text };
  if (
    !lesson.minutes &&
    !lesson.followUp &&
    !lesson.precision?.trim() &&
    !lesson.goal.trim() &&
    !fields.some((k) => lesson[k].trim())
  )
    return {
      error: "Ajoute au moins un élément de ta leçon avant de valider.",
    };
  if (lesson.skill && !skillList(profile.gearbox).includes(lesson.skill))
    return { error: "Choisis un thème compatible avec ta boîte." };
  if (plan === "free") {
    delete lesson.objectiveId;
    delete lesson.observations;
    lesson.exerciseId = null;
    delete lesson.exerciseVersion;
  }
  if (lesson.exerciseId && !activityObjective(lesson.exerciseId)) {
    const exercise = exercises.find(
      (x) =>
        x.id === lesson.exerciseId &&
        x.skill === lesson.skill &&
        matchesObjective(x.id, lesson.objectiveId) &&
        available(x, plan, profile, day),
    );
    if (!exercise)
      return {
        error: "Cet exercice n’est plus disponible. Modifie la proposition.",
      };
    lesson.exerciseVersion = exercise.version;
  }
  const parsed = draftSchema.safeParse({
    step: "review",
    story: "",
    prompt: "",
    clarification: "",
    lesson,
  });
  if (!parsed.success)
    return {
      error:
        "Vérifie la date, la durée de 1 à 1 440 minutes et la limite de 2 000 caractères par champ.",
    };
  return { draft: parsed.data, data: mergeLesson(data, parsed.data.lesson) };
}

export function voiceOptions(
  data: Data,
  attempts: Attempt[],
  plan: Plan,
  draft?: Draft,
): ReviewOptions {
  return {
    draft: draft ?? data.draft ?? undefined,
    day: today(),
    profile: data.profile,
    attempts,
    plan,
  };
}
