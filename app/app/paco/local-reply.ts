import { guard } from "@/lib/ai/safety";
import { fold } from "@/lib/ai/stop";
import { frenchDate, type Data } from "@/lib/model";

export function localReply(
  text: string,
  data: Data,
): NonNullable<ReturnType<typeof guard>> {
  const now = Date.now();
  const notice = guard(text, undefined, now, data);
  if (notice) return notice;

  const question = fold(text)
    .replace(/[!?,.\s]+/g, " ")
    .trim()
    .replace(/^(?:bonjour|salut|coucou|bonsoir)(?: |$)/, "")
    .replace(/^paco(?: |$)/, "");
  if (
    !question ||
    /^(?:aide|aide-moi|tu sers a quoi|a quoi (?:tu sers|sers-tu)|que peux-tu faire|tu peux faire quoi)$/.test(
      question,
    )
  )
    return {
      text: "Salut ! En mode limité, je peux te rappeler tes dates et le total de tes heures déclarées. Tu peux aussi me poser une question sur les points à l’examen.",
    };

  const appointment = question.replace(
    /^(?:c'est quand|quand (?:est|a lieu)|(?:quelle est )?la date de|rappelle-moi la date de) /,
    "",
  );
  const { exam, nextLesson } = data.profile;
  if (/^(?:mon examen(?: du permis)?|ma date d'examen)$/.test(appointment))
    return {
      text: exam
        ? `Tu as indiqué le ${frenchDate(exam)} pour ton examen.`
        : "Tu n’as pas encore indiqué de date d’examen.",
    };
  if (/^ma prochaine (?:lecon|seance)(?: de conduite)?$/.test(appointment))
    return {
      text: nextLesson
        ? `Tu as indiqué le ${frenchDate(nextLesson)} pour ta prochaine leçon.`
        : "Tu n’as pas encore indiqué de date pour ta prochaine leçon.",
    };

  // Keep the calculation and its caveats in the same place as the online reply.
  if (/^mes heures(?: de conduite| declarees)?$/.test(question)) {
    const hours = guard(
      "Combien d’heures ai-je déclarées ?",
      undefined,
      now,
      data,
    );
    if (hours) return hours;
  }

  return {
    text: "Je suis en mode limité et je ne peux pas répondre à cette question. Tu peux par exemple me demander « C’est quand ma prochaine leçon ? »",
  };
}
