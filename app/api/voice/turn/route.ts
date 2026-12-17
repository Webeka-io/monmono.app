import { getPlan } from "@/lib/access";
import { audioConfig, transcribe } from "@/lib/ai/audio";
import {
  claimTurn,
  voiceBudgetAvailable,
  withVoiceBudget,
  withUsageBudget,
} from "@/lib/ai/coach-budget";
import { directReply } from "@/lib/ai/direct";
import { InvalidInput } from "@/lib/ai/request";
import { identity, readData, sameOrigin } from "@/lib/server";
import { reply } from "@/lib/student-server";
import { voiceAnswer } from "@/lib/vocal/answer";
import { voiceContext } from "@/lib/vocal/context";
import { voiceCredit } from "@/lib/vocal/credit";
import { voiceInput } from "@/lib/vocal/input";
import { voiceBudget, voiceLedger } from "@/lib/vocal/ledger";
import {
  authorizedVoice,
  realVoiceReady,
  unavailable,
} from "@/lib/vocal/policy";
import { synthesize } from "@/lib/vocal/synthesis";

export const runtime = "nodejs";
export const maxDuration = 30;

const denied = () =>
  reply({ message: "Vérifie ton compte et tes autorisations." }, 403);
const closed = () => reply({ message: unavailable }, 503);
const silence = () => reply({ user: "", answer: "", audio: "" });

export async function POST(req: Request) {
  try {
    if (!sameOrigin(req) || new URL(req.url).search) return denied();
    const me = await identity();
    if (!me || req.headers.get("x-student") !== me.userId) return denied();
    const { userId, db } = me;
    const budget = voiceBudget();
    const config = audioConfig();
    if (
      !budget ||
      !realVoiceReady() ||
      !authorizedVoice(userId) ||
      !config?.coach
    )
      return closed();
    const input = await voiceInput(req);
    const { id, key, audio, target } = input;
    const [snapshot, credit, plan] = await Promise.all([
      readData(userId, db),
      voiceCredit(userId),
      getPlan(userId),
    ]);
    if (!snapshot.data.profile.ready || !snapshot.data.profile.ai)
      return denied();
    const pulse = () =>
      voiceLedger(userId, credit, budget, { action: "heartbeat", id });
    const state = await pulse();
    if (
      state.error ||
      !state.consent ||
      state.active !== id ||
      !state.session?.connected ||
      state.session.ended ||
      state.session.id !== id ||
      state.remaining < 1
    )
      return denied();
    const expires = Date.parse(state.session.expiresAt);
    const remaining = Math.min(state.remaining * 1000, expires - Date.now());
    if (!Number.isFinite(remaining) || remaining < 1) return denied();
    const signal = AbortSignal.any([
      req.signal,
      AbortSignal.timeout(Math.min(remaining, 22000)),
    ]);
    if (!audio) return silence();
    const context = await voiceContext(
      userId,
      snapshot.data,
      plan,
      target,
    ).catch(() => null);
    if (!context) return denied();
    if (!(await voiceBudgetAvailable())) return closed();
    await claimTurn(id, key);
    // Recheck the consent, quota, emergency switch and profile revision
    // between providers. No context from a previous revision is reusable.
    async function stillActive() {
      signal.throwIfAborted();
      const [now, profile, currentPlan] = await Promise.all([
        pulse(),
        db
          .from("profiles")
          .select("revision")
          .eq("user_id", userId)
          .maybeSingle(),
        getPlan(userId),
      ]);
      if (
        now.error ||
        !now.consent ||
        now.active !== id ||
        now.remaining < 1 ||
        !now.session?.connected ||
        now.session.ended ||
        now.session.id !== id ||
        profile.error ||
        profile.data?.revision !== snapshot.revision ||
        currentPlan !== plan
      )
        throw Error("VOICE_CLOSED");
      signal.throwIfAborted();
    }
    return await withUsageBudget(
      {
        id: key,
        userId,
        plan,
        tier:
          credit.plan === "free" && plan === "premium" ? "trial" : credit.plan,
        feature: "voice",
      },
      () =>
        withVoiceBudget(async () => {
          await stillActive();
          const user = (await transcribe(audio, config, signal)).trim();
          if (
            !user ||
            user.length > 600 ||
            /^\[?(?:bruit|silence|musique)\]?[.!]?$/iu.test(user)
          )
            return silence();
          try {
            const result = await voiceAnswer(
              input,
              context,
              user,
              Math.ceil((expires - Date.now()) / 1000),
              async (system, prompt) => {
                await stillActive();
                return directReply(system, prompt, signal);
              },
            );
            if (result.stop || result.finish) {
              await voiceLedger(userId, credit, budget, {
                action: "finish",
                id,
              });
              return reply({ user, ...result, audio: "" });
            }
            signal.throwIfAborted();
            const speech = await synthesize(result.answer, signal, stillActive);
            await stillActive();
            return reply({ user, ...result, audio: speech });
          } catch {
            // Preserve the learner’s own words after a model or synthesis failure.
            // Never replay a provider call or publish a partial reply as spoken.
            await stillActive();
            await voiceLedger(userId, credit, budget, { action: "finish", id });
            return reply({ user, answer: "", audio: "" });
          }
        }),
    );
  } catch (error) {
    return error instanceof InvalidInput
      ? reply({ message: "Vérifie le format de ton message vocal." }, 400)
      : closed();
  }
}
