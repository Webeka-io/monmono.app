import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/lib/database.types";
import type { EventRef, Snapshot } from "./stripe";
import type { PremiumContext } from "./offer";
import type { OfferCode } from "./catalogue";
import { createHash } from "node:crypto";
import { recordPremium } from "./metrics";

type DB = SupabaseClient<Database>;
export type StripeMode = "test" | "live";
export type BillingRow = Database["public"]["Tables"]["entitlements"]["Row"];
export type BillingRequest =
  Database["public"]["Tables"]["billing_requests"]["Row"];

// A signature authenticates the notification, not its freshness. Re-read the
// provider's state before each compare-and-swap, including after a conflict.
export async function syncEvent(
  db: DB,
  event: EventRef,
  current: (customerId: string, userId: string) => Promise<Snapshot>,
  mode: StripeMode = event.mode,
): Promise<"saved" | "duplicate" | "unknown"> {
  if (!mode || event.mode !== mode) throw Error("billing_mode");
  // Namespacing preserves the existing unique event constraint, including
  // when Stripe uses the same event identifier on another account.
  const eventKey = event.account
    ? "stripe:" +
      createHash("sha256")
        .update(JSON.stringify([mode, event.account, event.id]))
        .digest("hex")
    : event.id;
  const envelope = {
    p_id: eventKey,
    p_type: event.type,
    p_customer: event.customerId,
    p_mode: mode,
  };
  try {
    for (let attempt = 0; attempt < 3; attempt++) {
      const row = await db
        .from("entitlements")
        .select("sync_revision,user_id,stripe_mode")
        .eq("customer_id", event.customerId)
        .maybeSingle();
      if (row.error) throw Error("entitlement_read");
      if (!row.data) return "unknown";
      if (row.data.stripe_mode !== mode) throw Error("billing_mode");
      const prior = await db
        .from("stripe_events")
        .select("user_id,stripe_mode")
        .eq("id", eventKey)
        .maybeSingle();
      if (prior.error) throw Error("event_read");
      if (prior.data) {
        if (
          prior.data.user_id !== row.data.user_id ||
          prior.data.stripe_mode !== mode
        )
          throw Error("billing_event_owner");
        return "duplicate";
      }
      const state = await current(event.customerId, row.data.user_id);
      if (state.mode !== mode) throw Error("billing_mode");
      const result = await db.rpc("sync_billing_state", {
        ...envelope,
        p_revision: row.data.sync_revision,
        p_snapshot: { ...state },
      });
      if (result.error || !result.data) throw Error("event_store");
      const saved = result.data as {
        result: "saved" | "duplicate" | "unknown" | "conflict";
        activation?: PremiumContext;
      };
      if (saved.result === "conflict") continue;
      if (
        saved.result === "saved" &&
        saved.activation &&
        state.subscription_id
      ) {
        await recordPremium(
          row.data.user_id,
          "activation",
          saved.activation,
          state.subscription_id,
        );
      }
      return saved.result;
    }
    throw Error("sync_conflict");
  } catch (error) {
    // No event body, key, email or provider error is kept. The durable marker
    // is cleared by an authoritative replay of the same event.
    await db.rpc("billing_failure", envelope).then(
      () => {},
      () => {},
    );
    throw error;
  }
}

async function checkout(
  db: DB,
  userId: string,
  mode: StripeMode,
  action: string,
  input: Json,
) {
  const { data, error } = await db.rpc("billing_checkout", {
    p_user: userId,
    p_mode: mode,
    p_action: action,
    p_input: input,
  });
  if (error?.message === "billing_offer_pending")
    throw Error("checkout_pending");
  if (error) throw Error("billing_checkout");
  return data;
}
export async function reserveCheckout(
  db: DB,
  userId: string,
  mode: StripeMode,
  action: "checkout" | "delete" = "checkout",
  context?: PremiumContext,
  contract?: { offer: OfferCode; terms?: string; account?: string },
) {
  return (await checkout(db, userId, mode, action, {
    context,
    ...contract,
  })) as {
    lease: string;
    customerId: string | null;
    key: string;
  } | null;
}
export async function attachCustomer(
  db: DB,
  userId: string,
  mode: StripeMode,
  lease: string,
  customerId: string,
) {
  await checkout(db, userId, mode, "attach", { lease, customer: customerId });
}
export async function releaseCheckout(
  db: DB,
  userId: string,
  mode: StripeMode,
  lease: string,
) {
  await checkout(db, userId, mode, "release", { lease });
}
export async function requestChange(
  db: DB,
  userId: string,
  mode: StripeMode,
  kind: BillingRequest["kind"],
  subscriptionId: string,
  expectedEnd: string | null,
) {
  const { data, error } = await db.rpc("billing_request", {
    p_user: userId,
    p_mode: mode,
    p_kind: kind,
    p_subscription: subscriptionId,
    p_end: expectedEnd,
  });
  if (error || !data) throw Error("billing_request");
  return data as BillingRequest;
}
async function followup(
  db: DB,
  id: string,
  action: string,
  state?: string,
  attempt?: number,
) {
  const { data, error } = await db.rpc("billing_followup", {
    p_id: id,
    p_action: action,
    p_state: state,
    p_attempt: attempt,
  });
  if (error) throw Error("billing_followup");
  return data;
}
export async function checkChange(
  db: DB,
  id: string,
  reason: NonNullable<BillingRequest["reason"]>,
) {
  await followup(db, id, "check", reason);
}
export async function claimMail(db: DB, id: string) {
  return (await followup(db, id, "claim")) as BillingRequest | null;
}
export async function finishMail(
  db: DB,
  id: string,
  attempt: number,
  state: Exclude<BillingRequest["email_state"], "sending" | null>,
) {
  await followup(db, id, "finish", state, attempt);
}
export async function billingDiagnostics(db: DB, mode: StripeMode) {
  const { data, error } = await db.rpc("billing_diagnostics", { p_mode: mode });
  if (error || !data) throw Error("billing_diagnostics");
  return data as {
    lastSync: string | null;
    failures: number;
    pending: number;
    urgent: number;
    emails: number;
    unknown: number;
  };
}
