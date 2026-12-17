import { z } from "zod";
import { gatewayGeneration, gatewayScope } from "./gateway";
import { nativeUsd } from "./ledger-rates";
import { ProviderIssue } from "./issues";
type Context = "worker" | "app";
type Attempt = {
  generationId: string;
  at: string;
  model: string;
  scope: string;
};
const timestamp = z.iso.datetime({ offset: true });
export const generationId = z
  .string()
  .regex(/^[A-Za-z0-9][A-Za-z0-9_.:-]{3,159}$/);
export const proof = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("ready"),
    usd: nativeUsd,
    byok: z.boolean(),
    provider: z.string(),
    servedModel: z.string(),
    upstreamUsd: nativeUsd.optional(),
  }),
  z.object({
    status: z.enum([
      "missing",
      "rate_limit",
      "transient",
      "invalid",
      "unauthorized",
    ]),
  }),
]);
export type Proof = z.infer<typeof proof>;
// JSON.parse's source context is provided by the project's Node >=22 runtime.
// Preserve the decimal literal, even for prices smaller than 1e-6. Never turn
// a missing, negative, malformed or overly precise price into a zero.
function amountLiteral(raw: string) {
  const match =
    /^(0|[1-9]\d{0,7})(?:\.(\d{1,15}))?(?:[eE]([+-]?\d{1,2}))?$/.exec(raw);
  if (!match) return null;
  const [whole, fraction, exp] = [
    match[1],
    match[2] ?? "",
    Number(match[3] ?? 0),
  ];
  const digits = whole + fraction;
  const point = whole.length + exp;
  const a = point <= 0 ? "0" : digits.padEnd(point, "0").slice(0, point);
  const b = point <= 0 ? "0".repeat(-point) + digits : digits.slice(point);
  return a.replace(/^0+(?=\d)/, "") + (b ? "." + b : "");
}
const generation = z.object({
  data: z.object({
    id: generationId,
    created_at: timestamp,
    model: z.string(),
    provider_name: z.string(),
    is_byok: z.boolean(),
    total_cost: nativeUsd,
    upstream_inference_cost: nativeUsd.nullish(),
    project_id: z.string().optional(),
    team_id: z.string().optional(),
  }),
});
export function readProof(
  raw: string,
  row: Attempt,
  context: Context = "app",
): Proof {
  try {
    const data = generation.parse(
      JSON.parse(
        raw,
        (key: string, value: unknown, context?: { source?: string }) => {
          if (
            (key === "total_cost" || key === "upstream_inference_cost") &&
            typeof value === "number"
          )
            return context?.source ? amountLiteral(context.source) : null;
          return value;
        },
      ),
    ).data;
    const provider = data.provider_name.toLowerCase();
    const servedModel = data.model.includes("/")
      ? data.model
      : provider + "/" + data.model;
    const drift = Date.parse(data.created_at) - Date.parse(row.at);
    // Linking a proof requires the server-bound ID, same scoped credential,
    // a matching service window and the allowlisted route. If additional
    // identity fields are returned they must also be independently verifiable.
    if (
      row.scope !== gatewayScope(process.env, context) ||
      data.id !== row.generationId ||
      !Number.isFinite(drift) ||
      drift < -60_000 ||
      drift > 300_000 ||
      servedModel !== row.model ||
      provider !== row.model.split("/")[0] ||
      (data.project_id !== undefined &&
        data.project_id !== process.env.VERCEL_PROJECT_ID) ||
      (data.team_id !== undefined &&
        data.team_id !==
          (process.env.VERCEL_TEAM_ID ?? process.env.PACO_GATEWAY_TEAM_ID))
    )
      return { status: "invalid" };
    return {
      status: "ready",
      usd: data.total_cost,
      byok: data.is_byok,
      provider,
      servedModel,
      ...(data.is_byok &&
        data.upstream_inference_cost != null && {
          upstreamUsd: data.upstream_inference_cost,
        }),
    };
  } catch {
    return { status: "invalid" };
  }
}

export async function lookup(
  row: Attempt,
  signal: AbortSignal,
  context: Context = "app",
): Promise<Proof> {
  if (row.scope !== gatewayScope(process.env, context))
    return { status: "invalid" };
  try {
    const response = await gatewayGeneration(
      row.generationId,
      row.scope,
      signal,
      process.env,
      context,
    );
    if (!response.ok) {
      await response.body?.cancel();
      if (response.status === 404) return { status: "missing" };
      if (response.status === 429) return { status: "rate_limit" };
      if ([401, 402, 403].includes(response.status))
        return { status: "unauthorized" };
      return {
        status:
          response.status >= 500 || response.status === 408
            ? "transient"
            : "invalid",
      };
    }
    const reader = response.body?.getReader();
    if (!reader) return { status: "invalid" };
    const bytes = new Uint8Array(32_768);
    let len = 0;
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value.length + len > bytes.length) {
        await reader.cancel();
        return { status: "invalid" };
      }
      bytes.set(value, len);
      len += value.length;
    }
    return readProof(
      new TextDecoder().decode(bytes.subarray(0, len)),
      row,
      context,
    );
  } catch (error) {
    if (error instanceof ProviderIssue && error.code === "identity")
      return { status: "unauthorized" };
    return { status: "transient" };
  }
}
