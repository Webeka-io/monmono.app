/** Référentiel pédagogique. Les identifiants sont persistants (historique des leçons). */
export const skillsVersion = 1;

export const skills = {
  installation: "Installation",
  commandes: "Commandes et démarrage",
  embrayage: "Boîte manuelle et embrayage",
  trajectoire: "Trajectoire",
  controles: "Contrôles et angles morts",
  anticipation: "Anticipation et prise d’information",
  allure: "Allure",
  priorites: "Priorités et intersections",
  giratoires: "Giratoires",
  insertion: "Insertion",
  voies: "Voies rapides",
  manoeuvres: "Manœuvres",
  autonomie: "Autonomie",
  stress: "Ressenti et confiance",
  examen: "Préparation à l’examen",
} as const;

export type Skill = keyof typeof skills;

export type Exercise = {
  id: string;
  version: number;
  status: "published" | "draft";
  title: string;
  type: "quiz" | "video" | "card" | "preparation";
  skill: Skill;
  level: string;
  gearbox: "manual" | "auto" | "all";
  minutes: number;
  question: string;
  choices: string[];
  answer: number;
  correction: string;
  explanation: string;
  source: { url: string; title: string; verifiedAt: string | null } | null;
  video?: { src: string; poster: string; captions: string; pauseAt: number };
};

const base = {
  version: 1,
  status: "published",
  level: "Tous niveaux",
  gearbox: "all",
  minutes: 2,
  type: "quiz",
  source: null,
} as const;

// Fiches du kit fourni. La validation réglementaire est un contrôle distinct.
const examSource = {
  title: "Service Public · Permis B en France",
  url: "https://www.service-public.gouv.fr/particuliers/vosdroits/F2828",
  verifiedAt: "2026-12-16",
};

export const publicExercises: Exercise[] = [
  {
    ...base,
    id: "cycliste",
    skill: "priorites",
    type: "video",
    title: "Qui passe en premier ?",
    question:
      "Tu tournes à droite avec la voiture jaune. Le cycliste continue tout droit sur la piste.",
    video: {
      src: "/monmono/defi.mp4",
      poster: "/monmono/defi.jpg",
      captions: "",
      pauseAt: 3,
    },
    choices: ["Je tourne en premier", "Je laisse passer le cycliste"],
    answer: 1,
    correction: "Le cycliste passe en premier.",
    explanation:
      "En tournant à droite, tu coupes la piste cyclable. Contrôle ton rétroviseur et ton angle mort à droite. Laisse passer le cycliste avant de tourner.",
    source: {
      title: "Code de la route · Article R415-3, III",
      url: "https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000039278135",
      verifiedAt: "2026-12-16",
    },
  },
  {
    ...base,
    id: "examen",
    skill: "examen",
    type: "card",
    title: "Que va me demander l’inspecteur ?",
    question:
      "L’épreuve pratique du permis B dure 32 minutes, dont au moins 25 minutes de conduite.",
    choices: [],
    answer: -1,
    correction:
      "Deux manœuvres. Tu fais un freinage pour t’arrêter avec précision et une manœuvre en marche arrière.",
    explanation:
      "Une vérification. Tu montres un élément technique à l’intérieur ou à l’extérieur du véhicule. Deux questions. L’une porte sur la sécurité routière, l’autre sur les premiers secours.",
    source: examSource,
  },
  {
    ...base,
    id: "chiffre",
    skill: "examen",
    title: "Combien de points faut-il au minimum pour le permis B ?",
    question:
      "On parle ici de la note à l’épreuve pratique en France, en l’absence d’erreur éliminatoire.",
    choices: ["18 points", "20 points", "25 points"],
    answer: 1,
    correction: "Il te faut au moins 20 points.",
    explanation:
      "En France, en 2026, il faut aussi éviter toute erreur éliminatoire à l’épreuve pratique du permis B. Par exemple, si tu ne marques pas l’arrêt à un stop, même 22 points ne suffisent pas.",
    source: examSource,
  },
];

