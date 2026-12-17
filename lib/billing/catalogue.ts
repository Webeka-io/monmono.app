// Public prices, inclusive of tax. External Price identifiers never cross
// the server boundary. Only cents (never monthlyCents) can reach Checkout.
export const codes = ["premium_1m", "premium_3m", "premium_6m"] as const;
export type OfferCode = (typeof codes)[number];
const monthly = 999;
function term(code: OfferCode, months: 1 | 3 | 6, cents: number) {
  return Object.freeze({
    code,
    months,
    cents,
    label: "Premium " + months + " mois",
    monthlyCents: Math.floor((cents * 2 + months) / (2 * months)),
    savingCents: monthly * months - cents,
  });
}
export const catalogue = Object.freeze({
  premium_1m: term("premium_1m", 1, monthly),
  premium_3m: term("premium_3m", 3, 2499),
  premium_6m: term("premium_6m", 6, 3999),
});
export function isOffer(code: unknown): code is OfferCode {
  return typeof code === "string" && Object.hasOwn(catalogue, code);
}
