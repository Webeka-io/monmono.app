import { test } from "node:test";
import assert from "node:assert/strict";
import {
  applyScript,
  captionWithTags,
  contentSchema,
  emptyContent,
  generateContent,
  localScripts,
  parseMetrics,
  planEpisodes,
  validateContent,
} from "@/lib/studio/editorial";
import { officialSource } from "@/lib/studio/content";
import type { Content, Source } from "@/lib/studio/types";

const day = "2026-04-04";
const example = (): Content => ({
  ...emptyContent("Observer les voitures garées", "defi"),
  scene: "Un ballon surgit entre deux véhicules garés.",
  question: "Quel indice vois-tu ?",
  answer: "Un ballon roule sur la chaussée.",
  explanation: "Un enfant pourrait surgir.",
  rights: "cleared",
  rightsUntil: day,
  instagram: { caption: "Tu l’as remarqué ?" },
  facebook: { title: "Prévoir", description: "Que vois-tu ?" },
  youtube: {
    title: "Observe le danger",
    description: "Un exercice avec Paco",
    made_for_kids: false,
    contains_synthetic_media: true,
  },
});
const source: Source = {
  article: "F2828",
  excerpt:
    "Pour être reçu, vous devez obtenir 20 points ou plus et ne pas commettre d'erreur éliminatoire.",
  url: "https://www.service-public.gouv.fr/particuliers/vosdroits/F2828",
  checkedOn: "2026-01-03",
  effectiveFrom: "2025-05-26",
  validUntil: day,
  context: "Épreuve pratique du permis B en France",
  reviewer: "Test local",
  status: "verified",
};

test("Brouillon modifiable, validation bloquée sans éléments complets ni droits valides", () => {
  assert.equal(
    contentSchema.safeParse({ ...example(), account_id: "x" }).success,
    false,
  );
  assert.ok(
    !contentSchema.safeParse({
      ...example(),
      thumbnail: "https://example.test/a?token=hidden",
    }).success,
  );
  assert.equal(contentSchema.safeParse(emptyContent("", "defi")).success, true);
  assert.deepEqual(validateContent(example(), day, "defi"), []);
  assert.ok(
    validateContent(example(), "2026-04-05", "defi").some((m) =>
      m.includes("expirés"),
    ),
  );
  for (const field of ["question", "answer", "explanation", "topic", "scene"])
    assert.ok(
      validateContent({ ...example(), [field]: " " }, day, "defi").length,
    );
  assert.ok(
    validateContent({ ...example(), rights: "denied" }, day, "defi").length,
  );
  assert.ok(
    validateContent({ ...example(), rights: "pending" }, day, "defi").length,
  );
});

test("Copies réseau contrôlées après ajout des hashtags et déclarations YouTube sans valeur implicite", () => {
  const content = example();
  assert.equal(captionWithTags(" texte ", " #Paco "), "texte\n\n#Paco");
  for (const caption of ["", " \u200b", "x".repeat(2200), "#a #b #c #d"]) {
    assert.ok(
      validateContent({ ...content, instagram: { caption } }, day, "defi").some(
        (m) => m.includes("Instagram"),
      ),
    );
  }
  for (const update of [
    { made_for_kids: null },
    { contains_synthetic_media: null },
    { title: "x".repeat(101) },
    { title: "<oui>" },
    { description: "à".repeat(2600) },
  ]) {
    const errors = validateContent(
      { ...content, youtube: { ...content.youtube, ...update } },
      day,
      "defi",
    );
    assert.ok(errors.some((m) => m.includes("YouTube")));
  }
  assert.ok(
    validateContent(
      { ...content, facebook: { title: "", description: "" } },
      day,
      "defi",
    ).some((m) => m.includes("Facebook")),
  );
});

test("Conseil, obligation et critère d’examen. Extraits et dates contrôlés au report", () => {
  const c: Content = {
    ...example(),
    claim: "exam",
    rightsUntil: "",
    answer: "20 points ou plus, sans erreur éliminatoire.",
    sources: [source],
  };
  assert.deepEqual(validateContent(c, day, "chiffre"), []);
  assert.ok(validateContent(c, "2026-04-06", "examen").length);
  for (const change of [
    { reviewer: "" },
    { context: "" },
    { excerpt: "20 points" },
    { status: "disputed" as const },
    { status: "pending" as const },
    { effectiveFrom: "2026-04-06" },
    { checkedOn: "2100-12-01" },
    { article: "" },
  ])
    assert.ok(
      validateContent(
        { ...c, sources: [{ ...source, ...change }] },
        day,
        "examen",
      ).length,
    );
  for (const answer of [
    "Tu risques une amende de 20€",
    "Retrait de 20 points",
    "21 points",
    "Une erreur éliminatoire.",
  ]) {
    assert.ok(validateContent({ ...example(), answer }, day, "defi").length);
    if (answer !== "Une erreur éliminatoire.")
      assert.ok(validateContent({ ...c, answer }, day, "defi").length);
  }
  for (const url of [
    "https://service-public.fr.example.org/a",
    "https://user@legifrance.gouv.fr/a",
    "https://www.legifrance.gouv.fr/a?token=x",
    "http://www.service-public.fr/a",
    "https://127.0.0.1/",
  ])
    assert.equal(officialSource(url), false);
});

