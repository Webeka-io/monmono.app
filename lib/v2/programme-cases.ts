import type { Profile } from "@/lib/model";
import type { Situation } from "./catalogue";

// Même identifiant, même ordre des choix et même indice de réponse dans chaque
// contexte. Le serveur fixe la boîte d’après le profil au moment de la réponse.
export function adaptSituation(
  item: Situation,
  gearbox: Profile["gearbox"],
): Situation {
  switch (item.exerciceId) {
    case "mm-c1-6-s1":
      if (!gearbox) return item;
      return gearbox === "manual"
        ? {
            ...item,
            situation:
              "Tu changes de voiture à l’auto-école. Sur cette boîte manuelle, le dessin du levier a changé.",
            explication:
              "À l’arrêt avec ton moniteur, observe la grille des rapports et la position de la marche arrière. Les repères et le dispositif de sélection peuvent changer selon le modèle.",
          }
        : {
            ...item,
            situation:
              "Tu changes de voiture à l’auto-école. Sur cette boîte automatique, le sélecteur revient au centre après chaque action.",
            explication:
              "Sur cette automatique, identifie avec ton moniteur l’affichage du mode actif. Le retour du sélecteur au centre peut donner une impression trompeuse.",
          };
    case "mm-c1-6-s2":
      if (gearbox !== "manual")
        return {
          ...item,
          explication:
            "Sur cette automatique en mode D, la boîte gère les rapports. Demande à ton moniteur de t’expliquer les réactions de ce modèle.",
        };
      return {
        ...item,
        situation:
          "Ton frère te conseille de changer de rapport exactement au même moment que lui. Tu apprends sur une autre voiture à boîte manuelle.",
        choix: [
          "Les gestes de sa main droite",
          "Le temps entre ses changements",
          "Les réactions de ma voiture selon le rapport choisi",
        ],
        explication:
          "Sur cette manuelle, le choix du rapport dépend du véhicule et des conditions du trajet. Demande à ton moniteur de t’aider à reconnaître les indices utiles sur cette voiture.",
        avecMonMoniteur:
          "Quels indices me permettent de choisir un rapport adapté sur cette voiture ?",
        autoEvaluation:
          "Ai-je su expliquer mon choix sans copier une habitude familiale ?",
      };
    case "mm-c3-5-s2":
      return {
        ...item,
        situation:
          item.situation +
          " Ton passager insiste pour dépasser encore un camion et te rabattre au dernier moment.",
        explication:
          item.explication +
          " Un rabattement tardif peut surprendre les usagers que tu viens de dépasser.",
        avecMonMoniteur:
          "À quel panneau aurais-je pu anticiper le retour à droite ? À quel moment fallait-il renoncer à la sortie ?",
      };
    case "mm-c4-2-s2":
      return {
        ...item,
        situation:
          item.situation +
          " Tu as pris du retard et tes amis proposent d’écourter la pause pour arriver à l’heure.",
        explication:
          item.explication +
          " La pression de l’horaire risque de te faire négliger la fatigue.",
        avecMonMoniteur:
          "Quel arrêt accessible plus tôt permet de préserver la pause malgré le retard ?",
      };
    default:
      return item;
  }
}

