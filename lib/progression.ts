import { detectSkill, openDifficulties, type Lesson } from "./coach";
import type { Data, Note } from "./model";

export type Observation = {
  id: string;
  date: string;
  text: string;
  origin: Note["origin"] | "lesson" | "followUp";
  label?: string;
};

type Category = Exclude<Note["kind"], "goal">;

export function drivingObservations(data: Data, day: string) {
  const groups: Record<Category, Observation[]> = {
    success: [],
    difficulty: [],
    feeling: [],
    feedback: [],
  };
  const notes = new Map(data.notes.map((note) => [note.id, note]));
  const lessons = new Map(data.lessons.map((lesson) => [lesson.id, lesson]));

  for (const note of data.notes) {
    if (!note.text.trim() || note.kind === "goal") continue;
    // The coach also recognizes themes in notes without an explicit skill.
    // Only keep unclassified difficulties here so resolved ones stay closed.
    if (
      note.kind !== "difficulty" ||
      !(note.skill || detectSkill(note.text, data.profile.gearbox))
    )
      groups[note.kind].push(note);
  }

  for (const lesson of data.lessons) {
    const { id, date, followUp } = lesson;
    for (const kind of [
      "success",
      "feeling",
      "feedback",
      "difficulty",
    ] as const) {
      if (lesson[kind].trim() && !(kind === "difficulty" && lesson.skill))
        groups[kind].push({ id, date, text: lesson[kind], origin: "lesson" });
    }
    if (followUp?.result === "alone") {
      const previous = lessons.get(followUp.id) ?? notes.get(followUp.id);
      if (
        !previous ||
        previous.skill !== followUp.skill ||
        previous.date > date
      )
        continue;
      const target =
        "goal" in previous
          ? previous.goal
          : previous.kind === "goal"
            ? previous.text
            : "";
      if (target?.trim())
        groups.success.push({
          id,
          date,
          text: target,
          origin: "followUp",
          label: "Réalisé seul selon toi",
        });
    }
  }

  for (const item of openDifficulties(data, day)) {
    const { id, date, detail: text, skill } = item;
    const origin = notes.get(id)?.origin ?? "lesson";
    const entry: Observation = { id, date, text, origin };
    if (skill === "stress") {
      if (!groups.feeling.some((row) => row.text === text && row.date === date))
        groups.feeling.push(entry);
      continue;
    }
    const follow = lessons.get(id)?.followUp;
    groups.difficulty.push({
      ...entry,
      label: item.recurring
        ? "Difficulté récurrente"
        : follow?.result === "help" && follow.skill === skill
          ? "Avec aide"
          : "À consolider",
    });
  }

  // openDifficulties is already newest first, including ties on a single day.
  for (const kind of ["success", "feeling", "feedback"] as const)
    groups[kind].reverse();
  for (const rows of Object.values(groups))
    rows.sort((a, b) => b.date.localeCompare(a.date));
  return groups;
}

export function duration(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h && m) return `${m} min`;
  return m ? `${h} h ${String(m).padStart(2, "0")}` : `${h} h`;
}

export function lessonActivity(lessons: Lesson[], day: string) {
  const months = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(day.slice(0, 7) + "-01T12:00Z");
    date.setUTCMonth(date.getUTCMonth() - 5 + index);
    return {
      month: date.toISOString().slice(0, 7),
      minutes: 0,
      count: 0,
      timed: 0,
    };
  });
  let minutes = 0;
  let timed = 0;
  for (const lesson of lessons) {
    const bucket = months.find((item) => lesson.date.startsWith(item.month));
    if (bucket) bucket.count++;
    if (lesson.minutes === null) continue;
    timed++;
    minutes += lesson.minutes;
    if (bucket) {
      bucket.minutes += lesson.minutes;
      bucket.timed++;
    }
  }
  return { minutes, timed, months };
}
