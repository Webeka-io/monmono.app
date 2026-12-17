import { normalized } from "./content";

// Lightweight lexical check plus independent semantic check by Astra below.
function tokens(s: string) {
  const aliases: Record<string, string> = {
    auto: "voiture",
    vehicule: "voiture",
    vehicules: "voiture",
    voitures: "voiture",
    automobiles: "voiture",
    stationne: "gare",
    stationnees: "gare",
    stationnes: "gare",
    garees: "gare",
    gares: "gare",
    garee: "gare",
    deuxroues: "moto",
    motard: "moto",
    retroviseur: "retro",
    pietons: "pieton",
  };
  return new Set(
    normalized(s)
      .replace(/deux roues/g, "deuxroues")
      .split(" ")
      .filter(
        (w) =>
          w.length >= 4 &&
          ![
            "pour",
            "avec",
            "dans",
            "avant",
            "comment",
            "quel",
            "quelle",
            "quand",
            "apres",
            "cette",
          ].includes(w),
      )
      .map((w) => aliases[w] || w),
  );
}
export function similar(a: string, b: string) {
  if (!a || !b) return false;
  if (normalized(a) === normalized(b)) return true;
  const x = tokens(a),
    y = tokens(b);
  const hits = [...x].filter((w) => y.has(w)).length;
  return hits >= 2 && (2 * hits) / (x.size + y.size) >= 0.8;
}
