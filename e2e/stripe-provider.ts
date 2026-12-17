import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { catalogue } from "../lib/billing/catalogue";
import { stripeFixture } from "../tests/stripe-fixture";

// Serves only the subset consumed by the installed SDK, on loopback. The
// browser intercepts the hosted URL separately. Never collect card details.
export async function simulateStripe(userId: string, origin: string) {
  if (!["localhost", "127.0.0.1"].includes(new URL(origin).hostname))
    throw new Error("Local uniquement");
  const suffix = randomUUID().replaceAll("-", "");
  const id = "cus_" + suffix;
  const { customer, subscription, price, intent } = stripeFixture(
    {
      mode: "test",
      price: "price_test",
      product: "prod_test",
      origin,
      sales: true,
      previousPrices: [],
      key: "",
      secret: "",
    },
    userId,
    id,
    "sub_" + suffix,
  );
  subscription.latest_invoice.id = "in_" + suffix;
  Object.assign(subscription.latest_invoice, {
    status_transitions: { paid_at: Math.floor(Date.now() / 1000) - 10 },
    total_excluding_tax: null,
    total_taxes: [],
  });
  Object.assign(intent.latest_charge, {
    id: "ch_" + suffix,
    payment_intent: intent.id,
    amount_captured: 999,
    captured: true,
  });
  Object.assign(subscription.metadata, { terms: "test-v1" });
  const portal = {
    id: "bpc_test",
    livemode: false,
    active: true,
    is_default: true,
    features: {
      subscription_update: { enabled: false },
      payment_method_update: { enabled: true },
      invoice_history: { enabled: true },
      subscription_cancel: { enabled: true, mode: "at_period_end" },
    },
  };
  const session = {
    id: "cs_test_" + suffix,
    object: "checkout.session",
    livemode: false,
    customer: id,
    status: "open",
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    mode: "subscription",
    payment_method_types: ["card"],
    locale: "fr",
    metadata: { ...subscription.metadata, terms: "test-v1" },
    amount_total: 999,
    currency: "eur",
    success_url: origin + "/premium?billing=returned",
    cancel_url: origin + "/premium?billing=cancelled",
    line_items: { has_more: false, data: [{ price, quantity: 1 }] },
    url: "https://checkout.stripe.com/test",
  };
  let created = 0,
    opened = 0,
    subscribed = false;
  const list = (data: unknown[]) => ({ object: "list", has_more: false, data });
  const server = createServer(async (req, res) => {
    res.setHeader("Content-Type", "application/json");
    const reply = (data: unknown) => res.end(JSON.stringify(data));
    if (req.headers.authorization) return res.writeHead(403).end();
    const url = new URL(req.url!, "http://127.0.0.1:3227");
    const path = url.pathname.slice(4);
    const post = req.method === "POST";
    let body = "";
    for await (const chunk of req) body += chunk;
    const args = post ? new URLSearchParams(body) : url.searchParams;
    const owner = args.get("metadata[owner]") === customer.metadata.owner;
    const own = args.get("customer") === id;
    if (path === "account" && !post)
      return reply({ id: "acct_localtest", object: "account" });
    if (path.startsWith("prices/") && !post) {
      const target = path.slice(7);
      const item =
        target === "price_test"
          ? catalogue.premium_1m
          : target === "price_quarter"
            ? catalogue.premium_3m
            : target === "price_half"
              ? catalogue.premium_6m
              : null;
      if (item)
        return reply({
          ...price,
          id: target,
          unit_amount: item.cents,
          unit_amount_decimal: String(item.cents),
          recurring: { ...price.recurring, interval_count: item.months },
          product: {
            id: price.product,
            name: "Mon Mono Premium",
            livemode: false,
            active: true,
          },
        });
    }
    if (path === "customers" && post && owner) {
      created++;
      return reply(customer);
    }
    if (path === "customers/" + id) {
      if (req.method === "DELETE") return reply({ id, deleted: true });
      return reply(customer);
    }
    if (path === "invoices" && !post && own)
      return reply(list(subscribed ? [subscription.latest_invoice] : []));
    if (path === "subscriptions" && !post && own)
      return reply(list(subscribed ? [subscription] : []));
    if (path === "payment_intents/" + intent.id && !post) return reply(intent);
    if (path === "subscriptions/" + subscription.id && post && subscribed) {
      subscription.cancel_at_period_end =
        args.get("cancel_at_period_end") === "true";
      subscription.cancel_at = subscription.cancel_at_period_end
        ? subscription.items.data[0].current_period_end
        : null;
      return reply(subscription);
    }
    if (path === "billing_portal/configurations" && !post)
      return reply(list([portal]));
    if (path === "billing_portal/sessions" && own && post)
      return reply({
        configuration: portal.id,
        customer: id,
        livemode: false,
        url: "https://billing.stripe.com/test",
      });
    if (path === "checkout/sessions" && own) {
      if (!post)
        return reply(
          list(opened && session.status === "open" ? [session] : []),
        );
      if (
        owner &&
        args.get("metadata[terms]") === "test-v1" &&
        args.get("metadata[price]") === price.id &&
        args.get("line_items[0][price]") === price.id &&
        args.get("line_items[0][quantity]") === "1" &&
        args.get("mode") === "subscription" &&
        args.get("locale") === "fr" &&
        args.get("allowed_payment_method_types[0]") === "card" &&
        args.get("subscription_data[metadata][owner]") ===
          customer.metadata.owner &&
        args.get("success_url") === session.success_url &&
        args.get("cancel_url") === session.cancel_url
      ) {
        opened++;
        return reply(session);
      }
    }
    if (path === "checkout/sessions/" + session.id + "/expire" && post) {
      session.status = "expired";
      return reply(session);
    }
    res.statusCode = 400;
    reply({
      error: {
        type: "invalid_request_error",
        message: "Requête de simulation non prévue.",
      },
    });
  });
  server.listen(3227, "127.0.0.1");
  await once(server, "listening");
  return {
    customer: id,
    invoice: subscription.latest_invoice.id,
    subscription: subscription.id,
    activate() {
      subscribed = true;
      session.status = "complete";
    },
    expire() {
      subscription.status = "canceled";
      subscription.cancel_at_period_end = false;
      const item = subscription.items.data[0];
      item.current_period_end = Math.floor(Date.now() / 1000) - 1;
      item.current_period_start = item.current_period_end - 30 * 86400;
      subscription.cancel_at = item.current_period_end;
      subscription.latest_invoice.lines.data[0].period = {
        start: item.current_period_start,
        end: item.current_period_end,
      };
    },
    customers: () => created,
    sessions: () => opened,
    close() {
      server.close();
      server.closeAllConnections();
    },
  };
}
