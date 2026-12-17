import { createHash } from "node:crypto";
import type Stripe from "stripe";
import { offer } from "./offer";
import { catalogue, type OfferCode } from "./catalogue";
import { canSubscribe, offerForPrice, type BillingConfig } from "./policy";

export type Snapshot = {
  offer_code?: OfferCode | null;
  billing_anchor?: string | null;
  stripe_account?: string;
  reversed?: boolean;
  customer_deleted?: boolean;
  status: string | null;
  subscription_id: string | null;
  current_period_start: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  cancel_at: string | null;
  invoice_id: string | null;
  price_id: string | null;
  mode: BillingConfig["mode"];
};

export function ref(value: string | { id: string } | null | undefined) {
  return typeof value === "string" ? value : value?.id;
}

export function marker(mode: BillingConfig["mode"], userId: string) {
  const app = "monmono-" + mode + "-v2";
  const owner = createHash("sha256")
    .update(app + ":" + userId)
    .digest("hex");
  return { app, owner };
}

export function matchesPrice(price: Stripe.Price, config: BillingConfig) {
  const code = offerForPrice(config, price.id);
  return !!code && matchesTermPrice(price, code, config);
}

export function matchesTermPrice(
  price: Stripe.Price,
  code: OfferCode,
  config: Pick<BillingConfig, "mode" | "product">,
) {
  const { cents, months } = catalogue[code];
  return (
    price.livemode === (config.mode === "live") &&
    ref(price.product) === config.product &&
    price.currency === offer.currency &&
    price.billing_scheme === "per_unit" &&
    price.type === "recurring" &&
    !price.transform_quantity &&
    !price.custom_unit_amount &&
    price.unit_amount === cents &&
    String(price.unit_amount_decimal) === String(cents) &&
    price.tax_behavior === "inclusive" &&
    price.recurring?.interval === "month" &&
    price.recurring.interval_count === months &&
    price.recurring.usage_type === "licensed" &&
    !price.recurring.trial_period_days
  );
}

// Only the customer's current subscription is relevant to a delayed event.
// Keep the most recent terminal record for a nonsubscribed customer.
export async function subscriptionFor(
  stripe: Stripe,
  config: BillingConfig,
  customer: string,
  userId: string,
  legacy: boolean,
) {
  const all: Stripe.Subscription[] = [];
  let cursor: string | undefined;
  for (;;) {
    const list: Stripe.ApiList<Stripe.Subscription> =
      await stripe.subscriptions.list({
        customer,
        status: "all",
        limit: 100,
        expand: ["data.latest_invoice.payments"],
        ...(cursor && { starting_after: cursor }),
      });
    all.push(...list.data);
    if (list.has_more === false) break;
    const next = list.data.at(-1)?.id;
    if (!next || next === cursor || all.length > 10000)
      throw Error("ambiguous_history");
    cursor = next;
  }
  const { app, owner } = marker(config.mode, userId);
  const live = config.mode === "live";
  const ongoing = all.filter((sub) => !canSubscribe(sub.status));
  if (ongoing.length > 1) throw new Error("ambiguous_subscription");
  const selected = ongoing[0] ?? all.sort((a, b) => b.created - a.created)[0];
  for (const sub of all) {
    const item = sub.items.data[0];
    const tagged =
      sub.metadata.app === app &&
      sub.metadata.owner === owner &&
      sub.metadata.price === item?.price.id;
    const old = legacy && !sub.metadata.app && !sub.metadata.owner;
    if (
      !/^sub_[\w-]+$/.test(sub.id) ||
      sub.livemode !== live ||
      ref(sub.customer) !== customer ||
      (!tagged && !old) ||
      sub.items.has_more !== false ||
      sub.items.data.length !== 1 ||
      item.quantity !== 1 ||
      item.price.livemode !== live ||
      !offerForPrice(config, item.price.id) ||
      ref(item.price.product) !== config.product
    )
      throw new Error("unmanaged_subscription");
  }
  if (!selected) return null;
  const item = selected.items.data[0];
  const duration = item.current_period_end - item.current_period_start;
  const term = catalogue[offerForPrice(config, item.price.id)!];
  const minDays = term.months === 1 ? 27 : term.months === 3 ? 89 : 181;
  const maxDays = term.months === 1 ? 32 : term.months === 3 ? 92 : 184;
  if (
    !Number.isSafeInteger(item.current_period_start) ||
    !Number.isSafeInteger(item.current_period_end) ||
    duration < minDays * 86400 ||
    duration > maxDays * 86400 ||
    (selected.status === "active" &&
      (!!selected.trial_start || !!selected.trial_end)) ||
    ![
      "active",
      "canceled",
      "incomplete",
      "incomplete_expired",
      "past_due",
      "paused",
      "unpaid",
      "trialing",
    ].includes(selected.status) ||
    (!canSubscribe(selected.status) && !matchesPrice(item.price, config))
  )
    throw new Error("invalid_period_or_price");
  return selected;
}

