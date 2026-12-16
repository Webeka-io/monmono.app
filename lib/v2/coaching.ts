import { z } from "zod";
import type { PracticeAttempt, Reminder } from "./store";
import type { Lesson } from "../coach";
import type { Skill } from "../catalog";
import type { Data, Profile } from "../model";
import { objectives } from "./objectives";

const objectiveIds = new Set<string>(
  objectives.map((objective) => objective.id),
);
export const objectiveIdSchema = z
  .string()
  .max(8)
  .refine((id) => objectiveIds.has(id));
export const practiceLabels = {
  unknown: "Inconnu",
  unseen: "Non abordé",
  help: "Avec aide",
  consolidate: "À consolider",
  alone: "Autonome selon mon retour",
} as const;
const measure = z.int().min(1).max(5);
export const observationSchema = z.object({
  objectiveId: objectiveIdSchema,
  practice: z.enum(["unknown", "unseen", "help", "consolidate", "alone"]),
  confidence: measure.optional(),
  stress: measure.optional(),
  comment: z.string().max(2000).optional(),
});
export type Observation = z.infer<typeof observationSchema>;
export const factLabels = {
  work: "Travail en leçon",
  success: "Réussite",
  difficulty: "Point difficile",
  feedback: "Retour rapporté",
  feeling: "Ressenti",
} as const;
type Kind = keyof typeof factLabels;
export const factSchema = observationSchema
  .extend({
    kind: z.enum(Object.keys(factLabels) as Kind[]),
    text: z.string().trim().min(1).max(2000),
  })
  .refine(
    (f) =>
      !["feedback", "feeling"].includes(f.kind) || f.practice === "unknown",
  );
export type Fact = z.infer<typeof factSchema>;

function fold(text: string) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replaceAll("œ", "oe")
    .replaceAll("’", "'");
}

// Precise clues only. A shared V1 topic (e.g. manoeuvres) isn't a second
// observation, nor grounds for assigning a specific objective.
const clues: [string, RegExp][] = [
  ["C1.1", /voyant|essuie.glace|desembua/],
  ["C1.2", /siege|installation|ceinture|m'installer/],
  ["C1.3", /volant/],
  ["C1.4", /demarr|caler|calage/],
  ["C1.5", /dosage|pedale/],
  ["C1.6", /boite|embrayage|changer de rapport/],
  ["C1.7", /ligne droite/],
  ["C1.8", /angle[s]? mort|clignot|retroviseur/],
  ["C1.9", /demi[ -]?tour|reculer|marche arriere/],
  ["C2.1", /panneau|signalisation/],
  ["C2.2", /placement|choix de la voie/],
  ["C2.3", /allure|ma vitesse/],
  ["C2.4", /tourner (?:a|en)/],
  ["C2.5", /priorite|intersection|carrefour/],
  ["C2.6", /giratoire|rond[ -]?point/],
  ["C2.7", /creneau|stationn|garer|bataille|\bepi\b/],
  ["C3.1", /distance de securite/],
  ["C3.2", /croisement|depass/],
  ["C3.3", /denivele|descente|montee/],
  ["C3.4", /pieton|cycliste/],
  ["C3.5", /inserer|insertion|autoroute|voie rapide/],
  ["C3.6", /embouteillage|bouchon/],
  ["C3.7", /inter.files?/],
  ["C3.8", /adherence|brouillard|pluie|neige/],
  ["C3.9", /tunnel|viaduc/],
  ["C4.1", /itineraire/],
  ["C4.2", /long(?:ue)? (?:trajet|distance)/],
  ["C4.3", /somnolence|alcool/],
  ["C4.4", /accident|secours/],
  ["C4.5", /aide a la conduite|regulateur/],
  ["C4.6", /entretien|depann/],
  ["C4.7", /eco.?conduite|carburant/],
];

export function suggestedObjective(
  text: string,
  gearbox: Profile["gearbox"] = "",
): string | null {
  const words = fold(text);
  if (gearbox !== "manual" && /embrayage/.test(words)) return null;
  const ids = clues
    .filter(([, pattern]) => pattern.test(words))
    .map(([id]) => id);
  if (ids.includes("C2.7") && ids.every((id) => id === "C1.9" || id === "C2.7"))
    return "C2.7";
  return ids.length === 1 ? ids[0] : null;
}

export function objectiveFor(skill: Skill | null, detail: string) {
  if (!skill || skill === "stress" || skill === "examen") return null;
  if (skill === "embrayage") return "C1.6";
  const possible = objectives.filter((o) => o.skillV1 === skill);
  if (possible.length === 1) return possible[0].id;
  return possible.find((o) => o.id === suggestedObjective(detail))?.id ?? null;
}

export function factsIn(lesson: Lesson) {
  return (Object.keys(factLabels) as Kind[]).flatMap((kind) =>
    [
      ...new Set(
        lesson[kind]
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean),
      ),
    ].map((text) => ({ kind, text })),
  );
}

