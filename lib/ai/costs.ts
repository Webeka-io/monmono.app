import { isVoiceReply } from "./reply-totals";
import { generationId } from "./ledger-proof";
import { AsyncLocalStorage } from "node:async_hooks";
import { z } from "zod";
import { billingScope, legacySchema, type Plan } from "@/lib/billing/policy";
import type { Json } from "@/lib/database.types";
import type { AICost, StressRates } from "@/lib/profit/contracts";
import { ProviderIssue } from "./issues";
import { gatewayRoute, gatewayScope } from "./gateway";
import { euroMicros, publicRate } from "./ledger-rates";
import type { LedgerStep } from "./ledger-contracts";

export { generationId };

export type Operation = {
  id: string;
  userId: string;
  plan: Plan;
  tier: Plan | "trial";
  feature: string;
  session?: string;
  replyBudget?: { monthly: number; daily: number | null };
  // Only the server receives this prepaid, single-use dispatch ticket.
  replyReservation?: string;
};
type Context = { usage: Operation; outstanding: Set<string> };
const active = new AsyncLocalStorage<Context>();

// The quota and billable attempt have separate outcomes. On a thrown error,
// reject unfinished educational results without releasing any financial hold.
export function withUsageBudget<T>(usage: Operation, fn: () => Promise<T>) {
  const outstanding = new Set<string>();
  return active.run({ usage, outstanding }, async () => {
    try {
      return await fn();
    } catch (error) {
      // SQL can cancel only a ticket never activated by the SDK. It refuses to
      // clear a hold after a dispatch or if the network outcome is unknown.
      if (usage.replyReservation)
        await costAction("reply_cancel", {
          id: usage.replyReservation,
          operation: usage.id,
          user: usage.userId,
        }).catch(() => null);
      await Promise.allSettled([...outstanding].map((id) => result(id, false)));
      throw error;
    }
  });
}
function micros(s?: string) {
  return s && /^[1-9]\d{0,7}$/.test(s) ? Number(s) * 10000 : 0;
}
export function monthlyCaps(
  env: Record<string, string | undefined> = process.env,
) {
  return {
    global: micros(env.PACO_AI_GLOBAL_MONTHLY_CENTS),
    text: micros(env.PACO_AI_TEXT_MONTHLY_CENTS),
    audio: micros(env.PACO_AI_TRANSCRIPTION_MONTHLY_CENTS),
    voice: micros(env.PACO_VOICE_MONTHLY_BUDGET_CENTS),
  };
}
export async function costAction(
  action: string,
  payload: Record<string, Json>,
  contract = false,
) {
  const mode = billingScope();
  if (!mode) throw new ProviderIssue("configuration");
  const { admin } = await import("@/lib/server");
  const { data, error } = await admin()
    .rpc(contract ? "contract_action" : "paco_gateway_action", {
      p_mode: mode,
      p_action: action,
      p_input: contract
        ? payload
        : {
            ...payload,
            caps: monthlyCaps(),
            // Reporting and the admin dashboard must still work when generation
            // is stopped. This placeholder can never be used for a reservation.
            scope: gatewayScope() ?? "disabled",
          },
    })
    .abortSignal(
      AbortSignal.timeout(
        ["bind", "settle", "result"].includes(action) ? 1200 : 6000,
      ),
    );
  if (error || data == null) throw new ProviderIssue("budget");
  return data;
}

// Reject malformed or repeated pages instead of displaying spurious free AI.
// Extra typed detail fields come from the versioned internal SQL projection.
const amount = z.int().nonnegative();
const reportPage = z
  .array(
    z
      .looseObject({
        id: z.uuid(),
        at: z.iso.datetime({ offset: true }),
        plan: z.enum(["free", "pilot", "premium"]),
        feature: z.enum(["chat", "analysis", "oral", "transcribe", "voice"]),
        state: z.enum(["actual", "estimated", "incomplete"]),
        micros: amount.nullable(),
        provision: amount,
        estimated: amount.nullable(),
        actual: amount.nullable(),
        pending: amount,
      })
      .refine(
        (row) =>
          row.micros === (row.actual ?? row.estimated) &&
          (row.state === "incomplete" ||
            (row.state === "estimated"
              ? row.estimated !== null
              : row.actual !== null)),
      ),
  )
  .max(1000);

