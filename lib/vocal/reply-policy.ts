import { noSource } from "../ai/safety";
import { fold } from "../ai/stop";
import { validReply } from "./answer";
import { voiceGuard } from "./guard";

type Settings = Record<string, string | undefined>;
const percent = (raw: string | undefined, fallback: number) =>
  raw === undefined
    ? fallback
    : /^(?:100|[1-9]?\d)$/.test(raw)
      ? Number(raw)
      : 0;

// The defaults are percentages, not probabilities rounded at each request.
// Postgres samples only after locking the account and checking today's decision.
export function replySettings(env: Settings = process.env) {
  const cents = env.PACO_REPLY_MONTHLY_CENTS;
  return {
    first: percent(env.PACO_REPLY_FIRST_PERCENT, 80),
    vocal: percent(env.PACO_REPLY_VOCAL_PERCENT, 50),
    written: percent(env.PACO_REPLY_WRITTEN_PERCENT, 25),
    monthly: cents && /^[1-9]\d{0,7}$/.test(cents) ? Number(cents) * 10000 : 0,
    verified: env.PACO_REPLY_TIMBRE_VERIFIED === "true",
  };
}

export function coachingTurn(question: string, answer: string) {
  const words = fold(question)
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  return (
    !!words &&
    !!answer.trim() &&
    !/^(?:(?:salut|bonjour|hello|coucou|bonsoir|hey|paco|ca va|comment vas tu|comment tu vas|comment ca va|merci|beaucoup|ok|d accord|a bientot|au revoir|oui|non) *)+$/.test(
      words,
    ) &&
    !voiceGuard(question) &&
    !answer.includes(noSource) &&
    !/mode limite|indisponible|stationne en securite|erreur technique|reessaie|je ne peux pas|pas de source|fiche officielle/.test(
      fold(answer),
    )
  );
}

// Refuse the whole message. Never clip a sentence or ask a model to rewrite it.
export function speakable(answer: string, automatic: boolean, question = "") {
  return (
    answer.length <= 200 &&
    /[.!?]$/u.test(answer) &&
    !/[\n•*#\[\]{}]|(?:^|\s)[–—-]\s/u.test(answer) &&
    !/violence|accident|urgence|panique|danger|trauma|suicid|source|consulte|juridique|blessure|victime|depress|harcele|maltrait/.test(
      fold(answer + " " + question),
    ) &&
    validReply(answer, automatic)
  );
}
