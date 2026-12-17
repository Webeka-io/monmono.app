import { z } from "zod";
import { objectiveIdSchema, suggestedObjective } from "../v2/coaching";
import { excerptFits } from "../ai/schema";
import { guard } from "../ai/safety";
import { fold } from "../ai/stop";
import { localDay, practiceDate } from "./dates";

export { summary } from "./presentation";

export type JournalMessage = {
  id: string;
  text: string;
  created_at: string;
  revision: number;
  // Server-bound, immediately preceding accepted user message only.
  previous?: Omit<JournalMessage, "previous">;
};

// A chat source is the (turn, user) row, never the paired assistant row.
// A null turn is reserved for explicitly submitted journal edits.
const evidence = z.strictObject({
  turn: z.uuid().nullable(),
  revision: z.int().nonnegative(),
  at: z.iso.datetime({ offset: true }),
  excerpt: z.string().min(1).max(1200),
});
const observation = evidence.extend({
  replaces: z.uuid().nullable(),
  practiceExcerpt: z.string().min(1).max(200).optional(),
  objectiveId: objectiveIdSchema.nullable(),
  gesture: z.enum(["insertion", "parking", "start", "stall", "other"]),
  context: z.enum(["dense", "fluid", "hill", "quiet", ""]),
  help: z.enum(["unknown", "help", "alone", "repeated"]),
  result: z.enum(["success", "difficulty", "work", "feedback", "note"]),
  feeling: z.enum(["stress", "frustration", "confidence", ""]),
  session: z.enum(["morning", "afternoon", "evening", ""]),
});
export const daySchema = z.strictObject({
  date: z.iso.date(),
  version: z.int().nonnegative(),
  facts: z.array(observation).min(1).max(64),
});
export type Day = z.infer<typeof daySchema>;
export type Fact = z.infer<typeof observation>;

