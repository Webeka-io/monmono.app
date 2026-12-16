import type { Brief } from "../lib/library/catalogue";

// Each tuple gives the first zero-based shot of a visible action. The action
// continues until the next cut. Keep in sync with engine/classroom.py.
const actions: Record<number, [number, string][]> = {
  1: [
    [0, "Gabarit A, reflet et appuis"],
    [3, "Avancée du siège et hauteur du regard"],
    [7, "Gabarit B, changement du champ de vision"],
    [9, "Recul du siège et réglage des miroirs"],
  ],
  2: [
    [0, "Pédales et disques sur le plat"],
    [2, "Débrayage"],
    [3, "Contact progressif et mise en mouvement"],
    [10, "Démarrage en pente avec le frein"],
  ],
  3: [
    [0, "Essai 1, remontée rapide, témoin du moteur arrêté"],
    [4, "Essai 2, pédale progressive et roues en mouvement"],
  ],
  4: [
    [
      0,
      "Piéton latéral à gauche hors du champ arrière, véhicule presque arrêté",
    ],
  ],
  5: [
    [0, "Regard vers le bord proche"],
    [3, "Deuxième trajectoire dans la courbe"],
    [5, "Comparaison des marges au trottoir"],
  ],
  6: [
    [0, "Sélecteur A, frein et accélérateur, mode P"],
    [7, "Commandes B, boutons PRND, véhicule immobilisé"],
  ],
  7: [
    [0, "Courbe de freinage et à-coup du passager"],
    [3, "Deuxième arrêt, décélération plus progressive"],
  ],
  8: [[0, "Ouverture d’une rue à droite et accès privé voisin"]],
  9: [[0, "Ligne de stop, masque et trois positions possibles"]],
  10: [[0, "Piéton à droite, regard et pas vers le bord du passage"]],
  11: [[0, "Deux-roues à gauche, reflet qui disparaît et vue latérale"]],
  12: [[0, "Ballon depuis la droite entre les voitures, zone arrière masquée"]],
  13: [
    [0, "Entrée sud, circulation sur l’anneau"],
    [1, "Vue conducteur, panneau du giratoire"],
    [3, "Ligne et cédez-le-passage"],
    [4, "Vue du dessus, la voiture orange continue sur l’anneau"],
    [8, "Vue conducteur, passage devant l’entrée"],
    [10, "Retour à la vue du dessus"],
    [11, "Autre approche, sortie avant l’entrée"],
    [15, "Vue conducteur, contrôle devant soi"],
    [16, "Vue du dessus, deuxième passage"],
  ],
  14: [
    [0, "La voiture orange poursuit sa route sur l’anneau"],
    [4, "La voiture quitte l’anneau avant l’entrée"],
  ],
  15: [
    [0, "Place disponible et observation des abords"],
    [4, "Début du créneau, mouvement de l’arrière et déport de l’avant"],
    [8, "Interruption au passage d’un usager"],
    [11, "Redressement et marges aux extrémités"],
    [13, "Comparaison avec un autre gabarit"],
  ],
  16: [[0, "Flèches de voies, destination à gauche et voie tout droit"]],
  17: [
    [0, "Voie de raccordement autoroutière et trafic"],
    [4, "Premier intervalle qui se referme"],
    [10, "Comparaison avec un autre intervalle et fin de la voie"],
  ],
  18: [[0, "Panneaux de sortie, file de droite occupée, séparation des voies"]],
  19: [
    [0, "Passage étroit, obstacle et voiture en face, zone d’attente en amont"],
  ],
  20: [
    [
      0,
      "Cycliste en ligne droite, voiture en sens inverse, espace latéral réduit",
    ],
  ],
  21: [
    [0, "Chaussée sèche et contraste du marquage"],
    [2, "Même approche sous la pluie avec projections"],
  ],
  22: [[0, "Rue sombre, reflet mobile en bord de chaussée"]],
  23: [
    [0, "File de voitures et franchissement successif du repère fixe"],
    [5, "Ralentissement de la file"],
    [8, "Même repère à une allure différente"],
  ],
  24: [[0, "Guidage tardif, marquage et trajectoire déjà engagée"]],
  25: [
    [0, "Premier départ et freinage derrière la voiture"],
    [3, "Deuxième passage, observation de la file jusqu’au feu"],
  ],
  26: [
    [0, "Itinéraire et pauses possibles avant départ"],
    [6, "Second trajet, interruption anticipée"],
  ],
  27: [
    [0, "Première direction annoncée"],
    [3, "Panneau suivant et bifurcation"],
  ],
  28: [
    [0, "Paco à l’arrêt, préparation du départ"],
    [4, "Écoute de la consigne"],
    [5, "Contrôles avant départ et préparation de l’examen blanc"],
  ],
  29: [
    [0, "Paco rassure et présente le jeu de rôle"],
    [2, "L’examinateur donne la direction de la gare"],
    [3, "Vue conducteur, panneau Gare vers la droite"],
    [5, "Deux formulations jouées par Paco"],
    [7, "Conseil pour l’examen blanc"],
  ],
  30: [
    [0, "Grille simplifiée des compétences"],
    [4, "Hésitation avec trajectoire sûre"],
    [6, "Changement de direction et intervention d’un autre usager"],
    [8, "Retour à la grille et entraînement en examen blanc"],
  ],
};

