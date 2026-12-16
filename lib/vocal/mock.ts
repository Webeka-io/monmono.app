import type { VoiceCard, VoiceContext } from "./types";
import type { VoiceNotice } from "./guard";
import { fold } from "../ai/stop";

export function opening(mode: string, context: VoiceContext) {
  switch (mode) {
    case "debrief":
      return context.goal
        ? "Tu voulais travailler sur ce point. " +
            context.goal +
            " Comment ça s’est passé ?"
        : "Qu’as-tu travaillé pendant ta leçon ?";
    case "video":
      return (
        "Reprenons ce passage. " +
        (context.passage ?? context.topic ?? "") +
        " Qu’est-ce que tu veux éclaircir ?"
      );
    case "exercise":
      return (
        "On reprend ta correction. " +
        (context.cards?.length
          ? "Lis la fiche à l’écran."
          : (context.passage ?? "")) +
        " Qu’est-ce qui t’a fait hésiter ?"
      );
    case "exam":
      return context.cards?.length === 3
        ? "Imagine la voiture stationnée. Décris sans faire le geste. " +
            context.cards[0].question
        : "Les trois fiches ne sont pas disponibles. Reviens à la préparation écrite.";
    default:
      return "Salut, c’est Paco, ton coach IA. Quelle est ta question ?";
  }
}

// Simulation écrite sur boucle locale uniquement. Aucune synthèse de substitution,
// reconnaissance distante ou réponse parallèle du chat.
export function simulation(
  mode: string,
  context: VoiceContext,
  card: (value: VoiceCard) => void,
) {
  let index = 0;
  let history = "";
  return function reply(text: string, notice: VoiceNotice | null) {
    const cleaned = fold(text);
    if (notice?.stop || notice?.rejected) return notice.text;
    if (mode === "exam") {
      if (
        /(?:permis|examen|reussi|pret).*(?:garanti|reussir|sur|pret)|(?:garanti|reussir|pret|sur).*(?:permis|examen)/.test(
          cleaned,
        )
      )
        return "Je ne peux pas prédire ton résultat. Reprenons la question en cours.";
      const cards = context.cards;
      if (cards?.length !== 3 || !cards[index])
        return "Reprends tes fiches à l’écrit avec ton moniteur.";
      card(cards[index++]);
      return (
        "Lis la réponse vérifiée à l’écran. " +
        (cards[index]?.question ??
          "Les trois questions sont terminées. Note un point à revoir avec ton moniteur.")
      );
    }
    if (notice?.source) {
      card({
        question: text,
        answer: notice.text,
        source: "Fiche officielle",
        url: notice.source.url,
      });
      return "Lis la réponse vérifiée et sa source à l’écran.";
    }
    if (notice) return notice.text;
    if (
      /^(?:on arrete|on conclut|je raccroche|j.ai fini|terminons|fin du bilan)/.test(
        cleaned,
      )
    )
      return "Tu peux raccrocher et relire tes mots à l’écrit.";
    if (mode === "debrief") {
      history += " " + cleaned;
      if (
        /(?:je corrige|plutot|en fait|je voulais dire|c.est faux)/.test(cleaned)
      )
        return "Merci pour la précision. Vérifie ta correction dans le bilan avant de le valider.";
      const questions: [RegExp, string][] = [
        [
          /reussi|mieux|facile|progresse|tout seul/,
          "Qu’est-ce qui a mieux fonctionné ?",
        ],
        [
          /difficile|mal |difficulte|rate|oublie|complique|du mal/,
          "À quel moment as-tu hésité ?",
        ],
        [
          /moniteur|monitrice|enseignant|formatrice/,
          "Quelle remarque de ton moniteur veux-tu retenir ?",
        ],
        [
          /objectif|prochain|travailler|revoir/,
          "Que voudrais-tu retravailler à la prochaine leçon ?",
        ],
        [
          /aujourd.hui|hier|\d{1,2}[\/-]\d{1,2}/,
          "Quel jour as-tu fait cette leçon ?",
        ],
        [/\d+\s*(?:h|min)|une heure/, "Combien de temps a duré la leçon ?"],
      ];
      while (index < questions.length) {
        const [pattern, question] = questions[index++];
        if (!pattern.test(history)) return question;
      }
      return "Tu peux relire ton bilan et garder seulement ce que tu confirmes.";
    }
    return index++ === 0
      ? "Quelle partie de la situation voudrais-tu reprendre avec ton moniteur ?"
      : "Note cette question pour ta prochaine leçon. Veux-tu préciser un point ?";
  };
}