// A paid invoice alone can be a zero-amount invoice or one settled out of
// band. Verify the line, period and actual payment, including later reversals.
async function payment(
  stripe: Stripe,
  sub: Stripe.Subscription,
  cents: number,
) {
  const invoice = sub.latest_invoice;
  if (!invoice || sub.pause_collection) return null;
  if (typeof invoice === "string") throw new Error("invoice_not_expanded");
  const customer = ref(sub.customer);
  const item = sub.items.data[0];
  const live = sub.livemode;
  if (
    invoice.livemode !== live ||
    ref(invoice.customer) !== customer ||
    ref(invoice.parent?.subscription_details?.subscription) !== sub.id ||
    !/^in_[\w-]+$/.test(invoice.id)
  )
    throw new Error("invoice_mismatch");
  if (invoice.status !== "paid") return null;
  const line = invoice.lines.data[0];
  const details = line?.parent?.subscription_item_details;
  const price = line?.pricing?.price_details;
  const { currency } = offer;
  if (
    invoice.currency !== currency ||
    invoice.amount_paid !== cents ||
    invoice.amount_due !== cents ||
    invoice.amount_remaining !== 0 ||
    invoice.total !== cents ||
    invoice.amount_paid_off_stripe ||
    invoice.pre_payment_credit_notes_amount ||
    (invoice.post_payment_credit_notes_amount ?? 0) < 0 ||
    (invoice.post_payment_credit_notes_amount ?? 0) > cents ||
    invoice.lines.has_more !== false ||
    invoice.lines.data.length !== 1 ||
    details?.subscription_item !== item.id ||
    details.proration !== false ||
    ref(price?.price) !== item.price.id ||
    price?.product !== ref(item.price.product) ||
    line.amount !== cents ||
    line.quantity !== 1 ||
    line.period.start !== item.current_period_start ||
    line.period.end !== item.current_period_end
  )
    throw new Error("invoice_mismatch");

  const payments = invoice.payments?.data.filter((p) => p.status === "paid");
  const paid = payments?.[0];
  const intentId = ref(paid?.payment.payment_intent);
  if (
    invoice.payments?.has_more !== false ||
    payments?.length !== 1 ||
    !paid ||
    paid.livemode !== live ||
    paid.amount_paid !== cents ||
    paid.currency !== currency ||
    paid.payment.type !== "payment_intent" ||
    !intentId ||
    !/^pi_[\w-]+$/.test(intentId)
  )
    throw new Error("payment_mismatch");
  const intent = await stripe.paymentIntents.retrieve(intentId, {
    expand: ["latest_charge"],
  });
  const charge = intent.latest_charge;
  if (
    intent.id !== intentId ||
    intent.livemode !== live ||
    ref(intent.customer) !== customer ||
    intent.status !== "succeeded" ||
    intent.amount_received !== cents ||
    intent.currency !== currency ||
    !charge ||
    typeof charge === "string" ||
    charge.livemode !== live ||
    ref(charge.customer) !== customer ||
    charge.amount !== cents ||
    charge.currency !== currency ||
    charge.status !== "succeeded" ||
    !charge.paid ||
    charge.captured === false ||
    !Number.isSafeInteger(charge.amount_refunded) ||
    charge.amount_refunded < 0 ||
    charge.amount_refunded > cents ||
    charge.refunded !== (charge.amount_refunded === cents) ||
    charge.disputed !== false
  )
    throw new Error("payment_review");
  // A partial adjustment is recorded financially without terminating access.
  // Never sum a credit note and a refund that may represent the same reversal.
  return {
    id: invoice.id,
    reversed:
      charge.refunded || invoice.post_payment_credit_notes_amount === cents,
  };
}

export async function snapshot(
  stripe: Stripe,
  config: BillingConfig,
  sub: Stripe.Subscription | null,
): Promise<Snapshot> {
  const item = sub?.items.data[0];
  const iso = (seconds?: number | null) =>
    seconds ? new Date(seconds * 1000).toISOString() : null;
  const code = item ? offerForPrice(config, item.price.id) : null;
  const verified =
    sub?.status === "active" && code
      ? await payment(stripe, sub, catalogue[code].cents)
      : null;
  const invoice = verified && !verified.reversed ? verified.id : null;
  return {
    mode: config.mode,
    ...(config.account && { stripe_account: config.account }),
    billing_anchor: iso(
      sub?.billing_cycle_anchor ?? item?.current_period_start,
    ),
    offer_code: code,
    ...(verified?.reversed && { reversed: true }),
    subscription_id: sub?.id ?? null,
    status:
      sub?.status === "active" && !invoice ? "past_due" : (sub?.status ?? null),
    current_period_start: iso(item?.current_period_start),
    current_period_end: iso(item?.current_period_end),
    cancel_at_period_end: sub?.cancel_at_period_end ?? false,
    cancel_at: iso(
      sub?.cancel_at ??
        (sub?.cancel_at_period_end ? item?.current_period_end : null),
    ),
    invoice_id: invoice,
    price_id: item?.price.id ?? null,
  };
}