export async function reportAI(
  from: string,
  to: string,
  user: string,
  maximum = Number.POSITIVE_INFINITY,
): Promise<AICost[]> {
  const rows: AICost[] = [];
  const seen = new Set<string>();
  for (let offset = 0; ; offset += 1000) {
    const page = reportPage.parse(
      await costAction("report", { from, to, offset, user }),
    );
    if (rows.length + page.length > maximum) throw new ProviderIssue("budget");
    for (const row of page) {
      if (seen.has(row.id)) throw new ProviderIssue("provider");
      seen.add(row.id);
      // Retain the dashboard's voice feature. The dedicated spending report
      // separates replies by their server-owned operation/session UUID.
      rows.push(isVoiceReply(row) ? { ...row, sessionSeconds: 0 } : row);
    }
    if (page.length < 1000) return rows;
  }
}
export async function coverageAI(user: string) {
  const date = z.iso.datetime({ offset: true }).nullable();
  return z
    .object({
      costCoverageStart: date,
      lastReconciliation: date,
      missing: z.int().nonnegative(),
    })
    .parse(await costAction("coverage", { user }));
}

export async function stressRates(): Promise<StressRates> {
  const c = monthlyCaps();
  const caps = {
    textCap: c.text,
    audioCap: c.audio,
    voiceCap: c.voice,
    globalCap: c.global,
  };
  if (!gatewayScope()) return caps;
  try {
    const rates = z
      .array(z.unknown())
      .parse(await costAction("rates", {}))
      .map(publicRate);
    // SQL supplies a single effective tariff per scope/model/step. The stress
    // scenario uses the maximum permitted hold per step, once per turn.
    const max = (step: LedgerStep, model: string | undefined) => {
      const rate = rates.find((r) => r.step === step && r.model === model);
      return rate && euroMicros(rate.maxUsd, rate.fx, true);
    };
    const chat = max("text", process.env.PACO_CHAT_MODEL);
    const analysis = max("text", process.env.PACO_ANALYSIS_MODEL);
    const audio = max("transcription", process.env.PACO_TRANSCRIPTION_MODEL);
    const voice = max("speech", process.env.PACO_SPEECH_MODEL);
    return {
      ...caps,
      chat,
      analysis,
      audio,
      // claimTurn enforces at least 3 seconds between successive turns.
      voice: chat && audio && voice ? 20 * (chat + audio + voice) : undefined,
    };
  } catch {
    // An unpriced scenario cannot establish a safe maximum expense.
    return caps;
  }
}
const closed: {
  text: boolean;
  audio: boolean;
  voice: boolean;
  reply?: boolean;
} = { text: false, audio: false, voice: false };
export async function availability() {
  const c = monthlyCaps();
  if (legacySchema() || !billingScope() || !gatewayScope() || !c.global)
    return closed;
  const text = gatewayRoute("chat").ok;
  const analysis = gatewayRoute("analysis").ok;
  const audio = gatewayRoute("transcription").ok;
  const reply = gatewayRoute("reply").ok;
  if (!text && !analysis && !audio && !reply) return closed;
  const status = await costAction("available", {}).catch(() => null);
  const flags = z
    .object({
      text: z.boolean(),
      audio: z.boolean(),
      voice: z.boolean(),
      reply: z.boolean().optional(),
    })
    .safeParse(status);
  if (!flags.success) return closed;
  return {
    ...(reply && { reply: !!c.voice && !!flags.data.reply }),
    text: !!c.text && flags.data.text && (text || analysis),
    audio: !!c.audio && flags.data.audio && audio,
    voice:
      !!c.voice &&
      flags.data.voice &&
      text &&
      audio &&
      gatewayRoute("speech").ok,
  };
}

type Provision = {
  step: LedgerStep;
  model: string;
  provider: string;
  wallet: string;
  serviceTier?: string;
  maxInput?: number;
  maxOutput?: number;
  durationMs?: number;
  characters?: number;
  tools?: number;
  attempt?: number;
};
const ticket = z.object({ ok: z.literal(true), id: z.uuid() });
const limits: Record<string, number> = {
  voice: 120,
  oral: 700,
  analysis: 1400,
  chat: 450,
};
const within = (value: number | undefined, max: number) =>
  value !== undefined &&
  Number.isSafeInteger(value) &&
  value >= 1 &&
  value <= max;

