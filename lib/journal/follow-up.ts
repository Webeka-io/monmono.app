import { noSource, safeSentence, guard } from "../ai/safety";
import { fold, parked } from "../ai/stop";
import { today, type Data } from "../model";
import type { GoalRecord, GoalChange } from "./goals";
import type { Day } from "./facts";
import { practiceDate } from "./dates";
import { closingAction } from "./exercise";

type Proposal = NonNullable<GoalChange["proposal"]>;
type Plan = Proposal & {
  topic: RegExp;
  tip: string;
  example: string;
  question: string;
};
type Reply = { answer: string; change?: GoalChange };

// Reviewed exercises for local coaching. The criterion is descriptive, never
// a mark and never a claim about something the learner has already done.
const parking: Plan = {
  topic: /creneau|stationn|garer|repere (?:au moniteur|pendant)/,
  goal: "Pendant un créneau, expliquer mon repère au moniteur avant son indication.",
  criterion:
    "Je dis à quel moment je tournerais avant que le moniteur me guide.",
  tip: "Au prochain créneau, propose à ton moniteur de te laisser annoncer le moment où tu tournerais. Explique ton repère avant qu’il te le donne.",
  example:
    "Pendant le créneau, demande une pause à ton moniteur. Montre-lui le repère que tu regardes et explique ce qui te ferait commencer à tourner.",
  question: "tu as pu annoncer ton repère sur le créneau ?",
};
const explain: Plan = {
  topic: /expliquer en une phrase.*repere/,
  goal: "Expliquer en une phrase ce qui me permet de choisir mon repère.",
  criterion: "Pendant le créneau, je nomme un indice et j’explique mon choix.",
  tip: "Au prochain créneau, dis en une phrase ce que tu observes et pourquoi ça t’aide à décider. Parles-en avec ton moniteur.",
  example:
    "À l’arrêt pendant le créneau, décris à ton moniteur la position de ta voiture par rapport à celle qui est garée. Explique ce qui te fait hésiter.",
  question: "tu as pu expliquer ce qui t’a fait choisir ton repère ?",
};
const plans: Plan[] = [
  explain,
  parking,
  {
    topic: /giratoire|rond[ -]?point/,
    goal: "À l’entrée d’un giratoire, expliquer au moniteur ce qui me fait attendre ou m’engager.",
    criterion:
      "Je cite un indice sur la trajectoire d’une voiture et j’explique mon choix.",
    tip: "En leçon, compare avec ton moniteur vos indices à l’entrée d’un giratoire. Explique ce qui, dans la trajectoire d’une voiture, te fait attendre ou t’engager.",
    example:
      "Après le giratoire, décris à ton moniteur la trajectoire de la voiture qui t’a fait hésiter. Demande-lui quel indice il avait remarqué.",
    question: "tu as pu expliquer ton choix à l’entrée du giratoire ?",
  },
  {
    topic: /insert|inserer|insere|voie rapide|autoroute/,
    goal: "Lors d’une insertion, décrire au moniteur l’espace que je repère et expliquer mon choix.",
    criterion:
      "Je décris l’espace entre les véhicules et ce qui me fait hésiter ou décider.",
    tip: "À la prochaine leçon, compare tes observations avec celles du moniteur lors d’une insertion. Décris l’espace que tu repères et explique ton choix.",
    example:
      "Après une insertion en leçon, explique à ton moniteur si l’espace entre les voitures se réduisait ou s’agrandissait. Comparez ce qui vous a aidés à choisir le moment.",
    question:
      "tu as pu décrire l’espace que tu avais repéré pour ton insertion ?",
  },
  {
    topic:
      /angle[s]? mort|retrovis|zone que je dois encore verifier|control(?:es?|er)/,
    goal: "Avant un changement de direction, nommer avec mon moniteur la zone que je dois encore vérifier.",
    criterion: "À l’arrêt, je montre une zone invisible dans mes rétroviseurs.",
    tip: "Un rétroviseur ne montre qu’une partie de ce qui t’entoure. À l’arrêt avec ton moniteur, montre une zone qui reste invisible avant un changement de direction.",
    example:
      "Voiture à l’arrêt, demande à ton moniteur de se placer sur le côté. Décris ce que tu vois dans le rétroviseur et ce que tu découvres en tournant la tête.",
    question:
      "tu as pu montrer à ton moniteur une zone invisible dans tes rétroviseurs ?",
  },
  {
    topic: /demarr|depart|calage|\bcale|patinage|embrayage/,
    goal: "Au démarrage, décrire à mon moniteur le geste que je fais juste avant que la voiture bouge.",
    criterion:
      "Je nomme mon geste et ce que je sens dans la voiture au départ.",
    tip: "À la prochaine leçon, compare avec ton moniteur un départ au calme et un autre en circulation. Décris ton dernier geste avant que la voiture bouge.",
    example:
      "Après chaque démarrage en leçon, raconte à ton moniteur le moment où tu as senti la voiture bouger. Comparez le rythme de tes gestes.",
    question: "tu as pu décrire ton geste au démarrage ?",
  },
  {
    topic: /allure|ralentir|freinage/,
    goal: "À l’approche d’un virage, expliquer mon choix d’allure au moniteur.",
    criterion: "Je nomme un indice de visibilité qui influence mon choix.",
    tip: "Pour anticiper, compare avec ton moniteur ce que vous voyez à l’approche d’un virage. Décris un indice qui influence ton choix d’allure.",
    example:
      "En leçon, compare avec ton moniteur un virage dégagé et un virage où la vue est masquée. Explique comment la visibilité influence ton choix d’allure.",
    question:
      "tu as pu expliquer ton choix d’allure à l’approche d’un virage ?",
  },
  {
    topic: /installation|m'installer|premiere lecon|reglage du siege/,
    goal: "À l’arrêt, montrer à mon moniteur comment je vérifie mon installation.",
    criterion:
      "Je lui explique comment je vérifie que les commandes sont accessibles.",
    tip: "À l’arrêt, demande au moniteur de te montrer comment t’installer. Refais le réglage en lui expliquant comment tu vérifies que les commandes sont accessibles.",
    example:
      "Voiture à l’arrêt, montre à ton moniteur comment tu atteins les commandes une fois installé. Demande-lui de vérifier ta position avec toi.",
    question: "tu as pu montrer comment tu vérifies ton installation ?",
  },
];

