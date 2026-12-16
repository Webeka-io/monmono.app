import Stripe from "stripe";
import { getPlan, billingOptions } from "../access";
import { billingConfig } from "../billing/policy";
import { admin } from "../server";
import type { Credit } from "./ledger";
import { allowance, paidCredit, validVoicePrice } from "./policy";

export async function voiceCredit(user: string): Promise<Credit> {
  const plan = await getPlan(user);
  if (plan !== "premium") return { plan, limit: allowance(plan) };
  const config = billingConfig(),
    product = process.env.PACO_VOICE_STRIPE_PRODUCT_ID;
  if (!config || !product) throw Error("VOICE_PRICE");
  const { data: row, error } = await admin()
    .from("entitlements")
    .select("customer_id,subscription_id,current_period_end,status")
    .eq("user_id", user)
    .single();
  if (
    error ||
    !row?.subscription_id ||
    row.status !== "active" ||
    !row.current_period_end ||
    !row.customer_id
  )
    throw Error("VOICE_PLAN");
  // Stripe TEST only. Read back the paid invoice and period for this customer.
  // A callback, a redirected page and notifications never issue credits.
  const stripe = new Stripe(config.STRIPE_SECRET_KEY, {
    telemetry: false,
    timeout: 5000,
    maxNetworkRetries: 0,
  });
  const sub = await stripe.subscriptions.retrieve(row.subscription_id, {
    expand: ["latest_invoice"],
  });
  const credit = paidCredit(sub, {
    subscription: row.subscription_id,
    customer: row.customer_id,
    price: config.STRIPE_PRICE_ID,
    product,
    end: row.current_period_end,
  });
  if (!credit) throw Error("VOICE_PRICE");
  return credit;
}
export async function verifiedCheckout(user: string) {
  const config = billingConfig();
  if (
    !config ||
    !process.env.PACO_VOICE_STRIPE_PRODUCT_ID ||
    !(await billingOptions(user)).checkout
  )
    return false;
  const price = await new Stripe(config.STRIPE_SECRET_KEY, {
    telemetry: false,
    timeout: 5000,
    maxNetworkRetries: 0,
  }).prices.retrieve(config.STRIPE_PRICE_ID);
  return validVoicePrice(
    price,
    config.STRIPE_PRICE_ID,
    process.env.PACO_VOICE_STRIPE_PRODUCT_ID,
  );
}
