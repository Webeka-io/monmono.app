/** Serveur uniquement (Next Node, scripts et tests). Aucune entrée brute au client élève. */
import { createHash } from "node:crypto";
import { oralHelp } from "./oral-help";
import rawProgramme from "./data/programme.json";
import rawExamen from "./data/examen.json";
import rawOral from "./data/oral.json";
import provenance from "./data/provenance.json";
import rawManifest from "./editorial-manifest.json";
import {
  examenSchema,
  itemSchema,
  manifestSchema,
  oralSchema,
  programmeSchema,
  type Item,
  type Situation,
} from "./editorial-schema";
import { reviewed, notes } from "./editorial";
import { adaptSituation, practiceTip } from "./programme-cases";

export { provenance };
export type { Situation };
export const edition = "2.0.0";
const programmeComplet = programmeSchema.parse(rawProgramme);
const examenComplet = examenSchema.parse(rawExamen);
export const oralComplet = oralSchema.parse(rawOral);
const manifest = manifestSchema.parse(rawManifest);
if (
  provenance.version !== edition ||
  oralComplet.origine !== provenance.origine.banque
)
  throw Error("Édition ou origine incohérente");

export type Review = {
  kind: Item["kind"];
  id: string;
  title: string;
  status: "published" | "pending" | "expired" | "correction";
  checkedAt: string | null;
  expiresAt: string | null;
  reason: string;
  sources: string[];
  data: unknown;
  version: string;
  digest: string;
};
const items: Item[] = [];
for (const block of programmeComplet)
  for (const { variante, ...primary } of block.objectifs)
    for (const data of [primary, variante])
      items.push({ kind: "situation", data });
for (const data of oralComplet.series) items.push({ kind: "serie", data });
for (const data of oralComplet.vehicule) items.push({ kind: "vehicule", data });
for (const data of oralComplet.secours) items.push({ kind: "secours", data });
for (const data of examenComplet.manoeuvres) {
  if (
    !programmeComplet.some((b) =>
      b.objectifs.some((o) => o.id === data.objectifId),
    )
  )
    throw Error("Objectif inconnu " + data.id);
  items.push({ kind: "manoeuvre", data });
}
for (const data of examenComplet.reperes) items.push({ kind: "repere", data });

const law = new Set(["www.legifrance.gouv.fr", "www.service-public.gouv.fr"]);
const driving = new Set([
  ...law,
  "www.cetu.developpement-durable.gouv.fr",
  "www.securite-routiere.gouv.fr",
  "www.masecurite.interieur.gouv.fr",
  "agirpourlatransition.ademe.fr",
  "www.economie.gouv.fr",
]);
const help = new Set([
  ...law,
  "www.securite-civile.interieur.gouv.fr",
  "www.ameli.fr",
  "www.croix-rouge.fr",
]);
const models = new Set([
  "www.user-manual.renault.com",
  "www.volvocars.com",
  "www.renault.fr",
]);
const technical = new Set([
  "www.michelin.fr",
  "www.hella.com",
  "services.totalenergies.fr",
  "www.utac-otc.com",
]);
function purpose(kind: Item["kind"], source: string) {
  const u = new URL(source);
  if (u.protocol !== "https:" || u.port || u.username || u.password)
    return null;
  const h = u.hostname;
  if (kind === "situation" && source === provenance.origine.livret)
    return "Origine de l’objectif dans le livret B, annexe III";
  if (source === provenance.origine.epreuve)
    return "Texte complet de l’épreuve";
  if (kind === "serie")
    return source.split("#")[0] === provenance.origine.banque
      ? "Thème et renvoi DSR/BRPCE, copie de 2024"
      : null;
  if (law.has(h)) return "Texte ou fiche de l’administration";
  if ((kind === "secours" || kind === "situation") && help.has(h))
    return "Secourisme et alerte";
  if (kind === "vehicule" || kind === "situation") {
    if (driving.has(h)) return "Sécurité routière et prévention";
    if (models.has(h)) return "Notice constructeur, exemple propre au véhicule";
    if (technical.has(h)) return "Complément technique";
    if (
      h === "www.ornikar.com" &&
      kind === "vehicule" &&
      [
        "/code/cours/mecanique-vehicule/feux/catadioptre",
        "/code/cours/mecanique-vehicule/feux/recul",
      ].includes(u.pathname)
    )
      return "Complément pédagogique, fonction des feux";
  }
  return null;
}

