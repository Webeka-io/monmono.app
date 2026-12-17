import test from "node:test";
import assert from "node:assert/strict";
import { emptyLesson, forgetItem } from "../lib/coach";
import { emptyData } from "../lib/model";
import {
  drivingObservations,
  duration,
  lessonActivity,
} from "../lib/progression";

const day = "2026-01-15";
const lesson = (date: string, minutes: number | null) => ({
  ...emptyLesson(crypto.randomUUID(), date),
  minutes,
});

test("Le bilan conserve les sources et distingue un objectif réussi d’une difficulté encore ouverte", () => {
  const data = emptyData();
  const goal = {
    ...lesson("2026-01-02", 90),
    skill: "giratoires" as const,
    goal: "Choisir le moment de m’engager",
    difficulty: "J’hésite à m’engager.",
    success: "J’ai réussi un créneau.",
    feedback: "Mon moniteur me dit de regarder plus loin.",
  };
  const last = {
    ...lesson(day, null),
    followUp: {
      id: goal.id,
      result: "alone" as const,
      skill: goal.skill,
      text: "",
    },
    difficulty: "À revoir de nuit",
  };
  data.lessons = [goal, last];
  data.notes = [
    {
      id: crypto.randomUUID(),
      kind: "difficulty",
      text: "J’hésite en giratoire.",
      skill: null,
      origin: "welcome",
      date: "2026-01-01",
    },
    {
      id: crypto.randomUUID(),
      kind: "difficulty",
      text: "Je stresse.",
      skill: "stress",
      origin: "chat",
      date: day,
    },
  ];
  const history = drivingObservations(data, day);
  assert.deepEqual(
    history.success.map((row) => row.text),
    [goal.goal, goal.success],
  );
  assert.equal(history.success[0].origin, "followUp");
  assert.deepEqual(
    history.difficulty.map((row) => row.text),
    [last.difficulty],
  );
  assert.equal(history.feedback[0].text, goal.feedback);
  assert.equal(history.feeling[0].origin, "chat");
  assert.equal(
    drivingObservations(forgetItem(data, goal.id), day).success.length,
    0,
  );
});

test("Les mois changent d’année et les durées manquantes ne deviennent pas des zéros déclarés", () => {
  const { minutes, timed, months } = lessonActivity(
    [
      lesson("2025-07-31", 45),
      lesson("2025-11-30", null),
      lesson("2025-12-31", 65),
      lesson(day, 90),
      lesson(day, null),
    ],
    day,
  );
  assert.equal(minutes, 200);
  assert.equal(timed, 3);
  assert.equal(months.length, 6);
  assert.equal(months[0].month, "2025-08");
  assert.deepEqual(months.slice(-3), [
    { month: "2025-11", minutes: 0, count: 1, timed: 0 },
    { month: "2025-12", minutes: 65, count: 1, timed: 1 },
    { month: "2026-01", minutes: 90, count: 2, timed: 1 },
  ]);
  assert.equal(duration(0), "0 h");
  assert.equal(duration(45), "45 min");
  assert.equal(duration(65), "1 h 05");
  assert.equal(duration(840), "14 h");
});
