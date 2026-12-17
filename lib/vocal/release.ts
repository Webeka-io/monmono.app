import { realVoiceReady, voiceMode } from "./policy";
import { replyRouteReady } from "./reply-access";

// Each enabled route must pass its own checks. A working call must never
// stand in for the rights, timbre or dedicated budget of a chat reply.
export function voiceReleaseReady(env: Record<string, string | undefined>) {
  if (env.PACO_VOICE_MODE !== "live") return true;
  if (voiceMode(env) !== "live") return false;
  const calls = env.PACO_GATEWAY_VERIFIED_SPEECH === "true";
  const replies = env.PACO_GATEWAY_VERIFIED_REPLY_V4 === "true";
  return (
    (calls || replies) &&
    (!calls || realVoiceReady(env)) &&
    (!replies || replyRouteReady(env))
  );
}
