import { pathToFileURL } from "node:url";
import Stripe from "stripe";
import { catalogue, codes, type OfferCode } from "@/lib/billing/catalogue";
import { billingConfig, billingScope } from "@/lib/billing/policy";
import { stripeProvider } from "@/lib/billing/stripe";
import { matchesTermPrice } from "@/lib/billing/stripe-subscription";

const name = "Mon Mono Premium";
const variable = (code: OfferCode) => "STRIPE_PRICE_" + code.toUpperCase();
type Env = Record<string, string | undefined>;

// Never create objects in production. Preparing the sandbox does not require
// a webhook secret or any existing product or price IDs.
async function sandbox(env: Env) {
  const key = env.STRIPE_SECRET_KEY;
  const origin = env.APP_URL;
  const account = env.STRIPE_ACCOUNT_ID;
  if (
    env.STRIPE_MODE !== "test" ||
    billingScope(env) !== "test" ||
    (env.BILLING_MODE && env.BILLING_MODE !== "test") ||
    !origin ||
    !URL.canParse(origin) ||
    new URL(origin).origin !== origin ||
    (env.SUPABASE_ENV === "local"
      ? !/^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:[0-9]+)?$/.test(origin)
      : !origin.startsWith("https://") ||
        origin === "https://monmonoapp.vercel.app") ||
    !account ||
    !/^acct_[a-zA-Z0-9]+$/.test(account) ||
    !key ||
    !/^sk_test_[a-zA-Z0-9]+$/.test(key)
  )
    throw Error("sandbox_only");
  const stripe = new Stripe(key, {
    apiVersion: Stripe.API_VERSION,
    telemetry: false,
    timeout: 7000,
    maxNetworkRetries: 1,
  });
  if ((await stripe.accounts.retrieve(null)).id !== account)
    throw Error("unexpected_account");

  const products: Stripe.Product[] = [];
  for await (const product of stripe.products.list({ limit: 100 })) {
    if (product.name === name) products.push(product);
  }
  if (
    products.length > 1 ||
    (env.STRIPE_PRODUCT_ID && products[0]?.id !== env.STRIPE_PRODUCT_ID)
  )
    throw Error("ambiguous_product");
  const product =
    products[0] ??
    (await stripe.products.create(
      { name },
      { idempotencyKey: "monmono-premium-test-v1" },
    ));
  if (
    product.livemode !== false ||
    !product.active ||
    product.name !== name ||
    !/^prod_[a-zA-Z0-9]+$/.test(product.id)
  )
    throw Error("invalid_product");
  const config = { mode: "test" as const, product: product.id };
  const ids: Record<string, string> = { STRIPE_PRODUCT_ID: product.id };
  const prices: Stripe.Price[] = [];
  for await (const price of stripe.prices.list({
    product: product.id,
    active: true,
    limit: 100,
  }))
    prices.push(price);
  const old = (env.STRIPE_PREVIOUS_PRICE_IDS ?? "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
  for (const code of codes) {
    const { months } = catalogue[code];
    const expected =
      env[variable(code)] || (code === "premium_1m" && env.STRIPE_PRICE_ID);
    const candidates = prices.filter(
      (p) =>
        p.recurring?.interval === "month" &&
        p.recurring.interval_count === months &&
        !old.includes(p.id),
    );
    if (
      candidates.length > 1 ||
      (expected && candidates[0]?.id !== expected) ||
      (candidates[0] && !matchesTermPrice(candidates[0], code, config))
    )
      throw Error("ambiguous_price");
    if (candidates.length) ids[variable(code)] = candidates[0].id;
  }
  for (const code of codes) {
    if (ids[variable(code)]) continue;
    const { months, cents } = catalogue[code];
    const price = await stripe.prices.create(
      {
        product: product.id,
        currency: "eur",
        unit_amount: cents,
        tax_behavior: "inclusive",
        recurring: {
          interval: "month",
          interval_count: months,
          usage_type: "licensed",
        },
      },
      { idempotencyKey: "monmono-" + product.id + "-" + code + "-v1" },
    );
    if (!price.active || !matchesTermPrice(price, code, config))
      throw Error("invalid_price");
    ids[variable(code)] = price.id;
  }
  return ids;
}

export async function inspectCatalogue(args: string[], env: Env) {
  if (!args.length)
    return {
      simulation: true,
      product: name,
      prices: codes.map((code) => ({
        variable: variable(code),
        currency: "eur",
        quantity: 1,
        months: catalogue[code].months,
        centimesTTC: catalogue[code].cents,
      })),
    };
  if (args.length === 1 && args[0] === "--apply-sandbox") return sandbox(env);
  if (args.length !== 1 || args[0] !== "--check")
    throw Error("invalid_command");
  const config = billingConfig(env);
  if (!config?.account || !config.prices) throw Error("invalid_config");
  const provider = stripeProvider(config);
  for (const code of codes)
    if (!(await provider.validatePrice(code))) throw Error("invalid_price");
  for (const id of config.previousPrices) {
    const prior = await provider.stripe.prices.retrieve(id);
    if (prior.id !== id || !matchesTermPrice(prior, "premium_1m", config))
      throw Error("invalid_previous_price");
  }
  await provider.validatePortal();
  return {
    lectureSeule: true,
    mode: config.mode,
    ventes: config.sales,
    compte: true,
    offres: codes,
    portail: true,
  };
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  inspectCatalogue(process.argv.slice(2), process.env).then(
    (result) => console.log(JSON.stringify(result, null, 2)),
    () => {
      console.error(
        "Contrôle Stripe interrompu. Vérifier le mode, le compte, les tarifs et le portail. Aucun secret affiché.",
      );
      process.exitCode = 1;
    },
  );
}
