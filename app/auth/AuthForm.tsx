"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import Link from "next/link";
import { ArrowRight, Eye, EyeOff, MailCheck } from "lucide-react";
import styles from "./auth.module.css";

const actions = {
  signup: "Créer mon compte",
  login: "Me connecter",
  forgot: "Envoyer le lien",
  reset: "Enregistrer le mot de passe",
};
export type Mode = keyof typeof actions;

const subscribe = () => () => {};

export default function AuthForm({ mode, next }: { mode: Mode; next: string }) {
  // The endpoint accepts JSON only. A native POST before hydration loses the
  // intended destination and would leave the learner on a JSON error page.
  const ready = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const [pending, setPending] = useState(false);
  const [visible, setVisible] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setError("");
    setPending(true);
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    try {
      const result = await fetch("/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          ...fields,
          next: mode === "login" || mode === "signup" ? next : undefined,
        }),
      });
      const reply = await result.json();
      if (!result.ok) setError(reply.error || "La demande a échoué. Réessaie.");
      else if (reply.next) {
        // A full navigation clears any earlier account in the router cache.
        window.location.replace(reply.next);
        return;
      } else setSent(true);
    } catch {
      setError("Connexion interrompue. Vérifie ton réseau puis réessaie.");
    }
    setPending(false);
  }

  if (sent) {
    return (
      <div role="status" className={styles.receipt}>
        <MailCheck aria-hidden size={32} />
        <strong>Vérifie tes e-mails</strong>
        {mode === "signup" ? (
          <p>
            Ouvre le lien de confirmation dans ce navigateur pour retrouver ton
            résultat. Si tu as déjà un compte, connecte-toi.
          </p>
        ) : (
          <p>
            Si un compte existe pour cette adresse, tu vas recevoir un lien à
            ouvrir dans ce navigateur.
          </p>
        )}
        <button onClick={() => setSent(false)}>Modifier l’adresse</button>
      </div>
    );
  }
  return (
    <form
      action="/auth/session"
      method="post"
      onSubmit={submit}
      className={styles.form}
      aria-busy={pending}
    >
      {mode !== "reset" && (
        <label>
          Adresse e-mail
          <input
            name="email"
            type="email"
            autoComplete="email"
            maxLength={254}
            required
            autoCapitalize="off"
          />
        </label>
      )}
      {mode !== "forgot" && (
        <div>
          <label htmlFor="password">Mot de passe</label>
          <div className={styles.password}>
            <input
              id="password"
              name="password"
              type={visible ? "text" : "password"}
              required
              minLength={8}
              maxLength={128}
              autoComplete={
                mode === "login" ? "current-password" : "new-password"
              }
              aria-describedby={mode === "login" ? undefined : "password-hint"}
            />
            <button
              type="button"
              onClick={() => setVisible(!visible)}
              aria-label={
                visible ? "Masquer le mot de passe" : "Afficher le mot de passe"
              }
            >
              {visible ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
          </div>
          {mode === "login" ? (
            <Link href="/auth/oubli">Mot de passe oublié ?</Link>
          ) : (
            <small id="password-hint">8 caractères minimum</small>
          )}
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      <button className={styles.submit} disabled={pending || !ready}>
        {pending ? "Un instant…" : actions[mode]}{" "}
        <ArrowRight size={20} aria-hidden />
      </button>
    </form>
  );
}
