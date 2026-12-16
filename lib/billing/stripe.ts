import { createHash } from "node:crypto";
import Stripe from "stripe";
import { z } from "zod";
import { billingConfig, canSubscribe, testKey } from "./policy";

type Config = NonNullable<ReturnType<typeof billingConfig>>;
export type EventRef = { id: string; type: string; customerId: string };
export type Snapshot = {
  status: string | null;
  subscription_id: string | null;
  current_period_end: string | null;
};

const supported = new Set([
  "checkout.session.completed",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "customer.subscription.paused",
  "customer.subscription.resumed",
  "invoice.paid",
  "invoice.payment_succeeded",
  "invoice.payment_failed",
  "invoice.payment_action_required",
]);

function client(secret: string) {
  return new Stripe(testKey.parse(secret), {
    telemetry: false,
    timeout: 7000,
    maxNetworkRetries: 1,
  });
}

export function verifyEvent(
  raw: Buffer,
  signature: string,
  config: Config,
): EventRef | null {
  const event = client(config.STRIPE_SECRET_KEY).webhooks.constructEvent(
    raw,
    signature,
    config.STRIPE_WEBHOOK_SECRET,
  );
  if (event.livemode !== false) throw new Error("test_only");
  if (!supported.has(event.type)) return null;
  const { customer } = z
    .object({
      customer: z.union([z.string(), z.object({ id: z.string() })]),
    })
    .parse(event.data.object);
  return {
    id: event.id,
    type: event.type,
    customerId: typeof customer === "string" ? customer : customer.id,
  };
}

type Subscription = {
  id: string;
  status: string;
  livemode: boolean;
  pause_collection: unknown;
  latest_invoice: string | { status: string | null } | null;
  items: { data: { price: { id: string }; current_period_end: number }[] };
};

// Use the price item’s period (Stripe API Basil and above). A delayed event
// for an old subscription must not cancel a newer paid subscription.
export function snapshot(
  subscriptions: Subscription[],
  priceId: string,
): Snapshot {
  let latest: Snapshot = {
    status: null,
    subscription_id: null,
    current_period_end: null,
  };
  for (const sub of subscriptions) {
    if (sub.livemode) throw new Error("test_only");
    const item = sub.items.data.find((entry) => entry.price.id === priceId);
    if (!item) continue;
    const invoice = sub.latest_invoice;
    const paid = typeof invoice === "object" && invoice?.status === "paid";
    const status =
      sub.status === "active" && (!paid || sub.pause_collection)
        ? "past_due"
        : sub.status;
    if (
      latest.subscription_id &&
      (canSubscribe(status) ||
        (!canSubscribe(latest.status) && status !== "active"))
    )
      continue;
    latest = {
      status,
      subscription_id: sub.id,
      current_period_end: new Date(
        item.current_period_end * 1000,
      ).toISOString(),
    };
    if (status === "active") break;
  }
  return latest;
}

const tag = "monmono-test-v1";
export function stripeProvider(config: Config) {
  const stripe = client(config.STRIPE_SECRET_KEY);
  const priceId = config.STRIPE_PRICE_ID;

  async function current(customerId: string) {
    const rows = await stripe.subscriptions.list({
      customer: customerId,
      status: "all",
      price: priceId,
      limit: 100,
      expand: ["data.latest_invoice"],
    });
    return snapshot(rows.data, priceId);
  }

  return {
    current,
    async createCustomer(userId: string) {
      const key = createHash("sha256")
        .update(tag + userId)
        .digest("hex");
      const customer = await stripe.customers.create(
        { metadata: { app: tag } },
        { idempotencyKey: key },
      );
      return customer.id;
    },
    async checkout(customer: string, settings: string) {
      const state = await current(customer);
      if (!canSubscribe(state.status)) throw new Error("subscription_exists");
      const price = await stripe.prices.retrieve(priceId);
      if (
        price.livemode ||
        !price.active ||
        price.currency !== "eur" ||
        price.unit_amount !== 999 ||
        price.recurring?.interval !== "month" ||
        price.recurring.interval_count !== 1
      ) {
        throw new Error("invalid_monthly_price");
      }
      const open = await stripe.checkout.sessions.list({
        customer,
        status: "open",
        limit: 10,
      });
      const existing = open.data.find(
        (row) =>
          row.metadata?.price === priceId &&
          row.success_url === settings + "?billing=returned",
      );
      if (existing?.url) return existing.url;

      const session = await stripe.checkout.sessions.create(
        {
          customer,
          mode: "subscription",
          line_items: [{ price: priceId, quantity: 1 }],
          metadata: { price: priceId },
          success_url: settings + "?billing=returned",
          cancel_url: settings + "?billing=cancelled",
        },
        {
          idempotencyKey: createHash("sha256")
            .update(
              [
                customer,
                priceId,
                settings,
                state.subscription_id,
                Math.floor(Date.now() / 3600000),
              ].join("|"),
            )
            .digest("hex"),
        },
      );
      if (!session.url) throw new Error("checkout_unavailable");
      return session.url;
    },
    async portal(customer: string, settings: string) {
      const session = await stripe.billingPortal.sessions.create({
        customer,
        return_url: settings,
      });
      return session.url;
    },
  };
}

export async function closeCustomer(customerId: string) {
  // Keep this path available after BILLING_ENABLED is switched off.
  const key = testKey.safeParse(process.env.STRIPE_SECRET_KEY);
  if (!key.success) throw new Error("test_key_required");
  const stripe = client(key.data);
  const customer = await stripe.customers.retrieve(customerId);
  if (customer.deleted) return;
  if (customer.livemode || customer.metadata.app !== tag)
    throw new Error("unmanaged_customer");
  // Stripe immediately cancels all subscriptions on customer deletion.
  const result = await stripe.customers.del(customerId);
  if (!result.deleted) throw new Error("cancellation_failed");
}
