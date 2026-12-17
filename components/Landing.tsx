"use client";
import { MetaPixel } from "@/components/marketing/MetaPixel";
import { CookieControls } from "@/components/marketing/CookieControls";
import Image from "next/image";
import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { ExercisePlayer, Film, Presentation } from "./ExercisePlayer";
import { publicExercises } from "@/lib/catalog";
import { useLandingSession } from "./useLandingSession";
type Page = "defi" | "presentation" | "film" | "examen" | "chiffre";
export default function Landing() {
  const connected = useLandingSession();
  const [menu, setMenu] = useState(false);
  const nav = useRef<HTMLElement>(null),
    toggle = useRef<HTMLButtonElement>(null);
  const modal = useRef<HTMLDialogElement>(null);
  const [page, setPage] = useState<Page | null>(null);
  const trigger = useRef<HTMLElement | null>(null);
  useEffect(() => {
    function resize() {
      if (innerWidth > 1070) setMenu(false);
    }
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape" && menu) {
        setMenu(false);
        toggle.current?.focus();
      }
    }
    window.addEventListener("keydown", escape);
    window.addEventListener("resize", resize);
    return () => {
      window.removeEventListener("resize", resize);
      window.removeEventListener("keydown", escape);
    };
  }, [menu]);
  function open(next: Page) {
    setMenu(false);
    if (!modal.current?.open) {
      trigger.current = document.activeElement as HTMLElement;
      modal.current?.showModal();
    }
    setPage(next);
  }
  return (
    <div className="landing">
      <svg
        className="defs"
        aria-hidden="true"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <symbol id="flag" viewBox="0 0 32 32">
            <g
              transform="rotate(-10 16 16)"
              stroke="currentColor"
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path
                fill="none"
                d="M5 29V4m0 1C14-1 18 10 28 4v15c-10 6-14-5-23 1Z"
              />
              <path
                stroke="none"
                fill="currentColor"
                d="M5 5q3-2 6-1.6v5Q8 8 5 10zm6 3.4 5.6 1.6v5L11 13.4zm5.6-3.4 5.8 1.1v5L16.6 10zm5.8 6.1Q25 11 28 9v5q-3 2-5.6 2.1zM5 15q3-2 6-1.6v5Q8 18 5 20zm11.6 0 5.8 1.1v5L16.6 20z"
              />
            </g>
          </symbol>
          <symbol id="play" viewBox="0 0 24 24">
            <path
              d="M6 4.7C6 3.3 7.5 2.55 8.7 3.3l11 7.25a1.7 1.7 0 0 1 0 2.9l-11 7.25C7.5 21.45 6 20.7 6 19.3Z"
              fill="currentColor"
            />
          </symbol>
          <symbol id="shine" viewBox="0 0 44 50">
            <path
              fill="currentColor"
              d="M22 0C25 20 26 21 44 25 26 28 25 30 22 50 19 30 18 28 0 25 18 21 19 20 22 0Z"
            />
          </symbol>
          <symbol id="account" viewBox="0 0 24 24">
            <g
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="7" r="4.3" />
              <path d="M3.9 21c0-4 3.6-6.8 8.1-6.8s8.1 2.8 8.1 6.8Z" />
            </g>
          </symbol>
          <symbol id="cross" viewBox="0 0 24 24">
            <path
              d="m5 5 14 14m0-14L5 19"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
          </symbol>
          <symbol id="pencil" viewBox="0 0 240 23">
            <path
              d="M2 14Q67-6 233 4q9 2 4 5Q126 6 16 20Q0 21 2 14ZM79 22Q128 12 205 13Q241 16 211 19Q154 18 79 22Z"
              fill="currentColor"
            />
          </symbol>
        </defs>
      </svg>
      <a className="skip" href="#accueil">
        Aller au contenu
      </a>
      <MetaPixel path="/" />
      <CookieControls banner />
      <div className="cover" id="haut">
        <header
          className="wrap"
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) setMenu(false);
          }}
        >
          <a className="brand" href="#haut" aria-label="Mon Mono, accueil">
            <Image
              unoptimized
              loading="eager"
              src="/monmono/logo.png"
              width="1790"
              height="350"
              alt="Mon mono"
            />
          </a>
          <nav
            id="navigation"
            className={menu ? "open" : ""}
            onClick={() => setMenu(false)}
            ref={nav}
            aria-label="Navigation principale"
          >
            <a href="#rubriques">Les rubriques</a>
            <a href="#fonctionnement">Comment ça marche ?</a>
            <Link href="/videos-paco" prefetch={false}>
              Vidéos de Paco
            </Link>
            <Link href="/premium" prefetch={false}>
              Premium
            </Link>
            <a href="#faq">FAQ</a>
          </nav>
          <a
            href={connected === false ? "/connexion" : "/app"}
            className="login outline"
          >
            <svg aria-hidden="true">
              <use href="#account" />
            </svg>
            <span>{connected ? "Mon espace" : "Se connecter"}</span>
          </a>
          <button
            className="hamburger"
            ref={toggle}
            onClick={(e) => {
              setMenu(!menu);
              if (!menu && !e.detail)
                requestAnimationFrame(() =>
                  nav.current?.querySelector("a")?.focus(),
                );
            }}
            aria-expanded={menu}
            aria-label={menu ? "Fermer le menu" : "Ouvrir le menu"}
            aria-controls="navigation"
          >
            <i></i>
            <i></i>
            <i></i>
          </button>
        </header>
        <div className="sky" aria-hidden="true"></div>
        <div className="sun" aria-hidden="true"></div>
        <div className="land" aria-hidden="true"></div>
        <section className="hero wrap" id="accueil" aria-labelledby="titre">
          <div className="copy">
            <h1 id="titre">
              <span className="topline">Décroche</span>{" "}
              <span className="banner">ton permis&nbsp;!</span>
              <svg className="rays" viewBox="0 0 70 70" aria-hidden="true">
                <path d="M57 32 53 5Q59 0 64 5L61 32ZM40 43 7 20Q6 13 14 10L45 40ZM33 58 4 61Q0 55 4 51L33 54Z" />
              </svg>
            </h1>
            <p>
              Entre deux leçons de conduite, progresse avec les défis et les
              conseils de <strong>Paco, ton moniteur de poche.</strong>
            </p>
            <div className="actions">
              <button className="primary outline" onClick={() => open("defi")}>
                <svg aria-hidden="true">
                  <use href="#flag" />
                </svg>
                Relever un défi
              </button>
              <button className="watch" onClick={() => open("presentation")}>
                <span className="play">
                  <svg aria-hidden="true">
                    <use href="#play" />
                  </svg>
                </span>
                Voir la vidéo
              </button>
            </div>
          </div>
          <div className="character">
            <Image
              unoptimized
              loading="eager"
              className="paco"
              src="/monmono/paco-conseil.webp"
              width="1536"
              height="1024"
              fetchPriority="high"
              alt="Paco, le cône orange en chemise de moniteur, te fait un clin d’œil."
            />
            <div className="annotation" aria-hidden="true">
              Moi, c’est Paco !
              <svg viewBox="0 0 130 72">
                <path
                  d="M6 4q-3 61 114 42m-23-14q15 8 27 12-10 9-21 21"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="5.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <svg className="fingers" viewBox="0 0 80 72" aria-hidden="true">
              <path
                d="M13 44 21 8M32 50 60 17M45 62 73 52"
                stroke="currentColor"
                strokeWidth="9"
                strokeLinecap="round"
              />
            </svg>
            <svg className="star s1" aria-hidden="true">
              <use href="#shine" />
            </svg>
            <svg className="star s2" aria-hidden="true">
              <use href="#shine" />
            </svg>
            <svg className="star s3" aria-hidden="true">
              <use href="#shine" />
            </svg>
            <svg className="star s4" aria-hidden="true">
              <use href="#shine" />
            </svg>
          </div>
        </section>
        <svg
          className="slope"
          viewBox="0 0 1440 55"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path d="M0 5Q340 55 759 31T1440 9V55H0Z" />
        </svg>
      </div>
      <main>
        <section
          id="rubriques"
          className="wrap sections"
          aria-labelledby="rub-title"
        >
          <h2 id="rub-title">
            {"Les rubriques de "}
            <span className="marked">
              Paco
              <svg aria-hidden="true">
                <use href="#pencil" />
              </svg>
            </span>
          </h2>
          <div className="cards">
            <button className="topic quiz" onClick={() => open("defi")}>
              <span className="topic-name">Le défi</span>
              <span className="desc">
                Teste tes réflexes en situation de conduite.
              </span>
              <span className="link">Jouer</span>
              <Image
                unoptimized
                loading="lazy"
                fetchPriority="low"
                width="200"
                height="200"
                className="obj"
                src="/monmono/chrono.svg"
                alt=""
              />
              <svg className="twinkle" aria-hidden="true">
                <use href="#shine" />
              </svg>
            </button>
            <button className="topic exam" onClick={() => open("examen")}>
              <span className="topic-name">À l’examen</span>
              <span className="desc">Découvre ce qui t’attend le jour J.</span>
              <span className="link">Me préparer</span>
              <span className="obj permit" aria-hidden="true">
                <span className="permit-flag">F</span>
                <span className="permit-title">PERMIS DE CONDUIRE</span>
                <span className="avatar">
                  <Image
                    loading="lazy"
                    fetchPriority="low"
                    sizes="160px"
                    width="1122"
                    height="1402"
                    src="/monmono/paco-complice.webp"
                    alt=""
                  />
                </span>
                <i></i>
                <b></b>
                <em>B</em>
              </span>
              <svg className="twinkle" aria-hidden="true">
                <use href="#shine" />
              </svg>
            </button>
            <button className="topic stats" onClick={() => open("chiffre")}>
              <span className="topic-name">Le chiffre</span>
              <span className="desc">
                Combien de points pour avoir ton permis&nbsp;?
              </span>
              <span className="link">Répondre</span>
              <Image
                unoptimized
                loading="lazy"
                fetchPriority="low"
                width="200"
                height="200"
                className="obj"
                src="/monmono/compteur.svg"
                alt=""
              />
              <svg className="twinkle" aria-hidden="true">
                <use href="#shine" />
              </svg>
            </button>
          </div>
        </section>
        <section
          className="method"
          id="fonctionnement"
          aria-labelledby="how-title"
        >
          <div className="wrap method-in">
            <div className="method-art">
              <div className="orbit"></div>
              <Image
                loading="lazy"
                fetchPriority="low"
                sizes="(max-width: 720px) 220px, 430px"
                src="/monmono/paco-volant.webp"
                width="1086"
                height="1448"
                alt="Paco sourit au volant."
              />
              <svg className="star a1" aria-hidden="true">
                <use href="#shine" />
              </svg>
              <svg className="star a2" aria-hidden="true">
                <use href="#shine" />
              </svg>
            </div>
            <div className="how">
              <h2 id="how-title">Comment ça marche&nbsp;?</h2>
              <ol>
                <li>
                  <strong>On fait le point sur ta situation.</strong>
                  Tu dis à Paco où tu en es, ce que tu maîtrises déjà et ce que
                  tu aimerais travailler.
                </li>
                <li>
                  <strong>Paco t’accompagne pendant ta formation.</strong>
                  Après chaque leçon, tu fais le bilan avec Paco. Il suit tes
                  progrès et te propose un exercice adapté.
                </li>
                <li>
                  <strong>Tu passes le permis en confiance.</strong>
                  Tu révises les priorités, les contrôles et les manœuvres pour
                  mettre toutes les chances de ton côté le jour J.
                </li>
              </ol>
              <button className="primary outline" onClick={() => open("defi")}>
                <svg aria-hidden="true">
                  <use href="#flag" />
                </svg>
                Essayer le défi
              </button>
            </div>
          </div>
        </section>
        <section
          className="wrap questions"
          id="faq"
          aria-labelledby="faq-title"
        >
          <h2 id="faq-title">
            {"Tu as des "}
            <span className="marked">
              questions&nbsp;?
              <svg aria-hidden="true">
                <use href="#pencil" />
              </svg>
            </span>
          </h2>
          <details>
            <summary>À qui s’adresse Mon Mono&nbsp;?</summary>
            <p>
              À toi si tu prépares le permis B en France. Tu peux t’entraîner
              dès tes premières leçons ou revoir un point précis avant l’examen,
              en boîte manuelle comme en automatique.
            </p>
          </details>
          <details>
            <summary>Faut-il un compte pour essayer le défi&nbsp;?</summary>
            <p>
              Tu peux jouer gratuitement et sans inscription. Lance le défi,
              choisis une réponse et découvre tout de suite la correction de
              Paco.
            </p>
          </details>
          <details>
            <summary>
              Est-ce que ça remplace mes leçons de conduite&nbsp;?
            </summary>
            <p>
              Non. Mon Mono t’aide à revoir des situations entre tes leçons.
              Avec ton moniteur, tu peux ensuite travailler les mêmes réflexes
              en voiture.
            </p>
          </details>
          <details>
            <summary>Je me suis trompé, je peux recommencer&nbsp;?</summary>
            <p>
              Oui. Après la correction, choisis « Rejouer » pour observer la
              scène une nouvelle fois. Tu peux aussi revoir l’explication en
              vidéo.
            </p>
          </details>
        </section>
      </main>
      <footer>
        <div className="wrap foot">
          <a
            className="brand"
            href="#haut"
            aria-label="Mon Mono, retour en haut"
          >
            <Image
              unoptimized
              loading="lazy"
              fetchPriority="low"
              src="/monmono/logo-creme.png"
              width="1790"
              height="350"
              alt="Mon mono"
            />
          </a>
          <span>© 2026 Mon Mono</span>
          <Link href="/premium" prefetch={false}>
            Premium
          </Link>
          <Link href="/app/parametres#mon-abonnement" prefetch={false}>
            Résilier votre contrat
          </Link>
          <CookieControls />
          <a href="#haut">Retour en haut</a>
        </div>
      </footer>

      <dialog
        ref={modal}
        id="modal"
        aria-labelledby="dialog-title"
        data-page={page}
        onClose={() => {
          setPage(null);
          trigger.current?.focus({ preventScroll: true });
        }}
        onClick={(e) => {
          if (e.target !== e.currentTarget) return;
          const b = e.currentTarget.getBoundingClientRect();
          if (
            e.clientX < b.left ||
            e.clientX > b.right ||
            e.clientY < b.top ||
            e.clientY > b.bottom
          )
            e.currentTarget.close();
        }}
      >
        <button
          className="close outline"
          aria-label="Fermer"
          onClick={() => modal.current?.close()}
        >
          <svg aria-hidden="true">
            <use href="#cross" />
          </svg>
        </button>
        <div id="panel">
          {page === "presentation" ? (
            <Presentation />
          ) : page === "film" ? (
            <Film />
          ) : (
            page && (
              <ExercisePlayer
                key={page}
                exercise={publicExercises.find(
                  (x) => x.id === (page === "defi" ? "cycliste" : page),
                )!}
                open={open}
                connected={connected}
              />
            )
          )}
        </div>
      </dialog>
    </div>
  );
}
