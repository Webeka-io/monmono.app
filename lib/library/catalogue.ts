import { z } from "zod";
import { skills, type Skill } from "../catalog";
import { contentSchema, normalized, officialSource } from "../studio/content";
import {
  beatSchema,
  figureMatches,
  plain,
  unprovenQuantity,
} from "../studio/evidence";

export const collectionId = "paco-app-30-v1";
export const skillsEnum = z.enum(Object.keys(skills) as [Skill, ...Skill[]]);
export const formatSchema = z.enum(["defi", "lecon", "erreur", "examen"]);
export type LibraryFormat = z.infer<typeof formatSchema>;
const idSchema = z.string().regex(/^paco-app-(?:0[1-9]|[12]\d|30)$/);
export const briefSchema = z.strictObject({
  id: idSchema,
  title: plain(60),
  format: formatSchema,
  group: z.enum(["C1", "C2", "C3", "C4", "EX"]),
  skill: skillsEnum,
  gearbox: z.enum(["manual", "auto", "all"]),
  seconds: z.int().min(20).max(180),
  scene: plain(300),
  objective: plain(180),
  closing: plain(100),
});
export type Brief = z.infer<typeof briefSchema>;

export const bounds = {
  defi: [20, 40],
  lecon: [60, 180],
  erreur: [30, 60],
  examen: [45, 90],
} as const;

