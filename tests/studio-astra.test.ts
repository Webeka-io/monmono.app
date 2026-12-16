import { test } from "node:test";
import assert from "node:assert/strict";
import { z } from "zod";
import {
  catalogue,
  catalogueSchema,
  dossierErrors,
  dossierSchema,
  planSchema,
  type Brief,
} from "../lib/library/catalogue";
import { validateContent, validatePrivateContent } from "../lib/studio/content";
import {
  astraModel,
  checkAstra,
  generateEpisode,
  similar,
  type AstraOptions,
} from "../worker/astra";
import { requestAstra } from "../worker/astra-client";
import { attachSources, readOfficial } from "../worker/astra-sources";
import { generateDossier } from "../worker/library-script";
import { demoDossier } from "../worker/library-demo";

const model = "gpt-6.3-astra";
const now = new Date("2026-12-17T23:10:00Z");
const day = "2026-12-21";
const env = {
  PACO_OPENAI_API_KEY: "test-only",
  PACO_OPENAI_ORG_ID: "org-test",
};
const url = "https://www.service-public.gouv.fr/particuliers/vosdroits/F2828";
const excerpt =
  "Pour être reçu, vous devez obtenir 20 points ou plus et ne pas commettre d'erreur éliminatoire.";
const html =
  "<html><head><title>faux extrait</title></head><body><script>ne pas lire</script><div hidden>faux</div><article>Vérifié le 26 mai 2025<br>" +
  excerpt.replace("20 points", "<b>20</b>&nbsp;points") +
  "</article></body></html>";
const source = {
  document: 0,
  nature: "exam" as const,
  article: "Service Public · F2828",
  context: "Épreuve pratique, permis B",
  statement: "20 points au minimum sans erreur éliminatoire.",
  excerpt,
  effectiveFrom: "2025-05-26",
  validUntil: "",
  figure: {
    year: 2026,
    value: "20",
    unit: "points",
    scope: "Permis B en France",
  },
};
const social = {
  objective: "Situer le seuil de réussite.",
  question: "Combien de points pour réussir le permis B ?",
  answer: "20 points au minimum, sans erreur éliminatoire.",
  explanation: "Le total ne suffit donc pas à lui seul.",
  closing: "Et toi, quel point veux-tu travailler ?",
  thumbnail: "Permis B · Combien de points ?",
  cue: "La valeur du seuil",
  gesture: "conseil",
  scene: "chiffre",
  claim: "exam",
  instagram: "Un seuil et une condition à retenir pour ton permis.",
  facebook: {
    title: "Prépare le bilan",
    description: "Revois ce que signifie le seuil de réussite.",
  },
  youtube: {
    title: "Le bilan du permis B",
    description: "Comment lire le seuil de l’épreuve pratique ?",
    made_for_kids: false,
    contains_synthetic_media: true,
  },
  sources: [source],
};
const audit = {
  applicable: true,
  noContradiction: true,
  consistentScene: true,
  original: true,
  noAnswerLeak: true,
  allClaimsSupported: true,
  correctionApplied: true,
  evidence: [{ index: 0, supported: true }],
};
function setup(
  override: {
    script?: unknown;
    check?: unknown;
    actual?: string;
    search?: boolean;
    document?: { url: string; html: string; anchor: string };
  } = {},
) {
  const page = override.document ?? { url, html, anchor: "20 points" };
  const events: string[] = [];
  const phases: string[] = [];
  const options: AstraOptions = {
    rubric: "chiffre",
    day,
    now,
    history: [],
    env,
    reserve: async (kind, phase) => {
      events.push("reserve " + kind + " " + phase);
    },
    settle: async (kind, phase, units, usage) => {
      if (units && kind === "astra") assert.equal(usage?.inputTokens, 48);
      events.push("settle " + kind + " " + phase + " " + units);
    },
    send: async (input, init) => {
      const headers = new Headers(init?.headers);
      if (input === page.url) {
        assert.equal(headers.has("authorization"), false);
        assert.equal(headers.has("OpenAI-Organization"), false);
        return new Response(page.html, {
          headers: { "content-type": "text/html" },
        });
      }
      assert.equal(headers.get("OpenAI-Organization"), env.PACO_OPENAI_ORG_ID);
      assert.equal(
        headers.get("authorization"),
        "Bearer " + env.PACO_OPENAI_API_KEY,
      );
      assert.equal(init?.redirect, "error");
      if (input === "https://api.openai.com/v1/models/" + model)
        return Response.json({ id: model });
      assert.equal(input, "https://api.openai.com/v1/responses");
      const body = JSON.parse(String(init?.body));
      assert.equal(body.model, model);
      assert.equal(body.store, false);
      assert.equal(body.text.format.strict, true);
      assert.equal(body.text.format.schema.additionalProperties, false);
      const phase = body.text.format.name.slice(5);
      phases.push(phase);
      assert.ok(events.includes("reserve astra " + phase));
      if (phase === "research") {
        assert.equal(body.max_tool_calls, 1);
        assert.equal(body.tools[0].type, "web_search");
        assert.ok(events.includes("reserve search research"));
      } else assert.equal(body.tools, undefined);
      const output =
        phase === "research"
          ? {
              topic: "Comprendre le bilan après le parcours",
              documents: [{ url: page.url, anchor: page.anchor }],
            }
          : phase === "check"
            ? (override.check ?? audit)
            : (override.script ?? social);
      return Response.json({
        model: override.actual ?? model,
        status: "completed",
        usage: { input_tokens: 48, output_tokens: 12 },
        output: [
          ...(phase === "research" && override.search !== false
            ? [
                {
                  type: "web_search_call",
                  status: "completed",
                  action: { sources: [{ url: page.url }] },
                },
              ]
            : []),
          {
            type: "message",
            content: [{ type: "output_text", text: JSON.stringify(output) }],
          },
        ],
      });
    },
  };
  return { events, options, phases };
}

