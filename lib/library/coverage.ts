/**
 * Editorial candidates only. This file may be imported by client components.
 * Never import the raw exercise bank, media, test renders or solutions here.
 * Only a match against the server's current student catalogue can open a link.
 */
export type CoverageKind =
  | "exercise"
  | "situation"
  | "serie"
  | "vehicule"
  | "secours"
  | "manoeuvre"
  | "repere";

type Candidates = { direct: number[]; related: number[] };
const links = new Map<string, Candidates>();
function add(
  kind: CoverageKind,
  id: string,
  direct: number[],
  related: number[] = [],
) {
  links.set(kind + "/" + id, { direct, related });
}

add("exercise", "examen", [], [7, 4]);
add("exercise", "chiffre", [30]);
add("exercise", "giratoire-decision", [14], [13]);
add("exercise", "giratoire-regard", [13], [14]);
add("exercise", "angles-morts", [11], [4]);
add("exercise", "anticiper-ballon", [12]);
add("exercise", "creneau", [15]);
add("exercise", "stress", [], [28, 29]);
add("exercise", "preparer-examen", [], [30]);
add("exercise", "premiere-lecon", [1]);
add("exercise", "demarrage-manuel", [3], [2]);

// Each situation and variant has its own objective. No fallback to a
// group-wide video, even if the primary item has a good match.
function situation(
  objective: string,
  n: 1 | 2,
  direct: number[],
  related: number[] = [],
) {
  const key = "mm-" + objective.toLowerCase().replace(".", "-") + "-s" + n;
  add("situation", key, direct, related);
}
situation("C1.2", 1, [1]);
situation("C1.2", 2, [], [11]); // checking a blind spot before opening a door
situation("C1.3", 1, [5]);
situation("C1.3", 2, [], [5]);
situation("C1.4", 1, [2, 6], [3, 7]);
situation("C1.5", 1, [7]);
situation("C1.5", 2, [], [25]);
situation("C1.6", 1, [6]);
situation("C1.6", 2, [], [6]);
situation("C1.7", 1, [], [5]);
situation("C1.7", 2, [], [5]);
situation("C1.8", 1, [11]);
situation("C1.9", 1, [4]);
situation("C1.9", 2, [], [15, 4]);
situation("C2.1", 1, [], [12, 10]);
situation("C2.2", 1, [16], [24]);
situation("C2.2", 2, [16]);
situation("C2.3", 1, [], [12, 10]);
situation("C2.4", 1, [], [11]); // original public right-turn scene below
situation("C2.4", 2, [], [19, 5]);
situation("C2.5", 1, [], [8, 9]);
situation("C2.5", 2, [8]);
situation("C2.6", 1, [14, 13]);
situation("C2.6", 2, [], [14, 13]);
situation("C2.7", 1, [15]);
situation("C3.1", 1, [23]);
situation("C3.1", 2, [], [23]);
situation("C3.2", 1, [], [20]);
situation("C3.4", 1, [10]);
situation("C3.4", 2, [], [10]);
situation("C3.5", 1, [17]);
situation("C3.5", 2, [18]);
situation("C3.6", 1, [], [11, 23]);
situation("C3.7", 1, [11]);
situation("C3.7", 2, [11]);
situation("C3.8", 1, [21], [23]);
situation("C3.8", 2, [], [21]);
situation("C4.1", 1, [18, 24]);
situation("C4.1", 2, [27]);
situation("C4.2", 1, [26]);
situation("C4.2", 2, [], [26]);
situation("C4.3", 1, [], [26]);
situation("C4.5", 1, [], [24]);
situation("C4.7", 1, [25]);

add("manoeuvre", "freinage", [7]);
add("manoeuvre", "recul-droit", [4]);
add("manoeuvre", "recul-courbe", [], [15, 4]);
add("manoeuvre", "creneau", [15]);
add("manoeuvre", "bataille", [], [4]);
add("repere", "exam-autonomie", [27], [29]);
add("repere", "exam-manoeuvres", [], [7, 4, 15]);
add("repere", "exam-resultat", [30]);
add("repere", "exam-bilan", [], [30]);

// An aid to understanding the risk is not a demonstration of the gesture.
// A series may refer to a card with a different number. Inventory tests
// compare every alias with the actual series-to-card relations.
const oralLinks: [string, number, string[], boolean][] = [
  ["vi-05", 21, ["05", "69"], false],
  ["ve-10", 21, ["10"], false],
  ["vi-19", 1, ["19"], true],
  ["ve-28", 22, ["28"], false],
  ["ve-32", 21, ["32", "84"], false],
  ["vi-45", 1, ["45"], false],
  ["ve-50", 21, ["50"], false],
  ["ve-66", 21, ["66", "00"], false],
];
for (const [card, episode, series, gesture] of oralLinks) {
  add("vehicule", card, [], [episode]);
  if (gesture) add("vehicule", "geste-" + card, [], [episode]);
  for (const number of series) add("serie", number, [], [episode]);
}

function candidates(kind: CoverageKind, id: string) {
  if (kind === "situation" && /^C[1-4]\.[1-9]$/.test(id)) {
    const prefix = "mm-" + id.toLowerCase().replace(".", "-") + "-s";
    const primary = links.get("situation/" + prefix + "1"),
      variant = links.get("situation/" + prefix + "2");
    return {
      direct: [...(primary?.direct ?? []), ...(variant?.direct ?? [])],
      related: [...(primary?.related ?? []), ...(variant?.related ?? [])],
    };
  }
  return links.get(kind + "/" + id);
}

export function coverageExercise(
  kind: CoverageKind,
  id: string,
): "cycliste" | undefined {
  if (
    (kind === "exercise" && id === "cycliste") ||
    (kind === "situation" && (id === "mm-c2-4-s1" || id === "C2.4"))
  )
    return "cycliste";
}

export function coverageLevel(kind: CoverageKind, id: string) {
  if (coverageExercise(kind, id)) return "embedded" as const;
  const item = candidates(kind, id);
  if (item?.direct.length) return "direct" as const;
  if (item?.related.length) return "related" as const;
  return "missing" as const;
}

export function coverageTargets(
  kind: CoverageKind,
  id: string,
): readonly string[] {
  const item = candidates(kind, id);
  if (!item) return [];
  return [...new Set([...item.direct, ...item.related])].map(
    (n) => "paco-app-" + String(n).padStart(2, "0"),
  );
}

// Pass only the cards already authorized and published for this account.
// Return that card, never a speculative ID or URL from a production brief.
export function coveredVideo<T extends { id: string }>(
  kind: CoverageKind,
  id: string,
  videos: readonly T[],
): T | undefined {
  for (const target of coverageTargets(kind, id)) {
    const card = videos.find(
      (v) =>
        v.id === target &&
        !("test_only" in v && v.test_only) &&
        !("testOnly" in v && v.testOnly) &&
        !("status" in v && v.status !== "published"),
    );
    if (card) return card;
  }
}
