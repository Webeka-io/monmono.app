import { AsyncLocalStorage } from "node:async_hooks";
import { z } from "zod";
import { billingScope, type Plan } from "@/lib/billing/policy";
import type { Json } from "@/lib/database.types";
import type { AICost, StressRates } from "@/lib/profit/contracts";
import { ProviderIssue } from "./issues";

export type Operation = {
  id: string;
  userId: string;
  plan: Plan;
  tier: Plan | "trial";
  feature: string;
};
const active = new AsyncLocalStorage<Operation>();
export function withUsageBudget<T>(usage: Operation, fn: () => Promise<T>) {
  return active.run(usage, fn);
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
    .rpc(contract ? "contract_action" : "paco_cost_action", {
      p_mode: mode,
      p_action: action,
      p_input: { ...payload, caps: monthlyCaps() },
    })
    .abortSignal(AbortSignal.timeout(6000));
  if (error || data == null) throw new ProviderIssue("budget");
  return data;
}
export async function reportAI(from: string, to: string): Promise<AICost[]> {
  const rows: AICost[] = [];
  for (let offset = 0; ; offset += 1000) {
    const page = await costAction("report", { from, to, offset });
    if (!Array.isArray(page)) throw new ProviderIssue("provider");
    rows.push(...(page as AICost[]));
    if (page.length < 1000) return rows;
  }
}
export async function stressRates(): Promise<StressRates> {
  const c = monthlyCaps();
  const caps = {
    textCap: c.text,
    audioCap: c.audio,
    voiceCap: c.voice,
    globalCap: c.global,
  };
  const price = await costAction("rate", {}).catch(() => null);
  const rate = z
    .object({
      fx: z.int(),
      input_price: z.int(),
      output_price: z.int(),
      audio_price: z.int(),
      transcript_price: z.int(),
      credit_price: z.int(),
    })
    .safeParse(price);
  if (!rate.success) return caps;
  const r = rate.data;
  // Units per million tokens, with a conservative transport ceiling of
  // 50,000 microdollars for text and 10,000 for the short verbal reply.
  const total = (a: number, b: number) =>
    Number((BigInt(a) * BigInt(b) + 999999999999n) / 1000000000000n);
  const text = (out: number, limit: number) =>
    total(
      Math.floor((limit * 10 - out * 16) / 4) * r.input_price +
        out * r.output_price,
      r.fx,
    );
  const audio = total(16384 * r.audio_price + 2048 * r.transcript_price, r.fx);
  return {
    ...caps,
    chat: text(450, 50000),
    analysis: text(1400, 50000),
    audio,
    voice: 20 * (text(120, 10000) + audio + 240 * r.credit_price),
  };
}

export const inOperation = () => !!active.getStore();

export async function availability() {
  // Mock voice and isolated legacy preview transports have their own gates.
  if (process.env.PACO_COACH_PROVIDER !== "openai")
    return { text: true, audio: true, voice: true };
  const status = await costAction("available", {}).catch(() => null);
  const flags = z
    .object({ text: z.boolean(), audio: z.boolean(), voice: z.boolean() })
    .safeParse(status);
  return flags.success
    ? flags.data
    : { text: false, audio: false, voice: false };
}

export async function provision(
  model: "text" | "transcription" | "speech",
  max: number,
  grants: Record<"openai" | "eleven" | "voice", number>,
  duration?: number,
) {
  const use = active.getStore();
  if (!use) {
    // Outside an authenticated operation only the disposable loopback test
    // harness has synthetic transports. Never dispatch a live unmetered call.
    if (
      process.env.SUPABASE_ENV === "local" &&
      !process.env.VERCEL &&
      /@127\.0\.0\.1:54322\/test_[a-f0-9]{32}$/.test(
        process.env.PACO_DATABASE_URL ?? "",
      )
    )
      return;
    throw new ProviderIssue("budget");
  }
  const eleven = model === "speech";
  const voice = use.feature === "voice";
  const bucket = voice ? "voice" : model === "text" ? "text" : "audio";
  if (!monthlyCaps()[bucket] || !monthlyCaps().global || (eleven && !voice))
    throw new ProviderIssue("budget");
  const value = await costAction("reserve", {
    user: use.userId,
    grants,
    operation: use.id,
    tier: use.tier,
    feature: use.feature,
    bucket,
    vendor: eleven ? "elevenlabs" : "openai",
    model: eleven
      ? "eleven_flash_v2_5"
      : model === "text"
        ? "gpt-4.1-mini"
        : "gpt-4o-mini-transcribe",
    currency: eleven ? "credits" : "USD",
    max,
    duration: duration ? Math.ceil(duration * 1000) : null,
  });
  const ticket = z
    .object({ ok: z.literal(true), id: z.uuid() })
    .safeParse(value);
  if (!ticket.success) throw new ProviderIssue("budget");
  return ticket.data.id;
}

// Only numeric measurements are forwarded. Missing evidence, dropped
// connections or a settlement failure leave the provision in place.
async function settle(id: string, metrics: Record<string, Json>) {
  try {
    await costAction("settle", { id, ...metrics });
  } catch {
    /* reconcile in admin */
  }
}
const count = z.int().nonnegative().max(2000000);
const usage = z.union([
  z
    .object({
      prompt_tokens: count,
      completion_tokens: count,
      prompt_tokens_details: z
        .object({ cached_tokens: count.optional() })
        .nullish(),
    })
    .transform((v) => ({
      input: v.prompt_tokens,
      output: v.completion_tokens,
      cached: v.prompt_tokens_details?.cached_tokens ?? null,
    })),
  z.object({ input_tokens: count, output_tokens: count }).transform((v) => ({
    input: v.input_tokens,
    output: v.output_tokens,
    cached: null,
  })),
]);
export async function measure(id: string | undefined, response: Response) {
  if (!id || !response.ok) return response;
  const seen = async (data: unknown) => {
    const metrics = z.object({ usage }).safeParse(data);
    if (metrics.success) await settle(id, metrics.data.usage);
  };
  if (!response.headers.get("content-type")?.startsWith("text/event-stream")) {
    await response
      .clone()
      .json()
      .then(seen)
      .catch(() => {});
    return response;
  }
  if (!response.body) return response;
  let line = "";
  const decoder = new TextDecoder();
  const tap = new TransformStream<Uint8Array, Uint8Array>({
    async transform(chunk, controller) {
      controller.enqueue(chunk);
      line += decoder.decode(chunk, { stream: true });
      const lines = line.split("\n");
      line = lines.pop() ?? "";
      if (line.length > 65536) line = "";
      for (const row of lines) {
        if (!row.startsWith("data:") || !row.includes('"usage"')) continue;
        try {
          await seen(JSON.parse(row.slice(5)));
        } catch {
          /* incomplete frame */
        }
      }
    },
  });
  return new Response(response.body.pipeThrough(tap), {
    status: response.status,
    headers: response.headers,
  });
}
export async function measureSpeech(
  id: string | undefined,
  response: Response,
) {
  const charged = response.headers.get("character-cost");
  if (id && response.ok && charged && /^\d{1,6}(\.\d{1,6})?$/.test(charged))
    await settle(id, { units: Math.ceil(Number(charged)) });
}