test("OpenAI dédié à Astra, organisation obligatoire et aucun repli sur le coach", async () => {
  assert.equal(astraModel(env), model);
  for (const changes of [
    { PACO_OPENAI_ORG_ID: "" },
    {
      PACO_OPENAI_API_KEY: "",
      OPENAI_API_KEY: "other",
      AI_GATEWAY_API_KEY: "other",
    },
    { PACO_STUDIO_PROVIDER: "gateway" },
    { PACO_STUDIO_MODEL: "openai/gpt-6.3-astra" },
    { PACO_STUDIO_MODEL: "gpt-6-astra" },
  ])
    assert.throws(() => astraModel({ ...env, ...changes }));
  await assert.rejects(
    checkAstra(env, async () => Response.json({ id: "other" })),
    /non confirmé/,
  );
  const a = setup({ actual: "other" });
  await assert.rejects(generateEpisode(a.options), /différent/);
  assert.deepEqual(a.phases, ["research"]);
  await assert.rejects(
    generateEpisode(setup({ search: false }).options),
    /Recherche/,
  );
});

test("recherche, extrait réellement lu, script et seconde analyse sans visa automatique", async () => {
  const a = setup();
  const result = await generateEpisode(a.options);
  assert.deepEqual(a.phases, ["research", "script", "check"]);
  assert.deepEqual(a.events.slice(0, 4), [
    "reserve search research",
    "reserve astra research",
    "settle astra research 1",
    "settle search research 1",
  ]);
  assert.equal(result.model, model);
  const c = result.content;
  assert.equal(c.sources[0].checkedOn, "2026-12-18");
  assert.equal(c.sources[0].reviewer, "");
  assert.equal(c.sources[0].status, "pending");
  assert.equal(c.rights, "pending");
  assert.deepEqual(validatePrivateContent(c, day, "chiffre", now), []);
  assert.ok(validateContent(c, day, "chiffre", now).length);
  assert.ok(
    validatePrivateContent({ ...c, answer: "21 points" }, day, "chiffre", now)
      .length,
  );
});

