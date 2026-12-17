import { randomInt } from "node:crypto";
import { edition, examen, oral } from "./catalogue";
import { oralHelp } from "./oral-help";
import {
  oralState,
  steps,
  themes,
  type Step,
  type Theme,
  type Start,
  type Entry,
  type Move,
  type OralState,
} from "./oral-contract";
import { rubric, type Evidence } from "./oral-grade";
import type { Practice } from "./store";

type Bank = ReturnType<typeof oral>;
type Series = Bank["series"][number];

export class OralError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export function oralNumber(value: string) {
  const clean = value.trim();
  if (!/^\d{1,2}$/.test(clean))
    throw new OralError(400, "Choisis un numéro de 01 à 99 ou 00.");
  return clean.padStart(2, "0");
}

function itemId(row: Series, step: Step) {
  return step === "secours"
    ? row.secoursId
    : step === "verification"
      ? "geste-" + row.vehiculeId
      : row.vehiculeId;
}

function topic(row: Series, step: Step): Theme {
  if (step === "verification")
    return row.type === "VI" ? "interieur" : "exterieur";
  if (step === "secours")
    return [
      "01",
      "02",
      "03",
      "04",
      "07",
      "08",
      "09",
      "10",
      "13",
      "14",
      "15",
      "16",
      "18",
      "21",
      "22",
      "27",
      "28",
    ].includes(row.secoursId.slice(-2))
      ? "alerte"
      : "secours";
  if (
    /feux|phare|éclair|faisceau|visibilité|ébloui|clignot|appel|réflecteur|diurne|avertisseur|klaxon|plaque/i.test(
      row.verification + " " + row.securite,
    )
  )
    return "signalisation";
  if (
    /contrôle|pneu|usure|niveau|huile|batterie|moteur|essuyage|balai|pression|température|lave-glace/i.test(
      row.verification + " " + row.securite,
    )
  )
    return "entretien";
  return "securite";
}

function findNotion(bank: Bank, id: string) {
  for (const row of bank.series) {
    const step = steps.find((s) => itemId(row, s) === id);
    if (step) return { row, step };
  }
}
function label(bank: Bank, id: string) {
  const item = findNotion(bank, id);
  if (!item) return null;
  const { step, row } = item;
  if (step === "secours")
    return bank.secours.find((v) => v.id === row.secoursId)?.question ?? null;
  const vehicle = bank.vehicule.find((v) => v.id === row.vehiculeId);
  return (
    (step === "verification" ? vehicle?.verification : vehicle?.question) ??
    null
  );
}

export function oralNotion(id: string): string | null {
  return label(oral(), id);
}

export function needsReview(practice: Practice, bank: Bank) {
  const ids = new Set(
    practice.reminders.filter((r) => r.kind === "oral").map((r) => r.itemId),
  );
  const seen = new Set<string>();
  for (const a of [...practice.attempts]
    .filter((a) => a.kind === "oral")
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))) {
    if (seen.has(a.itemId) || a.correct === null || (a.assisted && a.correct))
      continue;
    seen.add(a.itemId);
    if (!a.correct) ids.add(a.itemId);
  }
  return [...ids].flatMap((id) => {
    const question = label(bank, id);
    return question ? [{ id, label: question }] : [];
  });
}
export function oralOptions(bank: Bank) {
  const active = new Set(
    bank.series.flatMap((s) => steps.map((step) => topic(s, step))),
  );
  return {
    numbers: bank.series.map((s) => s.numero),
    themes: (Object.keys(themes) as Theme[]).filter((key) => active.has(key)),
  };
}

function pick<T>(items: T[]) {
  if (!items.length)
    throw new OralError(
      404,
      "Aucune question vérifiée disponible pour ce choix.",
    );
  return items[randomInt(items.length)];
}

