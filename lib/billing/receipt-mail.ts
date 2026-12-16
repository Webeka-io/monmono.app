import { z } from "zod";
import type { admin } from "@/lib/server";
import { billingConfig, billingScope } from "./policy";
import { claimMail, finishMail, type BillingRequest } from "./sync";

const dates = new Intl.DateTimeFormat("fr-FR", {
  dateStyle: "long",
  timeStyle: "long",
  timeZone: "Europe/Paris",
});

export function receiptText(
  row: Pick<
    BillingRequest,
    | "id"
    | "kind"
    | "status"
    | "mode"
    | "requested_at"
    | "confirmed_at"
    | "effective_at"
  >,
) {
  if (
    row.kind !== "cancel" ||
    row.status !== "confirmed" ||
    !row.confirmed_at ||
    !row.effective_at
  )
    throw Error("unconfirmed_receipt");
  return [
    (row.mode === "test" ? "SIMULATION · " : "") +
      "Mon Mono Premium · Résiliation",
    "Référence " + row.id,
    "",
    "Demande enregistrée le " + dates.format(new Date(row.requested_at)) + ".",
    "Confirmation du " + dates.format(new Date(row.confirmed_at)) + ".",
    "Date d’effet de la résiliation le " +
      dates.format(new Date(row.effective_at)) +
      ".",
    "Dates et heures de Paris.",
    "",
    "Le renouvellement automatique a été désactivé. Les factures déjà dues restent à régler. Tes bilans restent enregistrés.",
    "Ce justificatif concerne cette demande. Tu peux vérifier les changements ultérieurs dans Paramètres, rubrique Mon abonnement.",
    "",
  ].join("\n");
}

type Db = ReturnType<typeof admin>;
type Delivery = "mail" | "simulate-mail";

function sender() {
  const {
    BILLING_EMAIL_ENABLED: enabled,
    BILLING_RESEND_KEY: key,
    BILLING_EMAIL_FROM: from,
  } = process.env;
  return billingConfig()?.mode === "live" &&
    enabled === "true" &&
    key &&
    /^re_[A-Za-z0-9._-]{8,}$/.test(key) &&
    from &&
    z.email().safeParse(from).success &&
    /@monmono\.app$/i.test(from)
    ? { key, from }
    : null;
}

export function mailReady(delivery: Delivery) {
  return delivery === "simulate-mail"
    ? billingScope() === "test" && process.env.BILLING_MODE === "test"
    : !!sender();
}

async function submit(db: Db, row: BillingRequest, delivery: Delivery) {
  const text = receiptText(row);
  if (delivery === "simulate-mail" && row.mode === "test") return "simulated";
  const config = sender();
  if (delivery !== "mail" || row.mode !== "live" || !config) return "queued";
  const {
    data: { user },
    error,
  } = await db.auth.admin.getUserById(row.user_id);
  if (
    error ||
    user?.id !== row.user_id ||
    !user.email_confirmed_at ||
    !z.email().safeParse(user.email).success
  )
    return "queued";
  // Resend's idempotency window is 24h. The claim RPC stops retries at
  // 23h from first attempt and serializes workers, including crash recovery.
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(10000),
    headers: {
      authorization: "Bearer " + config.key,
      "content-type": "application/json",
      "Idempotency-Key": "billing-cancel/" + row.id,
    },
    body: JSON.stringify({
      from: config.from,
      to: [user.email],
      subject: "Mon Mono Premium · Confirmation de ta résiliation",
      text,
    }),
  });
  if (!response.ok) return "queued";
  // API acceptance is not evidence that a message reached the inbox.
  return z.object({ id: z.uuid() }).safeParse(await response.json()).success
    ? "accepted"
    : "queued";
}

export async function dispatchReceipt(db: Db, id: string, delivery: Delivery) {
  if (!mailReady(delivery)) return "disabled";
  const row = await claimMail(db, id);
  if (!row) return "skipped";
  const state = await submit(db, row, delivery).catch(() => "queued" as const);
  await finishMail(db, id, row.email_attempts, state);
  return state;
}
