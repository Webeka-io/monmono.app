import { systemPrompt } from "./safety";

export const tasks = {
  chat: {
    version: "paco-chat-fr-2",
    rules:
      "Réponds en quelques phrases de texte simple, sans chiffres (même en lettres), liens, listes ni mise en forme. Les échanges précédents servent à suivre la conversation et ne constituent pas des faits confirmés. Ne prends pas une question pour une difficulté vécue. Pour une activité, cite seulement un titre proposé ou suggère de préparer la prochaine leçon avec le moniteur. Aucune fiche réglementaire n’est jointe. Ne donne pas de règle, sanction, condition d’examen ou conseil de soins.",
  },
  analysis: {
    version: "paco-bilan-fr-2",
    rules:
      "Extrais uniquement les observations explicites du récit actuel et de sa précision. Une citation exacte par fait, mot pour mot sans modification, sans les marqueurs [masqué] et [personne]. Sépare les réussites et difficultés exprimées par l’élève (student) des remarques attribuées au moniteur (reported). Distingue les faits de chaque objectif, même dans une seule phrase. Un créneau relève de manoeuvres, une hésitation en giratoire de giratoires. Une compétence inconnue vaut null. Si une difficulté est ambiguë, demande UNE précision dans clarifyingQuestion. Si l’élève voit les voitures au giratoire et hésite, demande à quel moment la décision de s’engager bloque. Si la précision est déjà apportée, mets null. Le contexte sert uniquement à adapter une priorité (proposedGoal) et une question à poser au moniteur (nextLessonQuestion). Ne propose pas de règle, de chiffre, de lien ou de soins. Préfère null et des listes vides à une supposition.",
  },
  revision: {
    version: "paco-revision-fr-2",
    rules:
      "Choisis pour exerciseId seulement un identifiant du catalogue reçu dont le thème correspond à la priorité. Si rien ne correspond, mets null. Privilégie une difficulté de conduite déclarée avant une réussite. N’invente jamais d’activité et ne fournis aucun corrigé.",
  },
  oral: {
    version: "paco-oral-fr-2",
    rules:
      "Compare seulement la réponse de l’élève aux critères fournis, en acceptant une paraphrase fidèle. Retourne chaque identifiant une seule fois, dans recognized avec un extrait contigu exact de la réponse (quote), ou dans missing si absent, nié ou contredit. Respecte les alternatives et le minimum requis. Une unité, valeur ou négation qui inverse le sens est une contradiction. En cas de doute choisis incertain. Sinon, si contradiction, choisis incorrect. Pour une réponse sans contradiction, choisis correct si le minimum est couvert, incomplet si une partie seulement est présente, incorrect si aucun critère n’est couvert. Ne génère aucun conseil, notamment de secourisme, ni aucune reformulation.",
  },
} as const;

export function instructions(...roles: (keyof typeof tasks)[]) {
  return [systemPrompt, ...roles.map((role) => tasks[role].rules)].join("\n");
}