export function startOral(
  input: Start,
  bank: Bank,
  reviews: { id: string }[] = [],
): OralState {
  const { mode, selection, numero, theme, notion } = input;
  if (
    (selection === "series") !== (numero !== undefined) ||
    (selection === "topic") !== (theme !== undefined) ||
    (selection !== "mistakes" && notion !== undefined)
  )
    throw new OralError(400, "Vérifie ton choix de série.");
  let row: Series;
  let chosen: readonly Step[] = steps;
  if (selection === "series") {
    const requested = oralNumber(numero!);
    const item = bank.series.find((s) => s.numero === requested);
    if (!item)
      throw new OralError(
        404,
        "Cette série n’est pas disponible pour l’instant. Choisis une autre série vérifiée.",
      );
    row = item;
  } else if (selection === "random") {
    row = pick(bank.series);
  } else {
    if (mode === "exam")
      throw new OralError(400, "L’examen blanc demande une série complète.");
    const candidates = new Map<string, { row: Series; step: Step }>();
    for (const s of bank.series) {
      for (const step of steps) {
        const id = itemId(s, step);
        const eligible =
          selection === "topic"
            ? topic(s, step) === theme
            : (!notion || id === notion) && reviews.some((i) => i.id === id);
        if (eligible) candidates.set(id, { row: s, step });
      }
    }
    const selected = pick([...candidates.values()]);
    row = selected.row;
    chosen = [selected.step];
  }
  return {
    version: edition,
    numero: row.numero,
    mode,
    selection,
    phase: "question",
    index: 0,
    entries: chosen.map((step) => ({
      step,
      itemId: itemId(row, step),
      hint: false,
      rephrase: false,
    })),
  };
}

export function restoreOral(data: unknown, bank: Bank) {
  const state = oralState.safeParse(data).data;
  const row = bank.series.find((s) => s.numero === state?.numero);
  if (
    !state ||
    !row ||
    state.version !== edition ||
    !state.entries[state.index] ||
    state.entries.some((e) => itemId(row, e.step) !== e.itemId)
  )
    throw new OralError(
      410,
      "Cette série a changé ou sa relecture est échue. Choisis une nouvelle série.",
    );
  return state;
}

export function material(bank: Bank, state: OralState, step: Step) {
  const row = bank.series.find((s) => s.numero === state.numero);
  const vehicle = bank.vehicule.find((v) => v.id === row?.vehiculeId);
  const aid = bank.secours.find((v) => v.id === row?.secoursId);
  if (!row || !vehicle || !aid)
    throw new OralError(410, "Cette série n’est plus disponible.");
  const card = step === "secours" ? aid : vehicle;
  const id = itemId(row, step);
  const expected = step === "verification" ? [vehicle.repere] : card.attendus;
  const question =
    step === "verification" ? vehicle.verification : card.question;
  const context = step === "securite" ? row.verification : undefined;
  const [rephrase, hint] = oralHelp[id] || [];
  return {
    question,
    context,
    type: row.type,
    source: card.sources,
    detail:
      step === "verification" && vehicle.id === "vi-17"
        ? vehicle.vigilance
        : undefined,
    expected,
    rephrase,
    hint,
    rule: rubric(id, expected),
  };
}

export function outcome(entry: Entry) {
  if (entry.rating === "known") return true;
  if (entry.rating === "review" || entry.kind === "unknown") return false;
  if (entry.rating === "different" || entry.rating === "uncertain") return null;
  return entry.verdict === "correct"
    ? true
    : entry.verdict === "incorrect" || entry.verdict === "incomplet"
      ? false
      : null;
}
export function needsRating(entry: Entry) {
  return (
    !entry.rating && (entry.kind === "mental" || entry.verdict === "incertain")
  );
}

function score(state: OralState) {
  const oralItems = state.entries.filter((e) => e.step !== "verification");
  const gesture = state.entries.find((e) => e.step === "verification");
  const open = oralItems.filter((e) => outcome(e) === null).length;
  const correct = oralItems.filter((e) => outcome(e) === true).length;
  const practice = gesture ? outcome(gesture) : null;
  return {
    correct,
    open,
    total: oralItems.length,
    gesture: gesture?.rating,
    estimate:
      oralItems.length === 2 && !open && practice !== null
        ? correct + Number(practice)
        : null,
  };
}

