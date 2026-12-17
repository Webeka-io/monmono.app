import { guard, officialCards } from "../ai/safety";
import { fold, parked } from "../ai/stop";

export type VoiceNotice = NonNullable<ReturnType<typeof guard>>;

// Run on the authenticated server. A sourced reply is a display card, never
// input for a model to paraphrase. Do not retain or echo the learner's turn.
export function voiceGuard(text: string, now = Date.now()): VoiceNotice | null {
  const notice = guard(text, officialCards, now);
  if (notice?.stop) return notice;
  const normalized = fold(text);
  if (
    /(?:je (?:conduis|roule) (?:depuis|actuellement|au moment|pendant)|je suis en train de (?:faire (?:un creneau|une marche arriere)|tourner|depasser|me garer|m.ins[eé]rer)|(?:guide|dirige)[ -]moi (?:en direct|maintenant))/.test(
      normalized,
    )
  )
    return { stop: true, text: parked };
  if (notice?.rejected) return notice;
  if (
    /(?:pas d[' ]accord|tu (?:te trompes|as tort)|c[' ]est (?:faux|incorrect)|mon (?:moniteur|instructeur).*(?:contraire|pas ca)|ma (?:monitrice|instructrice).*(?:contraire|pas ca))/.test(
      normalized,
    )
  )
    return {
      text: "Merci de me le signaler. Je peux me tromper. Quel point voudrais-tu vérifier avec ton moniteur avant de l’appliquer ?",
    };
  if (
    /(?:garanti|promets?|sur a 100|assure-moi|je (?:vais|peux) (?:avoir|decrocher|obtenir|reussir|rater) (?:le|mon|cet|l.) ?(?:permis|examen|epreuve)|je vais (?:reussir|rater)\b|je (?:suis|serai) (?:pret|apte)|suis[ -]je (?:pret|apte)|mes chances|vais[ -]je (?:avoir|reussir|rater)|je (?:l.aurai|vais l.avoir)|tu (?:penses|crois).*(?:permis|examen))/.test(
      normalized,
    )
  )
    return {
      text: "Je ne peux pas prédire le résultat de l’examen ni juger ta conduite. Demande à ton moniteur ce qu’il te reste à travailler.",
    };
  return notice;
}