// Relevé du PDF, y compris les rubriques qui commencent sur la page suivante.
const securityNext = new Set(["03", "11", "16", "24", "32", "45", "72", "83"]);
const aidNext = new Set([
  ...securityNext,
  "08",
  "13",
  "21",
  "29",
  "37",
  "42",
  "56",
  "61",
  "64",
  "67",
  "80",
  "88",
  "96",
]);
function location(n: string, part: "verification" | "securite" | "secours") {
  const row = oralComplet.series.find((s) => s.numero === n)!;
  const next =
    part === "secours"
      ? aidNext.has(n)
      : part === "securite" && securityNext.has(n);
  return { numero: n, page: row.page + Number(next) };
}
function pages(s: (typeof oralComplet.series)[number]) {
  return {
    origine: { numero: s.numero, page: s.page },
    verification: location(s.renvoi?.verification ?? s.numero, "verification"),
    securite: location(s.renvoi?.securite ?? s.numero, "securite"),
    secours: location(s.renvoi?.secours ?? s.numero, "secours"),
  };
}
function additions(data: Situation) {
  const variants = {
    manuelle: adaptSituation(data, "manual"),
    automatique: adaptSituation(data, "auto"),
    nonPrecisee: adaptSituation(data, ""),
  };
  return {
    ...practiceTip(data.id),
    adaptations: Object.values(variants).some((x) => x !== data)
      ? variants
      : undefined,
  };
}
function canonical(_key: string, value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return value;
  return Object.fromEntries(
    Object.entries(value).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
  );
}
function prepare(input: Item) {
  const item = itemSchema.parse(reviewed(input));
  const id =
    item.kind === "situation"
      ? item.data.exerciceId
      : item.kind === "serie"
        ? item.data.numero
        : item.data.id;
  const title =
    item.kind === "serie"
      ? item.data.verification +
        " · " +
        item.data.securite +
        " · " +
        item.data.secours
      : "titre" in item.data
        ? item.data.titre
        : item.data.question;
  const locations = item.kind === "serie" ? pages(item.data) : null;
  const sources =
    item.kind === "serie"
      ? Array.from(
          new Set(
            Object.values(locations!).map(
              (x) => oralComplet.origine + "#page=" + x.page,
            ),
          ),
        )
      : item.kind === "manoeuvre"
        ? [item.data.source]
        : item.data.sources;
  const references = sources.map((url) => ({
    url,
    usage: purpose(item.kind, url),
  }));
  const extra =
    item.kind === "situation"
      ? additions(item.data)
      : item.kind === "secours" || item.kind === "vehicule"
        ? { reformulation: oralHelp[id]?.[0], indice: oralHelp[id]?.[1] }
        : undefined;
  const note = notes[id];
  const digest = createHash("sha256")
    .update(
      JSON.stringify(
        { version: edition, item, locations, references, extra, note },
        canonical,
      ),
    )
    .digest("hex");
  const reviews = manifest.reviews.flatMap(({ checkedAt, approved }) =>
    approved[id] ? [{ checkedAt, digest: approved[id] }] : [],
  );
  const last = reviews.at(-1);
  const control = last
    ? {
        checkedAt: last.checkedAt,
        expiresAt: new Date(Date.parse(last.checkedAt) + 90 * 86400000)
          .toISOString()
          .slice(0, 10),
      }
    : null;
  const history = {
    relectures: reviews,
    version: edition,
    origine: "Kit Mon Mono V2, rédaction pédagogique",
    statutInitial: provenance.statut,
    modification: note,
  };
  return {
    item,
    id,
    control,
    approved: last?.digest === digest,
    digest,
    title,
    references,
    sources,
    note,
    data: {
      ...item.data,
      pages: locations ?? undefined,
      references,
      complements: extra,
      historique: history,
      original:
        JSON.stringify(item) !== JSON.stringify(input) ? input.data : undefined,
    },
  };
}
const entries = items.map(prepare);
if (new Set(entries.map((e) => e.id)).size !== entries.length)
  throw Error("Identifiant en double dans le catalogue V2");

