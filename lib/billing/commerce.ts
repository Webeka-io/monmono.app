import { z } from "zod";

type Env = Record<string, string | undefined>;
export const termsRevision = "2026-12-17-v1";
export const commercePaths = {
  BILLING_CGV_URL: "/cgv",
  BILLING_SUPPORT_URL: "/assistance",
  BILLING_WITHDRAWAL_URL: "/retractation",
} as const;

// Only fields explicitly supplied for publication. Never copy a contact from
// the account owner's login, SMTP credentials or the Stripe dashboard.
export function seller(env: Env = process.env) {
  function text(input?: string) {
    const value = input?.trim();
    return value && value.length < 500 && !/[\r\n]/.test(value) ? value : null;
  }
  const email = z.email().safeParse(env.BILLING_SUPPORT_EMAIL);
  const phone = text(env.BILLING_SUPPORT_PHONE);
  const url = z
    .url({ protocol: /^https$/ })
    .safeParse(env.BILLING_MEDIATOR_URL);
  const mediator = url.success ? new URL(url.data) : null;
  return {
    name: text(env.BILLING_SELLER_NAME),
    registration: text(env.BILLING_SELLER_REGISTRATION),
    address: text(env.BILLING_SELLER_ADDRESS),
    vat: text(env.BILLING_SELLER_VAT),
    email: email.success ? email.data : null,
    phone: phone && /^\+?[0-9 .()-]{8,28}$/.test(phone) ? phone : null,
    mediatorName: text(env.BILLING_MEDIATOR_NAME),
    mediatorAddress: text(env.BILLING_MEDIATOR_ADDRESS),
    mediatorUrl:
      mediator && !mediator.username && !mediator.password
        ? mediator.href
        : null,
  };
}

export function approvedTerms(env: Env = process.env) {
  return (
    env.BILLING_LEGAL_APPROVED === "true" &&
    env.BILLING_CGV_VERSION === termsRevision &&
    Object.values(seller(env)).every(Boolean)
  );
}

export function receiptSenderReady(env: Env = process.env) {
  const from = env.BILLING_EMAIL_FROM;
  return !!(
    env.BILLING_EMAIL_ENABLED === "true" &&
    /^re_[A-Za-z0-9._-]{8,}$/.test(env.BILLING_RESEND_KEY ?? "") &&
    from &&
    z.email().safeParse(from).success &&
    from.endsWith("@monmono.app")
  );
}
