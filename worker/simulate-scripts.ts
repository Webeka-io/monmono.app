import { emptyContent } from "../lib/studio/content";
import { scenes } from "../lib/studio/planning";
import type { Content, Rubric } from "../lib/studio/types";

// Offline fixtures only. Excerpts from the DILA text of the arrêté of 19/02/2010.
// Neither a consultation nor an editorial attestation in the live Studio.
type Script = {
  rubric: Rubric;
  topic: string;
  objective: string;
  scene?: keyof typeof scenes;
  question: string;
  answer: string;
  explanation: string;
  closing: string;
  evidence: [number, string, string, string];
};
const scripts: Script[] = [
  {
    rubric: "defi",
    topic: "Le rebond et ta pédale",
    objective: "Préparer un arrêt face à un risque masqué.",
    scene: "ballon",
    question: "Le ballon rebondit. Que fait ton pied droit ?",
    answer: "Relâche l’accélérateur et prépare-toi à freiner.",
    explanation:
      "Regarde entre les voitures garées. Un enfant pourrait suivre le ballon.",
    closing: "À quel moment as-tu levé le pied ?",
    evidence: [
      1,
      "35825919",
      "2018-01-01",
      "à percevoir et à anticiper les dangers engendrés par la circulation et à agir de façon appropriée",
    ],
  },
  {
    rubric: "examen",
    topic: "La place de ton moniteur",
    objective: "Se représenter la place de chacun le jour du permis.",
    question: "Où s’assoit ton moniteur à l’examen ?",
    answer: "Ton moniteur s’installe à l’arrière.",
    explanation:
      "L’expert prend la place du passager avant droit. Imagine cette disposition dès ta prochaine leçon.",
    closing: "Quel changement te surprend le plus ?",
    evidence: [
      6,
      "29209280",
      "2014-08-01",
      "L'expert s'installe à la place du passager avant droit. Un représentant de l'établissement d'enseignement de la conduite et de la sécurité routière ou, dans le cas d'un candidat libre, une personne titulaire du permis de conduire de la catégorie B, est obligatoirement présent durant l'épreuve pratique. Il s'installe à l'arrière, de manière à gêner le moins possible la vision vers l'arrière.",
    ],
  },
  {
    rubric: "chiffre",
    topic: "Une vérification réussie",
    objective: "Comprendre la valeur du contrôle technique demandé à l’oral.",
    question: "Combien vaut une vérification correcte ?",
    answer: "1 point pour la vérification.",
    explanation:
      "À l’épreuve pratique du permis B en France, chaque réponse orale correcte vaut aussi un point.",
    closing: "Quelle vérification veux-tu revoir ?",
    evidence: [
      28,
      "45902421",
      "2022-06-13",
      "1 point est attribué si la vérification est correcte ; 1 point est attribué si la réponse à la question en lien avec la sécurité routière est correcte ; 1 point est attribué si la réponse à la question portant sur les notions élémentaires de premiers secours est correcte.",
    ],
  },
  {
    rubric: "defi",
    topic: "Décaler ou patienter",
    objective: "Renoncer à un déplacement latéral en cas de doute.",
    scene: "angle",
    question: "Tu veux aller à gauche. Tu te décales déjà ?",
    answer: "Reste dans ta voie.",
    explanation:
      "Le deux-roues se rapproche sur ta gauche. Laisse-le passer et refais tes contrôles avant de décider.",
    closing: "Quand as-tu vu le deux-roues arriver ?",
    evidence: [
      21,
      "21901109",
      "2010-03-03",
      "Partager la chaussée ; Maintenir des espaces de sécurité.",
    ],
  },
  {
    rubric: "examen",
    topic: "Le créneau surprise",
    objective: "Identifier qui choisit la manœuvre avec recul.",
    question: "Tu préfères le créneau. Tu peux choisir ?",
    answer: "C’est l’expert qui choisit la manœuvre en marche arrière.",
    explanation:
      "Entraîne-toi aussi au demi-tour avec ton moniteur. Il fait partie des possibilités.",
    closing: "Quel exercice aimerais-tu retravailler ?",
    evidence: [
      25,
      "29209267",
      "2014-08-01",
      "6. Demi-tour. La réalisation du freinage pour s'arrêter avec précision est annoncée par l'expert et peut être effectuée à l'occasion de tout arrêt imposé par la signalisation ou en utilisant un repère vertical, précis et bien visible. Le choix de la manœuvre en marche arrière est à l'initiative de l'expert",
    ],
  },
  {
    rubric: "chiffre",
    topic: "La régularité au volant",
    objective: "Comprendre le niveau maximal d’une compétence de conduite.",
    question: "Quel niveau récompense ta régularité ?",
    answer: "Le niveau 3.",
    explanation:
      "Au permis B en France, tu montres que tu maîtrises la compétence chaque fois que c’est utile. La perfection n’est pas exigée.",
    closing: "Quel geste est devenu naturel pour toi ?",
    evidence: [
      27,
      "24518860",
      "2011-09-19",
      "Niveau 3 : la compétence est correctement et régulièrement restituée. Le candidat a su la mettre en œuvre à chaque fois que cela était utile. Le niveau 3 ne correspond pas à une prestation parfaite",
    ],
  },
  {
    rubric: "defi",
    topic: "Qui bouge en premier",
    objective: "Repérer l’ordre des déplacements à un passage piéton.",
    scene: "pieton",
    question: "Qui se met en mouvement en premier ?",
    answer: "Le piéton, sur ta droite.",
    explanation:
      "Il avance déjà quand la voiture commence à bouger. Reste à l’arrêt pour le laisser traverser.",
    closing: "Avais-tu vu son premier pas ?",
    evidence: [
      23,
      "21901113",
      "2010-03-03",
      "Il adopte une attitude courtoise au volant envers les autres usagers de la route et prend en compte plus particulièrement les usagers vulnérables.",
    ],
  },
  {
    rubric: "defi",
    topic: "Une voiture vient de passer",
    objective: "Garder son repère pendant un freinage.",
    scene: "stop",
    question: "La voiture passe. Où veux-tu immobiliser la tienne ?",
    answer: "Juste avant la ligne du stop.",
    explanation:
      "Garde la ligne comme repère et dose ton freinage. Une autre voiture pourrait arriver.",
    closing: "La voiture qui passe a-t-elle capté ton regard ?",
    evidence: [
      25,
      "29209267",
      "2014-08-01",
      "un freinage pour s'arrêter avec précision",
    ],
  },
];

