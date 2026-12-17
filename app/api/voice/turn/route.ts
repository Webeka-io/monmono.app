import { writtenOnly } from "@/lib/voice-offer";
import { getPlan } from "@/lib/access";
import { audioConfig } from "@/lib/ai/audio";
import {
  claimTurn,
  voiceBudgetAvailable,
  withUsageBudget,
} from "@/lib/ai/coach-budget";
import { InvalidInput } from "@/lib/ai/request";
import { identity, readData, sameOrigin } from "@/lib/server";
import { reply } from "@/lib/student-server";
import { runVoiceTurn } from "@/lib/vocal/flow";
import { voiceContext } from "@/lib/vocal/context";
import { sameGrant, voiceGrant } from "@/lib/vocal/credit";
import { voiceInput } from "@/lib/vocal/input";
import { voiceBudget, voiceLedger } from "@/lib/vocal/ledger";
import {
  authorizedVoice,
  realVoiceReady,
  unavailable,
} from "@/lib/vocal/policy";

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
      !config ||
      (await writtenOnly(userId))
    )
      return closed();
    const input = await voiceInput(req);
    const { id, key, audio, target } = input;
    // The finance ledger reserves this combination for a daily reply.
    if (id.toLowerCase() === key.toLowerCase()) return denied();
    const [snapshot, grant, plan] = await Promise.all([
      readData(userId, db),
      voiceGrant(userId),
      getPlan(userId),
    ]);
    if (!snapshot.data.profile.ready || !snapshot.data.profile.ai)
      return denied();
    const { credit } = grant;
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
      const [now, profile, currentPlan, currentGrant] = await Promise.all([
        pulse(),
        db
          .from("profiles")
          .select("revision")
          .eq("user_id", userId)
          .maybeSingle(),
        getPlan(userId),
        voiceGrant(userId),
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
        currentPlan !== plan ||
        !sameGrant(currentGrant, grant) ||
        (await writtenOnly(userId))
      )
        throw Error("VOICE_CLOSED");
      signal.throwIfAborted();
    }
    return await withUsageBudget(
      {
        id: key,
        session: id,
        userId,
        plan,
        tier:
          credit.plan === "free" && plan === "premium" ? "trial" : credit.plan,
        feature: "voice",
      },
      async () =>
        reply(
          await runVoiceTurn({
            input,
            context,
            config,
            expires,
            signal,
            stillActive,
            finish: async () => {
              await voiceLedger(userId, credit, budget, {
                action: "finish",
                id,
              });
            },
          }),
        ),
    );
  } catch (error) {
    return error instanceof InvalidInput
      ? reply({ message: "Vérifie le format de ton message vocal." }, 400)
      : closed();
  }
}
