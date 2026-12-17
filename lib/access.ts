import { cache } from "react";
import { createHash, randomUUID } from "node:crypto";
import {
  quotaRules,
  quotaVersion,
  type QuotaState,
  type QuotaSummary,
} from "./billing/quotas";
import type { Json } from "./database.types";
import { admin, sessionClient, type VerifiedAccount } from "@/lib/server";
import {
  AccessError,
  billingConfig,
  billingScope,
  portalConfigured,
  legacySchema,
  quotasOffline,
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
import { canTryPremium, trialOpen, trialUntil } from "./billing/trial";
export {
  AccessError,
  canPractice,
  permissions,
  type Plan,
} from "./billing/policy";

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
// In a render, layout and protected pages use the same verified account.
// Other callers with only an ID still need a separate trial identity check.
type Student = string | VerifiedAccount;
const featureAccess = cache(async function featureAccess(student: Student) {
  const userId = typeof student === "string" ? student : student.userId;
  const row = await entitlement(userId);
  const grant = planFor(row);
  let until: string | null = null;
  if (canTryPremium(grant, row)) {
    if (typeof student !== "string") {
      until = trialUntil(student.trialUser);
    } else {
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
  }
  const plan: Plan = until ? "premium" : grant;
  return { row, plan, until };
});
export async function getPlan(student: Student): Promise<Plan> {
  return (await featureAccess(student)).plan;
}
export function publicMembership(config = billingConfig()): Membership {
  return {
    ...(quotasOffline() ? { balancesOffline: true } : {}),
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
export async function studentAccess(student: Student) {
  const userId = typeof student === "string" ? student : student.userId;
  const { row, plan, until } = await featureAccess(student);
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
  const config = billingConfig();
  const base = publicMembership(config);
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
    offerCode: subscribed || active ? (row.offer_code ?? "premium_1m") : null,
    checkout: base.checkout && !pilot && !subscribed && !pending && !active,
    portal: !!(
      config?.mode === scope &&
      portalConfigured(scope, config.portalConfigurationId) &&
      row.customer_id &&
      row.status
    ),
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

export async function quotaSummary(
  student: VerifiedAccount,
): Promise<QuotaSummary> {
  const { userId } = student;
  const plan = await getPlan(student);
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
