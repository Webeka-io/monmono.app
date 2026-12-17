import { createHash } from "node:crypto";
import Stripe from "stripe";
import { z } from "zod";
import {
  billingConfig,
  canSubscribe,
  offerForPrice,
  portalConfigured,
  priceFor,
  validStripeKey,
  type BillingConfig,
} from "./policy";
import { offer } from "./offer";
import { catalogue, isOffer, type OfferCode } from "./catalogue";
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
  account?: string;
  objectId?: string;
  mode: BillingConfig["mode"];
};
type Notification =
  | EventRef
  | (Omit<EventRef, "customerId"> &
      ({ chargeId: string } | { invoiceId: string } | { intentId: string }));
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
  "customer.deleted",
  "charge.updated",
  "refund.created",
  "refund.updated",
  "refund.failed",
  "credit_note.created",
  "credit_note.updated",
  "credit_note.voided",
  "charge.dispute.funds_withdrawn",
  "charge.dispute.funds_reinstated",
  "charge.refunded",
  "charge.dispute.created",
  "charge.dispute.updated",
  "charge.dispute.closed",
]);
const customerId = z.string().regex(/^cus_[\w-]{1,128}$/);

function client(config: BillingConfig) {
  if (!validStripeKey(config.mode, config.key))
    throw new Error("mode_mismatch");
  return new Stripe(config.key.trim(), {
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
  if (
    event.livemode !== (config.mode === "live") ||
    event.account ||
    event.context
  )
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
      id: z
        .string()
        .regex(/^[\w-]{1,190}$/)
        .optional(),
      object: z.string(),
      livemode: z.boolean().optional(),
      mode: z.string().optional(),
      customer: value.nullish(),
      charge: value.nullish(),
      invoice: value.nullish(),
      payment_intent: value.nullish(),
    })
    .parse(event.data.object);
  const expected = event.type.startsWith("checkout.")
    ? "checkout.session"
    : event.type === "customer.deleted"
      ? "customer"
      : event.type.startsWith("customer.")
        ? "subscription"
        : event.type.startsWith("charge.dispute.")
          ? "dispute"
          : event.type.split(".")[0];
  // Refund objects do not include livemode on this SDK version. Verify
  // their charge in the configured account before associating any user.
  if (
    object.object !== expected ||
    (object.livemode !== undefined
      ? object.livemode !== event.livemode
      : !["refund", "customer"].includes(expected)) ||
    (config.account && !object.id)
  )
    throw new Error("event_object");
  if (expected === "checkout.session" && object.mode !== "subscription")
    return null;
  const fields = {
    id: event.id,
    type: event.type,
    mode: config.mode,
    ...(object.id && { objectId: object.id }),
    ...(config.account && { account: config.account }),
  };
  if (expected === "customer")
    return { ...fields, customerId: customerId.parse(object.id) };
  if (expected === "credit_note" && object.invoice)
    return {
      ...fields,
      invoiceId: z
        .string()
        .regex(/^in_[\w-]+$/)
        .parse(ref(object.invoice)),
    };
  if (
    expected === "dispute" ||
    expected === "refund" ||
    (expected === "charge" && !object.customer)
  ) {
    if (object.charge)
      return {
        ...fields,
        chargeId: z
          .string()
          .regex(/^ch_[\w-]+$/)
          .parse(ref(object.charge)),
      };
    if (object.payment_intent)
      return {
        ...fields,
        intentId: z
          .string()
          .regex(/^pi_[\w-]+$/)
          .parse(ref(object.payment_intent)),
      };
    if (expected === "charge") return null;
    throw new Error("event_link");
  }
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

type CheckoutOptions = {
  success: string;
  cancel: string;
  key: string;
  offer?: OfferCode;
};

export function stripeProvider(config: BillingConfig) {
  const stripe = client(config);
  const { mode, origin } = config;
  const live = mode === "live";
  const portalReturnUrl = origin + "/app/parametres#mon-abonnement";
  let verification: Promise<void> | undefined;
  async function checkAccount() {
    if (!config.account) {
      if (live || config.prices || config.portalConfigurationId)
        throw Error("unverified_account");
      return; // Local legacy monthly test fixture.
    }
    verification ??= stripe.accounts.retrieve(null).then((account) => {
      if (account.id !== config.account || account.object !== "account")
        throw Error("unexpected_account");
    });
    return verification;
  }

  async function owned(id: string, userId: string, allowDeleted = false) {
    await checkAccount();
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
    const managed = await owned(customer, userId, true);
    if (!managed)
      return {
        ...(await snapshot(stripe, config, null)),
        status: "canceled",
        customer_deleted: true,
      };
    return snapshot(
      stripe,
      config,
      await subscriptionFor(stripe, config, customer, userId, managed.legacy),
    );
  }
  async function validatePrice(code: OfferCode = "premium_1m") {
    const price = isOffer(code) && priceFor(config, code);
    if (!price) return false;
    await checkAccount();
    const data = await stripe.prices.retrieve(price, { expand: ["product"] });
    return (
      data.id === price &&
      data.active === true &&
      matchesPrice(data, config) &&
      typeof data.product !== "string" &&
      !data.product.deleted &&
      (!config.prices || data.product.name === "Mon Mono Premium") &&
      data.product.active === true &&
      data.product.livemode === live
    );
  }
  async function validatePortal() {
    const id = config.portalConfigurationId;
    if (!portalConfigured(mode, id)) throw new Error("invalid_portal");
    await checkAccount();
    if (id) {
      // The Webeka account may also serve other applications. Never discover
      // the live configuration by listing portals or by matching a name.
      const portal = await stripe.billingPortal.configurations.retrieve(id);
      const features = portal.features;
      if (
        portal.id !== id ||
        portal.active !== true ||
        portal.livemode !== live ||
        portal.is_default !== false ||
        portal.application !== null ||
        portal.metadata?.app !== "monmono" ||
        portal.metadata.product !== config.product ||
        portal.default_return_url !== portalReturnUrl ||
        portal.login_page?.enabled !== false ||
        portal.login_page.url ||
        features?.invoice_history?.enabled !== true ||
        features.payment_method_update?.enabled !== true ||
        features.customer_update?.enabled !== false ||
        features.subscription_update?.enabled !== false ||
        features.subscription_cancel?.enabled !== false ||
        features.subscription_pause?.enabled !== false
      )
        throw new Error("invalid_portal");
      return id;
    }
    // Legacy test fixtures use the isolated sandbox's default portal.
    if (live) throw new Error("invalid_portal");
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
    return configuration.id;
  }
  async function checkPortalCustomer(customer: string, userId: string) {
    // A portal is scoped to a Customer, not to a product. Check ownership
    // before inspecting that customer's subscriptions or invoice history.
    if (!live && !config.portalConfigurationId) return owned(customer, userId);
    if (!(await subscription(customer, userId)))
      throw new Error("unmanaged_subscription");
    for await (const invoice of stripe.invoices.list({
      customer,
      limit: 100,
    })) {
      if (
        invoice.livemode !== live ||
        ref(invoice.customer) !== customer ||
        !invoice.parent?.subscription_details?.subscription ||
        invoice.lines.has_more !== false ||
        !invoice.lines.data.length ||
        invoice.lines.data.some(
          (line) => line.pricing?.price_details?.product !== config.product,
        )
      )
        throw new Error("unmanaged_invoice");
    }
  }
  async function listSessions(
    customer: string,
    status: "open" | "complete" = "open",
  ) {
    const all: Stripe.Checkout.Session[] = [];
    let cursor: string | undefined;
    for (;;) {
      const sessions: Stripe.ApiList<Stripe.Checkout.Session> =
        await stripe.checkout.sessions.list({
          ...(cursor && { starting_after: cursor }),
          customer,
          status,
          limit: 100,
          ...(status === "open"
            ? { expand: ["data.line_items"] }
            : { created: { gte: Math.floor(Date.now() / 1000) - 86400 } }),
        });
      all.push(...sessions.data);
      if (sessions.has_more === false) return all;
      const next = sessions.data.at(-1)?.id;
      if (!next || next === cursor || all.length > 10000)
        throw Error("ambiguous_checkout");
      cursor = next;
    }
  }
  // A finished session may be visible before the corresponding subscription.
  // Never start a second payment while the first one can still be collected.
  async function ensureSettled(
    customer: string,
    known: Stripe.Subscription | null,
  ) {
    for (const session of await listSessions(customer, "complete")) {
      if (
        session.status !== "complete" ||
        session.livemode !== live ||
        ref(session.customer) !== customer ||
        session.mode !== "subscription" ||
        session.payment_status !== "paid" ||
        !known ||
        ref(session.subscription) !== known.id
      )
        throw Error("checkout_pending");
    }
  }
  function compatible(
    session: Stripe.Checkout.Session,
    customer: string,
    userId: string,
    options: CheckoutOptions,
  ) {
    const { app, owner } = marker(mode, userId);
    const line = session.line_items?.data[0];
    const code = options.offer ?? "premium_1m";
    const price = priceFor(config, code);
    if (
      session.metadata?.app === app &&
      session.metadata.owner === owner &&
      session.metadata.price &&
      session.metadata.price !== price &&
      offerForPrice(config, session.metadata.price)
    )
      throw Error("checkout_pending");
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
      (config.termsVersion && session.metadata.terms !== config.termsVersion) ||
      session.success_url !== options.success ||
      session.cancel_url !== options.cancel ||
      session.line_items?.has_more !== false ||
      session.line_items.data.length !== 1 ||
      line?.price?.id !== price ||
      !line?.price ||
      !matchesPrice(line.price, config) ||
      line.quantity !== 1 ||
      session.amount_total !== catalogue[code].cents ||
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
    stripe,
    current,
    checkAccount,
    validatePrice,
    validatePortal,
    async resolveEvent(event: Notification): Promise<EventRef | null> {
      await checkAccount();
      if (event.mode !== mode || event.account !== config.account)
        throw Error("mode_mismatch");
      if ("customerId" in event) return event;
      const [reference, item] =
        "chargeId" in event
          ? ([
              event.chargeId,
              await stripe.charges.retrieve(event.chargeId),
            ] as const)
          : "invoiceId" in event
            ? ([
                event.invoiceId,
                await stripe.invoices.retrieve(event.invoiceId),
              ] as const)
            : ([
                event.intentId,
                await stripe.paymentIntents.retrieve(event.intentId),
              ] as const);
      if (item.id !== reference || item.livemode !== live)
        throw new Error("mode_mismatch");
      if (!item.customer) return null;
      return {
        id: event.id,
        type: event.type,
        account: event.account,
        objectId: event.objectId,
        mode,
        customerId: customerId.parse(ref(item.customer)),
      };
    },
    async createCustomer(userId: string) {
      if (!config.sales || !userId) throw new Error("sales_closed");
      await checkAccount();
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
      const code = options.offer ?? "premium_1m";
      const price = isOffer(code) && priceFor(config, code);
      if (!price) throw Error("invalid_offer");
      const managed = await owned(customer, userId);
      if (!(await validatePrice(code)))
        throw new Error(
          code === "premium_1m" ? "invalid_monthly_price" : "invalid_offer",
        );
      // Read open sessions first. A concurrent completion either reuses this
      // same URL or is visible in the subsequent subscription lookup.
      const open = await listSessions(customer);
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
      await ensureSettled(customer, existing);
      const metadata = {
        ...marker(mode, userId),
        price,
        ...(config.termsVersion && { terms: config.termsVersion }),
      };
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
      const id = await validatePortal();
      await checkPortalCustomer(customer, userId);
      const session = await stripe.billingPortal.sessions.create({
        configuration: id,
        customer,
        locale: "fr",
        return_url: portalReturnUrl,
      });
      if (
        session.livemode !== live ||
        session.customer !== customer ||
        ref(session.configuration) !== id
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
      const before = await snapshot(stripe, config, sub);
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
      const sessions = await listSessions(customer);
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
        const closed = await stripe.checkout.sessions.expire(session.id);
        if (
          closed.id !== session.id ||
          closed.status !== "expired" ||
          closed.livemode !== live
        )
          throw Error("checkout_pending");
      }
      // Only account erasure cancels immediately. Never use for a renewal change.
      // A completion can race expiration. Inspect the provider a second time
      // and keep live customers/invoices intact for statutory accounting.
      if (live) {
        if ((await listSessions(customer)).length)
          throw Error("checkout_pending");
        const active = await subscription(customer, userId);
        await ensureSettled(customer, active);
        if (active && !canSubscribe(active.status)) {
          await stripe.subscriptions.cancel(active.id, {
            prorate: false,
            invoice_now: false,
          });
          const after = await subscription(customer, userId);
          if (!canSubscribe(after?.status ?? null))
            throw Error("cancellation_failed");
        }
        return;
      }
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
