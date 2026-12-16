import { createHash } from "node:crypto";
import Stripe from "stripe";
import { z } from "zod";
import { billingConfig, canSubscribe, type BillingConfig } from "./policy";
import { offer } from "./offer";
import {
  marker,
  matchesPrice,
  ref,
  snapshot,
  subscriptionFor,
  type Snapshot,
} from "./stripe-subscription";

export type { Snapshot };
export type EventRef = {
  id: string;
  type: string;
  customerId: string;
  mode: BillingConfig["mode"];
};
type Notification =
  EventRef | (Omit<EventRef, "customerId"> & { chargeId: string });
const supported = new Set([
  "checkout.session.completed",
  "checkout.session.async_payment_failed",
  "checkout.session.async_payment_succeeded",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "customer.subscription.paused",
  "customer.subscription.resumed",
  "invoice.paid",
  "invoice.payment_succeeded",
  "invoice.payment_failed",
  "invoice.payment_action_required",
  "invoice.marked_uncollectible",
  "invoice.voided",
  "charge.refunded",
  "charge.dispute.created",
  "charge.dispute.updated",
  "charge.dispute.closed",
]);
const customerId = z.string().regex(/^cus_[\w-]{1,128}$/);

function client(config: BillingConfig) {
  if (!config.key.startsWith("sk_" + config.mode + "_"))
    throw new Error("mode_mismatch");
  return new Stripe(config.key, {
    telemetry: false,
    timeout: 7000,
    maxNetworkRetries: 1,
    apiVersion: Stripe.API_VERSION,
  });
}

export function verifyEvent(
  raw: Buffer,
  signature: string,
  config: BillingConfig,
): Notification | null {
  const event = client(config).webhooks.constructEvent(
    raw,
    signature,
    config.secret,
    300,
  );
  const timestamp = signature
    .split(",")
    .filter((part) => part.startsWith("t="));
  if (
    timestamp.length !== 1 ||
    !/^t=\d+$/.test(timestamp[0]) ||
    Math.abs(Date.now() / 1000 - Number(timestamp[0].slice(2))) > 300
  )
    throw new Error("stale_signature");
  if (event.livemode !== (config.mode === "live") || event.account)
    throw new Error("mode_mismatch");
  if (!supported.has(event.type)) return null;
  if (
    event.api_version !== Stripe.API_VERSION ||
    !/^evt_[\w-]+$/.test(event.id)
  )
    throw new Error("event_format");
  const value = z.union([z.string(), z.object({ id: z.string() })]);
  const object = z
    .object({
      object: z.string(),
      livemode: z.boolean(),
      mode: z.string().optional(),
      customer: value.nullish(),
      charge: value.nullish(),
    })
    .parse(event.data.object);
  const expected = event.type.startsWith("checkout.")
    ? "checkout.session"
    : event.type.startsWith("customer.")
      ? "subscription"
      : event.type.startsWith("charge.dispute.")
        ? "dispute"
        : event.type.split(".")[0];
  if (object.object !== expected || object.livemode !== event.livemode)
    throw new Error("event_object");
  if (expected === "checkout.session" && object.mode !== "subscription")
    return null;
  const fields = { id: event.id, type: event.type, mode: config.mode };
  if (expected === "dispute")
    return {
      ...fields,
      chargeId: z
        .string()
        .regex(/^ch_[\w-]+$/)
        .parse(ref(object.charge)),
    };
  if (!object.customer && expected === "charge") return null;
  return { ...fields, customerId: customerId.parse(ref(object.customer)) };
}

function hosted(address: string | null, host: string) {
  if (address) {
    const url = new URL(address);
    if (url.origin === "https://" + host && !url.username && !url.password)
      return address;
  }
  throw new Error("stripe_url");
}
function idempotencyKey(...fields: unknown[]) {
  return createHash("sha256").update(JSON.stringify(fields)).digest("hex");
}

type CheckoutOptions = { success: string; cancel: string; key: string };

