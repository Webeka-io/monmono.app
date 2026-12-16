// Grading is server-side. The model may only align exact student excerpts
// with approved criteria. It never writes teaching text or certifies a gesture.
export type Verdict = "correct" | "incomplet" | "incorrect" | "incertain";
export type ModelGrade = {
  verdict: Verdict;
  recognized: { id: string; quote: string }[];
  missing: string[];
};
export type Evidence = {
  verdict: Verdict;
  recognized: string[];
  missing: string[];
  ranges?: { id: string; start: number; end: number }[];
};
type Rubric = { criteria: { id: string; text: string }[]; minimum: number };

// These are subdivisions of the published answer, not additional acceptable rules.
// In case of an editorial change, defer to the full revised text.
const groups: Record<string, { minimum: number; parts: RegExp[] }> = {
  "vi-19": {
    minimum: 2,
    parts: [
      /confort/i,
      /accès aux commandes/i,
      /lecture des instruments/i,
      /bonne position par rapport à l’airbag/i,
    ],
  },
  "vi-21": {
    minimum: 2,
    parts: [/débit de ventilation/i, /chauffage de l’air/i, /climatisation/i],
  },
  "ve-04": {
    minimum: 1,
    parts: [
      /notice du véhicule/i,
      /étiquette de portière/i,
      /trappe à carburant/i,
    ],
  },
  "ve-16": { minimum: 2, parts: [/brouillard/i, /chutes de neige/i] },
  "ve-24": {
    minimum: 1,
    parts: [
      /utiliser une seconde batterie compatible en parallèle selon la notice/i,
      /remplacer la batterie défaillante/i,
    ],
  },
};

export function rubric(itemId: string, expected: string[]): Rubric {
  const group = groups[itemId];
  const parts = group?.parts.flatMap(
    (re) => expected.join(" ").match(re)?.[0] ?? [],
  );
  const subdivided = group && parts && parts.length === group.parts.length;
  const texts = subdivided ? parts : expected;
  return {
    criteria: texts.map((text, i) => ({ text, id: itemId + "." + (i + 1) })),
    minimum: subdivided ? group.minimum : itemId === "ps-16" ? 1 : texts.length,
  };
}

