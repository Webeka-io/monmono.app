import { createHash } from "node:crypto";
import type { BillingConfig } from "@/lib/billing/policy";

export function stripeFixture(
  cfg: BillingConfig,
  userId: string,
  customerId: string,
  subscriptionId = "sub_test",
) {
  const start = Math.floor(Date.now() / 1000) - 86400,
    end = start + 30 * 86400;
  const livemode = cfg.mode === "live";
  const app = "monmono-" + cfg.mode + "-v2",
    owner = createHash("sha256")
      .update(app + ":" + userId)
      .digest("hex");
  const price = {
    id: cfg.price,
    object: "price",
    active: true,
    livemode,
    product: cfg.product,
    currency: "eur",
    unit_amount: 999,
    unit_amount_decimal: "999",
    recurring: { interval: "month", interval_count: 1, usage_type: "licensed" },
    billing_scheme: "per_unit",
    type: "recurring",
    tax_behavior: "inclusive",
    transform_quantity: null,
  };
  const customer = {
    id: customerId,
    metadata: { app, owner },
    livemode,
    object: "customer",
  };
  const charge = {
    id: "ch_test",
    customer: customerId,
    livemode,
    paid: true,
    amount: 999,
    amount_refunded: 0,
    refunded: false,
    disputed: false,
    currency: "eur",
    status: "succeeded",
  };
  const intent = {
    id: "pi_test",
    customer: customerId,
    status: "succeeded",
    amount_received: 999,
    currency: "eur",
    latest_charge: charge,
    livemode,
  };
  const invoice = {
    id: "in_test",
    object: "invoice",
    livemode,
    customer: customerId,
    currency: "eur",
    status: "paid",
    amount_paid: 999,
    amount_due: 999,
    amount_remaining: 0,
    total: 999,
    amount_paid_off_stripe: 0,
    parent: {
      type: "subscription_details",
      subscription_details: { subscription: subscriptionId },
    },
    lines: {
      has_more: false,
      data: [
        {
          amount: 999,
          quantity: 1,
          period: { start, end },
          pricing: {
            price_details: { price: cfg.price, product: cfg.product },
          },
          parent: {
            subscription_item_details: {
              subscription_item: "si_test",
              proration: false,
            },
          },
        },
      ],
    },
    payments: {
      has_more: false,
      data: [
        {
          status: "paid",
          amount_paid: 999,
          currency: "eur",
          livemode,
          payment: { type: "payment_intent", payment_intent: "pi_test" },
        },
      ],
    },
  };
  const subscription = {
    id: subscriptionId,
    object: "subscription",
    livemode,
    customer: customerId,
    created: start,
    status: "active",
    metadata: { ...customer.metadata, price: cfg.price },
    items: {
      has_more: false,
      data: [
        {
          id: "si_test",
          quantity: 1,
          price,
          current_period_start: start,
          current_period_end: end,
        },
      ],
    },
    pause_collection: null,
    cancel_at_period_end: false,
    cancel_at: null as number | null,
    latest_invoice: invoice,
  };
  return { customer, subscription, price, intent };
}
