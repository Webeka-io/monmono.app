import type { PracticeSession } from "./store";
import { examState, type ExamReview } from "./programme-forms";

const preparation = {
  14: {
    priority: "Identifier une décision difficile dans la circulation.",
    activity: "Réviser une entrée en giratoire",
    question: "Peux-tu repérer le moment où j’hésite à m’engager ?",
    href: "/app/entrainement/programme/C2.6",
  },
  7: {
    priority: "Repérer ce qui peut échapper à ton regard en manœuvre.",
    activity: "Préparer une manœuvre",
    question:
      "Dans quelle zone est-ce que je cesse de regarder quand je corrige ma trajectoire ?",
    href: "/app/entrainement/manoeuvres",
  },
  3: {
    priority: "Expliquer une vérification avec tes mots.",
    activity: "Faire une série de questions",
    question: "Comment te montrer ce contrôle sur notre voiture, à l’arrêt ?",
    href: "/app/entrainement/oral",
  },
  1: {
    priority: "Garder une solution simple si tu rates une direction.",
    activity: "Revoir le choix d’un itinéraire",
    question:
      "Si je manque une indication, comment retrouver mon calme et poursuivre en sécurité ?",
    href: "/app/entrainement/programme/C4.1",
  },
} as const;

// Dates civiles de Paris déjà normalisées, comparées sans décalage d’heure d’été.
export function examWindow(exam: string, day: string) {
  const days = (Date.parse(exam) - Date.parse(day)) / 86400000;
  if (!Number.isInteger(days)) return { kind: "none" } as const;
  if (days < 0) return { kind: "past" } as const;
  if (days === 0) return { kind: "today" } as const;
  if (days > 14) return { kind: "later" } as const;
  const step = days <= 1 ? 1 : days <= 3 ? 3 : days <= 7 ? 7 : 14;
  return { kind: "prepare", days, step, ...preparation[step] } as const;
}

export function examReview(
  sessions: PracticeSession[],
  date: string,
): ExamReview | null {
  const prior = sessions.find(
    (session) => session.kind === "examen" && session.state.exam === date,
  );
  if (!prior) return null;
  const parsed = examState.safeParse(prior.state);
  return parsed.success ? { ...parsed.data, revision: prior.revision } : null;
}
