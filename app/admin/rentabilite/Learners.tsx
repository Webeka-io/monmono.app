import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronRight,
  CircleCheck,
  TriangleAlert,
  Download,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import type { Dashboard } from "@/lib/profit/dashboard";
import type {
  LearnerReport,
  LearnerRow,
  LearnerSort,
  Tier,
} from "@/lib/profit/learners";
import { date, money, pct, unit } from "./Overview";
import {
  access,
  Badge,
  endpoint,
  features,
  formula,
  Pager,
  readAdmin,
  states,
  Unavailable,
  useReport,
  type Session,
} from "./learner-ui";
import { ReplyUsage } from "./ReplyUsage";
import { Reconcile } from "./Gateway";
import LearnerDetail from "./LearnerDetail";
import s from "./panel.module.css";
import a from "./learners.module.css";

type Props = Session & {
  data: Dashboard;
  query: string;
  filters: string;
  pending: boolean;
  apply: (next: string) => void;
  reload: () => void;
};

const columns: Record<LearnerSort, string> = {
  reference: "Référence",
  revenue: "Revenu HT",
  cost: "Coût IA",
  fees: "Frais variables",
  margin: "Marge",
  rate: "Taux",
};
const measures = {
  cost: "Coût IA retenu",
  confirmed: "Confirmé",
  estimated: "Estimé",
  pending: "Réservé en attente",
};

function Criteria({
  params,
  models,
  set,
}: {
  params: URLSearchParams;
  models: string[];
  set: (updates: Record<string, string>) => void;
}) {
  const criteria = [
    ["tier", "Accès", access],
    ["feature", "Parcours", features],
    [
      "model",
      "Modèle",
      Object.fromEntries(
        [...models, params.get("model") || ""]
          .filter(Boolean)
          .map((m) => [m, m]),
      ),
    ],
    ["state", "État du coût", states],
  ] as const;
  const applied = Object.fromEntries(
    [...criteria.map(([name]) => name), "search"].map((name) => [
      name,
      params.get(name) || "",
    ]),
  );
  const selected = Object.values(applied).filter(Boolean).length;
  return (
    <details className={a.filter} open={selected > 0}>
      <summary>
        <SlidersHorizontal size={16} aria-hidden /> Filtres IA
        {selected ? " · " + selected : " et recherche par référence"}
      </summary>
      <form
        className={s.form}
        key={JSON.stringify(applied)}
        onSubmit={(event) => {
          event.preventDefault();
          const values = new FormData(event.currentTarget);
          set(
            Object.fromEntries(
              Object.keys(applied).map((name) => [
                name,
                String(values.get(name) || "").trim(),
              ]),
            ),
          );
        }}
      >
        {criteria.map(([name, label, choices]) => (
          <label key={name}>
            {label}
            <select name={name} defaultValue={applied[name]}>
              <option value="">Tous</option>
              {Object.entries(choices).map(([id, text]) => (
                <option key={id} value={id}>
                  {text}
                </option>
              ))}
            </select>
          </label>
        ))}
        <label>
          Référence élève
          <input
            type="search"
            autoComplete="off"
            name="search"
            maxLength={19}
            pattern="([Mm][Mm]-)?[A-Fa-f0-9]{1,16}|SANS-COMPTE"
            title="Référence MM- suivie de 1 à 16 chiffres ou lettres A à F, ou SANS-COMPTE"
            defaultValue={applied.search}
          />
        </label>
        <div className={s.controls + " " + s.wide}>
          <button className={s.action} type="submit">
            <Search size={16} aria-hidden /> Filtrer
          </button>
          <button
            className={s.outline}
            type="reset"
            onClick={() =>
              set(
                Object.fromEntries(
                  Object.keys(applied).map((name) => [name, ""]),
                ),
              )
            }
          >
            Effacer les filtres IA
          </button>
        </div>
      </form>
    </details>
  );
}

