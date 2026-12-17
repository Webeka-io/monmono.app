import { createHash, randomUUID } from "node:crypto";
import {
  quotaRules,
  quotaVersion,
  type QuotaState,
  type QuotaSummary,
} from "./billing/quotas";
import type { Json } from "./database.types";
import { admin, sessionClient } from "@/lib/server";
import { billingScope, legacySchema, quotasOffline } from "./billing/policy";
import { canTryPremium, trialOpen, trialUntil } from "./billing/trial";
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
  const common =
    "pilot,customer_id,subscription_id,status,current_period_end,cancel_at,cancel_at_period_end,stripe_mode,paid_from,paid_until,invoice_id" as const;
  const rights = db.from("entitlements");
  if (legacySchema()) {
    const { data, error } = await rights
      .select(common)
      .eq("user_id", userId)
      .maybeSingle();
    if (error)
      throw new AccessError(
        503,
        "Tes droits sont temporairement indisponibles.",
      );
    return data ? { ...data, billing_anchor: null, offer_code: null } : null;
  }
  const { data, error } = await rights
    .select(`${common},billing_anchor,offer_code`)
    .eq("user_id", userId)
    .maybeSingle();
  if (error)
    throw new AccessError(503, "Tes droits sont temporairement indisponibles.");
  return data;
}
type Entry = Awaited<ReturnType<typeof entitlement>>;
function planFor(row: Entry, pilot = process.env.PILOT_ENABLED === "true") {
  const scope = billingScope();
  if (row && row.stripe_mode === scope && scope) {
    const paid =
      row.paid_until &&
      Date.parse(row.paid_until) > Date.now() &&
      (!row.paid_from || Date.parse(row.paid_from) <= Date.now()) &&
      ["active", "past_due", "unpaid"].includes(row.status ?? "");
    const legacy =
      scope === "test" &&
      !row.paid_from &&
      !row.paid_until &&
      !row.invoice_id &&
      billingEnabled() &&
      selectPlan(row, { pilot: false, billing: true }, Date.now()) ===
        "premium";
    if (paid || legacy) return "premium" as const;
  }
  return pilot && row?.pilot ? ("pilot" as const) : ("free" as const);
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
function pilotEnabled() {
  return process.env.PILOT_ENABLED === "true";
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
  constructor(public mismatch = false) {
    super(
      mismatch
        ? "Cette référence a déjà été utilisée pour un autre contenu."
        : "Cette demande est déjà en cours ou terminée. Tu peux continuer sans IA.",
    );
  }
}

export class Exhausted extends AccessError {
  constructor(
    public code: "quota" | "rate_limit",
    public balance: QuotaState,
    public retry: number | null,
  ) {
    super(
      429,
      code === "rate_limit"
        ? "Trop de tentatives. Réessaie dans une minute."
        : balance.lifetime
          ? "Ton essai unique de dictée est utilisé. Tu peux écrire ton bilan à la main."
          : "Quota atteint. Tu pourras réessayer le " +
            new Date(balance.resetAt!).toLocaleString("fr-FR", {
              dateStyle: "long",
              timeStyle: "short",
              timeZone: "Europe/Paris",
            }) +
            " (heure de Paris). Tu peux toujours écrire ton bilan à la main.",
    );
  }
}

type Tier = Plan | "trial";
function quotaConfig() {
  const mode = billingScope();
  if (!mode)
    throw new AccessError(
      503,
      "Impossible de vérifier l’environnement des quotas.",
    );
  return {
    mode,
    pilot: process.env.PILOT_ENABLED === "true",
    legacyBilling: billingEnabled(),
    trialStart: trialOpen() ? process.env.PACO_TRIAL_START : null,
  };
}

async function quotaAction(userId: string, input: Json) {
  if (quotasOffline())
    throw new AccessError(
      503,
      "Les services IA sont temporairement indisponibles.",
    );
  const { data, error } = await admin().rpc("quota_v2", {
    p_user: userId,
    p_input: input,
  });
  if (error || !data || typeof data !== "object" || Array.isArray(data))
    throw new AccessError(
      503,
      "Impossible de vérifier ton quota. Réessaie plus tard.",
    );
  if (data.error === "refresh")
    throw new AccessError(403, "Tes droits ont changé. Recharge ton espace.");
  return data;
}

export async function quotaSummary(userId: string): Promise<QuotaSummary> {
  const plan = await getPlan(userId);
  const data = await quotaAction(userId, {
    ...quotaConfig(),
    action: "read",
    plan,
    rules: quotaRules(plan),
  });
  if (
    data.version !== quotaVersion ||
    !data.chat ||
    !data.analysis ||
    !data.transcribe
  )
    throw new AccessError(503, "Relevé de quotas indisponible.");
  return data as unknown as QuotaSummary;
}

export async function quotaPeriod(
  userId: string,
  expected: "premium" | "pilot",
) {
  const data = await quotaAction(userId, {
    ...quotaConfig(),
    action: "period",
  });
  if (
    data.tier !== expected ||
    typeof data.start !== "string" ||
    typeof data.end !== "string"
  )
    throw new AccessError(503, "Période de crédit indisponible.");
  return { start: data.start, end: data.end };
}

function fingerprint(
  user: string,
  feature: Usage,
  payload: string | Uint8Array,
) {
  return createHash("sha256")
    .update(user + "\0" + feature + "\0")
    .update(payload)
    .digest("hex");
}
// Legacy clients did not send a UUID. A retry of the same lesson payload or
// audio bytes must still be stable, including across connections and devices.
function operationId(digest: string) {
  return [
    digest.slice(0, 8),
    digest.slice(8, 12),
    "5" + digest.slice(13, 16),
    "a" + digest.slice(17, 20),
    digest.slice(20, 32),
  ].join("-");
}

export async function reserveUsage(
  userId: string,
  plan: Plan,
  feature: Usage,
  requestId?: string,
  payload?: string | Uint8Array,
) {
  const { daily, perMinute } = quotaFor(plan, feature);
  const db = admin();
  let reservationId: string;
  let tier: Tier = plan;
  if (feature === "exercise") {
    const { data, error } = await db.rpc("reserve_quota", {
      p_user_id: userId,
      p_feature: "exercise",
      p_limit: daily!,
      p_rate: perMinute,
    });
    if (error)
      throw new AccessError(503, "Impossible de vérifier tes exercices.");
    if (!data)
      throw new AccessError(
        429,
        "Limite des exercices atteinte. Réessaie plus tard.",
      );
    reservationId = data;
  } else {
    const hash = fingerprint(
      userId,
      feature,
      payload ?? requestId ?? randomUUID(),
    );
    const row = await quotaAction(userId, {
      ...quotaConfig(),
      action: "reserve",
      resource: feature,
      plan,
      rules: quotaRules(plan),
      requestId: requestId ?? operationId(hash),
      fingerprint: hash,
    });
    if (row.error === "duplicate" || row.error === "mismatch")
      throw new DuplicateUsage(row.error === "mismatch");
    if (row.error === "quota" || row.error === "rate_limit")
      throw new Exhausted(
        row.error,
        row.balance as unknown as QuotaState,
        typeof row.retry === "number" ? row.retry : null,
      );
    if (
      typeof row.id !== "string" ||
      !["trial", "free", "premium", "pilot"].includes(String(row.tier))
    )
      throw new AccessError(
        503,
        "Cette fonction est indisponible. Tu peux continuer manuellement.",
      );
    reservationId = row.id;
    tier = row.tier as Tier;
  }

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
      if (feature === "exercise") {
        if (!(await db.rpc("finish_quota", stats)).error) return;
      } else {
        const result = await db.rpc("finish_quota_v2", stats);
        if (!result.error && (result.data || !success)) return;
      }
    }
    console.error("QUOTA_FINALIZATION", feature);
    if (feature !== "exercise" && success)
      throw new AccessError(503, "Impossible de confirmer ton quota.");
  }
  return {
    id: reservationId,
    userId,
    plan,
    tier,
    feature,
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
