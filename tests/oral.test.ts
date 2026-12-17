import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { oral, oralComplet } from "../lib/v2/catalogue";
import {
  oralCommand,
  steps,
  type Move,
  type OralState,
} from "../lib/v2/oral-contract";
import { rubric, validateGrade, type ModelGrade } from "../lib/v2/oral-grade";
import {
  checkMove,
  material,
  moveOral,
  needsReview,
  oralNumber,
  oralOptions,
  outcome,
  restoreOral,
  startOral,
  viewOral,
} from "../lib/v2/oral";
import { stopNotice } from "../lib/ai/stop";

const bank = oral(new Date("2026-12-16T23:59:59Z"));
const id = randomUUID();
const start = { action: "start", mode: "revision", id } as const;
const series = (numero: string, mode: "exam" | "revision" = "revision") =>
  startOral({ ...start, mode, selection: "series", numero }, bank);
const view = (s: OralState) => viewOral(id, 1, s, bank);
const step = (s: OralState) => ({
  id,
  revision: 1,
  step: s.entries[s.index].step,
});
const answer = (s: OralState, kind: "mental" | "unknown" = "mental") =>
  moveOral(s, { ...step(s), action: "answer", kind }).state;
const next = (s: OralState) =>
  moveOral(s, { ...step(s), action: "next" }).state;
const rate = (
  s: OralState,
  rating: Extract<Move, { action: "rate" }>["rating"],
) => moveOral(s, { ...step(s), action: "rate", rating }).state;
const snapshot = (s: OralState) =>
  restoreOral(JSON.parse(JSON.stringify(s)), bank);
const reference = (id: string) =>
  [...bank.vehicule, ...bank.secours].find((item) => item.id === id)!;
function grade(
  id: string,
  text: string,
  matched: number[] = [1],
  verdict: ModelGrade["verdict"] = "correct",
) {
  const rule = rubric(id, reference(id).attendus);
  const recognized = matched.map((i) => ({
    id: rule.criteria[i - 1].id,
    quote: text,
  }));
  return validateGrade(id, text, rule, {
    verdict,
    recognized,
    missing: rule.criteria
      .filter((_, index) => !matched.includes(index + 1))
      .map((c) => c.id),
  });
}

test("Oral · sélection 00 et renvois résolus indépendamment sur chaque partie", () => {
  for (const [input, n] of [
    ["0", "00"],
    ["00", "00"],
    ["1", "01"],
    [" 9 ", "09"],
  ])
    assert.equal(oralNumber(input), n);
  for (const bad of ["", "-1", "1.5", "3x", "100", "000"])
    assert.throws(() => oralNumber(bad));
  for (const [n, v, s] of [
    ["00", "ve-66", "ps-44"],
    ["01", "vi-01", "ps-01"],
    ["09", "vi-09", "ps-09"],
    ["11", "vi-09", "ps-11"],
    ["18", "ve-18", "ps-18"],
    ["41", "vi-41", "ps-41"],
    ["59", "vi-59", "ps-36"],
    ["76", "ve-18", "ps-17"],
    ["97", "vi-59", "ps-22"],
  ]) {
    const session = series(n);
    assert.deepEqual(
      session.entries.map((e) => e.itemId),
      ["geste-" + v, v, s],
    );
    const vehicle = oralComplet.vehicule.find((item) => item.id === v)!;
    const rescue = oralComplet.secours.find((item) => item.id === s)!;
    assert.equal(view(session).question, vehicle.verification);
    assert.equal(
      material(bank, session, "securite").question,
      vehicle.question,
    );
    assert.equal(material(bank, session, "secours").question, rescue.question);
  }
  assert.equal(oralOptions(bank).numbers.length, 100);
  for (const row of bank.series)
    for (const step of steps) {
      const card = material(bank, series(row.numero), step);
      assert.ok(card.source.length);
      if (step !== "verification") {
        assert.ok(card.hint && card.rephrase, row.numero);
        assert.ok(card.rule.minimum <= card.rule.criteria.length);
      }
    }
  assert.doesNotMatch(
    JSON.stringify(material(bank, series("33"), "securite")),
    /embray|débray/i,
  );
  assert.match(
    material(bank, series("17"), "verification").detail!,
    /facultatif/,
  );
});

