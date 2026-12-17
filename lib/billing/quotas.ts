import type { Plan } from "./policy";

export const quotaVersion = "launch-2" as const;
export type Resource = "chat" | "analysis" | "transcribe";
export type Balance = {
  limit: number;
  used: number;
  remaining: number;
  resetAt: string | null;
};
export type QuotaState = {
  configured?: boolean;
  day: Balance | null;
  month: Balance | null;
  lifetime: Balance | null;
  remaining: number;
  resetAt: string | null;
  warning: boolean;
  enabled: boolean;
};
export type QuotaSummary = Record<Resource, QuotaState> & {
  version: typeof quotaVersion;
  plan: Plan;
};
type Env = Record<string, string | undefined>;

// A malformed field closes only its own resource. The old V1 *daily*
// settings do not override V2, even if they are still deployed.
export function quotaRules(plan: Plan, env: Env = process.env) {
  function read(name: string, initial: number, max = 10000) {
    const value = env[name];
    if (value === undefined) return initial;
    return /^(0|[1-9]\d{0,4})$/.test(value) && Number(value) <= max
      ? Number(value)
      : 0;
  }
  const free = plan === "free";
  return {
    chat: free
      ? {
          day: read("PACO_V2_FREE_CHAT_DAY", 3),
          month: read("PACO_V2_FREE_CHAT_MONTH", 30),
        }
      : {
          day: read("PACO_V2_PREMIUM_CHAT_DAY", 30),
          month: read("PACO_V2_PREMIUM_CHAT_MONTH", 300),
        },
    analysis: {
      month: free
        ? read("PACO_V2_FREE_ANALYSIS_MONTH", 2)
        : read("PACO_V2_PREMIUM_ANALYSIS_MONTH", 30),
    },
    transcribe: free
      ? {
          day: null,
          month: null,
          lifetime: read("PACO_V2_FREE_TRANSCRIBE_LIFETIME", 1, 1),
        }
      : {
          day: read("PACO_V2_PREMIUM_TRANSCRIBE_DAY", 10),
          month: read("PACO_V2_PREMIUM_TRANSCRIBE_MONTH", 30),
          lifetime: null,
        },
    perMinute: read("PACO_RATE_PER_MINUTE", 5, 60),
  };
}
