import { randomUUID } from "node:crypto";
import { gatewayScope } from "../lib/ai/gateway";
import { lookup, type Proof } from "../lib/ai/ledger-proof";
import { StudioError, transaction } from "../lib/studio/db";

type Context = "app" | "worker";
type Pending = {
  provider: "astra" | "voice";
  request_key: string;
  created_at: Date;
  details: {
    generationId: string;
    scope: string;
    model: string;
    checks: number;
  };
};
export function adjustment(proof: Proof) {
  if (proof.status !== "ready") return { lastCheck: proof.status };
  return {
    status: proof.byok ? "byok" : "confirmed",
    lastCheck: "ready",
    source: "gateway_generation",
    isByok: proof.byok,
    totalUSD: proof.usd,
    ...(proof.byok &&
      proof.upstreamUsd != null && { upstreamReferenceUSD: proof.upstreamUsd }),
    actualModel: proof.servedModel,
  };
}

// No session, prompt or caller-supplied generation ID. A committed, expiring
// SQL claim prevents two workers from fetching the same receipt concurrently.
export async function reconcileStudio(context: Context, signal: AbortSignal) {
  const role = context === "app" ? "admin" : "worker";
  const scope = gatewayScope(process.env, context);
  if (!scope) {
    if (context === "app")
      throw new StudioError("Identité Gateway du Studio indisponible.", 503);
    return;
  }
  signal.throwIfAborted();
  const lease = randomUUID();
  const pending = await transaction(
    async (db) =>
      (
        await db.query<Pending>(
          `with targets as (
       select provider,request_key from studio.paco_costs
       where details->>'gateway'='true' and details ? 'generationId' and settled_at is null
         and details->>'context'=$1 and details->>'scope'=$2 and details->>'environment'=$3
         and details->>'identity'=$4 and details->>'status' in ('estimated','reserved')
         and (details->>'status'='estimated' or created_at < now()-interval '3 minutes')
         and coalesce((details->>'checks')::int,0)<6
         and coalesce((details->>'nextCheck')::timestamptz,created_at)<=now()
       order by created_at limit 4 for update skip locked
     )
     update studio.paco_costs c set details=details||jsonb_build_object(
       'lease',$5::text,'checks',coalesce((details->>'checks')::int,0)+1,
       'nextCheck',now()+interval '2 minutes')
     from targets t where c.provider=t.provider and c.request_key=t.request_key
     returning c.provider,c.request_key,c.created_at,c.details`,
          [
            context,
            scope,
            process.env.PACO_GATEWAY_ENV,
            process.env.PACO_GATEWAY_AUTH,
            lease,
          ],
        )
      ).rows,
    role,
  );
  await Promise.all(
    pending.map(async (row) => {
      const { generationId, scope, model, checks } = row.details;
      const proof = await lookup(
        { generationId, scope, model, at: row.created_at.toISOString() },
        signal,
        context,
      );
      const complete = proof.status === "ready";
      const usd = complete ? proof.usd : null;
      const patch = adjustment(proof);
      await transaction(async (db) => {
        await db.query(
          `update studio.paco_costs set
           details=(details-'lease')||$5::jsonb||jsonb_build_object(
             'checkedAt',clock_timestamp(),'nextCheck',now()+$6::integer*interval '1 minute'),
           actual=case when $7::numeric is null then actual
                       when provider='voice' then $7::numeric*(details->>'eurPerUSD')::numeric else 1 end,
           estimate_usd=case when provider='voice' then 0 else coalesce($7::numeric,estimate_usd) end,
           settled_at=case when $8::boolean then clock_timestamp() end
         where provider=$1 and request_key=$2 and details->>'lease'=$3 and details->>'generationId'=$4
           and settled_at is null and details->>'scope'=$9`,
          [
            row.provider,
            row.request_key,
            lease,
            generationId,
            patch,
            2 ** checks,
            usd,
            complete && !proof.byok,
            scope,
          ],
        );
      }, role);
    }),
  );
}
