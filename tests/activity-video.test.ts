import { test } from "node:test";
import assert from "node:assert/strict";
import { accessSync } from "node:fs";
import { activitySuggestion } from "@/app/app/videos/activity";
import { coverageExercise } from "@/lib/library/coverage";
import type { VideoCard } from "@/lib/videos";

const fixture: VideoCard = {
  id: "paco-app-14",
  skill: "giratoires",
  format: "defi",
  group: "C2",
  title: "Test",
  gearbox: "all",
  duration: 76500,
  position: 0,
  version: "private-version",
  answered: false,
  seen: false,
  saved: false,
  feeling: null,
  updatedAt: null,
  goal: "private-goal",
};
test("Vidéo associée · catalogue restreint, identifiant exact et absence de correspondance", () => {
  for (const available of [[], [{ ...fixture, id: "paco-app-11" }]]) {
    assert.equal(
      activitySuggestion("exercise", "giratoire-decision", available),
      null,
    );
  }
  assert.equal(
    activitySuggestion("situation", "mm-c2-6-s1", [fixture])?.href,
    "/app/videos?id=paco-app-14&theme=giratoires",
  );
  assert.equal(activitySuggestion("secours", "ps-01", [fixture]), null);
  assert.equal(coverageExercise("exercise", "cycliste"), "cycliste");
  for (const asset of ["poster.jpg", "reel.mp4", "reel.vtt"])
    accessSync("public/monmono/" + asset);
});

test("Vidéo associée · le lien ne modifie aucun suivi, le statut respecte le premier essai", () => {
  const row = { ...fixture, position: 17000 };
  const display = (data: VideoCard) =>
    activitySuggestion("exercise", "giratoire-decision", [data])!;
  assert.equal(display(fixture).label, "Regarder");
  assert.equal(display(row).label, "Reprendre");
  assert.deepEqual(display(row).progress, { value: 17000, max: 76500 });
  assert.equal(display({ ...row, answered: true }).label, "Voir la correction");
  const done = display({ ...row, answered: true, seen: true });
  assert.equal(done.label, "Revoir");
  assert.equal(done.progress, null);
  assert.doesNotMatch(JSON.stringify(done), /private-|api\/videos/);
  assert.equal(row.position, 17000);
});
