import { pedagogy } from "../ai/prompts";
import agent from "../../config/paco-vocal-v1.json";
import { noSource, redact, safeSentence } from "../ai/safety";
import { fold } from "../ai/stop";
import { voiceGuard } from "./guard";
import type { VoiceTurn } from "./input";
import type { VoiceCard, VoiceContext } from "./types";

type Spoken = {
  answer: string;
  card?: VoiceCard;
  stop?: boolean;
  finish?: boolean;
};
type Generate = (system: string, prompt: string) => Promise<string>;

// The question, generated text and client-carried history are untrusted.
// Source cards are server-validated and never passed through a model.
export async function voiceAnswer(
  input: VoiceTurn,
  context: VoiceContext,
  user: string,
  seconds: number,
  generate: Generate,
): Promise<Spoken> {
  const notice = voiceGuard(user);
  if (notice?.stop) return { answer: notice.text, stop: true };
  if (notice?.rejected) return { answer: notice.text };
  if (
    /^(?:on arrete|on conclut|je raccroche|j.ai fini|terminons|fin du bilan)(?:[.!?,… ]|merci|paco)*$/.test(
      fold(user),
    )
  )
    return { answer: "Tu peux reprendre tes mots à l’écrit.", finish: true };
  const { mode } = input.target;
  const { cards, goal, gearbox, topic, passage } = context;
  if (mode === "exam") {
    const index = input.history.length;
    const card = cards?.[index];
    if (!card || cards?.length !== 3)
      return { answer: "Reprends tes fiches à l’écrit avec ton moniteur." };
    return {
      card,
      answer:
        "Lis la réponse vérifiée à l’écran. " +
        (cards[index + 1]?.question ??
          "Tu as terminé les trois questions. Note un point à revoir avec ton moniteur."),
    };
  }
  if (notice?.source)
    return {
      answer: "Lis la réponse vérifiée et sa source à l’écran.",
      card: {
        question: user,
        answer: notice.text,
        source: "Fiche officielle",
        url: notice.source.url,
      },
    };
  if (notice) return { answer: notice.text };
  if (mode === "exercise" && cards?.[0])
    return {
      card: cards[0],
      answer:
        "Relis la fiche à l’écran et note ce que tu veux vérifier avec ton moniteur.",
    };
  const system =
    pedagogy +
    "\n" +
    agent.conversation_config.agent.prompt.prompt
      .replace("{{mode}}", mode)
      .replace("{{seconds}}", String(seconds))
      .replace("{{context}}", "dans le message JSON") +
    " Réponds en texte brut en moins de 160 caractères, sans lien, chiffre ni nom propre. Ne cite pas les mots de l’élève.";
  const history = input.history
    .filter(({ user, answer }) => !voiceGuard(user) && !voiceGuard(answer))
    .map(({ user, answer }) => ({
      user: redact(user),
      answer: redact(answer),
    }));
  const prompt = JSON.stringify({
    context: {
      gearbox,
      goal,
      topic: topic && redact(topic),
      passage: passage && redact(passage),
    },
    history,
    user: redact(user),
  });
  const answer = (await generate(system, prompt)).trim().normalize("NFC");
  return { answer: validReply(answer, gearbox === "auto") ? answer : noSource };
}

// The metered generation checks the same guard before accepting its output.
export function validReply(answer: string, automatic: boolean) {
  return answer.length <= 240 && safeReplyContent(answer, automatic);
}

export function safeReplyContent(answer: string, automatic: boolean) {
  return !(
    !answer ||
    /[\p{Cc}\p{Cf}]/u.test(answer) ||
    !safeSentence(answer, automatic) ||
    voiceGuard(answer) ||
    answer.split("?").length > 2 ||
    /\b(?:tourne|avance|accelere|freine|depasse|double|recule|engage.toi|change de voie)\b/.test(
      fold(answer),
    )
  );
}