const tiers = Object.keys(access) as Tier[];
function Summary({
  report,
  dashboard,
}: {
  report: LearnerReport;
  dashboard: Dashboard;
}) {
  const {
    current: r,
    previous,
    lastReconciliation,
    costCoverageStart,
  } = report;
  const highest = Math.max(1, ...tiers.map((t) => r.byTier[t].cost ?? 0));
  return (
    <>
      <div className={s.status}>
        <span>
          Du {date(dashboard.window.current.start)} au{" "}
          {date(dashboard.window.current.end, true)} ·{" "}
          {dashboard.window.partial ? "en cours" : "fin exclue"}
        </span>
        <span>
          Comparaison du {date(dashboard.window.previous.start)} au{" "}
          {date(
            new Date(
              Date.parse(dashboard.window.previous.end) - 1,
            ).toISOString(),
          )}
        </span>
      </div>
      <section className={s.hero} aria-label="Coûts IA de la sélection">
        <dl className={s.metrics}>
          {(Object.keys(measures) as (keyof typeof measures)[]).map((k) => (
            <div key={k}>
              <dt>
                {k === "cost" && r.state === "incomplete"
                  ? "Coût IA connu"
                  : measures[k]}
              </dt>
              <dd>{money(r[k])}</dd>
              <small>
                Précédent · {money(previous[k])}
                {previous.state === "incomplete" && " (partiel)"}
              </small>
            </div>
          ))}
        </dl>
        <div className={s.advice}>
          {r.state === "incomplete" ? (
            <TriangleAlert size={20} aria-hidden />
          ) : (
            <CircleCheck size={20} aria-hidden />
          )}
          <strong>
            {r.missing
              ? unit(r.missing) +
                (r.missing > 1 ? " dépenses" : " dépense") +
                " sans prix complet"
              : r.state === "incomplete"
                ? "Couverture des coûts incomplète"
                : r.attempts
                  ? "Aucune dépense sans prix"
                  : "Aucune tentative sur la période"}
          </strong>
          <span>
            Dernier rapprochement ·{" "}
            {lastReconciliation
              ? date(lastReconciliation, true)
              : "aucun relevé"}
          </span>
        </div>
      </section>
      {!!report.warnings.length && (
        <div role="status" className={s.warning}>
          {report.warnings.map((w) => (
            <p key={w}>{w}</p>
          ))}
        </div>
      )}
      <div className={a.cards}>
        <section className={s.block}>
          <h2>Coût par compte</h2>
          <p>
            <b>{unit(r.active)}</b>{" "}
            {r.active === 1 ? "élève actif" : "élèves actifs"} sur la période ·{" "}
            <b>{unit(r.users)}</b>{" "}
            {r.users === 1 ? "utilisateur" : "utilisateurs"} de l’IA dans la
            sélection
          </p>
          <dl className={a.numbers}>
            {(
              [
                ["Moyenne", r.mean],
                ["Médiane", r.median],
                ["95ᵉ percentile", r.p95],
              ] as const
            ).map(([label, amount]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{money(amount)}</dd>
              </div>
            ))}
          </dl>
          <p className={s.note}>
            Cumuls complets sur {unit(r.sample)} des {unit(r.users)} comptes
            ayant utilisé l’IA. Les réservations restent séparées du coût
            retenu.
          </p>
        </section>
        <section className={s.block}>
          <h2>Accès au moment de l’appel</h2>
          <dl className={a.bars}>
            {tiers.map((t) => {
              const row = r.byTier[t];
              return (
                <div key={t}>
                  <dt>{access[t]}</dt>
                  <dd>
                    <span aria-hidden>
                      <i
                        style={{
                          width: ((row.cost ?? 0) * 100) / highest + "%",
                        }}
                      />
                    </span>
                    {money(row.cost)}
                    {row.state === "incomplete" && " · partiel"}
                  </dd>
                </div>
              );
            })}
          </dl>
          <p className={s.note}>
            Coûts suivis{" "}
            {costCoverageStart
              ? "depuis le " + date(costCoverageStart, true)
              : "sur une période de couverture inconnue"}
            .
          </p>
        </section>
      </div>
    </>
  );
}