function planFor(text: string) {
  return plans.find((p) => p.topic.test(fold(text)));
}

const clarification =
  /^(?:et )?(?:comment(?: ca| faire| je fais| je peux faire| ca marche| concretement| exactement)?|c'est[ -]a[ -]dire|(?:tu peux |peux-tu )?(?:preciser|expliquer|donner un exemple)|un exemple|plus precisement|concretement)(?: stp| s'il te plait)?$/;
const basicExercise =
  /^(?:salut |bonjour )?(?:paco )?(?:comment (?:preparer|travailler|reussir|m'entrainer a|faire)|(?:donne-moi |propose-moi |je voudrais )?un exercice (?:pour|sur)(?: travailler| preparer| reussir)?) (?:une? |l'|la |les? |des |mes |mon |ma |du )?(?:insertions?|creneaux?|giratoires?|ronds?[ -]points?|demarrages?|controles?)(?: en (?:boite )?(?:automatique|manuelle))?(?: stp| s'il te plait)?$/;

// Only the last authorised reply selects a reviewed example. No history is
// sent to a provider, and an explanation never records an attempt or a goal.
function explainPrevious(previous: string, automatic: boolean): Reply {
  const clarify = { answer: "Quel geste voudrais-tu que je t’explique ?" };
  if (
    !previous ||
    previous.includes(parked) ||
    previous.includes(noSource) ||
    guard(previous) ||
    !safeSentence(previous, automatic)
  )
    return clarify;
  const words = fold(previous);
  const matches = plans.filter((p) => p.topic.test(words));
  if (matches.length !== 1) return clarify;
  const [plan] = matches;
  return { answer: previous === plan.example ? plan.tip : plan.example };
}

function exercise({ goal, criterion, tip }: Plan, lead = ""): Reply {
  return {
    answer: lead + tip,
    change: { proposal: { goal, criterion } },
  };
}

function greeting(name: string, recent: string[]) {
  // Never send the profile name to a provider. Use only a single short given
  // name, once, in a controlled written question. An alias can be omitted.
  const value = name.trim().normalize("NFC");
  if (
    !/^\p{Lu}\p{Ll}{1,13}(?:-\p{Lu}\p{Ll}{1,8})?$/u.test(value) ||
    value.length > 20 ||
    /^(?:paco|admin|system|ignore|oublie|utilisateur|eleve|anonyme|test)/.test(
      fold(value),
    ) ||
    recent.some((answer) => fold(answer).includes(fold(value)))
  )
    return "Alors, ";
  return "Alors " + value + ", ";
}

const returnSignal =
  /je (?:sors|reviens) (?:tout juste )?de (?:ma |la |mon |l')?(?:conduite|lecon|seance|cours|auto.ecole)|je viens de (?:finir|terminer|faire|prendre) (?:ma |une |la |mon |un )?(?:lecon|seance|cours)|j'ai (?:eu (?:ma |une )?(?:lecon|seance)|reconduit|conduit|fini ma lecon)|ma lecon (?:a eu lieu|est finie)/;
const missed =
  /pas (?:encore )?(?:eu l'occasion|eu le temps|pu (?:essayer|tester|travailler)|(?:le |l')?(?:travaille|essaye|teste|aborde|fait)|fait (?:de |du )?creneau)|on (?:n')?a (?:fait|travaille) (?:que |uniquement )|aucune occasion/;
const cancelled =
  /(?:pas|jamais) (?:encore )?(?:re)?conduit|(?:lecon|cours|seance).*(?:annul|report|pas eu lieu)|pas eu (?:ma |de )?(?:lecon|seance)|(?:annule|reporte) (?:ma |la )lecon/;
const unrelated =
  /mon frere|ma soeur|mon ami|pas moi|mon pere|ma mere|ma copine|c'etait (?:lui|elle)|\b(?:simulation|quiz|qcm|theorie|video|jeu|exemple|imagine|imaginons|aurais|serais|si je|si j')\b|[«»"]/;
const practical =
  /\bj'ai (?:encore |enfin |bien |aussi )?(?:reussi|essaye|tente|fait|travaille|rate|cale|eu du mal|hesite|oublie|trouve|explique|annonce|du mal|peur)|je (?:galere|rate|cale|bloque|stress|n'arrive pas|me suis (?:gare|insere))|je suis (?:perdu|en difficulte)|j'y suis arrive|j'hesite|j'arrive pas|j'ai pas reussi|je n'ai pas reussi/;
const success =
  /j'ai (?:enfin |bien )?reussi|j'y suis arrive|j'ai (?:pu )?(?:explique|annonce|trouve) (?:mon|le) repere/;
const trouble =
  /(?:pas|jamais) reussi|(?:encore |toujours )?difficile|eu du mal|j'ai (?:encore )?(?:rate|cale|hesite|oublie)|n'arrive pas/;
const help =
  /(?:il|elle) me (?:disait|montrait|rappelait)|m'a (?:aide|guide|rappele)|me guidait|avec (?:son |de l')?aide|a du intervenir/;
const noHelp =
  /\bseule?\b|sans (?:aucun |son )?(?:rappel|aide|guidage|intervention)/;

export function followUp(input: {
  data: Data;
  text: string;
  active: GoalRecord | null;
  recent: string[];
  intent?: string;
  day?: Day;
  now?: Date;
  local: boolean;
}): Reply | null {
  const {
    data,
    text,
    active,
    intent,
    day,
    recent,
    local,
    now = new Date(),
  } = input;
  const notice = guard(text, undefined, now.getTime(), data);
  if (notice) return { answer: notice.text };
  const words = fold(text);
  const simple = words
    .replace(/[.,!?…]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (
    /^(?:(?:ok|okay|merci|beaucoup|paco|super|parfait|d'accord|ca marche|c'est clair|c'est compris|j'ai compris|a bientot|a la prochaine|au revoir|bien compris|c'est bon) *)+$/.test(
      simple,
    )
  )
    return { answer: "Avec plaisir, à la prochaine !" };
  const previous = recent.at(-1) ?? "";
  if (!intent && clarification.test(simple)) {
    return explainPrevious(previous, data.profile.gearbox !== "manual");
  }
  if (unrelated.test(words) || intent === "revoir") return null;
  const topic = planFor(words);
  const current = active && planFor(active.goal);
  const otherTopic = topic && topic !== current;
  const choice = words.match(
    /(?:je (?:veux|choisis|prefere)|mon objectif (?:est|sera|c'est)) (?:plutot )?(?:de )?(?:travailler |preparer |revoir |m'entrainer |me concentrer |(?=les? |la |mon |mes |l'))(.+)/,
  );
  const question =
    /\?|\b(?:comment|peux.tu|explique.moi|aide.moi|conseil|astuce|pourrais.tu)\b/.test(
      words,
    );
  const askLesson = active?.asked === "lesson";
  const asked = active?.asked === "trial";
  const trialQuestion =
    current?.question ?? "tu as pu essayer ton objectif en leçon ?";
  const answeringTrial = asked && previous.endsWith(trialQuestion);
  const answeringLesson = askLesson && previous === "Ta leçon a bien eu lieu ?";
  const negative = /^(?:non|pas encore|pas cette fois)$/.test(simple);
  const yes = /^(?:oui|oui c'est ca|oui elle a eu lieu)$/.test(simple);
  const hello =
    /^(?:(?:paco|salut|bonjour|hey|bonsoir|coucou|hello|ca va) *)+$/.test(
      simple,
    );
  const when = practiceDate(words, today(now));
  const result =
    practical.test(words) ||
    /^(?:avec aide|sans aide|encore difficile|j'ai essaye|j'ai reussi|tout seul[e]?)$/.test(
      simple,
    );
  const dateOK = !active || !when || (when !== "?" && when >= active.date);
  const returned = returnSignal.test(words) || (answeringLesson && yes);
  if (choice && !question) {
    const positive = choice[1].split(
      / plutot que | au lieu (?:de|du|des) | et laisser tomber | mais pas |,? pas (?:les? |la |l')/,
    )[0];
    const alternatives = plans.filter((plan) => plan.topic.test(positive));
    if (alternatives.length > 1)
      return {
        answer: "Lequel de ces points veux-tu travailler en priorité ?",
      };
    if (!alternatives.length) return null;
    const { goal, criterion, tip } = alternatives[0];
    return {
      answer: tip,
      change: { proposal: { goal, criterion, chosen: true } },
    };
  }
  if (active && !question && dateOK) {
    if (cancelled.test(words) || (negative && answeringLesson))
      return { answer: "On garde ton objectif pour la prochaine leçon." };
    if (
      (missed.test(words) &&
        (!otherTopic || /mon objectif|cet exercice/.test(words))) ||
      (answeringTrial && negative)
    )
      return {
        answer:
          current === parking
            ? "On garde ce repère pour ton prochain créneau."
            : "On garde cet objectif pour la prochaine occasion.",
        change: { outcome: "missed" },
      };
    if (
      current === parking &&
      /j'ai (?:enfin )?trouve (?:mon|le) repere/.test(words) &&
      noHelp.test(words) &&
      /(?:mal|difficile|pas reussi).*expliqu/.test(words)
    ) {
      const next = exercise(
        explain,
        "Cette fois, tu as trouvé ton repère sans aide. ",
      );
      return { ...next, change: { outcome: "tried", ...next.change } };
    }
    // Only a reported attempt can update practice. A general difficulty,
    // a hypothetical, a feeling or the same topic alone is insufficient.
    const attempt =
      /(?:j'ai |je n'ai pas |je me suis |j'y suis )/.test(words) &&
      !/j'ai (?:du mal|peur|envie|besoin)|j'aimerais|je voudrais|demain/.test(
        words,
      );
    // Completing a manoeuvre is not evidence that the learner did the
    // specific exercise. Short answers are meaningful only in direct reply.
    const shortReply =
      answeringTrial &&
      /^(?:avec aide|sans aide|encore difficile|tout seule?|j'ai (?:essaye|reussi|rate)(?: (?:seule?|sans aide|avec aide))?|je n'ai pas reussi|j'y suis arrivee?)$/.test(
        simple,
      );
    const addressed =
      shortReply ||
      /mon objectif|cet exercice|j'ai (?:reussi|essaye) (?:de |a )?le faire/.test(
        words,
      ) ||
      (current === parking || current === explain
        ? /(?:expliqu|annonc|decri|dit).*(?:repere|quand tourner|moment)|repere.*(?:expliqu|annonc|decri)/.test(
            words,
          )
        : topic && /(?:expliqu|annonc|decri|montre|nomme|compare)/.test(words));
    if (
      addressed &&
      !otherTopic &&
      /(?:pas|jamais) (?:encore )?(?:(?:pu|su) )?(?:annonc|expliqu|decri|montr|nomm|compar)|sans (?:annonc|expliqu|decri|montr|nomm|compar)/.test(
        words,
      )
    ) {
      return {
        answer:
          "On garde cet objectif. Au prochain essai, vois avec ton moniteur quand tu pourras prendre la parole.",
        change: {
          outcome: /pas su|j'ai (?:essaye|tente)/.test(words)
            ? "retry"
            : "missed",
        },
      };
    }
    if (addressed && !otherTopic && result && (attempt || shortReply)) {
      if (trouble.test(words) || help.test(words) || simple === "avec aide")
        return {
          answer:
            help.test(words) || simple === "avec aide"
              ? current === parking
                ? "Tu as essayé avec de l’aide. Au prochain essai, propose au moniteur de te laisser décrire ton repère avant de te guider."
                : "Tu as essayé avec de l’aide. Au prochain essai, propose au moniteur de te laisser expliquer ton choix avant de te guider."
              : "On peut reprendre ce geste par étapes. Au prochain essai, explique à ton moniteur le moment précis où tu hésites.",
          change: { outcome: "retry" },
        };
      const achieved = shortReply
        ? success.test(words) || noHelp.test(words)
        : /j'ai (?:enfin |bien )?(?:reussi (?:a |mon objectif|cet exercice|a le faire)|(?:pu )?(?:explique|annonce|decrit|montre|nomme|compare))/.test(
            words,
          );
      if (achieved)
        return {
          answer:
            "Tu as réussi ton essai" +
            (noHelp.test(words) ? " sans aide" : "") +
            ". Garde en tête ce qui t’a aidé pour en reparler avec ton moniteur.",
          change: { outcome: "success" },
        };
      return {
        answer:
          "Tu as pu essayer. On garde le même objectif pour comparer avec ton prochain essai.",
        change: { outcome: "tried" },
      };
    }
    if (
      (returned || (intent === "bilan" && !result)) &&
      !asked &&
      !otherTopic
    ) {
      const trial =
        returned || (active.lessonDate && day && day.date > active.lessonDate);
      if (trial)
        return {
          answer: greeting(data.profile.name, recent) + trialQuestion,
          change: { asked: "trial" },
        };
    }
    const planned = data.profile.nextLesson;
    if (
      !active.asked &&
      ((planned && planned >= active.date && planned < today(now) && hello) ||
        (intent === "bilan" && !result))
    )
      return {
        answer: "Ta leçon a bien eu lieu ?",
        change: { asked: "lesson" },
      };
    if (
      (intent === "preparer" ||
        /prepar.*(?:lecon|seance|conduite)|avant ma lecon/.test(words)) &&
      !result &&
      !otherTopic
    )
      return {
        answer:
          current?.tip ??
          "Avant de partir, présente ton objectif au moniteur. Demande-lui à quel moment de la leçon vous pourrez l’essayer.",
      };
    if (returned && asked && !result) return { answer: "Je t’écoute." };
  }
  if (
    active &&
    intent === "preparer" &&
    !otherTopic &&
    !result &&
    /(?:prepar|objectif|prochain.*lecon)/.test(words)
  )
    return {
      answer:
        current?.tip ??
        "Présente ton objectif au moniteur avant de partir et convenez ensemble du moment où tu pourras l’essayer.",
    };
  if (hello) return { answer: "Salut ! Je t’écoute." };
  if (cancelled.test(words))
    return {
      answer: "D’accord, on pourra en reparler après ta prochaine leçon.",
    };
  if (
    (!dateOK && !question && !/demain/.test(words)) ||
    (!topic && intent !== "commencer")
  )
    return null;
  const plan = topic ?? plans.at(-1)!;
  if (
    /embrayage|patinage|changer de rapport/.test(words) &&
    data.profile.gearbox !== "manual"
  )
    return null;
  if (
    plan === parking &&
    success.test(words) &&
    help.test(words) &&
    !question &&
    !trouble.test(words)
  ) {
    const reply = exercise(
      parking,
      "Tu as réussi ton créneau avec de l’aide. ",
    );
    if (active?.origin === "student") delete reply.change;
    return reply;
  }
  const asksExercise = basicExercise.test(simple);
  if (
    (!local && !day && !asksExercise) ||
    !(
      result ||
      asksExercise ||
      question ||
      intent === "commencer" ||
      day ||
      /je (?:voudrais|veux) travailler/.test(words)
    )
  )
    return null;
  if (/\bcale|calage/.test(words) && !/demarr|depart/.test(words)) return null;
  const lead =
    success.test(words) && !trouble.test(words) && !question
      ? noHelp.test(words)
        ? "Tu as réussi sans rappel. "
        : "Tu as réussi ce geste. "
      : trouble.test(words) && /attend|klaxon|derriere|pression/.test(words)
        ? "La pression derrière toi peut te faire précipiter tes gestes. "
        : "";
  const reply = exercise(plan, lead);
  if (active?.origin === "student") delete reply.change;
  return reply;
}

// The chat model only writes natural prose. Extract a single explicit closing
// exercise from the *validated* final sentence. Keep the old goal on ambiguity.
export function closingExercise(
  answer: string,
  automatic: boolean,
): GoalChange | undefined {
  if (
    answer.includes(noSource) ||
    answer.includes("?") ||
    !safeSentence(answer, automatic)
  )
    return;
  const action = closingAction(answer);
  if (!action) return;
  if (
    /\b(?:je|tu|tes|ta|ton|toi|vous|votre|te|mes|ma|mon|nous|un autre objectif)\b|\p{Lu}|[\[\]<>@*#]/u.test(
      action,
    ) ||
    !planFor(action) ||
    guard(action) ||
    /\bet (?:dire|montrer|décrire|expliquer|annoncer|nommer|repérer|comparer|identifier|indiquer|présenter|demander|vérifier)\b/u.test(
      action,
    )
  )
    return;
  return {
    proposal: {
      goal: "En leçon, je vais " + action + ".",
      criterion: "Je peux " + action + " sans attendre de rappel.",
    },
  };
}
