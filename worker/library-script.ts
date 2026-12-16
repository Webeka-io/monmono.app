import {
  catalogue,
  challengeSchema,
  planSchema,
  dossierErrors,
  dossierSchema,
  type Brief,
  type Dossier,
} from "../lib/library/catalogue";
import { z } from "zod";
import { AstraTopicError, checkAstra, requestAstra } from "./astra-client";
import {
  attachSources,
  audit,
  citations,
  citing,
  research,
} from "./astra-sources";
import type { AstraOptions } from "./astra";
import { shotLayout } from "./library-shots";

type Options = Omit<AstraOptions, "rubric" | "seed" | "history"> & {
  brief: Brief;
  seed?: Dossier;
};

const instructor =
  "Écris pour un seul élève. Paco tutoie, observe et aide sans juger. Reste sur l’objectif exact du brief. Respecte chaque plan réalisable dans l’ordre et la durée cible. Un beat par plan, même kind, même geste, recopie à l’identique action, chapitre court (32 caractères) et dernière réplique identique à closing. Une phrase par plan, 180 caractères maximum. Vise au total targetCharacters caractères parlés sur l’ensemble de la vidéo. Ne propose ni chorégraphie libre, ni signature, ni prévision de réussite. Miniature neutre de 48 caractères maximum. Si une correction est demandée, préserve les répliques et les choix inchangés. Change uniquement ce qui est concerné.";
const specifics = {
  defi: "Question immédiate, aucun indice révélé. Respecte ensuite exactement la réaction Minute, je balise ! puis le replay avec l’indice, le conseil et la relance. Deux à trois choix plausibles (trois pour le stop), une seule réponse justifiée, answer est son index à partir de zéro, feedback donne une explication adaptée par choix dans le même ordre.",
  lecon:
    "Une difficulté, des étapes illustrées, une deuxième situation et une synthèse. Au moins trois chapitres.",
  erreur:
    "Une erreur, une hypothèse explicite, un passage corrigé et un objectif concret.",
  examen:
    "Un doute, un cas concret nuancé et un entraînement en examen blanc. Distingue clairement conseils et critères de la grille.",
};
const common = planSchema.extend({ sources: citations });
const challenge = common.extend(challengeSchema.shape);
type Proposal = z.infer<typeof common> | z.infer<typeof challenge>;

export async function generateDossier(
  o: Options,
): Promise<{ dossier: Dossier; model: string }> {
  const { brief, day, now, seed } = o;
  const { format } = brief;
  const context = {
    day,
    brief,
    correction: o.correction ?? "",
    previous: seed
      ? {
          transcript: seed.transcript,
          thumbnail: seed.thumbnail,
          ...(seed.format === "defi"
            ? {
                choices: seed.choices,
                answer: seed.answer,
                feedback: seed.feedback,
              }
            : {}),
        }
      : null,
  };
  await checkAstra(o.env, o.send);
  const { documents } = await research(o, { ...context, reprise: brief });
  const layout = shotLayout(brief);
  const targetCharacters = Math.round(
    (brief.seconds - (format === "defi" ? 8.6 : 4.6)) * 13,
  );
  const next = catalogue
    .filter(
      (b) =>
        b.id !== brief.id &&
        (b.gearbox === "all" || b.gearbox === brief.gearbox),
    )
    .map((b) => [b.id, b.title]);
  const { value, model } = await requestAstra<Proposal>(
    o,
    "script",
    format === "defi" ? challenge : common,
    [instructor, specifics[format], citing].join(" "),
    { ...context, documents, layout, targetCharacters, next },
  );
  if (
    layout.length !== value.beats.length ||
    layout.some(
      (shot, i) =>
        shot.kind !== value.beats[i].kind ||
        shot.gesture !== value.beats[i].gesture ||
        shot.action !== value.beats[i].action,
    )
  )
    throw new AstraTopicError(
      "Le découpage demandé ne correspond pas à la scène disponible.",
    );
  const sources = attachSources(value.sources, documents, day, now);
  const transcript = value.beats.map((b) => b.text).join("\n");
  if (
    transcript.length < targetCharacters * 0.65 ||
    transcript.length > targetCharacters * 1.35
  )
    throw new AstraTopicError(
      "Longueur du script incompatible avec la durée pédagogique visée.",
    );
  const question = value.beats[0].text;
  const parsed = dossierSchema.safeParse({
    ...brief,
    ...value,
    transcript,
    subtitles: transcript,
    hook: question,
    question,
    sources,
  });
  if (!parsed.success)
    throw new AstraTopicError(
      "Script ou choix incompatibles avec le dossier pédagogique.",
    );
  const dossier = parsed.data;
  const [error] = dossierErrors(dossier, day);
  if (error) throw new AstraTopicError(error);
  await audit(o, dossier, documents, sources, context);
  return { dossier, model };
}
