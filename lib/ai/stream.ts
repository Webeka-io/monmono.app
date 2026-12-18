import { ProviderIssue } from "./issues";
import { type ChatEvent, sentences } from "./safety";
import { conciseExercise } from "../journal/exercise";

type StreamCallbacks = {
  source: AsyncIterable<string>;
  automatic: boolean;
  signal: AbortSignal;
  usage: { commit(): Promise<void>; release(): Promise<void> };
  stop?: () => void;
  complete: (
    text: string,
  ) => Promise<void | import("../reply-types").ReplyVoices[string] | undefined>;
  interrupted: () => Promise<void>;
};

/** Only an explicit done event means storage and model generation both succeeded. */
export function replyStream({
  source,
  automatic,
  signal,
  usage,
  stop,
  complete,
  interrupted,
}: StreamCallbacks) {
  let cancelled = false;
  let charge: Promise<void> | undefined;
  let cleanup: Promise<void> | undefined;
  let finishing = false;

  // Aborting the provider, cancelling the reader and a stream error may all race.
  // History can be interrupted even when the daily credit is already spent.
  function interrupt() {
    return (cleanup ??= (async () => {
      stop?.();
      const committed =
        charge &&
        (await charge.then(
          () => true,
          () => false,
        ));
      await Promise.allSettled([
        interrupted(),
        ...(committed ? [] : [usage.release()]),
      ]);
    })());
  }
  function abort() {
    if (!finishing) void interrupt();
  }
  return new ReadableStream<Uint8Array>({
    async start(controller) {
      const sender = new TextEncoder();
      function emit(event: ChatEvent) {
        if (!cancelled && !signal.aborted)
          controller.enqueue(sender.encode(JSON.stringify(event) + "\n"));
      }
      signal.addEventListener("abort", abort, { once: true });
      try {
        if (signal.aborted) throw new Error("aborted");
        let reply = "";
        for await (const delta of sentences(source, automatic)) {
          if (cancelled || signal.aborted) throw new Error("aborted");
          if (!charge) {
            if (!delta.trim()) continue;
            // Persist consumption before exposing any text, including when
            // the runtime is terminated immediately after the first enqueue.
            charge = usage.commit();
            await charge;
            if (cancelled || signal.aborted) throw new Error("aborted");
          }
          const text = conciseExercise(reply, delta, automatic);
          reply += text;
          emit({ delta: text });
        }
        if (!reply.trim() || cancelled || signal.aborted)
          throw new Error("incomplete");
        finishing = true;
        const voice = await complete(reply);
        emit({ done: true, ...(voice && { voice }) });
      } catch (error) {
        await interrupt();
        emit({
          ...(error instanceof ProviderIssue && { code: error.code }),
          error: "Réponse interrompue. Ta question reste disponible.",
        });
      } finally {
        signal.removeEventListener("abort", abort);
        if (!cancelled) controller.close();
      }
    },
    cancel() {
      cancelled = true;
      if (!finishing) return interrupt();
    },
  });
}
