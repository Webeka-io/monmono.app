"use client";
import { useRef } from "react";
import Link from "next/link";
import { offer, type Membership } from "@/lib/billing/offer";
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
  const dialog = useRef<HTMLDialogElement>(null);
  const { userId, billing, activity, ready, context, analytics } = details;
  const clicked = usePremiumMetrics(userId, analytics, context);
  if (billing.active || billing.subscribed) {
    return (
      <div className={s.actions}>
        <Manage userId={userId} billing={billing} />
        <Link prefetch={false} href={activity}>
          Reprendre mon activité
        </Link>
      </div>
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
  if (!billing.checkout) {
    return (
      <div className={s.actions}>
        <span className={s.closed}>
          Les nouveaux abonnements sont indisponibles pour le moment.
        </span>
        <Free {...details} />
      </div>
    );
  }
  const label = <>Passer à Premium · {offer.price}/mois</>;
  return (
    <div className={s.actions}>
      {userId && ready ? (
        <>
          <button
            className={s.primary}
            type="button"
            aria-haspopup="dialog"
            onClick={() => {
              clicked();
              dialog.current?.showModal();
            }}
          >
            {label}
          </button>
          <dialog
            ref={dialog}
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
                <svg
                  width={24}
                  height={24}
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                >
                  <path
                    d="M5 5l14 14m0-14L5 19"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2.5}
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            </div>
            <p className={s.total}>
              Mon Mono Premium
              <br />
              {offer.price} TTC / mois
            </p>
            <p>
              Tu paies {offer.price} TTC aujourd’hui, puis le même montant à la
              même date chaque mois, ou le dernier jour du mois si cette date
              n’existe pas.
            </p>
            <Renewal />
            <Terms {...details} recap />
            <p>
              Tu confirmeras ton abonnement avec obligation de paiement sur la
              page sécurisée de Stripe.
            </p>
            {billing.mode === "test" && (
              <strong>Mode test · Aucun paiement réel</strong>
            )}
            <form action="/api/billing/checkout" method="post">
              <input type="hidden" name="student" value={userId} />
              <input
                type="hidden"
                name="confirm"
                value={offer.cents + "-monthly"}
              />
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
        </>
      ) : (
        <form method="post" action="/api/billing/intent">
          <input type="hidden" name="context" value="home" />
          {userId && <input type="hidden" name="student" value={userId} />}
          <button className={s.primary} onClick={clicked}>
            {label}
          </button>
        </form>
      )}
      <Free {...details} />
    </div>
  );
}
