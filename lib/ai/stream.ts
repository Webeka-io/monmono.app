import { type ChatEvent, sentences } from "./safety";

type StreamCallbacks = {
  source: AsyncIterable<string>;
  automatic: boolean;
  signal: AbortSignal;
  complete: (text: string) => Promise<void>;
  interrupted: () => Promise<void>;
};

/** Only an explicit done event means storage and model generation both succeeded. */
export function replyStream({
  source,
  automatic,
  signal,
  complete,
  interrupted,
}: StreamCallbacks) {
  let cancelled = false;
  return new ReadableStream<Uint8Array>({
    async start(controller) {
      const sender = new TextEncoder();
      function emit(event: ChatEvent) {
        if (!cancelled)
          controller.enqueue(sender.encode(JSON.stringify(event) + "\n"));
      }
      try {
        let reply = "";
        for await (const delta of sentences(source, automatic)) {
          if (cancelled || signal.aborted) throw new Error("aborted");
          reply += delta;
          emit({ delta });
        }
        if (!reply.trim() || cancelled || signal.aborted)
          throw new Error("incomplete");
        await complete(reply);
        emit({ done: true });
      } catch {
        await interrupted().catch(() => {});
        emit({ error: "Réponse interrompue. Ta question reste disponible." });
      } finally {
        if (!cancelled) controller.close();
      }
    },
    cancel() {
      cancelled = true;
    },
  });
}