function fold(input: string) {
  return input
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/œ/g, "oe")
    .replace(/’/g, "'")
    .replace(/\s+/gu, " ")
    .trim();
}
const negatives =
  /\b(?:pas|non|jamais|aucun\w*|ne|ni|sauf|inutile|sans|impossible|faux|n'|plutot que|au lieu de|contraire)\b/;
const doubts =
  /\b(?:peut etre|peut-etre|je crois|pas sur|j'hesite|je ne sais|ou alors|mais|enfin|quoique|plutot|ou bien)\b|\?/;
const forbiddenNumbers =
  /\b(?:deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze|treize|quatorze|quinze|seize|vingt|trente|quarante|cinquante|soixante|cent|mille|zero)\b|\d/;
const magnitude =
  /\b(?:minimum|moins|plus|sup[ée]rieur|inf[ée]rieur|maximum|strictement|exactement)\b|[<>]/;
const numberPatterns: Record<string, RegExp> = {
  "vi-17":
    /\b(?:0[,.]2|zero virgule deux)\s*(?:g(?:rammes?)?)\s*(?:d'alcool\s*)?(?:\/|par\s+)(?:l(?:itre)?)\b/,
  "ve-30": /\b(?:150|cent cinquante)\s*m(?:etres?)?\b/,
  "vi-53": /\b(?:5|cinq)\s+jours?\s+ouvres?\b/,
  "vi-39": /\b(?:10|dix)\s*ans?\b/,
  "ps-23": /\b(?:10|dix)\s*ans?\b/,
  "ps-13": /\b(?:30|trente)\s*m(?:etres?)?\b/,
};
function numbersAgree(id: string, s: string) {
  const match = numberPatterns[id];
  if (match) {
    const value = s.match(match);
    if (
      !value ||
      value.index === undefined ||
      /[.,+\-\d]$/.test(s.slice(0, value.index))
    )
      return false;
    const remainder = s
      .replace(match, "")
      .replace(id === "vi-17" ? /\b(?:zero|0) verre\b/ : /$/, "")
      .replace(/(?:au moins|ou plus|au minimum)/g, "");
    return (
      !magnitude.test(remainder) &&
      !forbiddenNumbers.test(remainder) &&
      !/\b(?:kilometres?|cm|litres?|mg|km|ouvrables?|calendaires?|air expire|heures?|minutes?|semaines?|mois|pour cent)\b|%/.test(
        remainder,
      )
    );
  }
  if (id === "vi-63" || id === "ve-38") {
    const monthly =
      /\b(?:(?:une|1) fois par mois|tous les mois|chaque mois|mensuel(?:le|lement)?)\b/;
    return (
      monthly.test(s) &&
      !forbiddenNumbers.test(s.replace(monthly, "")) &&
      !/semaine|annee/.test(s)
    );
  }
  if (id === "ps-10" || id === "ps-17") {
    const normalized = s
      .replace(/\bcent douze\b/g, "112")
      .replace(/\bquinze\b/g, "15")
      .replace(/\bdix[ -]huit\b/g, "18");
    return !forbiddenNumbers.test(
      normalized.replace(
        id === "ps-10" ? /\b(?:15|18|112)\b/g : /\b(?:15|112)\b/g,
        "",
      ),
    );
  }
  if (id === "ps-03") {
    const a = s.match(/\b(?:3|trois)\s+(?:cycles|sequences|signaux|fois)\b/);
    const b = s.match(/\b1\s*min(?:ute)?\s*41\s*s(?:econdes?)?\b/);
    const c = s.match(/\b5\s*s(?:econdes?)?\b/);
    const d = s.match(/\b30\s*s(?:econdes?)?\b/);
    if (!a || !b || !c || !d || (d.index ?? 0) < (b.index ?? 0)) return false;
    return !forbiddenNumbers.test(
      s
        .replace(a[0], "")
        .replace(b[0], "")
        .replace(c[0], "")
        .replace(d[0], "")
        .replace(/(?:2|deux) pauses/, ""),
    );
  }
  return !forbiddenNumbers.test(
    s.replace(/deux[ -]roues?|deux portes|deux personnes/g, ""),
  );
}

// Conservative extra checks when a single word, negation, or bad unit can reverse the meaning.
const anchors: Record<string, RegExp[][]> = {
  "vi-01": [
    [
      /ebloui|aveugl|gen(?:e|er|ant).*?(?:vue|visib|ceux|autres|conduct)|pleins? (?:les )?yeux/,
    ],
  ],
  "vi-03": [[/ebloui|aveugl|reflet|lumier/]],
  "vi-33": [[/frein/]],
  "vi-37": [[/desactiv|neutralis|couper|debranch|inacti|enlever|etein|off\b/]],
  "vi-19": [
    [/confort|aise/],
    [/command/],
    [/instrument|compteur|tableau de bord/],
    [/airbag/],
  ],
  "vi-21": [
    [/debit|vitesse|puissance|souffl/],
    [/chauff|temperatur|chaud/],
    [/clim/],
  ],
  "ve-04": [
    [/notice|manuel|carnet|livret/],
    [/portiere|porte|montant/],
    [/trappe|bouchon du reservoir/],
  ],
  "ve-16": [[/brouillard|brume/], [/neige/]],
  "ve-24": [
    [/batterie|cable/, /parallele|compatible|notice/],
    [/chang|remplac|neuve/],
  ],
  "ve-40": [[/contre[ -]?visite|majeure/]],
  "ps-16": [[/fixe|telephone|portable|temoin/], [/borne/]],
  "ps-22": [[/siren|saip|radio|media|television/], [/fr[ -]?alert/]],
  "ps-10": [
    [/\b(?:15|quinze)\b/, /samu|medical/],
    [/\b(?:18|dix[ -]huit)\b/, /pompier/],
    [/\b(?:112|cent douze)\b/, /europ/],
  ],
  "ps-01": [
    [
      /suraccident|autre (?:accident|choc)|second|nouvel accident|eviter|proteg/,
    ],
    [/signal|reper|indiq|balis|preven|alert|visib/],
  ],
};
function contradiction(itemId: string, s: string) {
  // Negative answers are expected on a few items. A disputed or more complex
  // negation is deliberately left to a guided comparison.
  const exception =
    itemId === "vi-41" || itemId === "ve-54" || itemId === "vi-61";
  if (exception)
    return (
      !/^(?:non\b|pas de\b)/.test(s) ||
      negatives.test(s.replace(/^(non|pas de)\b/, "")) ||
      /\boui\b/.test(s)
    );
  if (itemId === "ps-22") {
    s = s.replace(
      /sans (?:aucune )?application(?: a installer)?|sans appli\b|l'ancienne application saip n'est plus utilisee/g,
      "",
    );
    if (/appli|install|telecharg/.test(s)) return true;
  }
  if (itemId === "ps-01")
    s = s.replace(
      /sans (?:s'exposer|se mettre en danger)(?: soi-meme)?(?: ni s'avancer sur les voies)?/,
      "",
    );
  if (itemId === "vi-01" || itemId === "vi-03" || itemId === "vi-51")
    s = s.replace(
      /(?:^|pour |afin de |permet de )ne pas (?:les )?(?:eblouir|aveugler|gener)\b/,
      "",
    );
  if (itemId === "ve-16" && /pluie|averse/.test(s)) return true;
  if (
    itemId === "vi-01" &&
    /augmenter|\bpersonne\b|pour (?:les? )?(?:eblouir|aveugler)|il faut (?:les? )?(?:eblouir|aveugler)/.test(
      s,
    )
  )
    return true;
  return negatives.test(s);
}

export function validateGrade(
  itemId: string,
  answer: string,
  rubric: Rubric,
  grade: ModelGrade,
): Evidence {
  const recognized = grade.recognized.map((r) => r.id);
  const ids = rubric.criteria.map((c) => c.id);
  const all = [...recognized, ...grade.missing];
  const uncertain: Evidence = {
    verdict: "incertain",
    recognized: [],
    missing: [],
  };
  if (all.some((k) => !ids.includes(k)) || new Set(all).size !== all.length)
    return uncertain;
  if (grade.verdict === "incertain") return uncertain;
  const s = fold(answer);
  if (
    grade.verdict === "correct" &&
    (recognized.length < rubric.minimum || doubts.test(s))
  )
    return uncertain;
  if (
    (grade.verdict === "incorrect" && recognized.length) ||
    (grade.verdict === "incomplet" &&
      (!recognized.length || recognized.length >= rubric.minimum))
  )
    return uncertain;
  if (
    recognized.length &&
    (contradiction(itemId, s) || !numbersAgree(itemId, s))
  )
    return uncertain;
  for (const entry of grade.recognized) {
    const excerpt = fold(entry.quote);
    if (
      !excerpt ||
      !s.includes(excerpt) ||
      /\[(masque|personne)\]/.test(excerpt)
    )
      return uncertain;
    const required = anchors[itemId]?.[ids.indexOf(entry.id)];
    if (required?.some((rule) => !rule.test(excerpt))) return uncertain;
    // A long quote containing every number is not evidence that the services
    // are associated correctly. Ask the student to compare it instead.
    if (
      itemId === "ps-10" &&
      anchors[itemId].some(
        (rules) => rules !== required && rules.some((r) => r.test(excerpt)),
      )
    )
      return uncertain;
  }
  const missing =
    grade.verdict === "correct"
      ? []
      : ids.filter((id) => !recognized.includes(id));
  if (grade.verdict !== "correct" && missing.length !== grade.missing.length)
    return uncertain;
  // During an exam only offsets are saved. The original, editable answer
  // stays in browser memory and is discarded on leaving the page.
  const ranges = grade.recognized.flatMap(({ id, quote }) => {
    const start = answer.indexOf(quote);
    return start < 0 ? [] : [{ id, start, end: start + quote.length }];
  });
  return { verdict: grade.verdict, recognized, missing, ranges };
}
