import { today } from "../model";
import { activeGoal, openDifficulties } from "../coach";
import type { Data } from "../model";
import type { Database } from "../database.types";
import { redact } from "./safety";

export type Message = Database["public"]["Tables"]["messages"]["Row"];

function excerpt(text: string) {
  return redact(text).slice(0, 240);
}

export function context(data: Data, revision: number, messages: Message[]) {
  const { stage, gearbox } = data.profile;
  const goal = activeGoal(data);
  return {
    stage,
    gearbox,
    dernierObjectif: goal
      ? { date: goal.date, theme: goal.skill, texte: excerpt(goal.goal) }
      : null,
    difficultés: openDifficulties(data, today())
      .slice(0, 3)
      .map((item) => ({
        date: item.date,
        thème: item.skill,
        ressenti: excerpt(item.detail),
      })),
    faits: data.notes
      .filter((item) => item.kind !== "goal" && item.kind !== "difficulty")
      .slice(-4)
      .map((n) => ({ date: n.date, origine: n.kind, texte: excerpt(n.text) })),
    leçons: [...data.lessons]
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-3)
      .map((l) => ({
        date: l.date,
        réussite: excerpt(l.success),
        ressenti: excerpt(l.feeling),
        remarqueRapportée: excerpt(l.feedback),
        retourSurObjectif: l.followUp?.result,
      })),
    // Older versions cannot reintroduce a memory corrected or erased since.
    échanges: messages
      .filter((m) => m.revision === revision && m.status === "complete")
      .slice(-6)
      .map((m) => ({ auteur: m.role, texte: excerpt(m.content) })),
  };
}
