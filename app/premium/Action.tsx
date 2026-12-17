"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { Check, X } from "lucide-react";
import type { Membership } from "@/lib/billing/offer";
import {
  catalogue,
  codes,
  isOffer,
  type OfferCode,
} from "@/lib/billing/catalogue";
import { euro, rhythm, offerName, parisTime } from "@/lib/billing/presentation";
import { usePremiumMetrics } from "@/components/PremiumInvite";
import { Free, Renewal, settings, Terms, type Details } from "./Terms";
import s from "./premium.module.css";

export function Manage({
  userId,
  billing,
}: {
  userId: string | null;
  billing: Membership;
}) {
  const due = ["past_due", "unpaid", "incomplete"].includes(
    billing.status ?? "",
  );
  if (due && billing.portal && userId)
    return (
      <form action="/api/billing/portal" method="post">
        <input type="hidden" name="student" value={userId} />
        <button className={s.primary}>Régulariser mon abonnement</button>
      </form>
    );
  return (
    <Link className={s.primary} prefetch={false} href={settings}>
      {due ? "Régulariser mon abonnement" : "Gérer mon abonnement"}
    </Link>
  );
}

export default function Action({ details }: { details: Details }) {
  const { userId, billing, activity, selectedOffer, availableOffers } = details;
  if (billing.active || billing.subscribed) {
    const item = isOffer(billing.offerCode)
      ? catalogue[billing.offerCode]
      : null;
    return (
      <>
        {item && (
          <p className={s.price}>
            {offerName(item.code)} · {euro(item.cents)} TTC{" "}
            {rhythm(item.months)}
          </p>
        )}
        {billing.end && !billing.pending && (
          <p>
            {billing.cancellation ? "Accès Premium jusqu’au " : "Échéance le "}
            {parisTime(billing.end)}
          </p>
        )}
        <div className={s.actions}>
          <Manage userId={userId} billing={billing} />
          <Link prefetch={false} href={activity}>
            Reprendre mon activité
          </Link>
        </div>
      </>
    );
  }
  if (billing.pilot || billing.trialUntil) {
    return (
      <div className={s.actions}>
        <Link prefetch={false} className={s.primary} href={activity}>
          Reprendre mon activité
        </Link>
        <Link prefetch={false} href={settings}>
          Voir ma formule
        </Link>
      </div>
    );
  }
  const chosen =
    selectedOffer && availableOffers.includes(selectedOffer)
      ? catalogue[selectedOffer]
      : null;
  return (
    <div className={s.actions}>
      {billing.checkout ? (
        <a href={chosen ? "#" + chosen.code : "#offres"} className={s.primary}>
          {chosen
            ? "Retrouver mon choix · " +
              chosen.months +
              " mois à " +
              euro(chosen.cents)
            : "Choisir ma durée"}
        </a>
      ) : (
        <span className={s.closed}>
          Les nouveaux abonnements sont indisponibles pour le moment.
        </span>
      )}
      <Free {...details} />
    </div>
  );
}

