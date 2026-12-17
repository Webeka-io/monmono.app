import { periods, type LearnerQuery } from "./calendar";
import type { LearnerReport } from "./learners";
import type { Dashboard } from "./dashboard";
import type { Evidence } from "./contracts";
export const labels: Record<Evidence, string> = {
  actual: "Réel",
  estimated: "Estimé",
  incomplete: "Incomplet",
};
function cell(value: string) {
  const clean = value.replace(/[\u0000-\u001f\u007f]/g, " ").trim();
  return (
    '"' +
    (/^[=+\-@＝＋－＠]/.test(clean) ? "'" : "") +
    clean.replaceAll('"', '""') +
    '"'
  );
}
function euro(micros: number | null) {
  if (micros === null || !Number.isSafeInteger(micros)) return "";
  return (
    (micros < 0 ? "-" : "") +
    Math.trunc(Math.abs(micros) / 1000000) +
    "," +
    String(Math.abs(micros) % 1000000).padStart(6, "0")
  );
}
// Raw signed numbers are built only from integers. Every text cell is escaped,
// including incoming source descriptions and full-width formula characters.
export function exportCSV(d: Dashboard) {
  const rows = [
    [
      "Environnement",
      "Début Paris",
      "Fin Paris",
      "Date extraction UTC",
      "Offre",
      "Canal",
      "Poste",
      "Rôle",
      "Source",
      "État",
      "EUR",
      "EUR précédents",
      "Variation EUR",
    ]
      .map(cell)
      .join(";"),
  ];
  for (const row of d.current.lines) {
    const before =
      d.previous.lines.find((x) => x.key === row.key)?.amount ?? null;
    rows.push(
      [
        ...[
          d.mode === "test" ? "Test" : "Réel",
          d.window.from,
          d.window.to,
          d.updatedAt,
          d.input.offer ?? "Toutes",
          d.input.channel ?? "Tous",
          row.label,
          row.info ? "Information" : "Calcul",
          row.source,
          labels[row.state],
        ].map(cell),
        euro(row.amount),
        euro(before),
        euro(
          row.amount === null || before === null ? null : row.amount - before,
        ),
      ].join(";"),
    );
  }
  return "\uFEFF" + rows.join("\r\n") + "\r\n";
}

// Separate CSV contract. Do not mix individual contributions with the
// existing summary or include transaction identifiers in a downloadable file.
export function exportLearnerCSV(data: LearnerReport, query: LearnerQuery) {
  const { from, to } = periods(query, new Date(data.updatedAt));
  const rows = [
    [
      "Environnement",
      "Début Paris",
      "Fin Paris",
      "Extraction UTC",
      "Couverture IA UTC",
      "Dernier rapprochement UTC",
      "Offre filtrée",
      "Canal",
      "Accès filtré",
      "Parcours",
      "Modèle",
      "Filtre de coût",
      "Référence",
      "Accès",
      "Formules",
      "État des données",
      "Tentatives",
      "Sans prix complet",
      "Questions",
      "Débriefs",
      "Corrections orales",
      "Dictées",
      "Tours vocaux",
      "Durée des sessions vocales en secondes",
      "Échecs facturés confirmés",
      "Tentatives BYOK",
      "IA confirmée EUR",
      "IA estimée retenue EUR",
      "Réservations hors coût EUR",
      "IA connue filtrée EUR",
      "IA de la marge EUR",
      "Revenu HT EUR",
      "Frais de paiement et Billing EUR",
      "Autres coûts directs EUR",
      "Marge EUR",
      "Taux de marge %",
    ]
      .map(cell)
      .join(";"),
  ];
  const selected = data.unassigned
    ? [...data.rows, data.unassigned]
    : data.rows;
  for (const r of selected)
    rows.push(
      [
        ...[
          data.mode === "test" ? "Test" : "Réel",
          from,
          to,
          data.updatedAt,
          data.costCoverageStart ?? "",
          data.lastReconciliation ?? "",
          query.offer ?? "",
          query.channel ?? "",
          query.tier ?? "",
          query.feature ?? "",
          query.model ?? "",
          query.state ?? "",
          r.reference,
          r.tiers.join(" / "),
          r.offers.join(" / "),
          labels[r.state],
        ].map(cell),
        r.attempts,
        r.missing,
        r.volumes?.chat,
        r.volumes?.analysis,
        r.volumes?.oral,
        r.volumes?.transcribe,
        r.volumes?.voice,
        r.volumes?.seconds,
        r.volumes?.billedFailures,
        r.volumes?.byok,
        ...[
          r.confirmed,
          r.estimated,
          r.pending,
          r.cost,
          r.amountForMargin,
          r.revenue,
          r.fees,
          r.direct,
          r.margin,
        ].map(euro),
        r.rate !== null && Number.isFinite(r.rate)
          ? r.rate.toFixed(2).replace(".", ",")
          : "",
      ].join(";"),
    );
  return "\uFEFF" + rows.join("\r\n") + "\r\n";
}
