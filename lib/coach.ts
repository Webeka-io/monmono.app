import { z } from "zod";
import {
  exercises,
  skills,
  skillList,
  type Exercise,
  type Skill,
} from "./catalog";
import {
  factSchema,
  factsMatch,
  objectiveIdSchema,
  objectiveFor,
  matchesObjective,
  withFacts,
} from "./v2/coaching";
import { objectives } from "./v2/objectives";
import type { Attempt, Data, Profile } from "./model";

const text = z.string().max(2000);
const followUpSchema = z.object({
  id: z.uuid(),
  skill: z.enum(skillsKeys()),
  objectiveId: objectiveIdSchema.nullable().optional(),
  result: z.enum(["alone", "help", "hard", "skipped", "other"]),
  text,
});

function skillsKeys() {
  return Object.keys(skills) as Skill[];
}

export const lessonSchema = z
  .object({
    id: z.uuid(),
    date: z.iso.date(),
    minutes: z.number().int().min(1).max(1440).nullable(),
    work: text,
    precision: text.optional(),
    success: text,
    difficulty: text,
    feedback: text,
    feeling: text,
    skill: z.enum(skillsKeys()).nullable(),
    goal: text,
    question: text,
    // Publication can end long after a lesson. Keep its original reference readable.
    exerciseId: z.string().min(1).max(128).nullable(),
    exerciseVersion: z
      .union([z.int().positive(), z.string().min(1).max(32)])
      .optional(),
    objectiveId: objectiveIdSchema.nullable().optional(),
    observations: z.array(factSchema).max(32).optional(),
    followUp: followUpSchema.nullable(),
  })
  .refine((value) => factsMatch(value));

export type Lesson = z.infer<typeof lessonSchema>;

export const draftSchema = z.object({
  step: z.enum(["story", "clarify", "review"]),
  story: z.string().max(4000),
  lesson: lessonSchema,
  // Preserve manual fields when going back from automated review.
  initial: lessonSchema.optional(),
  clarification: text,
  prompt: text,
});
export type Draft = z.infer<typeof draftSchema>;
type Gearbox = Profile["gearbox"];

export function emptyLesson(id: string, date: string): Lesson {
  return {
    id,
    date,
    minutes: null,
    work: "",
    success: "",
    difficulty: "",
    feedback: "",
    feeling: "",
    skill: null,
    goal: "",
    question: "",
    exerciseId: null,
    followUp: null,
  };
}

/** One owner-scoped compare-and-swap persists the entire result, never the raw story. */
export function mergeLesson(data: Data, lesson: Lesson): Data {
  if (
    lesson.objectiveId &&
    lesson.skill &&
    !matchesTopic(lesson.skill, lesson.objectiveId)
  ) {
    lesson = {
      ...lesson,
      objectiveId: objectiveFor(lesson.skill, lesson.goal),
    };
  }
  const replacing = data.lessons.some((previous) => previous.id === lesson.id);
  const lessons = replacing
    ? data.lessons.map((previous) =>
        previous.id === lesson.id ? lesson : previous,
      )
    : [...data.lessons, lesson];
  const nextLesson = data.profile.nextLesson;
  const clearTheme =
    !replacing &&
    (lesson.goal.trim() ||
      (lesson.followUp?.result === "alone" &&
        lesson.followUp.skill === data.theme));
  return cleanFollowUps({
    ...data,
    lessonReminder:
      nextLesson === lesson.date ? undefined : data.lessonReminder,
    profile: {
      ...data.profile,
      nextLesson: nextLesson?.slice(0, 10) === lesson.date ? "" : nextLesson,
    },
    draft: data.draft?.lesson.id === lesson.id ? null : data.draft,
    theme: clearTheme ? null : data.theme,
    themeDate: clearTheme ? undefined : data.themeDate,
    lessons,
  });
}

function matchesTopic(skill: Skill, id: string) {
  return objectives.some(
    (o) =>
      o.id === id &&
      (o.skillV1 === skill || (id === "C1.6" && skill === "embrayage")),
  );
}
function simplify(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replaceAll("’", "'")
    .replaceAll("œ", "oe")
    .trim();
}

