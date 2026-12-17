import test from "node:test";
import assert from "node:assert/strict";
import catalogue from "../lib/library/published.json";

test("Paco · chaque série publique propose une vérification, une question de sécurité et les secours", () => {
  const byId = new Map(catalogue.episodes.map((e) => [e.id, e]));
  assert.equal(byId.size, 189);
  assert.equal(new Set(catalogue.series.map((s) => s.numero)).size, 100);
  for (const s of catalogue.series) {
    assert.match(s.numero, /^\d{2}$/);
    assert.equal(byId.get(s.vehiculeId)?.steps.length, 2);
    assert.equal(byId.get(s.secoursId)?.steps.length, 1);
  }
});
test("Paco · questions et corrections ont chacune un film et des sous-titres", () => {
  const steps = catalogue.episodes.flatMap((e) => e.steps);
  assert.equal(new Set(steps.map((s) => s.id)).size, 252);
  const hashes = new Set<string>();
  for (const step of steps) {
    assert.match(step.id, /^[a-z0-9-]+$/);
    for (const clip of [step.question, step.correction]) {
      assert.match(clip.hash, /^[a-f0-9]{64}$/);
      assert.match(clip.vtt, /^WEBVTT[\s\S]*-->/);
      assert.ok(clip.text.trim());
      hashes.add(clip.hash);
    }
  }
  assert.equal(hashes.size, 504);
});
