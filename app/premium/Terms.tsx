import Link from "next/link";
import type { getPremiumPage } from "@/lib/billing/page";
import s from "./premium.module.css";

export type Details = Awaited<ReturnType<typeof getPremiumPage>>;
export const settings = "/app/parametres#mon-abonnement";

export function Terms({
  cgv,
  support,
  withdrawal,
  recap = false,
}: Pick<Details, "cgv" | "support" | "withdrawal"> & { recap?: boolean }) {
  return (
    <div className={s.terms}>
      {cgv ? (
        <a rel="noreferrer" href={cgv}>
          CGV
        </a>
      ) : (
        <Link href="/cgv">CGV</Link>
      )}
      {withdrawal ? (
        <a rel="noreferrer" href={withdrawal}>
          Se rétracter
        </a>
      ) : (
        <Link href="/retractation">Se rétracter</Link>
      )}
      <Link href="/confidentialite">Confidentialité</Link>
      {support ? (
        <a rel="noreferrer" href={support}>
          Contacter le support
        </a>
      ) : (
        <Link href="/assistance">Assistance</Link>
      )}
      {!recap && (
        <Link prefetch={false} href={settings}>
          Résilier votre contrat
        </Link>
      )}
    </div>
  );
}

export function Renewal() {
  return (
    <p>
      Le contrat se renouvelle automatiquement pour la même durée. Résilie quand
      tu veux depuis tes paramètres. Tu gardes Premium jusqu’à la fin de la
      période payée.
    </p>
  );
}

export function Free({
  userId,
  activity,
  canSignUp,
}: Pick<Details, "userId" | "activity" | "canSignUp">) {
  const href = userId ? activity : canSignUp ? "/inscription" : "/#rubriques";
  return (
    <Link href={href} prefetch={false}>
      {canSignUp ? "Créer mon compte gratuit" : "Continuer gratuitement"}
    </Link>
  );
}