test("une preuve absente, périmée ou contradictoire et une mise en scène inadaptée bloquent la voix", async () => {
  for (const change of [
    { excerpt: "Une phrase qui ne figure pas dans le document." },
    { effectiveFrom: "2027-01-01" },
    { validUntil: "2026-12-20" },
    { figure: { ...source.figure, unit: "euros" } },
    { document: 1 },
    { article: "Service Public · F0000" },
  ]) {
    const a = setup({
      script: { ...social, sources: [{ ...source, ...change }] },
    });
    await assert.rejects(generateEpisode(a.options));
    assert.deepEqual(a.phases, ["research", "script"]);
  }
  await assert.rejects(
    generateEpisode(
      setup({ check: { ...audit, noContradiction: false } }).options,
    ),
    /contradictoire/,
  );
  await assert.rejects(
    generateEpisode({ ...setup().options, rubric: "defi" }),
    /indice/,
  );
  assert.equal(
    similar(
      "Le ballon entre les véhicules stationnés",
      "Ballon entre deux voitures garées",
    ),
    true,
  );
  assert.equal(
    similar(
      "Un ballon entre des voitures garées",
      "Le ballon entre des véhicules stationnés",
    ),
    true,
  );
});

test("redirections bornées, aucun téléchargement hors liste, aucune exécution du document", async () => {
  let calls = 0;
  const local: typeof fetch = async () => {
    calls++;
    return Response.redirect(url, 302);
  };
  await assert.rejects(readOfficial(url, local), /redirections/);
  assert.equal(calls, 3);
  await assert.rejects(
    readOfficial(url, async () =>
      Response.redirect("https://127.0.0.1/private", 302),
    ),
    /officiel/,
  );
  await assert.rejects(
    readOfficial("https://www.legifrance.gouv.fr.evil.invalid/test", local),
    /officiel/,
  );
  const doc = await readOfficial(
    url,
    async () =>
      new Response(html, { headers: { "content-type": "text/html" } }),
  );
  assert.equal(doc.text, "Vérifié le 26 mai 2025 " + excerpt);
  assert.throws(
    () =>
      attachSources(
        [{ ...source, effectiveFrom: "2025-05-27" }],
        [doc],
        day,
        now,
      ),
    /non justifiée/,
  );
  await assert.rejects(
    readOfficial(url, async () => new Response("x".repeat(1500001))),
    /volumineux/,
  );
});

test("quota avant débit, recherche libérée si refus et un seul appel pour une issue inconnue", async () => {
  const a = setup();
  let calls = 0;
  const send = async () => {
    calls++;
    throw Error("transport");
  };
  const query = (opts: AstraOptions) =>
    requestAstra({ ...opts, send }, "research", z.strictObject({}), "test", {});
  await assert.rejects(
    query({
      ...a.options,
      reserve: async (kind) => {
        if (kind === "astra") throw Error("budget");
      },
    }),
    /budget/,
  );
  assert.equal(calls, 0);
  assert.deepEqual(a.events, ["settle search research 0"]);
  await assert.rejects(query(a.options), /inconnu/);
  assert.equal(calls, 1);
  assert.deepEqual(a.events.slice(-2), [
    "reserve search research",
    "reserve astra research",
  ]);
});

test("collection fermée, transmission et plan de chaque épisode, sans fausse note", () => {
  const counts = (key: keyof Brief, labels: string[]) =>
    labels.map((v) => catalogue.filter((b) => b[key] === v).length);
  assert.deepEqual(
    counts("group", ["C1", "C2", "C3", "C4", "EX"]),
    [7, 9, 7, 4, 3],
  );
  assert.deepEqual(
    counts("format", ["defi", "lecon", "erreur", "examen"]),
    [12, 8, 6, 4],
  );
  assert.equal(new Set(catalogue.map((b) => b.skill)).size, 15);
  assert.deepEqual(counts("gearbox", ["manual", "auto", "all"]), [2, 1, 27]);
  assert.equal(catalogue[26].group, "C4");
  assert.equal(catalogue[26].format, "examen");
  assert.ok(
    !catalogueSchema.safeParse([...catalogue.slice(1), catalogue[1]]).success,
  );
  assert.ok(
    !catalogueSchema.safeParse(catalogue.map((b) => ({ ...b, unsafe: "x" })))
      .success,
  );
  for (const b of catalogue) {
    const d = demoDossier(b);
    assert.deepEqual(dossierErrors(d, day), []);
    assert.equal(d.sources[0].status, "pending");
    assert.ok(
      !dossierSchema.safeParse({ ...d, transcript: "modifié" }).success,
    );
    assert.ok(!dossierSchema.safeParse({ ...d, answer: 9 }).success);
    assert.ok(!dossierSchema.safeParse({ ...d, beats: [] }).success);
    assert.ok(
      dossierErrors(
        { ...d, sources: [{ ...d.sources[0], validUntil: "2025-01-01" }] },
        day,
      ).length,
    );
    if (d.format === "defi") {
      assert.equal(d.feedback.length, d.choices.length);
      assert.ok(d.choices[d.answer]);
    } else assert.equal("choices" in d, false);
  }
});

