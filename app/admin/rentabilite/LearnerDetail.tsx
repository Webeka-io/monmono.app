import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { catalogue } from "@/lib/billing/catalogue";
import type {
  LearnerAttempt,
  LearnerDetail as Detail,
} from "@/lib/profit/learners";
import { date, money, pct, unit } from "./Overview";
import {
  access,
  Badge,
  decimal,
  features,
  formula,
  Pager,
  steps,
  Unavailable,
  usd,
  useReport,
  type Session,
} from "./learner-ui";
import s from "./panel.module.css";
import a from "./learners.module.css";

const verdicts: Record<string, string> = {
  success: "Réussite",
  unsent: "Non envoyé",
  active: "Actif",
  trialing: "En essai (statut Stripe)",
  past_due: "Paiement en retard",
  unpaid: "Impayé",
  ok: "Réussite",
  error: "Erreur",
  failed: "Échec",
  pending: "En attente",
  canceled: "Annulé",
  aborted: "Interrompu",
  accepted: "Accepté",
  rejected: "Refusé",
  timeout: "Délai dépassé",
  delivered: "Remis",
  unknown: "Inconnu",
  reserved: "Réservé",
  provider: "Fournisseur",
  contract: "Contrat",
  simulation: "Simulation",
};

function Attempt({ entry: r }: { entry: LearnerAttempt }) {
  const price = r.rate;
  const quantities = (
    [
      ["Jetons en entrée", r.input],
      ["Dont cache", r.cached],
      ["Jetons en sortie", r.output],
      ["Dont raisonnement", r.reasoning],
      ["Durée mesurée (ms)", r.durationMs],
      ["Durée facturée (ms)", r.billedMs],
      ["Caractères", r.characters],
      ["Crédits", r.credits],
      ["Outils", r.tools],
    ] as const
  ).filter(([, n]) => n !== null);
  const prices = (
    [
      ["Entrée par jeton", price?.input],
      ["Cache par jeton", price?.cached],
      ["Sortie par jeton", price?.output],
      ["Par seconde", price?.second],
      ["Par caractère", price?.character],
      ["Par jeton audio", price?.audio],
      ["Par jeton transcrit", price?.transcript],
    ] as const
  ).filter(([, n]) => n != null);
  return (
    <details className={a.attempt}>
      <summary>
        {date(r.at, true)} · {features[r.feature]}
        {r.step && " · " + steps[r.step]} · {money(r.cost, true)}
        <small>
          {r.servedModel || r.model || "Modèle inconnu"} ·{" "}
          {r.offer ? catalogue[r.offer].label : access[r.tier]}{" "}
          <Badge state={r.state} />
        </small>
      </summary>
      <dl className={s.list}>
        {r.subscriptionStatus && (
          <div>
            <dt>Statut lors de l’appel</dt>
            <dd>{verdicts[r.subscriptionStatus] ?? r.subscriptionStatus}</dd>
          </div>
        )}
        <div>
          <dt>Transport</dt>
          <dd>
            {r.transport === "gateway"
              ? "Vercel AI Gateway"
              : "Direct historique"}
          </dd>
        </div>
        <div>
          <dt>Compte de facturation</dt>
          <dd>{r.scope || "Inconnu"}</dd>
        </div>
        <div>
          <dt>Modèle demandé</dt>
          <dd>{r.model || "—"}</dd>
        </div>
        <div>
          <dt>Modèle servi</dt>
          <dd>{r.servedModel || "—"}</dd>
        </div>
        <div>
          <dt>Fournisseur · palier</dt>
          <dd>
            {r.provider ?? "—"} · {r.serviceTier ?? "—"}
          </dd>
        </div>
        <div>
          <dt>Tentative</dt>
          <dd>{unit(r.attempt)}</dd>
        </div>
        <div>
          <dt>État technique</dt>
          <dd>{r.technical ? (verdicts[r.technical] ?? r.technical) : "—"}</dd>
        </div>
        <div>
          <dt>Résultat pédagogique</dt>
          <dd>{r.outcome ? (verdicts[r.outcome] ?? r.outcome) : "—"}</dd>
        </div>
        {quantities.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{unit(value)}</dd>
          </div>
        ))}
        <div>
          <dt>Montant en devise d’origine</dt>
          <dd>{usd(r.usd)}</dd>
        </div>
        <div>
          <dt>Clé fournisseur (BYOK)</dt>
          <dd>{r.byok === null ? "Inconnu" : r.byok ? "Oui" : "Non"}</dd>
        </div>
        {r.byok && (
          <div>
            <dt>Référence hors Gateway, à vérifier</dt>
            <dd>{usd(r.upstreamUsd)}</dd>
          </div>
        )}
        <div>
          <dt>Réservation en attente</dt>
          <dd>{money(r.pending, true)}</dd>
        </div>
        <div>
          <dt>Estimation</dt>
          <dd>{money(r.estimated, true)}</dd>
        </div>
        <div>
          <dt>Débit confirmé</dt>
          <dd>{money(r.actual, true)}</dd>
        </div>
        <div>
          <dt>Confirmé moins estimé</dt>
          <dd>{money(r.delta, true)}</dd>
        </div>
        <div>
          <dt>Tarif</dt>
          <dd>
            {price?.source
              ? (verdicts[price.source] ?? price.source)
              : "Inconnu"}
            {price?.effective && " · " + date(price.effective, true)}
          </dd>
        </div>
        {prices.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{usd(value)}</dd>
          </div>
        ))}
        {price?.creditEur != null && (
          <div>
            <dt>Par crédit</dt>
            <dd>{decimal(price.creditEur)} EUR</dd>
          </div>
        )}
        {price?.minimumMs != null && (
          <div>
            <dt>Minimum · incrément (ms)</dt>
            <dd>
              {unit(price.minimumMs)} · {unit(price.incrementMs)}
            </dd>
          </div>
        )}
        <div>
          <dt>Change EUR pour 1 USD</dt>
          <dd>
            {decimal(price?.fx)} · {price?.fxSource ?? "Source inconnue"}
          </dd>
        </div>
      </dl>
    </details>
  );
}

