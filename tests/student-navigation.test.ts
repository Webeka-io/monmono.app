import test from "node:test";
import assert from "node:assert/strict";
import manifest from "../app/manifest";
import {
  goalText,
  pastLessonToConfirm,
  studentGoal,
} from "../lib/journal/priority";
import { emptyLesson } from "../lib/coach";
import { emptyData } from "../lib/model";
import { reconcile } from "../lib/journal/facts";

test("Le raccourci de l’application ouvre l’accueil et suit la navigation élève", () => {
  const config = manifest();
  assert.equal(config.start_url, "/app");
  assert.deepEqual(
    config.shortcuts?.map(({ name, url }) => [name, url]),
    [
      ["Accueil", "/app"],
      ["Paco", "/app/paco"],
      ["Progression", "/app/progression"],
    ],
  );
});

test("L’accueil et le fil privilégient l’objectif confirmé du jour et oublient une suggestion supprimée", () => {
  const profile = emptyData();
  const [day] = reconcile([], {
    id: "fd01c420-ce59-4236-a739-5c0ba10c1785",
    created_at: "2026-03-19T13:42:00.000Z",
    revision: 2,
    text: "Aujourd’hui, j’ai réussi deux insertions sans rappel.",
  });
  assert.ok(day);
  assert.equal(studentGoal(profile), null);
  const suggestion = studentGoal(profile, day);
  assert.ok(suggestion);
  assert.match(suggestion.goal, /insérer/);
  assert.equal(goalText(suggestion), "Travailler " + suggestion.goal);
  const confirmed = {
    id: "cc7aee3d-f6a7-4e88-bf58-87cd63624ae9",
    date: day.date,
    kind: "goal",
    text: "Revoir les contrôles",
    skill: "controles",
    origin: "chat",
  } as const;
  profile.notes.push(confirmed);
  assert.deepEqual(studentGoal(profile, day), {
    goal: confirmed.text,
    confirmed: true,
  });
  assert.equal(goalText(studentGoal(profile, day)!), confirmed.text);
  profile.notes[0] = { ...confirmed, date: "2026-03-15" };
  assert.equal(studentGoal(profile, day)?.confirmed, false);
  assert.equal(studentGoal(profile)?.goal, confirmed.text);
});

test("Un rendez-vous passé appelle une question, jamais une leçon inventée", () => {
  const data = emptyData();
  const date = "2026-03-19";
  const next = "2026-03-20";
  assert.equal(pastLessonToConfirm(data, undefined, next), null);
  data.profile.nextLesson = date;
  assert.equal(pastLessonToConfirm(data, undefined, "2026-03-18"), null);
  assert.equal(pastLessonToConfirm(data, undefined, date), null);
  assert.equal(pastLessonToConfirm(data, undefined, next), date);
  assert.equal(data.lessons.length, 0);
  assert.equal(studentGoal(data), null);

  const [day] = reconcile([], {
    id: "fd01c420-ce59-4236-a739-5c0ba10c1785",
    created_at: date + "T13:42:00.000Z",
    revision: 1,
    text: "Aujourd’hui, j’ai réussi un créneau avec aide.",
  });
  assert.equal(pastLessonToConfirm(data, day, next), null);
  const lesson = emptyLesson("cc7aee3d-f6a7-4e88-bf58-87cd63624ae9", date);
  data.lessons.push(lesson);
  assert.equal(pastLessonToConfirm(data, undefined, next), null);
  assert.equal(data.profile.nextLesson, date);
});
