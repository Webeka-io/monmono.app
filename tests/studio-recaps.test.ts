import { test } from "node:test";
import assert from "node:assert/strict";
import { plans } from "../worker/recaps";
import { audit, oral, programme } from "@/lib/v2/catalogue";
import { exercises } from "@/lib/catalog";

const date = new Date("2026-12-17T00:00:00Z");
const items = plans(date);
const byName = new Map(items.map((item) => [item.file, item]));
test("Mémos privés · 287 noms uniques, dates de relecture et minutage adaptés au texte", () => {
  assert.equal(items.length, 287);
  assert.equal(byName.size, items.length);
  assert.equal(new Set(items.map((x) => x.renderDigest)).size, items.length);
  const published = audit(date).filter((r) => r.status === "published");
  assert.equal(published.length, 275);
  for (const row of published) {
    const memo = byName.get(row.kind + "--" + row.id + ".mp4");
    assert.equal(memo?.digest, row.digest);
    assert.equal(memo?.title, row.title);
    for (const source of row.sources) assert.ok(memo?.sources.includes(source));
  }
  for (const m of items) {
    let elapsed = 0;
    for (const c of m.captions) {
      assert.equal(c.fromMs, elapsed);
      assert.ok(c.toMs - c.fromMs >= 4000);
      assert.ok(c.toMs - c.fromMs >= (c.text.length * 1000) / 15);
      assert.ok(c.text.trim().length);
      elapsed = c.toMs;
    }
    assert.equal(elapsed, m.durationMs);
    assert.ok(m.durationMs <= 90000);
    for (const related of m.links)
      assert.ok(byName.get(related)?.links.includes(m.file));
  }
  const stale = plans(new Date("2040-01-01T00:00:00Z"));
  assert.ok(stale.every((r) => r.kind === "exercise"));
});
test("Mémos privés · chaque correction et conseil provient de la fiche correspondante", () => {
  for (const c of exercises.filter((x) => x.status === "published")) {
    const texts = byName
      .get("exercise--" + c.id + ".mp4")!
      .captions.map((x) => x.text);
    assert.ok(texts.includes(c.question));
    assert.deepEqual(texts.slice(-2), [c.correction, c.explanation]);
    if (c.choices.length) assert.equal(texts[1], c.choices[c.answer]);
  }
  for (const group of programme(date))
    for (const entry of group.objectifs)
      for (const s of [entry, entry.variante]) {
        const video = byName.get("situation--" + s.exerciceId + ".mp4")!;
        assert.deepEqual(
          video.captions.map((c) => c.text),
          [
            s.situation,
            s.question,
            s.choix[s.reponse],
            s.explication,
            s.avecMonMoniteur,
          ],
        );
      }
});
test("Mémos privés · les séries intègrent les bons renvois, gestes et mises en garde", () => {
  const bank = oral(date);
  for (const series of bank.series) {
    const video = byName.get("serie--" + series.numero + ".mp4")!;
    const vehicle = bank.vehicule.find((x) => x.id === series.vehiculeId)!;
    const rescue = bank.secours.find((x) => x.id === series.secoursId)!;
    assert.deepEqual(video.links, [
      "vehicule--" + vehicle.id + ".mp4",
      "secours--" + rescue.id + ".mp4",
    ]);
    const replies = video.captions.map((x) => x.text);
    assert.deepEqual(
      replies,
      video.links.flatMap((f) => byName.get(f)!.captions.map((x) => x.text)),
    );
    assert.deepEqual(replies.slice(0, 2), [
      vehicle.verification,
      vehicle.repere,
    ]);
    for (const linked of [vehicle, rescue]) {
      assert.ok(replies.includes(linked.question));
      assert.ok(replies.includes(linked.attendus.join(" ")));
      if (linked.vigilance) assert.ok(replies.includes(linked.vigilance));
    }
  }
});
