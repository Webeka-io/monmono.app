import { z } from "zod";
export const steps = ["verification", "securite", "secours"] as const;
const step = z.enum(steps);
export type Step = z.infer<typeof step>;
const mode = z.enum(["revision", "exam"]);
export const themes = {
  interieur: "Vérifications intérieures",
  exterieur: "Vérifications extérieures",
  signalisation: "Feux et signalisation",
  entretien: "Entretien du véhicule",
  securite: "Sécurité des passagers et des usagers",
  alerte: "Alerte et protection",
  secours: "Premiers secours",
};
export type Theme = keyof typeof themes;
const rating = z.enum(["known", "review", "different", "uncertain"]);
export type Rating = z.infer<typeof rating>;
const id = z.uuid();
const base = { id, revision: z.int().positive(), step };
const answerKind = z.enum(["mental", "unknown", "ai"]);
export const oralCommand = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("start"),
    id,
    mode,
    selection: z.enum(["random", "series", "topic", "mistakes"]),
    numero: z
      .string()
      .regex(/^\d{1,2}$/)
      .optional(),
    theme: z.enum(Object.keys(themes) as Theme[]).optional(),
    notion: z.string().max(20).optional(),
  }),
  z.strictObject({ ...base, action: z.literal("hint") }),
  z.strictObject({ ...base, action: z.literal("rephrase") }),
  z.strictObject({
    ...base,
    action: z.literal("answer"),
    kind: answerKind,
    zone: z.int().min(1).max(3).optional(),
    answer: z.string().trim().max(1200).optional(),
  }),
  z.strictObject({ ...base, action: z.literal("rate"), rating }),
  z.strictObject({ ...base, action: z.literal("next") }),
]);
export type OralCommand = z.infer<typeof oralCommand>;
export type Start = Extract<OralCommand, { action: "start" }>;
export type Move = Exclude<OralCommand, Start>;

const entry = z.strictObject({
  step,
  itemId: z.string(),
  hint: z.boolean().default(false),
  rephrase: z.boolean().default(false),
  kind: answerKind.optional(),
  zone: z.int().min(1).max(3).optional(),
  verdict: z
    .enum(["correct", "incomplet", "incorrect", "incertain"])
    .optional(),
  recognized: z.array(z.string()).optional(),
  missing: z.array(z.string()).optional(),
  ranges: z
    .array(
      z.strictObject({
        id: z.string(),
        start: z.int().min(0).max(1200),
        end: z.int().min(1).max(1200),
      }),
    )
    .optional(),
  rating: rating.optional(),
});
export type Entry = z.infer<typeof entry>;
export const oralState = z.strictObject({
  numero: z.string().regex(/^\d{2}$/),
  version: z.string(),
  selection: z.enum(["random", "series", "topic", "mistakes"]),
  mode,
  index: z.int().min(0).max(2),
  phase: z.enum(["question", "correction", "done"]),
  entries: z.array(entry).min(1).max(3),
  lastRequest: z.uuid().optional(),
});
export type OralState = z.infer<typeof oralState>;
