import test from "node:test";
import assert from "node:assert/strict";
import {
  activeGoal,
  clarify,
  cleanFollowUps,
  decisionPrompt,
  emptyLesson,
  forgetItem,
  localReview,
  mergeLesson,
  priority,
} from "../lib/coach";
import { dataSchema, emptyData, today } from "../lib/model";
import {
  activityObjective,
  lessonObservations,
  lessonReminder,
  nextCase,
  objectiveProgress,
  previousSuccess,
  suggestedObjective,
  withFacts,
} from "../lib/v2/coaching";
import type { PracticeAttempt } from "../lib/v2/store";

const day = "2026-03-28",
  tomorrow = "2026-03-29";
const story =
  "J’ai réussi mon créneau, mais au giratoire je vois les voitures et j’hésite.";
const blank = (date = day) => emptyLesson(crypto.randomUUID(), date);
const review = () => localReview(blank(), story, "auto", []);
function quiz(correct: boolean, assisted = false, offset = 0): PracticeAttempt {
  return {
    kind: "programme",
    id: crypto.randomUUID(),
    itemId: "mm-c2-6-s2",
    version: "2.0.0",
    sessionId: null,
    assisted,
    correct,
    details: {},
    objectiveId: "C2.6",
    createdAt: new Date(Date.parse(day) + offset * 60000).toISOString(),
  };
}

test("V2 · Lucas relit deux extraits distincts et choisit une priorité de décision", () => {
  const proposal = review();
  assert.equal(proposal.prompt, decisionPrompt);
  const draft = {
    ...proposal,
    step: "clarify" as const,
    clarification: "Quand les autres s’impatientent",
    story,
  };
  const before = { ...emptyData(), draft };
  assert.equal(lessonObservations(before, "C2.6").length, 0);
  assert.equal(activeGoal(before), null);
  const lesson = clarify(draft, "auto", []);
  assert.equal(lesson.precision, draft.clarification);
  assert.equal(lesson.objectiveId, "C2.6");
  assert.deepEqual(
    lesson.observations?.map((o) => [o.kind, o.text, o.objectiveId]),
    [
      ["success", "J’ai réussi mon créneau", "C2.7"],
      ["difficulty", "au giratoire je vois les voitures et j’hésite.", "C2.6"],
    ],
  );
  const data = dataSchema.parse(mergeLesson(before, lesson));
  assert.equal(previousSuccess(data)?.text, lesson.success);
  assert.equal(priority(data, [], tomorrow).objectiveId, "C2.6");
  const follow = {
    id: lesson.id,
    skill: "giratoires" as const,
    objectiveId: "C2.6",
    text: "",
  };
  const notYet = mergeLesson(data, {
    ...blank(tomorrow),
    followUp: { ...follow, result: "skipped" },
  });
  assert.deepEqual(
    priority(notYet, [], tomorrow),
    priority(data, [], tomorrow),
  );
  const afterQuiz = objectiveProgress(notYet, "C2.6", [quiz(true)], []);
  assert.equal(afterQuiz.practice, "unknown");
  assert.equal(afterQuiz.firstCorrect, 1);
  const success = mergeLesson(notYet, {
    ...blank(tomorrow),
    followUp: { ...follow, result: "alone" },
  });
  assert.equal(activeGoal(success), null);
  assert.equal(objectiveProgress(success, "C2.6", [], []).practice, "alone");
  assert.equal(objectiveProgress(success, "C2.7", [], []).practice, "unknown");
});

test("V2 · trois axes indépendants, rappels aidés et correction autonome", () => {
  const { lesson } = review();
  const point = lesson.observations![1];
  point.practice = "help";
  point.stress = 4;
  point.confidence = 2;
  const data = mergeLesson(emptyData(), lesson);
  const attempts = [quiz(false), quiz(true, true, 1)];
  const reminders = [
    {
      itemId: attempts[0].itemId,
      kind: "programme" as const,
      objectiveId: "C2.6",
      due: tomorrow,
      level: 1,
    },
  ];
  const before = objectiveProgress(data, "C2.6", attempts, reminders);
  assert.equal(before.practice, "help");
  assert.equal(before.stress, 4);
  assert.equal(before.confidence, 2);
  assert.equal(before.errors, 1);
  assert.equal(before.firstCorrect, 0);
  assert.equal(before.nextReminder, tomorrow);
  const after = objectiveProgress(
    data,
    "C2.6",
    [...attempts, quiz(true, false, 2)],
    reminders,
  );
  assert.equal(after.errors, 0);
  assert.ok(after.lastCorrection);
  assert.equal(after.retries, 2);
  assert.equal(after.practice, "help");
  assert.equal(after.firstCorrect, 0);
});

test("V2 · les corrections et l’oubli éliminent les anciennes traces des autres contextes", () => {
  const { lesson } = review();
  const stale = { ...lesson, difficulty: "J’hésite au démarrage." };
  assert.equal(
    dataSchema.safeParse({ ...emptyData(), lessons: [stale] }).success,
    false,
  );
  const revised = withFacts(
    {
      ...stale,
      skill: "commandes",
      objectiveId: "C1.4",
      goal: "Départ",
      question: "Comment démarrer ?",
      exerciseId: null,
    },
    "auto",
    "difficulty",
  );
  const data = mergeLesson(emptyData(), revised);
  assert.deepEqual(lessonObservations(data, "C2.6"), []);
  assert.equal(lessonObservations(data, "C1.4").length, 1);
  assert.equal(priority(data, [], day).objectiveId, "C1.4");
  const corrected = cleanFollowUps({
    ...data,
    lessons: [
      revised,
      {
        ...blank(tomorrow),
        followUp: {
          id: revised.id,
          skill: "giratoires",
          objectiveId: "C2.6",
          result: "alone",
          text: "",
        },
      },
    ],
  });
  assert.equal(corrected.lessons[1].followUp, null);
  const forgotten = forgetItem(
    {
      ...corrected,
      draft: {
        lesson: blank(),
        initial: revised,
        step: "story",
        story: "",
        clarification: "",
        prompt: "",
      },
    },
    revised.id,
  );
  assert.equal(previousSuccess(forgotten), undefined);
  assert.equal(forgotten.draft, null);
  assert.equal(activeGoal(forgotten), null);
});

