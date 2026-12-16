import { activeGoal, detectSkill } from "../coach";
import type { Skill } from "../catalog";
import { type Data, today } from "../model";
import { suggestedObjective } from "../v2/coaching";
import { currentCard, officialCards } from "./safety";
import { reflectionExercises } from "./schema";

type Situation = {
  id: string;
  exerciceId: string;
  titre: string;
  skillV1: Skill;
};
export type Candidate = { id: string; theme: Skill; titre: string };

// Only server-filtered activities are accepted as input. Project the permitted
// fields explicitly, so a change to the programme cannot leak an answer.
export function candidatesFor(
  data: Data,
  text: string,
  recentIds: string[],
  published: Situation[],
  now = new Date(),
): Candidate[] {
  const { gearbox, stage, exam } = data.profile;
  const goal = activeGoal(data);
  const recent = new Set(recentIds);
  const objective = suggestedObjective(text, gearbox);
  const theme = detectSkill(text, gearbox) ?? goal?.skill ?? data.theme;
  const days = (Date.parse(exam) - Date.parse(today(now))) / 86_400_000;
  const near = days >= 0 && days <= 14;
  const beginner = stage === "beginner";
  const list: Candidate[] = [];
  for (const s of published) {
    if (recent.has(s.exerciceId)) continue;
    if (s.id === "C1.6" && gearbox !== "manual") continue;
    if (beginner && !s.id.startsWith("C1.")) continue;
    if (objective ? s.id !== objective : s.skillV1 !== theme) continue;
    list.push({ id: s.exerciceId, titre: s.titre, theme: s.skillV1 });
  }
  for (const e of reflectionExercises) {
    if (recent.has(e.id) || (e.gearbox !== "all" && e.gearbox !== gearbox))
      continue;
    if (
      e.source &&
      !officialCards.some((c) => c.id === e.id && currentCard(c, now.getTime()))
    )
      continue;
    if (
      beginner &&
      ![
        "stress",
        "premiere-lecon",
        "demarrage-manuel",
        "angles-morts",
      ].includes(e.id)
    )
      continue;
    if (!beginner && e.id === "premiere-lecon") continue;
    if (
      e.skill !== theme &&
      !(near && e.skill === "examen") &&
      !(beginner && e.id === "premiere-lecon")
    )
      continue;
    list.push({ id: e.id, theme: e.skill, titre: e.title });
  }
  return list
    .sort((a, b) => Number(b.theme === theme) - Number(a.theme === theme))
    .slice(0, 3);
}
