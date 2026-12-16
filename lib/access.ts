import { admin, sessionClient } from "@/lib/server";
import {
  AccessError,
  billingConfig,
  canSubscribe,
  type Plan,
  quotaFor,
  selectPlan,
  type Usage,
} from "./billing/policy";
import { closeCustomer } from "./billing/stripe";

export {
  AccessError,
  canPractice,
  permissions,
  type Plan,
} from "./billing/policy";

export function billingEnabled() {
  return billingConfig() !== null;
}

async function entitlement(userId: string) {
  const db = await sessionClient();
  const { data, error } = await db
    .from("entitlements")
    .select("pilot,customer_id,status,current_period_end")
    .eq("user_id", userId)
    .maybeSingle();
  if (error)
    throw new AccessError(503, "Tes droits sont temporairement indisponibles.");
  return data;
}

function pilotEnabled() {
  return process.env.PILOT_ENABLED === "true";
}

export async function getPlan(userId: string): Promise<Plan> {
  const row = await entitlement(userId);
  return selectPlan(
    row,
    { pilot: pilotEnabled(), billing: billingEnabled() },
    Date.now(),
  );
}

export async function billingOptions(userId: string) {
  if (!billingEnabled()) return { checkout: false, portal: false };
  const row = await entitlement(userId);
  return {
    checkout:
      !(row?.pilot && pilotEnabled()) && canSubscribe(row?.status ?? null),
    portal: !!row?.customer_id && !!row.status,
  };
}

// Only call after password verification. Fail closed if a pending payment
// or subscription cannot be stopped before destroying the local account.
export async function cancelBeforeDelete(userId: string) {
  const { data, error } = await admin()
    .from("entitlements")
    .select("customer_id,subscription_id")
    .eq("user_id", userId)
    .maybeSingle();
  if (error || (data?.subscription_id && !data.customer_id)) {
    throw new AccessError(
      503,
      "Impossible de vérifier l’abonnement. Ton compte reste accessible.",
    );
  }
  if (data?.customer_id) {
    try {
      await closeCustomer(data.customer_id);
    } catch {
      throw new AccessError(
        503,
        "Impossible de confirmer l’arrêt de la facturation. Ton compte reste accessible.",
      );
    }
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
