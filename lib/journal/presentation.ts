import { objectiveLabel } from "../v2/objectives";
import type { Day, Fact } from "./facts";

export const competencies = {
  C1: "Maîtriser le véhicule en trafic faible ou nul",
  C2: "Comprendre la route et circuler dans des conditions normales",
  C3: "Gérer les situations difficiles et partager la route",
  C4: "Conduire en autonomie, avec sécurité et économie",
};

const scenes = {
  dense: "en circulation dense",
  fluid: "en circulation fluide",
  hill: "en côte",
  quiet: "au calme",
  "": "",
};
const exercises = {
  insertion: {
    title: "Insertions",
    goal: "le choix du moment pour t’insérer",
    next: "Refais une insertion avec ton moniteur et explique ce que tu observes avant de décider.",
  },
  parking: {
    title: "Créneaux",
    goal: "tes repères pendant le créneau",
    next: "Refais un créneau avec ton moniteur et explique quand tu corriges ta trajectoire.",
  },
  stall: {
    title: "Calage",
    goal: "le geste qui précède le calage",
    next: "Avec ton moniteur, repère à quel moment le moteur cale et décris ton dernier geste.",
  },
  start: {
    title: "Démarrages",
    goal: "le rythme de tes gestes au démarrage",
    next: "Compare avec ton moniteur un départ au calme et un autre en circulation.",
  },
};

const goals: Record<string, string> = {
  "C1.2": "ton installation au poste de conduite",
  "C1.8": "tes contrôles avant de changer de direction",
  "C1.9": "tes repères en marche arrière",
  "C2.3": "le choix de ton allure",
  "C2.5": "ta prise d’information aux intersections",
  "C2.6": "tes observations avant d’entrer dans un giratoire",
  "C2.7": "tes repères de stationnement",
  "C3.5": "tes observations sur voie rapide",
  "C4.1": "le suivi d’un itinéraire",
};

function exercise(fact: Fact) {
  if (fact.result === "note") return { title: "Ta note", goal: "", next: "" };
  if (fact.gesture !== "other") return exercises[fact.gesture];
  if (!fact.objectiveId) return { title: "Ta leçon", goal: "", next: "" };
  const title = objectiveLabel(fact.objectiveId);
  return {
    title,
    goal: goals[fact.objectiveId] ?? "le thème « " + title + " »",
    next: "Avec ton moniteur, rejoue la situation et décris les indices que tu observes.",
  };
}

function helpLabel(fact: Fact) {
  if (fact.help === "help") return "Avec aide";
  if (fact.result !== "success") return "À préciser";
  if (fact.help === "alone") return "Réussi seul une fois";
  if (fact.help === "repeated") return "Répété sans rappel";
  return "À préciser";
}

function outcome(f: Fact) {
  if (f.gesture === "stall" && f.result === "difficulty")
    return ["Tu as calé", scenes[f.context]].filter(Boolean).join(" ") + ".";
  const count = f.excerpt.match(
    /\b(deux|trois|quatre|cinq|six|sept|huit|neuf|dix|plusieurs|[2-9]|\d\d) (?:créneaux|insertions|démarrages)\b/iu,
  )?.[0];
  const support =
    f.help === "help"
      ? "avec aide"
      : f.help === "alone" || f.help === "repeated"
        ? "sans rappel"
        : "";
  const result =
    f.result === "success"
      ? count && f.help === "repeated"
        ? "Tu as réussi " + count
        : f.help === "repeated"
          ? "Tu as réussi plusieurs fois"
          : "Tu as réussi"
      : f.result === "difficulty"
        ? "Tu as rencontré une difficulté"
        : "Tu as travaillé ce geste";
  return [result, support, scenes[f.context]].filter(Boolean).join(" ") + ".";
}

// Only compare two days when a gesture, its context and the support are known.
// Never promote repetitions within one lesson to consistency over several days.
function comparison(current: Fact, older: Day[]) {
  const level = helpLabel(current);
  if (!current.objectiveId || level === "À préciser") return "";
  for (const day of older) {
    const other = day.facts.findLast(
      (f) =>
        f.objectiveId === current.objectiveId &&
        f.gesture === current.gesture &&
        f.context === current.context &&
        helpLabel(f) !== "À préciser",
    );
    if (!other) continue;
    if (level === "Avec aide" && other.help !== "help")
      return "après une réussite sans rappel un autre jour";
    if (level !== "Avec aide" && other.help === "help")
      return "avec une aide rapportée la fois précédente";
    if (level !== "Avec aide" && other.help !== "help")
      return "sans rappel sur deux journées";
    return "";
  }
  return "";
}

export function summary(day: Day, older: Day[] = []) {
  const current =
    day.facts.findLast((f) => f.result !== "feedback" && f.result !== "note") ??
    day.facts.at(-1)!;
  const { title, goal, next } = exercise(current);
  const related = day.facts.filter(
    (f) =>
      f.objectiveId === current.objectiveId && f.gesture === current.gesture,
  );
  const success = related.findLast((f) => f.result === "success");
  const difficulty = related.findLast(
    (f) =>
      f.result === "difficulty" || (f.help === "help" && f.result === "work"),
  );
  const help = helpLabel(current);
  const context = scenes[current.context];
  const change = comparison(
    current,
    older.filter((o) => o.date < day.date),
  );
  const skill =
    current.objectiveId && current.result !== "note"
      ? competencies[
          current.objectiveId.slice(0, 2) as keyof typeof competencies
        ]
      : "";
  const observation =
    title +
    (context ? " " + context : "") +
    " · " +
    help +
    (change ? ", " + change : "") +
    ".";
  const status = goal
    ? observation + " " + next
    : "Je n’ai pas encore assez de précisions sur le geste travaillé.";
  return {
    title,
    goal,
    next,
    skill,
    help,
    change,
    status,
    observation,
    success: success ? outcome(success) : "",
    difficulty: difficulty
      ? outcome(difficulty)
      : !success && current.result === "work"
        ? outcome(current)
        : "",
  };
}
