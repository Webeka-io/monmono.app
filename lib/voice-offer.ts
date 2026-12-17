import "server-only";
import { z } from "zod";
import { getPlan } from "./access";
import { billingScope, permissions } from "./billing/policy";
import { gatewayScope } from "./ai/gateway";
import { monthlyCaps, withUsageBudget } from "./ai/costs";
import type { Json } from "./database.types";
import { admin, readData } from "./server";
import type { ReplyBalance, ReplyVoices } from "./reply-types";
import { voiceCredit } from "./vocal/credit";
import { voiceLimits } from "./vocal/ledger";
import {
  authorizedReply,
  mockReply,
  replyAvailable,
} from "./vocal/reply-access";
import { synthesizeReply, validReplyAudio } from "./vocal/reply-synthesis";
import {
  coachingTurn,
  replyCharacters,
  replySettings,
  speakable,
} from "./vocal/reply-policy";

const state = z.enum(["available", "ready", "session", "cached", "quota"]);
const ticket = z.object({
  operation: z.uuid().optional(),
  reservation: z.uuid().optional(),
  allowed: z.boolean().optional(),
  cached: z.boolean().optional(),
  pending: z.boolean().optional(),
  quota: z.boolean().optional(),
  persistent: z.boolean().optional(),
  text: z.string().optional(),
  audio: z.string().max(1360000).optional(),
  state: state.optional(),
  voices: z.record(z.uuid(), state).optional(),
});
const balance = z.object({
  tier: z.enum(["free", "pilot", "premium"]),
  start: z.string().nullable(),
  end: z.string().nullable(),
  count: z.int().nonnegative(),
  characters: z.int().nonnegative(),
  countLimit: z.int().nonnegative(),
  characterLimit: z.int().nonnegative(),
});

type Command =
  | "allowed"
  | "configured"
  | "balance"
  | "offer"
  | "available"
  | "claim"
  | "active"
  | "finish";
async function request(
  userId: string,
  action: Command,
  input: Record<string, Json> = {},
) {
  const { data, error } = await admin()
    .rpc("paco_reply_action", {
      p_user: userId,
      p_action: action,
      p_input: input,
    })
    .abortSignal(AbortSignal.timeout(action === "finish" ? 6000 : 3500));
  if (error) throw Error("REPLY_UNAVAILABLE");
  return data;
}

async function action(
  userId: string,
  command: Command,
  input: Record<string, Json> = {},
) {
  return ticket.parse(await request(userId, command, input));
}
export async function writtenOnly(userId: string) {
  return !(await action(userId, "allowed").catch(() => null))?.allowed;
}

// The verified paid grant (or pilot) determines generation credit. A trial
// may add access to history but must never renew the free lifetime allowance.
async function rights(userId: string) {
  const { plan } = await voiceCredit(userId);
  return {
    tier: plan,
    mode: billingScope(),
    pilot: process.env.PILOT_ENABLED === "true",
  };
}
export async function replyBalance(userId: string): Promise<ReplyBalance> {
  return balance.parse(await request(userId, "balance", await rights(userId)));
}
export async function replyConfigured(userId: string) {
  try {
    const access = await grant(userId);
    return (
      !!access &&
      (await replyAvailable(userId)) &&
      !!(await action(userId, "configured", access)).allowed
    );
  } catch {
    return false;
  }
}
async function grant(userId: string) {
  if (!authorizedReply(userId)) return null;
  const [verified, history] = await Promise.all([
    rights(userId),
    getPlan(userId),
  ]);
  const { daily } = voiceLimits();
  if (
    !mockReply() &&
    process.env.PACO_VOICE_DAILY_BUDGET_CENTS !== undefined &&
    !daily
  )
    return null;
  return {
    ...verified,
    mock: mockReply(),
    history: permissions(history).fullHistory ? 30 : 6,
    rate: permissions(verified.tier).perMinute,
    scope: gatewayScope(),
    caps: monthlyCaps(),
    budget: { monthly: replySettings().monthly, daily },
  };
}

