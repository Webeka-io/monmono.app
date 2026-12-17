import { gatewayRoute } from "../ai/gateway";
import { costAction, monthlyCaps } from "../ai/costs";
import { voiceMode } from "./policy";
import { replySettings } from "./reply-policy";

type Env = Record<string, string | undefined>;
export const mockReply = (env: Env = process.env) =>
  voiceMode(env) === "mock" && env.PACO_REPLY_MOCK === "true";

export function authorizedReply(userId: string, env: Env = process.env) {
  if (mockReply(env)) return true;
  const mode = voiceMode(env);
  const test =
    mode === "test" &&
    (env.PACO_VOICE_TEST_USER_IDS ?? "")
      .split(",")
      .some((id) => !!id.trim() && id.trim() === userId);
  const caps = monthlyCaps(env);
  const settings = replySettings(env);
  return (
    (mode === "live" || test) &&
    env.PACO_VOICE_TRANSPORT === "direct" &&
    !!settings.monthly &&
    settings.verified &&
    !!caps.global &&
    !!caps.voice &&
    gatewayRoute("reply", env).ok
  );
}

// No call-minute, Flash tariff or dictation access required for a chat reply.
// This projection neither reserves a credit nor contacts the Gateway.
export async function replyAvailable(userId: string): Promise<boolean> {
  if (mockReply()) return true;
  if (!authorizedReply(userId)) return false;
  const flags = await costAction("available", {}).catch(() => null);
  return (
    !!flags &&
    typeof flags === "object" &&
    !Array.isArray(flags) &&
    flags.reply === true
  );
}