test("le dossier Astra passe par les mêmes contrôles et les quatre formats restent distincts", async () => {
  for (const n of [10, 13, 14, 29]) {
    const brief = catalogue[n - 1];
    const d = demoDossier(brief);
    const plan = planSchema.parse(
      Object.fromEntries(
        Object.keys(planSchema.shape).map((k) => [k, d[k as keyof typeof d]]),
      ),
    );
    const interactive =
      d.format === "defi"
        ? { choices: d.choices, answer: d.answer, feedback: d.feedback }
        : {};
    const {
      url: link,
      article,
      nature,
      statement,
      excerpt: passage,
      effectiveFrom,
    } = d.sources[0];
    const proof = {
      document: 0,
      article,
      nature,
      statement,
      excerpt: passage,
      effectiveFrom,
      validUntil: "",
      context: "Permis B en France",
      figure: null,
    };
    const document = {
      url: link,
      html:
        "<main>Version en vigueur depuis le " +
        effectiveFrom +
        "<p>" +
        passage +
        "</p></main>",
      anchor: passage.slice(0, 20),
    };
    const script = { ...plan, ...interactive, sources: [proof] };
    const a = setup({ script, document });
    const result = await generateDossier({
      ...a.options,
      brief,
      seed: undefined,
    });
    assert.equal(result.dossier.id, brief.id);
    assert.equal(result.dossier.sources[0].excerpt, passage);
    assert.deepEqual(a.phases, ["research", "script", "check"]);
    if (n === 10) {
      const wrong = setup({
        script: {
          ...script,
          beats: plan.beats.map((b) => ({ ...b, action: "Une autre scène" })),
        },
        document,
      });
      await assert.rejects(
        generateDossier({ ...wrong.options, brief, seed: undefined }),
        /découpage/,
      );
      assert.deepEqual(wrong.phases, ["research", "script"]);
    }
  }
});

test("ONISR, mesure reliée à sa propre unité et à sa période", () => {
  const text =
    "Mis à jour le 02/10/2026. En France métropolitaine, 3 263 personnes sont décédées en 2025, soit 70 tués de plus qu’en 2024.";
  const document = {
    url: "https://www.onisr.securite-routiere.gouv.fr/etat-de-linsecurite-routiere/bilans-annuels-de-la-securite-routiere/bilan-2025-de-la-securite-routiere",
    text: text.replaceAll("’", "'"),
  };
  const figure = {
    year: 2025,
    value: "3263",
    unit: "personnes",
    scope: "France métropolitaine",
  };
  const proof = {
    ...source,
    nature: "advice" as const,
    article: "ONISR · Bilan 2025",
    excerpt: text,
    context: figure.scope,
    effectiveFrom: "2026-10-02",
    statement: "Nombre de personnes décédées en métropole en 2025.",
    figure,
  };
  const [s] = attachSources([proof], [document], day, now);
  assert.deepEqual(s.figure, figure);
  for (const change of [{ year: 2023 }, { unit: "tués" }, { value: "70" }]) {
    assert.throws(() =>
      attachSources(
        [{ ...proof, figure: { ...figure, ...change } }],
        [document],
        day,
        now,
      ),
    );
  }
});

test("l’app bloque une limite chiffrée sans preuve et les pages HTML vides", async () => {
  const d = demoDossier(catalogue[2]);
  assert.ok(
    dossierErrors({ ...d, lessonGoal: "Garder 40 mètres de distance." }, day)
      .length,
  );
  await assert.rejects(
    readOfficial(
      url,
      async () =>
        new Response("<main></main><script>document.write('texte')</script>", {
          headers: { "content-type": "text/html" },
        }),
    ),
    /lisible/,
  );
  await assert.rejects(
    readOfficial(url, async () => new Response("", { status: 403 })),
    /inaccessible/,
  );
});