const fiction =
  /\b(?:video|histoire fictive|hypothese|scenario|exemple|imagine|imaginons|supposons|copie|importe|simulateur|simulation|theorie|theorique|quiz|qcm|dessin|schema|jeu|fictif|fictive|en reve|a expliquer|a comprendre|a decrire|a regarder|a memoriser|aurais|serais|rever|reve|si j'|si je|demain|j'aimerais|je vais|je veux|je voudrais|j'espere|prochaine lecon)\b|[«»"]/;
const other =
  /(?:mon frere|ma soeur|mon pere|ma mere|mon ami|ma copine|mon copain|quelqu'un d'autre|pas moi|mon moniteur qui conduisait|ma monitrice qui conduisait)/;
const denial =
  /je n'ai (?:pas|jamais) conduit|j'ai pas conduit|ce n'etait pas moi|c'etait pas moi/;
const correction =
  /\b(?:en fait|finalement|en realite|rectification|correction|je corrige|je me suis trompe|je voulais dire|c'etait|plutot|non,? )\b/;
const reported =
  /(?:moniteur|monitrice|il|elle) (?:m'a dit|m'a explique|trouve|a dit|m'a conseille|m'a fait remarquer)/;
const support =
  /m'a (?:un peu |encore |aussi )?(?:aide|guide|rappele|corrige|montre)|me guidait|me (?:disait|montrait|rappelait) (?:a chaque fois )?(?:quand|comment|ou) |avec (?:son |de l'|l'|une? peu d')?aide|avec (?:un |des )?rappels?|a du intervenir|a repris (?:les commandes|le volant)|pas (?:tout )?seul/;
const independent =
  /\b(?:seule?s?|sans (?:aucun |son |la moindre )?(?:aide|rappels?|intervention|guidage)|sans qu'(?:il|elle) (?:ne )?me (?:guide|le rappelle|dise|corrige|le dise)|en autonomie)\b/;
const repetition =
  /\b(?:deux|trois|quatre|cinq|six|sept|huit|neuf|dix|plusieurs|[2-9]|\d\d) (?:fois|creneaux|insertions|demarrages|manoeuvres|giratoires|ronds[- ]points|stationnements)\b/;
const difficulty =
  /(?:je n'ai (?:pas|jamais) (?:su|pu|reussi)|j'ai pas reussi|j'ai (?:aussi |ensuite |puis |encore |un peu |de nouveau )?(?:rate|cale|loupe|oublie|hesite|galere|eu (?:du mal|des difficultes)|peine|bloque|echoue)|j'ai eu besoin d'aide|je me suis trompe)/;
const success =
  /j'ai (?:aussi |ensuite |puis |enfin |bien |a nouveau |encore )?(?:reussi|maitrise)|j'y suis arrive/;
const practice =
  /j'ai (?:aussi |encore |bien |deja |finalement |puis )?(?:travaille|fait|refait|conduit|tente|essaye|pratique|pris|aborde|vu en lecon|freine|demarre|tourne|verifie|controle|roule|recule|effectue|passe|appris a|change|revu en lecon|gere|franchi|oublie|utilise)|je me suis (?:gare|insere|arrete|entraine)|je viens de (?:faire|conduire|travailler)/;

function clues(words: string) {
  const gesture = /\b(?:insertion|inserer|inseree?s?\b|m'inser)/.test(words)
    ? "insertion"
    : /creneau/.test(words)
      ? "parking"
      : /demarr/.test(words)
        ? "start"
        : /\bcale\b|calage/.test(words)
          ? "stall"
          : "other";
  const objectiveId =
    gesture === "insertion"
      ? "C3.5"
      : gesture === "parking"
        ? "C2.7"
        : gesture === "start" || gesture === "stall"
          ? "C1.4"
          : suggestedObjective(words);
  const context =
    /dense|densifi|bouchon|beaucoup de (?:monde|voitures)|charge/.test(words)
      ? "dense"
      : /fluide/.test(words)
        ? "fluid"
        : /en cote|dans une pente/.test(words)
          ? "hill"
          : /au calme|peu de circulation/.test(words)
            ? "quiet"
            : "";
  const feeling = /stress|peur|pression|panique/.test(words)
    ? "stress"
    : /frustr|je suis nul|decourage/.test(words)
      ? "frustration"
      : /en confiance/.test(words)
        ? "confidence"
        : "";
  const session = /\bmatin\b/.test(words)
    ? "morning"
    : /apres[- ]midi/.test(words)
      ? "afternoon"
      : /\bsoir\b/.test(words)
        ? "evening"
        : "";
  const result = reported.test(words)
    ? "feedback"
    : difficulty.test(words)
      ? "difficulty"
      : success.test(words)
        ? "success"
        : practice.test(words)
          ? "work"
          : "note";
  const help =
    result === "feedback"
      ? "unknown"
      : support.test(words) && !/ne m'a pas|n'a pas|m'a pas/.test(words)
        ? "help"
        : independent.test(words) &&
            result !== "difficulty" &&
            !/pas sans|tout seul dans|seul sur la route|une? seule? (?:fois|creneau|demarrage|insertion|essai)|seule?s? (?:fois|chose)|seul a bord/.test(
              words,
            )
          ? repetition.test(words)
            ? "repeated"
            : "alone"
          : "unknown";
  return {
    gesture,
    objectiveId,
    context,
    session,
    feeling,
    result,
    help,
  } as const;
}

function upsert(days: Day[], date: string, facts: Fact[]) {
  const old = days.find((d) => d.date === date);
  const rest = days.filter((d) => d.date !== date);
  if (facts.length)
    rest.push(daySchema.parse({ date, version: old?.version ?? 0, facts }));
  return rest.sort((a, b) => b.date.localeCompare(a.date));
}

function lastObservation(days: Day[], msg: JournalMessage, date?: string) {
  const now = Date.parse(msg.created_at);
  let latest: { day: Day; fact: Fact } | undefined;
  for (const day of days) {
    if (date && day.date !== date) continue;
    for (const fact of day.facts) {
      const elapsed = now - Date.parse(fact.at);
      if (
        elapsed < 0 ||
        elapsed > 4 * 3600000 ||
        !fact.turn ||
        fact.result === "feedback"
      )
        continue;
      if (
        !latest ||
        Date.parse(latest.fact.at) < Date.parse(fact.at) ||
        (latest.day.date === day.date && latest.fact.at === fact.at)
      )
        latest = { day, fact };
    }
  }
  return latest;
}

// Keep evidence short and verbatim. Omit masked names and other identifiers.
function quote(text: string, clause: string) {
  if (clause.length > 200) return null;
  if (excerptFits(clause, text)) return clause;
  const start = clause.search(/\b(?:j[’']ai|je |il |elle |mon |ma |en fait)/iu);
  if (start > 0 && excerptFits(clause.slice(start), text))
    return clause.slice(start);
  return null;
}

const unknownDate =
  "Pour que je situe cet exercice, à quelle date as-tu conduit ?";
const unclear = "Peux-tu préciser la date et le geste dont tu parles ?";

// A clause may open with a date, context, or correction followed by a comma.
// Keep that prefix attached until an action has actually been described.
function scenes(text: string) {
  const segments: string[] = [];
  for (const sentence of text.split(/(?<=[.!?;\n])\s*/u)) {
    if (fiction.test(fold(sentence)) || /[?]/.test(sentence)) continue;
    const boundaries =
      /(?:,\s*|\s+(?:mais|et|puis|alors que)\s+)(?=(?:aujourd|hier|ce matin|cet apr|ce soir|le \d|j[’']ai|je (?:me |n[’'])|il m|elle m|mon monit|ma monit|quand |en circulation|dans le trafic|ensuite|l[’']apr))/giu;
    let start = 0;
    for (const split of sentence.matchAll(boundaries)) {
      const prefix = sentence.slice(start, split.index);
      const detail = clues(fold(prefix));
      if (
        detail.result === "note" &&
        detail.help === "unknown" &&
        !denial.test(fold(prefix))
      )
        continue;
      segments.push(prefix);
      start = split.index + split[0].length;
    }
    segments.push(sentence.slice(start));
  }
  return segments.slice(0, 16);
}

// Explicit corrections can concern an older day outside the active episode.
// Load it before interpreting a correction that may remove its final fact.
export function correctionDates(msg: JournalMessage) {
  const day = localDay(msg.created_at);
  return scenes(msg.text)
    .map(fold)
    .filter((clause) => correction.test(clause))
    .map((clause) => practiceDate(clause, day))
    .filter((date): date is string => !!date && date !== "?");
}

export function dateResponse(text: string) {
  return /^(?:c'etait |oui,? )?(?:hier|avant[- ]hier|aujourd'?hui|ce matin|ce soir|cet apres[- ]midi|(?:le )?(?:\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}(?:\/\d{4})?|\d{1,2}(?:er)? [a-z]+(?: \d{4})?))[.! ]*$/.test(
    fold(text),
  );
}

type Outcome = { days: Day[]; question: string | null };
function resolveDate(days: Day[], msg: JournalMessage): Outcome | null {
  const prior = msg.previous;
  if (!prior || !dateResponse(msg.text)) return null;
  const elapsed = Date.parse(msg.created_at) - Date.parse(prior.created_at);
  if (
    !(elapsed > 0 && elapsed <= 30 * 60000) ||
    prior.id === msg.id ||
    prior.revision !== msg.revision ||
    days.some((d) =>
      d.facts.some((f) => f.turn === prior.id || f.replaces === prior.id),
    )
  )
    return null;
  const attempted = collect([], prior);
  // A date alone cannot be used to replay a turn already attributed or edited.
  if (attempted.days.length || attempted.question !== unknownDate) return null;
  const date = practiceDate(fold(msg.text), localDay(msg.created_at));
  if (
    !date ||
    date === "?" ||
    date > localDay(prior.created_at) ||
    !excerptFits(msg.text, msg.text)
  )
    return { days, question: unclear };
  const dated = collect([], prior, date);
  const added = dated.days[0]?.facts;
  const existing = days.find((d) => d.date === date)?.facts ?? [];
  if (!added || added.length + existing.length > 64)
    return { days, question: unclear };
  const verified = added.map((f) => ({
    ...f,
    at: msg.created_at,
    turn: msg.id,
    replaces: prior.id,
    practiceExcerpt: f.excerpt,
    excerpt: msg.text,
  }));
  return {
    days: upsert(days, date, [...existing, ...verified]),
    question: dated.question,
  };
}
function collect(
  days: Day[],
  message: JournalMessage,
  confirmedDate?: string,
): Outcome {
  const { id, text, created_at, revision } = message;
  const notice = guard(text);
  if (
    notice?.stop ||
    notice?.rejected ||
    /\b(?:exemple|copie-colle|texte importe|simulation)\b|[«»"]/.test(
      fold(text),
    ) ||
    days.some((d) => d.facts.some((f) => f.turn === id))
  )
    return { days, question: null };
  const resolved = resolveDate(days, message);
  if (resolved) return resolved;
  const day = localDay(created_at);
  let question: string | null = null;
  let inherited: string | null = null;
  for (const raw of scenes(text)) {
    const clause = raw.trim();
    const words = fold(clause);
    if (!words || /\b(?:comment|pourquoi|est-ce que)\b/.test(words)) continue;
    const when = practiceDate(
      correction.test(words)
        ? words.replace(
            /[, ]+pas (?:hier|aujourd'hui|le \d{1,2} .*)[.! ]*$/,
            "",
          )
        : words,
      day,
    );
    if (when) inherited = when;
    const detail = clues(words);
    const fix = correction.test(words);
    let previous = lastObservation(days, message);
    let datedCorrection: Fact | undefined;
    if (
      fix &&
      when &&
      when !== "?" &&
      (detail.help !== "unknown" || denial.test(words) || other.test(words))
    ) {
      const target = days.find((d) => d.date === when);
      const candidates = target?.facts.filter(
        (f) =>
          f.turn &&
          f.result !== "feedback" &&
          (!detail.objectiveId || f.objectiveId === detail.objectiveId) &&
          (!detail.context || f.context === detail.context) &&
          (!detail.session || f.session === detail.session),
      );
      if (candidates && candidates.length > 1) {
        question =
          "Peux-tu préciser le geste et le moment à corriger ce jour-là ?";
        continue;
      }
      datedCorrection = candidates?.[0];
      previous =
        target && datedCorrection
          ? { day: target, fact: datedCorrection }
          : undefined;
    }
    const namedGesture =
      !!previous &&
      !previous.fact.objectiveId &&
      !!detail.objectiveId &&
      /^(?:c'etait |un |une |mon |ma |mes |les |le |la |des |l'|en fait |sur )/.test(
        words,
      );
    const continuation =
      !!previous &&
      (previous.fact.turn === id ||
        namedGesture ||
        detail.help !== "unknown" ||
        /\b(?:aussi|ensuite|puis|meme seance|meme lecon|encore|apres|et)\b/.test(
          words,
        ));
    const date =
      confirmedDate ??
      inherited ??
      ((fix || continuation) && previous ? previous.day.date : null);
    if (other.test(words) || denial.test(words)) {
      if (
        previous &&
        ((denial.test(words) && fix) ||
          /pas moi|qui conduisait|qui a conduit|au volant/.test(words) ||
          /^c'etait (?:mon frere|ma soeur)[. !]*$/.test(words)) &&
        (!inherited || date === previous.day.date)
      ) {
        const { day: d, fact } = previous;
        days = upsert(
          days,
          d.date,
          d.facts.filter((f) => f !== fact),
        );
      }
      continue;
    }
    const excerpt = quote(text, clause);
    if (!excerpt) {
      if (detail.objectiveId && detail.result !== "note") question = unclear;
      continue;
    }
    const origin = { turn: id, at: created_at, revision, excerpt };
    if (
      fix &&
      previous &&
      when &&
      when !== "?" &&
      detail.result === "note" &&
      detail.help === "unknown" &&
      /c'etait|date|trompe de jour/.test(words)
    ) {
      const { day: d, fact } = previous;
      if (d.date !== when) {
        // Move only observations from the corrected turn and session.
        const target = days.find((d) => d.date === when)?.facts ?? [];
        const moved = d.facts.filter(
          (f) =>
            f.turn === fact.turn &&
            (!f.session || !fact.session || f.session === fact.session),
        );
        if (target.length + moved.length > 64) {
          question = unclear;
          continue;
        }
        days = upsert(
          days,
          d.date,
          d.facts.filter((f) => !moved.includes(f)),
        );
        days = upsert(days, when, [
          ...target,
          ...moved.map((f) => ({
            ...f,
            ...origin,
            practiceExcerpt: undefined,
            replaces: f.turn === id ? f.replaces : f.turn,
          })),
        ]);
      }
      continue;
    }
    if (
      detail.result === "note" &&
      detail.help === "unknown" &&
      !namedGesture
    ) {
      if (fix && when === "?") question = unclear;
      continue;
    }
    if (!date || date === "?") {
      if (
        detail.objectiveId ||
        detail.help !== "unknown" ||
        detail.result === "success"
      )
        question = unknownDate;
      continue;
    }
    const facts = days.find((d) => d.date === date)?.facts ?? [];
    const prior = datedCorrection ?? lastObservation(days, message, date)?.fact;
    const attached =
      prior &&
      (namedGesture ||
        !detail.objectiveId ||
        prior.objectiveId === detail.objectiveId)
        ? prior
        : undefined;
    const newScene =
      attached &&
      ((detail.session && detail.session !== attached.session) ||
        (detail.context && detail.context !== attached.context) ||
        /\b(?:ensuite|puis|autre|deuxieme|seconde|suivante)\b/.test(words));
    // An unqualified clarification about help replaces the preceding inference.
    // In a different context, keep the earlier result as a separate observation.
    if (attached && (fix || (detail.result === "note" && !newScene))) {
      const updated: Fact = {
        ...attached,
        ...origin,
        practiceExcerpt: undefined,
        replaces: attached.turn === id ? attached.replaces : attached.turn,
        objectiveId: detail.objectiveId ?? attached.objectiveId,
        gesture: detail.objectiveId ? detail.gesture : attached.gesture,
        result: detail.result === "note" ? attached.result : detail.result,
        context: detail.context || attached.context,
        feeling: detail.feeling || attached.feeling,
        help:
          namedGesture && detail.help === "unknown"
            ? attached.help
            : detail.help,
      };
      days = upsert(days, date, [
        ...facts.filter((f) => f !== attached),
        updated,
      ]);
      continue;
    }
    if (
      !detail.objectiveId &&
      !attached &&
      !(
        detail.result === "success" &&
        /^.*j'ai reussi(?: (?:seule?|sans aide))?[,.! ]*$/.test(words)
      )
    )
      continue;
    if (
      detail.result === "note" &&
      (detail.help !== "help" || (!attached && !/m'a |me guidait/.test(words)))
    )
      continue;
    const newFact: Fact = {
      ...origin,
      ...detail,
      replaces: null,
      result: detail.result === "note" ? "work" : detail.result,
      objectiveId: detail.objectiveId ?? attached?.objectiveId ?? null,
      gesture: detail.objectiveId
        ? detail.gesture
        : (attached?.gesture ?? "other"),
    };
    if (facts.length >= 64) {
      question =
        "Le bilan de cette journée est plein. Tu peux modifier son contenu dans Progression.";
      continue;
    }
    days = upsert(days, date, [...facts, newFact]);
    if (!newFact.objectiveId)
      question = "Quel geste as-tu travaillé ce jour-là ?";
  }
  return { days, question };
}

export function reconcile(days: Day[], message: JournalMessage) {
  return collect(days, message).days;
}
export function clarify(days: Day[], message: JournalMessage) {
  const question = collect(days, message).question;
  if (
    question === unknownDate &&
    /nul|frustr|marre|decourag|panique/.test(fold(message.text))
  ) {
    return "C’est décourageant de buter sur un geste. À quelle date as-tu rencontré cette difficulté ?";
  }
  return question;
}

/** The owner explicitly edits one daily entry. Preserve independent target facts on merge. */
export function review(
  days: Day[],
  date: string,
  newDate: string,
  text: string | null,
  now: Date,
) {
  const source = days.find((day) => day.date === date);
  if (!source || newDate > localDay(now.toISOString()))
    throw new Error("journal_date");
  let next = source.facts;
  if (text !== null) {
    const value = z.string().trim().min(1).max(1200).parse(text);
    const lines = value
      .split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean);
    if (lines.length > 12) throw new Error("journal_lines");
    // Unchanged lines retain their validated provenance, including the skill
    // implicit in a short clarification. Consume each matching line once.
    const remaining = [...source.facts];
    next = lines.map((excerpt): Fact => {
      const match = remaining.findIndex(
        (f) =>
          (f.practiceExcerpt
            ? f.practiceExcerpt + " (" + f.excerpt + ")"
            : f.excerpt) === excerpt,
      );
      if (match >= 0) return remaining.splice(match, 1)[0];
      const words = fold(excerpt);
      const note =
        other.test(words) ||
        denial.test(words) ||
        fiction.test(words) ||
        words.includes("?") ||
        guard(excerpt)?.rejected;
      const detail = clues(note ? "" : words);
      const result =
        detail.result === "note" && detail.objectiveId && detail.help === "help"
          ? "work"
          : detail.result;
      return {
        ...detail,
        result,
        turn: null,
        revision: source.version + 1,
        at: now.toISOString(),
        excerpt,
        replaces: null,
        help: result === "note" ? "unknown" : detail.help,
      };
    });
  }
  return upsert(days, newDate, [
    ...(days.find((d) => d.date === newDate && d !== source)?.facts ?? []),
    ...next,
  ]).filter((day) => day.date !== date || date === newDate);
}
