"use client";
import { useEffect, useRef, useState } from "react";
import { Download, Share, SquarePlus } from "lucide-react";
import { appleDevice, embedded, standalone } from "@/lib/pwa-client";
import styles from "./reminders.module.css";

const snooze = "monmono-install-until";
const fortnight = 14 * 86400000;
export function postponeInstall() {
  try {
    localStorage.setItem(snooze, String(Date.now() + fortnight));
  } catch {
    /* Stockage facultatif. */
  }
}

export function Install({
  guest = false,
  compact = false,
}: {
  guest?: boolean;
  compact?: boolean;
}) {
  const [visible, show] = useState(false);
  const [help, setHelp] = useState(false);
  const instructions = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (help) instructions.current?.scrollIntoView({ block: "nearest" });
  }, [help]);
  const [waiting, setWaiting] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    function installed() {
      show(false);
    }
    function update() {
      let later = false;
      try {
        later = Number(localStorage.getItem(snooze)) > Date.now();
      } catch {}
      show(!standalone() && (!(guest || compact) || !later));
    }
    const display = matchMedia("(display-mode: standalone)");
    const id = setTimeout(update, 0);
    window.addEventListener("appinstalled", installed);
    window.addEventListener("storage", update);
    display.addEventListener("change", update);
    return () => {
      clearTimeout(id);
      window.removeEventListener("appinstalled", installed);
      window.removeEventListener("storage", update);
      display.removeEventListener("change", update);
    };
  }, [guest, compact]);
  async function install() {
    const intent = window.monMonoPrompt;
    setMessage("");
    if (!intent || embedded()) return setHelp(!help);
    delete window.monMonoPrompt;
    setWaiting(true);
    try {
      await intent.prompt();
      const { outcome } = await intent.userChoice;
      if (outcome === "accepted") {
        window.monMonoInstalled = true;
        show(false);
      } else {
        postponeInstall();
        setMessage("Installation reportée. Tu peux continuer ici.");
        if (guest || compact) show(false);
      }
    } catch {
      setHelp(true);
    } finally {
      setWaiting(false);
    }
  }
  if (!visible) return null;
  const ios = appleDevice();
  return (
    <section
      className={compact ? styles.inline : styles.install}
      aria-label="Installation"
    >
      {!compact && (
        <div className={styles.installTitle}>
          <span aria-hidden />
          <div>
            <strong>Mon Mono sur ton écran d’accueil</strong>
            <p>Retrouve ton prochain défi en un geste.</p>
          </div>
        </div>
      )}
      <div className={styles.actions}>
        <button
          type="button"
          className="secondary"
          disabled={waiting}
          onClick={install}
          aria-expanded={help}
        >
          <Download size={18} aria-hidden /> Installer Mon Mono
        </button>
        {guest && (
          <button
            type="button"
            className="textbtn"
            onClick={() => {
              postponeInstall();
              show(false);
            }}
          >
            Plus tard
          </button>
        )}
      </div>
      {help && (
        <div ref={instructions} className={styles.help} role="status">
          {embedded() && (
            <p>
              Ouvre ce site dans {ios ? "Safari" : "ton navigateur habituel"}{" "}
              depuis le menu de cette application.
            </p>
          )}
          {ios ? (
            <>
              <p>Dans Safari, ouvre le menu si nécessaire, puis choisis</p>
              <p>
                <Share size={18} aria-hidden /> Partager →{" "}
                <SquarePlus size={18} aria-hidden /> Sur l’écran d’accueil →
                Ajouter
              </p>
              <p>
                Active « Ouvrir comme app web » si proposé. Ouvre Mon Mono
                depuis son icône. Tu devras peut-être te reconnecter. Les
                rappels nécessitent iOS ou iPadOS 16.4 ou ultérieur.
              </p>
              {guest && (
                <p>
                  Ton résultat reste dans ce navigateur. Enregistre-le avant de
                  changer d’appareil ou de navigateur.
                </p>
              )}
            </>
          ) : (
            <p>
              Dans le menu de ton navigateur, choisis « Installer l’application
              » ou « Ajouter à l’écran d’accueil ». Si cette option manque,
              essaie Chrome ou Edge, ou continue ici.
            </p>
          )}
        </div>
      )}
      {message && <p role="status">{message}</p>}
      {guest && (
        <small>
          Avec un compte, tu peux aussi choisir tes rappels personnalisés.
        </small>
      )}
    </section>
  );
}
