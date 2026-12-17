import { pathToFileURL } from "node:url";
import { codes } from "@/lib/billing/catalogue";
import { checkCommerceRelease } from "@/lib/billing/commerce-release";
import { billingConfig, type BillingConfig } from "@/lib/billing/policy";
import { stripeProvider } from "@/lib/billing/stripe";

type Provider = ReturnType<typeof stripeProvider>;
type Result = "OK" | "DENIED" | "AUTH" | "MISSING" | "INVALID" | "UNVERIFIED";

// Never print SDK errors. They can contain identifying information.
async function status(read: () => Promise<boolean>): Promise<Result> {
  try {
    return (await read()) ? "OK" : "INVALID";
  } catch (error) {
    switch ((error as { statusCode?: number } | null)?.statusCode) {
      case 401:
        return "AUTH";
      case 403:
        return "DENIED";
      case 404:
        return "MISSING";
      default:
        return "UNVERIFIED";
    }
  }
}

export async function inspectReads(
  config: BillingConfig,
  provider: Provider = stripeProvider(config),
) {
  if (
    config.mode !== "live" ||
    config.sales !== false ||
    !config.account ||
    !config.portalConfigurationId ||
    !config.key.startsWith("rk_live_")
  )
    throw Error("scope");

  const checks: Record<string, Result> = {};
  checks.account = await status(async () => {
    await provider.checkAccount();
    return true;
  });
  if (checks.account !== "OK") return checks;

  for (const code of codes)
    checks[code] = await status(() => provider.validatePrice(code));
  checks.portal = await status(
    async () =>
      (await provider.validatePortal()) === config.portalConfigurationId,
  );

  // The account is shared. Only request empty time ranges from before Stripe
  // existed. No user identifiers, sample records, pagination or write probes.
  const filter = { created: { lt: 1 }, limit: 1 };
  const { stripe } = provider;
  const lists = {
    customers: () => stripe.customers.list(filter),
    subscriptions: () => stripe.subscriptions.list(filter),
    invoices: () => stripe.invoices.list(filter),
    checkout: () => stripe.checkout.sessions.list(filter),
    payment_intents: () => stripe.paymentIntents.list(filter),
    charges: () => stripe.charges.list(filter),
    refunds: () => stripe.refunds.list(filter),
    credit_notes: () => stripe.creditNotes.list(filter),
    disputes: () => stripe.disputes.list(filter),
    balance_transactions: () => stripe.balanceTransactions.list(filter),
  };
  for (const [name, read] of Object.entries(lists)) {
    checks[name] = await status(async () => {
      const result = await read();
      return (
        result.object === "list" &&
        result.data.length === 0 &&
        result.has_more === false
      );
    });
  }
  return checks;
}

async function main() {
  const env = process.env;
  const config = billingConfig(env);
  if (
    env.VERCEL_PROJECT_ID !== "prj_9tuKqqlpeH1I0bbouWCSYdLs9cPo" ||
    env.MONMONO_STRIPE_AUDIT !== "readonly" ||
    checkCommerceRelease(env) !== "management" ||
    !config
  )
    throw Error("scope");
  const results = await inspectReads(config);
  for (const [key, result] of Object.entries(results))
    console.log("MONMONO_STRIPE_READ_" + key + "=" + result);
  if (Object.values(results).some((result) => result !== "OK"))
    process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main().catch(() => {
    console.error("MONMONO_STRIPE_READ_STOP");
    process.exitCode = 1;
  });
