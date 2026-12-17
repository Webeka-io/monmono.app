import { createHash } from "node:crypto";
import Stripe from "stripe";
import { z } from "zod";
import { catalogue } from "../billing/catalogue";
import {
  billingConfig,
  offerForPrice,
  type BillingConfig,
} from "../billing/policy";
import { stripeProvider } from "../billing/stripe";
import { marker, matchesPrice, ref } from "../billing/stripe-subscription";
import { capiConfig } from "./config";
import { marketing } from "./store";

const owner = z.object({ user: z.uuid() });
const candidate = owner.strict().extend({
  customer: z.string().regex(/^cus_[\w-]{1,128}$/),
  subscription: z.string().regex(/^sub_[\w-]{1,128}$/),
  invoice: z.string().regex(/^in_[\w-]{1,128}$/),
});
const page = z.array(owner.loose()).max(50);
type Candidate = z.infer<typeof candidate>;
type Current = ReturnType<typeof stripeProvider>["current"];
type Store = (
  action: "candidates" | "subscribe" | "skip",
  input: Record<string, string>,
) => Promise<unknown>;

async function evidence(
  config: BillingConfig,
  stripe: Stripe,
  current: Current,
  row: Candidate,
) {
  // Reuse the billing checks for ownership, product, recurring price, invoice
  // line, period, PaymentIntent and unrefunded, undisputed charge.
  const { customer, user, subscription, invoice } = row;
  const state = await current(customer, user);
  if (
    state.mode !== "live" ||
    state.status !== "active" ||
    state.subscription_id !== subscription ||
    state.invoice_id !== invoice ||
    !state.price_id ||
    !state.current_period_start ||
    !state.current_period_end
  )
    return "stripe_unverified";

  // Never scope this lookup to today's subscription, price or date. A canceled
  // subscription, a refunded invoice or a pre-integration payment still counts
  // as history. Only failed attempts with no previous payment can be ignored.
  const history = await stripe.invoices.list({ customer, limit: 100 });
  if (
    history.has_more !== false ||
    history.data.some(
      (prior) =>
        prior.livemode !== true ||
        ref(prior.customer) !== customer ||
        (prior.id !== invoice &&
          !(
            (prior.status === "void" || prior.status === "uncollectible") &&
            prior.amount_paid === 0 &&
            prior.status_transitions.paid_at === null
          )),
    )
  )
    return "stripe_history";
  const matches = history.data.filter((entry) => entry.id === invoice);
  const first = matches[0];
  if (
    matches.length !== 1 ||
    first.billing_reason !== "subscription_create" ||
    ref(first.parent?.subscription_details?.subscription) !== subscription
  )
    return "stripe_history";
  const term = offerForPrice(config, state.price_id);
  if (
    !term ||
    first.status !== "paid" ||
    first.currency !== "eur" ||
    first.amount_paid !== catalogue[term].cents ||
    first.amount_remaining !== 0 ||
    first.total !== catalogue[term].cents ||
    first.amount_paid_off_stripe ||
    first.post_payment_credit_notes_amount
  )
    return "stripe_unverified";
  const paid = first.status_transitions.paid_at;
  const now = Date.now() / 1000;
  if (
    !paid ||
    !Number.isSafeInteger(paid) ||
    paid > now ||
    paid <= now - 6 * 86400 ||
    !(
      Date.parse(state.current_period_start) <= paid * 1000 &&
      Date.parse(state.current_period_end) > now * 1000
    )
  )
    return "stripe_expired";

  const completed = await stripe.checkout.sessions.list({
    subscription,
    status: "complete",
    limit: 2,
    expand: ["data.line_items"],
  });
  const session = completed.data[0];
  const tag = marker("live", user);
  const line = session?.line_items?.data[0];
  if (
    completed.has_more !== false ||
    completed.data.length !== 1 ||
    !/^cs_live_[\w-]{1,180}$/.test(session.id) ||
    session.livemode !== true ||
    session.status !== "complete" ||
    session.mode !== "subscription" ||
    session.payment_status !== "paid" ||
    session.amount_total !== first.amount_paid ||
    session.currency !== first.currency ||
    !(session.created <= paid) ||
    ref(session.customer) !== customer ||
    ref(session.subscription) !== subscription ||
    (session.invoice !== null && ref(session.invoice) !== invoice) ||
    session.metadata?.app !== tag.app ||
    session.metadata.owner !== tag.owner ||
    session.metadata.price !== state.price_id ||
    session.line_items?.has_more !== false ||
    session.line_items.data.length !== 1 ||
    line?.quantity !== 1 ||
    line.price?.id !== state.price_id ||
    !matchesPrice(line.price, config)
  )
    return "stripe_checkout";
  return {
    user,
    session: createHash("sha256").update(session.id).digest("hex"),
    invoice,
    amount: String(first.amount_paid),
    paid_at: new Date(paid * 1000).toISOString(),
  };
}

// Explicit dependencies let the tests run entirely against local doubles.
// The private RPC selects a single stored paid period with an eligible consent,
// then checks both again atomically and deduplicates by account at enqueue.
export async function reconcileCandidates(
  config: BillingConfig,
  stripe: Stripe,
  current: Current,
  store: Store,
) {
  if (config.mode !== "live") return;
  let after: string | undefined;
  for (;;) {
    const parsed = page.safeParse(
      await store("candidates", after ? { after } : {}),
    );
    if (
      !parsed.success ||
      parsed.data.some(
        (row, index) =>
          row.user <= (parsed.data[index - 1]?.user ?? after ?? ""),
      )
    ) {
      await store("skip", { reason: "stripe_unverified" });
      return;
    }
    for (const row of parsed.data) {
      const verified = candidate.safeParse(row);
      if (!verified.success) {
        await store("skip", { reason: "stripe_unverified" });
        continue;
      }
      const proof = await evidence(
        config,
        stripe,
        current,
        verified.data,
      ).catch((error: unknown) =>
        error instanceof Stripe.errors.StripeError
          ? "stripe_temporary"
          : "stripe_unverified",
      );
      if (typeof proof === "string") await store("skip", { reason: proof });
      else await store("subscribe", proof);
    }
    if (parsed.data.length < 50) return;
    after = parsed.data.at(-1)!.user;
  }
}

export async function reconcileMarketing(): Promise<void> {
  const config = billingConfig();
  if (!capiConfig() || config?.mode !== "live") return;
  const stripe = new Stripe(config.key, {
    telemetry: false,
    apiVersion: Stripe.API_VERSION,
    timeout: 7000,
    maxNetworkRetries: 1,
  });
  await reconcileCandidates(
    config,
    stripe,
    stripeProvider(config).current,
    marketing,
  );
}
