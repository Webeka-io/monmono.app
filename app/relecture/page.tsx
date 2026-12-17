import { notFound } from "next/navigation";
import { Brand } from "@/components/Brand";
import { reviewerIds } from "@/app/auth/config";
import { identity } from "@/lib/server";
import type { Review } from "@/lib/v2/catalogue";
import styles from "./page.module.css";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Relecture pédagogique | Mon Mono",
  robots: { index: false, follow: false },
};

const categories = {
  situation: "Situations",
  serie: "Séries",
  vehicule: "Vérification et sécurité",
  secours: "Premiers secours",
  manoeuvre: "Manœuvres",
  repere: "Jour J",
} satisfies Record<Review["kind"], string>;
const states = {
  published: "Disponible",
  pending: "En attente",
  correction: "À corriger",
  expired: "Périmé",
} satisfies Record<Review["status"], string>;

const labels: Record<string, string> = {
  renvoi: "Renvoi partiel",
  attendus: "Éléments attendus",
  securite: "Sécurité routière",
  reponse: "Indice de la réponse (à partir de 0)",
  skillV1: "Passerelle vers le suivi initial",
  exerciceId: "Identifiant d’exercice",
  objectifId: "Objectif",
  avecMonMoniteur: "Avec le moniteur",
  autoEvaluation: "Autoévaluation",
  repere: "Repère",
  titre: "Titre",
  numero: "Numéro",
  verification: "Vérification",
  vehiculeId: "Fiche véhicule",
  secoursId: "Fiche secours",
  statutInitial: "Statut dans le kit",
  references: "Références par usage",
  original: "Version du kit avant modification",
};
function Detail({ value }: { value: unknown }) {
  if (value == null) return <>—</>;
  if (Array.isArray(value))
    return (
      <ol>
        {value.map((v, i) => (
          <li key={i}>
            <Detail value={v} />
          </li>
        ))}
      </ol>
    );
  if (typeof value === "object")
    return (
      <dl>
        {Object.entries(value)
          .filter(([, v]) => v !== undefined)
          .map(([k, v]) => (
            <div key={k}>
              <dt>
                {labels[k] ?? k.replace(/[A-Z]/g, (x) => " " + x.toLowerCase())}
              </dt>
              <dd>
                {(k === "vehiculeId" || k === "secoursId") &&
                typeof v === "string" ? (
                  <a href={"?fiche=" + encodeURIComponent(v)}>{v}</a>
                ) : (
                  <Detail value={v} />
                )}
              </dd>
            </div>
          ))}
      </dl>
    );
  if (typeof value === "string" && value.startsWith("https://"))
    return (
      <a href={value} rel="noreferrer" target="_blank">
        {value}
      </a>
    );
  return <>{String(value)}</>;
}

type Params = Promise<Record<string, string | string[] | undefined>>;
export default async function ReviewPage({
  searchParams,
}: {
  searchParams: Params;
}) {
  const ids = reviewerIds();
  if (!ids.length) notFound();
  const me = await identity();
  if (!me || !ids.includes(me.userId)) notFound();
  const { audit, edition, provenance, oralComplet } =
    await import("@/lib/v2/catalogue");
  const all = audit();
  const params = await searchParams;
  function field(name: string) {
    const value = params[name];
    return typeof value === "string" ? value.trim().slice(0, 100) : "";
  }
  const selected = field("fiche");
  const item = all.find((x) => x.id === selected);
  if (selected && !item) notFound();
  const serie =
    item?.kind === "serie"
      ? oralComplet.series.find((x) => x.numero === selected)
      : null;
  const linked = serie
    ? [serie.vehiculeId, serie.secoursId]
        .map((id) => all.find((r) => r.id === id))
        .filter((r): r is Review => !!r)
    : [];
  const query = field("q"),
    category = field("categorie"),
    status = field("statut");
  const rows = all.filter(
    (x) =>
      (!category || x.kind === category) &&
      (!status || x.status === status) &&
      (!query ||
        [x.id, x.title, x.reason]
          .join(" ")
          .toLowerCase()
          .includes(query.toLowerCase())),
  );
  const pages = Math.max(1, Math.ceil(rows.length / 12));
  const page = Math.min(pages, Math.max(1, parseInt(field("page"), 10) || 1));
  function link(page: number, fiche = "") {
    return (
      "?" +
      new URLSearchParams({
        q: query,
        categorie: category,
        statut: status,
        page: String(page),
        fiche,
      })
    );
  }
  return (
    <main className={"student standalone stack " + styles.reviewer}>
      <div className="row spread">
        <Brand />
        <a href="/app">Espace élève</a>
      </div>
      <div>
        <p className="eyebrow">Mon Mono · Édition {edition}</p>
        <h1>Relecture pédagogique</h1>
      </div>
      {item ? (
        <>
          <a href={link(page)}>← Revenir aux résultats</a>
          {[item, ...linked].map((row) => (
            <article key={row.id} className="panel stack">
              <p className="eyebrow">
                {categories[row.kind]} · {row.id}
              </p>
              <h2>{row.title}</h2>
              <p>
                <strong>{states[row.status]}</strong> · {row.reason}
              </p>
              <p>
                Contrôle documentaire du {row.checkedAt ?? "—"} · À revoir avant
                le {row.expiresAt ?? "—"} · Version {row.version}
              </p>
              <Detail value={row.data} />
              <details>
                <summary>Empreinte de la version</summary>
                <code>{row.digest}</code>
              </details>
            </article>
          ))}
        </>
      ) : (
        <>
          <p>
            {all.filter((x) => x.status === "published").length} éléments
            disponibles sur {all.length}. Le contrôle documentaire ne vaut pas
            validation par un moniteur ou une institution.
          </p>
          <details>
            <summary>Origine de l’édition et limites</summary>
            <Detail value={provenance} />
          </details>
          <form action="/relecture" className="panel stack">
            <label>
              Rechercher un titre, un numéro ou un motif
              <input
                type="search"
                name="q"
                maxLength={100}
                defaultValue={query}
              />
            </label>
            <div className="fields">
              {[
                ["categorie", "Catégorie", category, categories],
                ["statut", "État", status, states],
              ].map(([key, title, value, options]) => (
                <label key={String(key)}>
                  {String(title)}
                  <select name={String(key)} defaultValue={String(value)}>
                    <option value="">Tous</option>
                    {Object.entries(options).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            <button className="primary">Filtrer les fiches</button>
          </form>
          <h2>
            {rows.length} résultat{rows.length === 1 ? "" : "s"}
          </h2>
          {rows.slice((page - 1) * 12, page * 12).map((row) => (
            <a key={row.id} href={link(page, row.id)} className="panel stack">
              <small>
                {categories[row.kind]} · {row.id} · {states[row.status]}
              </small>
              <strong>{row.title}</strong>
            </a>
          ))}
          <nav className="row spread" aria-label="Pagination">
            {page > 1 && <a href={link(page - 1)}>Précédente</a>}
            <span>
              Page {page} sur {pages}
            </span>
            {page < pages && <a href={link(page + 1)}>Suivante</a>}
          </nav>
        </>
      )}
    </main>
  );
}
