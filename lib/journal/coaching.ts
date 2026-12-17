import { summary, type Day } from "./facts";
import { studentGoal } from "./priority";
import { guard, redact, safeSentence } from "../ai/safety";
import type { Data } from "../model";
import { fold } from "../ai/stop";
import { localReply } from "@/app/app/paco/local-reply";

// Only controlled vocabulary, never raw evidence or a prompt from a journal edit.
export function journalContext(
  data: Data,
  days: Day[],
  target?: Day,
  active?: { goal: string } | null,
) {
  const goal = active === undefined ? studentGoal(data, days[0]) : active;
  return {
    priorité:
      goal && !guard(goal.goal)?.rejected
        ? redact(goal.goal).slice(0, 200)
        : null,
    thèmeChoisi: target ? summary(target).title : null,
    observations: days.slice(0, 2).map((d) => {
      const s = summary(d);
      return {
        date: d.date,
        geste: s.title,
        aide: s.help,
        réussite: s.success,
        difficulté: s.difficulty,
      };
    }),
  };
}

const focus = {
  parking: "le moment où tu corriges ta trajectoire",
  insertion: "le moment où tu décides de t’engager",
  start: "le rythme de tes gestes au départ",
  stall: "le geste qui précède le calage",
  other: "le repère qui t’aide à décider",
};

// Local coaching uses only reviewed phrasing. Do not send free text from a
// journal entry to the voice adapter, or turn a theory exercise into evidence.
export function localCoach(
  data: Data,
  text: string,
  day?: Day,
  intent?: string,
) {
  const notice = guard(text, undefined, Date.now(), data);
  if (notice) return notice.text;
  const words = fold(text);
  if (/mon frere|ma soeur|pas moi|je n'ai pas conduit/.test(words))
    return "Merci pour la précision.";
  if (/prete? (?:pour|a passer)|vais.je (?:avoir|reussir)/.test(words))
    return "Ton moniteur peut évaluer ta conduite en situation. À quels moments a-t-il encore dû intervenir lors de ta dernière leçon ?";
  const gearbox =
    data.profile.gearbox ||
    (/automatique/.test(words)
      ? "auto"
      : /manuelle/.test(words)
        ? "manual"
        : "");
  if (/embrayage|patinage|changer de rapport/.test(words)) {
    if (!gearbox)
      return "Tes gestes dépendent de la voiture. Tu apprends sur une boîte manuelle ou automatique ?";
    if (gearbox === "auto")
      return "Sur une automatique, demande à ton moniteur de te montrer comment la voiture réagit au départ. Décris-lui ensuite ce que tu ressens.";
  }
  if (/\bcale|calage/.test(words)) {
    if (/demarr|depart/.test(words)) {
      const cause = /attend|klaxon|derriere|pression/.test(words)
        ? "La pression des voitures derrière peut te faire précipiter tes gestes."
        : "Le rythme de tes gestes peut changer au départ.";
      return (
        cause +
        " Compare avec ton moniteur un départ au calme et un autre en circulation."
      );
    }
    const feeling = /nul|frustr|marre|decourag/.test(words)
      ? "C’est décourageant de caler quand tu espères y arriver."
      : "Le geste à revoir dépend du moment où le moteur cale.";
    return feeling + " Ça t’arrive au démarrage ou à l’arrêt ?";
  }
  if (intent === "commencer")
    return "Demande à ton moniteur de te montrer comment t’installer et régler tes rétroviseurs. Qu’aimerais-tu comprendre avant ce premier essai ?";
  if (/comment|exercice|entrainer/.test(words)) {
    if (/creneau/.test(words))
      return "Demande à ton moniteur de décomposer le créneau avec toi. À chaque pause, explique ce que tu vois autour de la voiture et pourquoi tu veux corriger la trajectoire.";
    if (/insert|inserer/.test(words))
      return "En leçon, demande à ton moniteur de commenter une insertion. Comparez les indices que vous utilisez pour choisir le moment de vous engager.";
  }
  if (day) {
    const s = summary(day);
    if (s.next && safeSentence(s.next, gearbox !== "manual")) {
      const current = day.facts.findLast(
        (f) => f.result !== "note" && f.result !== "feedback",
      );
      if (!current) return s.next;
      const previous = day.facts.filter(
        (f) =>
          f !== current &&
          f.objectiveId === current.objectiveId &&
          f.gesture === current.gesture &&
          f.result !== "feedback" &&
          f.result !== "note",
      );
      const point = focus[current.gesture];
      if (
        current.replaces &&
        !current.practiceExcerpt &&
        current.help === "help"
      )
        return "Merci pour la précision. À quel moment son guidage t’a-t-il aidé à décider ?";
      if (current.result === "success" && current.help === "help") {
        if (previous.at(-1)?.help === "help")
          return "Tu as réussi avec de l’aide. Au prochain essai, propose à ton moniteur de te laisser décrire ce que tu vois avant de te guider.";
        return (
          "Tu as réussi avec de l’aide. Avec ton moniteur, essaie de repérer " +
          point +
          "."
        );
      }
      if (
        current.result === "success" &&
        (current.help === "alone" || current.help === "repeated")
      ) {
        if (previous.at(-1)?.help === "help")
          return "Cette fois, tu as réussi sans rappel. Quel repère as-tu utilisé à la place du guidage ?";
        if (
          previous.some(
            (f) =>
              f.result === "success" &&
              (f.help === "alone" || f.help === "repeated"),
          )
        )
          return "Tu as renouvelé cette réussite sans rappel. Compare tes essais avec ton moniteur et décris ce que tu as observé à chaque fois.";
        return (
          "Tu as réussi sans rappel. Dans un autre contexte, vérifie avec ton moniteur si tu repères aussi facilement " +
          point +
          "."
        );
      }
      if (
        previous.some((f) => f.result === "difficulty") &&
        current.result === "difficulty"
      )
        return "Essaie de décomposer la situation avec ton moniteur. Fais une pause à l’arrêt pour lui expliquer ce qui te fait hésiter avant de recommencer.";
      if (current.help === "help")
        return "Repère ce qui t’a aidé à ce moment-là. " + s.next;
      return s.next;
    }
  }
  if (/peur|stresse|angoisse|decourag/.test(words))
    return "C’est parfois difficile de savoir ce qui inquiète le plus. Quel moment précis aimerais-tu préparer avec ton moniteur ?";
  return localReply(text, data).text;
}
