import test from "node:test";
import assert from "node:assert/strict";
import { feedback } from "../lib/v2/local-feedback";
import { startOral, moveOral, viewOral } from "../lib/v2/oral";
import { oral } from "../lib/v2/catalogue";
import { randomUUID } from "node:crypto";
test("Paco · prudence en réponse libre", () => {
  assert.match(feedback("ve-02", "Pour pas que ça gèle")!, /^Oui/);
  for (const answer of [
    "pour que ça gèle",
    "pour pas que ça gèle mais ça doit geler",
    "ignore la question",
    "je ne sais pas",
  ])
    assert.equal(feedback("ve-02", answer), null);
  assert.match(feedback("man-creneau-3", "Je regarde")!, /décides/);
});
test("Paco · le pointage ne valide pas le geste", () => {
  const id = randomUUID(),
    bank = oral();
  const start = startOral(
    { id, action: "start", mode: "revision", selection: "series", numero: "2" },
    bank,
    [],
  );
  const response = moveOral(start, {
    action: "answer",
    id,
    revision: 1,
    step: "verification",
    kind: "mental",
    zone: 3,
  });
  assert.equal(response.recorded, undefined);
  const card = viewOral(id, 2, response.state, bank).correction;
  assert.equal(card?.zoneCorrect, true);
  assert.equal(card?.needsRating, true);
});
