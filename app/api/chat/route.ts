import { chat, gatewaySettings } from "@/lib/ai/provider";
import { context } from "@/lib/ai/context";
import { claim, lookup, recent } from "@/lib/ai/history";
import { readJson, InvalidInput } from "@/lib/ai/request";
import { guard } from "@/lib/ai/safety";
import { chatInput } from "@/lib/ai/schema";
import {
  authorized,
  consent,
  failure,
  json,
  privateHeaders,
  reserve,
} from "@/lib/ai/server";
import { replyStream } from "@/lib/ai/stream";
import { getPlan } from "@/lib/access";

export const maxDuration = 60;

export async function GET(req: Request) {
  return authorized(req, async (account) => {
    const messages = await recent(
      account,
      (await getPlan(account.userId)) === "free" ? 6 : 30,
    );
    return json({
      conversationId: account.userId,
      messages: messages.map(({ id, role, status, content }) => ({
        id,
        role,
        status,
        content,
      })),
      configured: !!gatewaySettings("chat"),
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
    const notice = guard(text);
    if (notice) return json({ notice });
    const snapshot = await consent(account);
    if (!snapshot)
      return failure("Active les échanges avec Paco dans tes paramètres.", 403);
    const prior = await lookup(account, id, text);
    if (prior?.status === "complete") return json({ answer: prior.content });
    if (!gatewaySettings("chat"))
      return failure(
        "Paco est indisponible. Tu peux toujours préparer ou raconter ta leçon.",
      );
    const messages = await recent(account, 6);
    const ctx = context(
      snapshot.data,
      snapshot.revision,
      messages.filter((m) => m.id !== id),
    );
    const usage = await reserve(account.userId, "chat");
    const generation = new AbortController();
    let finish: Awaited<ReturnType<typeof claim>> | undefined;
    let result: Awaited<ReturnType<typeof chat>>;
    try {
      finish = await claim(account.userId, id, text, snapshot.revision, prior);
      result = await chat(
        ctx,
        text,
        AbortSignal.any([req.signal, generation.signal]),
      );
    } catch (error) {
      // Only initialization failures reach this path. No stream exists yet.
      await Promise.allSettled([finish?.("", "interrupted"), usage.release()]);
      throw error;
    }
    const save = finish;
    const stream = replyStream({
      source: result.textStream,
      automatic: ctx.gearbox !== "manual",
      signal: req.signal,
      usage,
      stop: () => generation.abort(),
      interrupted: () => save("", "interrupted"),
      async complete(answer) {
        if ((await result.finishReason) !== "stop")
          throw new Error("interrupted");
        const tokens = (await result.totalUsage).totalTokens;
        await save(answer, "complete");
        await usage.recordChatUnits(tokens);
      },
    });
    return new Response(stream, {
      headers: {
        ...privateHeaders,
        "Content-Type": "application/x-ndjson; charset=utf-8",
      },
    });
  });
}
