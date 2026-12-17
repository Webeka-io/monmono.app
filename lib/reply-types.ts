import type { Plan } from "./billing/policy";

// No audio, storage key, provider reference or student identifier in history.
export type ReplyVoices = Record<
  string,
  "available" | "ready" | "session" | "cached" | "quota"
>;
export type ReplyBalance = {
  tier: Plan;
  start: string | null;
  end: string | null;
  count: number;
  characters: number;
  countLimit: number;
  characterLimit: number;
};
