import { ArrowDownRight, ArrowUpRight, Equal, Lightbulb } from "lucide-react";
import { catalogue } from "@/lib/billing/catalogue";
import type { Dashboard } from "@/lib/profit/dashboard";
import { paris } from "@/lib/profit/calendar";
import { labels } from "@/lib/profit/export";
import s from "./panel.module.css";

const format = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "EUR",
});
const decimal = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });
const monthName = new Intl.DateTimeFormat("fr-FR", {
  timeZone: paris,
  month: "short",
  year: "2-digit",
});
const precise = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 6,
});
export const money = (n: number | null, exact = false) => {
  if (n === null || !Number.isFinite(n)) return "—";
  if (exact) return precise.format(n / 1e6);
  if (n && Math.abs(n) < 10_000)
    return (n < 0 ? "> −" : "< ") + format.format(0.01);
  return format.format(n / 1e6);
};
export const unit = (n: number | null, suffix = "") =>
  n === null ? "—" : decimal.format(n) + suffix;
export const pct = (n: number | null) => unit(n, " %");
export function date(t: string, time = false) {
  return new Date(t).toLocaleString("fr-FR", {
    timeZone: paris,
    dateStyle: "medium",
    ...(time && { timeStyle: "short" }),
  });
}
type Props = { data: Dashboard };
function Variation({
  value,
  prior,
}: {
  value: number | null;
  prior: number | null;
}) {
  if (value === null || prior === null) return <>—</>;
  const diff = value - prior;
  const Icon = diff > 0 ? ArrowUpRight : diff < 0 ? ArrowDownRight : Equal;
  return (
    <span className={s.change}>
      <Icon size={15} aria-hidden />
      {diff > 0 ? "+" : ""}
      {money(diff)}
    </span>
  );
}

export function Highlights({ data }: Props) {
  const { current: r, projection, previous } = data;
  const covered =
    !!data.coverageStart &&
    Date.parse(data.coverageStart) < Date.parse(data.window.current.end);
  return (
    <section className={s.hero} aria-label="Indicateurs clés">
      <dl className={s.metrics}>
        <div>
          <dt>Résultat de gestion estimé</dt>
          <dd>{r.result === null ? "À compléter" : money(r.result)}</dd>
          <small>
            {r.result === null
              ? "Données partielles"
              : r.result < 0
                ? "Déficit sur la période"
                : "Solde positif ou nul"}{" "}
            {r.result !== null && previous.result !== null && (
              <>
                {" "}
                · <Variation value={r.result} prior={previous.result} />
              </>
            )}
          </small>
        </div>
        <div>
          <dt>Abonnés payants actifs</dt>
          <dd>{covered ? unit(r.active) : "—"}</dd>
          <small>À la clôture de la période</small>
        </div>
        <div>
          <dt>MRR HT</dt>
          <dd>{covered ? money(r.mrr) : "—"}</dd>
          <small>Revenu récurrent mensuel</small>
        </div>
        <div>
          <dt>Seuil d’équilibre</dt>
          <dd>{r.threshold === null ? "À compléter" : unit(r.threshold)}</dd>
          <small>
            {r.gap === null
              ? "Par mois"
              : r.gap === 0
                ? "Équilibre atteint"
                : unit(r.gap) +
                  " abonné" +
                  (r.gap === 1 ? "" : "s") +
                  " à gagner"}
          </small>
        </div>
      </dl>
      <div className={s.advice}>
        <Lightbulb size={20} aria-hidden />
        <strong>
          {r.decision === "À compléter"
            ? "Complétez les charges et vérifiez les paiements pour calculer le seuil."
            : r.decision}
        </strong>
        {projection !== null && (
          <span>Fin de mois projetée · {money(projection)}</span>
        )}
      </div>
    </section>
  );
}