// Reconstructed from the commissioning table. Keep the explicit IDs even
// when sorting the production queue (the pilots are processed first).
const briefs: Brief[] = [
  {
    id: "paco-app-01",
    title: "Prêt avant le premier mètre ?",
    format: "lecon",
    group: "C1",
    skill: "installation",
    gearbox: "all",
    seconds: 90,
    scene:
      "Habitacle à l’arrêt, deux gabarits, siège, regard et rétroviseurs en trois plans.",
    objective: "Comparer deux positions pour ajuster ses appuis et son regard.",
    closing: "Après le siège, quel réglage veux-tu vérifier ?",
  },
  {
    id: "paco-app-02",
    title: "Le point de patinage, tu le sens ?",
    format: "lecon",
    group: "C1",
    skill: "embrayage",
    gearbox: "manual",
    seconds: 105,
    scene:
      "Vue des pédales et animation de la transmission, puis variante en pente. Distinguer une démonstration d’un repère universel.",
    objective: "Décrire les indices de mise en mouvement sur cette voiture.",
    closing: "Que sens-tu changer quand la pente arrive ?",
  },
  {
    id: "paco-app-03",
    title: "Pourquoi je cale au démarrage ?",
    format: "erreur",
    group: "C1",
    skill: "embrayage",
    gearbox: "manual",
    seconds: 45,
    scene:
      "Deux départs comparés, son et repères temporels visibles. Ne pas attribuer une cause sans indice.",
    objective:
      "Distinguer ce que montre chaque départ des causes possibles du calage.",
    closing: "Quel indice demanderais-tu à ton moniteur de comparer ?",
  },
  {
    id: "paco-app-04",
    title: "Marche arrière, qu’est-ce qui a changé ?",
    format: "defi",
    group: "C1",
    skill: "manoeuvres",
    gearbox: "all",
    seconds: 32,
    scene:
      "Véhicule presque à l’arrêt, piéton latéral, champ de caméra et vue extérieure synchronisés. Figer avant toute réponse.",
    objective: "Identifier ce qui se déplace hors du champ de la caméra.",
    closing: "Et si quelqu’un arrive de l’autre côté ?",
  },
  {
    id: "paco-app-05",
    title: "Pourquoi je serre le trottoir ?",
    format: "erreur",
    group: "C1",
    skill: "trajectoire",
    gearbox: "all",
    seconds: 48,
    scene:
      "Même rue en double passage, deux directions du regard, trajectoires superposées seulement en correction.",
    objective: "Relier le point visé à la marge conservée sur la droite.",
    closing: "Quel repère t’aiderait à garder de la marge ?",
  },
  {
    id: "paco-app-06",
    title: "Ma première fois en boîte automatique",
    format: "lecon",
    group: "C1",
    skill: "commandes",
    gearbox: "auto",
    seconds: 85,
    scene:
      "Véhicule immobilisé, sélecteur et pédales. Illustrer séparément les variantes de commande sans geste universel.",
    objective: "Identifier les commandes de départ sur le véhicule utilisé.",
    closing: "Que demanderais-tu avant de changer de voiture ?",
  },
  {
    id: "paco-app-07",
    title: "Mon arrêt finit toujours par un à-coup",
    format: "erreur",
    group: "C1",
    skill: "allure",
    gearbox: "all",
    seconds: 48,
    scene:
      "Deux approches filmées au même endroit, courbe qualitative d’allure et mouvement du passager.",
    objective: "Repérer à quel moment le freinage perd sa progressivité.",
    closing: "Que ressent ton passager au dernier instant ?",
  },
  {
    id: "paco-app-08",
    title: "Cette rue à droite, tu l’avais vue ?",
    format: "defi",
    group: "C2",
    skill: "priorites",
    gearbox: "all",
    seconds: 32,
    scene:
      "Vue conducteur puis vue du dessus, vraie rue, entrées privées distinctes, signalisation et visibilité vérifiées.",
    objective: "Distinguer la rue latérale d’une entrée privée.",
    closing: "Et si une camionnette masque le débouché ?",
  },
  {
    id: "paco-app-09",
    title: "Au stop, où places-tu la voiture ?",
    format: "defi",
    group: "C2",
    skill: "priorites",
    gearbox: "all",
    seconds: 30,
    scene:
      "Marquage lisible, masque visuel, trois positions proposées avant le replay réglementaire.",
    objective: "Situer la première immobilisation par rapport au marquage.",
    closing: "Après cet arrêt, comment gagner de la visibilité ?",
  },
  {
    id: "paco-app-10",
    title: "Le piéton se rapproche du trottoir",
    format: "defi",
    group: "C2",
    skill: "anticipation",
    gearbox: "all",
    seconds: 29,
    scene:
      "Approche d’un passage piéton, évolution du regard et du déplacement. Ne rien surligner avant le choix.",
    objective: "Préparer une réaction à partir du mouvement observé.",
    closing: "Et sur le trottoir d’en face, que regardes-tu ?",
  },
  {
    id: "paco-app-11",
    title: "La file se libère, tu changes de voie ?",
    format: "defi",
    group: "C2",
    skill: "controles",
    gearbox: "all",
    seconds: 32,
    scene:
      "Deux-roues qui sort du champ du miroir, vues latérale et conducteur synchronisées, révélation au replay.",
    objective: "Distinguer la fin d’un reflet de la disparition du deux-roues.",
    closing: "Quel contrôle ferais-tu pour te décaler de l’autre côté ?",
  },
  {
    id: "paco-app-12",
    title: "Un ballon sort entre deux voitures",
    format: "defi",
    group: "C2",
    skill: "anticipation",
    gearbox: "all",
    seconds: 27,
    scene:
      "Rue avec voitures garées, ballon visible, indice suivant conservé pour la correction. Ne pas présenter une hypothèse comme une certitude.",
    objective: "Formuler un risque possible à partir de la zone masquée.",
    closing: "Et si le ballon s’arrête, quel doute te reste-t-il ?",
  },
  {
    id: "paco-app-13",
    title: "Lire un giratoire avant d’y entrer",
    format: "lecon",
    group: "C2",
    skill: "giratoires",
    gearbox: "all",
    seconds: 110,
    scene:
      "Giratoire signalé, deux approches vues du dessus puis depuis le volant, marquages et trajectoires cohérents.",
    objective:
      "Repérer la signalisation puis suivre le déplacement sur l’anneau.",
    closing: "À ta prochaine leçon, quel indice annonceras-tu en premier ?",
  },
  {
    id: "paco-app-14",
    title: "J’ai vu la voiture, pourquoi j’hésite ?",
    format: "erreur",
    group: "C2",
    skill: "giratoires",
    gearbox: "all",
    seconds: 50,
    scene:
      "Rejouer deux approches similaires avec des trajectoires différentes. Ne pas inventer de délai valable partout.",
    objective:
      "Comparer deux trajectoires pour décider s’il faut encore attendre.",
    closing: "Quelle trajectoire te ferait encore attendre ?",
  },
  {
    id: "paco-app-15",
    title: "Le créneau, étape par étape",
    format: "lecon",
    group: "C2",
    skill: "manoeuvres",
    gearbox: "all",
    seconds: 115,
    scene:
      "Vue du dessus et habitacle synchronisés, gabarits variés, passage d’un usager et pause d’analyse.",
    objective: "Découper le créneau en étapes et repérer quand l’interrompre.",
    closing: "Où peux-tu faire une pause pour observer à nouveau ?",
  },
  {
    id: "paco-app-16",
    title: "Quelle voie pour tourner à gauche ?",
    format: "defi",
    group: "C2",
    skill: "trajectoire",
    gearbox: "all",
    seconds: 34,
    scene:
      "Carrefour à plusieurs files, destination précise, marquage complet, arrêt avant la bifurcation.",
    objective:
      "Sélectionner la voie correspondant à la flèche et à la destination.",
    closing: "Et si tu t’en aperçois trop tard ?",
  },
  {
    id: "paco-app-17",
    title: "S’insérer quand la circulation est dense",
    format: "lecon",
    group: "C3",
    skill: "insertion",
    gearbox: "all",
    seconds: 105,
    scene:
      "Voie d’insertion à longueur finie, trafic mobile, vues conducteur et aérienne au même instant.",
    objective: "Suivre l’évolution d’un espace et anticiper la fin de la voie.",
    closing: "Quel espace voudrais-tu surveiller avec ton moniteur ?",
  },
  {
    id: "paco-app-18",
    title: "La sortie approche, que décides-tu ?",
    format: "defi",
    group: "C3",
    skill: "voies",
    gearbox: "all",
    seconds: 32,
    scene:
      "Panneaux et marquages successifs, voie adjacente occupée. Montrer les choix avant la séparation des voies.",
    objective: "Distinguer une sortie atteignable d’une manœuvre précipitée.",
    closing: "Si tu manques la sortie, comment reprends-tu ton trajet ?",
  },
  {
    id: "paco-app-19",
    title: "Deux voitures, un passage étroit",
    format: "defi",
    group: "C3",
    skill: "anticipation",
    gearbox: "all",
    seconds: 32,
    scene:
      "Rue étroite, obstacle d’un côté, véhicule en face et zone de dégagement. Préciser le sens et la signalisation.",
    objective: "Repérer une zone d’attente avant le rétrécissement.",
    closing: "Que changerait un obstacle de l’autre côté ?",
  },
  {
    id: "paco-app-20",
    title: "Doubler ce cycliste maintenant ?",
    format: "defi",
    group: "C3",
    skill: "controles",
    gearbox: "all",
    seconds: 35,
    scene:
      "Dépassement en ligne droite, jamais la scène du virage à droite du défi public. Préciser la localisation pour toute règle chiffrée.",
    objective: "Évaluer l’espace visible avant un dépassement en ligne droite.",
    closing: "Que vérifierais-tu avant de revenir dans ta voie ?",
  },
  {
    id: "paco-app-21",
    title: "Sous la pluie, j’ai gardé les mêmes repères",
    format: "erreur",
    group: "C3",
    skill: "allure",
    gearbox: "all",
    seconds: 48,
    scene:
      "Même trajet sur chaussée sèche puis mouillée, projections et contraste modifiés. Éviter les distances arbitraires.",
    objective: "Expliquer quels repères se dégradent sous les projections.",
    closing: "Que changes-tu quand la visibilité diminue encore ?",
  },
  {
    id: "paco-app-22",
    title: "De nuit, quel indice as-tu repéré ?",
    format: "defi",
    group: "C3",
    skill: "anticipation",
    gearbox: "all",
    seconds: 30,
    scene:
      "Rue sombre, élément réfléchissant visible sur mobile, exposition contrôlée. Pas de danger invisible impossible à deviner.",
    objective:
      "Localiser l’élément réfléchissant avant de nommer le danger possible.",
    closing: "Que fais-tu si tu perds ce reflet de vue ?",
  },
  {
    id: "paco-app-23",
    title: "Garder ses distances quand la file ralentit",
    format: "lecon",
    group: "C3",
    skill: "voies",
    gearbox: "all",
    seconds: 92,
    scene:
      "Deux voitures et un repère fixe, chronologie cohérente, comparaison à deux allures, chiffres uniquement si vérifiés.",
    objective: "Comparer deux intervalles avec le même repère fixe.",
    closing: "Quel repère choisirais-tu sur une autre route ?",
  },
  {
    id: "paco-app-24",
    title: "Le GPS te demande de tourner trop tard",
    format: "defi",
    group: "C4",
    skill: "autonomie",
    gearbox: "all",
    seconds: 30,
    scene:
      "Guidage vocal fictif et marquage déjà engagé, destination claire. Aucun téléphone manipulé.",
    objective:
      "Continuer sur une trajectoire sûre malgré une consigne tardive.",
    closing: "Comment laisserais-tu le guidage recalculer la suite ?",
  },
  {
    id: "paco-app-25",
    title: "J’accélère puis je freine aussitôt",
    format: "erreur",
    group: "C4",
    skill: "allure",
    gearbox: "all",
    seconds: 50,
    scene:
      "Deux passages sur le même trajet, file en aval et feu visible. Comparer les mouvements sans promesse chiffrée.",
    objective: "Décrire ce qui permet d’anticiper le prochain ralentissement.",
    closing: "Quel indice te ferait lever le pied plus tôt ?",
  },
  {
    id: "paco-app-26",
    title: "Fatigue, comment préparer mon trajet ?",
    format: "lecon",
    group: "C4",
    skill: "autonomie",
    gearbox: "all",
    seconds: 88,
    scene:
      "Carte animée et deux scénarios de trajet, interruption de l’itinéraire si nécessaire. Vérifier les recommandations officielles.",
    objective:
      "Préparer une interruption du trajet avant et pendant le voyage.",
    closing: "Quelle solution gardes-tu si la fatigue persiste ?",
  },
  {
    id: "paco-app-27",
    title: "Suivre une direction sans aide constante",
    format: "examen",
    group: "C4",
    skill: "autonomie",
    gearbox: "all",
    seconds: 60,
    scene:
      "Consigne de destination, panneaux successifs puis bifurcation. Montrer comment Paco décompose l’information.",
    objective:
      "Relier une destination aux indications successives en autonomie.",
    closing: "À quel moment redemandes-tu la direction ?",
  },
  {
    id: "paco-app-28",
    title: "Je stresse dès que l’examen commence",
    format: "examen",
    group: "EX",
    skill: "stress",
    gearbox: "all",
    seconds: 58,
    scene:
      "Paco calme en voiture à l’arrêt, trois moments concrets, voix posée. Aucun diagnostic ou promesse de résultat.",
    objective: "Décrire une routine personnelle à l’arrêt avant de partir.",
    closing: "Quelle étape veux-tu répéter en examen blanc ?",
  },
  {
    id: "paco-app-29",
    title: "Je n’ai pas compris la consigne",
    format: "examen",
    group: "EX",
    skill: "examen",
    gearbox: "all",
    seconds: 52,
    scene:
      "Dialogue joué entre l’élève et l’examinateur puis deux formulations possibles. Ne pas inventer de sanction.",
    objective: "Demander une précision sans quitter la route des yeux.",
    closing: "Quelle phrase te vient le plus naturellement ?",
  },
  {
    id: "paco-app-30",
    title: "Une erreur et c’est fini ?",
    format: "examen",
    group: "EX",
    skill: "examen",
    gearbox: "all",
    seconds: 82,
    scene:
      "Grille simplifiée fidèle au texte applicable, deux situations contrastées. Ne pas pronostiquer le résultat d’un candidat.",
    objective:
      "Distinguer les critères d’évaluation d’un pronostic individuel.",
    closing: "Quelle situation voudrais-tu rejouer avec ton moniteur ?",
  },
];
export const catalogueSchema = z
  .array(briefSchema)
  .length(30)
  .refine(
    (rows) =>
      new Set(rows.map((r) => r.id)).size === 30 &&
      rows.every((row) => {
        const ref = briefs.find((b) => b.id === row.id);
        const [min, max] = bounds[row.format];
        return (
          !!ref &&
          row.seconds >= min &&
          row.seconds <= max &&
          (Object.keys(ref) as (keyof Brief)[]).every((k) => row[k] === ref[k])
        );
      }),
    "Catalogue paco-app-30-v1 incomplet ou modifié.",
  );
