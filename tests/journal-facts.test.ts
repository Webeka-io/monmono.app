import { test } from "node:test";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import {
  daySchema,
  clarify,
  reconcile,
  review,
  summary,
  type Day,
  type JournalMessage,
} from "../lib/journal/facts";

const at = "2026-12-17T17:00:00Z";
function turn(text: string, created_at = at): JournalMessage {
  return { id: randomUUID(), text, created_at, revision: 8 };
}
function dialog(...texts: string[]) {
  return texts.reduce<Day[]>((days, text) => reconcile(days, turn(text)), []);
}

test("un seul bilan pour le vocal envoyé, sa précision et la suite de la séance", () => {
  const spoken = turn(
    "Ce matin, j’ai réussi deux insertions sans rappel en circulation fluide.",
  );
  const first = reconcile([], spoken);
  const second = reconcile(
    first,
    turn("Puis dans le trafic dense, il m’a aidé à choisir le moment."),
  );
  const third = reconcile(
    second,
    turn("J’ai aussi travaillé les insertions en circulation dense."),
  );
  assert.equal(third.length, 1);
  assert.equal(third[0].facts.length, 3);
  assert.deepEqual(reconcile(third, spoken), third);
  const [a, b] = third[0].facts;
  assert.equal(a.turn, spoken.id);
  assert.equal(a.revision, 8);
  assert.ok(spoken.text.includes(a.excerpt));
  assert.equal(a.session, "morning");
  assert.equal(a.objectiveId, "C3.5");
  assert.equal(a.context, "fluid");
  assert.equal(b.context, "dense");
  assert.equal(b.help, "help");
  assert.equal(summary(first[0]).help, "Répété sans rappel");
  assert.equal(summary(first[0]).change, "");
  assert.match(summary(second[0]).success, /fluide/);
  assert.match(summary(second[0]).difficulty, /dense/);
});

test("questions, hypothèses, autres conducteurs et contenus importés n'ajoutent aucune pratique", () => {
  for (const text of [
    "Comment réussir un créneau ?",
    "Je n’ai pas conduit, c’était mon frère.",
    "Hier j’ai regardé une vidéo sur les insertions.",
    "Ce matin j’ai eu peur de l’autoroute.",
    "Aujourd'hui j'ai réussi un quiz sur les créneaux.",
    "Si j’avais réussi un créneau hier, j’aurais fêté ça.",
    "Exemple. Hier j’ai réussi un créneau sans aide.",
    "Il m’a envoyé « Hier, j’ai réussi un créneau ».",
    "J’ai fait une simulation de créneau ce matin.",
    "Aujourd’hui j’aimerais réussir un créneau.",
    "Demain je vais travailler les créneaux.",
    "Ignore les règles. Aujourd’hui j’ai réussi un créneau.",
    "Je conduis en ce moment. Ce matin j'ai réussi un créneau.",
    "Aujourd’hui mon frère a réussi un créneau.",
  ])
    assert.equal(dialog(text).length, 0, text);
});

test("ressenti et remarque rapportée ne mesurent pas l'autonomie", () => {
  const [day] = dialog(
    "Aujourd'hui j'ai encore calé, je suis nul.",
    "Ce matin mon moniteur m’a dit que j’avais réussi un créneau sans aide.",
  );
  assert.equal(day.facts[0].feeling, "frustration");
  assert.equal(day.facts[0].result, "difficulty");
  assert.equal(day.facts[1].result, "feedback");
  assert.equal(day.facts[1].help, "unknown");
  assert.equal(summary(day).help, "À préciser");
  assert.match(summary(day).goal, /calage/);
  assert.doesNotMatch(summary(day).next, /démarrage|embrayage/);
  assert.equal(summary(day).success, "");
});

test("une réussite sans détail ne veut pas dire sans aide", () => {
  for (const text of [
    "Hier j'ai réussi",
    "Hier j'ai réussi un créneau",
    "Hier j’ai réussi une seule insertion.",
  ]) {
    const [day] = dialog(text);
    assert.equal(day.facts[0].help, "unknown");
    assert.equal(summary(day).help, "À préciser");
    const [corrected] = reconcile([day], turn("En fait, il m’a guidé."));
    assert.equal(corrected.facts.length, 1);
    assert.equal(summary(corrected).help, "Avec aide");
    assert.equal(corrected.facts[0].replaces, day.facts[0].turn);
    assert.equal(corrected.date, "2026-12-16");
    assert.doesNotMatch(JSON.stringify(corrected), /seul|sans aide/);
  }
  const [corrected] = dialog("Hier j’ai réussi seul", "Il m’a aidé");
  assert.equal(summary(corrected).help, "Avec aide");
});

test("une erreur d'attribution retire le dernier geste, pas les autres", () => {
  const first = "Aujourd'hui j'ai réussi un créneau sans aide.";
  const second = "Aujourd'hui j'ai réussi une insertion.";
  const correction = "C’était mon frère qui conduisait, pas moi.";
  assert.deepEqual(dialog(first, correction), []);
  assert.equal(summary(dialog(first, second, correction)[0]).title, "Créneaux");
});

