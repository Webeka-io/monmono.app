import "server-only";
import { z } from "zod";
import { billingScope, permissions } from "./billing/policy";
import { gatewayScope } from "./ai/gateway";
import type { Json } from "./database.types";
import { admin, readData } from "./server";
import { withUsageBudget, voiceBudgetAvailable } from "./ai/coach-budget";
import { voiceCredit } from "./vocal/credit";
import { voiceBudget, voiceLedger } from "./vocal/ledger";
import { authorizedVoice, realVoiceReady } from "./vocal/policy";
import { synthesize } from "./vocal/synthesis";
import { coachingTurn, replySettings, speakable } from "./vocal/reply-policy";

type ReplyAction = "draw" | "available" | "claim" | "finish" | "allowed";

async function replyAction(
  userId: string,
  action: ReplyAction,
  input: Record<string, Json> = {},
) {
  const { data, error } = await admin()
    .rpc("paco_reply_action", {
      p_user: userId,
      p_action: action,
      p_input: input,
    })
    .abortSignal(AbortSignal.timeout(3500));
  if (error) throw Error("REPLY_UNAVAILABLE");
  return z
    .object({
      id: z.uuid().optional(),
      operation: z.uuid().optional(),
      allowed: z.boolean().optional(),
      text: z.string().optional(),
    })
    .parse(data);
}

export async function writtenOnly(userId: string) {
  return !(await replyAction(userId, "allowed").catch(() => null))?.allowed;
}

// Use the existing grant only as a gate. Neither this read nor listening
// issues a call session, spends a minute or reserves an analysis.
async function permission(userId: string) {
  const budget = voiceBudget();
  const settings = replySettings();
  if (
    !settings.monthly ||
    !settings.verified ||
    !budget ||
    !authorizedVoice(userId) ||
    !realVoiceReady() ||
    !(await voiceBudgetAvailable())
  )
    return null;
  const credit = await voiceCredit(userId);
  if (!permissions(credit.plan).voice) return null;
  // state.consent is for an ongoing call and can only be obtained by
  // starting one. A bubble uses the AI agreement + written_only checks
  // in SQL and the separate, informed POST from the Listen control.
  const state = await voiceLedger(userId, credit, budget);
  if (
    !state.available ||
    state.error ||
    state.active ||
    state.remaining < 1 ||
    state.maxSeconds < 1
  )
    return null;
  return {
    tier: credit.plan,
    mode: billingScope(),
    scope: gatewayScope(),
    budget: { monthly: settings.monthly, daily: budget.daily },
  };
}

export async function offerVoice(
  userId: string,
  id: string,
  vocal: boolean,
  textOnly = false,
): Promise<void> {
  try {
    const db = admin();
    const { data: pair, error } = await db
      .from("messages")
      .select("role,content")
      .match({
        user_id: userId,
        conversation_id: userId,
        id,
        status: "complete",
      });
    if (error || !pair) return;
    const question = pair.find((m) => m.role === "user")?.content;
    const answer = pair.find((m) => m.role === "assistant")?.content;
    if (!question || !answer || !coachingTurn(question, answer)) return;
    const { data } = await readData(userId, db);
    // A useful local answer closes today's decision without offering paid audio.
    const grant =
      !textOnly &&
      data.profile.ai &&
      speakable(answer, data.profile.gearbox !== "manual", question)
        ? await permission(userId).catch(() => null)
        : null;
    const rates = replySettings();
    await replyAction(userId, "draw", {
      id,
      ...grant,
      first: rates.first,
      next: vocal ? rates.vocal : rates.written,
    });
  } catch {
    // Voice is optional. A failed side effect must not interrupt a saved chat.
    console.warn("PACO_REPLY_UNAVAILABLE");
  }
}

export async function availableVoice(userId: string): Promise<string | null> {
  try {
    const settings = replySettings();
    if (!settings.monthly || !settings.verified || !realVoiceReady())
      return null;
    const { id } = await replyAction(userId, "available");
    if (!id) return null;
    const grant = await permission(userId);
    if (!grant) return null;
    return (await replyAction(userId, "available", grant)).id ?? null;
  } catch {
    return null;
  }
}

export async function listenVoice(userId: string, id: string) {
  const grant = await permission(userId);
  if (!grant) return null;
  const { operation, text } = await replyAction(userId, "claim", {
    id,
    ...grant,
  });
  if (!operation || !text) return null;
  let success = false;
  try {
    // Never use the inbound connection as the lifecycle of the financial
    // transaction. The existing gateway adapter binds and settles exactly once.
    const mp3 = await withUsageBudget(
      {
        id: operation,
        session: operation,
        userId,
        plan: grant.tier,
        tier: grant.tier,
        feature: "voice",
        replyBudget: grant.budget,
      },
      () =>
        synthesize(text, AbortSignal.timeout(15000), async () => {
          const { data } = await readData(userId, admin());
          if (
            !data.profile.ready ||
            !data.profile.ai ||
            !speakable(text, data.profile.gearbox !== "manual") ||
            (await permission(userId))?.tier !== grant.tier
          )
            throw Error("REPLY_EXPIRED");
        }),
    );
    success = true;
    return new Uint8Array(Buffer.from(mp3, "base64"));
  } finally {
    await replyAction(userId, "finish", { operation, success }).catch(() =>
      console.warn("PACO_REPLY_METRIC"),
    );
  }
}
