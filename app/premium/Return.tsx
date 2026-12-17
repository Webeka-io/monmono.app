"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { offerName, parisTime } from "@/lib/billing/presentation";
import { Manage } from "./Action";
import { settings, type Details } from "./Terms";
import s from "./premium.module.css";

type Status = Pick<Details, "billing" | "activity">;
export type Outcome = "cancelled" | "error" | "returned" | "pending";
const login =
  "/connexion?next=" + encodeURIComponent("/premium?billing=returned");

export default function Return({
  details,
  outcome,
}: {
  details: Details;
  outcome: Outcome;
}) {
  const { userId, support } = details;
  const [verified, setVerified] = useState<Status>(details);
  const [attempt, setAttempt] = useState(0);
  const [pending, setPending] = useState(outcome === "returned" && !!userId);
  const [signIn, setSignIn] = useState(outcome === "returned" && !userId);

  useEffect(() => {
    if (outcome !== "returned" || !userId) return;
    const controller = new AbortController();
    const delays = attempt ? [0] : [0, 2000, 4000, 8000];
    let timer: ReturnType<typeof setTimeout>;
    async function check(index: number, student: string) {
      const request = new AbortController();
      const timeout = setTimeout(() => request.abort(), 6000);
      const stop = () => request.abort();
      controller.signal.addEventListener("abort", stop);
      try {
        const response = await fetch("/api/billing/status", {
          method: "POST",
          headers: { "content-type": "application/json", "x-student": student },
          body: "{}",
          cache: "no-store",
          signal: request.signal,
        });
        if (controller.signal.aborted) return;
        if (response.status === 401 || response.status === 403) {
          setSignIn(true);
          setPending(false);
          return;
        }
        if (response.ok) {
          const status: Status = await response.json();
          if (controller.signal.aborted) return;
          if (status.billing && typeof status.activity === "string") {
            setVerified(status);
            if (status.billing.active) {
              setPending(false);
              return;
            }
          }
        }
      } catch {
        // A timeout or network failure is never proof of payment or refusal.
      } finally {
        clearTimeout(timeout);
        controller.signal.removeEventListener("abort", stop);
      }
      if (controller.signal.aborted) return;
      if (index + 1 < delays.length)
        timer = setTimeout(
          () => void check(index + 1, student),
          delays[index + 1],
        );
      else setPending(false);
    }
    timer = setTimeout(() => void check(0, userId), 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [userId, outcome, attempt]);

  const { billing, activity } = verified;
  const abandoned = outcome === "cancelled";
  const inProgress = outcome === "pending" && !billing.subscribed;
  const success = outcome === "returned" && billing.active;
  const title = signIn
    ? "Reconnecte-toi pour vérifier ton paiement."
    : pending
      ? "Vérification de ton paiement…"
      : success
        ? "Bienvenue dans Premium !"
        : abandoned
          ? "Paiement annulé"
          : inProgress
            ? "Paiement déjà en cours"
            : outcome === "error"
              ? "Paiement à vérifier"
              : "Vérification en cours";

  return (
    <section className={s.result} aria-live="polite" aria-atomic="true">
      <h1>{title}</h1>
      {signIn ? (
        <>
          <p>
            Utilise le compte qui a servi au paiement. Tu n’as rien à payer de
            nouveau.
          </p>
          <Link href={login} className={s.primary}>
            Se connecter
          </Link>
        </>
      ) : pending ? (
        <p>Un instant, on vérifie ton abonnement auprès de Stripe.</p>
      ) : success ? (
        <>
          <p>
            {offerName(billing.offerCode)} est actif. Tu peux reprendre là où tu
            en étais.
          </p>
          {billing.end && !billing.pending && (
            <p>
              {billing.cancellation
                ? "Accès Premium jusqu’au "
                : "Échéance le "}
              {parisTime(billing.end)}
            </p>
          )}
          <Link className={s.primary} prefetch={false} href={activity}>
            Reprendre mon activité
          </Link>
          <Link prefetch={false} href={settings}>
            Gérer mon abonnement
          </Link>
        </>
      ) : (
        <>
          {abandoned ? (
            <p>Tu as quitté le paiement. Tu peux continuer ton activité.</p>
          ) : inProgress ? (
            <p>
              Si tu as déjà payé, vérifie{" "}
              <Link prefetch={false} href={settings}>
                ton abonnement
              </Link>
              . Sinon, reprends la même durée ou attends 24 heures avant de
              changer d’offre.
            </p>
          ) : (
            <p>
              On ne peut pas encore confirmer ce paiement. Ne paie pas à
              nouveau. Vérifie ton abonnement dans{" "}
              <Link prefetch={false} href={settings}>
                tes paramètres
              </Link>
              {support && (
                <>
                  {" "}
                  ou{" "}
                  <a href={support} rel="noreferrer">
                    contacte le support
                  </a>
                </>
              )}
              .
            </p>
          )}
          {outcome === "returned" && (
            <button
              className={s.primary}
              onClick={() => {
                setPending(true);
                setAttempt((n) => n + 1);
              }}
            >
              Vérifier mon paiement
            </button>
          )}
          {billing.subscribed && <Manage billing={billing} userId={userId} />}
          <Link
            className={abandoned && !billing.subscribed ? s.primary : undefined}
            href={userId ? activity : "/#rubriques"}
            prefetch={false}
          >
            Reprendre mon activité
          </Link>
          {(abandoned || inProgress) &&
            !billing.subscribed &&
            !billing.pilot &&
            billing.checkout && (
              <Link href="/premium" prefetch={false}>
                Revoir l’offre
              </Link>
            )}
        </>
      )}
    </section>
  );
}
