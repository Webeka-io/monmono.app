import { z } from "zod";
import type { Brief } from "./library/catalogue";
import type { Skill } from "./catalog";
import { skills } from "./catalog";
import type { Lesson } from "./coach";

export const formats = {
  defi: "Défi",
  lecon: "Leçon",
  erreur: "Erreur classique",
  examen: "Objectif examen",
};
export const feelings = {
  alone: "Réussi seul",
  help: "Avec de l’aide",
  hard: "Encore difficile",
};
export type Feeling = keyof typeof feelings;
const target = {
  id: z.string().regex(/^paco-app-[0-9]{2,4}$/),
  version: z.uuid(),
};
export const videoCommand = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("catalogue") }),
  z.strictObject({ action: z.literal("play"), ...target }),
  z.strictObject({
    action: z.literal("retry"),
    ...target,
    choice: z.int().min(0).max(2).optional(),
  }),
  z.strictObject({
    action: z.literal("answer"),
    ...target,
    choice: z.int().min(0).max(2),
  }),
  z.strictObject({
    action: z.literal("watch"),
    ...target,
    part: z.enum(["master", "question", "correction"]),
    position: z.int().min(0).max(180000),
    ended: z.boolean(),
  }),
  z.strictObject({ action: z.literal("goal"), ...target }),
  z.strictObject({
    action: z.literal("feeling"),
    ...target,
    feeling: z.enum(["alone", "help", "hard"]),
  }),
]);
export type VideoCommand = z.infer<typeof videoCommand>;
export type VideoCard = Pick<
  Brief,
  "id" | "title" | "group" | "format" | "gearbox" | "skill"
> & {
  version: string;
  duration: number;
  position: number;
  seen: boolean;
  answered: boolean;
  saved: boolean;
  goal?: string;
  feeling: Feeling | null;
  updatedAt: string | null;
};
export type Activity = { id: string; title: string; skill: Skill };
export type StudentVideos = { videos: VideoCard[]; activities: Activity[] };
export type Player = {
  replaying?: boolean;
  part: "master" | "question" | "correction";
  transcript: string;
  vtt: string;
  position: number;
  chapters: { title: string; ms: number }[];
  duration: number;
  challenge?: { question: string; choices: string[] };
  result?: {
    correct: boolean;
    feedback: string;
    answer: string;
    choice: string;
  };
  goal?: string;
  sources?: { url: string; article: string }[];
};

export function nextVideo(videos: VideoCard[], lesson: Lesson | undefined) {
  if (!lesson || (!lesson.skill && !lesson.objectiveId)) return;
  const group = lesson.objectiveId?.split(".")[0];
  const text = [lesson.difficulty, lesson.precision, lesson.goal]
    .join(" ")
    .toLowerCase();
  const candidates = videos.filter(
    (v) => v.skill === lesson.skill || v.group === group,
  );
  const score = (v: VideoCard) => {
    const detail = v.title
      .toLowerCase()
      .split(/[^\p{L}]+/u)
      .filter((w) => w.length > 4 && text.includes(w)).length;
    return (
      (v.skill === lesson.skill ? 12 : 0) +
      (group === v.group ? 2 : 0) +
      Math.min(detail, 3) +
      (v.seen ? -6 : 0) +
      (v.saved ? 1 : 0)
    );
  };
  const top = candidates.sort(
    (a, b) =>
      score(b) - score(a) ||
      (a.updatedAt ?? "").localeCompare(b.updatedAt ?? ""),
  )[0];
  if (!top) return;
  const reason =
    top.skill === lesson.skill
      ? "Ton bilan parle de « " +
        skills[top.skill] +
        " ». Revois ce point avant ta prochaine leçon."
      : "Cette vidéo reprend la compétence " +
        top.group +
        " de ton dernier bilan.";
  return { top, reason };
}

export function relatedActivity(activities: Activity[], video: VideoCard) {
  const id =
    video.id === "paco-app-13"
      ? "giratoire-regard"
      : video.id === "paco-app-14"
        ? "giratoire-decision"
        : null;
  return (
    activities.find((a) => a.id === id) ??
    activities.find((a) => a.skill === video.skill)
  );
}
