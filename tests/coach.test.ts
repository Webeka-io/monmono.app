import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { exercises, skillList } from "../lib/catalog";
import {
  activeGoal,
  cleanFollowUps,
  forgetItem,
  theoryHistory,
  clarify,
  decision,
  emptyLesson,
  exerciseFor,
  giratoirePrompt,
  localReview,
  mergeLesson,
  perception,
  practiceProgress,
  priority,
  type Draft,
  type Lesson,
} from "../lib/coach";
import { dataSchema, emptyData, today, type Attempt } from "../lib/model";

const day = "2026-03-27";
const tomorrow = "2026-03-28";
const story =
  "J’ai fait deux heures. J’ai réussi mon créneau tout seul. Mon moniteur m’a dit que je regardais trop tard dans les giratoires.";
const lesson = (date = day) => emptyLesson(crypto.randomUUID(), date);

function lucas() {
  const data = emptyData();
  data.profile = {
    ...data.profile,
    stage: "learning",
    name: "Lucas",
    gearbox: "manual",
    initialMinutes: 720,
    nextLesson: day,
  };
  const draft: Draft = {
    step: "clarify",
    story,
    clarification: decision,
    ...localReview(lesson(), story, "manual", []),
  };
  return { ...data, draft };
}

function nextLesson(
  previous: Lesson,
  result: NonNullable<Lesson["followUp"]>["result"],
) {
  const followUp = {
    id: previous.id,
    skill: previous.skill!,
    result,
    text: "",
  };
  return { ...lesson(tomorrow), followUp };
}

test("Lucas relit sa réussite, le retour rapporté et son hésitation avant tout enregistrement", () => {
  const draftData = lucas();
  const { draft } = draftData;
  assert.equal(draft.lesson.minutes, 120);
  assert.equal(draft.lesson.success, "J’ai réussi mon créneau tout seul.");
  assert.equal(
    draft.lesson.feedback,
    "Mon moniteur m’a dit que je regardais trop tard dans les giratoires.",
  );
  assert.equal(draft.lesson.difficulty, "");
  assert.equal(draft.prompt, giratoirePrompt);
  assert.equal(activeGoal(draftData), null);
  assert.deepEqual(
    priority(draftData, [], day),
    priority(emptyData(), [], day),
  );
  assert.equal(dataSchema.parse(draftData).lessons.length, 0);

  const first = clarify(draft, "manual", []);
  assert.equal(first.difficulty, decision);
  assert.match(first.goal, /décision en giratoire/);
  assert.match(first.question, /décider/);
  const saved = mergeLesson(draftData, first);
  assert.deepEqual(mergeLesson(saved, first), saved);
  assert.equal(saved.lessons.length, 1);
  assert.equal(saved.profile.initialMinutes, 720);
  assert.equal(saved.profile.nextLesson, "");
  assert.equal(saved.draft, null);
  assert.ok(!JSON.stringify(saved).includes("J’ai fait deux heures"));
  const plan = priority(saved, [], tomorrow);
  assert.match(plan.reason, /27 mars 2026/);
  assert.equal(plan.exercise?.id, "giratoire-decision");
  assert.equal(plan.question, first.question);
  const attempt: Attempt = {
    id: crypto.randomUUID(),
    exercise_id: "giratoire-decision",
    version: 1,
    choice: 1,
    correct: true,
    created_at: tomorrow,
  };
  const afterQuiz = priority(saved, [attempt], tomorrow);
  assert.equal(afterQuiz.goal, plan.goal);
  assert.equal(afterQuiz.exercise?.id, "giratoire-regard");
  assert.equal(saved.lessons.length, 1);
  assert.equal(activeGoal(saved)?.id, first.id);
  assert.equal(practiceProgress(saved).get("giratoires"), "active");
});

test("La route d’un débutant ne déduit rien de ses heures, de l’examen ou du brouillon", () => {
  const data = lucas();
  data.profile.stage = "beginner";
  data.profile.exam = tomorrow;
  data.draft.lesson = clarify(data.draft, "manual", []);
  for (const gearbox of ["manual", "auto", ""] as const) {
    data.profile.gearbox = gearbox;
    const progress = practiceProgress(data);
    assert.equal(progress.size, gearbox === "manual" ? 13 : 12);
    assert.equal(progress.has("embrayage"), gearbox === "manual");
    assert.ok(!progress.has("stress") && !progress.has("examen"));
    assert.ok([...progress.values()].every((state) => state === "unknown"));
  }
});

