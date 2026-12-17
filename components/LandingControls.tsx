"use client";
import { useRef, useState } from "react";
import { Menu, UserRound, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

export function LandingHeader({ connected }: { connected: boolean }) {
  const [menu, setMenu] = useState(false);
  const nav = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  return (
    <header
      className="wrap"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setMenu(false);
      }}
      onKeyDown={(e) => {
        if (menu && e.key === "Escape") {
          setMenu(false);
          toggle.current?.focus();
        }
      }}
    >
      <a
        className="brand"
        href="#haut"
        aria-label="Mon Mono, accueil"
        onClick={() => setMenu(false)}
      >
        <Image
          unoptimized
          loading="eager"
          src="/monmono/logo.png"
          width={1790}
          height={350}
          alt="Mon Mono"
        />
      </a>
      <Link
        prefetch={false}
        href={connected ? "/app" : "/connexion"}
        className="login outline"
      >
        <UserRound size={19} strokeWidth={2.5} aria-hidden />
        {connected ? "Mon espace" : "Se connecter"}
      </Link>
      <button
        type="button"
        className="hamburger"
        ref={toggle}
        onClick={(event) => {
          setMenu(!menu);
          if (!menu && !event.detail)
            requestAnimationFrame(() =>
              nav.current?.querySelector("a")?.focus(),
            );
        }}
        aria-expanded={menu}
        aria-label={menu ? "Fermer le menu" : "Ouvrir le menu"}
        aria-controls="navigation"
      >
        {menu ? <X aria-hidden /> : <Menu aria-hidden />}
      </button>
      <nav
        id="navigation"
        className={menu ? "open" : ""}
        onClick={() => setMenu(false)}
        ref={nav}
        aria-label="Navigation principale"
      >
        <a href="#fonctionnement">Comment ça marche&nbsp;?</a>
        <a href="#premium">Premium</a>
        <a href="#faq">FAQ</a>
      </nav>
    </header>
  );
}

export function ProgressPreview() {
  const [progress, setProgress] = useState(true);
  return (
    <div className="notebook">
      <div role="group" aria-label="Exemple de suivi d’Inès" className="switch">
        <button
          type="button"
          aria-pressed={!progress}
          onClick={() => setProgress(false)}
        >
          Objectifs
        </button>
        <button
          type="button"
          aria-pressed={progress}
          onClick={() => setProgress(true)}
        >
          Progression
        </button>
      </div>
      <dl aria-live="polite">
        <dt>12 juin</dt>
        <dd>
          {progress
            ? "Mon moniteur m’a dit quand tourner."
            : "Annoncer mon repère avant que mon moniteur m’aide."}
        </dd>
        <dt>19 juin</dt>
        <dd>
          {progress
            ? "J’ai annoncé mon repère. Mon moniteur m’a confirmé que c’était le bon moment."
            : "Retrouver mon repère sur une autre place de stationnement."}
        </dd>
      </dl>
    </div>
  );
}