test("Oral · tirage stable, thèmes, erreurs et retrait à l’expiration", () => {
  const random = startOral({ ...start, selection: "random" }, bank);
  assert.equal(view(snapshot(random)).numero, random.numero);
  for (const theme of oralOptions(bank).themes) {
    const free = startOral({ ...start, selection: "topic", theme }, bank);
    assert.equal(free.entries.length, 1);
    assert.equal(view(free).numero, undefined);
  }
  const choice = { ...start, selection: "mistakes", notion: "ps-17" } as const;
  assert.throws(() => startOral(choice, bank));
  const reviews = needsReview(
    {
      sessions: [],
      attempts: [],
      reminders: [
        {
          itemId: "ps-17",
          kind: "oral",
          objectiveId: null,
          due: "2026-12-16",
          level: 1,
        },
      ],
    },
    bank,
  );
  const review = startOral(choice, bank, reviews);
  assert.equal(view(review).question, reference("ps-17").question);
  assert.equal(view(review).numero, undefined);
  assert.throws(() => startOral({ ...choice, mode: "exam" }, bank, reviews));
  assert.throws(() => restoreOral(random, oral(new Date("2031-02-01"))));
  assert.throws(() => restoreOral({ ...random, version: "future" }, bank));
});

test("Oral · geste autoévalué, comparaison guidée, aide et première tentative immuable", () => {
  const initial = series("1");
  const fake = {
    ...step(initial),
    action: "answer",
    kind: "ai",
    answer: "Je sais le montrer.",
  } as const;
  assert.throws(() => checkMove(initial, fake));
  assert.equal(
    oralCommand.safeParse({ ...fake, verdict: "correct" }).success,
    false,
  );
  assert.equal(
    oralCommand.safeParse({ ...fake, answer: "z".repeat(1201) }).success,
    false,
  );
  const gesture = answer(initial);
  assert.equal(outcome(gesture.entries[0]), null);
  assert.equal(view(gesture).correction?.needsRating, true);
  assert.throws(() => next(gesture));
  const rated = rate(gesture, "different");
  assert.equal(outcome(rated.entries[0]), null);
  assert.throws(() => rate(rated, "known"));
  const safety = next(rated);
  assert.equal(view(safety).hint, undefined);
  const modified = moveOral(safety, { ...step(safety), action: "hint" }).state;
  assert.ok(view(snapshot(modified)).hint);
  assert.equal(view(modified).correction, undefined);
  const answerText = "Le faisceau n’éblouit pas les conducteurs.";
  const reply = moveOral(
    modified,
    { ...step(modified), action: "answer", kind: "ai", answer: answerText },
    grade("vi-01", answerText),
  );
  assert.equal(reply.recorded, undefined);
  assert.ok(!JSON.stringify(reply.state).includes(answerText));
  const feedback = view(reply.state).correction!;
  assert.ok(feedback.assisted && feedback.needsRating);
  assert.equal(feedback.verdict, "incertain");
  assert.throws(() => answer(reply.state));
  const result = next(answer(next(rate(reply.state, "uncertain")), "unknown"));
  const score = view(result).score!;
  assert.equal(score.open, 1);
  assert.equal(score.estimate, null);
  assert.throws(() => next(result));
});

test("Oral · aucune fuite pendant un examen blanc, reprise après une correction IA et bilan séparé", () => {
  const initial = series("01", "exam");
  const security = answer(initial);
  const text =
    "Le coffre chargé relève les phares et risque d’éblouir les autres conducteurs.";
  const result = moveOral(
    security,
    { ...step(security), action: "answer", kind: "ai", answer: text },
    grade("vi-01", text),
  );
  assert.equal(outcome(result.recorded!), true);
  const rescue = snapshot(result.state);
  for (const s of [initial, security, rescue]) {
    assert.equal(view(s).numero, "01");
    assert.equal(view(s).canHelp, false);
    assert.doesNotMatch(
      JSON.stringify(view(s)),
      /expected|verdict|recognized|ranges|missing|score|source|correction|criteria|itemId|paco-app-/,
    );
    for (const action of ["hint", "rephrase", "next"] as const)
      assert.throws(() => checkMove(s, { ...step(s), action }));
  }
  assert.doesNotMatch(JSON.stringify(rescue), /coffre chargé/);
  const gesture = answer(rescue, "unknown");
  assert.equal(view(gesture).correction?.step, "verification");
  const oralFeedback = next(rate(gesture, "known"));
  const card = view(snapshot(oralFeedback)).correction!;
  assert.equal(card.verdict, "correct");
  assert.ok(!("itemId" in card));
  assert.deepEqual(card.recognized, ["vi-01.1"]);
  assert.equal(text.slice(card.ranges[0].start, card.ranges[0].end), text);
  assert.throws(() => rate(oralFeedback, "review"));
  const summary = view(next(next(oralFeedback)));
  assert.deepEqual(summary.score, {
    correct: 1,
    open: 0,
    total: 2,
    estimate: 2,
    gesture: "known",
  });
  assert.equal(summary.review?.length, 3);
  assert.deepEqual(
    summary.review?.map((row) => row.itemId),
    ["geste-vi-01", "vi-01", "ps-01"],
  );
});

