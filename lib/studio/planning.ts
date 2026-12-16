import { emptyContent, normalized } from "./content";
import type { Content, Rubric } from "./types";

export const scenes = {
  ballon:
    "Ballon · Une voiture avance à droite. Un ballon roule depuis la droite entre deux voitures garées. Revoir la zone masquée.",
  angle:
    "Angle mort · Vue du dessus. Le véhicule suit sa voie. Un deux-roues se rapproche à gauche avant le changement de voie.",
  pieton:
    "Passage piéton · Vue en hauteur. À droite, un piéton approche du bord du trottoir. Montrer son déplacement avant celui de la voiture.",
  stop: "Stop · À droite de la chaussée, montrer le panneau puis la ligne. La voiture approche. Rejouer l’approche et pointer la ligne.",
};

type Idea = readonly [string, string, (keyof typeof scenes)?];
const ideas: Record<Rubric, Idea[]> = {
  defi: [
    [
      "La rue aux voitures garées",
      "Un ballon surgit à droite. Où portes-tu le regard ?",
      "ballon",
    ],
    [
      "La file qui se libère",
      "Quel détail te manque avant de changer de voie ?",
      "angle",
    ],
    [
      "Un piéton près du trottoir",
      "Vois-tu le piéton qui se rapproche de la chaussée ?",
      "pieton",
    ],
    ["La ligne du stop", "Quel repère cherches-tu après le panneau ?", "stop"],
    [
      "L’espace entre deux véhicules",
      "Qu’est-ce qui pourrait être caché derrière ces voitures ?",
      "ballon",
    ],
    [
      "Le deux-roues qui disparaît",
      "Ce deux-roues vient de quitter ton rétro. Où peut-il être ?",
      "angle",
    ],
    [
      "Le regard au loin",
      "Quel indice te permet d’anticiper cette traversée ?",
      "pieton",
    ],
    [
      "Une intersection à découvrir",
      "Après la ligne, dans quelles directions observes-tu la route ?",
      "stop",
    ],
    [
      "Les roues du véhicule garé",
      "Le ballon est encore loin. Quel danger peux-tu déjà imaginer ?",
      "ballon",
    ],
    [
      "Le clignotant et les contrôles",
      "Avant de te décaler, quel contrôle complète le rétroviseur ?",
      "angle",
    ],
    [
      "Les deux côtés du passage",
      "Quel autre endroit regardes-tu après le premier trottoir ?",
      "pieton",
    ],
    [
      "Panneau ou marquage",
      "Comment éviter de confondre la position du panneau et celle de la ligne ?",
      "stop",
    ],
    [
      "Un obstacle qui bouge",
      "Que t’apprend le sens de roulement du ballon ?",
      "ballon",
    ],
    [
      "Le retour du regard",
      "Après le contrôle latéral, où replaces-tu ton regard ?",
      "angle",
    ],
    [
      "L’approche du passage",
      "Comment repérer que la situation change devant toi ?",
      "pieton",
    ],
    [
      "Prévoir son freinage",
      "Quel indice te permet de commencer à ralentir tôt ?",
      "stop",
    ],
    [
      "Un indice en périphérie",
      "Comment repérer le ballon sans fixer un seul point ?",
      "ballon",
    ],
    [
      "L’écart entre les véhicules",
      "Un deux-roues se rapproche. Quel espace veux-tu préserver ?",
      "angle",
    ],
    [
      "La chaussée après le passage",
      "Que cherches-tu du regard au-delà des bandes blanches ?",
      "pieton",
    ],
    [
      "Priorités à l’intersection",
      "Quels usagers risquent de croiser ta trajectoire ?",
      "stop",
    ],
  ],
  examen: [
    [
      "Une consigne mal comprise",
      "Tu n’as pas compris la direction demandée. Que peux-tu dire ?",
    ],
    [
      "La marche arrière",
      "Où regarder pendant une manœuvre en marche arrière ?",
    ],
    [
      "Le stress du premier départ",
      "Comment te donner le temps de bien t’installer ?",
    ],
    [
      "La question de premiers secours",
      "Comment t’entraîner à répondre simplement à l’oral ?",
    ],
    [
      "Changer de direction",
      "Que faire si tu aperçois la bonne sortie trop tard ?",
    ],
    [
      "Un arrêt de précision",
      "Comment préparer ton freinage sans fixer le point d’arrêt ?",
    ],
    [
      "Après avoir calé",
      "Comment reprendre calmement ta conduite après un calage ?",
    ],
    [
      "Une vérification extérieure",
      "Comment retrouver le bon équipement sur ta voiture d’examen ?",
    ],
    [
      "La conduite autonome",
      "Quel panneau t’aide à garder le cap sans précipitation ?",
    ],
    [
      "Une erreur en parcours",
      "Comment te reconcentrer après une hésitation ?",
    ],
    [
      "Un giratoire très fréquenté",
      "Quels indices observer pour choisir le bon moment ?",
    ],
    [
      "La préparation avec le moniteur",
      "Quel objectif précis donner à ta dernière séance ?",
    ],
    [
      "Le réglage du siège",
      "Comment vérifier ta position avant de prendre le volant ?",
    ],
    [
      "Une commande du tableau de bord",
      "Comment retrouver une commande sans quitter la route des yeux trop longtemps ?",
    ],
    [
      "La voie d’insertion",
      "Comment repérer assez tôt un espace dans la circulation ?",
    ],
    [
      "Le choix de l’allure",
      "Qu’est-ce qui peut t’inciter à ralentir dans une rue étroite ?",
    ],
    [
      "Les distances en file",
      "Comment prendre un repère quand le véhicule devant toi freine ?",
    ],
    ["Une direction inconnue", "Comment organiser ta lecture des panneaux ?"],
    [
      "Le partage de la route",
      "Quel indice t’aide à repérer une personne vulnérable ?",
    ],
    ["Le bilan de compétence", "Comment relire ton bilan avec ton moniteur ?"],
  ],
  chiffre: [
    [
      "Le temps de conduite à l’examen",
      "Combien de minutes de conduite au minimum pendant l’épreuve pratique ?",
    ],
    [
      "Le seuil de réussite",
      "Combien de points faut-il obtenir à l’épreuve pratique du permis B ?",
    ],
    [
      "Les manœuvres de l’épreuve",
      "Combien de manœuvres différentes comporte l’examen pratique ?",
    ],
    [
      "Les questions du code",
      "Combien de questions comporte l’épreuve théorique générale ?",
    ],
    [
      "La durée totale du permis B",
      "Combien de minutes dure l’épreuve pratique au total ?",
    ],
    [
      "Le délai de sécurité",
      "Combien de secondes séparent deux voitures qui se suivent ?",
    ],
    [
      "L’âge de l’apprentissage anticipé",
      "À partir de quel âge commencer la conduite accompagnée ?",
    ],
    [
      "Les heures en boîte automatique",
      "Quel minimum de formation initiale en boîte automatique ?",
    ],
    [
      "La validité du code",
      "Combien de temps peut-on conserver le bénéfice du code ?",
    ],
    [
      "Le seuil de visibilité",
      "À quelle distance de visibilité la règle de vitesse change-t-elle ?",
    ],
    [
      "La période probatoire",
      "Combien de temps dure la période probatoire en parcours classique ?",
    ],
    [
      "Les points au départ",
      "Combien de points au début du permis probatoire ?",
    ],
    [
      "L’âge de l’épreuve pratique",
      "À quel âge peut-on passer le permis B en France ?",
    ],
    [
      "L’accompagnement sur la durée",
      "Quelle est la durée minimale de conduite accompagnée en AAC ?",
    ],
    [
      "La distance du parcours accompagné",
      "Combien de kilomètres prévoit le parcours en AAC ?",
    ],
    [
      "Le coût du passage du code",
      "Quel est le tarif d’inscription à l’épreuve théorique ?",
    ],
    [
      "Le résultat du permis",
      "Combien de temps peut-on utiliser le certificat provisoire en France ?",
    ],
    [
      "Du permis automatique à la boîte manuelle",
      "Combien d’heures prévoit la formation passerelle ?",
    ],
    [
      "La longueur d’arrêt",
      "Quelle distance parcourt-on à 50 km/h pendant une seconde de réaction ?",
    ],
    [
      "L’équipement de sécurité",
      "Combien de gilets faut-il prévoir dans une voiture particulière ?",
    ],
  ],
};

