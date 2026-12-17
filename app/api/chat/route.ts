import { availability } from "@/lib/ai/costs";
import { withUsageBudget } from "@/lib/ai/coach-budget";
import { chat, gatewaySettings } from "@/lib/ai/provider";
import { context } from "@/lib/ai/context";
import { claim, lookup, recent } from "@/lib/ai/history";
import { readJson, InvalidInput } from "@/lib/ai/request";
import { asksHours, guard } from "@/lib/ai/safety";
import { chatInput } from "@/lib/ai/schema";
import { chatReservation } from "@/lib/ai/chat-quota";
import {
  authorized,
  consent,
  failure,
  json,
  privateHeaders,
} from "@/lib/ai/server";
import { replyStream } from "@/lib/ai/stream";
import { readData } from "@/lib/server";
import { suggestions } from "@/lib/ai/catalogue";
import { proofHeaders } from "@/lib/ai/issues";
import { offerVoice, availableVoices } from "@/lib/voice-offer";
import {
  processJournal,
  readDays,
  preferences,
  readGoals,
} from "@/lib/journal/server";
import { journalContext, localCoach } from "@/lib/journal/coaching";
import { clarify, reconcile } from "@/lib/journal/facts";
import { closingExercise, followUp } from "@/lib/journal/follow-up";
import type { GoalChange, GoalRecord } from "@/lib/journal/goals";
import { voiceGuard } from "@/lib/vocal/guard";
import { fold } from "@/lib/ai/stop";
import { getPlan, reserveUsage } from "@/lib/access";

export const maxDuration = 60;

export async function GET(req: Request) {
  return authorized(req, async (account) => {
    const messages = await recent(
      account,
      (await getPlan(account.userId)) === "free" ? 6 : 30,
    );
    return json({
      conversationId: account.userId,
      voices: await availableVoices(
        account.userId,
        messages.map((m) => m.id),
      ),
      messages: messages.map(({ id, role, status, content, created_at }) => ({
        id,
        role,
        status,
        content,
        created_at,
      })),
      configured: !!gatewaySettings("chat") && (await availability()).text,
    });
  });
}

