import { writtenOnly } from "@/lib/voice-offer";
import { z } from "zod";
import { post, reply } from "@/lib/student-server";
import { readData } from "@/lib/server";
import { getPlan, permissions } from "@/lib/access";
import { voiceBudgetAvailable } from "@/lib/ai/coach-budget";
import { checkSynthesis } from "@/lib/vocal/synthesis";
import { targetSchema, type VoiceStart } from "@/lib/vocal/types";
import { voiceContext } from "@/lib/vocal/context";
import { voiceGuard } from "@/lib/vocal/guard";
import { voiceBudget, voiceExport, voiceLedger } from "@/lib/vocal/ledger";
import { voiceCredit, verifiedCheckout } from "@/lib/vocal/credit";
import {
  authorizedVoice,
  describeVoice,
  voiceMode,
  unavailable,
  offer,
} from "@/lib/vocal/policy";

export const runtime = "nodejs";
const commands = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("read") }),
  z.strictObject({ action: z.literal("preference") }),
  z.strictObject({ action: z.literal("revoke") }),
  z.strictObject({
    action: z.literal("start"),
    target: targetSchema,
    key: z.uuid(),
    consent: z.literal(true),
    stationary: z.literal(true),
  }),
  z.strictObject({
    action: z.enum(["connect", "heartbeat", "finish"]),
    id: z.uuid(),
  }),
  z.strictObject({
    action: z.literal("guard"),
    id: z.uuid(),
    text: z.string().trim().min(1).max(1200),
  }),
]);
const unavailableReply = () => reply({ message: unavailable }, 503);
const unauth = () =>
  reply({ message: "Vérifie ton compte et tes autorisations." }, 403);
export async function POST(req: Request) {
  try {
    const me = await post(req, commands, 6144);
    if (!me || new URL(req.url).search) return unauth();
    const { userId, db, body } = me;
    const mode = voiceMode(),
      budget = voiceBudget();
    if (body.action === "preference")
      return reply({ consent: (await voiceExport(userId)).consent });
    // Never let a disabled feature or an expired subscription prevent a stop.
    if (body.action === "revoke" || body.action === "finish") {
      const state = await voiceLedger(
        userId,
        { plan: "free", limit: offer.free },
        budget,
        body.action === "revoke"
          ? { action: "consent", enabled: false }
          : { action: "finish", id: body.id },
      );
      return state.error ? unauth() : reply({ ok: true, seconds: 0 });
    }
    const { data } = await readData(userId, db);
    if (!data.profile.ready) return unauth();
    const allowed =
      mode !== "off" &&
      authorizedVoice(userId) &&
      !(await writtenOnly(userId)) &&
      !!budget &&
      (mode === "mock" ||
        (body.action !== "start" && body.action !== "read") ||
        (await voiceBudgetAvailable()));
    if (body.action !== "read" && (!allowed || !data.profile.ai))
      return unavailableReply();
    const credit = await voiceCredit(userId);
    if (!permissions(credit.plan).voice) return unavailableReply();
    if (body.action === "read") {
      const state = await voiceLedger(userId, credit, budget);
      const checkout =
        allowed &&
        state.available &&
        credit.plan === "free" &&
        state.remaining === 0 &&
        !state.active &&
        (await verifiedCheckout(userId).catch(() => false));
      return reply(
        describeVoice(credit, state, data.profile.ai, allowed, checkout, mode),
      );
    }
    if (mode === "off") return unavailableReply();
    if (body.action === "start") {
      // Trial access to a learning activity does not grant paid voice minutes.
      const contentPlan = await getPlan(userId);
      if (body.target.mode === "exam" && !permissions(contentPlan).exam)
        return unauth();
      const context = await voiceContext(
        userId,
        data,
        contentPlan,
        body.target,
      ).catch(() => null);
      if (!context)
        return reply(
          {
            message:
              "Ce contenu n’est plus disponible. Tu peux poser une autre question.",
          },
          403,
        );
      await voiceLedger(userId, credit, budget, {
        action: "consent",
        enabled: true,
      });
      const state = await voiceLedger(userId, credit, budget, {
        action: "reserve",
        key: body.key,
      });
      if (state.error || !state.session) {
        if (state.error === "consent" || state.error === "forbidden")
          return unauth();
        if (state.error === "busy" || state.error === "replay")
          return reply(
            {
              code: state.error,
              message: "Un appel a déjà été demandé. Reviens à la préparation.",
            },
            409,
          );
        if (state.error !== "quota" && state.error !== "rate")
          return unavailableReply();
        const limited = state.error === "rate";
        const retry = limited
          ? 60
          : credit.end
            ? Math.ceil((Date.parse(credit.end) - Date.now()) / 1000)
            : null;
        const response = reply(
          {
            code: limited ? "rate_limit" : "quota",
            remaining: state.remaining,
            resetAt: credit.end ?? null,
            message: limited
              ? "Trop de tentatives. Réessaie dans une minute."
              : (describeVoice(credit, state, true, allowed, false, mode)
                  .message ?? unavailable),
          },
          429,
        );
        if (retry && retry > 0)
          response.headers.set("Retry-After", String(retry));
        return response;
      }
      // A refused provider check before connection must never use student time.
      if (mode !== "mock") {
        try {
          await checkSynthesis(req.signal);
        } catch {
          await voiceLedger(userId, credit, budget, {
            action: "finish",
            id: state.session.id,
          });
          return unavailableReply();
        }
      }
      return reply({
        mode,
        id: state.session.id,
        seconds: state.session.seconds,
        context,
      } satisfies VoiceStart);
    }
    const state = await voiceLedger(userId, credit, budget, {
      action: body.action === "connect" ? "connect" : "heartbeat",
      id: body.id,
    });
    if (
      state.error ||
      !state.consent ||
      !state.session?.connected ||
      state.session.ended ||
      state.active !== body.id
    )
      return reply(
        { message: "L’appel a pris fin. On continue par écrit ?" },
        409,
      );
    if (body.action === "guard") {
      const guard = voiceGuard(body.text);
      if (guard?.stop)
        await voiceLedger(userId, credit, budget, {
          action: "finish",
          id: body.id,
        });
      return reply({ guard });
    }
    const seconds = Math.max(
      0,
      Math.min(
        state.session.seconds,
        state.remaining,
        Math.ceil((Date.parse(state.session.expiresAt) - Date.now()) / 1000),
      ),
    );
    return reply({ ok: true, seconds });
  } catch {
    return unavailableReply();
  }
}