export const exercises: Exercise[] = [
  ...publicExercises,
  // Exercices de réflexion originaux. Aucune valeur réglementaire ni barème officiel.
  {
    ...base,
    id: "giratoire-decision",
    skill: "giratoires",
    title: "Repérer ou décider ?",
    question:
      "« Au giratoire, je vois les voitures arriver mais je n’arrive pas à décider si je peux m’engager. » Quel point travailler en priorité avec le moniteur ?",
    choices: [
      "Repérer la présence des voitures",
      "Interpréter ce que je vois pour décider",
      "Mémoriser le nom des sorties",
    ],
    answer: 1,
    correction: "Ici, l’hésitation arrive une fois les voitures repérées.",
    explanation:
      "Rejoue la scène à l’arrêt. Distingue ce que tu voyais de ce que tu ne savais pas évaluer. Demande à ton moniteur quels indices l’ont aidé à décider.",
  },
  {
    ...base,
    id: "giratoire-regard",
    skill: "giratoires",
    title: "Le moment du regard",
    question:
      "« C’est mon moniteur qui m’a montré la voiture, je ne l’avais pas vue. » Quelle question éclaire le mieux cette difficulté ?",
    choices: [
      "À quel moment et où est-ce que je regardais ?",
      "Quelle sortie devais-je emprunter ?",
    ],
    answer: 0,
    correction: "Commence par reconstruire ce que tu voyais.",
    explanation:
      "Sur papier, dessine l’approche du giratoire et le trajet de l’autre voiture. Demande à ton moniteur de marquer le moment où elle devenait visible. Tu pourras ensuite parler de décision.",
  },
  {
    ...base,
    id: "angles-morts",
    skill: "controles",
    title: "Hors du rétroviseur",
    question:
      "Dans une voiture stationnée, un ami à pied se déplace sur le côté et sort du champ du rétroviseur. Que peux-tu en déduire ?",
    choices: [
      "Il est forcément loin du véhicule",
      "Il a quitté la rue",
      "Il peut encore être tout près, hors du champ visible",
    ],
    answer: 2,
    correction: "Un reflet ne montre qu’une partie de la scène.",
    explanation:
      "Imagine le champ de vision de chaque rétroviseur. À l’arrêt, avec le moniteur, cherche ce qui reste invisible depuis ton siège et demande une démonstration des angles morts.",
  },
  {
    ...base,
    id: "anticiper-ballon",
    skill: "anticipation",
    title: "Juste derrière le ballon",
    question:
      "Un ballon roule entre deux voitures garées. Quelle phrase distingue ce que tu observes de ce que tu anticipes ?",
    choices: [
      "Je vois le ballon et quelqu’un pourrait le suivre",
      "Un enfant va forcément courir",
      "Je ne vois personne, la rue restera vide",
    ],
    answer: 0,
    correction: "Le ballon est visible. La suite reste incertaine.",
    explanation:
      "Avec une photo de rue, entraîne-toi à compléter deux phrases. « Je vois… » puis « Il se pourrait que… ». Compare ensuite tes hypothèses avec ton moniteur.",
  },
  {
    ...base,
    id: "creneau",
    skill: "manoeuvres",
    title: "Décomposer son créneau",
    question:
      "Ton créneau a bien commencé puis tu as demandé de l’aide. Quelle note te sera la plus utile pour le prochain essai ?",
    choices: [
      "« Créneau raté »",
      "« Position de départ trouvée seul, aide pour me redresser »",
    ],
    answer: 1,
    correction:
      "Distingue les étapes déjà réalisées seul de celles encore guidées.",
    explanation:
      "Raconte ta manœuvre en trois temps, du placement à la position finale. Repère la première étape où tu as eu besoin d’aide pour la reprendre avec le moniteur.",
  },
  {
    ...base,
    id: "stress",
    skill: "stress",
    title: "Mettre des mots sur le stress",
    question:
      "Avant une leçon, tu sens la pression monter. Pose-toi un instant au calme et termine la phrase « Je me sens… quand… ». Quelle formulation ouvre une piste de travail ?",
    choices: [
      "« Je me crispe quand la consigne arrive au dernier moment »",
      "« Je suis incapable de conduire »",
    ],
    answer: 0,
    correction: "Décrire une situation précise aide à en parler.",
    explanation:
      "Si tu le souhaites, formule maintenant une demande pour ta prochaine leçon. Par exemple, « On peut revoir la consigne à l’arrêt avant de réessayer ? »",
  },
  {
    ...base,
    id: "preparer-examen",
    skill: "examen",
    type: "preparation",
    title: "Préparer un examen blanc",
    minutes: 4,
    question:
      "Choisis un moment du dernier parcours à refaire en autonomie. Quelle question poser au moniteur pour avoir un retour concret ?",
    choices: [
      "« Tu penses que je vais réussir ? »",
      "« À quel moment as-tu dû me guider et sur quoi ? »",
    ],
    answer: 1,
    correction: "Cherche un exemple que tu pourras retravailler.",
    explanation:
      "Écris le point choisi et un indice de progrès observable. Après la séance, note ce que tu as fait seul et les interventions éventuelles du moniteur.",
  },
  {
    ...base,
    id: "premiere-lecon",
    skill: "installation",
    type: "preparation",
    level: "Débutant",
    title: "Ta première leçon",
    minutes: 3,
    question:
      "Imagine ta première installation au volant, voiture stationnée. Quelle question permet de démarrer la séance à ton rythme ?",
    choices: [
      "« Tu peux me montrer comment trouver une position confortable pour atteindre les commandes ? »",
      "« Dans combien d’heures j’aurai mon permis ? »",
    ],
    answer: 0,
    correction: "Tu peux commencer par une demande très concrète.",
    explanation:
      "Avant la séance, note un point que tu aimerais découvrir et une inquiétude éventuelle. Garde-les pour le début de la leçon.",
  },
  {
    ...base,
    id: "demarrage-manuel",
    skill: "embrayage",
    gearbox: "manual",
    title: "Revenir sur un calage",
    question:
      "Après un calage, quelle information aide le moniteur à comprendre ton ressenti ?",
    choices: [
      "La couleur de la voiture",
      "Le moment où tu as senti le moteur changer de bruit ou vibrer",
    ],
    answer: 1,
    correction: "Repère les sensations que tu as remarquées.",
    explanation:
      "Repense au démarrage. Qu’entendais-tu, que sentais-tu sous ton pied ? Demande au moniteur de nommer ces indices pendant une démonstration.",
  },
];

export function skillList(gearbox: "manual" | "auto" | ""): Skill[] {
  return (Object.keys(skills) as Skill[]).filter(
    (key) => key !== "embrayage" || gearbox === "manual",
  );
}
