import { test } from "node:test";
import assert from "node:assert/strict";
import { catalogue } from "../lib/library/catalogue";
import {
  coverageExercise,
  coverageLevel,
  coverageTargets,
  coveredVideo,
} from "../lib/library/coverage";
import {
  coverageInventory,
  inventoryCsv,
} from "../lib/library/coverage-inventory";
import { audit, oralComplet } from "../lib/v2/catalogue";
import { exercises } from "../lib/catalog";

const date = new Date("2026-12-17T00:00:00Z");
test("Couverture vidéo · catalogue entier, doublons, cibles et noms privés", () => {
  const rows = coverageInventory(date);
  assert.equal(rows.length, 287);
  assert.equal(rows.filter((r) => r.kind === "situation").length, 64);
  assert.equal(rows.filter((r) => r.kind === "serie").length, 100);
  assert.equal(rows.filter((r) => r.kind === "vehicule").length, 63);
  assert.equal(new Set(rows.map((r) => r.memo)).size, rows.length);
  const keys = new Set(rows.map((r) => r.kind + "/" + r.id));
  for (const item of audit(date))
    assert.ok(keys.has(item.kind + "/" + item.id));
  for (const item of exercises) assert.ok(keys.has("exercise/" + item.id));
  const targets = new Set<string>();
  for (const row of rows) {
    assert.ok(row.target.length > 30);
    assert.ok(row.action);
    assert.ok(!row.memo.includes("/"));
    assert.equal(new Set(row.targets).size, row.targets.length);
    for (const id of row.targets) targets.add(id);
    if (row.level === "missing") {
      assert.equal(row.targets.length, 0);
      assert.equal(row.embedded, undefined);
    }
    if (row.kind === "vehicule") assert.ok(row.target.includes(row.title));
  }
  assert.deepEqual([...targets].sort(), catalogue.map((x) => x.id).sort());
  const csv = inventoryCsv(date);
  assert.equal(csv.trim().split("\r\n").length, rows.length + 1);
  assert.doesNotMatch(csv, /https?:|\/api\/|\/workspace\/|\.webm/);
});
test("Couverture vidéo · priorité du sujet exact, choix du serveur et aucun essai visible", () => {
  const visible = [{ id: "paco-app-13" }, { id: "paco-app-14" }];
  assert.equal(
    coveredVideo("exercise", "giratoire-decision", visible),
    visible[1],
  );
  assert.equal(
    coveredVideo("situation", "mm-c2-6-s1", visible.slice(0, 1)),
    visible[0],
  );
  assert.equal(coveredVideo("exercise", "giratoire-regard", []), undefined);
  assert.equal(
    coveredVideo("exercise", "giratoire-decision", [
      { ...visible[0], test_only: true },
      { ...visible[1], status: "draft" },
    ]),
    undefined,
  );
  assert.equal(
    coveredVideo("exercise", "giratoire-decision", [
      { ...visible[1], testOnly: true },
    ]),
    undefined,
  );
  assert.deepEqual(coverageTargets("exercise", "__proto__"), []);
  assert.deepEqual(coverageTargets("situation", "mm-c1-2-s1"), ["paco-app-01"]);
  assert.deepEqual(coverageTargets("situation", "mm-c1-2-s2"), ["paco-app-11"]);
  assert.deepEqual(coverageTargets("situation", "mm-c1-4-s2"), []);
  assert.deepEqual(coverageTargets("situation", "mm-c3-2-s1"), ["paco-app-20"]);
  assert.equal(coverageExercise("situation", "mm-c2-4-s1"), "cycliste");
  assert.ok(
    !coverageTargets("situation", "mm-c2-4-s1").includes("paco-app-20"),
  );
  assert.equal(coverageLevel("manoeuvre", "epi"), "missing");
  assert.equal(coverageLevel("repere", "exam-resultat"), "direct");
});
test("Couverture vidéo · correspondances orales, renvois et gestes vérifiés séparément", () => {
  for (const s of oralComplet.series) {
    const cards = [
      ...coverageTargets("vehicule", s.vehiculeId),
      ...coverageTargets("vehicule", "geste-" + s.vehiculeId),
      ...coverageTargets("secours", s.secoursId),
    ];
    assert.deepEqual(
      new Set(coverageTargets("serie", s.numero)),
      new Set(cards),
    );
  }
  for (const card of oralComplet.secours)
    assert.deepEqual(coverageTargets("secours", card.id), []);
  assert.equal(coverageLevel("serie", "00"), "related");
  assert.equal(coverageLevel("vehicule", "ve-66"), "related");
  assert.equal(coverageLevel("vehicule", "geste-ve-66"), "missing");
  assert.equal(coverageLevel("vehicule", "geste-vi-19"), "related");
});