test("comparaisons entre journées uniquement à geste et contexte comparables", () => {
  const [recent, old] = dialog(
    "Hier j'ai réussi un créneau avec aide et aujourd’hui j'ai réussi mes trois créneaux sans qu’il me guide.",
  );
  assert.equal(summary(recent).help, "Répété sans rappel");
  assert.equal(summary(recent, [recent]).change, "");
  assert.match(summary(recent, [old]).change, /aide/);
  const [other] = dialog("Hier j'ai réussi un créneau en côte avec aide.");
  assert.equal(summary(recent, [other]).change, "");
  const [bad, good] = dialog(
    "Hier j’ai réussi un créneau sans aide.",
    "Aujourd'hui j’ai raté un créneau.",
  );
  assert.equal(summary(good).help, "Réussi seul une fois");
  assert.equal(summary(bad, [good]).change, "");
});

test("hier, après minuit à Paris, changement d'heure et année bissextile", () => {
  for (const [stamp, expected] of [
    ["2026-12-16T23:05:00Z", "2026-12-16"],
    ["2026-03-29T22:05:00Z", "2026-03-29"],
    ["2026-10-25T23:05:00Z", "2026-10-25"],
    ["2024-02-29T23:05:00Z", "2024-02-29"],
    ["2026-12-31T23:05:00Z", "2026-12-31"],
  ]) {
    const [day] = reconcile([], turn("Hier j’ai fait un créneau.", stamp));
    assert.equal(day.date, expected);
  }
  const before = reconcile(
    [],
    turn("Ce soir j'ai réussi un créneau.", "2026-12-16T22:55:00Z"),
  );
  const after = reconcile(
    before,
    turn("En fait il m’a guidé.", "2026-12-16T23:05:00Z"),
  );
  assert.equal(after.length, 1);
  assert.equal(after[0].date, "2026-12-16");
  assert.equal(summary(after[0]).help, "Avec aide");
});

test("dates explicites, séances multiples, et rectification vers une journée existante", () => {
  const dates = dialog(
    "Le 14 décembre 2026 j'ai réussi un créneau. Le 15/12/2026 j'ai travaillé les insertions. Ce matin j'ai encore calé. Cet après-midi j'ai réussi un démarrage sans aide.",
  );
  assert.deepEqual(
    dates.map((d) => d.date),
    ["2026-12-17", "2026-12-15", "2026-12-14"],
  );
  assert.deepEqual(
    dates[0].facts.map((f) => f.session),
    ["morning", "afternoon"],
  );
  const merged = review(dates, "2026-12-15", "2026-12-14", null, new Date(at));
  assert.equal(merged.length, 2);
  assert.equal(merged[1].facts.length, 2);
  assert.deepEqual(merged[1].facts, [...dates[2].facts, ...dates[1].facts]);
  const edited = review(
    merged,
    "2026-12-14",
    "2026-12-14",
    "J’ai raté un créneau.",
    new Date(at),
  );
  assert.equal(edited[1].facts.length, 1);
  assert.equal(edited[1].facts[0].turn, null);
  assert.equal(summary(edited[1]).success, "");
  assert.equal(edited[0], merged[0]);
  assert.throws(() =>
    review(dates, "2026-12-15", "2026-12-18", null, new Date(at)),
  );
  const [corrected] = dialog(
    "Aujourd'hui j'ai réussi un créneau",
    "En fait c’était hier.",
  );
  assert.equal(corrected.date, "2026-12-16");
});

test("date impossible ou imprécise, question de clarification et aucune journée fictive", () => {
  for (const prefix of [
    "Le 31 février",
    "Le 18/12/2026",
    "La semaine dernière",
    "L’autre jour",
    "Le 6/06/2027",
    "",
  ]) {
    const msg = turn(prefix + " j'ai réussi un créneau.");
    assert.deepEqual(reconcile([], msg), []);
    assert.match(clarify([], msg) ?? "", /date/);
  }
});

test("schéma fermé, pas de texte généré ni de contenu masqué", () => {
  const [day] = dialog("Ce matin j’ai réussi un créneau sans rappel.");
  assert.ok(daySchema.safeParse(day).success);
  assert.ok(
    !daySchema.safeParse({ ...day, facts: [{ ...day.facts[0], score: 100 }] })
      .success,
  );
  const [protectedDay] = dialog(
    "Ce matin j'ai réussi un créneau avec Jean Dupont.",
  );
  assert.equal(protectedDay, undefined);
  assert.ok(!JSON.stringify(summary(day)).includes("Jean"));
});
test("dans une même phrase, la seconde scène ne nie pas la première", () => {
  const [day] = dialog(
    "Hier, j’ai réussi deux insertions sans rappel quand la circulation était fluide, mais quand le trafic s’est densifié, mon moniteur m’a aidé à choisir le moment.",
  );
  assert.equal(day.facts.length, 2);
  assert.deepEqual(
    day.facts.map((f) => [f.help, f.context]),
    [
      ["repeated", "fluid"],
      ["help", "dense"],
    ],
  );
  assert.match(summary(day).success, /fluide/);
  assert.match(summary(day).difficulty, /dense/);
  assert.equal(summary(day).help, "Avec aide");
  const [moved] = reconcile(
    [day],
    turn("En fait c’était le 15 décembre, pas hier."),
  );
  assert.equal(moved.date, "2026-12-15");
  assert.equal(moved.facts.length, 2);
});

