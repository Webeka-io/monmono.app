import { availability } from "@/lib/ai/costs";
import { withUsageBudget } from "@/lib/ai/coach-budget";
import { chat, gatewaySettings } from "@/lib/ai/provider";
import { context } from "@/lib/ai/context";
import { claim, lookup, recent } from "@/lib/ai/history";
import { readJson, InvalidInput } from "@/lib/ai/request";
import { asksHours, guard } from "@/lib/ai/safety";
import { chatInput } from "@/lib/ai/schema";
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
import { resolveGateway } from "@/lib/ai/config";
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
    if (notice) return json({ notice });
    const snapshot = await consent(account);
    if (!snapshot)
      return failure("Active les échanges avec Paco dans tes paramètres.", 403);
    const prior = await lookup(account, id, text);
    if (prior?.status === "complete") return json({ answer: prior.content });
    const config = resolveGateway("chat");
    const plan = await getPlan(account.userId);
    const [messages, catalogue] = await Promise.all([
      plan === "free" ? [] : recent(account, 6),
      suggestions(account, plan, snapshot.data, text),
    ]);
    const ctx = context(
      snapshot.data,
      snapshot.revision,
      messages.filter((m) => m.id !== id),
      plan !== "free",
    );
    const usage = await reserveUsage(account.userId, plan, "chat", id, text);
    const generation = new AbortController();
    let finish: Awaited<ReturnType<typeof claim>> | undefined;
    let response: Awaited<ReturnType<typeof chat>>;
    try {
      finish = await claim(account.userId, id, text, snapshot.revision, prior);
      if ((await consent(account))?.revision !== snapshot.revision)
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
      await Promise.allSettled([finish?.("", "interrupted"), usage.release()]);
      throw error;
    }
    const { result, source } = response;
    const save = finish;
    const stream = await withUsageBudget(usage, async () =>
      replyStream({
        source,
        automatic: ctx.gearbox !== "manual",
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
          await usage.recordChatUnits(tokens);
        },
      }),
    );
    return new Response(stream, {
      headers: {
        ...privateHeaders,
        ...proofHeaders("chat", config.model),
        "Content-Type": "application/x-ndjson; charset=utf-8",
      },
    });
  });
}