test("C2 distingue la réussite en giratoire, les contrôles en cours et les manœuvres sans objectif", () => {
  const user = lucas();
  const first = clarify(user.draft, "manual", []);
  const second: Lesson = {
    ...nextLesson(first, "alone"),
    skill: "controles",
    goal: "Vérifier mes angles morts",
  };
  const data = mergeLesson(mergeLesson(user, first), second);
  const progress = practiceProgress(data);
  assert.equal(progress.get("giratoires"), "resolved");
  assert.equal(progress.get("controles"), "active");
  assert.equal(progress.get("manoeuvres"), "unknown");
  assert.equal(progress.get("installation"), "unknown");

  const difficulty: Lesson = {
    ...lesson(tomorrow),
    skill: "giratoires",
    difficulty: "J’hésite à nouveau.",
  };
  const reopened = mergeLesson(data, difficulty);
  assert.equal(practiceProgress(reopened).get("giratoires"), "active");
  assert.equal(practiceProgress(reopened).get("controles"), "active");
  assert.deepEqual(
    practiceProgress(forgetItem(reopened, difficulty.id)),
    progress,
  );
  assert.equal(
    practiceProgress(forgetItem(data, second.id)).get("giratoires"),
    "active",
  );
});

test("Deux réussites hors de l’ordre des bornes ne valident pas les autres compétences", () => {
  const goal: Lesson = {
    ...lesson(),
    skill: "autonomie",
    goal: "Choisir mon itinéraire",
  };
  const other: Lesson = {
    ...nextLesson(goal, "alone"),
    skill: "installation",
    goal: "Régler mon siège",
  };
  const data = emptyData();
  data.lessons = [goal, other, nextLesson(other, "alone")];
  const progress = practiceProgress(data);
  assert.equal(progress.get("autonomie"), "resolved");
  assert.equal(progress.get("installation"), "resolved");
  assert.equal(progress.get("commandes"), "unknown");
});

test("Le retour « seul » exige un objectif antérieur toujours présent sur le même thème", () => {
  const user = lucas();
  const first = clarify(user.draft, "manual", []);
  const second = nextLesson(first, "alone");
  const data = mergeLesson(mergeLesson(user, first), second);
  assert.equal(practiceProgress(data).get("giratoires"), "resolved");
  assert.equal(
    practiceProgress(forgetItem(data, first.id)).get("giratoires"),
    "unknown",
  );
  for (const lessons of [
    [second],
    [{ ...first, skill: "manoeuvres" as const }, second],
    [{ ...first, goal: "" }, second],
    [{ ...first, date: "2026-03-29" }, second],
    [second, { ...first, date: second.date }],
  ]) {
    const progress = practiceProgress({ ...data, lessons });
    assert.ok(![...progress.values()].includes("resolved"));
    assert.equal(second.followUp.result, "alone");
  }
});

test("Le suivi distingue l’aide, le point non travaillé et la réussite en autonomie", () => {
  const user = lucas();
  const first = clarify(user.draft, "manual", []);
  const data = mergeLesson(user, first);
  for (const result of ["skipped", "other", "help", "hard"] as const) {
    const next = mergeLesson(data, nextLesson(first, result));
    assert.deepEqual(activeGoal(next), activeGoal(data));
    assert.equal(practiceProgress(next).get("giratoires"), "active");
    if (result === "skipped")
      assert.deepEqual(
        priority(next, [], tomorrow),
        priority(data, [], tomorrow),
      );
  }
  const done = mergeLesson(
    { ...data, theme: "giratoires" },
    nextLesson(first, "alone"),
  );
  assert.equal(done.lessons.length, 2);
  assert.equal(done.lessons[0].difficulty, decision);
  assert.equal(activeGoal(done), null);
  assert.notEqual(priority(done, [], tomorrow).skill, "giratoires");

  const reopened = mergeLesson(done, {
    ...lesson(tomorrow),
    skill: "giratoires",
    difficulty: "J’ai encore hésité.",
  });
  assert.equal(priority(reopened, [], tomorrow).skill, "giratoires");
  assert.doesNotMatch(priority(reopened, [], tomorrow).reason, /récurrente/);
});