function decision(
  entry: (typeof entries)[number],
  today: string,
): Pick<Review, "status" | "reason" | "checkedAt" | "expiresAt"> {
  const { id, note, references, item } = entry;
  const pending = {
    status: "pending",
    checkedAt: null,
    expiresAt: null,
  } as const;
  if (manifest.version !== edition)
    return { ...pending, reason: "Édition à relire." };
  if (manifest.held[id]) return { ...pending, ...manifest.held[id] };
  if (!entry.approved || !entry.control)
    return {
      ...pending,
      reason: entry.control
        ? "Contenu modifié depuis la relecture."
        : "Relecture documentaire requise.",
    };
  if (references.some((r) => !r.usage))
    return { ...pending, reason: "Source non admise pour cet usage." };
  if (today < entry.control.checkedAt)
    return { ...pending, reason: "Date de contrôle future." };
  const control = entry.control;
  if (today >= control.expiresAt)
    return {
      ...control,
      status: "expired",
      reason: "Contrôle de 90 jours échu.",
    };
  return {
    ...control,
    status: "published",
    reason:
      note ??
      (item.kind === "serie"
        ? "Trois correspondances vérifiées dans la copie d’avril 2024."
        : "Relecture documentaire Mon Mono. Aucun visa humain ou institutionnel."),
  };
}
// Recalcul au jour UTC de chaque lecture. Aucun cache inter-date.
function decisions(date: Date) {
  const today = date.toISOString().slice(0, 10);
  const map = new Map(entries.map((e) => [e.id, decision(e, today)]));
  function requireAll(id: string, required: string[]) {
    const d = map.get(id)!;
    if (d.status !== "published") return;
    const missing = required.filter((x) => map.get(x)?.status !== "published");
    if (missing.length)
      map.set(id, {
        ...d,
        status: "pending",
        reason: "Élément lié indisponible · " + missing.join(", "),
      });
  }
  for (const s of oralComplet.series)
    requireAll(s.numero, [s.vehiculeId, s.secoursId]);
  for (const b of programmeComplet)
    for (const obj of b.objectifs) {
      requireAll(obj.exerciceId, [obj.variante.exerciceId]);
      requireAll(obj.variante.exerciceId, [obj.exerciceId]);
    }
  for (const card of [...oralComplet.vehicule, ...oralComplet.secours]) {
    if (card.numeros.every((n) => map.get(n)?.status !== "published"))
      requireAll(card.id, card.numeros);
  }
  return map;
}
export function audit(date = new Date()): Review[] {
  const status = decisions(date);
  return structuredClone(
    entries.map(({ item, id, title, digest, sources, data }) => ({
      kind: item.kind,
      id,
      title,
      digest,
      version: edition,
      sources,
      data,
      ...status.get(id)!,
    })),
  );
}
function active(date: Date) {
  const status = decisions(date);
  return entries
    .filter((e) => status.get(e.id)?.status === "published")
    .map((e) => e.item);
}
export function programme(date = new Date()) {
  const cases = new Map(
    active(date)
      .filter((item) => item.kind === "situation")
      .map(({ data }) => [data.exerciceId, data]),
  );
  return structuredClone(
    programmeComplet.map(({ id, titre, objectifs }) => ({
      id,
      titre,
      objectifs: objectifs.flatMap((o) => {
        const first = cases.get(o.exerciceId),
          variante = cases.get(o.variante.exerciceId);
        return first && variante ? [{ ...first, variante }] : [];
      }),
    })),
  );
}
export function oral(date = new Date()) {
  const visible = active(date);
  const series = visible
    .filter((item) => item.kind === "serie")
    .map((item) => item.data);
  const numbers = new Set(series.map((s) => s.numero));
  function restrict<T extends { numeros: string[] }>(card: T) {
    return { ...card, numeros: card.numeros.filter((n) => numbers.has(n)) };
  }
  return structuredClone({
    banque: oralComplet.banque,
    origine: oralComplet.origine,
    prealable: oralComplet.prealable,
    mode: "Entraînement Mon Mono. Formulations pédagogiques originales.",
    series,
    vehicule: visible
      .filter((item) => item.kind === "vehicule")
      .map((item) => restrict(item.data)),
    secours: visible
      .filter((item) => item.kind === "secours")
      .map((item) => restrict(item.data)),
  });
}
export function examen(date = new Date()) {
  const visible = active(date);
  return structuredClone({
    manoeuvres: visible
      .filter((item) => item.kind === "manoeuvre")
      .map((item) => item.data),
    reperes: visible
      .filter((item) => item.kind === "repere")
      .map((item) => item.data),
  });
}