export function stripeProvider(config: BillingConfig) {
  const stripe = client(config);
  const { mode, price, origin } = config;
  const live = mode === "live";

  async function owned(id: string, userId: string, allowDeleted = false) {
    const customer = await stripe.customers.retrieve(customerId.parse(id));
    if (customer.id !== id) throw new Error("unmanaged_customer");
    if (customer.deleted) {
      if (allowDeleted) return null;
      throw new Error("deleted_customer");
    }
    const { app, owner } = marker(mode, userId);
    const legacy =
      mode === "test" &&
      customer.metadata.app === "monmono-test-v1" &&
      !customer.metadata.owner;
    if (
      !userId ||
      customer.livemode !== live ||
      (!legacy &&
        (customer.metadata.app !== app || customer.metadata.owner !== owner))
    )
      throw new Error("unmanaged_customer");
    return { legacy };
  }

  async function subscription(customer: string, userId: string) {
    const managed = await owned(customer, userId);
    return subscriptionFor(stripe, config, customer, userId, !!managed?.legacy);
  }
  async function current(customer: string, userId: string) {
    return snapshot(stripe, mode, await subscription(customer, userId));
  }
  async function validatePrice() {
    const data = await stripe.prices.retrieve(price, { expand: ["product"] });
    return (
      data.id === price &&
      data.active === true &&
      matchesPrice(data, config) &&
      typeof data.product !== "string" &&
      !data.product.deleted &&
      data.product.active === true &&
      data.product.livemode === live
    );
  }
  async function openSessions(customer: string) {
    const sessions = await stripe.checkout.sessions.list({
      customer,
      status: "open",
      limit: 100,
      expand: ["data.line_items"],
    });
    if (sessions.has_more !== false) throw new Error("ambiguous_checkout");
    return sessions.data;
  }
  function compatible(
    session: Stripe.Checkout.Session,
    customer: string,
    userId: string,
    options: CheckoutOptions,
  ) {
    const { app, owner } = marker(mode, userId);
    const line = session.line_items?.data[0];
    if (
      session.livemode !== live ||
      ref(session.customer) !== customer ||
      session.mode !== "subscription" ||
      session.locale !== "fr" ||
      session.status !== "open" ||
      !(session.expires_at > Date.now() / 1000) ||
      session.metadata?.app !== app ||
      session.metadata.owner !== owner ||
      session.metadata.price !== price ||
      session.success_url !== options.success ||
      session.cancel_url !== options.cancel ||
      session.line_items?.has_more !== false ||
      session.line_items.data.length !== 1 ||
      line?.price?.id !== price ||
      line.quantity !== 1 ||
      session.amount_total !== offer.cents ||
      session.currency !== offer.currency ||
      session.allow_promotion_codes ||
      session.adaptive_pricing?.enabled ||
      session.discounts?.length ||
      session.payment_method_types.length !== 1 ||
      session.payment_method_types[0] !== "card"
    )
      throw new Error("ambiguous_checkout");
    return {
      url: hosted(session.url, "checkout.stripe.com"),
      id: session.id,
      created: session.created,
    };
  }

  return {
    current,
    validatePrice,
    async resolveEvent(event: Notification): Promise<EventRef | null> {
      if ("customerId" in event) return event;
      const charge = await stripe.charges.retrieve(event.chargeId);
      if (charge.id !== event.chargeId || charge.livemode !== live)
        throw new Error("mode_mismatch");
      if (!charge.customer) return null;
      return {
        id: event.id,
        type: event.type,
        mode,
        customerId: customerId.parse(ref(charge.customer)),
      };
    },
    async createCustomer(userId: string) {
      if (!config.sales || !userId) throw new Error("sales_closed");
      const metadata = marker(mode, userId);
      const customer = await stripe.customers.create(
        { metadata },
        { idempotencyKey: idempotencyKey("customer", mode, metadata.owner) },
      );
      if (
        customer.livemode !== live ||
        customer.metadata.app !== metadata.app ||
        customer.metadata.owner !== metadata.owner
      )
        throw new Error("unmanaged_customer");
      return customerId.parse(customer.id);
    },
    async checkout(customer: string, userId: string, options: CheckoutOptions) {
      if (!config.sales) throw new Error("sales_closed");
      z.string().uuid().parse(options.key);
      if (
        options.success !== origin + "/premium?billing=returned" ||
        options.cancel !== origin + "/premium?billing=cancelled"
      )
        throw new Error("invalid_return");
      const managed = await owned(customer, userId);
      if (!(await validatePrice())) throw new Error("invalid_monthly_price");
      // Read open sessions first. A concurrent completion either reuses this
      // same URL or is visible in the subsequent subscription lookup.
      const open = await openSessions(customer);
      if (open.length > 1) throw new Error("ambiguous_checkout");
      const existing = await subscriptionFor(
        stripe,
        config,
        customer,
        userId,
        !!managed?.legacy,
      );
      if (!canSubscribe(existing?.status ?? null))
        throw new Error("subscription_exists");
      if (open.length)
        return {
          ...compatible(open[0], customer, userId, options),
          reused: true,
        };
      const metadata = { ...marker(mode, userId), price };
      const session = await stripe.checkout.sessions.create(
        {
          customer,
          mode: "subscription",
          locale: "fr",
          currency: offer.currency,
          line_items: [{ price, quantity: 1 }],
          metadata,
          subscription_data: { metadata },
          success_url: options.success,
          cancel_url: options.cancel,
          allowed_payment_method_types: ["card"],
          adaptive_pricing: { enabled: false },
          allow_promotion_codes: false,
          automatic_tax: { enabled: false },
          expand: ["line_items"],
        },
        {
          idempotencyKey: idempotencyKey(
            "checkout",
            mode,
            customer,
            price,
            options.key,
          ),
        },
      );
      return {
        ...compatible(session, customer, userId, options),
        reused: false,
      };
    },
    async portal(customer: string, userId: string) {
      await owned(customer, userId);
      const portal = await stripe.billingPortal.configurations.list({
        active: true,
        is_default: true,
        limit: 2,
      });
      const configuration = portal.data[0];
      const features = configuration?.features;
      if (
        portal.has_more !== false ||
        portal.data.length !== 1 ||
        configuration.livemode !== live ||
        !configuration.active ||
        !configuration.is_default ||
        features.subscription_update.enabled ||
        !features.invoice_history.enabled ||
        !features.payment_method_update.enabled ||
        (features.subscription_cancel.enabled &&
          features.subscription_cancel.mode !== "at_period_end")
      )
        throw new Error("invalid_portal");
      const session = await stripe.billingPortal.sessions.create({
        configuration: configuration.id,
        customer,
        locale: "fr",
        return_url: origin + "/app/parametres#mon-abonnement",
      });
      if (
        session.livemode !== live ||
        session.customer !== customer ||
        ref(session.configuration) !== configuration.id
      )
        throw new Error("invalid_portal");
      return hosted(session.url, "billing.stripe.com");
    },
    async setRenewal(
      customer: string,
      userId: string,
      id: string,
      renew: boolean,
      key: string,
      expectedEnd: string | null,
    ): Promise<Snapshot> {
      const sub = await subscription(customer, userId);
      if (!sub || sub.id !== id) throw new Error("subscription_mismatch");
      const before = await snapshot(stripe, mode, sub);
      if (!renew && before.status === "canceled") return before;
      const end = Date.parse(before.current_period_end!);
      if (
        (renew && !expectedEnd) ||
        (expectedEnd !== null && Date.parse(expectedEnd) !== end)
      )
        throw new Error("period_mismatch");
      if (
        !key ||
        sub.schedule ||
        sub.pending_update ||
        !["active", "past_due", "unpaid"].includes(sub.status) ||
        (before.cancel_at && Date.parse(before.cancel_at) !== end)
      )
        throw new Error("subscription_mismatch");
      if (
        renew &&
        (before.status !== "active" || !before.invoice_id || end <= Date.now())
      )
        throw new Error("period_mismatch");
      if (
        before.cancel_at_period_end === !renew &&
        (!renew || !before.cancel_at)
      )
        return before;
      // A transport failure can come after Stripe applied the operation.
      // Always read back before reporting the outcome or attempting a retry.
      try {
        await stripe.subscriptions.update(
          id,
          { cancel_at_period_end: !renew, proration_behavior: "none" },
          {
            idempotencyKey: idempotencyKey(
              "renewal",
              mode,
              customer,
              id,
              key,
              end,
              renew,
            ),
          },
        );
      } catch {
        // Same verification below, regardless of the mutation response.
      }
      const after = await current(customer, userId);
      if (after.subscription_id !== id)
        throw new Error("subscription_mismatch");
      if (!renew && after.status === "canceled") return after;
      if (after.current_period_end !== before.current_period_end)
        throw new Error("period_mismatch");
      if (
        after.cancel_at_period_end !== !renew ||
        (renew
          ? after.cancel_at !== null || after.invoice_id !== before.invoice_id
          : after.cancel_at !== before.current_period_end)
      )
        throw new Error("unconfirmed_renewal");
      return after;
    },
    async erase(customer: string, userId: string) {
      const managed = await owned(customer, userId, true);
      if (!managed) return;
      await subscriptionFor(stripe, config, customer, userId, managed.legacy);
      const sessions = await openSessions(customer);
      const { app, owner } = marker(mode, userId);
      for (const session of sessions) {
        if (
          session.livemode !== live ||
          ref(session.customer) !== customer ||
          session.mode !== "subscription" ||
          session.metadata?.app !== app ||
          session.metadata.owner !== owner
        )
          throw new Error("ambiguous_checkout");
        await stripe.checkout.sessions.expire(session.id);
      }
      // Only account erasure cancels immediately. Never use for a renewal change.
      const result = await stripe.customers.del(customer);
      if (!result.deleted || result.id !== customer)
        throw new Error("cancellation_failed");
    },
  };
}

export async function closeCustomer(
  customerId: string,
  userId: string,
  mode: BillingConfig["mode"],
) {
  const config = billingConfig();
  if (!config || config.mode !== mode) throw new Error("mode_mismatch");
  await stripeProvider(config).erase(customerId, userId);
}
