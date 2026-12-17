import "server-only";
import { gatewayEvidence, openGateway } from "./gateway";
import { bind, provision, settle, result, generationId } from "./costs";
import { ProviderIssue } from "./issues";

type Task = "chat" | "analysis" | "transcription" | "speech" | "reply";
type Limits = {
  signal: AbortSignal;
  maxInput?: number;
  maxOutput?: number;
  durationMs?: number;
  characters?: number;
  fetch?: typeof fetch;
};
type Metrics = Omit<Parameters<typeof settle>[1], "status">;
const fields = (x: unknown): Record<string, unknown> =>
  x !== null && typeof x === "object" ? (x as Record<string, unknown>) : {};
const count = (n: unknown) =>
  typeof n === "number" && Number.isSafeInteger(n) && n >= 0 && n <= 10000000
    ? n
    : undefined;
const label = (v: unknown) =>
  typeof v === "string" && /^[a-zA-Z0-9_./:-]{1,128}$/.test(v) ? v : undefined;

// A ticket belongs to exactly one physical dispatch. The SDK serializes the
// schema and prompt before provisioning. No DB lock spans a network request.
export function attempt(task: Task, limits: Limits) {
  let id: string | undefined,
    dispatched = false,
    captured = false,
    failed = false;
  let finished: Promise<void> | undefined;
  let reserving: Promise<string> | undefined;
  const metrics: Metrics = {};
  async function remember(value: unknown) {
    const parsed = generationId.safeParse(value);
    if (!id || !parsed.success) return;
    if (metrics.generationId === parsed.data) return;
    if (metrics.generationId) throw new ProviderIssue("policy");
    metrics.generationId = parsed.data;
    await bind(id, parsed.data);
  }
  const opened = openGateway(task, {
    signal: limits.signal,
    fetch: limits.fetch,
    onGeneration: remember,
    beforeSend: async (bytes, body) => {
      const step =
        task === "chat" || task === "analysis"
          ? "text"
          : task === "reply"
            ? "speech"
            : task;
      if (
        task === "reply" &&
        (body.voice !== process.env.PACO_GATEWAY_PRIVATE_VOICE_ID ||
          typeof body.text !== "string" ||
          body.text !== body.text.trim().normalize("NFC") ||
          [...body.text].length !== limits.characters ||
          body.language !== "fr" ||
          body.outputFormat !== "mp3_44100_128")
      )
        throw new ProviderIssue("configuration");
      if (
        step === "text" &&
        (body.maxOutputTokens !== limits.maxOutput ||
          (body.tools !== undefined &&
            (!Array.isArray(body.tools) || body.tools.length > 0)) ||
          (body.toolChoice !== undefined &&
            !["none", "auto"].includes(String(fields(body.toolChoice).type))) ||
          body.providerMetadata)
      )
        throw new ProviderIssue("configuration");
      if (finished) throw new ProviderIssue("timeout");
      reserving = provision({
        step,
        model: opened.route.model,
        provider: opened.route.provider,
        wallet: opened.route.scope,
        serviceTier: opened.route.serviceTier,
        ...(step === "text"
          ? {
              maxInput: Math.max(bytes + 1024, limits.maxInput ?? 0),
              maxOutput: limits.maxOutput,
            }
          : step === "speech"
            ? { characters: limits.characters }
            : { durationMs: limits.durationMs }),
      });
      id = await reserving;
      if (finished) throw new ProviderIssue("timeout");
    },
    onDispatch() {
      dispatched = true;
    },
  });
  // Only retain explicit accounting fields. Ignore response bodies, prompts,
  // provider warnings, identifiers of users and ordinary completion IDs.
  async function capture(value: unknown, partial = false) {
    const data = fields(value);
    const meta = fields(data.providerMetadata);
    const gateway = fields(meta.gateway);
    const routing = gatewayEvidence(meta, opened.route);
    const usage = fields(data.usage ?? data.totalUsage);
    const actual = label(routing.actual);
    const provider = label(routing.provider);
    const tier = label(fields(meta.openai).serviceTier ?? gateway.serviceTier);
    const byok = routing.byok;
    if (actual) metrics.actualModel = actual;
    if (provider) metrics.provider = provider;
    if (tier) metrics.serviceTier = tier === "default" ? "standard" : tier;
    if (typeof byok === "boolean") metrics.byok = byok;
    if (usage.type === "duration" && typeof usage.seconds === "number")
      metrics.durationMs = count(Math.ceil(usage.seconds * 1000));
    if (task === "speech" || task === "reply")
      metrics.characters =
        count(usage.inputCharacters) ??
        count(usage.characters) ??
        limits.characters;
    if (count(usage.inputTokens) !== undefined)
      metrics.input = count(usage.inputTokens);
    if (count(usage.outputTokens) !== undefined)
      metrics.output = count(usage.outputTokens);
    metrics.cached =
      count(fields(usage.inputTokenDetails).cacheReadTokens) ?? metrics.cached;
    metrics.reasoning =
      count(fields(usage.outputTokenDetails).reasoningTokens) ??
      metrics.reasoning;
    if (data.finishReason === "error") failed = true;
    if (!partial) captured = true;
    await remember(gateway.generationId);
    if (
      routing.unexpected ||
      (provider && provider !== opened.route.provider) ||
      (actual && actual !== opened.route.model) ||
      (tier && metrics.serviceTier !== "standard") ||
      (Array.isArray(data.warnings) && data.warnings.length)
    )
      throw new ProviderIssue("policy");
  }
  async function errorEvidence(error: unknown) {
    const e = fields(error);
    if (!captured) failed = true;
    if (e.usage || e.providerMetadata) await capture(e).catch(() => {});
    await remember(e.generationId ?? fields(e.cause).generationId).catch(
      () => {},
    );
  }
  function finish(accepted: boolean, error?: unknown) {
    return (finished ??= (async () => {
      if (!id && reserving) id = await reserving.catch(() => undefined);
      if (!id) return;
      if (error) await errorEvidence(error);
      const status = !dispatched
        ? "not_sent"
        : limits.signal.aborted
          ? "aborted"
          : captured && !failed
            ? "ok"
            : "failed";
      // Separate idempotent writes. On interruption the reservation and bound
      // proof survive, pending reconciliation. Never regenerate to recover.
      try {
        await settle(id, { ...metrics, status });
      } finally {
        await result(id, accepted && status === "ok");
      }
    })());
  }
  return { ...opened, capture, finish, errorEvidence };
}
export async function metered<T>(
  task: Task,
  limits: Limits,
  run: (request: ReturnType<typeof attempt>) => Promise<T>,
): Promise<T> {
  const request = attempt(task, limits);
  try {
    const output = await run(request);
    limits.signal.throwIfAborted();
    await request.finish(true);
    return output;
  } catch (error) {
    await request.finish(false, error);
    throw error;
  }
}
