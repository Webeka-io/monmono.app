import { similar } from "../lib/studio/topics";
export { similar } from "../lib/studio/topics";
import { z } from "zod";
import {
  contentSchema,
  emptyContent,
  normalized,
  validatePrivateContent,
} from "../lib/studio/content";
import { plain } from "../lib/studio/evidence";
import { planEpisodes, scenes } from "../lib/studio/planning";
import type { Content, Rubric } from "../lib/studio/types";
import {
  AstraTopicError,
  checkAstra,
  requestAstra,
  type AstraSession,
} from "./astra-client";
import {
  attachSources,
  audit,
  citations,
  citing,
  research,
} from "./astra-sources";

export { astraModel, checkAstra, AstraTopicError } from "./astra-client";
type History = {
  topic: string;
  question?: string;
  scene?: string;
  refused?: boolean;
  views?: number | null;
  retention?: number | null;
};
export type AstraOptions = AstraSession & {
  day: string;
  now: Date;
  rubric: Rubric;
  seed?: Content;
  correction?: string;
  history: History[];
};

const sceneIds = Object.keys(scenes) as (keyof typeof scenes)[];
const cueWords = {
  angle: /angle mort|miroir|retro|deux roues|moto|gauche/,
  ballon: /ballon|balle|voitures garees|zone masquee/,
  pieton: /pieton|passage|travers|trottoir/,
  stop: /stop|ligne|marquage/,
};
const references = [
  ...planEpisodes(30, []),
  ...planEpisodes(
    30,
    planEpisodes(30, []).map((r) => r.content.topic),
  ),
];
const script = z.strictObject({
  objective: plain(180),
  question: plain(60),
  answer: plain(160),
  explanation: plain(170),
  closing: plain(100),
  thumbnail: plain(48),
  cue: plain(100),
  gesture: z.enum(["complice", "conseil"]),
  scene: z.enum(["ballon", "angle", "pieton", "stop", "examen", "chiffre"]),
  claim: z.enum(["advice", "law", "exam"]),
  instagram: plain(500),
  facebook: z.strictObject({ title: plain(80), description: plain(650) }),
  youtube: z.strictObject({
    title: plain(90),
    description: plain(800),
    made_for_kids: z.boolean(),
    contains_synthetic_media: z.boolean(),
  }),
  sources: citations,
});
const staging =
  "La question est l’accroche, 60 caractères maximum. Réponse, explication puis relance interrogative, une phrase complète par champ. Donne un indice visible précis et propose la gestuelle de Paco. Défi sur route exclusivement selon les décors fournis, indice à entourer uniquement au replay, réaction et pause ajoutées par le moteur. Examen, Paco face caméra sur fond bleu nuit avec référence et critère d’examen. Chiffre, commence la réponse par la valeur en chiffres avec unité, sur fond crème, année et périmètre de la première preuve. Tutoie un seul élève. N’écris ni signature, ni hashtag, ni ancienne réplique sur le piège. Adapte les trois légendes à chaque réseau. YouTube, propose les deux déclarations en tenant compte de la voix synthétique. Les consignes de correction ne concernent que les changements éditoriaux demandés, préserve les répliques inchangées.";