export async function POST(req: Request) {
  return authorized(req, async (account) => {
    const input = chatInput.safeParse(await readJson(req, 8000));
    if (!input.success) throw new InvalidInput();
    const { id, text, conversationId } = input.data;
    if (account.userId !== conversationId)
      return failure("Le compte actif a changé. Recharge ton espace.", 403);
    const precaution = voiceGuard(text);
    if (precaution?.stop || precaution?.rejected)
      return json({ notice: precaution });
    const hours = asksHours(text)
      ? (await readData(account.userId, account.db)).data
      : undefined;
    const notice = hours
      ? guard(text, undefined, Date.now(), hours)
      : precaution;
    if (notice?.stop || notice?.rejected) return json({ notice });
    const snapshot = await consent(account);
    if (!snapshot)
      return failure("Active les échanges avec Paco dans tes paramètres.", 403);
    const plan = await getPlan(account.userId);
    const prior = await lookup(account, id, text);
    if (prior?.status === "complete") {
      // Replaying an old UUID must not extend the authorised history.
      const window = await recent(account, plan === "free" ? 6 : 30);
      if (!window.some((row) => row.id === id && row.role === "assistant"))
        return failure(
          "Cette réponse ne fait plus partie de ton historique disponible.",
          409,
        );
      const voices = await availableVoices(account.userId, [id]);
      return json({ answer: prior.content, voice: voices[id] });
    }
    const { intent, date, goalId } = input.data;
    const userId = account.userId;
    const config = !notice && !input.data.localOnly && gatewaySettings("chat");
    const online = config && (await availability()).text;
    // Keep unavailable-provider coaching and approved local replies accessible.
    // The trigger sees only a completed user row, never a draft or an answer.
    const usage = await chatReservation(!!online, () =>
      reserveUsage(userId, plan, "chat", id, text),
    );
    const generation = new AbortController();
    let finish: Awaited<ReturnType<typeof claim>> | undefined;
    let response: Awaited<ReturnType<typeof chat>>;
    let active: GoalRecord | null = null;
    let epoch: number | undefined;
    function metadata(change?: GoalChange) {
      return change && epoch !== undefined
        ? { epoch, active, change }
        : undefined;
    }
    try {
      finish = await claim(userId, id, text, snapshot.revision, prior);
      if ((await consent(account))?.revision !== snapshot.revision)
        throw new InvalidInput();
      const update = await processJournal(account, id).catch(() => null);
      const prefs = await preferences(account).catch(() => null);
      const days =
        prefs?.journal && plan !== "free"
          ? await readDays(account, { limit: 2 }).catch(() => [])
          : [];
      const target =
        date && intent === "revoir" && prefs?.journal && plan !== "free"
          ? (await readDays(account, { dates: [date] }).catch(() => []))[0]
          : undefined;
      const correction =
        /pas moi|mon frere|ma soeur|je me suis trompe de (?:date|jour)/.test(
          fold(text),
        ) || update?.removed;
      const since = prefs?.memory_since;
      const history = prefs?.journal
        ? (await recent(account, plan === "free" ? 6 : 30)).filter(
            (m) =>
              m.id !== id &&
              m.status === "complete" &&
              m.revision === snapshot.revision &&
              (!since || Date.parse(m.created_at) > Date.parse(since)),
          )
        : [];
      if (prefs?.journal && !notice) {
        const goals = await readGoals(account, snapshot.data, prefs).catch(
          () => null,
        );
        if (goals) {
          active = goals.find((g) => g.active) ?? null;
          // A stale link carries no authority over a newer goal.
          if (!goalId || goalId === active?.id) epoch = prefs.epoch;
        }
      }
      const effectiveIntent =
        goalId && active?.id !== goalId ? undefined : intent;
      const msg = {
        id,
        text,
        revision: snapshot.revision,
        created_at: new Date().toISOString(),
      };
      const temporary = !prefs?.journal ? reconcile([], msg)[0] : undefined;
      const question =
        update?.question || (!prefs?.journal && clarify([], msg));
      const coaching =
        !notice &&
        !correction &&
        followUp({
          data: snapshot.data,
          text,
          active,
          recent: history
            .filter((m) => m.role === "assistant")
            .map((m) => m.content),
          intent: effectiveIntent,
          day: update?.day ?? temporary,
          local: !usage || !!question,
        });
      if (!usage || notice || question || correction || coaching) {
        const answer =
          notice?.text ||
          (coaching && coaching.answer) ||
          question ||
          localCoach(
            snapshot.data,
            text,
            update?.day ??
              temporary ??
              target ??
              (effectiveIntent === "preparer" ? days[0] : undefined),
            effectiveIntent,
          );
        if (usage) await usage.release();
        if ((await consent(account))?.revision !== snapshot.revision)
          throw new InvalidInput();
        await finish(
          answer,
          "complete",
          metadata(coaching ? coaching.change : undefined),
        );
        if (notice) return json({ notice });
        const voice = !correction ? await offerVoice(userId, id) : undefined;
        return json({
          answer,
          voice,
          ...(online && !usage && { limited: true }),
        });
      }
      const catalogue = await suggestions(account, plan, snapshot.data, text);
      const memory =
        prefs?.journal && plan !== "free"
          ? journalContext(snapshot.data, days, target, active)
          : undefined;
      // The profile name stays local. Use only the active goal and two
      // permitted journal observations, never a superseded profile snapshot.
      const ctx = {
        ...context(snapshot.data, snapshot.revision, [], false),
        intention: effectiveIntent,
        journal: memory,
        dernierObjectif: null,
        échanges: memory
          ? context(snapshot.data, snapshot.revision, history.slice(-6))
              .échanges
          : [],
      };
      if (prefs && (await preferences(account)).epoch !== prefs.epoch)
        throw new InvalidInput();
      response = await withUsageBudget(usage, () =>
        chat(
          ctx,
          text,
          AbortSignal.any([req.signal, generation.signal]),
          catalogue,
        ),
      );
    } catch (error) {
      // Only initialization failures reach this path. No stream exists yet.
      await Promise.allSettled([finish?.("", "interrupted"), usage?.release()]);
      throw error;
    }
    const { result, source } = response;
    const save = finish;
    const stream = await withUsageBudget(usage, async () =>
      replyStream({
        source,
        automatic: snapshot.data.profile.gearbox !== "manual",
        signal: req.signal,
        usage,
        stop: () => generation.abort(),
        async interrupted() {
          await Promise.allSettled([
            response.finish(false),
            save("", "interrupted"),
          ]);
        },
        async complete(answer) {
          if ((await result.finishReason) !== "stop")
            throw new Error("interrupted");
          const tokens = (await result.totalUsage).totalTokens;
          if ((await consent(account))?.revision !== snapshot.revision)
            throw new InvalidInput();
          await response.finish(true);
          const change =
            active?.origin !== "student" && intent !== "revoir"
              ? closingExercise(
                  answer,
                  snapshot.data.profile.gearbox !== "manual",
                )
              : undefined;
          await save(answer, "complete", metadata(change));
          const [, voice] = await Promise.all([
            usage.recordChatUnits(tokens),
            offerVoice(userId, id),
          ]);
          return voice;
        },
      }),
    );
    return new Response(stream, {
      headers: {
        ...privateHeaders,
        ...proofHeaders("chat", (config && config.model) || ""),
        "Content-Type": "application/x-ndjson; charset=utf-8",
      },
    });
  });
}
