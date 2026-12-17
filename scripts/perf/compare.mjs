import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const scenarios = {
  public: "Page publique",
  media: "Premier média",
  home: "Accueil direct",
  paco: "Accueil → Paco",
  text: "Première réponse écrite simulée",
  audio: "Audio simulé disponible",
  progression: "Paco → Progression",
  return: "Progression → Accueil",
  back: "Retour arrière",
  reload: "Rechargement de Progression",
};
const accounts = {
  guest: "invité",
  fresh: "compte neuf",
  heavy: "historique volumineux",
};
const names = {
  ms: "délai",
  ttfb: "TTFB",
  fcp: "FCP",
  lcp: "LCP",
  cls: "CLS",
  bytes: "total transféré",
  js: "JavaScript",
  requests: "requêtes",
  longTasks: "tâches longues",
  blocking: "temps bloquant",
  anticipations: "requêtes anticipées",
  preloadBytes: "volume anticipé",
  errors: "erreurs",
};
const times = ["ms", "ttfb", "fcp", "lcp", "blocking"];
const loads = ["public", "home", "reload"];

function stats(rows, metric) {
  const values = rows
    .filter((r) => !r.failed)
    .map((r) => r[metric])
    .filter(Number.isFinite)
    .sort((a, b) => a - b);
  const n = values.length;
  if (!n) return { n };
  const median =
    (values[Math.floor((n - 1) / 2)] + values[Math.floor(n / 2)]) / 2;
  const rank = (p) => values[Math.ceil(p * n) - 1];
  return { n, median, q1: rank(0.25), p75: rank(0.75), max: values.at(-1) };
}

function lcpElements(rows) {
  const elements = new Map();
  for (const { failed, lcpElement } of rows) {
    if (
      failed ||
      !lcpElement ||
      !/^(?:[A-Za-z0-9]+|\/monmono\/[A-Za-z0-9_./-]+)$/.test(lcpElement)
    )
      continue;
    elements.set(lcpElement, (elements.get(lcpElement) ?? 0) + 1);
  }
  return (
    [...elements].map(([name, n]) => name + " × " + n).join(", ") ||
    "non mesuré"
  );
}

function target({ scenario, profile, cache }, metric, value) {
  if (profile !== "mobile") return;
  if (metric === "cls") return ["≤ 0,10", value <= 0.1];
  if (metric === "lcp" && scenario === "public")
    return ["< 1 500 ms", value < 1500];
  if (metric !== "ms") return;
  if (scenario === "home") return ["< 800 ms", value < 800];
  if (scenario === "paco" && cache === "warm")
    return [
      "< 200 et < 500 ms",
      value < 200,
      value < 500 ? "Paco atteint" : "Paco manqué",
    ];
  if (scenario === "paco") return ["< 500 ms", value < 500];
  if (cache === "warm" && ["progression", "return", "back"].includes(scenario))
    return ["< 200 ms", value < 200];
}

const fmt = (n, decimals = 1) =>
  Number.isFinite(n)
    ? n.toLocaleString("fr-FR", { maximumFractionDigits: decimals })
    : "non mesuré";
const header = [
  "| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |",
  "|---|---:|---:|---:|---:|---:|---:|---|---|",
];
const keys = ["environment", "profile", "cache", "account", "scenario"];

function group(rows) {
  const map = new Map();
  for (const row of rows) {
    if (
      !Object.hasOwn(scenarios, row.scenario) ||
      !Object.hasOwn(accounts, row.account) ||
      !["mobile", "desktop"].includes(row.profile) ||
      !["cold", "warm"].includes(row.cache) ||
      !/^[a-z0-9_-]+$/i.test(row.environment ?? "")
    )
      throw Error("Groupe de mesures inconnu");
    const id = keys.map((k) => row[k]).join("/");
    if (!map.has(id)) map.set(id, []);
    map.get(id).push(row);
  }
  return map;
}

