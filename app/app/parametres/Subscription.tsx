"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  CalendarDays,
  CreditCard,
  Download,
  Headphones,
  ShieldCheck,
} from "lucide-react";
import { offer, type Membership } from "@/lib/billing/offer";
import { Withdrawal } from "./Withdrawal";
import { catalogue, isOffer } from "@/lib/billing/catalogue";
import { euro, offerName, rhythm, parisTime } from "@/lib/billing/presentation";
import {
  PacoBalance,
  refreshBalances,
  usePacoQuotas,
} from "@/components/PacoBalance";
import { PremiumTrial } from "@/components/PremiumTrial";
import type { VoiceInfo } from "@/lib/vocal/types";
import "./subscription.css";

type Change = "cancel" | "reactivate";
type Props = {
  userId: string;
  email: string;
  initial: Membership;
  discovery: ReactNode;
  portalError: boolean;
};

const date = (iso: string | null) =>
  iso && Number.isFinite(Date.parse(iso))
    ? new Intl.DateTimeFormat("fr-FR", {
        dateStyle: "long",
        timeZone: "Europe/Paris",
      }).format(new Date(iso))
    : null;

function headers(userId: string) {
  return { "content-type": "application/json", "x-student": userId };
}

function Balance({ userId }: { userId: string }) {
  const [balance, setBalance] = useState<VoiceInfo | null>();
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/voice/session", {
      method: "POST",
      headers: headers(userId),
      body: JSON.stringify({ action: "read" }),
      signal: controller.signal,
      cache: "no-store",
    })
      .then(async (response) => {
        if (!response.ok) throw Error();
        const data: VoiceInfo = await response.json();
        if (!Number.isSafeInteger(data.remaining) || data.remaining < 0)
          throw Error();
        if (!controller.signal.aborted) setBalance(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setBalance(null);
      });
    return () => controller.abort();
  }, [userId]);
  return (
    <div className="subscription-balance">
      <Headphones size={22} aria-hidden />
      <div>
        <b>Appels en direct</b>
        <p>
          {balance === undefined ? (
            "Vérification du solde…"
          ) : balance === null ? (
            "Solde vocal indisponible."
          ) : (
            <>
              {Math.floor(balance.remaining / 60)} min{" "}
              {String(balance.remaining % 60).padStart(2, "0")} s restantes
            </>
          )}
        </p>
        {balance && (
          <>
            <small>{balance.label}</small>
            {balance.renewal && (
              <small>Solde jusqu’au {parisTime(balance.renewal)}</small>
            )}
            {balance.remaining > 0 &&
              balance.remaining * 5 <=
                (balance.limit ??
                  (balance.plan === "free" ? offer.free : offer.premium)) && (
                <small>Tu as utilisé au moins 80 % du temps d’appel.</small>
              )}
          </>
        )}
        {balance?.remaining === 0 && (
          <small>Tu peux continuer à l’écrit.</small>
        )}
        {balance && !balance.available && balance.remaining > 0 && (
          <small>
            {balance.ai
              ? "Appels indisponibles pour le moment."
              : "Appels désactivés dans tes préférences."}
          </small>
        )}
      </div>
    </div>
  );
}

