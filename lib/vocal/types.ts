import { z } from "zod";
export const targetSchema = z.discriminatedUnion("mode", [
  z.strictObject({ mode: z.literal("question") }),
  z.strictObject({ mode: z.literal("debrief") }),
  z.strictObject({ mode: z.literal("exam") }),
  z.strictObject({
    mode: z.literal("exercise"),
    attemptId: z.uuid(),
    id: z.string().min(1).max(96),
    version: z.int().positive(),
  }),
  z.strictObject({
    mode: z.literal("video"),
    part: z.enum(["master", "correction"]),
    id: z.string().min(1).max(96),
    version: z.uuid(),
    ms: z.int().nonnegative().max(180000),
  }),
]);
export type Target = z.infer<typeof targetSchema>;
export type VoiceCard = {
  question: string;
  answer: string;
  source: string;
  url: string;
};
export type VoiceContext = {
  goal?: string;
  gearbox?: "auto" | "manual";
  topic?: string;
  passage?: string;
  cards?: VoiceCard[];
};
export type VoiceInfo = {
  limit?: number;
  mode: "off" | "mock" | "test" | "live";
  plan: "free" | "pilot" | "premium";
  label: string;
  remaining: number;
  maxSeconds: number;
  renewal: string | null;
  consent: boolean;
  available: boolean;
  message?: string;
  offer: boolean;
  ai: boolean;
};
export type VoiceStart = {
  id: string;
  seconds: number;
  context: VoiceContext;
  token?: string;
  mode: "mock" | "test" | "live";
};
