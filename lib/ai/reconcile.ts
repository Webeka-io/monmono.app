import { lookup, proof, type Proof } from "./ledger-proof";
import { z } from "zod";
import { StudioError } from "@/lib/studio/db";
import { costAction, generationId } from "./costs";
import { gatewayScope } from "./gateway";
import { protect, reveal } from "./ledger-approval";
import type { Reconciliation } from "./ledger-contracts";
import { decimal, euroMicros } from "./ledger-rates";

const limit = 5;
const micros = z.int().nonnegative();
const timestamp = z.iso.datetime({ offset: true });
const attempt = z.object({
  id: z.uuid(),
  operation: z.uuid(),
  at: timestamp,
  generationId,
  model: z.string(),
  step: z.enum(["text", "transcription", "speech"]),
  scope: z.string(),
  estimated: micros.nullable(),
  provision: micros,
  fx: decimal.nullable(),
  lease: z.uuid().nullish(),
});
type Attempt = z.infer<typeof attempt>;
const page = z.object({
  items: z.array(attempt).max(limit),
  cursor: z.uuid().nullable(),
});
const snapshot = z.object({
  cursor: z.uuid().nullable(),
  next: z.uuid().nullable(),
  items: z
    .array(z.object({ row: attempt, evidence: proof }))
    .min(1)
    .max(limit),
});

type Item = Reconciliation["items"][number];
function display(row: Attempt, evidence: Proof): Item {
  const { at, model, step, estimated, provision } = row;
  const usd = evidence.status === "ready" ? evidence.usd : null;
  const byok = evidence.status === "ready" ? evidence.byok : null;
  return {
    at,
    model,
    step,
    estimated,
    provision,
    usd,
    ...(evidence.status === "ready" &&
      evidence.byok &&
      evidence.upstreamUsd !== undefined && {
        upstreamUsd: evidence.upstreamUsd,
      }),
    byok,
    status: byok ? "byok" : evidence.status,
    amountEUR: usd !== null && row.fx ? euroMicros(usd, row.fx) : null,
  };
}

export async function reconcileAI(
  user: string,
  body: { cursor?: string; preview?: string },
  signal: AbortSignal,
): Promise<Reconciliation> {
  const scope = gatewayScope();
  if (!scope)
    throw new StudioError(
      "Identité Gateway absente. Contrôle PACO_GATEWAY_SCOPE.",
      503,
    );
  const cursor = body.cursor
    ? z.uuid().parse(reveal(user, "cursor", body.cursor))
    : null;
  const filter = { user, limit, ...(cursor && { cursor }) };
  const next = (id: string | null) => (id ? protect(user, "cursor", id) : null);
  if (!body.preview) {
    const pending = page.parse(await costAction("pending", filter));
    const deadline = AbortSignal.any([signal, AbortSignal.timeout(4500)]);
    const items = await Promise.all(
      pending.items.map(async (row) => ({
        row,
        evidence: await lookup(row, deadline),
      })),
    );
    return {
      preview: items.length
        ? protect(user, "reconcile", { items, cursor, next: pending.cursor })
        : null,
      cursor: next(pending.cursor),
      items: items.map(({ row, evidence }) => display(row, evidence)),
    };
  }
  // An authenticated snapshot binds exactly the rows, proofs, environment,
  // administrator and page shown in the preview. No second upstream call.
  const batch = snapshot.parse(reveal(user, "reconcile", body.preview));
  if (batch.cursor !== cursor)
    throw new StudioError("Le lot a changé. Relance l’aperçu.", 409);
  const ids = batch.items.map(({ row }) => row.id);
  const claims = page.parse(await costAction("claim", { ...filter, ids }));
  const items = await Promise.all(
    batch.items.map(async ({ row, evidence }): Promise<Item> => {
      const item = display(row, evidence);
      const claim = claims.items.find((c) => c.id === row.id);
      // Another administrator may have reconciled or leased an item since
      // the preview. Never substitute the next available item.
      if (
        !claim?.lease ||
        claim.scope !== scope ||
        claim.generationId !== row.generationId ||
        claim.operation !== row.operation ||
        claim.model !== row.model ||
        claim.step !== row.step ||
        claim.at !== row.at ||
        claim.fx !== row.fx ||
        claim.estimated !== row.estimated ||
        claim.provision !== row.provision
      )
        return { ...item, status: "write_error" };
      const base = { user, id: row.id, lease: claim.lease };
      try {
        const saved =
          evidence.status === "ready"
            ? await costAction("reconcile", {
                ...base,
                generationId: row.generationId,
                usd: evidence.usd,
                byok: evidence.byok,
                provider: evidence.provider,
                servedModel: evidence.servedModel,
                ...(evidence.upstreamUsd !== undefined && {
                  upstreamUsd: evidence.upstreamUsd,
                }),
              })
            : await costAction("retry", { ...base, reason: evidence.status });
        z.object({ ok: z.literal(true), id: z.literal(row.id) }).parse(saved);
        return item.status === "ready"
          ? { ...item, status: "confirmed" }
          : item;
      } catch {
        // The unacknowledged lease expires in SQL. Repeating the operation
        // reads the durable state and cannot duplicate the same receipt.
        return { ...item, status: "write_error" };
      }
    }),
  );
  return { preview: null, cursor: next(batch.next), items };
}
