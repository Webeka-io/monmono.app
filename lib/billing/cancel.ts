import { after } from "next/server";
import { dispatchReceipt } from "./receipt-mail";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { admin } from "@/lib/server";
import { post, reply } from "@/lib/student-server";
import { limitBilling } from "./limit";
import { catalogue, codes, isOffer } from "./catalogue";
import { billingConfig, billingScope, type BillingConfig } from "./policy";
import { stripeProvider, type Snapshot } from "./stripe";
import {
  checkChange,
  requestChange,
  syncEvent,
  type BillingRequest,
} from "./sync";

type Db = ReturnType<typeof admin>;
type Mode = BillingConfig["mode"];
type Provider = Pick<
  ReturnType<typeof stripeProvider>,
  "current" | "setRenewal"
>;
type Action = "cancel" | "reactivate";

const confirmation = {
  confirmed: z.literal(true),
  periodEnd: z.iso.datetime({ offset: true }),
};
export const changeSchema = {
  cancel: z.strictObject({
    ...confirmation,
    periodEnd: confirmation.periodEnd.nullable(),
  }),
  reactivate: z.strictObject({
    ...confirmation,
    priceCents: z
      .int()
      .refine((cents) => codes.some((code) => catalogue[code].cents === cents)),
  }),
};

export async function lastCancellation(db: Db, mode: Mode, userId: string) {
  const { data, error } = await db
    .from("billing_requests")
    .select("*")
    .eq("mode", mode)
    .eq("user_id", userId)
    .eq("kind", "cancel")
    .eq("status", "confirmed")
    .order("confirmed_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw Error("billing_receipt");
  return data;
}

async function fresh(db: Db, row: BillingRequest) {
  const { data, error } = await db
    .from("billing_requests")
    .select("*")
    .eq("id", row.id)
    .eq("mode", row.mode)
    .eq("user_id", row.user_id)
    .eq("subscription_id", row.subscription_id)
    .eq("customer_id", row.customer_id)
    .single();
  if (error) throw Error("request_unavailable");
  return data;
}

function satisfied(row: BillingRequest, state: Snapshot, now = Date.now()) {
  if (state.subscription_id !== row.subscription_id) return false;
  const stopped =
    state.cancel_at_period_end ||
    !!state.cancel_at ||
    state.status === "canceled";
  return row.kind === "cancel"
    ? stopped
    : !stopped &&
        state.status === "active" &&
        !!state.current_period_end &&
        !!row.expected_end &&
        Date.parse(state.current_period_end) === Date.parse(row.expected_end) &&
        Date.parse(row.expected_end) > now;
}

export function renewalDecision(
  row: BillingRequest,
  state: Snapshot,
  now = Date.now(),
) {
  if (row.mode !== state.mode || row.subscription_id !== state.subscription_id)
    return "mismatch";
  if (satisfied(row, state, now)) return "verified";
  if (row.status !== "pending") return "mismatch";
  if (
    row.kind === "reactivate" &&
    (!row.expected_end ||
      Date.parse(row.expected_end) <= now ||
      state.status !== "active")
  )
    return "expired";
  // A missed due date requires manual review. Never silently move a request
  // to the next paid month or reinstate a subscription on different terms.
  if (
    row.kind === "cancel" &&
    row.expected_end === null &&
    (state.status === "past_due" || state.status === "unpaid")
  )
    return "update";
  const due = state.current_period_end;
  if (
    (due === null) !== (row.expected_end === null) ||
    (due &&
      row.expected_end &&
      Date.parse(due) !== Date.parse(row.expected_end))
  )
    return row.kind === "cancel" ? "retry" : "expired";
  if (
    !state.status ||
    state.status === "incomplete_expired" ||
    state.status === "canceled"
  )
    return "mismatch";
  return "update";
}

// Called both after a student's explicit confirmation and by the operator.
// Read again on every attempt, including compare-and-swap conflicts. Never
// replay the mutation on a conflict, even if an opposite action intervened.
export async function processChange(
  db: Db,
  mode: Mode,
  row: BillingRequest,
  provider: Provider | null,
) {
  if (row.mode !== mode) throw Error("billing_mode");
  let refusal: "retry" | "mismatch" | "expired" = "retry";
  let verified = false;
  let attempted = false;
  if (provider) {
    try {
      await syncEvent(
        db,
        {
          id: "renewal:" + randomUUID(),
          type: "billing.renewal",
          customerId: row.customer_id,
          mode,
        },
        async (customer, user) => {
          if (customer !== row.customer_id || user !== row.user_id)
            throw Error("billing_owner");
          let state = await provider.current(customer, user);
          const decision = renewalDecision(row, state);
          if (
            decision === "update" &&
            !attempted &&
            (await fresh(db, row)).status === "pending"
          ) {
            attempted = true;
            state = await provider.setRenewal(
              customer,
              user,
              row.subscription_id,
              row.kind === "reactivate",
              "renewal/" + row.id,
              row.expected_end,
            );
          }
          if (state.mode !== mode) throw Error("billing_mode");
          verified = satisfied(row, state);
          refusal =
            decision === "expired" || decision === "mismatch"
              ? decision
              : "retry";
          return state;
        },
      );
      const result = await fresh(db, row);
      if (result.status === "confirmed" && verified) return result;
      if (result.status !== "pending") return null;
    } catch {
      // Unknown outcome. The pending row survives network and DB failures.
      refusal = "retry";
    }
  }
  if (row.status !== "pending") return null;
  await checkChange(db, row.id, refusal).catch(() => {});
  if (refusal !== "retry") return null;
  if (
    !row.expected_end ||
    Date.parse(row.expected_end) <= Date.now() + 72 * 3600_000
  )
    console.error("BILLING_RENEWAL_URGENT", mode);
  return row;
}

const changed = () =>
  reply(
    {
      ok: false,
      error:
        "L’abonnement a changé. Vérifie les informations dans tes paramètres.",
    },
    409,
  );

export async function changeRenewal(req: Request, kind: Action) {
  try {
    const me = await post(req, changeSchema[kind], 1024);
    if (!me)
      return reply(
        { ok: false, error: "Vérifie ta connexion et ta confirmation." },
        400,
      );
    if (!(await limitBilling(me.userId, kind)))
      return reply({ ok: false, error: "Réessaie dans une minute." }, 429);
    const mode = billingScope();
    const config = billingConfig();
    if (!mode || (kind === "reactivate" && !config))
      return reply(
        { ok: false, error: "Service temporairement indisponible." },
        503,
      );
    const db = admin();
    const rights = db.from("entitlements");
    const query =
      kind === "cancel"
        ? rights.select("subscription_id")
        : rights.select("subscription_id,offer_code");
    const { data, error } = await query
      .eq("user_id", me.userId)
      .eq("stripe_mode", mode)
      .maybeSingle();
    if (error) throw Error("billing_read");
    if (!data?.subscription_id) return changed();
    if (kind === "reactivate") {
      if (!("offer_code" in data)) return changed();
      const code = data.offer_code ?? "premium_1m";
      if (
        !isOffer(code) ||
        !("priceCents" in me.body) ||
        me.body.priceCents !== catalogue[code].cents
      )
        return changed();
    }
    const row = await requestChange(
      db,
      me.userId,
      mode,
      kind,
      data.subscription_id,
      me.body.periodEnd,
    );
    const result = await processChange(
      db,
      mode,
      row,
      config?.mode === mode ? stripeProvider(config) : null,
    );
    if (!result) return changed();
    if (result.status === "pending")
      return reply(
        { ok: true, pending: true, requestedAt: result.requested_at },
        202,
      );
    if (
      kind === "cancel" &&
      mode === "live" &&
      result.email_state === "queued"
    ) {
      // Best effort only. The operation has already committed the outbox row.
      after(async () => {
        await dispatchReceipt(db, result.id, "mail").catch(() =>
          console.error("BILLING_MAIL_RETRY"),
        );
      });
    }
    return reply({ ok: true, effectiveAt: result.effective_at });
  } catch {
    return reply(
      {
        ok: false,
        error:
          "Impossible de vérifier la demande. Consulte ton abonnement ou contacte l’assistance.",
      },
      503,
    );
  }
}
