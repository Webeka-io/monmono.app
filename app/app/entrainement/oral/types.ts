import type { Theme, Step, Start, Move } from "@/lib/v2/oral-contract";
import type { OralView } from "@/lib/v2/oral";
import type { ModelGrade } from "@/lib/v2/oral-grade";
export const titles = {
  verification: "Vérification",
  securite: "Sécurité routière",
  secours: "Premiers secours",
};
export type MenuData = {
  numbers: string[];
  themes: Theme[];
  sessions: { id: string; updatedAt: string }[];
  reviews: { id: string; label: string }[];
};
export type Reply = {
  session?: OralView;
  aiConfigured?: boolean;
  excerpts?: ModelGrade["recognized"];
  error?: string;
  replayed?: boolean;
};
export type SavedAnswer = { text: string; excerpts?: ModelGrade["recognized"] };
export type Drafts = Partial<Record<Step, SavedAnswer>>;
export type Feedback = NonNullable<OralView["correction"]>;
export type Choice = Omit<Start, "action" | "id">;
export type Moves<M extends Move = Move> = M extends Move
  ? Omit<M, "id" | "revision" | "step">
  : never;
