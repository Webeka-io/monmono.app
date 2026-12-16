import { readVoice } from "./studio-voice-fixture";
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { catalogue } from "../lib/library/catalogue";
import { demoDossier } from "../worker/library-demo";
import {
  libraryPlan,
  renderLibrary,
  verifyPacoV2,
} from "../worker/engine/library";
import { prepareVoice, voiceId, verifyKit } from "../worker/engine";
import { captions } from "../worker/engine/quality";

test("Chaque format pilote son propre plan et chaque défi conserve le replay après la réaction", () => {
  const plans = catalogue.map((item) => libraryPlan(demoDossier(item)));
  assert.equal(new Set(plans.map((p) => p.scene)).size, 30);
  for (const p of plans) {
    assert.equal(p.parts.at(-1)?.gesture, "complice");
    assert.ok(p.poster.length <= 48);
    if (p.rubric === "defi") {
      assert.deepEqual(
        p.parts.slice(0, 3).map((beat) => beat.gesture),
        ["route", "volant", "route"],
      );
      assert.equal(p.parts[1].text, "Minute, je balise !");
    }
    if (p.rubric === "lecon")
      assert.ok(new Set(p.parts.map((b) => b.chapter)).size >= 3);
  }
  const challenge = demoDossier(catalogue[9]);
  challenge.beats[0].gesture = "conseil";
  assert.throws(() => libraryPlan(challenge), /replay/);
});

test("Les segments ont des pistes de texte séparées et recalées", () => {
  const lines = [
    { start: 22, end: 2900, text: "Que fais-tu ?" },
    { start: 6900, end: 8170, text: "Minute, je balise !" },
  ];
  const question = captions(lines.slice(0, 1));
  const correction = captions(lines.slice(1), "vtt", 6900);
  assert.doesNotMatch(question, /Minute/);
  assert.equal(
    correction,
    "WEBVTT\n\n00:00:00.000 --> 00:00:01.270\nMinute, je balise !\n",
  );
});

test("Kit initial et mise à jour des poses vérifiés indépendamment avant synthèse", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "paco-kit-"));
  const previous = process.env.PACO_KIT_DIR;
  const second = process.env.PACO_KIT_V2_DIR;
  t.after(async () => {
    if (previous === undefined) delete process.env.PACO_KIT_DIR;
    else process.env.PACO_KIT_DIR = previous;
    if (second === undefined) delete process.env.PACO_KIT_V2_DIR;
    else process.env.PACO_KIT_V2_DIR = second;
    await rm(dir, { recursive: true, force: true });
  });
  const root = join(dir, "kit");
  process.env.PACO_KIT_DIR = root;
  delete process.env.PACO_KIT_V2_DIR;
  await mkdir(root);
  await assert.rejects(verifyKit(), /manifeste.json/);
  assert.equal(await verifyPacoV2(root, true), undefined);
  await assert.rejects(verifyPacoV2(root), /empreintes.json/);
  await mkdir(join(dir, "Paco-v2"));
  await writeFile(join(dir, "Paco-v2", "empreintes.json"), "{}");
  await assert.rejects(verifyPacoV2(root, true), /empreintes.json/);
  await assert.rejects(
    renderLibrary({
      dir,
      signal: new AbortController().signal,
      script: demoDossier(catalogue[9]),
      offline: false,
      charge: async () => assert.fail("facturation"),
    }),
    /simulation locale/i,
  );
});

test("Voix · mesure réelle uniquement après écriture d’une prise alignée", async (t) => {
  const cache = await mkdtemp(join(tmpdir(), "paco-usage-"));
  t.after(() => rm(cache, { recursive: true, force: true }));
  const notes: unknown[] = [];
  const opts = {
    signal: new AbortController().signal,
    charge: async (n: number, key: string) => {
      assert.match(key, /^[0-9a-f]{64}$/);
      notes.push(n);
      return async (actual?: number) => {
        notes.push(actual);
      };
    },
  };
  const provider = {
    id: voiceId,
    key: "simulation",
    send: async (url: string | URL | Request, init?: RequestInit) =>
      init?.method === "GET"
        ? readVoice(url)
        : Response.json(
            {
              audio_base64: "A".repeat(128),
              alignment: {
                characters: ["O", "k"],
                character_start_times_seconds: [0, 0.16],
                character_end_times_seconds: [0.16, 0.22],
              },
            },
            { headers: { "character-cost": "1" } },
          ),
  };
  const part = { kind: "advice" as const, text: "Ok" };
  await prepareVoice(part, opts, cache, provider);
  await prepareVoice(part, opts, cache, provider);
  await assert.rejects(
    prepareVoice({ ...part, text: "Incohérent" }, opts, cache, provider),
    /alignement/,
  );
  assert.deepEqual(notes, [2, 1, 10]);
});
