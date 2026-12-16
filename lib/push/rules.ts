import { permissions, type Plan } from "../billing/policy";
import { skills, type Skill } from "../catalog";
import { cleanFollowUps, priority } from "../coach";
import { today, type Attempt, type Data } from "../model";
import { available, daily } from "../practice";
import { topics, type PushSettings, type Topic } from "./types";

// Only the student's currently accessible, published releases. No social,
// preview, static landing video or unchecked URL belongs in this adapter.
export type Video = {
  id: string;
  version: string;
  skill: Skill;
  publishedAt: string;
  seen: boolean;
  gearbox: "all" | "manual" | "auto";
};
export type RuleInput = {
  settings: PushSettings;
  data: Data; // Redacted in the database, preserving goal links and skill IDs.
  attempts: Attempt[];
  plan: Plan;
  exerciseAvailable: boolean;
  lastActivity: string;
  activatedAt: string;
  completed: { lessonId: string; at: string }[];
  videos: Video[];
  excluded: string[];
};
export type Candidate = {
  category: Topic;
  event: string;
  day: string;
  body: string;
  expiresAt: string;
};

const minute = 60_000;
const hour = 60 * minute;
const dayMs = 24 * hour;
const practice = "/app/entrainement";

// Keep even the detailed variant free of personal dates, results or free text.
// The only possible interpolation is a theme from the curated catalogue.
const copy: Record<Topic, string[]> = {
  exam: [
    "On révise tranquillement ensemble ?",
    "On revoit un repère à ton rythme ?",
    "Une petite révision ensemble, ça te dit ?",
  ],
  lesson: [
    "On prend un moment pour faire le point ?",
    "Tu veux qu’on fasse le point ensemble ?",
    "On prend deux minutes pour ton bilan ?",
  ],
  progress: [
    "On regarde la suite ensemble ?",
    "Envie de choisir ton prochain objectif ?",
    "On fait le point sur tes objectifs ?",
  ],
  video: [
    "Une nouvelle vidéo est disponible. On la regarde ?",
    "Envie de découvrir une nouvelle vidéo ?",
    "On regarde ma nouvelle vidéo ensemble ?",
  ],
  return: [
    "On reprend à ton rythme ?",
    "On s’entraîne un peu ensemble ?",
    "Envie de retrouver tes activités ?",
  ],
  daily: [
    "J’ai un défi pour toi. On essaie ?",
    "Ton défi est prêt. Tu passes ?",
    "On relève un petit défi ensemble ?",
  ],
};