export function planEpisodes(
  count: 7 | 30,
  previousTopics: string[],
): { rubric: Rubric; content: Content }[] {
  const prior = previousTopics.map(normalized);
  const last = new Map(prior.map((name, i) => [name, i] as const).reverse());
  // Same scenario never appears twice in a batch. When the pool has been
  // exhausted, bring back the least recent subject first (newest history first).
  const queue = (rubric: Rubric) =>
    ideas[rubric].toSorted(([a], [b]) => {
      const aa = normalized(a),
        bb = normalized(b);
      return (
        Number(last.has(aa)) - Number(last.has(bb)) ||
        (last.get(bb) ?? 0) - (last.get(aa) ?? 0)
      );
    });
  const pools = {
    defi: queue("defi"),
    examen: queue("examen"),
    chiffre: queue("chiffre"),
  };
  return Array.from({ length: count }, (_, i) => {
    const rubric = (["defi", "examen", "chiffre"] as const)[i % 3];
    const [topic, question, scene] = pools[rubric][Math.floor(i / 3)];
    const content = emptyContent(topic, rubric);
    content.question = question;
    content.scene = scene
      ? scenes[scene]
      : "Paco face caméra. Poser la question, illustrer la réponse puis relancer.";
    content.objective = scene
      ? "Repérer un indice et expliquer son choix."
      : rubric === "examen"
        ? "Préparer une situation concrète de l’épreuve."
        : "Situer le chiffre dans son année et son périmètre.";
    content.visuals = scene
      ? "Rejouer la scène et entourer l’indice."
      : rubric === "examen"
        ? "Paco en pose conseil sur fond bleu nuit."
        : "Chiffre en grand sur fond crème, année et source visibles.";
    const title = question;
    content.instagram.caption = question;
    content.facebook = { title, description: question };
    content.youtube = { ...content.youtube, title, description: question };
    return { rubric, content };
  });
}
