import { z } from "zod";
import type { Content, Rubric } from "./types";
import {
  directionSchema,
  evidenceDetailsErrors,
  evidenceSchema,
} from "./evidence";

// Drafts may be incomplete. The stricter checks below run on approval,
// scheduling, and again against the actual Paris publication date.
export const editorialText = (size: number) =>
  z
    .string()
    .max(size)
    .refine(
      (value) => !/[\p{Cc}]/u.test(value.replace(/[\n\r\t]/g, "")),
      "Caractère de contrôle interdit.",
    )
    .refine(
      (value) =>
        !/(?:[?&](?:token|receipt_token|x-amz-signature|access_token)=|\b(?:authorization|cookie|x-paco-key)\s*:|\/storage\/v1\/object\/sign\/|\b(?:sb_secret_|sk_live_))/i.test(
          value,
        ),
      "Ne copie pas de lien privé ni de secret dans l’épisode.",
    );
const text = editorialText;
const date = z.union([z.literal(""), z.iso.date()]);
const entry = z.strictObject({
  ...evidenceSchema.shape,
  url: text(1024),
  article: text(240),
  excerpt: text(3000),
  context: text(1200),
  reviewer: text(120),
  checkedOn: date,
  effectiveFrom: date,
  validUntil: date,
  status: z.enum(["pending", "verified", "disputed"]),
});

export const contentSchema = z.strictObject({
  direction: directionSchema.optional(),
  topic: text(300),
  objective: text(800),
  level: text(120),
  question: text(600),
  answer: text(1000),
  explanation: text(2200),
  scene: text(3000),
  transcript: text(6000),
  visuals: text(2000),
  subtitles: text(12000),
  voice: text(200),
  music: text(300),
  thumbnail: text(400),
  hashtags: text(500),
  claim: z.enum(["advice", "law", "exam"]),
  rights: z.enum(["pending", "cleared", "denied"]),
  rightsUntil: date,
  sources: z.array(entry).max(12),
  instagram: z.strictObject({ caption: text(5000) }),
  facebook: z.strictObject({ title: text(500), description: text(10000) }),
  youtube: z.strictObject({
    title: text(500),
    description: text(10000),
    made_for_kids: z.boolean().nullable(),
    contains_synthetic_media: z.boolean().nullable(),
  }),
});

export function emptyContent(topic: string, rubric: Rubric): Content {
  return {
    topic: topic.trim(),
    objective: "",
    level: "Tous niveaux",
    question: "",
    answer: "",
    explanation: "",
    scene: "",
    transcript: "",
    visuals: "",
    subtitles: "",
    voice: "Mon Mono - Paco",
    music: "",
    thumbnail: "",
    hashtags: "#MonMono #PermisB",
    claim: rubric === "examen" ? "exam" : "advice",
    rights: "pending",
    rightsUntil: "",
    sources: [],
    instagram: { caption: "" },
    facebook: { title: "", description: "" },
    youtube: {
      title: "",
      description: "",
      made_for_kids: null,
      contains_synthetic_media: null,
    },
  };
}

export function captionWithTags(text: string, hashtags: string): string {
  return [text.trim(), hashtags.trim()].filter(Boolean).join("\n\n");
}

const domains = new Set([
  "legifrance.gouv.fr",
  "service-public.fr",
  "service-public.gouv.fr",
  "securite-routiere.gouv.fr",
  "interieur.gouv.fr",
  "onisr.securite-routiere.gouv.fr",
  "ecologie.gouv.fr",
  "insee.fr",
  "data.gouv.fr",
]);

export function officialSource(value: string) {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.port &&
      !url.search &&
      domains.has(url.hostname.replace(/^www\./, "")) &&
      url.pathname.length > 1
    );
  } catch {
    return false;
  }
}

const readable = (s: string) => s.replace(/[\s\p{Cf}]/gu, "");
export function normalized(s: string) {
  return s
    .normalize("NFKD")
    .toLowerCase()
    .replace(/\p{M}|\p{Cf}/gu, "")
    .replace(/[^a-z0-9€]+/g, " ")
    .trim();
}

