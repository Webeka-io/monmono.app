import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  chooseReminder,
  resolveReminder,
  type RuleInput,
} from "@/lib/push/rules";
import { topics, type Topic } from "@/lib/push/types";
import { emptyData } from "@/lib/model";
import { emptyLesson } from "@/lib/coach";
import { daily } from "@/lib/practice";

const now = new Date("2026-12-31T18:00:00Z");
function input(...selected: Topic[]): RuleInput {
  const data = emptyData();
  data.profile.ready = true;
  return {
    settings: {
      topics: selected,
      time: "19:00",
      timezone: "Europe/Paris",
      detailed: false,
    },
    data,
    plan: "pilot",
    exerciseAvailable: true,
    lastActivity: "2026-12-31T17:00:00Z",
    activatedAt: "2026-12-01T10:00:00Z",
    videos: [],
    attempts: [],
    completed: [],
    excluded: [],
  };
}
function check(facts: RuleInput, category: Topic, path: string) {
  const c = chooseReminder(facts, now);
  assert.equal(c?.category, category);
  assert.equal(resolveReminder(facts, now, category, c!.event), path);
  return c!;
}

test("Rappels · veille calendaire avant leçon et défi, changement de date et de droits", () => {
  const i = input(...topics.toReversed());
  i.data.profile.exam = "2027-01-01";
  i.data.profile.nextLesson = "2026-12-31";
  const c = check(i, "exam", "/app/entrainement#examen");
  i.plan = "free";
  check(i, "exam", "/app/entrainement");
  i.data.profile.exam = "2027-01-02";
  assert.equal(resolveReminder(i, now, c.category, c.event), "/app");
  i.data.profile.exam = "";
  const l = check(i, "lesson", "/app/debrief");
  i.excluded.push(l.event);
  check(i, "daily", "/app/entrainement");
  i.excluded = [];
  i.data.lessons = [emptyLesson(randomUUID(), "2026-12-31")];
  assert.equal(resolveReminder(i, now, l.category, l.event), "/app");
  check(i, "daily", "/app/entrainement");
});

test("Rappels · leçon sans horaire, matin du lendemain uniquement avant 18 h", () => {
  const i = input("lesson");
  i.lastActivity = "2026-12-31T08:30:00Z";
  i.settings.time = "10:00";
  i.data.profile.nextLesson = "2026-12-31";
  assert.equal(chooseReminder(i, new Date("2026-12-31T09:00:00Z")), null);
  assert.equal(
    chooseReminder(i, new Date("2027-01-01T09:00:00Z"))?.category,
    "lesson",
  );
  i.data.profile.nextLesson = "";
  assert.equal(chooseReminder(i, new Date("2027-01-01T09:00:00Z")), null);
});

test("Rappels · progression personnelle après un retour seul relié à un vrai objectif pendant moins de 48 h", () => {
  const i = input("progress");
  const goal = emptyLesson(randomUUID(), "2026-12-29");
  goal.goal = "objectif";
  goal.skill = "giratoires";
  const l = emptyLesson(randomUUID(), "2026-12-30");
  l.followUp = { id: goal.id, skill: "giratoires", result: "alone", text: "" };
  i.data.lessons = [goal, l];
  assert.equal(chooseReminder(i, now), null);
  i.completed = [{ lessonId: l.id, at: "2026-12-29T18:00:00Z" }];
  assert.equal(chooseReminder(i, now), null);
  i.completed[0].at = "2026-12-30T15:00:00Z";
  const c = check(i, "progress", "/app/progression");
  i.excluded.push(c.event);
  assert.equal(chooseReminder(i, now), null);
  i.excluded = [];
  l.followUp.result = "help";
  assert.equal(chooseReminder(i, now), null);
  l.followUp.result = "alone";
  i.data.lessons = [l];
  assert.equal(chooseReminder(i, now), null);
});