export function simulatedScripts(
  day = "2026-12-16",
): { rubric: Rubric; content: Content }[] {
  return scripts.map(
    ({
      rubric,
      topic,
      objective,
      scene,
      question,
      answer,
      explanation,
      closing,
      evidence,
    }) => {
      const [article, id, effectiveFrom, excerpt] = evidence;
      const transcript = [
        question,
        rubric === "defi" && "Minute, je balise !",
        answer,
        explanation,
        closing,
      ]
        .filter(Boolean)
        .join("\n");
      const context =
        "France · Permis B · Épreuve pratique · " + day.slice(0, 4);
      return {
        rubric,
        content: {
          ...emptyContent(topic, rubric),
          objective,
          question,
          answer,
          explanation,
          scene: scene ? scenes[scene] : "Paco face caméra.",
          visuals:
            "Simulation locale · " +
            (scene
              ? "Entourer l’indice au replay."
              : "Présenter la référence."),
          transcript,
          subtitles: transcript,
          thumbnail: topic,
          claim: rubric === "defi" ? "advice" : "exam",
          sources: [
            {
              article: "Arrêté du 19/02/2010 · art. " + article,
              url:
                "https://www.legifrance.gouv.fr/loda/article_lc/LEGIARTI0000" +
                id,
              excerpt,
              context,
              checkedOn: day,
              effectiveFrom,
              validUntil: "",
              reviewer: "",
              status: "pending",
            },
          ],
          instagram: { caption: question + " " + closing },
          facebook: {
            title: topic,
            description: [question, answer, explanation].join(" "),
          },
          youtube: {
            title: question,
            description: [answer, explanation, context].join(" "),
            made_for_kids: false,
            contains_synthetic_media: true,
          },
        },
      };
    },
  );
}
