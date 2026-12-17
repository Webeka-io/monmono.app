import { z } from "zod";
import type { Content, Rubric, Source } from "./types";

// Shared by Studio and the app library. Editorial metadata is untrusted text,
// never a URL, a renderer command or a source of approval.
export const plain = (size: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(size)
    .refine(
      (v) =>
        !/[<>@`\p{Cc}\p{Cf}]|https?:|www\.|(?:token|secret|signature)=|(?:authorization|x-paco-key|cookie)\s*:|\b(?:sb_secret_|sk[_-])/iu.test(
          v,
        ),
    );
export const gesture = z.enum([
  "conseil",
  "volant",
  "complice",
  "route",
  "repere",
]);
export const beatSchema = z.strictObject({
  kind: z.enum(["question", "reaction", "answer", "advice", "close"]),
  text: plain(180),
  gesture,
});
export const directionSchema = z.strictObject({
  competency: z.enum(["C1", "C2", "C3", "C4"]),
  hook: plain(100),
  cue: plain(180),
  beats: z.array(beatSchema).min(4).max(5),
});
export const nature = z.enum(["advice", "law", "sanction", "exam"]);
export const figureSchema = z.strictObject({
  value: z.string().regex(/^\d{1,9}(?:[.,]\d{1,2})?$/),
  year: z.int().min(1900).max(2100),
  unit: plain(25),
  scope: plain(60),
});
export const evidenceSchema = z.strictObject({
  nature: nature.optional(),
  statement: plain(400).optional(),
  figure: figureSchema.optional(),
});

function hasMeasurement(text: string, figure: NonNullable<Source["figure"]>) {
  const clean = text
    .replace(/(\d)\s(?=\d{3}\b)/g, "$1")
    .replaceAll(",", ".")
    .toLowerCase();
  const unit = figure.unit.toLowerCase();
  const value = figure.value.replace(",", ".");
  for (const match of clean.matchAll(/\d+(?:\.\d+)?/g)) {
    if (match[0] !== value) continue;
    const tail = clean.slice(match.index + match[0].length).trimStart();
    if (tail.startsWith(unit) && !/^\p{L}/u.test(tail.slice(unit.length)))
      return true;
  }
  return false;
}

export function figureMatches(s: Source, day: string) {
  const f = s.figure;
  if (!f) return false;
  return (
    f.year <= Number(day.slice(0, 4)) &&
    f.scope.length + f.unit.length <= 66 &&
    hasMeasurement(s.excerpt, f) &&
    (f.year === Number(day.slice(0, 4)) || s.excerpt.includes(String(f.year)))
  );
}

// A figure heard in the script or written in a caption needs the same
// value-unit pair, not just two unrelated words in an excerpt.
export function unprovenQuantity(text: string, sources: Source[]) {
  const copy = text.replace(/(\d)\s(?=\d{3}\b)/g, "$1").toLowerCase();
  const pattern =
    /\b(\d+(?:[.,]\d+)?)\s*(%|€|km\/h\b|(?:points?|secondes?|minutes?|heures?|jours?|mois|ans?|euros?|mètres?|kilomètres?|personnes?|victimes?|km|m|h|min)\b)/gu;
  return [...copy.matchAll(pattern)].some(
    ([quantity]) =>
      !sources.some((s) => s.figure && hasMeasurement(quantity, s.figure)),
  );
}

export function evidenceDetailsErrors(c: Content, day: string, rubric: Rubric) {
  const errors: string[] = [];
  for (const s of c.sources) {
    if (s.figure && !figureMatches(s, day))
      errors.push(
        "Vérifie la valeur, l’unité, l’année et le périmètre du chiffre dans l’extrait.",
      );
    if (c.direction && (!s.statement || !s.nature))
      errors.push("Rattache chaque affirmation à son extrait et à sa nature.");
  }
  if (!c.direction) return errors;
  if (
    unprovenQuantity(
      [
        c.transcript,
        c.thumbnail,
        c.instagram.caption,
        c.facebook.title,
        c.facebook.description,
        c.youtube.title,
        c.youtube.description,
      ].join("\n"),
      c.sources,
    )
  )
    errors.push(
      "Documente la valeur, l’année, l’unité et le périmètre de chaque quantité.",
    );
  const beats = c.direction.beats;
  const transcript = beats.map((b) => b.text).join("\n");
  if (
    beats.map((b) => b.kind).join(" ") !==
      (rubric === "defi"
        ? "question reaction answer advice close"
        : "question answer advice close") ||
    beats[0].text !== c.question ||
    !c.question.endsWith("?") ||
    (rubric === "defi" && beats[1].text !== "Minute, je balise !") ||
    beats.at(-3)?.text !== c.answer ||
    beats.at(-2)?.text !== c.explanation ||
    !beats.at(-1)?.text.endsWith("?") ||
    transcript !== c.transcript ||
    transcript !== c.subtitles
  )
    errors.push(
      "Réaligne les plans, les répliques et les sous-titres de cette version.",
    );
  if (!c.sources.length)
    errors.push("Le plan automatisé demande une preuve documentée.");
  if (
    (rubric === "examen" || c.claim === "exam") &&
    !c.sources.some((s) => s.nature === "exam")
  )
    errors.push("Documente le critère d’examen concerné.");
  if (
    c.claim === "law" &&
    !c.sources.some((s) => s.nature === "law" || s.nature === "sanction")
  )
    errors.push("Documente la règle de droit ou la sanction applicable.");
  if (rubric === "chiffre") {
    const f = c.sources[0]?.figure;
    if (
      !f ||
      !c.answer.replace(",", ".").startsWith(f.value.replace(",", ".")) ||
      !hasMeasurement(c.answer, f)
    )
      errors.push(
        "Précise le chiffre et son unité dans la réponse et sa première source.",
      );
  }
  return errors;
}
