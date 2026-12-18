import {
  maxReplyCharacters,
  replyCharacters,
  speakable,
} from "../vocal/reply-policy";

// Two wordings of the same supervised exercise. Keep the infinitive for
// goals and the second-person form for the chat, including the transcript.
const actions = [
  ["dire", "dis"],
  ["montrer", "montre"],
  ["décrire", "décris"],
  ["expliquer", "explique"],
  ["annoncer", "annonce"],
  ["nommer", "nomme"],
  ["repérer", "repère"],
  ["comparer", "compare"],
  ["identifier", "identifie"],
  ["indiquer", "indique"],
  ["présenter", "présente"],
  ["demander", "demande"],
  ["vérifier", "vérifie"],
] as const;

const exercise =
  /(?:^|[.!]\s+)(À la prochaine leçon, essaie (?:de |d[’'])|En leçon, )(\p{Ll}+)( [^.!?\n]{1,144})\.$/u;

export function closingAction(answer: string) {
  const match = answer.trim().match(exercise);
  if (!match) return;
  const short = match[1] === "En leçon, ";
  const pair = actions.find((verbs) => verbs[short ? 1 : 0] === match[2]);
  if (!pair) return;
  const action = pair[0] + match[3];
  if (action.length >= 16 && action.length <= 145) return action;
}

// Only rewrite the fixed lead-in of a complete, still unsent sentence.
// Never omit an observation, a condition or even part of the exercise.
export function conciseExercise(
  prefix: string,
  sentence: string,
  automatic: boolean,
) {
  if (replyCharacters(prefix + sentence) <= maxReplyCharacters) return sentence;
  const match = sentence.trim().match(exercise);
  if (
    match?.index !== 0 ||
    !match[1].startsWith("À la prochaine leçon") ||
    !/\b(?:moniteur|monitrice)\b/u.test(match[3])
  )
    return sentence;
  const pair = actions.find(([verb]) => verb === match[2]);
  if (!pair) return sentence;
  const shorter = sentence.replace(match[1] + match[2], "En leçon, " + pair[1]);
  return speakable(prefix + shorter, automatic) ? shorter : sentence;
}
