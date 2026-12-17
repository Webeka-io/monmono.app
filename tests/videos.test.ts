import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { catalogue } from "@/lib/library/catalogue";
import { authentic, libraryFingerprint } from "@/lib/library/release";
import type { LibraryVersion } from "@/lib/library/types";
import { emptyData } from "@/lib/model";
import { emptyLesson } from "@/lib/coach";
import { exercises } from "@/lib/catalog";
import { player, permitted, videoCatalogue } from "@/lib/video-access";
import {
  nextVideo,
  relatedActivity,
  type VideoCard,
  videoCommand,
} from "@/lib/videos";
import { daily } from "@/lib/practice";
import { testDossier, testMedia } from "./video-fixture";
import { byTheme, selection, catalogueUrl } from "@/app/app/videos/selection";

const date = "2032-04-04";
const profile = { ...emptyData().profile, ready: true };
function fixture(index: number): LibraryVersion {
  const id = randomUUID();
  const dossier = testDossier(catalogue[index]);
  const media = testMedia(dossier, id);
  const model = "gpt-6.3-astra";
  return {
    dossier,
    id,
    episode_id: dossier.id,
    media,
    model,
    revision: 1,
    created_at: date,
    test_only: false,
    fingerprint: libraryFingerprint(dossier, media, model),
  };
}

test("Vidéothèque · 12 défis, attente sans réponse, choix et retours individuels", (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse(date) });
  let challenges = 0;
  for (let i = 0; i < catalogue.length; i++) {
    const v = fixture(i),
      d = v.dossier;
    assert.ok(authentic(v, date), v.episode_id);
    const locked = player(v);
    if (d.format !== "defi") {
      assert.equal(locked.part, "master");
      assert.ok(!locked.challenge && !locked.result);
      continue;
    }
    challenges++;
    assert.equal(locked.part, "question");
    assert.equal(locked.transcript, d.question);
    assert.deepEqual(locked.chapters, []);
    const serialized = JSON.stringify(locked);
    for (const secret of [
      ...d.feedback,
      "Minute, je balise !",
      d.lessonGoal,
      v.media.master.path,
      v.media.correction!.path,
    ]) {
      assert.ok(!serialized.includes(secret));
    }
    t.mock.timers.tick(30000);
    assert.deepEqual(player(v), locked);
    for (const [choice, label] of d.choices.entries()) {
      const correction = player(v, {
        choice,
        position_ms: 0,
        watched_at: null,
      });
      assert.equal(correction.part, "correction");
      assert.deepEqual(correction.result, {
        choice: label,
        correct: choice === d.answer,
        answer: d.choices[d.answer],
        feedback: d.feedback[choice],
      });
    }
    assert.throws(() =>
      player(v, { choice: 3, position_ms: 0, watched_at: null }),
    );
    const leaked = structuredClone(v);
    leaked.media.question!.vtt = leaked.media.master.vtt;
    leaked.fingerprint = libraryFingerprint(
      leaked.dossier,
      leaked.media,
      leaked.model,
    );
    assert.ok(!authentic(leaked, date));
  }
  assert.equal(challenges, 12);
});

test("Vidéothèque · rotation gratuite inchangée, profil, boîte et déclarations de production", async () => {
  const all = catalogue.map((_, i) => fixture(i));
  for (const gearbox of ["", "auto", "manual"] as const) {
    const who = { ...profile, gearbox };
    const expected = catalogue.filter(
      (v) => v.gearbox === "all" || v.gearbox === gearbox,
    );
    for (const plan of ["premium", "pilot"] as const)
      assert.deepEqual(
        all
          .filter((v) => permitted(v, plan, who, date))
          .map((v) => v.episode_id),
        expected.map((b) => b.id),
      );
    assert.ok(
      all.every(
        (v) =>
          !permitted(v, "free", who, date) &&
          !permitted(v, "pilot", { ...who, ready: false }, date),
      ),
    );
    const free = await videoCatalogue({
      userId: randomUUID(),
      plan: "free",
      profile: who,
    });
    assert.deepEqual(free.videos, []);
    assert.deepEqual(
      free.activities.map((x) => x.id).sort(),
      [daily().id, "cycliste", "examen", "chiffre"].sort(),
    );
  }
  const v = all[9];
  assert.ok(!authentic({ ...v, test_only: true }, date));
  for (const tampering of [
    { ok: false },
    { scene: "paco-app-11" },
    { countdownFrames: 119 },
    { appRig: null },
    { voiceId: "other" },
    { sha256: "x" },
    { outroFrames: 140 },
    { testOnly: true },
    { marked: true },
  ]) {
    const media = {
      ...v.media,
      technical: { ...v.media.technical, ...tampering },
    };
    assert.ok(
      !authentic(
        {
          ...v,
          media,
          fingerprint: libraryFingerprint(v.dossier, media, v.model),
        },
        date,
      ),
    );
  }
  assert.ok(
    !videoCommand.safeParse({
      action: "answer",
      id: v.episode_id,
      version: v.id,
      choice: 0,
      correct: true,
    }).success,
  );
});