function checkText(c: Content, errors: string[]) {
  const title = c.youtube.title;
  const ig = captionWithTags(c.instagram.caption, c.hashtags);
  const fb = captionWithTags(c.facebook.description, c.hashtags);
  const yt = captionWithTags(c.youtube.description, c.hashtags);
  if (!readable(c.instagram.caption) || [...ig].length > 2200)
    errors.push(
      "Instagram · Ajoute une légende de 2 200 caractères maximum, hashtags compris.",
    );
  if (!readable(c.facebook.title) || [...c.facebook.title].length > 255)
    errors.push("Facebook · Le titre doit comporter 1 à 255 caractères.");
  if (!readable(c.facebook.description) || [...fb].length > 5000)
    errors.push(
      "Facebook · Ajoute une description de 5 000 caractères maximum, hashtags compris.",
    );
  if (!readable(title) || [...title].length > 100 || /[<>]/.test(title))
    errors.push(
      "YouTube · Saisis un titre de 1 à 100 caractères, sans chevrons.",
    );
  if (
    !readable(c.youtube.description) ||
    new TextEncoder().encode(yt).length > 5000 ||
    /[<>]/.test(yt)
  )
    errors.push(
      "YouTube · Ajoute une description sans chevrons de 5 000 octets maximum, hashtags compris.",
    );
  if (
    c.youtube.made_for_kids === null ||
    c.youtube.contains_synthetic_media === null
  )
    errors.push(
      "YouTube · Précise le public enfant et la présence de contenu synthétique.",
    );
  if (
    c.hashtags.trim() &&
    !c.hashtags
      .trim()
      .split(/\s+/)
      .every((tag) => /^#[\p{L}\p{M}\p{N}_]+$/u.test(tag))
  )
    errors.push(
      "Sépare les hashtags par des espaces et commence chacun par #.",
    );
  if ((ig.match(/#[\p{L}\p{N}_]+/gu)?.length ?? 0) > 5)
    errors.push("Instagram · Garde au maximum cinq hashtags.");
}

const sanction =
  /\b(?:amendes?|contraventions?|sanctions?|retrait|suspension|verbalise|euros?)\b|€/;
const penalite =
  /\b(?:(?:retrait|retraits|perdre|perte|perds|reduction|retire|enleve)\b.{0,30}\bpoints?|points? (?:en moins|retires?|perdus?))\b/;
const elimination = /\beliminatoire|\b(?:recal[eé]|echec automatique)\b/;
const regulation =
  /\b(?:tu dois|vous devez|il faut|obligatoire|obligation|est interdit|interdiction|interdit de|autorise|reglementaire|prioritaire|priorite a droite|a la priorite|passe en premier|stationnement interdit|doit ceder|oblige|permis probatoire|code de la route|art(?:icle)? [rl]? ?\d+|km h|limitation|feu rouge|ceder le passage|c[eè]de le passage|bareme|points? (?:requis|minimum))\b/;
const sourceRequired = [sanction, penalite, elimination, regulation];

export function needsSource(c: Content, rubric: Rubric) {
  const copy = normalized(publicText(c));
  return (
    c.claim !== "advice" ||
    rubric !== "defi" ||
    /\d+\s*(?:points?\b|km h\b)/.test(copy) ||
    sourceRequired.some((rule) => rule.test(copy))
  );
}

function publicText(c: Content) {
  return [
    c.topic,
    c.question,
    c.answer,
    c.explanation,
    c.visuals,
    c.transcript,
    c.subtitles,
    c.thumbnail,
    c.instagram.caption,
    c.facebook.title,
    c.facebook.description,
    c.youtube.title,
    c.youtube.description,
    c.hashtags,
  ].join("\n");
}

export function validateContent(
  content: Content,
  day: string,
  rubric: Rubric,
  now = new Date(),
  // Only after separately verifying the administrator’s exact, recorded review.
  attested = false,
): string[] {
  return contentErrors(
    content,
    day,
    rubric,
    now,
    attested ? "attested" : "manual",
  );
}

export function validatePrivateContent(
  content: Content,
  day: string,
  rubric: Rubric,
  now = new Date(),
): string[] {
  return contentErrors(content, day, rubric, now, "private");
}

function contentErrors(
  content: Content,
  day: string,
  rubric: Rubric,
  now: Date,
  mode: "manual" | "private" | "attested",
): string[] {
  const parsed = contentSchema.safeParse(content);
  if (!parsed.success)
    return [
      "Format de la version invalide. Vérifie les champs, les longueurs et les dates.",
    ];
  if (!z.iso.date().safeParse(day).success)
    return ["Choisis une date de diffusion valide."];
  const c = parsed.data;
  const errors: string[] = [];
  if (![c.topic, c.question, c.answer, c.explanation, c.scene].every(readable))
    errors.push(
      "Complète le sujet, la question, la réponse, l’explication et le plan de scène.",
    );
  if (c.rights === "denied" || (mode === "manual" && c.rights !== "cleared"))
    errors.push("Confirme les droits de la voix, des images et de la musique.");
  if (c.rightsUntil && c.rightsUntil < day)
    errors.push("Droits expirés à la date retenue.");
  checkText(c, errors);
  const copy = normalized(publicText(c));
  if (mode !== "private" && /\bsimulation locale\b/.test(copy))
    errors.push("Cette simulation locale ne peut pas être diffusée.");
  if (/\bt(?:u)? as vu le piege\b/.test(copy + " " + normalized(c.scene)))
    errors.push(
      "Supprime l’ancienne réplique sur le piège du texte, du son et des sous-titres.",
    );
  if (rubric === "defi" && c.transcript.trim()) {
    const opening = normalized(c.question + " Minute, je balise !");
    if (!normalized(c.transcript).startsWith(opening))
      errors.push(
        "Dans le Défi, enchaîne la question et « Minute, je balise ! » directement.",
      );
  }

  if (needsSource(c, rubric) && !c.sources.length)
    errors.push("Ajoute une source officielle vérifiée pour ce cas.");
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Paris",
  }).format(now);
  c.sources.forEach((s, i) => {
    const label = "Source " + (i + 1) + " · ";
    if (!officialSource(s.url))
      errors.push(
        label + "Lien HTTPS direct vers un document officiel français requis.",
      );
    if (
      s.status === "disputed" ||
      (mode === "manual" &&
        (s.status !== "verified" || !readable(s.reviewer))) ||
      ![s.article, s.excerpt, s.context].every(readable)
    )
      errors.push(
        label +
          "Vérifie l’article, l’extrait, le cas précis, l’auteur et toute contradiction.",
      );
    if (
      !s.checkedOn ||
      !s.effectiveFrom ||
      s.checkedOn > today ||
      s.checkedOn > day ||
      s.effectiveFrom > day ||
      (s.validUntil && s.validUntil < day)
    )
      errors.push(
        label +
          "Recontrôle les dates de consultation, d’effet et de validité pour ce jour.",
      );
  });
  errors.push(
    ...evidenceErrors(c, rubric),
    ...evidenceDetailsErrors(c, day, rubric),
  );
  return [...new Set(errors)];
}

// Titles and URLs alone do not substantiate any numerical or punitive claim.
export function evidenceErrors(c: Content, rubric: Rubric) {
  const errors: string[] = [];
  const copy = normalized(publicText(c));
  const verbatim = c.sources.map((s) => s.excerpt).join("\n");
  const evidence = normalized(verbatim);
  // Accept French non-breaking group separators without joining figures
  // across lines or independently sourced excerpts.
  const ungroup = (s: string) =>
    s.replace(/(\d)[ \u00a0\u202f](?=\d{3}\b)/g, "$1");
  if (c.sources.length) {
    for (const rule of [sanction, penalite, elimination]) {
      if (rule.test(copy) && !rule.test(evidence))
        errors.push(
          "Une sanction, un retrait de points ou une erreur éliminatoire exige un extrait explicite.",
        );
    }
    const units: Record<string, string> = {
      euro: "€",
      euros: "€",
      points: "point",
      minutes: "min",
      minute: "min",
      heures: "h",
      heure: "h",
      ans: "an",
    };
    const quantities = (text: string) =>
      [
        ...ungroup(text)
          .toLowerCase()
          .matchAll(
            /\b(\d+(?:[,.]\d+)?)\s*(euros?\b|€|points?\b|km\s*\/\s*h\b|minutes?\b|min\b|heures?\b|h\b|ans?\b|%)/gu,
          ),
      ].map(
        ([, number, unit]) =>
          number.replace(",", ".") +
          " " +
          (units[unit] ?? unit.replace(/\s/g, "")),
      );
    const amounts = quantities(verbatim);
    if (quantities(publicText(c)).some((q) => !amounts.includes(q)))
      errors.push("Une valeur chiffrée n’est pas confirmée par les extraits.");
  }
  if (rubric === "chiffre") {
    const numbers = (s: string): string[] =>
      ungroup(s)
        .replaceAll(",", ".")
        .match(/\d+(?:\.\d+)?/g) ?? [];
    const value = numbers(c.answer)[0];
    if (!value || !numbers(verbatim).includes(value))
      errors.push(
        "Le chiffre de la réponse doit apparaître dans un extrait officiel.",
      );
  }
  return [...new Set(errors)];
}