test("Une réponse non renseignée, une remarque ou une question ne prouvent pas une difficulté", () => {
  const { draft } = lucas();
  assert.equal(
    clarify({ ...draft, clarification: "Je ne sais pas" }, "manual", [])
      .difficulty,
    "",
  );
  assert.equal(
    clarify({ ...draft, clarification: perception }, "manual", []).exerciseId,
    "giratoire-regard",
  );
  const question = localReview(
    lesson(),
    "J’ai du mal avec les giratoires ?",
    "manual",
    [],
  );
  assert.equal(question.lesson.goal, "");
  assert.equal(question.lesson.difficulty, "");
});

test("Une correction et un oubli changent immédiatement la recommandation", () => {
  const user = lucas();
  const first = clarify(user.draft, "manual", []);
  const data = mergeLesson(user, first);
  const updated = mergeLesson(data, {
    ...first,
    skill: "controles",
    goal: "Revoir mes angles morts",
    question: "",
    exerciseId: null,
  });
  assert.equal(activeGoal(updated)?.goal, "Revoir mes angles morts");
  assert.equal(priority(updated, [], day).exercise?.id, "angles-morts");
  const removed = { ...updated, lessons: [] };
  assert.equal(activeGoal(removed), null);
  assert.notEqual(priority(removed, [], day).skill, "controles");
});

test("Une récurrence exige deux séances récentes, distinctes et un même point non résolu", () => {
  const first: Lesson = {
    ...lesson(),
    skill: "giratoires",
    difficulty: decision,
  };
  const seen: Lesson = {
    ...lesson(),
    skill: "giratoires",
    difficulty: perception,
  };
  const recent: Lesson = {
    ...lesson(tomorrow),
    skill: "controles",
    difficulty: "Angles morts",
  };
  const data = { ...emptyData(), lessons: [first, seen, recent] };
  assert.doesNotMatch(priority(data, [], tomorrow).reason, /récurrente/);
  const recurring = {
    ...data,
    lessons: [first, seen, { ...first, id: crypto.randomUUID() }, recent],
  };
  assert.match(priority(recurring, [], tomorrow).reason, /récurrente/);
  assert.equal(priority(recurring, [], tomorrow).skill, "giratoires");
  assert.equal(priority(recurring, [], "2026-05-10").skill, "controles");
  assert.equal(
    priority({ ...recurring, theme: "stress" }, [], tomorrow).skill,
    "stress",
  );
  const chosen = mergeLesson(recurring, {
    ...lesson(tomorrow),
    skill: "insertion",
    goal: "Insertion en autonomie",
  });
  assert.equal(priority(chosen, [], tomorrow).skill, "insertion");
  assert.equal(priority(chosen, [], tomorrow).exercise, null);
  assert.match(priority(chosen, [], tomorrow).question, /Insertion/);
});

test("Les préférences et la première leçon priment sur les heures déclarées", () => {
  const data = emptyData();
  data.profile.gearbox = "auto";
  data.profile.stage = "beginner";
  assert.equal(priority(data, [], day).exercise?.id, "premiere-lecon");
  assert.doesNotMatch(priority(data, [], day).reason, /\d/);
  assert.ok(!skillList("auto").includes("embrayage"));
  assert.equal(exerciseFor("embrayage", "auto", []), null);
  assert.ok(exerciseFor("embrayage", "manual", []));
  data.profile.stage = "retry";
  assert.equal(priority(data, [], day).exercise?.id, "preparer-examen");
  data.profile.stage = "learning";
  data.profile.exam = tomorrow;
  assert.equal(priority(data, [], day).exercise?.id, "preparer-examen");
  data.profile.initialMinutes = 0;
  assert.equal(priority(data, [], day).exercise?.id, "preparer-examen");
});

test("Un objectif d’accueil peut être revu après une leçon", () => {
  const data = emptyData();
  const id = crypto.randomUUID();
  data.notes.push({
    id,
    date: day,
    kind: "goal",
    text: "Indiquer mes changements de direction",
    skill: "controles",
    origin: "welcome",
  });
  assert.equal(activeGoal(data)?.id, id);
  const next = mergeLesson(data, {
    ...lesson(tomorrow),
    followUp: { id, skill: "controles", result: "alone", text: "Ça a été." },
  });
  assert.equal(activeGoal(next), null);
  assert.equal(practiceProgress(next).get("controles"), "resolved");
  assert.equal(
    practiceProgress(forgetItem(next, id)).get("controles"),
    "unknown",
  );
});