// Compléments de discussion Mon Mono. À montrer après la réponse au cas.
const tips: Record<string, [trap: string, practice: string]> = {
  "C1.1": [
    "Confondre le témoin allumé et l’effet obtenu.",
    "À l’arrêt, compare avec ton moniteur deux équipements et indique comment constater l’effet de chacun.",
  ],
  "C1.2": [
    "Garder les réglages de la personne précédente ou sortir par habitude.",
    "Sur une place sûre, fais vérifier ton installation et montre les zones à observer avant d’ouvrir.",
  ],
  "C1.3": [
    "Fixer le bord de la chaussée en rectifiant le volant.",
    "Sur un trajet calme, demande à ton moniteur d’observer la direction de ton regard quand tu corriges.",
  ],
  "C1.4": [
    "Partir parce que quelqu’un attend derrière toi.",
    "Fais décrire par ton moniteur ce qui a changé entre ta première observation et le départ.",
  ],
  "C1.5": [
    "Chercher la précision au dernier instant.",
    "Compare avec ton moniteur deux ralentissements, le moment où tu les prépares et le confort à l’arrivée.",
  ],
  "C1.6": [
    "Copier les habitudes d’un proche qui utilise une autre voiture.",
    "À l’arrêt avec ton moniteur, retrouve les repères de la transmission sur le modèle de la leçon.",
  ],
  "C1.7": [
    "Continuer à viser un point fixe quand la courbe change.",
    "Après un virage choisi par ton moniteur, indique où portait ton regard à l’entrée et à la sortie.",
  ],
  "C1.8": [
    "Supposer que ton intention est évidente pour les autres.",
    "Demande à ton moniteur à quel instant un cycliste pourrait comprendre ton changement de direction.",
  ],
  "C1.9": [
    "Se concentrer sur l’arrière et perdre de vue l’avant.",
    "À l’arrêt, repère avec ton moniteur les zones masquées et dis quand interrompre le mouvement.",
  ],
  "C2.1": [
    "Se limiter aux panneaux et négliger les indices de vie du quartier.",
    "Reviens sur une rue avec ton moniteur et décris deux indices qui t’ont fait anticiper un passage.",
  ],
  "C2.2": [
    "Suivre la file la plus rapide par réflexe.",
    "Sur un axe choisi ensemble, retrouve le premier marquage utile à ton placement.",
  ],
  "C2.3": [
    "Garder ton allure habituelle dans une rue que tu connais.",
    "Avec ton moniteur, repère l’endroit où la visibilité se réduit et compare-le au début de ton ralentissement.",
  ],
  "C2.4": [
    "Oublier un usager croisé quelques instants plus tôt.",
    "Après avoir tourné, demande à ton moniteur qui a pu passer dans un angle mort.",
  ],
  "C2.5": [
    "Déduire la priorité de la largeur de la route.",
    "Reprends avec ton moniteur les indices observés de chaque côté d’une intersection.",
  ],
  "C2.6": [
    "Prendre l’impatience derrière toi pour un signal de départ.",
    "Distingue avec ton moniteur l’instant où tu vois la voiture et celui où tu peux décider de t’engager.",
  ],
  "C2.7": [
    "Chercher le même repère malgré une place différente.",
    "Compare à l’arrêt deux places avec ton moniteur et décris ce qui changerait dans ton observation.",
  ],
  "C3.1": [
    "Vouloir garder exactement ta place dans la file.",
    "Demande à ton moniteur de relever la marge que tu rétablis après une insertion.",
  ],
  "C3.2": [
    "Compter sur une action de l’autre que tu ne peux pas prévoir.",
    "Observe avec ton moniteur une zone de croisement et indique ce qui te ferait renoncer à dépasser.",
  ],
  "C3.3": [
    "Oublier ce qu’une pente masque au-delà de la partie visible.",
    "Décris après le passage la portion qui t’échappait et discute de ton allure d’approche.",
  ],
  "C3.4": [
    "Supposer que l’autre a vu ta voiture.",
    "À la fin de la leçon, comparez les indices qui vous ont alertés sur un déplacement à pied.",
  ],
  "C3.5": [
    "S’en tenir au premier intervalle repéré sous la pression des passagers.",
    "Reconstitue avec ton moniteur un changement de file en séparant premier indice, dernier contrôle et décision.",
  ],
  "C3.6": [
    "Imiter le véhicule devant toi quand le trafic redémarre.",
    "Demande à ton moniteur quand l’espace disponible après le carrefour était suffisant.",
  ],
  "C3.7": [
    "Relâcher les contrôles dès qu’une moto est passée.",
    "Sur un croquis à l’arrêt, indique avec ton moniteur les endroits où une deuxième moto pourrait être cachée.",
  ],
  "C3.8": [
    "Garder ses repères habituels quand la météo les dégrade.",
    "À l’arrêt, comparez les indices visibles sur route sèche et sous la pluie, sans rechercher de conditions difficiles.",
  ],
  "C3.9": [
    "Ne pas remarquer un changement de visibilité ou de largeur.",
    "Dessinez ensemble l’approche d’un ouvrage et placez les indices qui demandent d’anticiper.",
  ],
  "C4.1": [
    "Vouloir suivre à tout prix une direction annoncée trop tard.",
    "Prépare avec ton moniteur une solution de repli pour une direction manquée.",
  ],
  "C4.2": [
    "Accepter de rogner sur ton repos pour respecter une heure d’arrivée.",
    "Prépare sur une carte deux possibilités d’arrêt puis compare leurs marges avec ton moniteur.",
  ],
  "C4.3": [
    "Laisser une promesse ou un message urgent décider à ta place.",
    "À l’arrêt, entraîne-toi à expliquer à un proche pourquoi tu préfères reporter le départ.",
  ],
  "C4.4": [
    "Rester dans le danger en cherchant à aider.",
    "Hors circulation, décris à ton moniteur un lieu fictif pour vérifier qu’il pourrait le localiser.",
  ],
  "C4.5": [
    "Suivre une indication sans la confronter à la route.",
    "À l’arrêt, retrouve avec ton moniteur une limite de l’aide utilisée dans la notice du véhicule.",
  ],
  "C4.6": [
    "Découvrir les particularités du véhicule au moment d’une panne.",
    "En lieu sûr, repère avec ton moniteur où consulter la notice et les coordonnées d’assistance.",
  ],
  "C4.7": [
    "Chercher une économie au détriment de ton attention à la circulation.",
    "Identifie après la leçon, avec ton moniteur, une accélération que tu aurais pu éviter en anticipant.",
  ],
};

export function practiceTip(objectiveId: string) {
  const [trap, practice] = tips[objectiveId];
  return { trap, practice };
}

export function questionForStudent(item: Situation) {
  return {
    exerciceId: item.exerciceId,
    question: item.question,
    choix: item.choix,
  };
}

export function correction(item: Situation, choice: number) {
  return {
    correct: choice === item.reponse,
    expected: item.choix[item.reponse],
    explanation: item.explication,
    teacher: item.avecMonMoniteur,
    reflect: item.autoEvaluation,
    sources: item.sources,
    ...practiceTip(item.id),
  };
}