export const catalogue = catalogueSchema.parse(briefs);

export const shotSchema = beatSchema.extend({
  action: plain(180),
  chapter: plain(32),
});
export const challengeSchema = z.strictObject({
  choices: z.array(plain(90)).min(2).max(3),
  answer: z.int().min(0).max(2),
  feedback: z.array(plain(300)).min(2).max(3),
});
export const planSchema = z.strictObject({
  secondary: z.array(skillsEnum).max(4),
  prerequisites: z.array(plain(160)).max(4),
  level: plain(60),
  difficulty: z.literal([1, 2, 3]),
  cue: plain(120),
  trajectory: plain(240),
  thumbnail: plain(48),
  nextId: idSchema,
  lessonGoal: plain(180),
  beats: z.array(shotSchema).min(4).max(42),
});
const baseSchema = briefSchema.extend({
  ...planSchema.shape,
  hook: plain(180),
  question: plain(180),
  transcript: z.string().max(5400),
  subtitles: z.string().max(5400),
  sources: contentSchema.shape.sources.min(1),
});
export const dossierSchema = z
  .discriminatedUnion("format", [
    baseSchema.extend({ format: z.literal("defi"), ...challengeSchema.shape }),
    baseSchema.extend({ format: z.literal("lecon") }),
    baseSchema.extend({ format: z.literal("erreur") }),
    baseSchema.extend({ format: z.literal("examen") }),
  ])
  .superRefine((d, ctx) => {
    const fail = (message: string) => ctx.addIssue({ code: "custom", message });
    const ref = catalogue.find((b) => b.id === d.id);
    if (
      !ref ||
      (Object.keys(ref) as (keyof Brief)[]).some((k) => ref[k] !== d[k])
    )
      fail("Le dossier ne correspond pas au sujet du catalogue.");
    const next = catalogue.find((b) => b.id === d.nextId);
    if (
      !next ||
      d.nextId === d.id ||
      (next.gearbox !== "all" && next.gearbox !== d.gearbox)
    )
      fail("La suite proposée ne convient pas à cette boîte.");
    const script = d.beats.map((b) => b.text).join("\n");
    const challenge = d.format === "defi";
    if (
      d.hook !== d.question ||
      d.question !== d.beats[0]?.text ||
      script !== d.transcript ||
      d.subtitles !== script ||
      d.beats.at(-1)?.text !== d.closing ||
      !/^question (reaction )?answer (advice )+close$/.test(
        d.beats.map((b) => b.kind).join(" "),
      ) ||
      challenge !== (d.beats[1].kind === "reaction") ||
      (challenge && d.beats[1].text !== "Minute, je balise !") ||
      (normalized(script).match(/minute je balise/g)?.length ?? 0) !==
        Number(challenge) ||
      /\bt(?:u)? as vu le piege\b|\bmon ?mono (?:point )?app\b|question officielle|je te balise la route/.test(
        normalized(script + " " + d.thumbnail),
      )
    )
      fail("Répliques, relance et sous-titres incohérents.");
    if (
      challenge &&
      (!d.question.endsWith("?") ||
        d.answer >= d.choices.length ||
        d.choices.length !== d.feedback.length ||
        new Set(d.choices.map(normalized)).size !== d.choices.length ||
        new Set(d.feedback.map(normalized)).size !== d.feedback.length ||
        (d.id === "paco-app-09" && d.choices.length !== 3))
    )
      fail("Choix ou correction incohérents.");
    if (d.format === "lecon" && new Set(d.beats.map((b) => b.chapter)).size < 3)
      fail(
        "Chapitre d’explication, deuxième situation et synthèse nécessaires.",
      );
  });