export async function generateEpisode(
  o: AstraOptions,
): Promise<{ content: Content; model: string }> {
  const { day, now, rubric, seed, history } = o;
  const correction = o.correction?.trim() || "";
  const challenge = rubric === "defi";
  const scenesUsed = history
    .filter((h) => !h.refused && sceneIds.some((id) => h.scene === scenes[id]))
    .slice(0, 2);
  const allowed = sceneIds.filter(
    (id) =>
      !scenesUsed.some((h) => h.scene === scenes[id]) ||
      seed?.scene === scenes[id],
  );
  const index = Math.floor(Date.parse(day) / 86400000);
  const competency = (["C1", "C2", "C3", "C4"] as const)[index % 4];
  const level = ["Débutant", "En progression", "Autonomie"][index % 3];
  const context = {
    day,
    rubric,
    competency,
    level,
    correction,
    reprise: seed
      ? {
          topic: seed.topic,
          scene: seed.scene,
          question: seed.question,
          answer: seed.answer,
          explanation: seed.explanation,
          transcript: seed.transcript,
          instagram: seed.instagram,
          facebook: seed.facebook,
          youtube: seed.youtube,
        }
      : null,
    scenes: challenge
      ? Object.fromEntries(allowed.map((k) => [k, scenes[k]]))
      : { [rubric]: "Paco face caméra" },
  };
  const prior = history.slice(0, 60).map((h) => ({
    topic: h.topic.slice(0, 100),
    question: h.question?.slice(0, 100),
    refused: h.refused,
    views: h.views,
    retention: h.retention,
  }));
  const examples = references
    .filter((e) => e.rubric === rubric)
    .map((e) => e.content.topic);
  await checkAstra(o.env, o.send);
  const { topic, documents } = await research(o, {
    ...context,
    examples,
    history: prior,
  });
  if (
    (!seed && examples.some((t) => similar(topic, t))) ||
    history.some((h) => (!seed || h.refused) && similar(topic, h.topic))
  )
    throw new AstraTopicError("Sujet déjà traité ou refusé.");
  const { value: v, model } = await requestAstra(
    o,
    "script",
    script,
    staging + " " + citing,
    { ...context, topic, documents },
  );
  const sources = attachSources(v.sources, documents, day, now);
  const scene = v.scene;
  if (challenge) {
    if (
      scene === "examen" ||
      scene === "chiffre" ||
      !allowed.includes(scene) ||
      !cueWords[scene].test(normalized(v.cue)) ||
      !cueWords[scene].test(normalized(v.answer + " " + v.explanation))
    )
      throw new AstraTopicError(
        "Scène ou indice incompatibles avec le replay.",
      );
  } else if (scene !== rubric)
    throw new AstraTopicError("Mise en scène hors rubrique.");
  if (
    (!seed && history.some((h) => similar(h.question || "", v.question))) ||
    new Set(
      [v.instagram, v.facebook.description, v.youtube.description].map(
        normalized,
      ),
    ).size !== 3 ||
    /question officielle|t(?:u)? as vu le piege|je te balise la route|mon ?mono (?:point )?app/.test(
      normalized(JSON.stringify(v)),
    ) ||
    ![v.answer, v.explanation].every((s) =>
      /^[^.!?…]+[.!…]$/u.test(s.replace(/(\d)\.(?=\d)/g, "$1,")),
    )
  )
    throw new AstraTopicError("Répliques ou légendes incohérentes.");
  const beats = [
    {
      kind: "question",
      text: v.question,
      gesture: challenge ? "route" : v.gesture,
    },
    ...(challenge
      ? [{ kind: "reaction", text: "Minute, je balise !", gesture: "volant" }]
      : []),
    {
      kind: "answer",
      text: v.answer,
      gesture: challenge ? "route" : rubric === "examen" ? v.gesture : "repere",
    },
    { kind: "advice", text: v.explanation, gesture: "repere" },
    { kind: "close", text: v.closing, gesture: "complice" },
  ];
  const transcript = beats.map((b) => b.text).join("\n");
  const parsed = contentSchema.safeParse({
    ...emptyContent(topic, rubric),
    objective: v.objective,
    level,
    claim: v.claim,
    scene:
      scene === "examen"
        ? "Paco face caméra, référence sur fond bleu nuit."
        : scene === "chiffre"
          ? "Valeur, année et périmètre sur fond crème."
          : scenes[scene],
    question: v.question,
    answer: v.answer,
    explanation: v.explanation,
    thumbnail: v.thumbnail,
    transcript,
    subtitles: transcript,
    visuals: v.cue,
    direction: { competency, hook: v.question, cue: v.cue, beats },
    instagram: { caption: v.instagram },
    facebook: v.facebook,
    youtube: v.youtube,
    sources,
  });
  if (!parsed.success)
    throw new AstraTopicError("Script non exploitable par le moteur.");
  const content = parsed.data;
  const [error] = validatePrivateContent(content, day, rubric, now);
  if (error) throw new AstraTopicError(error);
  await audit(o, content, documents, sources, {
    ...context,
    history: prior.slice(0, 30),
  });
  return { content, model };
}