function Line({ row, open }: { row: LearnerRow; open: () => void }) {
  const orphan = row.reference === "SANS-COMPTE";
  const fees =
    row.fees !== null && row.direct !== null ? row.fees + row.direct : null;
  return (
    <tr data-orphan={orphan}>
      <th scope="row">
        <button type="button" aria-haspopup="dialog" onClick={open}>
          {orphan ? "Sans compte attribué" : row.reference}
          <ChevronRight size={16} aria-hidden />
        </button>
      </th>
      <td>
        {formula(row)}
        {row.tiers.includes("premium") && !row.attempts && " · Sans usage IA"}
      </td>
      <td className={a.secondary}>{money(row.revenue)}</td>
      <td data-label="Coût IA">
        <b>{money(row.cost)}</b>
      </td>
      <td className={a.secondary}>{money(orphan ? row.direct : fees)}</td>
      <td data-label="Marge">{money(row.margin)}</td>
      <td className={a.secondary}>{pct(row.rate)}</td>
      <td data-label="Données">
        <Badge state={row.state} />
      </td>
    </tr>
  );
}

function Bridge({ report: { bridge: b } }: { report: LearnerReport }) {
  const rows = [
    ["Marge des élèves sélectionnés", b.learners],
    ["Marge des autres comptes", b.excluded],
    ["IA sans compte", b.unassignedAI, true],
    ["Autres coûts directs sans compte", b.unassignedDirect, true],
    ["Marge contributive globale", b.margin],
    ["Charges communes, dont Studio", b.common, true],
    ["Résultat de gestion", b.result],
  ] as const;
  return (
    <section className={s.block}>
      <h2>De la marge élève au résultat</h2>
      <p className={s.note}>
        Toutes les pages sont incluses. L’offre et le canal délimitent le
        périmètre global. Les coûts communs restent hors des comptes.
      </p>
      <dl className={s.list + " " + a.bridge}>
        {rows.map(([name, value, subtract]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{money(subtract && value ? -value : value, true)}</dd>
          </div>
        ))}
      </dl>
      <p className={s.note}>
        Un tiret indique une valeur inconnue ou sans objet. Une estimation rend
        la marge provisoire.
      </p>
    </section>
  );
}

