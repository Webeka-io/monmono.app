import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { catalogue } from "../lib/library/catalogue";
import { planEnrichment, socialDraft } from "../lib/library/enrichment";
import { demoDossier } from "../worker/library-demo";
import { validateContent } from "../lib/studio/content";

test("Enrichissement facultatif et plafonné, 75 cibles distinctes sur cinq mois", () => {
  assert.deepEqual(planEnrichment(catalogue), []);
  const history: { topic: string }[] = [];
  for (let i = 0; i < 5; i++) {
    const result = planEnrichment(catalogue, 15, [], history);
    assert.equal(result.length, 15);
    history.push(...result);
  }
  assert.equal(new Set(history.map((h) => h.topic)).size, 75);
  assert.deepEqual(planEnrichment(catalogue, 15, [], history), []);
  assert.throws(() => planEnrichment(catalogue, 16));
  const stats = [{ skill: "giratoires" as const, difficulties: 45 }];
  const [first] = planEnrichment(catalogue, 1, stats);
  assert.equal(first.skill, "giratoires");
  const [second] = planEnrichment(catalogue, 1, stats, [first]);
  assert.equal(second.skill, "giratoires");
  assert.notEqual(first.topic, second.topic);
  assert.throws(() =>
    planEnrichment(catalogue, 1, [
      Object.assign(stats[0], { text: "interdit" }),
    ]),
  );
});

test("Le brouillon social ne récupère ni visa, ni fichier, ni fin pédagogique", () => {
  const d = demoDossier(catalogue[9]);
  const id = randomUUID();
  assert.throws(() => socialDraft(d, "defi", id));
  d.sources[0].context = "Piéton en approche";
  d.sources[0].status = "verified";
  d.sources[0].reviewer = "Relecteur de test";
  const fork = socialDraft(d, "defi", id);
  assert.equal(fork.sourceVersionId, id);
  assert.equal(fork.content.sources[0].status, "pending");
  assert.equal(fork.content.sources[0].reviewer, "");
  assert.equal(d.sources[0].status, "verified");
  assert.equal(fork.content.rights, "pending");
  assert.equal(fork.content.youtube.contains_synthetic_media, null);
  assert.ok(!fork.content.transcript.includes(d.closing));
  assert.ok(validateContent(fork.content, "2026-12-21", "defi").length);
  assert.ok(!("slot" in fork || "media" in fork || "approval" in fork));
  assert.throws(() => socialDraft(d, "examen", id));
});