const patterns: [Skill, RegExp][] = [
  ["giratoires", /giratoire|rond[ -]?point/],
  ["controles", /angle[s]? mort|retro|control|clignot/],
  ["manoeuvres", /creneau|manoeuvre|marche arriere|garer|stationn|bataille/],
  ["embrayage", /embray|vitesses|patinage|retrograd/],
  ["installation", /install|siege|ceinture|position de conduite/],
  ["commandes", /commande|demarr|caler|calage/],
  ["trajectoire", /trajectoire|virage|volant/],
  ["insertion", /insert|inserer|voie d'acceleration/],
  ["voies", /voie[s]? rapide|autoroute/],
  ["priorites", /priorit|intersection|carrefour|stop/],
  ["allure", /vitesse|allure|frein/],
  ["anticipation", /anticip|regard|reper|loin|trop tard/],
  ["autonomie", /autonom|itineraire/],
  ["stress", /stress|confiance|angoiss|peur/],
  ["examen", /examen|inspecteur/],
];

export function detectSkill(value: string, gearbox: Gearbox): Skill | null {
  const words = simplify(value);
  return (
    patterns.find(
      ([key, pattern]) =>
        pattern.test(words) && skillList(gearbox).includes(key),
    )?.[0] ?? null
  );
}

type DatedSkill = {
  id: string;
  skill: Skill;
  date: string;
  objectiveId?: string | null;
};
type Goal = DatedSkill & {
  goal: string;
  question: string;
  exerciseId: string | null;
};
type Obstacle = DatedSkill & { detail: string; confirmed: boolean };
type Priority = {
  goal: string;
  reason: string;
  skill: Skill;
  question: string;
  exercise: Exercise | null;
  objectiveId: string | null;
};

function timeline(data: Data) {
  return [...data.notes, ...data.lessons].sort((a, b) =>
    a.date.localeCompare(b.date),
  );
}

/**
 * Fold only confirmed evidence in lesson order. Quiz results cannot affect
 * practice. A follow-up about a forgotten/replaced goal has no effect.
 */
function evidence(data: Data) {
  const visible = skillList(data.profile.gearbox);
  const goals = new Map<string, Goal>();
  const resolved = new Set<Skill>();
  const obstacles: Obstacle[] = [];

  for (const item of timeline(data)) {
    const { id, date, skill } = item;
    if ("followUp" in item && item.followUp) {
      const follow = item.followUp;
      const previous = goals.get(follow.id);
      if (
        previous?.skill === follow.skill &&
        (!follow.objectiveId || previous.objectiveId === follow.objectiveId)
      ) {
        if (follow.result === "alone") {
          resolved.add(follow.skill);
          for (const [key, other] of goals) {
            if (
              other.skill === follow.skill &&
              (!follow.objectiveId || follow.objectiveId === other.objectiveId)
            )
              goals.delete(key);
          }
          for (let i = obstacles.length - 1; i >= 0; i--) {
            if (
              obstacles[i].skill === follow.skill &&
              (!follow.objectiveId ||
                follow.objectiveId === obstacles[i].objectiveId)
            )
              obstacles.splice(i, 1);
          }
        } else if (follow.result === "hard" || follow.result === "help") {
          if (!obstacles.some((o) => o.id === id)) {
            const match = obstacles.find((o) => o.id === previous.id);
            obstacles.push({
              id,
              date,
              skill: follow.skill,
              objectiveId: previous.objectiveId,
              detail: match?.detail || previous.goal,
              confirmed: true,
            });
          }
        }
      }
    }
    const topic =
      skill ||
      ("kind" in item ? detectSkill(item.text, data.profile.gearbox) : null);
    const linked =
      "observations" in item
        ? (item.observations?.filter((f) => f.kind === "difficulty") ?? [])
        : [];
    for (const fact of linked) {
      const linkedSkill = objectives.find(
        (o) => o.id === fact.objectiveId,
      )?.skillV1;
      if (!linkedSkill || !visible.includes(linkedSkill)) continue;
      resolved.delete(linkedSkill);
      obstacles.push({
        id,
        date,
        skill: linkedSkill,
        objectiveId: fact.objectiveId,
        detail: fact.text,
        confirmed: true,
      });
    }
    if (!topic || !visible.includes(topic)) continue;
    const goal =
      "kind" in item ? (item.kind === "goal" ? item.text : "") : item.goal;
    if (goal.trim()) {
      resolved.delete(topic);
      goals.set(id, {
        id,
        date,
        goal,
        objectiveId:
          item.objectiveId === undefined
            ? objectiveFor(topic, goal)
            : item.objectiveId,
        skill: topic,
        question: "question" in item ? item.question : "",
        exerciseId: "exerciseId" in item ? item.exerciseId : null,
      });
    }
    const difficulty =
      "kind" in item
        ? item.kind === "difficulty"
          ? item.text
          : ""
        : item.difficulty;
    if (difficulty.trim() && !linked.length) {
      resolved.delete(topic);
      obstacles.push({
        id,
        date,
        skill: topic,
        objectiveId:
          item.objectiveId === undefined
            ? objectiveFor(topic, difficulty)
            : item.objectiveId,
        detail: difficulty,
        confirmed: !("kind" in item),
      });
    }
  }
  return { goal: [...goals.values()].at(-1) ?? null, resolved, obstacles };
}

export function activeGoal(data: Data): Goal | null {
  return evidence(data).goal;
}

export type PracticeState = "resolved" | "active" | "unknown";

/** Reuse the same pass as activeGoal and openDifficulties, without quiz results or drafts. */
export function practiceProgress(
  data: Data,
): ReadonlyMap<Skill, PracticeState> {
  const { goal, obstacles, resolved } = evidence(cleanFollowUps(data));
  const active = new Set(obstacles.map(({ skill }) => skill));
  if (goal) active.add(goal.skill);

  const states = new Map<Skill, PracticeState>();
  for (const skill of skillList(data.profile.gearbox)) {
    if (skill === "stress" || skill === "examen") continue;
    states.set(
      skill,
      active.has(skill)
        ? "active"
        : resolved.has(skill)
          ? "resolved"
          : "unknown",
    );
  }
  return states;
}

export function exerciseFor(
  skill: Skill,
  gearbox: Gearbox,
  attempts: Attempt[],
  preferred?: string | null,
  objectiveId?: string | null,
): Exercise | null {
  const matches = exercises.filter(
    (ex) =>
      ex.skill === skill &&
      matchesObjective(ex.id, objectiveId) &&
      ex.status === "published" &&
      (ex.gearbox === "all" || ex.gearbox === gearbox),
  );
  const previous = attempts
    .slice()
    .sort((a, b) => b.created_at.localeCompare(a.created_at))[0]?.exercise_id;
  return (
    matches.find((ex) => ex.id === preferred && ex.id !== previous) ??
    matches.find((ex) => ex.id !== previous) ??
    matches[0] ??
    null
  );
}

const giratoireQuestion =
  "Quels indices t’aident à décider si tu peux t’engager dans ce giratoire ?";
export function monitorQuestion(skill: Skill) {
  if (skill === "giratoires") return giratoireQuestion;
  if (skill === "anticipation")
    return "Quels indices pourrais-je repérer plus tôt pour anticiper un danger ?";
  if (skill === "examen")
    return "Quel point concret pourrais-je retravailler avant l’examen ?";
  if (skill === "installation")
    return "Comment vérifier ensemble que je suis bien installé au volant ?";
  if (skill === "stress")
    return "Peut-on préparer ensemble le moment où je ressens le plus de pression ?";
  return `Sur le thème « ${skills[skill]} », à quel moment as-tu dû me guider ?`;
}

function dayDistance(later: string, earlier: string) {
  return (Date.parse(later) - Date.parse(earlier)) / 86400000;
}

function recurrence(obstacles: Obstacle[], today: string) {
  const seen = new Map<string, Set<string>>();
  const repeated = new Set<string>();
  for (const { id, date, skill, detail, confirmed } of obstacles) {
    if (
      !confirmed ||
      skill === "stress" ||
      dayDistance(today, date) > 30 ||
      date > today
    )
      continue;
    // Comparing skill alone would conflate finding a vehicle with deciding to enter.
    const key = skill + ":" + simplify(detail).replace(/[.!?]+$/, "");
    const sessions = seen.get(key) ?? new Set<string>();
    sessions.add(id);
    seen.set(key, sessions);
    if (sessions.size >= 2) repeated.add(id);
  }
  return repeated;
}

export function priority(
  data: Data,
  attempts: Attempt[],
  today: string,
): Priority {
  const { gearbox, stage, exam } = data.profile;
  const { goal, obstacles, resolved } = evidence(data);
  const pick = (
    skill: Skill,
    reason: string,
    title?: string,
    question?: string,
    preferred?: string | null,
    objectiveId: string | null = objectiveFor(skill, title || ""),
  ) => ({
    skill,
    objectiveId,
    reason,
    goal: title || skills[skill],
    question: question || monitorQuestion(skill),
    exercise: exerciseFor(skill, gearbox, attempts, preferred, objectiveId),
  });
  const date = (iso: string) =>
    new Date(iso).toLocaleDateString("fr-FR", {
      timeZone: "Europe/Paris",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  if (data.theme && skillList(gearbox).includes(data.theme)) {
    return pick(
      data.theme,
      data.themeDate
        ? "Tu as choisi ce thème le " + date(data.themeDate) + "."
        : "Tu as choisi ce thème pour ton entraînement.",
    );
  }
  if (goal) {
    return pick(
      goal.skill,
      `Objectif que tu as validé le ${date(goal.date)}.`,
      goal.goal,
      goal.question,
      goal.exerciseId,
      goal.objectiveId,
    );
  }
  const recurring = recurrence(obstacles, today);
  const latest = obstacles.findLast((item) => recurring.has(item.id));
  if (latest)
    return pick(
      latest.skill,
      `Difficulté récurrente sur plusieurs leçons, signalée le ${date(latest.date)}.`,
      latest.detail,
      undefined,
      null,
      latest.objectiveId,
    );
  const recent = obstacles.at(-1);
  if (recent)
    return pick(
      recent.skill,
      `Point à reprendre signalé le ${date(recent.date)}.`,
      recent.detail,
      undefined,
      null,
      recent.objectiveId,
    );
  if (
    stage === "beginner" &&
    !data.lessons.length &&
    !resolved.has("installation")
  ) {
    return pick(
      "installation",
      "Tu prépares ta première leçon.",
      "Préparer ta première leçon",
    );
  }
  const feeling = timeline(data).findLast((item) => {
    const report =
      "feeling" in item
        ? item.feeling
        : item.kind === "feeling"
          ? item.text
          : "";
    return (
      /stress|peur|angoiss|manque de confiance|pression/.test(
        simplify(report),
      ) && !/pas (?:de )?stress|plus (?:de )?stress/.test(simplify(report))
    );
  });
  if (
    feeling &&
    !resolved.has("stress") &&
    dayDistance(today, feeling.date) <= 30 &&
    today >= feeling.date
  ) {
    return pick(
      "stress",
      "Tu as parlé de ton ressenti le " + date(feeling.date) + ".",
      "Repérer ce qui te met sous pression",
    );
  }
  if (
    (stage === "exam" ||
      stage === "retry" ||
      (exam && exam >= today && dayDistance(exam, today) <= 30)) &&
    !resolved.has("examen")
  ) {
    return pick(
      "examen",
      stage === "retry"
        ? "Tu prépares un nouvel essai."
        : exam && exam >= today
          ? `Examen prévu le ${date(exam)}.`
          : "Tu prépares l’examen.",
      "Préparer l’examen",
      "",
      "preparer-examen",
    );
  }
  const topic = [
    "anticipation",
    "autonomie",
    "controles",
    ...skillList(gearbox),
  ] as Skill[];
  return pick(
    topic.find((skill) => !resolved.has(skill)) ?? "autonomie",
    "Suggestion de Paco pour démarrer un entraînement libre.",
    undefined,
    undefined,
    "anticiper-ballon",
  );
}

export const decisionPrompt =
  "Tu vois les véhicules. À quel moment hésites-tu à décider de t’engager ?";
export const giratoirePrompt =
  "Quand tu arrives au giratoire, tu repères les voitures trop tard ou tu les vois mais tu hésites à t’engager ?";
export const decision = "Je les vois mais je n’arrive pas à décider";
export const perception = "Je repère les voitures trop tard";

function duration(story: string) {
  const match = simplify(story).match(
    /\b(?:(?:j'ai (?:fait|conduit|roule)|lecon de|pendant)\s+|^)(?:(une?|deux|trois|quatre|\d{1,2})\s*(?:heures?|h)\s*(\d{1,2})?|([1-9]\d{0,2})\s*min(?:utes?)?)\b/,
  );
  if (!match) return null;
  const numbers: Record<string, number> = {
    un: 1,
    une: 1,
    deux: 2,
    trois: 3,
    quatre: 4,
  };
  const value =
    Number(match[3]) ||
    (numbers[match[1]] || Number(match[1])) * 60 + Number(match[2] || 0);
  return value >= 1 && value <= 1440 ? value : null;
}

function proposals(
  skill: Skill,
  gearbox: Gearbox,
  attempts: Attempt[],
  detail: string,
) {
  let goal = `Retravailler le thème « ${skills[skill]} »`;
  let question = monitorQuestion(skill);
  let preferred: string | null = null;
  if (skill === "giratoires") {
    const words = simplify(detail);
    if (/decid|hesit|engag|choisir/.test(words)) {
      goal = "Travailler la prise de décision en giratoire";
      preferred = "giratoire-decision";
    } else if (/reper|trop tard|regard|pas vu/.test(words)) {
      goal = "Repérer les véhicules plus tôt à l’approche du giratoire";
      preferred = "giratoire-regard";
      question =
        "À quel moment et où regarder pour repérer les voitures plus tôt ?";
    }
  }
  return {
    skill,
    goal,
    question,
    exerciseId:
      exerciseFor(
        skill,
        gearbox,
        attempts,
        preferred,
        objectiveFor(skill, detail),
      )?.id ?? null,
  };
}

/** Extract quotes, never turn a reported comment into a personal difficulty. */
export function localReview(
  lesson: Lesson,
  story: string,
  gearbox: Gearbox,
  attempts: Attempt[],
) {
  const pieces = story
    .split(
      /(?<=[.!?])\s+|[\n;]+|,?\s+mais\s+(?=mon moniteur|ma monitrice|mon enseignant|mon instructeur)/i,
    )
    .map((piece) => piece.trim())
    .filter((piece) => piece && !piece.endsWith("?"));
  const direct: string[] = [];
  const reports: string[] = [];
  for (const piece of pieces) {
    if (/moniteur|monitrice|enseignant|instructeur/.test(simplify(piece)))
      reports.push(piece);
    else direct.push(...piece.split(/,?\s+mais\s+/i));
  }
  const quote = (predicate: RegExp) =>
    direct
      .filter((piece) => predicate.test(simplify(piece)))
      .join("\n")
      .slice(0, 2000);
  const updated = {
    ...lesson,
    minutes: lesson.minutes ?? duration(story),
    work:
      lesson.work ||
      quote(/j'ai (?:travaille|pratique|revu)|on a (?:fait|vu|travaille)/),
    success:
      lesson.success ||
      quote(
        /j'ai (?:bien |enfin )?(?:reussi|assure|maitrise)|j'y suis arrive|je suis fier/,
      ),
    difficulty:
      lesson.difficulty ||
      quote(
        /je n'(?:ai pas reussi|arrive pas)|je galere|j'hesite|j'ai (?:du mal|rate|cale)|difficile|j'ai eu (?:du mal|des difficultes)/,
      ),
    feedback: lesson.feedback || reports.join("\n").slice(0, 2000),
    feeling:
      lesson.feeling ||
      quote(/stress|confiance|peur|angoiss|je me sens|a l'aise/),
  };
  const skill = detectSkill(updated.difficulty, gearbox);
  const giratoire =
    (skill || detectSkill(updated.feedback, gearbox)) === "giratoires";
  const unclear =
    giratoire &&
    !/decid|hesit|engag|reper|pas vu/.test(simplify(updated.difficulty));
  const reviewed =
    skill && !updated.goal
      ? {
          ...updated,
          ...proposals(skill, gearbox, attempts, updated.difficulty),
        }
      : updated;
  const hesitation =
    giratoire &&
    /hesit/.test(simplify(updated.difficulty)) &&
    /vois|repere|vu /.test(simplify(updated.difficulty));
  return {
    lesson: withFacts(reviewed, gearbox),
    prompt: hesitation ? decisionPrompt : unclear ? giratoirePrompt : "",
  };
}

/** A clarification can be declined. Save only what the learner actually says. */
export function clarify(
  draft: Draft,
  gearbox: Gearbox,
  attempts: Attempt[],
): Lesson {
  const { lesson, prompt } = draft;
  const answer = draft.clarification.trim();
  if (!answer || simplify(answer) === "je ne sais pas") return lesson;
  // An open model question could concern a success, a feeling or a comment.
  // Never infer its category from the question or create a goal from that reply.
  if (prompt !== giratoirePrompt) return { ...lesson, precision: answer };
  const skill = "giratoires";
  return withFacts(
    {
      ...lesson,
      difficulty: answer,
      objectiveId: "C2.6",
      ...proposals(skill, gearbox, attempts, answer),
    },
    gearbox,
  );
}

/** Only display unresolved observations in the current summary. Keep confirmed history intact. */
export function openDifficulties(data: Data, today: string) {
  const { obstacles } = evidence(data);
  const recurring = recurrence(obstacles, today);
  return obstacles
    .map((obstacle) => ({ ...obstacle, recurring: recurring.has(obstacle.id) }))
    .reverse();
}

function findFollowTarget(data: Data, id: string) {
  return (
    data.lessons.find((item) => item.id === id && item.goal.trim()) ??
    data.notes.find((item) => item.id === id && item.kind === "goal")
  );
}

/** Follow-up answers belong to one previous goal. Never reassign them to a changed topic. */
export function cleanFollowUps(data: Data): Data {
  function clean(lesson: Lesson): Lesson {
    const link = lesson.followUp;
    if (!link) return lesson;
    const origin = findFollowTarget(data, link.id);
    return origin &&
      origin.id !== lesson.id &&
      origin.date <= lesson.date &&
      origin.skill === link.skill &&
      (!link.objectiveId ||
        (origin.objectiveId === undefined
          ? objectiveFor(
              origin.skill,
              "goal" in origin ? origin.goal : origin.text,
            )
          : origin.objectiveId) === link.objectiveId)
      ? lesson
      : { ...lesson, followUp: null };
  }
  return {
    ...data,
    lessons: data.lessons.map(clean),
    draft: data.draft
      ? {
          ...data.draft,
          lesson: clean(data.draft.lesson),
          ...(data.draft.initial ? { initial: clean(data.draft.initial) } : {}),
        }
      : null,
  };
}

export function forgetItem(data: Data, id: string): Data {
  return cleanFollowUps({
    ...data,
    draft:
      data.draft?.lesson.id === id || data.draft?.initial?.id === id
        ? null
        : data.draft,
    notes: data.notes.filter((item) => item.id !== id),
    lessons: data.lessons.filter((item) => item.id !== id),
  });
}

export function theoryHistory(attempts: Attempt[]) {
  const seen = new Set<string>();
  const first = { correct: 0, total: 0 };
  const retries = { correct: 0, total: 0 };
  const rows = [...attempts]
    .sort(
      (a, b) =>
        a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id),
    )
    .map((attempt) => {
      const key = attempt.exercise_id + ":" + attempt.version;
      const initial = !seen.has(key);
      const group = initial ? first : retries;
      group.total += 1;
      group.correct += Number(attempt.correct);
      seen.add(key);
      return { ...attempt, initial };
    });
  return { first, retries, rows: rows.reverse() };
}
