"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Cookie, X } from "lucide-react";
import { remember, useChoice, useBanner } from "@/lib/marketing/consent";
import styles from "./CookieControls.module.css";

const current = {
  accepted: "Tu as accepté les cookies publicitaires sur ce navigateur.",
  refused: "Tu as refusé les cookies publicitaires sur ce navigateur.",
  unknown: "Aucun choix confirmé sur ce navigateur.",
  loading: "Vérification de ton choix…",
};

export function CookieControls({ banner = false }: { banner?: boolean }) {
  const choice = useChoice();
  const available = useBanner();
  const title = useId();
  const description = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal();
  }, [open]);

  function close() {
    if (banner) setDismissed(true);
    else dialog.current?.close();
  }

  async function save(next: "accepted" | "refused") {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      if (await remember(next)) {
        dialog.current?.close();
      } else {
        setFailed(true);
      }
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  const inactive = !available && choice !== "loading";
  const controls = (
    <div className={styles.controls}>
      <div className={styles.explanation}>
        <h2 id={title}>
          <Cookie aria-hidden="true" size={23} />
          Cookies publicitaires
        </h2>
        <p id={description}>
          Ces cookies nous aident à mesurer l’efficacité de nos publicités.{" "}
          <a
            href="/confidentialite#cookies-publicitaires"
            onClick={() => dialog.current?.close()}
          >
            En savoir plus
          </a>
        </p>
        {!banner && (
          <p className={styles.current}>
            {inactive
              ? "La mesure publicitaire est désactivée ou indisponible."
              : current[choice]}
          </p>
        )}
      </div>
      {(!inactive || choice === "accepted") && (
        <div className={styles.buttons} aria-busy={busy}>
          <button
            type="button"
            className={styles.refuse}
            aria-disabled={busy}
            onClick={() => save("refused")}
          >
            Tout refuser
          </button>
          <button
            type="button"
            aria-disabled={busy}
            disabled={inactive}
            onClick={() => save("accepted")}
          >
            Tout accepter
          </button>
        </div>
      )}
      <button
        type="button"
        className={styles.close}
        onClick={close}
        aria-label={banner ? "Fermer le bandeau" : "Fermer"}
      >
        <X aria-hidden="true" size={20} />
      </button>
      {busy && (
        <p className={styles.saving} role="status">
          Enregistrement de ton choix…
        </p>
      )}
      {failed && (
        <p className={styles.error} role="alert">
          Impossible de confirmer ton choix. Vérifie ta connexion et les
          réglages de ton navigateur puis réessaie. Tu peux continuer à utiliser
          Mon Mono.
        </p>
      )}
    </div>
  );

  if (banner) {
    if (!available || dismissed || (choice !== "unknown" && !busy && !failed))
      return null;
    return createPortal(
      <section
        className={styles.banner}
        aria-labelledby={title}
        aria-describedby={description}
        onKeyDown={(event) => {
          if (event.key === "Escape") close();
        }}
      >
        {controls}
      </section>,
      document.body,
    );
  }

  return (
    <>
      <button
        ref={trigger}
        type="button"
        aria-haspopup="dialog"
        className={styles.manage}
        onClick={() => {
          setFailed(false);
          setOpen(true);
        }}
      >
        Gérer mes cookies
      </button>
      {open &&
        createPortal(
          <dialog
            ref={dialog}
            className={styles.dialog}
            aria-labelledby={title}
            aria-describedby={description}
            onClose={() => {
              setOpen(false);
              // L’événement close peut arriver après le prochain geste clavier.
              // Respecter le nouveau focus si la personne a déjà navigué.
              if (document.activeElement === document.body)
                trigger.current?.focus({ preventScroll: true });
            }}
          >
            {controls}
          </dialog>,
          document.body,
        )}
    </>
  );
}
