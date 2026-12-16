import { readVoice } from "./studio-voice-fixture";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { prepareVoice } from "../worker/engine";
import { test } from "node:test";
import assert from "node:assert/strict";
import { emptyContent } from "../lib/studio/content";
import { scenes } from "../lib/studio/planning";
import { planEpisode, renderEpisode, audioKey } from "../worker/engine";

const base = {
  ...emptyContent("Le ballon", "defi"),
  scene: scenes.ballon,
  question: "Où portes-tu le regard ?",
  answer: "Regarde aussi d’où il vient.",
  explanation: "Un enfant peut surgir entre les voitures.",
};
const script = [
  base.question,
  "Minute, je balise !",
  base.answer,
  base.explanation,
  "Tu l’avais repéré ?",
].join("\n");

test("Défi · chaque plan contrôlé conserve une réaction et une seule relance", () => {
  for (const [id, scene] of Object.entries(scenes)) {
    const plan = planEpisode("defi", {
      ...base,
      scene,
      transcript: script,
      subtitles: script,
    });
    assert.equal(plan.scene, id);
    assert.deepEqual(
      plan.parts.map((p) => p.kind),
      ["question", "reaction", "answer", "advice", "close"],
    );
    assert.equal(plan.parts[1].text, "Minute, je balise !");
    assert.equal(plan.parts.at(-1)?.text, "Tu l’avais repéré ?");
  }
  assert.equal(planEpisode("defi", base).parts[1].kind, "reaction");
});

test("À l’examen et Le Chiffre · pas de décompte ou de réaction du Défi", () => {
  for (const rubric of ["examen", "chiffre"] as const) {
    const plan = planEpisode(rubric, {
      ...base,
      answer: "2 manœuvres différentes !",
      music: "Sans musique",
    });
    assert.equal(plan.figure, "2");
    assert.equal(plan.music, false);
    assert.deepEqual(
      plan.parts.map((p) => p.kind),
      ["question", "answer", "advice", "close"],
    );
  }
  assert.throws(() => planEpisode("chiffre", base), /chiffre/);
});

test("Refuse une prise ambiguë, une relance retirée, un doublon de signature ou un décor inventé", () => {
  for (const overrides of [
    { transcript: script.replace(base.answer, "Attends !") },
    { transcript: script + " Minute, je balise !" },
    { transcript: script + " T’as vu le piège ?" },
    { transcript: script + " Rendez-vous sur monmono.app !" },
    { explanation: "Je te balise la route jusqu’au permis !" },
    { scene: "Un ballon sur une autoroute à cinq voies." },
    { subtitles: "Une légende sans rapport." },
    { voice: "une autre voix" },
  ])
    assert.throws(() => planEpisode("defi", { ...base, ...overrides }));
});

test("Le cache de voix est stable par phrase et ne dépend pas du décor", () => {
  const keys = (scene: string) =>
    planEpisode("defi", { ...base, scene }).parts.map((p) => audioKey(p.text));
  assert.deepEqual(keys(scenes.ballon), keys(scenes.angle));
  assert.match(audioKey(base.question), /^[a-f0-9]{64}$/);
  assert.notEqual(audioKey(base.question), audioKey(base.question + "!"));
});

test("Annulation et simulation refusée avant le premier appel payant", async () => {
  const args = {
    rubric: "defi" as const,
    content: { ...base, visuals: "Simulation locale" },
    dir: ".",
    offline: false,
    charge: async () => assert.fail("facturation"),
  };
  await assert.rejects(
    renderEpisode({ ...args, signal: AbortSignal.abort() }),
    { name: "AbortError" },
  );
  await assert.rejects(
    renderEpisode({ ...args, signal: new AbortController().signal }),
    /simulation locale/,
  );
});

test("Prises officielles · budget avant synthèse, cache par phrase et échec fermé sur quota", async (t) => {
  const cache = await mkdtemp(join(tmpdir(), "paco-audio-"));
  t.after(() => rm(cache, { force: true, recursive: true }));
  const calls: string[] = [];
  const options = {
    signal: new AbortController().signal,
    charge: async (n: number) => {
      calls.push("charge-" + n);
    },
  };
  const provider = {
    key: "simulation",
    id: "2obo5BDZJao0uNveDo1G",
    send: async (url: string | URL | Request, init?: RequestInit) => {
      if (init?.method === "GET") return readVoice(url);
      calls.push("requête");
      assert.match(String(url), /\/2obo5BDZJao0uNveDo1G\/with-timestamps\?/);
      const { text, language_code } = JSON.parse(String(init?.body));
      assert.equal(language_code, "fr");
      if (text !== "Oui.") return new Response(null, { status: 429 });
      return Response.json({
        audio_base64: "A".repeat(128),
        alignment: {
          characters: ["O", "u", "i", "."],
          character_start_times_seconds: [0, 0.1, 0.2, 0.3],
          character_end_times_seconds: [0.1, 0.2, 0.3, 0.4],
        },
      });
    },
  };
  const yes = { kind: "answer" as const, text: "Oui." };
  await assert.rejects(
    prepareVoice(yes, options, cache, { ...provider, id: "autre" }),
    /substitution/,
  );
  await assert.rejects(
    prepareVoice(
      yes,
      {
        ...options,
        charge: async () => {
          throw Error("budget");
        },
      },
      cache,
      provider,
    ),
    /budget/,
  );
  assert.deepEqual(calls, []);
  const path = await prepareVoice(yes, options, cache, provider);
  assert.equal(await prepareVoice(yes, options, cache, provider), path);
  assert.deepEqual(calls, ["charge-4", "requête"]);
  await assert.rejects(
    prepareVoice({ ...yes, text: "Non." }, options, cache, provider),
    /429/,
  );
  assert.deepEqual(calls, ["charge-4", "requête", "charge-4", "requête"]);
});