// No random draw, second generation or debit. The final, persisted pair alone
// supplies the answer, including eligible local coaching. Retries are inert.
export async function offerVoice(
  userId: string,
  id: string,
): Promise<ReplyVoices[string] | undefined> {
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
    if (!question || !answer) return;
    const { data } = await readData(userId, db);
    const eligible =
      data.profile.ai &&
      coachingTurn(question, answer) &&
      speakable(answer, data.profile.gearbox !== "manual", question) &&
      (await replyAvailable(userId));
    const access = eligible ? await grant(userId) : null;
    const offer = await action(userId, "offer", {
      ...(access ?? (await rights(userId))),
      id,
      eligible: !!access,
      characters: replyCharacters(answer),
    });
    return offer.state;
  } catch {
    // Voice is optional. A failed side effect must not interrupt a saved chat.
    console.warn("PACO_REPLY_UNAVAILABLE");
  }
}

export async function availableVoices(
  userId: string,
  ids: string[],
): Promise<ReplyVoices> {
  try {
    if (!ids.length) return {};
    const access = await grant(userId);
    if (!access) return {};
    const { voices = {} } = await action(userId, "available", {
      ...access,
      ids: [...new Set(ids)],
    });
    // The global bucket may have closed after the original offer. Never
    // remove a private replay just because new synthesis is unavailable.
    const offered = Object.keys(voices).filter(
      (id) => voices[id] === "available" || voices[id] === "session",
    );
    if (offered.length && !(await replyAvailable(userId))) {
      for (const id of offered) delete voices[id];
    }
    return voices;
  } catch {
    return {};
  }
}

function audioResult(encoded: string, persistent: boolean) {
  const audio = new Uint8Array(Buffer.from(encoded, "base64"));
  if (!validReplyAudio(audio)) throw Error("REPLY_INVALID_AUDIO");
  return { audio, persistent };
}

export async function listenVoice(userId: string, id: string) {
  const access = await grant(userId);
  if (!access) return null;
  const query = { ...access, id };
  // Only the transaction which changed offered → requested receives the
  // dispatch ticket. A concurrent click waits for that exact result.
  let claim = await action(userId, "claim", query);
  const deadline = Date.now() + 20000;
  for (
    let pause = 200;
    claim.pending && Date.now() < deadline;
    pause = Math.min(1200, pause * 2)
  ) {
    await new Promise((resolve) => setTimeout(resolve, pause));
    claim = await action(userId, "claim", query);
  }
  if (claim.quota) return "quota";
  if (claim.cached) return "cached";
  if (claim.audio) return audioResult(claim.audio, true);
  const { operation, text, reservation, persistent } = claim;
  if (!operation || !text) return null;
  let committed = false;
  try {
    // Never use the inbound connection as the lifetime of the transaction.
    const mp3 = await withUsageBudget(
      {
        id: operation,
        session: operation,
        userId,
        plan: access.tier,
        tier: access.tier,
        feature: "voice",
        replyBudget: access.budget,
        replyReservation: reservation,
      },
      () =>
        synthesizeReply(text, AbortSignal.timeout(20000), async () => {
          const { data } = await readData(userId, admin());
          if (
            !data.profile.ready ||
            !data.profile.ai ||
            !speakable(text, data.profile.gearbox !== "manual", "", 0) ||
            !authorizedReply(userId) ||
            (!access.mock && !reservation) ||
            !(await action(userId, "active", { ...query, operation })).allowed
          )
            throw Error("REPLY_EXPIRED");
        }),
    );
    const result = audioResult(mp3, !!persistent);
    const done = await action(userId, "finish", {
      ...query,
      operation,
      success: true,
      ...(persistent ? { audio: mp3 } : {}),
    });
    committed = !!done.allowed;
    return committed ? result : null;
  } finally {
    if (!committed)
      await action(userId, "finish", { operation, success: false }).catch(() =>
        console.warn("PACO_REPLY_FINALIZATION"),
      );
  }
}