export function factsMatch(
  lesson: Record<Kind, string> & { observations?: Fact[] },
): boolean {
  const seen = new Set<string>();
  for (const fact of lesson.observations ?? []) {
    const key = fact.kind + "\n" + fact.text;
    if (
      seen.has(key) ||
      !lesson[fact.kind].split("\n").some((x) => x.trim() === fact.text)
    )
      return false;
    seen.add(key);
  }
  return true;
}

/** References are to a whole reviewed line. Editing it invalidates its old
 * assignment and self-rating. Never carry the replaced text into future context. */
export function withFacts(
  lesson: Lesson,
  gearbox: Profile["gearbox"],
  changed?: Kind,
): Lesson {
  const observations: Fact[] = [];
  for (const { kind, text } of factsIn(lesson)) {
    const existing = lesson.observations?.find(
      (f) => f.kind === kind && f.text === text,
    );
    if (existing) {
      observations.push(existing);
      continue;
    }
    if (changed && changed !== kind) continue;
    const objectiveId = suggestedObjective(text, gearbox);
    if (objectiveId)
      observations.push({ objectiveId, kind, text, practice: "unknown" });
  }
  return {
    ...lesson,
    observations: observations.slice(0, 32),
    objectiveId:
      lesson.objectiveId === undefined
        ? objectiveFor(lesson.skill, lesson.difficulty || lesson.goal)
        : lesson.objectiveId,
  };
}

export function lessonObservations(data: Data, objectiveId: string) {
  const goals = new Map(data.lessons.map((l) => [l.id, l]));
  return [...data.lessons]
    .reverse()
    .sort((a, b) => b.date.localeCompare(a.date))
    .flatMap((lesson) => {
      const { id: lessonId, date, followUp } = lesson;
      const items = (lesson.observations ?? []).filter(
        (f) => f.objectiveId === objectiveId,
      );
      const target = followUp && goals.get(followUp.id);
      if (
        followUp &&
        target &&
        target.date <= date &&
        target.skill === followUp.skill &&
        (target.objectiveId === undefined
          ? objectiveFor(target.skill, target.goal)
          : target.objectiveId) === objectiveId &&
        target.goal.trim()
      ) {
        const practice = (
          {
            alone: "alone",
            help: "help",
            hard: "consolidate",
            skipped: null,
            other: null,
          } as const
        )[followUp.result];
        if (practice)
          items.push({
            objectiveId,
            kind: "work",
            text: followUp.text,
            practice,
          });
      }
      return items.map((f) => ({ ...f, lessonId, date }));
    });
}

export function lessonReminder(data: Data, day: string) {
  const date = data.profile.nextLesson;
  if (
    !date ||
    data.lessonReminder !== date ||
    day > date ||
    data.prepared === day
  )
    return null;
  const days = (Date.parse(date) - Date.parse(day)) / 86400000;
  return days === 0
    ? "Ta leçon a lieu aujourd’hui."
    : days === 1
      ? "Ta leçon a lieu demain."
      : null;
}