export function Offers({ details }: { details: Details }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const {
    userId,
    billing,
    ready,
    context,
    analytics,
    selectedOffer,
    availableOffers,
  } = details;
  const clicked = usePremiumMetrics(userId, analytics, context);
  const [selected, setSelected] = useState<OfferCode>(
    selectedOffer ?? "premium_3m",
  );
  const current = catalogue[selected];
  if (
    billing.subscribed ||
    billing.active ||
    billing.pilot ||
    billing.trialUntil
  )
    return null;
  return (
    <section id="offres" className={s.offers} aria-labelledby="plans-heading">
      <h2 id="plans-heading">Une formule, trois durées</h2>
      <p>
        Tu profites des mêmes fonctions et des mêmes limites mensuelles. Tu
        paies la durée choisie en une fois.
      </p>
      {selectedOffer && !availableOffers.includes(selectedOffer) && (
        <p>
          Ton choix de {catalogue[selectedOffer].months} mois est actuellement
          indisponible.
        </p>
      )}
      <div className={s.plans}>
        {codes.map((code) => {
          const { months, cents, monthlyCents, savingCents } = catalogue[code];
          const canChoose = billing.checkout && availableOffers.includes(code);
          const chosen = selectedOffer === code && canChoose;
          const recommended = months === 3;
          const label = "Choisir " + months + " mois à " + euro(cents);
          return (
            <article
              id={code}
              key={code}
              className={recommended ? s.recommended : undefined}
              aria-labelledby={"label-" + code}
            >
              {recommended && <span className={s.ribbon}>Recommandé</span>}
              <h3 id={"label-" + code}>{months} mois</h3>
              <p className={s.charge}>
                <strong>{euro(cents)}</strong> TTC
              </p>
              <p>
                {months === 1 ? "Chaque mois" : "Tous les " + months + " mois"}
              </p>
              <p className={s.saving}>
                {months === 1 ? (
                  "Le rythme le plus court"
                ) : (
                  <>
                    Soit {months === 6 ? "environ " : ""}
                    {euro(monthlyCents)}/mois
                    <br />
                    <b>{euro(savingCents)} d’économie</b>
                  </>
                )}
              </p>
              {chosen && (
                <span className={s.chosen}>
                  <Check aria-hidden size={18} />
                  Ton choix avant connexion
                </span>
              )}
              {canChoose &&
                (userId && ready ? (
                  <button
                    type="button"
                    className={s.primary}
                    aria-haspopup="dialog"
                    onClick={() => {
                      clicked();
                      setSelected(code);
                      dialog.current?.showModal();
                    }}
                  >
                    {label}
                  </button>
                ) : (
                  <form
                    method="post"
                    action="/api/billing/intent"
                    onSubmit={clicked}
                  >
                    <input type="hidden" name="context" value="home" />
                    <input type="hidden" name="offer" value={code} />
                    {userId && (
                      <input type="hidden" name="student" value={userId} />
                    )}
                    <button className={s.primary}>{label}</button>
                  </form>
                ))}
              {billing.checkout && !canChoose && (
                <strong>Indisponible pour le moment</strong>
              )}
            </article>
          );
        })}
      </div>
      <p className={s.fineprint}>
        Économies par rapport aux mensualités sur la même durée. Le prix par
        mois sert à comparer les offres.
      </p>
      <Renewal />
      <a href="#comparatif">Voir les fonctions et leurs limites</a>
      {userId && ready && billing.checkout && (
        <dialog
          ref={dialog}
          onClose={(e) => e.currentTarget.querySelector("form")?.reset()}
          className={s.recap}
          aria-labelledby="recap-title"
        >
          <div className={s.dialogTitle}>
            <h2 id="recap-title">Récapitulatif</h2>
            <button
              type="button"
              aria-label="Fermer le récapitulatif"
              onClick={() => dialog.current?.close()}
            >
              <X aria-hidden />
            </button>
          </div>
          <p className={s.total}>
            {offerName(selected)}
            <br />
            {euro(current.cents)} TTC aujourd’hui
          </p>
          <p>
            Tu paies en une fois. Le contrat se renouvelle automatiquement à{" "}
            {euro(current.cents)} TTC {rhythm(current.months)}. Tu peux arrêter
            le renouvellement dans tes paramètres et garder ton accès jusqu’au
            terme payé.
          </p>
          <p>
            Les crédits de Paco sont mensuels, sans report.{" "}
            <a href="#comparatif" onClick={() => dialog.current?.close()}>
              Relire les limites
            </a>
          </p>
          <Terms {...details} recap />
          {billing.mode === "test" && (
            <strong>Mode test · Aucun paiement réel</strong>
          )}
          <form action="/api/billing/checkout" method="post" key={selected}>
            <input type="hidden" name="student" value={userId} />
            <input type="hidden" name="offer" value={selected} />
            <input type="hidden" name="confirm" value={"pay-" + selected} />
            {details.cgv && (
              <label className={s.termsCheck}>
                <input
                  type="hidden"
                  name="termsVersion"
                  value={details.termsVersion}
                />
                <input type="checkbox" name="terms" value="accepted" required />
                J’ai lu et j’accepte les conditions générales de vente.
              </label>
            )}
            <p>
              Sur Stripe, tu confirmeras ton abonnement avec obligation de
              paiement.
            </p>
            <button className={s.primary}>Continuer vers Stripe</button>
            <button
              className={s.back}
              type="button"
              onClick={() => dialog.current?.close()}
            >
              Revenir à l’offre
            </button>
          </form>
        </dialog>
      )}
    </section>
  );
}