export function Subscription({
  userId,
  email,
  initial,
  discovery,
  portalError,
}: Props) {
  const [billing, setBilling] = useState(initial);
  const [confirm, setConfirm] = useState<Change | null>(null);
  const [notice, setNotice] = useState("");
  const [uncertain, setUncertain] = useState(false);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const focus = useRef<HTMLHeadingElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const result = useRef<HTMLParagraphElement>(null);
  const quotas = usePacoQuotas(userId, !billing.balancesOffline, true);
  const item = isOffer(billing.offerCode) ? catalogue[billing.offerCode] : null;
  const end = billing.end && date(billing.end) ? parisTime(billing.end) : null;
  const current = billing.active || billing.subscribed;
  const trial = !current && !billing.pilot && billing.trialUntil;
  const due =
    current &&
    ["incomplete", "past_due", "unpaid"].includes(billing.status ?? "");
  const regular = billing.active && billing.status === "active" && end;
  const cancellation = current && billing.cancellation;
  const canChange =
    current &&
    !billing.pending &&
    !uncertain &&
    (!cancellation || (!!regular && !!item));
  const title = current
    ? offerName(billing.offerCode)
    : billing.pilot
      ? "Accès pilote"
      : trial
        ? `Essai Premium · ${offer.trialDays} jours`
        : "Formule gratuite";
  const after = billing.pilot
    ? "Ton accès pilote reste indépendant de Premium."
    : "Ensuite, ton compte repasse au gratuit.";
  const paidTo =
    billing.active && end
      ? "Tu gardes Premium jusqu’au " + end + "."
      : "La date de fin sera vérifiée avec Stripe.";
  const price = item
    ? euro(item.cents) + " TTC " + rhythm(item.months)
    : "Tarif à vérifier dans tes factures";

  function open(action: Change | null) {
    setNotice("");
    setConfirm(action);
    requestAnimationFrame(() => (action ? focus : trigger).current?.focus());
  }

  async function update(change?: Change) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch("/api/billing/" + (change ?? "status"), {
        method: "POST",
        headers: headers(userId),
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(20000),
        body: JSON.stringify(
          change
            ? {
                confirmed: true,
                periodEnd: billing.end,
                ...(change === "reactivate" ? { priceCents: item?.cents } : {}),
              }
            : {},
        ),
      });
      const answer = await response.json();
      if (!response.ok) throw Error();
      if (!change) {
        if (
          answer.verified === false ||
          !answer.billing ||
          typeof answer.billing.active !== "boolean"
        )
          throw Error();
        setBilling(answer.billing);
        refreshBalances();
        setNotice("État de ton abonnement actualisé.");
      } else if (answer.pending === true) {
        setBilling({ ...billing, pending: true });
        const received =
          typeof answer.requestedAt === "string" && date(answer.requestedAt);
        setNotice(
          (change === "cancel"
            ? "Demande de résiliation reçue"
            : "Demande de réactivation reçue") +
            (received ? " le " + received : "") +
            ". Sa prise d’effet reste à confirmer.",
        );
      } else {
        const effectiveAt =
          typeof answer.effectiveAt === "string" && date(answer.effectiveAt);
        if (answer.ok !== true || answer.pending || !effectiveAt) throw Error();
        const cancel = change === "cancel";
        setBilling({
          ...billing,
          cancellation: cancel,
          pending: false,
          end: answer.effectiveAt,
          receipt: cancel || billing.receipt,
        });
        setNotice(
          cancel
            ? (billing.active
                ? "Résiliation enregistrée · Premium jusqu’au "
                : "Résiliation enregistrée · Fin le ") + effectiveAt
            : "Renouvellement réactivé · Prochain prélèvement le " +
                effectiveAt,
        );
      }
      setUncertain(false);
    } catch {
      setUncertain(true);
      setNotice(
        "Vérification impossible. Aucun changement ne peut être confirmé. Vérifie l’état de ton abonnement avant de recommencer.",
      );
    } finally {
      setConfirm(null);
      setBusy(false);
      lock.current = false;
      requestAnimationFrame(() => result.current?.focus());
    }
  }

  return (
    <section
      id="mon-abonnement"
      className="panel stack subscription"
      aria-labelledby="membership-title"
    >
      <div className="row spread">
        <h2 id="membership-title">Mon abonnement</h2>
        {billing.mode === "test" && (
          <span className="subscription-test">Mode test</span>
        )}
      </div>
      {confirm ? (
        <>
          <h3 ref={focus} tabIndex={-1}>
            {confirm === "cancel"
              ? "Résilier votre contrat"
              : "Réactiver le renouvellement"}
          </h3>
          <div>
            <strong>
              {title} · {price}
            </strong>
            <p className="muted">{email}</p>
          </div>
          {confirm === "cancel" ? (
            <>
              <p>
                {paidTo} {after} Tu conserves tes bilans, tes objectifs et la
                possibilité d’exporter tes données.
              </p>
              <p>
                Les prochains renouvellements s’arrêtent à l’échéance. Une
                facture déjà due reste à régler.
              </p>
            </>
          ) : (
            <>
              <p>
                Le prochain prélèvement de {item && euro(item.cents)} TTC est
                prévu le {end}. Le renouvellement sera ensuite automatique{" "}
                {item && rhythm(item.months)}.
              </p>
              <p>Aucun prélèvement immédiat. Ton solde vocal reste le même.</p>
            </>
          )}
          <div className="subscription-actions">
            <button
              type="button"
              className="primary"
              disabled={busy}
              onClick={() => update(confirm)}
            >
              {confirm === "cancel"
                ? "Confirmer la résiliation"
                : "Confirmer la réactivation"}
            </button>
            <button
              type="button"
              className="secondary"
              disabled={busy}
              onClick={() => open(null)}
            >
              {confirm === "cancel"
                ? "Garder mon abonnement"
                : "Conserver ma résiliation"}
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="subscription-summary">
            <div>
              <h3>{title}</h3>
              {current && <p>{price}</p>}
              {billing.pending ? (
                <p>Modification en attente de confirmation.</p>
              ) : cancellation && !uncertain ? (
                <p>Renouvellement désactivé</p>
              ) : regular && !uncertain ? (
                <p>Renouvellement automatique actif</p>
              ) : trial ? (
                <p>Ton accès Premium est offert.</p>
              ) : !current ? (
                <p>
                  {billing.pilot
                    ? "Ton accès pilote est activé."
                    : "Ton compte reste gratuit."}
                </p>
              ) : null}
              {billing.pilot && current && (
                <p>Tu bénéficies aussi de l’accès pilote.</p>
              )}
            </div>
            {!billing.balancesOffline && (
              <Balance key={billing.end} userId={userId} />
            )}
          </div>
          {trial && (
            <p>
              <PremiumTrial until={trial} />
            </p>
          )}
          {current && end && !uncertain && (
            <p className="subscription-date">
              <CalendarDays size={21} aria-hidden />
              {cancellation
                ? (billing.active
                    ? "Accès Premium jusqu’au "
                    : "Fin de l’abonnement le ") + end
                : regular && !billing.pending && item
                  ? "Prochain prélèvement de " +
                    euro(item.cents) +
                    " TTC le " +
                    end
                  : billing.active
                    ? "Accès payé jusqu’au " + end
                    : "Échéance du contrat le " + end}
            </p>
          )}
          {due && (
            <p>
              Une facture reste à régulariser. Vérifie ton moyen de paiement
              dans le portail Stripe.
            </p>
          )}
          {current &&
            !due &&
            !cancellation &&
            !billing.pending &&
            !regular &&
            !uncertain && (
              <p>
                État de l’abonnement à vérifier. Tes bilans restent enregistrés.
              </p>
            )}
          {!current && (
            <p>
              {billing.pilot || trial
                ? "Historique complet et entraînements personnalisés."
                : "Défi du jour, bilan écrit et dernier objectif."}{" "}
            </p>
          )}
          {!billing.balancesOffline && (
            <div className="stack">
              <h3>Tes soldes avec Paco</h3>
              <PacoBalance quotas={quotas} />
              <p className="muted">
                Les heures sont celles de Paris. La première limite atteinte
                s’applique, sans report. Une dictée de 90 secondes maximum est
                distincte d’un appel en direct. Générer un vocal dans le fil
                utilise un crédit et le nombre de caractères du message, sans
                prendre de minutes d’appel. Les transcriptions et les réécoutes
                d’un vocal disponible sont incluses. Tu peux toujours écrire ton
                bilan à la main.
              </p>
            </div>
          )}
          {(portalError || (current && !billing.portal)) && (
            <p role="status">
              Le portail de facturation est indisponible. Tu peux toujours gérer
              le renouvellement ici.
            </p>
          )}
          <div className="subscription-actions">
            {billing.portal && (
              <form method="post" action="/api/billing/portal">
                <input type="hidden" name="student" value={userId} />
                <button className="secondary">
                  <CreditCard size={19} aria-hidden />
                  Gérer mon moyen de paiement et mes factures
                </button>
              </form>
            )}
            {canChange && (
              <button
                type="button"
                ref={trigger}
                disabled={busy}
                className="secondary"
                onClick={() => open(cancellation ? "reactivate" : "cancel")}
              >
                {cancellation
                  ? "Réactiver le renouvellement"
                  : "Résilier votre contrat"}
              </button>
            )}
            {(uncertain || billing.pending || (current && !regular)) && (
              <button
                type="button"
                className="secondary"
                disabled={busy}
                onClick={() => update()}
              >
                Vérifier mon abonnement
              </button>
            )}
            {!current &&
              !billing.pilot &&
              !trial &&
              !billing.pending &&
              !uncertain &&
              (billing.checkout ? (
                discovery
              ) : (
                <a href="/premium">Découvrir Premium</a>
              ))}
          </div>
          {current && <Withdrawal student={userId} />}
          {billing.receipt && (
            <a href="/api/billing/receipt" download>
              <Download size={18} aria-hidden /> Télécharger mon dernier
              justificatif de résiliation
            </a>
          )}
        </>
      )}
      <p
        tabIndex={-1}
        ref={result}
        role="status"
        hidden={!busy && !notice}
        className="subscription-status"
      >
        {!busy && !uncertain && !billing.pending && (
          <ShieldCheck size={19} aria-hidden />
        )}{" "}
        {busy ? "Vérification en cours…" : notice}
      </p>
      {(billing.support || billing.withdrawal) && (
        <div className="row">
          {billing.support && (
            <a href={billing.support}>Contacter l’assistance</a>
          )}
          {billing.withdrawal && (
            <a href={billing.withdrawal}>Conditions de rétractation</a>
          )}
        </div>
      )}
      {!billing.support && (uncertain || billing.pending) && (
        <p>
          L’assistance n’est pas configurée. Tu peux vérifier ici le suivi de ta
          demande.
        </p>
      )}
    </section>
  );
}