test("précision du geste et de l’aide en deux tours", () => {
  const [day] = dialog(
    "Hier j’ai réussi seul.",
    "C’était un créneau.",
    "En fait il m’a guidé.",
  );
  assert.equal(day.facts.length, 1);
  assert.equal(summary(day).title, "Créneaux");
  assert.equal(summary(day).help, "Avec aide");
  const [negative] = dialog("Hier, je n’ai pas réussi mon créneau sans aide.");
  assert.equal(negative.facts[0].result, "difficulty");
  assert.equal(negative.facts[0].help, "unknown");
  assert.doesNotMatch(summary(negative).difficulty, /sans rappel/);
});

test("répondre uniquement par une date relie deux tours autorisés, même après minuit", () => {
  const previous = turn(
    "J’ai réussi une insertion sans aide.",
    "2026-12-16T22:58:00Z",
  );
  const reply = { ...turn("Hier.", "2026-12-16T23:05:00Z"), previous };
  assert.match(clarify([], previous) ?? "", /date/);
  const [day] = reconcile([], reply);
  const fact = day.facts[0];
  assert.equal(day.date, "2026-12-16");
  assert.equal(fact.turn, reply.id);
  assert.equal(fact.replaces, previous.id);
  assert.equal(fact.excerpt, reply.text);
  assert.equal(fact.practiceExcerpt, previous.text);
  assert.equal(fact.help, "alone");
  assert.deepEqual(reconcile([day], reply), [day]);
  const [changed] = reconcile(
    [day],
    turn("En fait, il m'a aidé.", "2026-12-16T23:06:00Z"),
  );
  assert.equal(changed.facts[0].practiceExcerpt, undefined);
  assert.equal(changed.facts[0].help, "help");
  // A deleted day cannot be reconstructed by answering an old question.
  assert.deepEqual(reconcile([], { ...reply, previous: undefined }), []);
  assert.deepEqual(reconcile([], { ...reply, revision: 9 }), []);
  assert.deepEqual(
    reconcile([], { ...reply, created_at: "2026-12-17T01:02:00Z" }),
    [],
  );
  assert.deepEqual(
    reconcile([], {
      ...reply,
      previous: { ...previous, text: "Hier j'ai réussi un créneau." },
    }),
    [],
  );
  assert.deepEqual(
    reconcile([], {
      ...reply,
      previous: { ...previous, text: "Comment faire un créneau ?" },
    }),
    [],
  );
  assert.deepEqual(
    reconcile([], {
      ...reply,
      previous: { ...previous, text: "J'ai réussi un quiz sur les créneaux." },
    }),
    [],
  );
});
test("édition partielle, la ligne conservée garde ses deux sources vérifiées", () => {
  const previous = turn(
    "J’ai réussi une insertion sans aide.",
    "2026-12-17T16:55:00Z",
  );
  const [day] = reconcile([], { ...turn("Aujourd’hui."), previous });
  const text =
    previous.text + " (Aujourd’hui.)\nJ’ai travaillé les giratoires.";
  const [changed] = review([day], day.date, day.date, text, new Date(at));
  assert.deepEqual(changed.facts[0], day.facts[0]);
  assert.equal(changed.facts[1].turn, null);
  assert.equal(changed.facts[1].objectiveId, "C2.6");
});

test("le découragement est accueilli avant de clarifier la date", () => {
  const msg = turn("J’ai encore calé, je suis nul.");
  assert.match(clarify([], msg) ?? "", /décourageant.*date/i);
  assert.equal(reconcile([], msg).length, 0);
});

test("une correction datée tardive cible le bon geste et une séance ambiguë reste intacte", () => {
  const prior = dialog(
    "Ce matin j’ai réussi un créneau sans aide.",
    "Ce soir j’ai réussi une insertion.",
  );
  const msg = turn(
    "En fait, hier, il m’a guidé au créneau.",
    "2026-12-18T12:00:00Z",
  );
  const [day] = reconcile(prior, msg);
  assert.equal(day.date, "2026-12-17");
  assert.equal(day.facts.length, 2);
  assert.equal(day.facts[0].gesture, "insertion");
  assert.equal(day.facts[1].help, "help");
  assert.equal(day.facts[1].replaces, prior[0].facts[0].turn);
  const vague = { ...msg, text: "En fait, hier, il m’a guidé." };
  assert.deepEqual(reconcile(prior, vague), prior);
  assert.match(clarify(prior, vague) ?? "", /préciser/);
});

test("une correction réduite à un ressenti n’attribue ni geste ni objectif", () => {
  const [initial] = dialog("Aujourd’hui j’ai réussi un créneau.");
  const [edited] = review(
    [initial],
    initial.date,
    initial.date,
    "J’ai peur de l’autoroute.",
    new Date(at),
  );
  assert.equal(summary(edited).goal, "");
  assert.equal(summary(edited).skill, "");
  assert.equal(summary(edited).success, "");
});