function cards(): VideoCard[] {
  return catalogue.map((b) => ({
    ...b,
    version: randomUUID(),
    duration: b.seconds * 1000,
    position: 0,
    seen: false,
    answered: false,
    saved: false,
    feeling: null,
    updatedAt: null,
  }));
}
test("Vidéothèque · les thèmes reflètent uniquement les publications accessibles au compte", () => {
  const authorized = cards().slice(7, 12);
  const groups = byTheme(authorized, {});
  assert.equal(groups.length, 3);
  assert.equal(groups.flatMap((g) => g.cards).length, 5);
  assert.equal(byTheme(authorized, { theme: "giratoires" }).length, 0);
  assert.equal(
    byTheme(authorized, { theme: "priorites", format: "defi", groupe: "C2" })[0]
      .cards.length,
    2,
  );
  assert.equal(
    byTheme(authorized, { theme: "priorites", format: "examen" }).length,
    0,
  );
  assert.deepEqual(byTheme([], { theme: "anticipation" }), []);
  authorized[0].answered = true;
  authorized[1].position = 2500;
  authorized[1].updatedAt = "2026-09-01";
  authorized[2].saved = true;
  authorized[2].seen = true;
  assert.deepEqual(byTheme(authorized, { suivi: "reprendre" })[0].cards, [
    authorized[1],
    authorized[0],
  ]);
  assert.equal(
    byTheme(authorized, { suivi: "nouveau" }).flatMap((g) => g.cards).length,
    2,
  );
  assert.equal(
    byTheme(authorized, { suivi: "objectif" })[0].cards[0].id,
    authorized[2].id,
  );
  assert.equal(byTheme(authorized, { suivi: "vu" })[0].cards.length, 1);
});
test("Vidéothèque · les liens conservent les filtres publics sans relayer de paramètres libres", () => {
  const url = new URL(
    "https://example.test/app/videos?theme=giratoires&format=erreur&groupe=C2&suivi=objectif&email=private",
  );
  const filters = selection(url.searchParams);
  assert.equal(
    catalogueUrl(filters, "paco-app-14"),
    "/app/videos?id=paco-app-14&theme=giratoires&format=erreur&groupe=C2&suivi=objectif",
  );
  assert.deepEqual(
    selection(
      new URLSearchParams(
        "theme=__proto__&groupe=EX&format=constructor&suivi=autre",
      ),
    ),
    { groupe: "EX" },
  );
  assert.deepEqual(
    selection(new URLSearchParams("theme=examen&theme=priorites")),
    {},
  );
  assert.equal(catalogueUrl(), "/app/videos");
});
test("Vidéothèque · recommandations selon la dernière difficulté et les reprises", () => {
  const videos = cards();
  const lesson = {
    ...emptyLesson(randomUUID(), date),
    skill: "giratoires" as const,
  };
  assert.equal(relatedActivity(exercises, videos[12])?.id, "giratoire-regard");
  assert.equal(
    relatedActivity(exercises, videos[13])?.id,
    "giratoire-decision",
  );
  assert.equal(
    nextVideo(videos, {
      ...lesson,
      difficulty: "J’hésite à entrer alors que je vois la voiture.",
    })?.top.id,
    "paco-app-14",
  );
  videos[13].seen = true;
  assert.equal(
    nextVideo(videos, {
      ...lesson,
      difficulty: "J’hésite à entrer alors que je vois la voiture.",
    })?.top.id,
    "paco-app-13",
  );
  assert.equal(nextVideo(videos, undefined), undefined);
  assert.equal(nextVideo([], lesson), undefined);
});