function Breakdown({ data: { row: r, functions, daily } }: { data: Detail }) {
  const highest = Math.max(1, ...daily.map((d) => d.cost ?? 0));
  return (
    <>
      <p>
        {formula(r)} · <Badge state={r.state} />
      </p>
      <dl className={a.numbers}>
        <div>
          <dt>Revenu HT</dt>
          <dd>{money(r.revenue)}</dd>
        </div>
        <div>
          <dt>Coût IA</dt>
          <dd>{money(r.cost, true)}</dd>
        </div>
        <div>
          <dt>Marge</dt>
          <dd>{money(r.margin)}</dd>
        </div>
      </dl>
      <dl className={s.list}>
        <div>
          <dt>IA déduite sur la période</dt>
          <dd>{money(r.amountForMargin, true)}</dd>
        </div>
        <div>
          <dt>Paiement et Billing</dt>
          <dd>{money(r.fees, true)}</dd>
        </div>
        <div>
          <dt>Autres coûts directs</dt>
          <dd>{money(r.direct, true)}</dd>
        </div>
        <div>
          <dt>Taux de marge</dt>
          <dd>{pct(r.rate)}</dd>
        </div>
      </dl>
      {r.state === "incomplete" && (
        <p className={s.warning}>
          Coût incomplet. Seuls les montants connus sont affichés.
        </p>
      )}
      {daily.length > 0 && (
        <details open>
          <summary>Évolution du coût IA · jours d’utilisation</summary>
          <dl className={a.bars}>
            {daily.map((d) => (
              <div key={d.day}>
                <dt>{date(d.day)}</dt>
                <dd>
                  <span aria-hidden>
                    <i
                      style={{ width: ((d.cost ?? 0) * 100) / highest + "%" }}
                    />
                  </span>
                  {money(d.cost, true)} <Badge state={d.state} />
                </dd>
              </div>
            ))}
          </dl>
        </details>
      )}
      <h3>Parcours</h3>
      {!functions.length && (
        <p>Aucune utilisation de l’IA dans cette sélection.</p>
      )}
      {functions.map((f) => (
        <article key={f.feature} className={a.function}>
          <div className={s.title}>
            <strong>
              {features[f.feature]} · {money(f.cost, true)}
            </strong>
            <Badge state={f.state} />
          </div>
          <p>
            {f.feature === "voice"
              ? unit(f.seconds, " s") +
                " de session · " +
                unit(f.operations) +
                (f.operations === 1 ? " tour" : " tours")
              : unit(f.operations) +
                (f.operations === 1 ? " opération" : " opérations")}{" "}
            · {unit(f.attempts)} {f.attempts === 1 ? "tentative" : "tentatives"}{" "}
            fournisseur
          </p>
          <p className={s.note}>
            Échecs facturés · {unit(f.billedFailures)} — Plafond atteint ·{" "}
            {f.capped == null ? "inconnu" : f.capped ? "oui" : "non"}
          </p>
        </article>
      ))}
    </>
  );
}

export default function LearnerDetail({
  reference,
  query,
  session,
  close,
}: {
  reference: string;
  query: string;
  session: Session;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const attempts = useRef<HTMLHeadingElement>(null);
  const [page, setPage] = useState(1);
  const params = new URLSearchParams(query);
  params.set("detail", reference);
  params.set("detailPage", String(page));
  const { data, error, retry } = useReport<Detail>(
    params.toString(),
    "",
    session,
  );
  const moveFocus = useRef(false);
  useEffect(() => {
    const modal = dialog.current!;
    const prior = document.activeElement;
    modal.showModal();
    return () => {
      modal.close();
      if (prior instanceof HTMLElement) prior.focus({ preventScroll: true });
    };
  }, []);
  useEffect(() => {
    if (data && moveFocus.current) {
      attempts.current?.focus();
      moveFocus.current = false;
    }
  }, [data]);
  return (
    <dialog
      ref={dialog}
      aria-labelledby="student-title"
      className={a.detail}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <header className={s.title}>
        <h2 id="student-title">
          {reference === "SANS-COMPTE" ? "Sans compte attribué" : reference}
        </h2>
        <button
          className={s.outline}
          type="button"
          aria-label="Fermer le détail"
          onClick={close}
        >
          <X aria-hidden size={18} />
        </button>
      </header>
      <div className={a.detailBody}>
        {!data ? (
          <Unavailable error={error} retry={retry} />
        ) : (
          <>
            <Breakdown data={data} />
            {data.total > 0 && (
              <>
                <h3 ref={attempts} tabIndex={-1}>
                  Tentatives et tarifs · {unit(data.total)}
                </h3>
                {data.attempts.map((entry, i) => (
                  <Attempt key={i} entry={entry} />
                ))}
                <Pager
                  {...data}
                  title="Pages des tentatives"
                  move={(value) => {
                    moveFocus.current = true;
                    setPage(value);
                  }}
                />
              </>
            )}
          </>
        )}
      </div>
    </dialog>
  );
}
