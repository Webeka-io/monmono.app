import { z } from "zod";
import { capiConfig, production } from "../lib/marketing/config";
import { reconcileMarketing } from "../lib/marketing/reconcile";
import { marketing } from "../lib/marketing/store";
import { dispatchConversions } from "../lib/marketing/worker";

// Only project aggregate counters. Payloads, tokens, provider errors, customer
// and queue identifiers must never reach stdout, including on failure.
const count = z.int().nonnegative();
const diagnostics = z.object({
  queued: count,
  leased: count,
  registrationPending: count,
  accepted: count,
  retry: count,
  failed: count,
  skipped: count,
  counts: z.array(
    z.object({
      event: z.enum([
        "CompleteRegistration",
        "InitiateCheckout",
        "Subscribe",
        "server",
      ]),
      result: z.enum(["accepted", "retry", "failed", "skipped"]),
      reason: z.string().regex(/^[a-z_]{1,40}$/),
      count,
    }),
  ),
});

async function main() {
  const [action, ...other] = process.argv.slice(2);
  if (other.length || (action !== "--maintenance" && action !== "--dispatch")) {
    console.error(
      "Usage · pnpm exec tsx scripts/meta-dispatch.ts --maintenance | --dispatch",
    );
    process.exitCode = 1;
    return;
  }
  if (!production() || (action === "--dispatch" && !capiConfig())) {
    console.log("Traitement Meta désactivé. Aucun envoi.");
    return;
  }
  // With the send switch off an operator can still purge expired data.
  const snapshot = await marketing("maintenance");
  if (action === "--maintenance") {
    console.log(JSON.stringify(diagnostics.parse(snapshot)));
    return;
  }
  try {
    await reconcileMarketing();
  } catch {
    // Stripe reconciliation can resume later. Other queued events stay independent.
    console.error("Rapprochement Stripe incomplet. Relancer le traitement.");
    process.exitCode = 1;
  }
  const result = await dispatchConversions(marketing, fetch);
  console.log(JSON.stringify(result));
  if (result.failed || result.retry) process.exitCode = 1;
}

main().catch(() => {
  console.error(
    "Traitement Meta interrompu. Vérifier la configuration et les compteurs agrégés.",
  );
  process.exitCode = 1;
});