test("Rappels · vidéo récente autorisée, nouvelle, pertinente et jamais vue", () => {
  const i = input("video");
  i.data.theme = "giratoires";
  i.data.profile.name = "Identité à exclure";
  i.videos = [
    {
      id: "paco-app-13",
      version: "v1",
      skill: "giratoires",
      gearbox: "all",
      seen: false,
      publishedAt: "2026-12-30T12:00:00Z",
    },
  ];
  const c = check(i, "video", "/app/videos?id=paco-app-13");
  assert.doesNotMatch(c.body, /Giratoires|Identité/);
  i.settings.detailed = true;
  assert.match(chooseReminder(i, now)!.body, /Giratoires/);
  for (const patch of [
    { id: "cycliste" },
    { seen: true },
    { publishedAt: i.activatedAt },
    { publishedAt: "2026-12-20T12:00:00Z" },
    { publishedAt: "2027-01-01T12:00:00Z" },
    { gearbox: "manual" as const },
    { skill: "installation" as const },
  ]) {
    assert.equal(
      chooseReminder({ ...i, videos: [{ ...i.videos[0], ...patch }] }, now),
      null,
    );
  }
  i.plan = "free";
  assert.equal(chooseReminder(i, now), null);
  assert.equal(resolveReminder(i, now, "video", c.event), "/app");
  i.plan = "pilot";
  i.videos = [];
  assert.equal(resolveReminder(i, now, "video", c.event), "/app");
});

test("Rappels · absence de 72 h réelles, un seul rappel puis retour au quotidien", () => {
  const i = input("daily", "return");
  i.lastActivity = "2026-12-28T18:00:00Z";
  const c = check(i, "return", "/app");
  i.excluded = [c.event];
  assert.equal(chooseReminder(i, now), null);
  i.lastActivity = "2026-12-31T17:46:00Z";
  assert.equal(chooseReminder(i, now), null);
  i.lastActivity = "2026-12-31T17:00:00Z";
  check(i, "daily", "/app/entrainement");
});

test("Rappels · défi selon le jour parisien, tentative, quota, après minuit et voyage", () => {
  const i = input("daily");
  i.plan = "free";
  const c = check(i, "daily", "/app/entrainement");
  i.exerciseAvailable = false;
  assert.equal(chooseReminder(i, now), null);
  i.exerciseAvailable = true;
  i.attempts = [
    {
      id: randomUUID(),
      exercise_id: daily(c.day).id,
      version: 1,
      choice: 0,
      correct: false,
      created_at: "2026-12-30T23:30:00Z",
    },
  ];
  assert.equal(chooseReminder(i, now), null);
  i.attempts = [];
  assert.equal(
    resolveReminder(i, new Date("2026-12-31T23:01:00Z"), "daily", c.event),
    "/app",
  );
  i.settings.timezone = "America/New_York";
  const next = chooseReminder(i, new Date("2027-01-01T00:00:00Z"))!;
  assert.equal(next.day, "2026-12-31");
  assert.equal(next.event, "daily:2027-01-01");
});

test("Rappels · fenêtre de 30 min, sommeil, changements d’heure Europe/Paris", () => {
  const i = input("exam");
  i.activatedAt = "2026-01-01T07:00:00Z";
  for (const [date, exam, h] of [
    ["2026-03-29", "2026-03-30", "17"],
    ["2026-10-25", "2026-10-26", "18"],
  ]) {
    i.data.profile.exam = exam;
    i.lastActivity = date + "T15:00:00Z";
    const time = date + "T" + h;
    assert.equal(
      chooseReminder(i, new Date(time + ":29:59Z"))?.expiresAt,
      time + ":30:00.000Z",
    );
    assert.equal(chooseReminder(i, new Date(time + ":30:00Z")), null);
  }
  i.data.profile.exam = "2027-01-01";
  i.lastActivity = "2026-12-31T16:00:00Z";
  i.settings.time = "20:30";
  assert(chooseReminder(i, new Date("2026-12-31T19:59:59Z")));
  assert.equal(chooseReminder(i, new Date("2026-12-31T20:00:00Z")), null);
  for (const time of ["21:00", "07:45", "20:45", "19:02"]) {
    i.settings.time = time;
    assert.equal(chooseReminder(i, now), null);
  }
});
