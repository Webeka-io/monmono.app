import { z } from "zod";
import { skills } from "@/lib/catalog";

const text = z.string().min(1);
const url = z.url({ protocol: /^https$/ }).refine((value) => {
  if (!URL.canParse(value)) return false;
  const link = new URL(value);
  return !link.port && !link.username && !link.password;
});
const sources = z.array(url).min(1);
const objective = z.string().regex(/^C[1-4]\.[1-9]$/);
const situation = z.strictObject({
  id: objective,
  titre: text,
  objectif: text,
  situation: text,
  question: text,
  choix: z
    .array(text)
    .length(3)
    .refine((items) => new Set(items).size === 3),
  reponse: z.int().min(0).max(2),
  explication: text,
  avecMonMoniteur: text,
  autoEvaluation: text,
  theme: text,
  skillV1: z.enum(
    Object.keys(skills) as [keyof typeof skills, ...(keyof typeof skills)[]],
  ),
  sources,
  exerciceId: z.string().regex(/^mm-c[1-4]-[1-9]-s[12]$/),
});
export const programmeSchema = z
  .array(
    z.strictObject({
      id: text,
      titre: text,
      objectifs: z.array(situation.extend({ variante: situation })),
    }),
  )
  .length(4)
  .superRefine((blocks, ctx) => {
    const seen = new Set<string>();
    for (const [i, block] of blocks.entries()) {
      if (
        block.id !== "C" + (i + 1) ||
        block.objectifs.length !== [9, 7, 9, 7][i]
      )
        ctx.addIssue({
          code: "custom",
          message: "Grille incohérente " + block.id,
        });
      for (const [j, first] of block.objectifs.entries()) {
        for (const [k, item] of [first, first.variante].entries()) {
          if (
            item.id !== block.id + "." + (j + 1) ||
            item.exerciceId !==
              "mm-c" + (i + 1) + "-" + (j + 1) + "-s" + (k + 1) ||
            item.theme !== first.theme ||
            item.skillV1 !== first.skillV1 ||
            seen.has(item.situation)
          )
            ctx.addIssue({
              code: "custom",
              message: "Situation incohérente " + item.exerciceId,
            });
          seen.add(item.situation);
        }
      }
    }
  });
const type = z.enum(["VI", "VE"]);
const numero = z.string().regex(/^\d{2}$/);
const vehiculeId = z.string().regex(/^v[ie]-\d\d$/);
const secoursId = z.string().regex(/^ps-\d\d$/);
const serie = z.strictObject({
  numero,
  page: z.int().min(2).max(39),
  type,
  verification: text,
  securite: text,
  secours: text,
  renvoi: z
    .strictObject({
      verification: numero.optional(),
      securite: numero.optional(),
      secours: numero.optional(),
    })
    .nullable(),
  vehiculeId,
  secoursId,
});
const secours = z.strictObject({
  id: secoursId,
  numeros: z.array(numero).min(1),
  question: text,
  attendus: z.array(text).min(1),
  vigilance: text.nullable(),
  sources,
});
const vehicule = secours.extend({
  id: vehiculeId,
  verification: text,
  repere: text,
  type,
});
const vehicleRedirects: Record<string, string> = { "09": "11", "41": "43" };
const aidRedirects: Record<string, string> = {
  "11": "12",
  "18": "19",
  "59": "60",
  "76": "77",
  "97": "98",
};
export const oralSchema = z
  .strictObject({
    banque: text,
    origine: url,
    mode: text,
    prealable: text,
    series: z.array(serie).length(100),
    vehicule: z.array(vehicule).length(63),
    secours: z.array(secours).length(33),
  })
  .superRefine(({ series, vehicule, secours }, ctx) => {
    function issue(id: string) {
      ctx.addIssue({
        code: "custom",
        message: "Relation orale incohérente " + id,
      });
    }
    const byNo = new Map(series.map((s) => [s.numero, s]));
    for (const [i, s] of series.entries()) {
      const n = s.numero;
      if (
        n !== String((i + 1) % 100).padStart(2, "0") ||
        s.type !== (i % 2 ? "VE" : "VI") ||
        s.type !== vehicule.find((v) => v.id === s.vehiculeId)?.type ||
        !secours.some((a) => a.id === s.secoursId)
      )
        issue(n);
      const v = vehicleRedirects[n],
        a = aidRedirects[n];
      if (
        !!s.renvoi !== !!(v || a) ||
        s.renvoi?.verification !== v ||
        s.renvoi?.securite !== v ||
        s.renvoi?.secours !== a ||
        (v && byNo.get(v)?.vehiculeId !== s.vehiculeId) ||
        (a && byNo.get(a)?.secoursId !== s.secoursId)
      )
        issue(n);
    }
    const seen = new Set<string>();
    for (const item of [...vehicule, ...secours]) {
      const numbers = series
        .filter((s) => s.vehiculeId === item.id || s.secoursId === item.id)
        .map((s) => s.numero);
      if (seen.has(item.id) || numbers.join() !== item.numeros.join())
        issue(item.id);
      seen.add(item.id);
    }
  });
const manoeuvre = z.strictObject({
  id: text,
  objectifId: objective,
  titre: text,
  question: text,
  observation: text,
  avecMonMoniteur: text,
  source: url,
});
const repere = z.strictObject({
  id: text,
  question: text,
  reponse: text,
  sources,
});
export const examenSchema = z.strictObject({
  manoeuvres: z.array(manoeuvre).length(7),
  reperes: z.array(repere).length(8),
});
export const itemSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("situation"), data: situation }),
  z.strictObject({ kind: z.literal("serie"), data: serie }),
  z.strictObject({ kind: z.literal("vehicule"), data: vehicule }),
  z.strictObject({ kind: z.literal("secours"), data: secours }),
  z.strictObject({ kind: z.literal("manoeuvre"), data: manoeuvre }),
  z.strictObject({ kind: z.literal("repere"), data: repere }),
]);
export type Item = z.infer<typeof itemSchema>;
export type Situation = z.infer<typeof situation>;
export const manifestSchema = z.strictObject({
  version: text,
  reviews: z
    .array(
      z.strictObject({
        checkedAt: z.iso.date(),
        // Les empreintes approuvées sont inscrites explicitement après relecture du fond.
        approved: z.record(text, z.string().regex(/^[a-f0-9]{64}$/)),
      }),
    )
    .min(1),
  held: z.record(
    text,
    z.strictObject({ status: z.enum(["pending", "correction"]), reason: text }),
  ),
});