test("Dates à Paris et minutes de séance", () => {
  assert.equal(today(new Date("2026-03-28T22:59:59Z")), "2026-03-28");
  assert.equal(today(new Date("2026-03-28T23:00:00Z")), "2026-03-29");
  assert.equal(today(new Date("2026-03-29T22:00:00Z")), "2026-03-30");
  assert.equal(
    localReview(lesson(), "Ma leçon de 1h30.", "", []).lesson.minutes,
    90,
  );
  assert.equal(
    localReview(lesson(), "J’ai fait 45 minutes.", "", []).lesson.minutes,
    45,
  );
  assert.equal(
    localReview(lesson(), "Je conduis depuis 12 heures.", "", []).lesson
      .minutes,
    null,
  );
});

test("Le catalogue versionné propose des choix valides et des médias disponibles", () => {
  const ids = new Set<string>();
  for (const ex of exercises) {
    assert.ok(!ids.has(ex.id));
    ids.add(ex.id);
    assert.ok(ex.version >= 1);
    assert.ok(ex.minutes >= 2 && ex.minutes <= 5);
    assert.ok(ex.correction && ex.explanation);
    if (ex.type !== "card") assert.ok(ex.choices[ex.answer]);
    if (ex.source)
      assert.match(
        ex.source.url,
        /^https:\/\/www\.(service-public|legifrance)\.gouv\.fr\//,
      );
    if (ex.video) {
      assert.ok(existsSync("public" + ex.video.src));
      assert.ok(existsSync("public" + ex.video.poster));
    }
  }
  assert.ok(ids.size >= 9);
});

test("Supprimer un objectif retire les réponses associées, pas les autres données de la leçon", () => {
  const account = lucas();
  const first = clarify(account.draft, "manual", []);
  const second = {
    ...nextLesson(first, "alone"),
    minutes: 90,
    success: "J’ai réussi une manœuvre.",
  };
  const data = mergeLesson(mergeLesson(account, first), second);
  const remaining = forgetItem(data, first.id);
  assert.deepEqual(remaining.lessons, [{ ...second, followUp: null }]);
  assert.equal(remaining.profile.initialMinutes, 720);
  const corrected = cleanFollowUps({
    ...data,
    lessons: [{ ...first, skill: "manoeuvres" }, second],
  });
  assert.equal(corrected.lessons[1].followUp, null);
});

test("Les premières tentatives se distinguent des nouveaux essais de la même version", () => {
  const first: Attempt = {
    id: crypto.randomUUID(),
    exercise_id: "cycliste",
    version: 1,
    choice: 0,
    correct: false,
    created_at: day,
  };
  const retry = {
    ...first,
    id: crypto.randomUUID(),
    choice: 1,
    correct: true,
    created_at: tomorrow,
  };
  const newer = { ...retry, id: crypto.randomUUID(), version: 2 };
  const history = theoryHistory([newer, retry, first]);
  assert.deepEqual(history.first, { correct: 1, total: 2 });
  assert.deepEqual(history.retries, { correct: 1, total: 1 });
});

test("Une précision ouverte ne crée ni difficulté ni objectif sans confirmation", () => {
  const { draft } = lucas();
  const reply = clarify(
    {
      ...draft,
      prompt: "Que s’est-il passé ensuite ?",
      clarification: "J’ai réussi une deuxième fois.",
    },
    "manual",
    [],
  );
  assert.equal(reply.precision, "J’ai réussi une deuxième fois.");
  assert.equal(reply.difficulty, "");
  assert.equal(reply.goal, "");
  assert.equal(
    reply.feedback,
    "Mon moniteur m’a dit que je regardais trop tard dans les giratoires.",
  );
});

test("Une séance sans entraînement ne rouvre pas un ancien objectif réalisé seul", () => {
  const user = lucas();
  const first = clarify(user.draft, "manual", []);
  const done = mergeLesson(
    mergeLesson(user, first),
    nextLesson(first, "alone"),
  );
  const stale = mergeLesson(done, nextLesson(first, "skipped"));
  assert.equal(activeGoal(stale), null);
  assert.notEqual(priority(stale, [], tomorrow).skill, "giratoires");
});