test("Le Défi interdit l’ancienne formule et protège l’ordre des deux premières répliques", () => {
  assert.ok(
    validateContent(
      { ...example(), subtitles: "T’as vu le piège ?" },
      day,
      "defi",
    ).length,
  );
  assert.ok(
    validateContent(
      { ...example(), transcript: "Question déplacée." },
      day,
      "defi",
    ).length,
  );
  assert.deepEqual(
    validateContent(
      {
        ...example(),
        transcript: example().question + "\nMinute, je balise !",
      },
      day,
      "defi",
    ),
    [],
  );
});

test("Alternance et sujets nouveaux dans les lots, aucune approbation fabriquée", () => {
  const week = planEpisodes(7, []);
  const stored = week.map((x) => x.content.topic);
  const month = planEpisodes(30, stored);
  assert.equal(month.length, 30);
  assert.equal(week.length, 7);
  const recent = month.map((row) => row.content.topic);
  const more = planEpisodes(30, recent);
  assert.ok(more.every((row) => !recent.includes(row.content.topic)));
  assert.equal(new Set(month.map((x) => x.content.question)).size, 30);
  for (const [i, { content, rubric }] of month.entries()) {
    if (i < 7) assert.ok(!stored.includes(content.topic));
    assert.equal(rubric, ["defi", "examen", "chiffre"][i % 3]);
    assert.ok(contentSchema.safeParse(content).success);
    assert.ok(validateContent(content, day, rubric).length);
    assert.equal(content.youtube.made_for_kids, null);
  }
});

test("CSV contrôlé par plateforme, métriques manquantes distinctes d’un vrai zéro", () => {
  const header =
    "platform,external_id,collected_at,views,retention,reactions,shares,comments,clicks\n";
  const row =
    'instagram,"17841453492455891",2026-01-07T21:00:00+01:00,0,45.3,,,,';
  const [m] = parseMetrics("\uFEFF" + header + row);
  assert.equal(m.external_id, "17841453492455891");
  assert.equal(m.clicks, null);
  assert.equal(m.views, 0);
  assert.equal(m.collected_at, "2026-01-07T20:00:00.000Z");
  assert.equal(
    parseMetrics((header + row).replaceAll(",", ";").replace("45.3", "45,3"))[0]
      .retention,
    45.3,
  );
  for (const bad of [
    row + "\n" + row,
    row.replace("45.3", "101"),
    row.replace("45.3", "=1"),
    row.replace("45.3", "-1"),
    row.replace("instagram", "youtube"),
    row.replace("2026-", "2999-"),
    row.replace("0,45.3", ","),
    row + ",",
  ]) {
    assert.throws(() => parseMetrics(header + bad), /Ligne/);
  }
  assert.throws(() => parseMetrics(header));
});

test("Régénération ciblée. Le modèle ne rédige ni droits ni preuves", () => {
  const c = { ...example(), sources: [source] };
  const next = applyScript(c, "defi", "phrase", {
    explanation: "Attention au ballon.",
  });
  assert.equal(next.answer, c.answer);
  assert.equal(next.scene, c.scene);
  assert.equal(next.sources[0].status, "pending");
  assert.equal(c.sources[0].status, "verified");
  assert.throws(() =>
    applyScript(c, "defi", "scene", { scene: "stop", rights: "cleared" }),
  );
  assert.throws(() =>
    applyScript(c, "defi", "phrase", { explanation: "https://faux.example" }),
  );
  assert.throws(() =>
    applyScript(c, "defi", "phrase", { explanation: "T’as vu le piège ?" }),
  );
  assert.throws(() =>
    applyScript(example(), "defi", "phrase", {
      explanation: "Une amende de 12 euros.",
    }),
  );
});

test("Adaptateur de simulation local isolé, sans accès réseau et sans validation possible", async () => {
  const local = { PACO_SCRIPT_LOCAL: "true", SUPABASE_ENV: "local" };
  assert.ok(localScripts(local));
  for (const blocked of [
    { NODE_ENV: "production" },
    { VERCEL_ENV: "preview" },
    { VERCEL: "1" },
    { SUPABASE_ENV: "production" },
  ])
    assert.equal(localScripts({ ...local, ...blocked }), false);
  const result = await generateContentLocally();
  assert.match(result.transcript, /Minute, je balise !/);
  assert.equal(result.transcript, result.subtitles);
  assert.ok(
    validateContent(result, day, "defi").some((e) =>
      e.includes("simulation locale"),
    ),
  );
  async function generateContentLocally() {
    const saved = process.env;
    try {
      process.env = { ...local, NODE_ENV: "test" };
      return await generateContent(example(), "defi", "all");
    } finally {
      process.env = saved;
    }
  }
});
