import { planWithPeriod, billingOptions, quotaPeriod } from "../access";
import { billingConfig } from "../billing/policy";
import { stripeProvider } from "../billing/stripe";
import type { Credit } from "./ledger";
import { allowance } from "./policy";

export async function voiceCredit(user: string): Promise<Credit> {
  const { plan, paid } = await planWithPeriod(user);
  if (!paid)
    return {
      plan,
      limit: allowance(plan),
      ...(plan === "pilot" ? await quotaPeriod(user, plan) : {}),
    };
  // A paid pilot can still use the full purchased period. Never add two
  // balances together. Only the server's paid invoice can open this window.
  if (
    !paid.paid_from ||
    !paid.paid_until ||
    !paid.invoice_id ||
    !paid.subscription_id ||
    !paid.customer_id
  )
    throw Error("VOICE_PERIOD_NOT_VERIFIED");
  return {
    plan: "premium",
    limit: allowance("premium"),
    ...(await quotaPeriod(user, "premium")),
  };
}
export async function verifiedCheckout(user: string) {
  const config = billingConfig();
  return (
    !!config?.sales &&
    (await billingOptions(user)).checkout &&
    (await stripeProvider(config).validatePrice())
  );
}
