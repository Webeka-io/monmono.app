import { admin } from "@/lib/server";
import type { Plan } from "@/lib/billing/policy";
import type { Json } from "@/lib/database.types";

// Only the backend's verified entitlement supplies these bounds. There is no
// request parameter that sets a price, a plan, a duration or a clock.
export type Credit = {
  plan: Plan;
  limit: number;
  start?: string | null;
  end?: string | null;
};
export type VoiceBudget = {
  monthly: number;
  daily: number | null;
  base: number;
  perSecond: number;
};

// A euro cent is 10,000 micro-euros. Never parse fractional cents, a
// negative rate, scientific notation, or an empty configured daily cap.
const amount = (text: string | undefined) =>
  text && /^(0|[1-9]\d{0,8})$/.test(text) ? Number(text) : Number.NaN;
export function voiceLimits(
  env: Record<string, string | undefined> = process.env,
) {
  const monthly = amount(env.PACO_VOICE_MONTHLY_BUDGET_CENTS) * 10000;
  const daily =
    env.PACO_VOICE_DAILY_BUDGET_CENTS === undefined
      ? null
      : amount(env.PACO_VOICE_DAILY_BUDGET_CENTS) * 10000;
  return {
    monthly: monthly > 0 ? monthly : null,
    daily: daily && daily > 0 ? daily : null,
  };
}

export function voiceBudget(
  env: Record<string, string | undefined> = process.env,
): VoiceBudget | null {
  const { monthly, daily } = voiceLimits(env);
  const base = amount(env.PACO_VOICE_MAX_BASE_MICROS);
  const perSecond = amount(env.PACO_VOICE_MAX_SECOND_MICROS);
  if (
    monthly === null ||
    (env.PACO_VOICE_DAILY_BUDGET_CENTS !== undefined && daily === null) ||
    !(base >= 0 && perSecond > 0)
  )
    return null;
  return { monthly, daily, base, perSecond };
}

export type VoiceCommand =
  | { action: "read" }
  | { action: "consent"; enabled: boolean }
  | { action: "reserve"; key: string }
  | { action: "connect" | "heartbeat" | "finish"; id: string };

export type VoiceState = {
  remaining: number;
  used: number;
  consent: boolean;
  active: string | null;
  available: boolean;
  maxSeconds: number;
  error?:
    | "busy"
    | "quota"
    | "budget"
    | "consent"
    | "missing"
    | "replay"
    | "ended"
    | "rate"
    | "forbidden";
  session?: {
    id: string;
    seconds: number;
    connected: boolean;
    expiresAt: string;
    ended: boolean;
  };
};

export type VoiceDashboard = {
  monthly: number;
  daily: number | null;
  confirmed: number;
  reserved: number;
  estimated: number;
  available: number;
  seconds: Record<Plan, number>;
  alerts: number[];
  dayAlerts?: number[];
  stopped: boolean;
  incident: boolean;
  failures: number;
  pending: number;
  dayConfirmed: number;
  dayReserved: number;
};

async function ledger<T>(
  user: string,
  action: string,
  input: Json,
): Promise<T> {
  const { data, error } = await admin()
    .rpc("voice_ledger", { p_user: user, p_action: action, p_input: input })
    .abortSignal(AbortSignal.timeout(5000));
  if (error || !data || typeof data !== "object" || Array.isArray(data))
    throw new Error("VOICE_LEDGER");
  return data as T;
}

export function voiceLedger(
  user: string,
  credit: Credit,
  budget: VoiceBudget | null,
  request: VoiceCommand = { action: "read" },
) {
  return ledger<VoiceState>(user, request.action, { credit, budget, request });
}

export function voiceAdmin(
  user: string,
  budget: VoiceBudget | null,
  action: "dashboard" | "stop" | "resume" = "dashboard",
) {
  return ledger<VoiceDashboard>(user, action, { budget });
}

export function voiceExport(user: string) {
  return ledger<{
    consent: boolean;
    consentAt: string | null;
    usage: Array<{
      plan: string;
      start: string | null;
      end: string | null;
      seconds: number;
    }>;
  }>(user, "export", {});
}