export function compare(before, after) {
  const a = group(before),
    b = group(after);
  const ids = [...new Set([...a.keys(), ...b.keys()])].sort((a, b) =>
    a.replace("/mobile/", "/0/").localeCompare(b.replace("/mobile/", "/0/")),
  );
  const report = [
    "# Comparaison détaillée des parcours",
    "",
    "Les p75 de chaque ligne sont indépendants. La médiane est la moyenne des deux valeurs centrales pour un effectif pair. Les quartiles utilisent le rang supérieur (8ᵉ sur 10 pour le p75). Les verdicts utilisent les valeurs sans arrondi.",
    "",
    "N compte les valeurs valides de chaque métrique. Les échecs restent dans le bilan des essais. Un gain positif correspond à une baisse du p75. Le pourcentage vaut 100 × (avant − après) / avant et reste indéfini si la référence vaut zéro.",
    "",
    "Les objectifs concernent le mobile. Pour Paco à chaud, les deux seuils s’appliquent. Une alerte signale une hausse du p75 de plus de 10 % et 50 ms, une hausse de plus de 10 % du volume initial ou du JavaScript initial, une hausse du CLS (p75 ou maximum), du taux d’échec ou du nombre moyen d’erreurs par essai.",
    "",
  ];
  /** @type {{groups:number, regressions:Array<{id:string,metric:string,before:number,after:number,max?:number[]}>, missed:Array<{id:string,metric:string,after:number,goal:string}>, incomplete:Array<{id:string,metric:string}>}} */
  const summary = {
    groups: ids.length,
    regressions: [],
    missed: [],
    incomplete: [],
  };
  for (const [section, list] of Object.entries(
    Object.groupBy(ids, (id) => id.split("/").slice(0, 4).join("/")),
  )) {
    const [environment, profile, cache, account] = section.split("/");
    const main = [],
      detail = [],
      spread = [],
      quality = [],
      loadsDetail = [];
    list.sort(
      (x, y) =>
        Object.keys(scenarios).indexOf(x.split("/").at(-1)) -
        Object.keys(scenarios).indexOf(y.split("/").at(-1)),
    );
    for (const id of list) {
      const pair = [a.get(id) ?? [], b.get(id) ?? []];
      const row = pair[0][0] ?? pair[1][0];
      const label = scenarios[row.scenario];
      const full = loads.includes(row.scenario);
      if (full) {
        loadsDetail.push(
          `| ${label} · élément LCP | ${pair.map(lcpElements).join(" | ")} |`,
        );
        const types = new Set(
          pair.flat().flatMap((r) => Object.keys(r.types ?? {})),
        );
        for (const type of [...types].sort()) {
          if (!/^[a-zA-Z]+$/.test(type)) continue;
          const p75 = pair.map(
            (rows) =>
              stats(
                rows
                  .filter((r) => r.types)
                  .map((r) => ({ failed: r.failed, size: r.types[type] ?? 0 })),
                "size",
              ).p75,
          );
          loadsDetail.push(
            `| ${label} · ${type} (octets, p75) | ${p75.map((n) => fmt(n)).join(" | ")} |`,
          );
        }
      }
      const failures = pair.map((rows) => rows.filter((r) => r.failed).length);
      const errors = pair.map((rows) =>
        rows.some((r) => Number.isFinite(r.errors))
          ? rows.reduce((sum, r) => sum + (r.errors ?? 0), 0)
          : NaN,
      );
      for (const [metric, values] of [
        ["failures", failures],
        ["errors", errors],
      ]) {
        const [prev, next] = pair.map((rows, i) => values[i] / rows.length);
        if (next > prev)
          summary.regressions.push({ id, metric, before: prev, after: next });
      }
      const qualityEntry = pair
        .map((rows, i) => `${failures[i]}/${rows.length}`)
        .join(" → ");
      quality.push(
        `| ${label} | ${qualityEntry} | ${errors.map((n) => fmt(n)).join(" → ")} |`,
      );
      const metrics = Object.keys(names).filter(
        (m) =>
          m === "ms" ||
          (full && ["ttfb", "fcp", "lcp", "cls", "bytes", "js"].includes(m)) ||
          pair.some((rows) => rows.some((r) => Number.isFinite(r[m]))),
      );
      for (const metric of metrics) {
        const [x, y] = pair.map((rows) => stats(rows, metric));
        const measured = !!(x.n && y.n);
        const delta = x.p75 - y.p75;
        const percent = x.p75 ? (100 * delta) / x.p75 : NaN;
        const growth = -delta > 0.1 * x.p75;
        const alarm =
          (times.includes(metric) && growth && -delta > 50) ||
          (full && ["bytes", "js"].includes(metric) && growth) ||
          (metric === "cls" && (y.max > x.max || delta < 0));
        const [goal, ok, paco] = target(row, metric, y.p75) ?? ["—"];
        const verdict = [];
        if (!measured) {
          verdict.push("non mesuré");
          summary.incomplete.push({ id, metric });
        }
        if (goal !== "—" && y.n) {
          verdict.push(ok ? "atteinte" : "manquée");
          if (paco) verdict.push(paco);
          if (!ok) summary.missed.push({ id, metric, after: y.p75, goal });
        }
        if (alarm) {
          verdict.push("à répéter");
          summary.regressions.push({
            id,
            metric,
            before: x.p75,
            after: y.p75,
            ...(metric === "cls" ? { max: [x.max, y.max] } : {}),
          });
        }
        const unit = times.includes(metric)
          ? " (ms)"
          : ["bytes", "js", "preloadBytes"].includes(metric)
            ? " (octets)"
            : "";
        const title = `${label} · ${names[metric]}${unit}`;
        const format = (v) => fmt(v, metric === "cls" ? 5 : 1);
        const line = [
          title,
          `${x.n} / ${y.n}`,
          `${format(x.median)} / ${format(y.median)}`,
          format(x.p75),
          format(y.p75),
          format(delta),
          measured && !x.p75 ? "—" : fmt(percent),
          goal,
          verdict.join(", ") || "—",
        ];
        (["ms", "lcp", "cls"].includes(metric) ? main : detail).push(
          `| ${line.join(" | ")} |`,
        );
        const range = (s) =>
          s.n ? `${format(s.q1)} – ${format(s.p75)}` : "non mesuré";
        spread.push(`| ${title} | ${range(x)} | ${range(y)} |`);
      }
    }
    report.push(
      `## ${environment} · ${profile === "mobile" ? "mobile" : "ordinateur"} · cache ${cache === "cold" ? "vide" : "chaud"} · ${accounts[account]}`,
      "",
      "| Parcours | Échecs / essais avant → après | Erreurs avant → après |",
      "|---|---:|---:|",
      ...quality,
      "",
      ...header,
      ...main,
      "",
      "<details><summary>Autres métriques et dispersion</summary>",
      "",
      ...(loadsDetail.length
        ? [
            "| Chargement | Avant | Après |",
            "|---|---:|---:|",
            ...loadsDetail,
            "",
          ]
        : []),
      ...(detail.length ? [...header, ...detail, ""] : []),
      "| Parcours et métrique | p25 – p75 avant | p25 – p75 après |",
      "|---|---:|---:|",
      ...spread,
      "",
      "</details>",
      "",
    );
  }
  return { markdown: report.join("\n"), summary };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const [before, after, out] = process.argv.slice(2);
  if (!out)
    throw Error(
      "node scripts/perf/compare.mjs avant.jsonl apres.jsonl rapport.md",
    );
  const read = (file) =>
    readFileSync(file, "utf8")
      .split(/\r?\n/)
      .filter((s) => s.trim())
      .map((s) => JSON.parse(s));
  const { markdown, summary } = compare(read(before), read(after));
  writeFileSync(out, markdown);
  console.log(JSON.stringify(summary, null, 2));
}
