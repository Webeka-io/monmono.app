import { admin, sessionClient } from "@/lib/server";
import {
  AccessError,
  billingConfig,
  billingScope,
  commerceLinks,
  canSubscribe,
  type Plan,
  quotaFor,
  selectPlan,
  type Usage,
} from "./billing/policy";
import { closeCustomer } from "./billing/stripe";
import { reserveCheckout, releaseCheckout } from "./billing/sync";
import type { Membership } from "./billing/offer";
import { canTryPremium, trialUntil } from "./billing/trial";
export {
  AccessError,
  canPractice,
  permissions,
  type Plan,
} from "./billing/policy";

async function entitlement(userId: string) {
  const db = await sessionClient();
  const { data, error } = await db
    .from("entitlements")
    .select(
      "pilot,customer_id,subscription_id,status,current_period_end,cancel_at,cancel_at_period_end,stripe_mode,paid_from,paid_until,invoice_id",
    )
    .eq("user_id", userId)
    .maybeSingle();
  if (error)
    throw new AccessError(503, "Tes droits sont temporairement indisponibles.");
  return data;
}
type Entry = Awaited<ReturnType<typeof entitlement>>;
function planFor(row: Entry, pilot = process.env.PILOT_ENABLED === "true") {
  return selectPlan(
    row,
    { pilot, billing: true, scope: billingScope() },
    Date.now(),
  );
}
// This is the actual grant. Never substitute a discovery week for a paid
// invoice or give a trial account a second voice credit.
export async function planWithPeriod(userId: string) {
  const row = await entitlement(userId);
  return {
    plan: planFor(row),
    paid: planFor(row, false) === "premium" ? row : null,
  };
}
async function featureAccess(userId: string) {
  const row = await entitlement(userId);
  const grant = planFor(row);
  let until: string | null = null;
  if (canTryPremium(grant, row)) {
    const db = await sessionClient();
    const {
      data: { user },
      error,
    } = await db.auth.getUser();
    if (error || user?.id !== userId)
      throw new AccessError(
        503,
        "Tes droits sont temporairement indisponibles.",
      );
    until = trialUntil(user);
  }
  const plan: Plan = until ? "premium" : grant;
  return { row, plan, until };
}
export async function getPlan(userId: string): Promise<Plan> {
  return (await featureAccess(userId)).plan;
}
export function publicMembership(): Membership {
  const config = billingConfig();
  return {
    checkout: !!config?.sales,
    portal: false,
    status: null,
    subscribed: false,
    active: false,
    cancellation: false,
    end: null,
    pending: false,
    receipt: false,
    pilot: false,
    mode: config?.mode ?? null,
    ...commerceLinks(),
  };
}
// Read both views from one snapshot so a request crossing the boundary
// cannot advertise an active trial while returning free permissions.
export async function studentAccess(userId: string) {
  const { row, plan, until } = await featureAccess(userId);
  const billing = await membership(userId, row, plan, until);
  return { plan, billing };
}
export async function billingOptions(userId: string): Promise<Membership> {
  return (await studentAccess(userId)).billing;
}
async function membership(
  userId: string,
  row: Entry,
  plan: Plan,
  until: string | null,
): Promise<Membership> {
  const base = publicMembership();
  const pilot = plan === "pilot";
  if (until) return { ...base, trialUntil: until, checkout: false };
  if (!row?.customer_id && !row?.subscription_id && !row?.status)
    return { ...base, pilot, checkout: !pilot && base.checkout };
  const scope = billingScope();
  if (!scope || row.stripe_mode !== scope)
    return {
      ...base,
      checkout: false,
      pilot,
      status: "unavailable",
      subscribed: true,
    };
  const active = planFor(row, false) === "premium";
  const { data, error } = await admin()
    .from("billing_requests")
    .select("status,kind,subscription_id")
    .eq("user_id", userId)
    .eq("mode", scope)
    .in("status", ["pending", "confirmed"])
    .order("requested_at", { ascending: false })
    .limit(32);
  if (error)
    throw new AccessError(
      503,
      "Impossible de vérifier tes demandes d’abonnement.",
    );
  const pending = data.some(
    (e) => e.status === "pending" && e.subscription_id === row.subscription_id,
  );
  const receipt = data.some(
    (e) => e.status === "confirmed" && e.kind === "cancel",
  );
  const subscribed = !canSubscribe(row.status);
  const cancellation =
    subscribed && (row.cancel_at_period_end || !!row.cancel_at);
  return {
    ...base,
    mode: scope,
    pilot,
    checkout: base.checkout && !pilot && !subscribed && !pending && !active,
    portal: !!(base.mode === scope && row.customer_id && row.status),
    status: row.status,
    subscribed,
    active,
    cancellation,
    end:
      (cancellation ? row.cancel_at : null) ??
      (active ? row.paid_until : row.current_period_end),
    pending,
    receipt,
  };
}