export type Dossier = z.infer<typeof dossierSchema>;

export function dossierErrors(d: Dossier, day: string): string[] {
  const parsed = dossierSchema.safeParse(d);
  if (!parsed.success || !z.iso.date().safeParse(day).success)
    return ["Dossier pédagogique ou date invalide."];
  const errors: string[] = [];
  const copy = [
    d.transcript,
    d.thumbnail,
    d.lessonGoal,
    ...(d.format === "defi" ? d.feedback : []),
  ].join("\n");
  if (unprovenQuantity(copy, d.sources))
    errors.push("Quantité sans année, unité et périmètre documentés.");
  for (const s of parsed.data.sources) {
    if (
      !officialSource(s.url) ||
      !s.article.trim() ||
      !s.context.trim() ||
      !s.excerpt.trim() ||
      !s.statement ||
      !s.nature ||
      s.status === "disputed"
    )
      errors.push("Justification officielle incomplète ou contestée.");
    if (
      !s.checkedOn ||
      !s.effectiveFrom ||
      s.checkedOn > day ||
      s.effectiveFrom > day ||
      (s.validUntil && s.validUntil < day)
    )
      errors.push("Vérifie les dates d’application de la preuve.");
    if (s.figure && !figureMatches(s, day))
      errors.push("Chiffre sans justificatif concordant.");
  }
  return [...new Set(errors)];
}
