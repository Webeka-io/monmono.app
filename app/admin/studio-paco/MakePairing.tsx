import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Copy, ExternalLink, KeyRound } from "lucide-react";
import { useStudio } from "./common";

// The cleartext credential stays in this tab until the admin pastes it in Make.
// No persistent browser storage, URL parameter, log or server response contains it.
export function MakePairing() {
  const { s } = useStudio();
  const key = useRef("");
  const [created, setCreated] = useState(false);
  const [copied, setCopied] = useState(false);
  const [manual, setManual] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [saved, setSaved] = useState(false);
  const paired = saved || s.settings.makePairing === "paired";
  const url = s.settings.makeConnectUrl;

  useEffect(() => {
    if (!created || paired) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [created, paired]);

  async function copy() {
    if (!key.current) {
      key.current = btoa(
        String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))),
      )
        .replaceAll("+", "-")
        .replaceAll("/", "_")
        .replace(/=+$/, "");
      setCreated(true);
    }
    try {
      await navigator.clipboard.writeText(key.current);
      setCopied(true);
      setManual(false);
    } catch {
      setManual(true);
    }
  }

  async function save() {
    if (!key.current || pending) return;
    setPending(true);
    setMessage("");
    try {
      const hash = await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(key.current),
      );
      const digest = Array.from(new Uint8Array(hash), (byte) =>
        byte.toString(16).padStart(2, "0"),
      ).join("");
      const response = await fetch("/api/studio-paco/pairing", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-studio-user": s.userId,
        },
        body: JSON.stringify({ digest }),
        redirect: "error",
        cache: "no-store",
      });
      const result = await response.json();
      if (!response.ok || result.paired !== true) {
        setMessage(
          result.error ||
            "Enregistrement impossible. Vérifie ton accès au Studio.",
        );
        return;
      }
      key.current = "";
      setSaved(true);
    } catch {
      setMessage("Connexion interrompue. Garde cet onglet ouvert et réessaie.");
    } finally {
      setPending(false);
    }
  }

  if (paired)
    return (
      <section className="card stack" role="status">
        <h2>
          <CheckCircle2 size={20} /> Clé Make enregistrée dans le Studio
        </h2>
        <p>
          La clé seule ne déclenche aucun envoi. Le scénario doit réussir son
          contrôle à 18 h et chaque vidéo doit être validée puis programmée.
        </p>
      </section>
    );
  if (!url) return null;
  return (
    <section className="card stack" aria-labelledby="pair-title">
      <h2 id="pair-title">
        <KeyRound size={20} /> Relier le Studio à Make
      </h2>
      <p>
        Garde cette page ouverte pendant les trois étapes. La clé est créée dans
        ton navigateur. Seule son empreinte sera enregistrée ici.
      </p>
      <ol>
        <li>
          <button
            type="button"
            className="primary"
            onClick={copy}
            disabled={pending}
          >
            <Copy size={16} />{" "}
            {created ? "Recopier la même clé" : "Créer et copier la clé"}
          </button>
          {copied && !manual && <span role="status"> Clé copiée.</span>}
          {manual && (
            <label>
              Copie la clé manuellement et colle-la uniquement dans Make.
              <input
                readOnly
                autoComplete="off"
                spellCheck={false}
                ref={(field) => {
                  if (field) field.value = key.current;
                }}
                onFocus={(e) => e.currentTarget.select()}
              />
            </label>
          )}
        </li>
        <li>
          <a href={url} target="_blank" rel="noopener noreferrer">
            Ouvrir la connexion Make <ExternalLink size={16} />
          </a>{" "}
          et choisir « API key ». Colle la clé dans le champ de valeur, choisis
          « Header » et saisis <code>X-Paco-Key</code> comme nom. Limite le
          domaine autorisé à <code>www.monmono.app</code>. Enregistre dans Make
          puis reviens ici.
        </li>
        <li>
          <button type="button" disabled={!created || pending} onClick={save}>
            {pending
              ? "Enregistrement…"
              : "J’ai enregistré la clé dans Make, confirmer dans le Studio"}
          </button>
        </li>
      </ol>
      {message && <p role="alert">{message}</p>}
      <small>
        La diffusion reste suspendue. Chaque vidéo devra être visionnée et
        validée avant programmation.
      </small>
    </section>
  );
}