// Only after password reauthentication. Hold the same lease as Checkout
// until auth.users is gone, including when a customer does not yet exist.
export async function cancelBeforeDelete(userId: string) {
  const mode = billingScope();
  const db = admin();
  const { data, error } = await db
    .from("entitlements")
    .select("customer_id,subscription_id,stripe_mode")
    .eq("user_id", userId)
    .maybeSingle();
  if (
    error ||
    (data?.subscription_id && !data.customer_id) ||
    (data?.customer_id && data.stripe_mode !== mode)
  )
    throw new AccessError(
      503,
      "Impossible de vérifier l’abonnement. Ton compte reste accessible.",
    );
  if (!mode) return;
  const lock = await reserveCheckout(db, userId, mode, "delete");
  if (!lock)
    throw new AccessError(503, "Un paiement est en cours de vérification.");
  try {
    if (lock.customerId) await closeCustomer(lock.customerId, userId, mode);
  } catch {
    await releaseCheckout(db, userId, mode, lock.lease);
    throw new AccessError(
      503,
      "Impossible de confirmer l’arrêt de la facturation. Ton compte reste accessible.",
    );
  }
}

export class DuplicateUsage extends Error {
  constructor() {
    super(
      "Cette demande est déjà en cours ou terminée. Tu peux continuer sans IA.",
    );
  }
}

export async function reserveUsage(
  userId: string,
  plan: Plan,
  feature: Usage,
  requestId?: string,
) {
  const { daily, perMinute } = quotaFor(plan, feature);
  const db = admin();
  const params = {
    p_user_id: userId,
    p_feature: feature === "transcribe" ? "audio" : feature,
    p_limit: daily,
    p_rate: perMinute,
  };
  const { data: id, error } = requestId
    ? await db.rpc("reserve_identified_quota", {
        ...params,
        p_request_id: requestId,
      })
    : await db.rpc("reserve_quota", params);
  if (error?.code === "PT409") throw new DuplicateUsage();
  if (error)
    throw new AccessError(
      503,
      "Impossible de vérifier ton quota. Réessaie plus tard.",
    );
  if (!id)
    throw new AccessError(
      429,
      "Limite atteinte. Réessaie dans une minute ou demain si ton quota du jour est épuisé.",
    );

  const reservationId = id;
  const start = Date.now();
  function count(units = 0) {
    return Number.isFinite(units)
      ? Math.min(2147483647, Math.max(0, Math.round(units)))
      : 0;
  }
  // Idempotent RPC. Neither a provider error nor an outage may leak student data into logs.
  async function finish(success: boolean, units = 0) {
    const stats = {
      p_id: reservationId,
      p_success: success,
      p_duration_ms: Math.max(0, Date.now() - start),
      p_units: count(units),
    };
    for (let retry = 0; retry < 2; retry++) {
      const result = await db.rpc("finish_quota", stats);
      if (!result.error) return;
    }
    console.error("QUOTA_FINALIZATION", feature);
    if (feature === "chat" && success)
      throw new AccessError(503, "Impossible de confirmer ton quota.");
  }
  return {
    commit: (units?: number) => finish(true, units),
    release: () => finish(false),
    // The total is available only after generation. This write is optional,
    // never changes success and cannot refund an already delivered answer.
    async recordChatUnits(units?: number) {
      if (feature !== "chat") return;
      try {
        const { error } = await db
          .from("quotas")
          .update({
            units: count(units),
            duration_ms: Math.max(0, Date.now() - start),
          })
          .eq("user_id", userId)
          .eq("id", reservationId)
          .eq("feature", "chat")
          .eq("success", true)
          .eq("units", 0);
        if (!error) return;
      } catch {
        // The reply and the daily quota are already persisted.
      }
      console.error("CHAT_USAGE_STATS");
    },
  };
}
