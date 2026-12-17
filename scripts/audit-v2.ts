/** Audit local en lecture seule. Pas de téléchargement, de réponse élève ni de renouvellement automatique. */
import { z } from "zod";
import { audit, edition, type Review } from "../lib/v2/catalogue";

const args = process.argv.slice(2);
const dateArg = args.find((x) => x.startsWith("--date="))?.slice(7);
const id = args.find((x) => x.startsWith("--id="))?.slice(5);
const today = z.iso
  .date()
  .parse(dateArg ?? new Date().toISOString().slice(0, 10));
const rows = audit(new Date(today));
if (
  args.some((x) => !/^--(?:date=.+|id=.+|liste)$/.test(x)) ||
  (id && !rows.some((r) => r.id === id))
) {
  throw Error(
    "Usage · pnpm audit:v2 [--date=AAAA-MM-JJ] [--liste] [--id=IDENTIFIANT]",
  );
}
const categories: Record<Review["kind"], string> = {
  situation: "Situations",
  serie: "Séries",
  vehicule: "Véhicule",
  secours: "Secours",
  manoeuvre: "Manœuvres",
  repere: "Jour J",
};
const labels: Record<Review["status"], string> = {
  published: "disponible",
  pending: "en attente",
  correction: "à corriger",
  expired: "périmé",
};
function counts(group: Review[]) {
  return {
    importés: group.length,
    vérifiés: group.filter((x) => x.checkedAt && x.status !== "expired").length,
    publiés: group.filter((x) => x.status === "published").length,
    "en attente": group.filter((x) => x.status === "pending").length,
    "à corriger": group.filter((x) => x.status === "correction").length,
    périmés: group.filter((x) => x.status === "expired").length,
  };
}
console.log("Mon Mono", edition, "· audit documentaire au", today, "UTC");
console.table({
  ...Object.fromEntries(
    Object.entries(categories).map(([kind, label]) => [
      label,
      counts(rows.filter((row) => row.kind === kind)),
    ]),
  ),
  Total: counts(rows),
});
console.log(
  "Prochaine échéance",
  rows
    .flatMap((row) =>
      row.status === "published" && row.expiresAt ? [row.expiresAt] : [],
    )
    .sort()[0] ?? "aucune",
);
for (const r of rows) {
  if (id ? r.id !== id : !args.includes("--liste") && r.status === "published")
    continue;
  console.log(
    [
      categories[r.kind],
      r.id,
      labels[r.status],
      r.checkedAt || "—",
      r.expiresAt || "—",
      r.reason,
    ].join(" · "),
  );
  if (id) console.log("SHA-256", r.digest, "\n" + r.sources.join("\n"));
}
if (rows.some((r) => r.status !== "published")) process.exitCode = 1;
