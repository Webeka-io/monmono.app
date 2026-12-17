import { planWithPeriod, billingOptions, quotaPeriod } from "../access";
import { billingConfig } from "../billing/policy";
import { stripeProvider } from "../billing/stripe";
import type { Credit } from "./ledger";
import { allowance } from "./policy";

export async function voiceGrant(user: string) {
  const { plan, paid } = await planWithPeriod(user);
  if (!paid) {
    const credit: Credit = {
      plan,
      limit: allowance(plan),
      ...(plan === "pilot" ? await quotaPeriod(user, plan) : {}),
    };
    return { credit, offerCode: null };
  }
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
  const credit: Credit = {
    plan: "premium",
    limit: allowance("premium"),
    ...(await quotaPeriod(user, "premium")),
  };
  return { credit, offerCode: paid.offer_code };
}

type Grant = Awaited<ReturnType<typeof voiceGrant>>;
export function sameGrant(a: Grant, b: Grant) {
  return (
    a.offerCode === b.offerCode &&
    a.credit.plan === b.credit.plan &&
    a.credit.limit === b.credit.limit &&
    a.credit.start === b.credit.start &&
    a.credit.end === b.credit.end
  );
}

export async function voiceCredit(user: string): Promise<Credit> {
  return (await voiceGrant(user)).credit;
}

export async function verifiedCheckout(user: string) {
  const config = billingConfig();
  return (
    !!config?.sales &&
    (await billingOptions(user)).checkout &&
    (await stripeProvider(config).validatePrice())
  );
}