export function revisionProgress(
  objectiveId: string,
  attempts: PracticeAttempt[],
  reminders: Reminder[],
) {
  const ordered = attempts
    .filter((a) => a.objectiveId === objectiveId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const seen = new Set<string>(),
    open = new Set<string>();
  let firstCorrect = 0,
    retries = 0,
    assisted = 0;
  let lastCorrection: string | null = null;
  for (const a of ordered) {
    if (a.kind !== "programme" || a.correct === null) continue;
    const key = a.itemId + ":" + a.version;
    if (seen.has(key)) retries++;
    else if (a.correct && !a.assisted) firstCorrect++;
    seen.add(key);
    if (!a.correct) open.add(a.itemId);
    else if (!a.assisted && open.delete(a.itemId)) lastCorrection = a.createdAt;
    if (a.assisted) assisted++;
  }
  const due = reminders
    .filter((r) => r.kind === "programme" && r.objectiveId === objectiveId)
    .sort((a, b) => a.due.localeCompare(b.due));
  const manoeuvre = ordered.findLast(
    (a) => a.kind === "manoeuvre" && a.details.action === "return",
  );
  const help = manoeuvre?.details.help;
  const lastReturn =
    manoeuvre &&
    (help === "alone" ||
      help === "intervention" ||
      help === "unseen" ||
      help === "verbal")
      ? {
          date: new Date(manoeuvre.createdAt).toLocaleDateString("sv-SE", {
            timeZone: "Europe/Paris",
          }),
          help: String(help),
        }
      : null;
  return {
    first: seen.size,
    firstCorrect,
    retries,
    assisted,
    errors: open.size,
    reminders: due.length,
    nextReminder: due[0]?.due ?? null,
    lastCorrection,
    lastReturn,
  };
}

export type Revisions = ReturnType<typeof revisionProgress>;

export function personalProgress(
  data: Data,
  objectiveId: string,
  revisions: Revisions,
) {
  const notes = lessonObservations(data, objectiveId);
  const rating = notes.find((n) => n.practice !== "unknown");
  const confidence = notes.find((n) => n.confidence != null)?.confidence;
  const stress = notes.find((n) => n.stress != null)?.stress;
  const comment = notes.find((n) => n.kind === "feeling" || n.comment);
  const manoeuvre = revisions.lastReturn;
  // A return on a specific manoeuvre can establish help, not autonomy for a whole objective.
  const newerHelp =
    manoeuvre &&
    ["verbal", "intervention"].includes(manoeuvre.help) &&
    (!rating || rating.date < manoeuvre.date);
  const practice: Observation["practice"] = newerHelp
    ? "help"
    : (rating?.practice ?? "unknown");
  return {
    ...revisions,
    practice,
    practiceDate: newerHelp ? manoeuvre.date : (rating?.date ?? null),
    confidence,
    stress,
    comment: comment?.comment || comment?.text,
    lessons: [...new Set(notes.map((note) => note.lessonId))],
    addressed:
      (practice !== "unknown" && practice !== "unseen") ||
      notes.some(
        (n) =>
          ["success", "difficulty", "work"].includes(n.kind) &&
          n.practice !== "unseen",
      ) ||
      (!!manoeuvre && manoeuvre.help !== "unseen"),
  };
}

export function objectiveProgress(
  data: Data,
  objectiveId: string,
  attempts: PracticeAttempt[],
  reminders: Reminder[],
) {
  return personalProgress(
    data,
    objectiveId,
    revisionProgress(objectiveId, attempts, reminders),
  );
}

export function nextCase(
  objectiveId: string | null,
  published: { id: string; exerciceId: string }[],
  attempts: PracticeAttempt[],
  preferred?: string | null,
) {
  if (!objectiveId) return null;
  const choices = published.filter((item) => item.id === objectiveId);
  const previous = attempts
    .filter((a) => a.kind === "programme" && a.objectiveId === objectiveId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  return (
    (
      choices.find(
        (c) => c.exerciceId === preferred && c.exerciceId !== previous?.itemId,
      ) ??
      choices.find((c) => c.exerciceId !== previous?.itemId) ??
      choices[0]
    )?.exerciceId ?? null
  );
}

export function observedPoint(skill: Skill) {
  const points: Record<Skill, string> = {
    installation:
      "Une fois installé, repère un réglage dont tu veux vérifier l’effet avec ton moniteur.",
    commandes:
      "Choisis une commande et observe ce qui change quand tu l’utilises avec ton moniteur.",
    embrayage:
      "Repère le moment où tu as besoin d’un repère de ton moniteur pour démarrer.",
    trajectoire:
      "Dans une courbe, compare l’endroit où tu regardes et la trajectoire que tu prends.",
    controles: "Repère le contrôle pour lequel tu as eu besoin d’un rappel.",
    anticipation:
      "Choisis un indice que tu as repéré assez tôt pour anticiper un changement.",
    allure:
      "Repère ce qui t’a fait changer d’allure et le moment où tu l’as remarqué.",
    priorites:
      "À la prochaine intersection, demande à ton moniteur quel indice vous avez repéré en premier.",
    giratoires:
      "Distingue le moment où tu repères les véhicules de celui où tu décides de t’engager.",
    insertion:
      "Repère à quel moment tu as commencé à chercher une possibilité d’insertion.",
    voies:
      "Repère à quel moment tu as préparé le changement de voie avec ton moniteur.",
    manoeuvres:
      "Pendant l’exercice encadré, repère le moment où tu perds une partie de la vue autour du véhicule.",
    autonomie:
      "Repère une décision que tu as pu prendre sans indication de direction.",
    stress:
      "Note le moment où la pression monte et ce qui t’aide à retrouver ton calme.",
    examen:
      "Choisis une situation que tu aimerais décrire à ton moniteur après l’essai.",
  };
  return points[skill];
}
export function previousSuccess(data: Data) {
  return [
    ...data.lessons
      .filter((l) => l.success.trim())
      .map((l) => ({ date: l.date, text: l.success })),
    ...data.notes
      .filter((n) => n.kind === "success" && n.text.trim())
      .map((n) => ({ date: n.date, text: n.text })),
  ]
    .sort((a, b) => a.date.localeCompare(b.date))
    .at(-1);
}

/** A narrower exercise must not be suggested for a different objective just
 * because they used to share one broad topic. */
export function matchesObjective(
  exerciseId: string,
  objectiveId?: string | null,
) {
  if (!objectiveId) return true;
  const specific: Record<string, string> = {
    creneau: "C2.7",
    "angles-morts": "C1.8",
    "giratoire-decision": "C2.6",
    "giratoire-regard": "C2.6",
    "premiere-lecon": "C1.2",
    cycliste: "C2.5",
    "demarrage-manuel": "C1.6",
    "anticiper-ballon": "C2.1",
  };
  return !specific[exerciseId] || specific[exerciseId] === objectiveId;
}
export function activityObjective(id: string | null) {
  const match = id?.match(/^mm-c([1-4])-([1-9])-s[12]$/);
  if (!match) return null;
  const objectiveId = "C" + match[1] + "." + match[2];
  return objectiveIds.has(objectiveId) ? objectiveId : null;
}

/** One request for the same draft, even when two tabs resume it. The random
 * lesson ID scopes the digest, so identical stories in different accounts
 * and different lessons have unrelated identifiers. RFC 9562 custom UUID. */
export async function analysisRequestId(
  lessonId: string,
  story: string,
  clarification: string,
) {
  const input = JSON.stringify([
    "analysis-v2",
    lessonId,
    story.trim(),
    clarification.trim(),
  ]);
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(input),
  );
  const bytes = new Uint8Array(digest, 0, 16);
  bytes[6] = (bytes[6] & 15) | 128;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(
    "",
  );
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join("-");
}
