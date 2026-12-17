import { noSource } from "../ai/safety";
import { fold } from "../ai/stop";
import { safeReplyContent } from "./answer";
import { voiceGuard } from "./guard";

type Settings = Record<string, string | undefined>;
export const replyModel = "elevenlabs/eleven-v4";
export const maxReplyCharacters = 300;

// The exact same NFC string is priced, counted, checked and sent. UTF-8 bytes
// and JavaScript UTF-16 code units would disagree with Postgres char_length.
export const normalizeReply = (text: string) => text.trim().normalize("NFC");
export const replyCharacters = (text: string) =>
  [...normalizeReply(text)].length;

export function replySettings(env: Settings = process.env) {
  const cents = env.PACO_REPLY_MONTHLY_CENTS;
  const raw = env.PACO_REPLY_TEXT_THRESHOLD;
  return {
    threshold:
      raw && /^[1-9]\d{0,2}$/.test(raw) && Number(raw) < maxReplyCharacters
        ? Number(raw)
        : 80,
    monthly: cents && /^[1-9]\d{0,7}$/.test(cents) ? Number(cents) * 10000 : 0,
    verified: env.PACO_REPLY_V4_TIMBRE_VERIFIED === "true",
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

// Only complete, safe, pronounceable messages. In particular square brackets
// are instructions to Eleven v4 and must never reach the provider.
export function speakable(
  answer: string,
  automatic: boolean,
  question = "",
  threshold = replySettings().threshold,
) {
  const text = normalizeReply(answer);
  const characters = replyCharacters(text);
  return (
    characters > threshold &&
    characters <= maxReplyCharacters &&
    /[.!?]$/u.test(text) &&
    !/^[^.!?]+\?$/u.test(text) &&
    !/[\n•*#\[\]{}]|(?:^|\s)[–—-]\s/u.test(text.normalize("NFKC")) &&
    !/violence|accident|urgence|panique|danger|trauma|suicid|source|consulte|juridique|blessure|victime|depress|harcele|maltrait|mot de passe|donnees personnelles|cle api|secret|stationne en securite|erreur technique|indisponible/.test(
      fold(text + " " + question),
    ) &&
    !/(?:^|\s)(?:https?|www)\b|\p{L}+\.\p{L}{2,}\b|\p{Extended_Pictographic}/iu.test(
      text,
    ) &&
    safeReplyContent(text, automatic)
  );
}