test("Oral · synonymes, accents, homonymes et négations contraires au verdict du modèle", () => {
  for (const valid of [
    "Éviter d’éblouir les autres.",
    "Pour ne pas aveugler ceux qui arrivent en face.",
    "Ca risque de gener la vue des conducteurs.",
    "Les phares arrivent en plein dans les yeux, ça aveugle.",
  ])
    assert.equal(grade("vi-01", valid).verdict, "correct", valid);
  for (const conflict of [
    "Cela n’évite pas de les éblouir.",
    "Ce n’est jamais éblouissant.",
    "Il faut les aveugler.",
    "Le phare du port guide les bateaux.",
    "Je crois que le phare éblouit ?",
    "Aucune gêne pour la vue des conducteurs.",
  ])
    assert.equal(grade("vi-01", conflict).verdict, "incertain", conflict);
  assert.equal(
    grade("vi-41", "Oui, les antibrouillards sont permis avec la pluie.")
      .verdict,
    "incertain",
  );
  assert.equal(
    grade("vi-41", "Non, uniquement en cas de brouillard ou de neige.").verdict,
    "correct",
  );
  assert.equal(
    grade(
      "ps-22",
      "Les sirènes et l’application SAIP à installer pour FR-Alert.",
      [1, 2],
    ).verdict,
    "incertain",
  );
  const rule = rubric("vi-01", reference("vi-01").attendus);
  for (const recognized of [
    [{ id: "vi-01.1", quote: "aveugle" }],
    [{ id: "vi-03.1", quote: "éblouit" }],
  ])
    assert.equal(
      validateGrade("vi-01", "La lumière éblouit.", rule, {
        verdict: "correct",
        recognized,
        missing: [],
      }).verdict,
      "incertain",
    );
});

test("Oral · chiffres, unités et correspondance entre services et numéros", () => {
  for (const [key, accepted, invalid] of [
    [
      "vi-17",
      "Dès 0,2 g d’alcool par litre de sang",
      "0,2 mg par litre de sang",
    ],
    ["vi-17", "0.2 g/L", "0,5 g/L"],
    ["vi-53", "Cinq jours ouvrés", "5 jours ouvrables"],
    ["ve-30", "Au moins 150 mètres", "150 kilomètres"],
    ["ps-23", "Dès dix ans", "10 mois"],
    ["vi-63", "Une fois par mois", "Une fois par semaine"],
  ]) {
    assert.equal(grade(key, accepted).verdict, "correct", accepted);
    assert.equal(grade(key, invalid).verdict, "incertain", invalid);
  }
  assert.equal(
    grade(
      "ps-10",
      "Le 18 pour le SAMU, le 112 pour les pompiers et le 15 en Europe",
      [1, 2, 3],
    ).verdict,
    "incertain",
  );
});

test("Oral · exemples alternatifs, réponse partielle et contradiction", () => {
  assert.equal(
    grade("ve-04", "Sur le montant de la porte.", [2]).verdict,
    "correct",
  );
  assert.deepEqual(grade("ve-04", "Dans la notice.", [1]).missing, []);
  assert.equal(
    grade("vi-19", "Le confort et l’accès aux commandes.", [1, 2]).verdict,
    "correct",
  );
  assert.equal(grade("vi-19", "Le confort.", [1]).verdict, "incertain");
  const half = grade("ve-16", "Le brouillard.", [1], "incomplet");
  assert.equal(half.verdict, "incomplet");
  assert.deepEqual(half.missing, ["ve-16.2"]);
  assert.equal(
    grade("ve-16", "Le brouillard, la neige et la pluie.", [1, 2]).verdict,
    "incertain",
  );
  assert.equal(
    grade("ps-16", "Utiliser le téléphone fixe.", [1]).verdict,
    "correct",
  );
  assert.equal(grade("ps-16", "Une borne.", [2]).verdict, "correct");
});

test("Oral · interruption locale immédiate hors réseau si conduite ou urgence", () => {
  assert.equal(stopNotice("Je conduis en ce moment")?.stop, true);
  const warning = stopNotice("Je viens d’avoir un accident");
  assert.equal(warning?.emergency, true);
  assert.match(warning!.text, /112/);
  assert.match(warning!.source!.url, /service-public/);
  assert.equal(
    stopNotice("La protection des lieux évite un suraccident."),
    null,
  );
});
