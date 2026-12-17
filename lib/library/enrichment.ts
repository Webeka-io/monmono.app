import { z } from "zod";
import type { Skill } from "../catalog";
import { contentSchema, emptyContent, normalized } from "../studio/content";
import { scenes } from "../studio/planning";
import { similar } from "../studio/topics";
import type { Rubric } from "../studio/types";
import {
  dossierSchema,
  skillsEnum,
  type Brief,
  type Dossier,
  type LibraryFormat,
} from "./catalogue";

// Research prompts only. They have no production ID, script, date or access
// rights until new scenes and briefs are deliberately added to the catalogue.
const gaps: Record<Skill, string[]> = {
  installation: [
    "Régler l’appuie-tête",
    "Conduire avec un passager de grande taille",
    "Dégager la vue arrière avant le départ",
    "Comparer deux positions du volant",
    "Ajuster sa ceinture avec un manteau",
  ],
  commandes: [
    "Trouver le désembuage avant le départ",
    "Adapter les essuie-glaces à une averse",
    "Identifier les commandes de feux",
    "Découvrir le frein de stationnement électrique",
    "Retrouver les feux de détresse à l’arrêt",
  ],
  embrayage: [
    "Repartir dans une file lente",
    "Passer un rapport sans regarder le levier",
    "Préparer une rétrogradation en côte",
    "Relâcher le pied après le changement de rapport",
    "Reprendre après un calage en pente",
  ],
  trajectoire: [
    "Se placer dans un virage sans visibilité",
    "Préparer le croisement avec un bus",
    "Repérer la largeur disponible au chantier",
    "Suivre le marquage provisoire",
    "Conserver sa voie dans une courbe à plusieurs files",
  ],
  controles: [
    "Ouvrir sa portière près d’une piste cyclable",
    "Sortir d’une place en bataille",
    "Redémarrer quand un cycliste longe la file",
    "Contrôler le côté droit avant de se rabattre",
    "Repérer un véhicule masqué par un montant",
  ],
  anticipation: [
    "Un enfant à proximité du bus arrêté",
    "Une portière qui commence à s’ouvrir",
    "Un usager sort d’une allée bordée de haies",
    "Une trottinette rejoint la chaussée",
    "Une balle roule devant une école",
  ],
  allure: [
    "Aborder un ralentisseur peu visible",
    "Garder une allure régulière en descente",
    "Arriver dans une zone de rencontre",
    "Ajuster son allure face au brouillard",
    "Ralentir avant un virage serré",
  ],
  priorites: [
    "Un feu orange clignotant à l’intersection",
    "Deux routes de largeurs différentes",
    "Une sortie de parking derrière une haie",
    "Une priorité ponctuelle annoncée par panneau",
    "Un véhicule prioritaire approche dans la file",
  ],
  giratoires: [
    "Choisir sa sortie après un changement de direction",
    "Repérer le passage piéton en sortie du giratoire",
    "Le clignotant trompeur à l’entrée du giratoire",
    "Un poids lourd occupe deux voies dans l’anneau",
    "Réagir à une sortie manquée dans l’anneau",
  ],
  insertion: [
    "Adapter son allure sur une bretelle montante",
    "Laisser passer un véhicule déjà engagé sur la voie rapide",
    "Prévoir l’arrivée de deux véhicules sur la bretelle",
    "Entrer sur autoroute derrière un camion",
    "Reconnaître une voie qui se prolonge après l’entrée",
  ],
  voies: [
    "Changer de file avant un péage",
    "S’écarter d’un véhicule arrêté sur une bande d’urgence",
    "Préparer le retour à droite après un dépassement",
    "Choisir une voie à une bifurcation autoroutière",
    "Lire la distance avant une aire de repos",
  ],
  manoeuvres: [
    "Faire demi-tour dans une impasse",
    "Entrer dans une place en épi",
    "Vérifier le déport avant en marche arrière",
    "Interrompre un rangement en bataille",
    "Sortir d’un garage avec peu de visibilité",
  ],
  autonomie: [
    "Préparer une déviation sur la carte",
    "Prévoir une pause sur un trajet de nuit",
    "Suivre une destination malgré une route barrée",
    "Choisir un lieu sûr pour vérifier son itinéraire",
    "Organiser un trajet avec une recharge",
  ],
  stress: [
    "Demander une pause en leçon",
    "Reprendre après une remarque du moniteur",
    "Exprimer une crainte avant un premier cours en ville",
    "Préparer une leçon après une interruption",
    "Décrire un moment de confiance retrouvé",
  ],
  examen: [
    "Expliquer une vérification extérieure",
    "Se préparer à une question de premiers secours",
    "Reconnaître une consigne de freinage de précision",
    "Relire un bilan avec son moniteur",
    "Présenter une vérification intérieure sans réciter",
  ],
};
type Target = Pick<Brief, "skill" | "format" | "group" | "gearbox"> & {
  topic: string;
};
const factSchema = z.strictObject({
  skill: skillsEnum,
  difficulties: z.int().nonnegative(),
});
type Fact = z.infer<typeof factSchema>;