function visibleAction(brief: Brief, index: number, kind: string): string {
  if (kind === "close") return "Retour au sourire";
  if (kind === "reaction") return "Paco au volant";
  const timeline = actions[Number(brief.id.slice(-2))];
  const action = timeline?.findLast(([start]) => index >= start)?.[1];
  if (!action) throw Error("La scène n’est pas encore prise en charge.");
  if (brief.format === "defi")
    return (
      (kind === "question" ? "Sans surlignage · " : "Replay avec indice · ") +
      action
    );
  return action;
}

function chapterTitle(
  id: number,
  index: number,
  total: number,
  challenge: boolean,
) {
  if (challenge)
    return index === 0
      ? "La situation"
      : index === total - 1
        ? "À toi"
        : "Le replay";
  if (id === 13)
    return index < 6
      ? "Entrée du giratoire"
      : index < 11
        ? "Le passage devant toi"
        : index < 16
          ? "La sortie avant toi"
          : "En leçon";
  if (id === 14)
    return index < 4
      ? "L’hésitation"
      : index < 8
        ? "Le deuxième passage"
        : "En leçon";
  if (id === 29)
    return index < 4
      ? "La consigne"
      : index < 8
        ? "Deux formulations"
        : "En examen blanc";
  return index < 2
    ? "Le point de départ"
    : index < total / 2
      ? "Les indices"
      : index < total - 2
        ? "La comparaison"
        : "En leçon";
}

// One shot per take. These are counts, not fixed timecodes. The final
// timeline and caption boundaries follow the voice alignment.
const shotCounts = [
  14, 17, 8, 5, 8, 14, 8, 5, 5, 6, 5, 5, 19, 10, 19, 5, 17, 5, 5, 5, 8, 5, 15,
  5, 8, 13, 9, 9, 10, 13,
];

export function shotLayout(b: Brief) {
  const id = Number(b.id.slice(-2));
  const challenge = b.format === "defi";
  const total = shotCounts[id - 1];
  return Array.from({ length: total }, (_, i) => {
    const kind =
      i === 0
        ? "question"
        : i === total - 1
          ? "close"
          : i === 1 && challenge
            ? "reaction"
            : i === (challenge ? 2 : 1)
              ? "answer"
              : "advice";
    const gesture =
      kind === "reaction"
        ? "volant"
        : kind === "close"
          ? "complice"
          : id === 29
            ? [
                "conseil",
                "complice",
                "volant",
                "route",
                "repere",
                "volant",
                "volant",
                "conseil",
                "conseil",
              ][i]
            : id === 28
              ? "conseil"
              : i % 2
                ? "repere"
                : "route";
    return {
      kind,
      gesture,
      chapter: chapterTitle(id, i, total, challenge),
      action: visibleAction(b, i, kind),
    };
  });
}