type OverviewProps = Props & { openLearners: (tier: string) => void };
function Ledger({ data, openLearners }: OverviewProps) {
  return (
    <section className={s.block}>
      <h2>Recettes et dépenses</h2>
      <p className={s.note}>
        {data.window.days === 1
          ? "Comparaison avec la veille"
          : "Comparaison avec les " + data.window.days + " jours précédents"}
        , à partir du {date(data.window.previous.start)}. Les lignes « Info » ne
        s’ajoutent pas au calcul. Les charges sont à déduire.
      </p>
      <table className={s.ledger}>
        <thead>
          <tr>
            {[
              "Poste",
              "Période",
              "Précédent",
              "Variation",
              "Source",
              "État",
            ].map((k) => (
              <th key={k} scope="col">
                {k}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.current.lines.map((line) => {
            const prior =
              data.previous.lines.find((x) => x.key === line.key)?.amount ??
              null;
            const label = (
              <>
                {line.label} {line.info && <small>Info</small>}
              </>
            );
            return (
              <tr
                key={line.key}
                data-subtotal={["revenue", "margin", "result"].includes(
                  line.key,
                )}
              >
                <th scope="row">
                  {line.details.length ? (
                    <details>
                      <summary>{label}</summary>
                      {line.details.map((item, i) => (
                        <p key={i}>{item}</p>
                      ))}
                    </details>
                  ) : (
                    label
                  )}
                  {["free", "pilot", "premium"].includes(line.key) && (
                    <button
                      className={s.drill}
                      type="button"
                      onClick={() => openLearners(line.key)}
                    >
                      IA par élève <ArrowUpRight size={15} aria-hidden />
                    </button>
                  )}
                </th>
                <td data-label="Période">{money(line.amount)}</td>
                <td data-label="Précédent">{money(prior)}</td>
                <td data-label="Variation">
                  <Variation value={line.amount} prior={prior} />
                </td>
                <td data-label="Source">{line.source}</td>
                <td data-label="État">
                  <span className={s.badge} data-kind={line.state}>
                    {labels[line.state]}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className={s.note}>
        Marge contributive · {pct(data.current.marginRate)} du revenu HT.
        Contribution par abonné · {money(data.current.contribution)} par mois.
        Le seuil traite l’IA gratuite et pilote comme une enveloppe fixe.
      </p>
      {data.input.span === "month" && (
        <p className={s.note}>
          Après un jour complet, la projection étend le rythme de marge au mois
          entier et garde les autres dépenses déjà engagées à l’identique. Un
          montant manquant suspend cette estimation.
        </p>
      )}
    </section>
  );
}
function Offers({ data: { current: r } }: Props) {
  const metrics = [
    ["Actifs payants", "active"],
    ["Premiers paiements", "first"],
    ["Renouvellements", "renewals"],
    ["Résiliations demandées", "scheduled"],
    ["Résiliations effectives", "canceled"],
    ["Impayés", "failed"],
    ["Encaissements TTC", "cash"],
    ["MRR HT", "mrr"],
    ["Coûts directs", "costs"],
    ["Marge de l’offre", "margin"],
  ] as const;
  return (
    <section className={s.block}>
      <h2>Répartition par formule</h2>
      <p className={s.note}>
        Le MRR correspond au montant récurrent HT après remise divisé par la
        durée. À la clôture, {money(r.atRiskMrr)} sont à risque et{" "}
        {money(r.scheduledMrr)} ont un arrêt programmé.
      </p>
      <table className={s.matrix}>
        <thead>
          <tr>
            <th scope="col">Indicateur</th>
            {r.offers.map((o) => (
              <th scope="col" key={o.code}>
                {catalogue[o.code].months} mois
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {metrics.map(([label, field]) => (
            <tr key={field}>
              <th scope="row">{label}</th>
              {r.offers.map((o) => (
                <td key={o.code}>
                  {["cash", "mrr", "costs", "margin"].includes(field)
                    ? money(o[field])
                    : unit(o[field])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
function Trend({ data }: Props) {
  const series = data.months.map((m) => {
    const revenue = m.lines.find((l) => l.key === "revenue")?.amount ?? null;
    return {
      month: monthName.format(new Date(m.start)),
      revenue,
      spent: revenue === null || m.result === null ? null : revenue - m.result,
    };
  });
  const max = Math.max(
    1,
    ...series.flatMap((m) => [
      Math.abs(m.revenue ?? 0),
      Math.abs(m.spent ?? 0),
    ]),
  );
  return (
    <section className={s.block}>
      <h2>Évolution sur six mois</h2>
      <p className={s.note}>
        Dernier mois arrêté au {date(data.window.current.end, true)}. Une case
        vide indique une donnée manquante.
      </p>
      <table className={s.trend}>
        <thead>
          <tr>
            <th scope="col">Mois</th>
            <th scope="col">Revenu HT</th>
            <th scope="col">Dépenses</th>
          </tr>
        </thead>
        <tbody>
          {series.map((item) => (
            <tr key={item.month}>
              <th scope="row">{item.month}</th>
              {[item.revenue, item.spent].map((n, i) => (
                <td key={i}>
                  <span>{money(n)}</span>
                  {n !== null && (
                    <i
                      aria-hidden
                      style={{ width: (Math.abs(n) * 100) / max + "%" }}
                    />
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
const features: Record<string, string> = {
  chat: "Questions",
  analysis: "Analyses",
  audio: "Dictées",
  transcribe: "Dictées",
  voice: "Appels et vocaux",
  oral: "Oral d’examen",
};
function Usage({ data: { current: r } }: Props) {
  const high = r.usage
    .filter((x) => x.micros !== null)
    .sort((a, b) => b.micros! - a.micros!)[0];
  return (
    <section className={s.block}>
      <h2>Consommation IA par fonction</h2>
      {!r.usage.length ? (
        <p>Aucun appel enregistré sur cette période.</p>
      ) : (
        <>
          {high && !!high.micros && (
            <p>
              Premier poste mesuré ·{" "}
              <strong>
                {features[high.feature] ?? high.feature} ({money(high.micros)})
              </strong>
              . Testez un coût unitaire plus bas dans le simulateur.
            </p>
          )}
          <p className={s.note}>
            Moyenne et 95ᵉ percentile des unités par compte utilisateur de la
            fonction. Sans détail, une unité correspond à une tentative.
          </p>
          <table className={s.ledger}>
            <thead>
              <tr>
                {[
                  "Fonction",
                  "Coût",
                  "Comptes",
                  "Moyenne",
                  "P95",
                  "Au plafond",
                ].map((k) => (
                  <th scope="col" key={k}>
                    {k}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {r.usage.map((row) => (
                <tr key={row.feature}>
                  <th scope="row">{features[row.feature] ?? row.feature}</th>
                  <td data-label="Coût">{money(row.micros)}</td>
                  <td data-label="Comptes">{unit(row.users)}</td>
                  <td data-label="Moyenne">{unit(row.mean)}</td>
                  <td data-label="P95">{unit(row.p95)}</td>
                  <td data-label="Au plafond">{pct(row.cappedPct)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </section>
  );
}
export function Overview({ data, openLearners }: OverviewProps) {
  return (
    <>
      <Ledger data={data} openLearners={openLearners} />
      <div className={s.split}>
        <Offers data={data} />
        <Trend data={data} />
      </div>
      <Usage data={data} />
    </>
  );
}

function Group({
  title,
  values,
}: {
  title: string;
  values: Record<string, string | number | null>;
}) {
  return (
    <section className={s.block}>
      <h2>{title}</h2>
      <dl className={s.list}>
        {Object.entries(values).map(([label, n]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{n ?? "—"}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
export function Acquisition({ data }: Props) {
  const a = data.current.acquisition;
  return (
    <>
      <div className={s.split}>
        <Group
          title="Acquisition"
          values={{
            "Premiers payants": a.first,
            "Dont Meta": a.meta,
            "Non attribué": a.unattributed,
            "Coût par acquisition": money(a.cac),
            "Coût par acquisition Meta": money(a.metaCac),
            "Délai de récupération": unit(a.paybackMonths, " mois"),
          }}
        />
        <Group
          title="Activité et conversion"
          values={{
            "Élèves actifs": a.learners,
            "Premium parmi les actifs": a.payingLearners,
            "Part payante": pct(a.paidPct),
            "Inscriptions confirmées": a.registrations,
            "Cohortes matures à 30 jours": a.mature,
            "Premiers paiements à 30 jours": a.converted,
            Conversion: pct(a.conversionPct),
          }}
        />
        <Group
          title="Fidélisation"
          values={{
            "Base au début de la période": a.starting,
            "Résiliations effectives de cette base": a.lost,
            "Taux de départ": pct(a.churnPct),
            Expirations: a.expired,
            Réactivations: a.reactivations,
          }}
        />
        <Group
          title="Durée des contrats"
          values={{
            "Abonnements terminés": a.ended,
            "Durée moyenne des contrats terminés": unit(a.meanDays, " jours"),
            "Ancienneté moyenne des actifs": unit(a.activeDays, " jours"),
          }}
        />
      </div>
      <section className={s.block}>
        <h2>Rétention et valeur observée</h2>
        <p className={s.note}>
          Une cohorte regroupe les premiers paiements du même mois. Le
          simulateur permet de modifier la durée et d’examiner la projection
          séparément. Un tiret indique une valeur indisponible.
        </p>
        {!data.current.cohorts.length ? (
          <p>Aucune cohorte payante observée.</p>
        ) : (
          <table className={s.ledger}>
            <thead>
              <tr>
                {[
                  "Premier paiement",
                  "Effectif",
                  "Toujours payants",
                  "Rétention",
                  "Marge cumulée",
                ].map((k) => (
                  <th key={k} scope="col">
                    {k}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.current.cohorts.map((row) => (
                <tr key={row.month}>
                  <th scope="row">{row.month}</th>
                  <td data-label="Effectif">{row.size}</td>
                  <td data-label="Toujours payants">{row.retained}</td>
                  <td data-label="Rétention">{pct(row.retentionPct)}</td>
                  <td data-label="Marge cumulée">
                    {money(row.observedMargin)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className={s.note}>
          Une activité correspond à une tentative pédagogique, un bilan ou une
          préparation enregistrés. La conversion à 30 jours exclut les inscrits
          trop récents pour disposer de 30 jours d’observation. Les retours
          payants sont distincts des nouvelles acquisitions.
        </p>
      </section>
    </>
  );
}
