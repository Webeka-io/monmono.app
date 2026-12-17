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
import { offerVoice, availableVoice } from "@/lib/voice-offer";
import { processJournal, readDays, preferences } from "@/lib/journal/server";
import { journalContext, localCoach } from "@/lib/journal/coaching";
import { clarify, reconcile } from "@/lib/journal/facts";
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
      voiceId: await availableVoice(account.userId),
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
    const hours = asksHours(text)
      ? (await readData(account.userId, account.db)).data
      : undefined;
    const notice = guard(text, undefined, Date.now(), hours);
    if (notice?.stop || notice?.rejected) return json({ notice });
    const snapshot = await consent(account);
    if (!snapshot)
      return failure("Active les échanges avec Paco dans tes paramètres.", 403);
    const prior = await lookup(account, id, text);
    if (prior?.status === "complete") return json({ answer: prior.content });
    const { intent, date, vocal = false } = input.data;
    const userId = account.userId;
    const config = !notice && !input.data.localOnly && gatewaySettings("chat");
    const online = config && (await availability()).text;
    const plan = await getPlan(userId);
    // Keep unavailable-provider coaching and approved local replies accessible.
    // The trigger sees only a completed user row, never a draft or an answer.
    const usage = await chatReservation(!!online, () =>
      reserveUsage(userId, plan, "chat", id, text),
    );
    const generation = new AbortController();
    let finish: Awaited<ReturnType<typeof claim>> | undefined;
    let response: Awaited<ReturnType<typeof chat>>;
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
      const correction = /pas moi|mon frere|ma soeur|je n'ai pas conduit/.test(
        fold(text),
      );
      if (!usage || notice || update?.question || correction) {
        const msg = {
          id,
          text,
          revision: snapshot.revision,
          created_at: new Date().toISOString(),
        };
        const temporary = !prefs?.journal ? reconcile([], msg)[0] : undefined;
        const question =
          update?.question || (!prefs?.journal && clarify([], msg));
        const answer =
          notice?.text ||
          question ||
          localCoach(
            snapshot.data,
            text,
            update?.day ??
              temporary ??
              target ??
              (intent === "preparer" ? days[0] : undefined),
            intent,
          );
        if (usage) await usage.release();
        if ((await consent(account))?.revision !== snapshot.revision)
          throw new InvalidInput();
        await finish(answer, "complete");
        if (!notice && !correction) await offerVoice(userId, id, vocal, !usage);
        if (online && !usage) return json({ answer, limited: true });
        return notice ? json({ notice }) : json({ answer });
      }
      const [messages, catalogue] = await Promise.all([
        plan === "free" || !prefs ? [] : recent(account, 6),
        suggestions(account, plan, snapshot.data, text),
      ]);
      const since = prefs?.memory_since;
      const ctx = {
        ...context(
          snapshot.data,
          snapshot.revision,
          messages.filter(
            (m) =>
              m.id !== id &&
              (!since || Date.parse(m.created_at) > Date.parse(since)),
          ),
          plan !== "free",
        ),
        intention: intent,
        journal:
          prefs?.journal && plan !== "free"
            ? journalContext(snapshot.data, days, target)
            : undefined,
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
          await save(answer, "complete");
          await Promise.all([
            usage.recordChatUnits(tokens),
            offerVoice(userId, id, vocal),
          ]);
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
