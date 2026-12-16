import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { programmeSchema } from "../lib/v2/editorial-schema";
import raw from "../lib/v2/data/programme.json";
import {
  adaptSituation,
  correction,
  questionForStudent,
} from "../lib/v2/programme-cases";
import { examReview, examWindow } from "../lib/v2/programme-dates";
import { reviewQueue } from "../lib/v2/programme-errors";
import {
  examState,
  programmeCommand,
  reviewDays,
} from "../lib/v2/programme-forms";
import type { PracticeAttempt, PracticeSession } from "../lib/v2/store";

const cases = programmeSchema
  .parse(raw)
  .flatMap((b) =>
    b.objectifs.flatMap(({ variante, ...primary }) => [primary, variante]),
  );

test("64 situations dans chaque boîte, un seul corrigé et aucune réponse dans l’objet initial", () => {
  for (const gearbox of ["auto", "manual", ""] as const) {
    const adapted = cases.map((item) => adaptSituation(item, gearbox));
    assert.equal(new Set(adapted.map((item) => item.situation)).size, 64);
    for (const [index, item] of adapted.entries()) {
      assert.equal(item.exerciceId, cases[index].exerciceId);
      assert.equal(item.reponse, cases[index].reponse);
      assert.deepEqual(Object.keys(questionForStudent(item)), [
        "exerciceId",
        "question",
        "choix",
      ]);
      const answers = item.choix.map((_, choice) => correction(item, choice));
      assert.equal(answers.filter((x) => x.correct).length, 1);
      const success = answers[item.reponse];
      assert.equal(success.expected, item.choix[item.reponse]);
      assert.ok(
        success.teacher &&
          success.reflect &&
          success.explanation &&
          success.practice &&
          success.trap,
      );
      if (gearbox === "auto")
        assert.doesNotMatch(JSON.stringify(item), /embrayage/i);
    }
  }
  for (const item of cases.filter((c) => c.id === "C1.6")) {
    const auto = adaptSituation(item, "auto"),
      manual = adaptSituation(item, "manual");
    assert.notEqual(auto.situation, manual.situation);
    assert.doesNotMatch(JSON.stringify(manual), /mode D/);
    assert.match(auto.situation, /automatique/);
  }
  const stories = cases
    .map((item) => adaptSituation(item, "auto").situation)
    .join(" ");
  assert.match(stories, /klaxonne/);
  assert.match(stories, /retard.*écourter la pause/);
  assert.match(stories, /rabattre au dernier moment/);
});

test("Jour J suit le calendrier civil et ne cumule ni retard ni report", () => {
  const exam = "2027-03-30";
  for (const [day, days, step] of [
    ["2027-03-16", 14, 14],
    ["2027-03-20", 10, 14],
    ["2027-03-23", 7, 7],
    ["2027-03-26", 4, 7],
    ["2027-03-27", 3, 3],
    ["2027-03-28", 2, 3],
    ["2027-03-29", 1, 1],
  ] as const) {
    const result = examWindow(exam, day);
    assert.equal(result.kind, "prepare");
    assert.equal(result.days, days);
    assert.equal(result.step, step);
    assert.ok(
      result.activity &&
        result.priority &&
        result.question &&
        result.href.startsWith("/app/entrainement/"),
    );
  }
  assert.equal(examWindow("", exam).kind, "none");
  assert.equal(examWindow(exam, exam).kind, "today");
  assert.equal(examWindow(exam, "2027-03-31").kind, "past");
  assert.equal(examWindow("2027-04-30", "2027-03-29").kind, "later");
});

test("Le bilan reste lié à la date et au choix de l’élève", () => {
  const state = {
    exam: "2026-01-15",
    outcome: "failed",
    feedback: "Hésitation",
    objectives: ["C2.6", "C3.5"],
  };
  const review: PracticeSession = {
    id: randomUUID(),
    revision: 2,
    state,
    kind: "examen",
    complete: true,
    updatedAt: "2026-01-20",
  };
  assert.deepEqual(examReview([review], state.exam), { ...state, revision: 2 });
  assert.equal(examReview([review], "2026-03-05"), null);
  for (const changes of [
    { objectives: ["C3.5", "C3.5"] },
    { objectives: ["C5.1"] },
    { outcome: "passed" },
    { score: 25 },
  ]) {
    assert.equal(examState.safeParse({ ...state, ...changes }).success, false);
  }
  assert.ok(
    examState.safeParse({ ...state, feedback: "", objectives: [] }).success,
  );
});

test("Pas de correction, de propriétaire ni de réussite de manœuvre déclarables par le client", () => {
  const base = { requestId: randomUUID(), version: "2.0.0" };
  const answer = {
    ...base,
    action: "answer",
    itemId: "mm-c1-6-s2",
    choice: 0,
    gearbox: "auto",
  };
  assert.ok(programmeCommand.safeParse(answer).success);
  for (const changes of [
    { choice: 3 },
    { correct: true },
    { objectiveId: "C2.6" },
    { userId: randomUUID() },
    { recommended: true },
  ]) {
    assert.equal(
      programmeCommand.safeParse({ ...answer, ...changes }).success,
      false,
    );
  }
  for (const help of ["verbal", "intervention", "alone", "unseen"]) {
    const report = { ...base, action: "return", itemId: "creneau", help };
    assert.ok(programmeCommand.safeParse(report).success);
    assert.equal(
      programmeCommand.safeParse({ ...report, correct: true }).success,
      false,
    );
  }
  for (const input of [[1, 3, 7, 14], [], [2, 5, 9], [365]])
    assert.ok(reviewDays.safeParse(input).success);
  for (const input of [[0], [1, 1], [3, 2], [1, 3, 7, 14, 30], [366], [1.5]])
    assert.equal(reviewDays.safeParse(input).success, false);
});

test("Mes erreurs déduplique la même notion, conserve les erreurs aidées et masque les items indisponibles", () => {
  const wrong: PracticeAttempt = {
    id: randomUUID(),
    kind: "oral",
    sessionId: randomUUID(),
    itemId: "ps-22",
    correct: false,
    version: "2.0.0",
    assisted: false,
    objectiveId: null,
    details: {},
    createdAt: "2027-01-01",
  };
  const assisted = {
    ...wrong,
    id: randomUUID(),
    sessionId: randomUUID(),
    createdAt: "2027-01-02",
    correct: true,
    assisted: true,
  };
  const corrected = {
    ...assisted,
    assisted: false,
    id: randomUUID(),
    createdAt: "2027-01-04",
  };
  const available = new Map([
    ["ps-22", { title: "Alerte", href: "/app/entrainement/oral?notion=ps-22" }],
  ]);
  const attempts = [assisted, wrong, { ...wrong, itemId: "retiré" }];
  const reminders = [
    {
      itemId: "ps-22",
      kind: "oral" as const,
      objectiveId: null,
      due: "2027-01-04",
      level: 1,
    },
  ];
  const queue = reviewQueue({ attempts, reminders }, available, true);
  assert.equal(queue.length, 1);
  assert.equal(queue[0].corrected, false);
  assert.equal(queue[0].due, "2027-01-04");
  assert.equal(
    reviewQueue({ attempts, reminders }, available, false)[0].due,
    null,
  );
  attempts.unshift(corrected);
  assert.equal(
    reviewQueue({ attempts, reminders }, available, true)[0].corrected,
    true,
  );
  assert.deepEqual(
    reviewQueue({ attempts, reminders: [] }, available, true),
    [],
  );
});