function civil(now: Date, zone: string) {
  try {
    const parts = new Intl.DateTimeFormat("sv-SE", {
      timeZone: zone || "Europe/Paris",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(now);
    const get = (kind: string) =>
      parts.find((part) => part.type === kind)!.value;
    return {
      day: [get("year"), get("month"), get("day")].join("-"),
      minute: 60 * Number(get("hour")) + Number(get("minute")),
    };
  } catch {
    // An invalid stored timezone is unsafe for automatic delivery.
    return null;
  }
}

function shift(day: string, delta: number) {
  // Arithmetic on date labels only. The profile's civil dates never shift zones.
  return new Date(Date.parse(day) + delta * dayMs).toISOString().slice(0, 10);
}

function recentVideos(input: RuleInput, now: Date) {
  const { data, attempts, plan, videos, activatedAt } = input;
  const parisDay = today(now);
  const target = permissions(plan).personalized
    ? priority(data, attempts, parisDay).skill
    : daily(parisDay).skill;
  return videos
    .filter((video) => {
      const date = Date.parse(video.publishedAt);
      return (
        /^paco-app-[0-9]{2,}$/.test(video.id) &&
        !!video.version &&
        !video.seen &&
        video.skill === target &&
        available(
          { ...video, status: "published" },
          plan,
          data.profile,
          parisDay,
        ) &&
        date > Date.parse(activatedAt) &&
        date <= now.getTime() &&
        now.getTime() - date < 7 * dayMs
      );
    })
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
}

export function reminderVideo(input: RuleInput, now: Date) {
  return recentVideos(input, now).find(
    (v) => !input.excluded.includes("video:" + v.id + ":" + v.version),
  );
}

type Occasion = {
  event: string;
  path: string;
  skill?: Skill;
  deadline?: number;
};

function eligible(
  input: RuleInput,
  now: Date,
  day: string,
  category: Topic,
): Occasion[] {
  const { data, settings, attempts, plan, activatedAt } = input;
  const { exam, nextLesson } = data.profile;
  const parisDay = today(now);
  const rights = permissions(plan);
  const since = now.getTime() - Date.parse(input.lastActivity || activatedAt);
  switch (category) {
    case "exam":
      return exam === shift(day, 1)
        ? [
            {
              event: "exam:" + exam,
              path: rights.exam ? practice + "#examen" : practice,
            },
          ]
        : [];
    case "lesson":
      return nextLesson === (settings.time >= "18:00" ? day : shift(day, -1)) &&
        !data.lessons.some((l) => l.date === nextLesson)
        ? [{ event: "lesson:" + nextLesson, path: "/app/debrief" }]
        : [];
    case "progress": {
      const lessons = cleanFollowUps(data).lessons;
      return input.completed.flatMap(({ lessonId, at }) => {
        const date = Date.parse(at);
        const lesson = lessons.find((l) => l.id === lessonId);
        if (
          !lesson ||
          lesson.date > day ||
          lesson.followUp?.result !== "alone" ||
          !(
            date >= Date.parse(activatedAt) &&
            date <= now.getTime() &&
            now.getTime() - date < 48 * hour
          )
        )
          return [];
        return [
          {
            event: "progress:" + lesson.followUp.id,
            path: "/app/progression",
            deadline: date + 48 * hour,
          },
        ];
      });
    }
    case "video":
      return recentVideos(input, now).map((video) => ({
        event: "video:" + video.id + ":" + video.version,
        path: "/app/videos?id=" + video.id,
        skill: video.skill,
        deadline: Date.parse(video.publishedAt) + 7 * dayMs,
      }));
    case "return":
      return since >= 72 * hour
        ? [
            {
              event: "return:" + (input.lastActivity || activatedAt),
              path: "/app",
            },
          ]
        : [];
    case "daily": {
      if (!(since >= 0 && since < 72 * hour) || !input.exerciseAvailable)
        return [];
      const exercise = rights.personalized
        ? priority(data, attempts, parisDay).exercise
        : daily(parisDay);
      if (
        !exercise?.choices.length ||
        !available(exercise, plan, data.profile, parisDay) ||
        attempts.some(
          (a) =>
            a.exercise_id === exercise.id &&
            today(new Date(a.created_at)) === parisDay,
        )
      )
        return [];
      return [
        { event: "daily:" + parisDay, path: practice, skill: exercise.skill },
      ];
    }
  }
}

function message(
  category: Topic,
  opportunity: Occasion,
  day: string,
  detailed: boolean,
) {
  const variants = copy[category];
  const text = variants[(Date.parse(day) / dayMs) % variants.length];
  const skill = opportunity.skill;
  return detailed && skill && skill !== "stress" && skill !== "examen"
    ? skills[skill] + " · " + text
    : text;
}

export function chooseReminder(input: RuleInput, now: Date): Candidate | null {
  const { settings } = input;
  const local = civil(now, settings.timezone);
  if (
    !local ||
    !input.data.profile.ready ||
    !/^(?:0[89]|1\d|20):(?:00|15|30|45)$/.test(settings.time) ||
    settings.time > "20:30"
  )
    return null;
  const [hours, minutes] = settings.time.split(":").map(Number);
  const elapsed = local.minute - (60 * hours + minutes);
  const idle =
    now.getTime() - Date.parse(input.lastActivity || input.activatedAt);
  if (
    elapsed < 0 ||
    elapsed >= 30 ||
    local.minute >= 21 * 60 ||
    !(idle >= 15 * minute)
  )
    return null;
  const end =
    Math.floor(now.getTime() / minute) * minute + (30 - elapsed) * minute;
  for (const category of topics) {
    if (!settings.topics.includes(category)) continue;
    const opportunity = eligible(input, now, local.day, category).find(
      ({ event }) => !input.excluded.includes(event),
    );
    if (opportunity)
      return {
        category,
        event: opportunity.event,
        day: local.day,
        body: message(category, opportunity, local.day, settings.detailed),
        expiresAt: new Date(
          Math.min(end, opportunity.deadline ?? end),
        ).toISOString(),
      };
  }
  return null;
}

// A tap can come after the dispatch window. Resolve from the current facts,
// never a destination from the notification, and allow the already sent event.
export function resolveReminder(
  input: RuleInput,
  now: Date,
  category: Topic,
  event: string,
): string {
  const local = civil(now, input.settings.timezone);
  if (
    !local ||
    !input.data.profile.ready ||
    !input.settings.topics.includes(category)
  )
    return "/app";
  return (
    eligible(input, now, local.day, category).find(
      (item) => item.event === event,
    )?.path ?? "/app"
  );
}
