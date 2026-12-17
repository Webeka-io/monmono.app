import "server-only";
import { transcribe, type audioConfig } from "../ai/audio";
import { directReply } from "../ai/direct";
import { voiceAnswer } from "./answer";
import type { SpokenReply } from "./hands-free";
import type { voiceInput } from "./input";
import { synthesize } from "./synthesis";
import type { VoiceContext } from "./types";

type Turn = {
  input: Awaited<ReturnType<typeof voiceInput>>;
  context: VoiceContext;
  config: NonNullable<ReturnType<typeof audioConfig>>;
  expires: number;
  signal: AbortSignal;
  stillActive: () => Promise<void>;
  finish: () => Promise<void>;
};

// The caller owns the authenticated session, claim and one usage context.
// Every network step has its own cost reservation but shares the same turn.
export async function runVoiceTurn({
  input,
  context,
  config,
  expires,
  signal,
  stillActive,
  finish,
}: Turn): Promise<SpokenReply> {
  const silence = { user: "", answer: "", audio: "" };
  if (!input.audio) return silence;
  await stillActive();
  const user = (await transcribe(input.audio, config, signal)).trim();
  await stillActive();
  if (
    !user ||
    user.length > 600 ||
    /^\[?(?:bruit|silence|musique)\]?[.!]?$/iu.test(user)
  )
    return silence;

  try {
    const result = await voiceAnswer(
      input,
      context,
      user,
      Math.ceil((expires - Date.now()) / 1000),
      (system, prompt) =>
        directReply(system, prompt, signal, context.gearbox === "auto"),
    );
    if (result.stop || result.finish) {
      await finish();
      return { user, ...result, audio: "" };
    }
    signal.throwIfAborted();
    const speech = await synthesize(result.answer, signal, stillActive);
    await stillActive();
    return { user, ...result, audio: speech };
  } catch {
    // Preserve the student's words only if still authorized. Never replay a
    // paid step or present a partial response as something Paco said aloud.
    await stillActive();
    await finish();
    return { user, answer: "", audio: "" };
  }
}