function Export({
  query,
  session,
  disabled,
}: {
  query: string;
  session: Session;
  disabled: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  async function download() {
    setBusy(true);
    setFailed(false);
    try {
      const response = await readAdmin(
        endpoint + query + "&format=csv",
        session,
      );
      if (!response.headers.get("content-type")?.startsWith("text/csv"))
        throw Error();
      const link = document.createElement("a");
      link.href = URL.createObjectURL(await response.blob());
      link.download = "monmono-ia-eleves.csv";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 5000);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div>
      <button
        className={s.outline}
        type="button"
        disabled={busy || disabled}
        onClick={download}
      >
        <Download size={16} aria-hidden />{" "}
        {busy ? "Export en cours…" : "Export CSV filtré"}
      </button>
      {failed && (
        <p role="alert" className={s.warning}>
          Export indisponible. Actualisez le rapport.
        </p>
      )}
    </div>
  );
}

export default function Learners({
  data,
  query,
  filters,
  apply,
  reload,
  pending,
  ...session
}: Props) {
  const [detail, open] = useState("");
  const [aged, setAged] = useState("");
  const search = [query, filters].filter(Boolean).join("&");
  const {
    data: report,
    error,
    retry,
  } = useReport<LearnerReport>(search, data.updatedAt, session);
  const params = new URLSearchParams(filters);
  const sort = params.get("sort") || "cost";
  const ascending = params.get("order") === "asc";
  const stale = report && aged === report.updatedAt;
  const results = useRef<HTMLHeadingElement>(null);
  const refocus = useRef(false);
  useEffect(() => {
    if (!report) return;
    if (refocus.current) results.current?.focus();
    refocus.current = false;
    const id = setTimeout(() => setAged(report.updatedAt), 15 * 60 * 1000);
    return () => clearTimeout(id);
  }, [report]);
  function set(updates: Record<string, string>, focus = false) {
    const next = new URLSearchParams(filters);
    next.delete("page");
    for (const [k, v] of Object.entries(updates)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    refocus.current = focus;
    apply(next.toString());
  }
  function order(key: string) {
    set(
      { sort: key, order: sort === key && !ascending ? "asc" : "desc" },
      true,
    );
  }
  function header(key: LearnerSort) {
    const Icon = sort !== key ? ArrowUpDown : ascending ? ArrowUp : ArrowDown;
    return (
      <th
        scope="col"
        className={
          ["revenue", "fees", "rate"].includes(key) ? a.secondary : undefined
        }
        aria-sort={
          sort === key ? (ascending ? "ascending" : "descending") : undefined
        }
      >
        <span className={a.mobileHeader}>{columns[key]}</span>
        <button type="button" onClick={() => order(key)}>
          {columns[key]} <Icon size={13} aria-hidden />
        </button>
      </th>
    );
  }
  return (
    <>
      <Criteria params={params} models={report?.models ?? []} set={set} />
      {!report ? (
        <Unavailable error={error} retry={retry} />
      ) : (
        <>
          {(stale || pending) && (
            <p role="status" className={s.warning}>
              Relevé du {date(report.updatedAt, true)}. Actualisez avant de
              l’utiliser.
            </p>
          )}
          <Summary report={report} dashboard={data} />
          <ReplyUsage
            key={session.userId + data.updatedAt}
            session={session}
            from={data.window.from}
            to={data.window.to}
          />
          <section className={s.block}>
            <div className={s.title}>
              <h2 ref={results} tabIndex={-1}>
                Marge par élève · {unit(report.total)}
              </h2>
              <Export
                session={session}
                query={search}
                disabled={pending || !!stale}
              />
            </div>
            <p className={s.note}>
              Les frais variables incluent Stripe, Billing et les autres coûts
              directs. La marge déduit toute l’IA de l’élève sur la période,
              même avec un filtre IA. Ouvrez une ligne pour le détail.
            </p>
            {!!report.total && (
              <div className={a.mobileSort}>
                <label>
                  Trier par
                  <select
                    value={sort}
                    onChange={(event) => order(event.target.value)}
                  >
                    {Object.entries(columns).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  className={s.outline}
                  onClick={() => order(sort)}
                >
                  {ascending ? "Croissant" : "Décroissant"}
                </button>
              </div>
            )}
            {!report.rows.length && (
              <p role="status">Aucun élève pour ces filtres.</p>
            )}
            {(!!report.rows.length || report.unassigned) && (
              <table className={a.accounts}>
                <thead>
                  <tr>
                    {header("reference")}
                    <th scope="col">Formule</th>
                    {header("revenue")}
                    {header("cost")}
                    {header("fees")}
                    {header("margin")}
                    {header("rate")}
                    <th scope="col">Données</th>
                  </tr>
                </thead>
                <tbody>
                  {report.rows.map((row) => (
                    <Line
                      key={row.reference}
                      row={row}
                      open={() => open(row.reference)}
                    />
                  ))}
                  {report.unassigned && (
                    <Line
                      row={report.unassigned}
                      open={() => open("SANS-COMPTE")}
                    />
                  )}
                </tbody>
              </table>
            )}
            <Pager
              {...report}
              title="Pages des élèves"
              move={(page) => set({ page: String(page) }, true)}
            />
          </section>
          <Bridge report={report} />
          {detail && (
            <LearnerDetail
              reference={detail}
              query={search}
              session={session}
              close={() => open("")}
            />
          )}
        </>
      )}
      <Reconcile session={session} onDone={reload} />
    </>
  );
}