export async function provision(input: Provision): Promise<string> {
  const current = active.getStore();
  if (!current || legacySchema()) throw new ProviderIssue("budget");
  const use = current.usage;
  const voice = use.feature === "voice";
  const { step, model, maxInput, maxOutput, durationMs, characters } = input;
  const reply = voice && !!use.replyBudget;
  const task = reply
    ? "reply"
    : step === "text"
      ? use.feature === "analysis" || use.feature === "oral"
        ? "analysis"
        : "chat"
      : step;
  const route = gatewayRoute(task);
  const bucket = voice ? "voice" : step === "text" ? "text" : "audio";
  const caps = monthlyCaps();
  if (
    !route.ok ||
    route.scope !== input.wallet ||
    route.scope !== gatewayScope() ||
    route.model !== model ||
    route.provider !== input.provider ||
    route.serviceTier !== (input.serviceTier ?? "standard") ||
    (input.tools ?? 0) !== 0 ||
    (input.attempt ?? 1) !== 1 ||
    !caps.global ||
    !caps[bucket] ||
    !z.uuid().safeParse(use.id).success ||
    !z.uuid().safeParse(use.userId).success ||
    (voice && !z.uuid().safeParse(use.session).success) ||
    (reply &&
      (step !== "speech" ||
        use.id !== use.session ||
        !z.uuid().safeParse(use.replyReservation).success)) ||
    (step === "speech" && (!voice || !within(characters, reply ? 300 : 240))) ||
    (step === "transcription" &&
      ((!voice && use.feature !== "transcribe") ||
        !within(durationMs, voice ? 15000 : 90000))) ||
    (step === "text" &&
      (!within(maxInput, 65536) || !within(maxOutput, limits[use.feature])))
  )
    throw new ProviderIssue("budget");

  // The SQL claim for a reply already reserved both individual limits and
  // all financial caps atomically. Redeem it once, never reserve a second time.
  const value = await costAction(reply ? "reply_dispatch" : "reserve", {
    user: use.userId,
    operation: use.id,
    tier: use.tier,
    feature: use.feature,
    bucket,
    step,
    attempt: 1,
    model,
    serviceTier: route.serviceTier,
    ...(voice && { session: use.session! }),
    ...(reply && { id: use.replyReservation! }),
    ...(step === "text" && { maxInput: maxInput!, maxOutput: maxOutput! }),
    ...(step === "transcription" && { durationMs: durationMs! }),
    ...(step === "speech" && { characters: characters! }),
  });
  // A replay of this operation may return its original id with ok=false.
  // Never send another model request, including after a lost SQL response.
  const reserved = ticket.safeParse(value);
  if (!reserved.success || (reply && reserved.data.id !== use.replyReservation))
    throw new ProviderIssue("budget");
  current.outstanding.add(reserved.data.id);
  return reserved.data.id;
}

const metric = z.int().min(0).max(10_000_000);
const metadata = z.object({
  generationId: generationId.optional(),
  input: metric.optional(),
  output: metric.optional(),
  cached: metric.optional(),
  reasoning: metric.optional(),
  credits: metric.optional(),
  tools: metric.optional(),
  billedMs: metric.optional(),
  characters: metric.optional(),
  provider: z
    .string()
    .regex(/^[A-Za-z0-9._-]{1,64}$/)
    .optional(),
  servedModel: z
    .string()
    .regex(/^[A-Za-z0-9_./:-]{1,128}$/)
    .optional(),
  byok: z.boolean().optional(),
});

// Retry idempotent writes only. The durable SQL reservation is itself the
// recovery queue. Binding is independent from usage, parsing and validation.
async function record(
  action: "bind" | "settle" | "result",
  id: string,
  data: Record<string, Json>,
) {
  if (!z.uuid().safeParse(id).success || !gatewayScope())
    throw new ProviderIssue("budget");
  for (let attempt = 0; attempt < 2; attempt++) {
    const saved = ticket.safeParse(
      await costAction(action, { id, ...data }).catch(() => null),
    );
    if (saved.success && saved.data.id === id) return;
  }
  throw new ProviderIssue("budget");
}
export function bind(id: string, generation: string) {
  return record("bind", id, { generationId: generationId.parse(generation) });
}
type Metrics = {
  status: "ok" | "failed" | "aborted" | "not_sent";
  input?: number;
  output?: number;
  cached?: number;
  reasoning?: number;
  durationMs?: number;
  characters?: number;
  credits?: number;
  generationId?: string;
  actualModel?: string;
  provider?: string;
  serviceTier?: string;
  tools?: number;
  byok?: boolean;
};
export async function settle(id: string, metrics: Metrics) {
  const technical = {
    ok: "success",
    failed: "failed",
    aborted: "aborted",
    not_sent: "unsent",
  } as const;
  const parsed = metadata.safeParse({
    ...metrics,
    servedModel: metrics.actualModel,
    billedMs: metrics.durationMs,
  });
  // Missing or malformed metrics never clear the maximum hold. A generation
  // ID, even on failure, proves that this is not an unsent request.
  const proof = generationId.safeParse(metrics.generationId);
  const uncertain =
    !parsed.success ||
    (metrics.status === "not_sent" && proof.success) ||
    (metrics.serviceTier !== undefined && metrics.serviceTier !== "standard");
  await record("settle", id, {
    technical: uncertain ? "unknown" : technical[metrics.status],
    ...(parsed.success
      ? parsed.data
      : proof.success
        ? { generationId: proof.data }
        : {}),
  });
}
export async function result(id: string, accepted: boolean) {
  await record("result", id, { outcome: accepted ? "accepted" : "rejected" });
  active.getStore()?.outstanding.delete(id);
}