// No answers, results or sources cross the boundary until the associated
// correction. Even in exam mode all corrections are reconstructed on the server.
export function viewOral(
  id: string,
  revision: number,
  state: OralState,
  bank: Bank,
) {
  const { mode, phase, index, entries, selection } = state;
  const current = entries[index];
  const { step } = current;
  const q = material(bank, state, step);
  const inSeries = selection === "random" || selection === "series";
  const showHelp =
    phase === "question" && mode === "revision" && step !== "verification";
  const correction = (entry: Entry) => {
    const data = material(bank, state, entry.step);
    return {
      step: entry.step,
      question: data.question,
      context: data.context,
      expected: data.expected,
      source: data.source,
      detail: data.detail,
      minimum: data.rule.minimum,
      criteria: data.rule.criteria,
      kind: entry.kind,
      zone: entry.zone,
      zoneCorrect: entry.zone === undefined ? undefined : entry.zone === 3,
      verdict: entry.verdict,
      recognized: entry.recognized || [],
      missing: entry.missing || [],
      ranges: entry.ranges || [],
      rating: entry.rating,
      assisted: entry.hint || entry.rephrase,
      needsRating: needsRating(entry),
    };
  };
  return {
    id,
    revision,
    mode,
    step,
    phase,
    index,
    selection,
    numero: inSeries ? state.numero : undefined,
    total: entries.length,
    type: q.type,
    question: q.question,
    context: q.context,
    canHelp: showHelp,
    hint: showHelp && current.hint ? q.hint : undefined,
    rephrase: showHelp && current.rephrase ? q.rephrase : undefined,
    correction: phase === "correction" ? correction(current) : undefined,
    score: phase === "done" ? score(state) : undefined,
    scoringSource:
      phase === "done" && inSeries
        ? examen().reperes.find((r) => r.id === "exam-points-oral")?.sources[0]
        : undefined,
    // IDs for associated videos are only needed after the whole session.
    review:
      phase === "done"
        ? entries.map((entry) => ({
            ...correction(entry),
            itemId: entry.itemId,
          }))
        : undefined,
  };
}
export type OralView = ReturnType<typeof viewOral>;

export function checkMove(state: OralState, cmd: Move) {
  const e = state.entries[state.index];
  if (state.phase === "done" || cmd.step !== e.step)
    throw new OralError(409, "L’étape a changé. Recharge ta série.");
  if (state.phase === "question") {
    if (cmd.action === "answer") {
      if (
        cmd.zone !== undefined &&
        (e.itemId !== "geste-ve-02" || cmd.kind !== "mental" || cmd.answer)
      )
        throw new OralError(400, "Zone indisponible.");
      if (e.step === "verification" && cmd.kind !== "mental")
        throw new OralError(
          400,
          "Le geste se vérifie en voiture avec ton moniteur.",
        );
      if (
        (cmd.kind === "ai" && !cmd.answer) ||
        (cmd.kind === "unknown" && cmd.answer)
      )
        throw new OralError(400, "Vérifie ta réponse.");
      return;
    }
    if (
      (cmd.action === "hint" || cmd.action === "rephrase") &&
      state.mode === "revision" &&
      e.step !== "verification" &&
      !e[cmd.action]
    )
      return;
  } else {
    if (
      cmd.action === "rate" &&
      needsRating(e) &&
      (cmd.rating !== "different" || e.step === "verification") &&
      (cmd.rating !== "uncertain" || e.step !== "verification")
    )
      return;
    if (cmd.action === "next" && !needsRating(e)) return;
  }
  throw new OralError(409, "Cette action n’est pas disponible à cette étape.");
}

// The transition is shared by route and tests. The draft stays on the device.
export function moveOral(previous: OralState, cmd: Move, grade?: Evidence) {
  checkMove(previous, cmd);
  const state = structuredClone(previous);
  const e = state.entries[state.index];
  let recorded: Entry | undefined;
  if (cmd.action === "hint" || cmd.action === "rephrase") e[cmd.action] = true;
  if (cmd.action === "answer") {
    if (cmd.kind === "ai") {
      if (!grade)
        throw new OralError(503, "La correction IA est indisponible.");
      Object.assign(e, grade);
    }
    if (cmd.zone !== undefined) e.zone = cmd.zone;
    e.kind = cmd.kind;
    if (!needsRating(e)) recorded = e;
    if (state.mode === "exam" && state.index + 1 < state.entries.length)
      state.index++;
    else {
      if (state.mode === "exam") state.index = 0;
      state.phase = "correction";
    }
  }
  if (cmd.action === "rate") {
    e.rating = cmd.rating;
    recorded = e;
  }
  if (cmd.action === "next") {
    if (state.index + 1 === state.entries.length) state.phase = "done";
    else {
      state.index++;
      state.phase = state.mode === "exam" ? "correction" : "question";
    }
  }
  return { state, recorded };
}