test("V2 · lecture V1, exercice archivé et manœuvre ambiguë sans double attribution", () => {
  const lesson = {
    ...blank(),
    exerciseId: "retire-v1",
    skill: "manoeuvres" as const,
    goal: "Mes manœuvres",
  };
  const data = dataSchema.parse({ ...emptyData(), lessons: [lesson] });
  assert.equal(data.lessons[0].exerciseId, "retire-v1");
  assert.equal(activeGoal(data)?.goal, lesson.goal);
  assert.equal(priority(data, [], day).objectiveId, null);
  assert.equal(suggestedObjective("Ma manœuvre"), null);
  assert.equal(suggestedObjective("Mon demi-tour"), "C1.9");
  assert.equal(suggestedObjective("Mon créneau"), "C2.7");
  for (const id of ["C1.9", "C2.7"])
    assert.equal(objectiveProgress(data, id, [], []).addressed, false);
});

test("V2 · confiance, première leçon automatique et reprise après échec restent distinctes", () => {
  const data = emptyData();
  data.profile.gearbox = "auto";
  data.profile.stage = "beginner";
  assert.equal(priority(data, [], day).objectiveId, "C1.2");
  data.profile.stage = "retry";
  assert.equal(priority(data, [], day).skill, "examen");
  data.profile.stage = "learning";
  data.notes.push({
    id: crypto.randomUUID(),
    date: day,
    kind: "feeling",
    skill: "stress",
    origin: "welcome",
    text: "Je ressens du stress.",
  });
  assert.equal(priority(data, [], day).skill, "stress");
  assert.equal(priority(data, [], day).objectiveId, null);
  assert.equal(suggestedObjective("Un souci avec l’embrayage", "auto"), null);
});

test("V2 · rappel interne à Paris, report et passage à l’heure d’été", () => {
  const data = emptyData();
  data.profile.nextLesson = tomorrow;
  data.lessonReminder = tomorrow;
  const before = today(new Date("2026-03-28T22:59Z")),
    after = today(new Date("2026-03-28T23:00Z"));
  assert.match(lessonReminder(data, before)!, /demain/);
  assert.match(lessonReminder(data, after)!, /aujourd’hui/);
  data.prepared = after;
  assert.equal(lessonReminder(data, after), null);
  data.profile.nextLesson = "2026-04-04";
  assert.equal(lessonReminder(data, "2026-04-03"), null);
});

test("V2 · un cas suggéré doit être publié et correspondre à la priorité active", () => {
  const cases = ["mm-c2-6-s1", "mm-c2-6-s2"].map((exerciceId) => ({
    id: "C2.6",
    exerciceId,
  }));
  assert.equal(
    nextCase("C2.6", cases, [], cases[1].exerciceId),
    cases[1].exerciceId,
  );
  assert.equal(
    nextCase("C2.6", cases, [quiz(true)], cases[1].exerciceId),
    cases[0].exerciceId,
  );
  assert.equal(nextCase("C2.6", [], [], cases[1].exerciceId), null);
  assert.equal(nextCase("C2.7", cases, []), null);
  assert.equal(activityObjective("mm-c2-6-s2"), "C2.6");
  assert.equal(activityObjective("mm-c2-9-s1"), null);
});

test("V2 · deux onglets réutilisent le même UUID d’analyse pour le même brouillon", async () => {
  const { analysisRequestId } = await import("../lib/v2/coaching");
  const { analysisInput } = await import("../lib/ai/schema");
  const lessonId = crypto.randomUUID();
  const id = await analysisRequestId(lessonId, story, "");
  assert.equal(
    analysisInput.safeParse({
      userId: crypto.randomUUID(),
      lessonId,
      requestId: id,
      text: story,
    }).success,
    true,
  );
  assert.equal(id, await analysisRequestId(lessonId, " " + story, ""));
  assert.notEqual(
    id,
    await analysisRequestId(lessonId, story, "Je vois arriver les voitures."),
  );
  assert.notEqual(id, await analysisRequestId(crypto.randomUUID(), story, ""));
});

test("V2 · une remarque comportant un contraste reste attribuée au moniteur", () => {
  const sentence =
    "Mon moniteur dit que je me place mieux mais j’hésite au giratoire.";
  const { lesson } = localReview(blank(), sentence, "manual", []);
  assert.equal(lesson.feedback, sentence);
  assert.equal(lesson.difficulty, "");
  assert.equal(lesson.observations?.[0]?.kind, "feedback");
  assert.equal(lesson.observations?.[0]?.practice, "unknown");
});

test("Première suggestion · une question au moniteur et un exercice distinct", () => {
  const data = emptyData();
  data.profile.stage = "learning";
  const next = priority(data, [], today());
  assert.equal(next.exercise?.id, "anticiper-ballon");
  assert.match(next.question, /indices.*anticiper.*\?/);
});
