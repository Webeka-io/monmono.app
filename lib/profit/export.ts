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
