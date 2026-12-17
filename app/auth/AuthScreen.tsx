import Link from "next/link";
import Image from "next/image";
import { Brand } from "@/components/Brand";
import { PremiumTrial } from "@/components/PremiumTrial";
import { trialOpen } from "@/lib/billing/trial";
import { configured } from "@/lib/server";
import { internalPath } from "./config";
import AuthForm, { type Mode } from "./AuthForm";
import styles from "./auth.module.css";

const headings = {
  signup: "Crée ton compte",
  login: "Connecte-toi",
  forgot: "Mot de passe oublié ?",
  reset: "Nouveau mot de passe",
};

export type Search = Promise<{ next?: string; notice?: string }>;

export default function AuthScreen({
  mode,
  query,
  expired,
}: {
  mode: Mode;
  query?: Awaited<Search>;
  expired?: boolean;
}) {
  const next = internalPath(query?.next);
  const suffix = next !== "/app" ? "?next=" + encodeURIComponent(next) : "";
  return (
    <main className={styles.page}>
      <Brand />
      <section className={styles.card}>
        <header className={styles.heading}>
          <div>
            <span>
              {next === "/admin/studio-paco"
                ? "Studio Paco"
                : "Ton espace élève"}
            </span>
            <h1>{headings[mode]}</h1>
          </div>
          <Image
            unoptimized
            src="/monmono/paco-complice.webp"
            width={94}
            height={118}
            alt=""
          />
        </header>
        <div className={styles.content}>
          {!configured() ? (
            <>
              <p role="status">
                L’espace élève n’est pas encore disponible ici. Tu peux voir un
                exemple de conversation avec Paco sur l’accueil.
              </p>
              <Link href="/">Retour à l’accueil</Link>
            </>
          ) : expired ? (
            <>
              <p role="alert">
                Ce lien a expiré. Demande un nouveau lien, puis ouvre-le dans le
                même navigateur.
              </p>
              <Link href="/auth/oubli">Demander un lien</Link>
            </>
          ) : (
            <>
              {query?.notice === "lien" && (
                <p role="alert">
                  Ce lien ne peut pas ouvrir ta session. Si ton adresse est
                  confirmée, connecte-toi avec ton mot de passe. Pour le
                  changer, demande un nouveau lien dans ce navigateur.
                </p>
              )}
              {mode === "signup" && (
                <p>
                  {trialOpen() ? (
                    <PremiumTrial />
                  ) : (
                    "Raconte ta conduite à Paco et prépare ta prochaine leçon."
                  )}
                </p>
              )}
              {mode === "forgot" && (
                <p>
                  Entre l’adresse de ton compte pour recevoir un lien de
                  réinitialisation.
                </p>
              )}
              <AuthForm next={next} mode={mode} />
              <p className={styles.switch}>
                {mode === "login" ? (
                  <>
                    Pas encore de compte ?{" "}
                    <Link href={"/inscription" + suffix}>Je m’inscris</Link>
                  </>
                ) : (
                  <Link href={"/connexion" + suffix}>
                    Retour à la connexion
                  </Link>
                )}
              </p>
            </>
          )}
        </div>
      </section>
      <Link href="/confidentialite">Tes données et ta vie privée</Link>
    </main>
  );
}
