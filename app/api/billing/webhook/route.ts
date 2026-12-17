import { privateHeaders } from "@/app/auth/config";
import { admin } from "@/lib/server";
import { billingConfig } from "@/lib/billing/policy";
import { stripeProvider, verifyEvent } from "@/lib/billing/stripe";
import { syncEvent } from "@/lib/billing/sync";
import { knownBillingCustomer, recordFinance } from "@/lib/billing/finance";

export const runtime = "nodejs";

function reply(status: number) {
  return new Response(null, { status, headers: privateHeaders });
}

export async function POST(request: Request) {
  const config = billingConfig();
  if (!config) return reply(404);
  const signature = request.headers.get("stripe-signature");
  if (!signature) return reply(400);
  const limit = 512 * 1024;
  if (Number(request.headers.get("content-length")) > limit) return reply(413);

  let event;
  try {
    const reader = request.body?.getReader();
    if (!reader) return reply(400);
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel();
        return reply(413);
      }
      chunks.push(value);
    }
    event = verifyEvent(Buffer.concat(chunks, size), signature, config);
  } catch {
    return reply(400);
  }
  if (!event) return reply(204);
  try {
    const provider = stripeProvider(config);
    const resolved = await provider.resolveEvent(event);
    if (resolved && (await knownBillingCustomer(config, resolved))) {
      // Replaying the same notification must recover either half. A late
      // fee or credit note must survive even if rights already converged.
      const writes = await Promise.allSettled([
        syncEvent(admin(), resolved, provider.current),
        recordFinance(config, resolved, provider.stripe),
      ]);
      if (writes.some((w) => w.status === "rejected")) return reply(503);
    }
    return reply(204);
  } catch {
    console.error("BILLING_SYNC");
    return reply(503); // Stripe retries. No unverified status is granted.
  }
}