export function planEnrichment(
  briefs: readonly Brief[],
  monthlyTarget = 0,
  facts: readonly Fact[] = [],
  history: readonly { topic: string }[] = [],
): Target[] {
  z.int().min(0).max(15).parse(monthlyTarget);
  if (!monthlyTarget) return [];
  const totals = new Map<Skill, number>();
  for (const { skill, difficulties } of z.array(factSchema).parse(facts))
    totals.set(skill, (totals.get(skill) ?? 0) + difficulties);
  const recent = [
    ...briefs.map((b) => b.title),
    ...history.map((h) => h.topic),
  ];
  const selected: Target[] = [];
  const candidates = skillsEnum.options
    .map((skill) => {
      const existing = briefs.filter((b) => b.skill === skill);
      const group = existing[0]?.group ?? "C2";
      const formats: LibraryFormat[] =
        group === "EX" ? ["examen"] : ["defi", "lecon", "erreur"];
      const coverage = (format: LibraryFormat) =>
        existing.filter((b) => b.format === format).length;
      const format = formats.sort((a, b) => coverage(a) - coverage(b))[0];
      const gearbox =
        skill === "embrayage" ? ("manual" as const) : ("all" as const);
      const score =
        Math.log1p(totals.get(skill) ?? 0) + 2 / (1 + existing.length);
      return { skill, group, format, gearbox, score };
    })
    .sort((a, b) => b.score - a.score);
  for (const { skill, group, format, gearbox } of candidates) {
    const topic = gaps[skill].find(
      (idea) => !recent.some((previous) => similar(idea, previous)),
    );
    if (!topic) continue;
    selected.push({ skill, format, group, gearbox, topic });
    recent.push(topic);
    if (selected.length === monthlyTarget) break;
  }
  return selected;
}

// A social fork is a new, incomplete draft. Cross-reference the immutable
// source, never share a file, an attestation, a destination or a scheduling slot.
const sharedScenes: Record<string, keyof typeof scenes> = {
  "paco-app-09": "stop",
  "paco-app-10": "pieton",
  "paco-app-11": "angle",
  "paco-app-12": "ballon",
};
export function socialDraft(
  dossier: Dossier,
  rubric: Rubric,
  versionId: string,
) {
  const sourceVersionId = z.uuid().parse(versionId);
  z.enum(["defi", "examen", "chiffre"]).parse(rubric);
  const d = dossierSchema.parse(dossier);
  const scene = sharedScenes[d.id];
  if (
    d.sources.some(
      (s) =>
        s.status === "disputed" ||
        /simulation locale/.test(normalized(s.context)),
    )
  )
    throw Error("Source de démonstration ou contestée.");
  if (
    (rubric === "defi" && (!scene || d.format !== "defi")) ||
    (rubric === "examen" && d.format !== "examen") ||
    (rubric === "chiffre" && !d.sources[0]?.figure)
  )
    throw Error("Ce dossier n’a pas de plan social compatible.");
  const content = emptyContent(d.title, rubric);
  content.level = d.level;
  content.objective = d.objective;
  content.question = d.question;
  if (rubric === "defi") {
    content.scene = scenes[scene];
    content.answer = d.beats[2].text;
    content.explanation = d.beats
      .filter((b) => b.kind === "advice")
      .map((b) => b.text)
      .join(" ");
    // Reuse only matching voice takes. A separate social closing is required.
    content.transcript = [
      ...d.beats.slice(0, -1).map((b) => b.text),
      "Et toi, quel indice avais-tu repéré ?",
    ].join("\n");
    content.subtitles = content.transcript;
  } else
    content.scene =
      rubric === "chiffre"
        ? "Paco présente le chiffre sur fond crème."
        : "Paco présente le cas sur fond bleu nuit.";
  content.sources = d.sources.map((s) => ({
    ...s,
    reviewer: "",
    status: "pending",
  }));
  if (d.sources.some((s) => s.nature === "law" || s.nature === "sanction"))
    content.claim = "law";
  return { sourceVersionId, rubric, content: contentSchema.parse(content) };
}
