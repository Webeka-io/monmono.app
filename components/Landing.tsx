import Image from "next/image";
import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  MessageCircle,
  MessagesSquare,
  PenLine,
  Target,
} from "lucide-react";
import { MetaPixel } from "@/components/marketing/MetaPixel";
import { CookieControls } from "@/components/marketing/CookieControls";
import { MessageFrame } from "@/app/app/paco/MessageFrame";
import { commerceLinks, permissions } from "@/lib/billing/policy";
import { offer } from "@/lib/billing/offer";
import {
  LandingSession,
  LandingHeader,
  Start,
  Trial,
  ProgressPreview,
} from "./LandingControls";

function Example() {
  return (
    <section
      id="exemple"
      className="example"
      aria-labelledby="rubriques"
      tabIndex={-1}
    >
      <div className="character">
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
        <Image
          unoptimized
          loading="eager"
          className="paco"
          src="/monmono/paco-conseil.webp"
          width={1536}
          height={1024}
          fetchPriority="high"
          alt="Paco, le cône orange en chemise de moniteur, te fait un clin d’œil."
        />
        <svg className="fingers" viewBox="0 0 80 72" aria-hidden="true">
          <path
            d="M13 44 21 8M32 50 60 17M45 62 73 52"
            stroke="currentColor"
            strokeWidth="9"
            strokeLinecap="round"
          />
        </svg>
      </div>
      <div className="conversation">
        <h2 id="rubriques" tabIndex={-1}>
          <MessagesSquare aria-hidden strokeWidth={2.5} />
          Exemple de conversation
        </h2>
        <div className="exchange">
          <MessageFrame role="user" label="Inès">
            <p>
              J’ai réussi mon créneau, mais mon moniteur me disait toujours
              quand tourner.
            </p>
          </MessageFrame>
          <MessageFrame role="assistant" label="Paco">
            <p>
              Tu as réussi avec un peu d’aide. La prochaine fois, demande à ton
              moniteur de te laisser annoncer ton repère avant qu’il te donne le
              sien.
            </p>
          </MessageFrame>
        </div>
        <div className="goal">
          <Target aria-hidden size={24} strokeWidth={2.5} />
          <div>
            <h3>Mon objectif pour la prochaine leçon</h3>
            <p>
              Expliquer mon repère pendant un créneau avant l’indication du
              moniteur.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

function Underline() {
  return (
    <svg aria-hidden="true" viewBox="0 0 240 23" className="pencil">
      <path d="M2 14Q67-6 233 4q9 2 4 5Q126 6 16 20Q0 21 2 14ZM79 22Q128 12 205 13Q241 16 211 19Q154 18 79 22Z" />
    </svg>
  );
}

export default function Landing({ discovery }: { discovery: boolean }) {
  const links = commerceLinks();
  const premium = permissions("premium");
  const trial = (
    <Trial
      offer={
        discovery
          ? `À l’inscription, tu peux essayer Premium pendant ${offer.trialDays} jours sans carte bancaire. Confirme ton e-mail pour en profiter.`
          : undefined
      }
    />
  );
  return (
    <div className="landing" id="haut">
      <a className="skip" href="#accueil">
        Aller au contenu
      </a>
      <MetaPixel path="/" />
      <CookieControls banner />
      <LandingSession>
        <LandingHeader />
        <main id="accueil" tabIndex={-1}>
          <div className="cover">
            <div className="sky" aria-hidden="true" />
            <div className="land" aria-hidden="true" />
            <div className="hero wrap">
              <div className="copy">
                <p className="kicker">Paco, ton coach IA pour le permis B</p>
                <h1>
                  <svg className="rays" viewBox="0 0 70 70" aria-hidden="true">
                    <path d="M57 32 53 5Q59 0 64 5L61 32ZM40 43 7 20Q6 13 14 10L45 40ZM33 58 4 61Q0 55 4 51L33 54Z" />
                  </svg>
                  <span>Entre deux leçons,</span> <span>garde le fil</span>{" "}
                  <span className="banner">avec Paco.</span>
                </h1>
                <p className="benefit">
                  Raconte-lui ta dernière conduite, à l’écrit ou en vocal. Paco
                  t’aide à comprendre ce qui a coincé et te donne{" "}
                  <strong>un objectif précis pour ta prochaine leçon.</strong>
                </p>
                <div className="actions">
                  <Start />
                  <a className="show" href="#exemple">
                    Voir un exemple <ArrowDown aria-hidden size={18} />
                  </a>
                </div>
              </div>
              <Example />
            </div>
            <svg
              className="slope"
              viewBox="0 0 1440 55"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path d="M0 5Q340 55 759 31T1440 9V55H0Z" />
            </svg>
          </div>
          <section
            className="wrap method"
            id="fonctionnement"
            aria-labelledby="how-title"
          >
            <h2 id="how-title">
              Comment ça{" "}
              <span>
                marche&nbsp;?
                <Underline />
              </span>
            </h2>
            <ol>
              <li>
                <PenLine aria-hidden />
                <h3>Tu racontes ta leçon</h3>
                <p>
                  Comme Inès, écris ce que tu as réussi et ce qui t’a demandé de
                  l’aide. Tu peux aussi dicter ton récit si l’option est active.
                </p>
              </li>
              <li>
                <MessageCircle aria-hidden />
                <h3>Paco t’aide à comprendre</h3>
                <p>
                  Pour Inès, le déclic, c’est de choisir elle-même quand
                  tourner. Les petits échanges peuvent rester écrits. Si Paco
                  répond en vocal, tu peux aussi lire sa réponse.
                </p>
              </li>
              <li>
                <Target aria-hidden />
                <h3>Tu sais quoi travailler</h3>
                <p>
                  Avant de remonter en voiture, retrouve ton objectif. Après la
                  séance, raconte comment ça s’est passé et compare tes bilans.
                </p>
              </li>
            </ol>
          </section>
          <section className="follow" aria-labelledby="progress-title">
            <div className="wrap">
              <div>
                <h2 id="progress-title">
                  Retrouve tes progrès, leçon après leçon.
                </h2>
                <p>
                  Ton suivi s’appuie sur ce que tu racontes et sur tes réglages.
                  Voici un exemple fictif avec Inès.
                </p>
                <div className="next">
                  <Image
                    loading="lazy"
                    fetchPriority="low"
                    sizes="160px"
                    width={1122}
                    height={1402}
                    src="/monmono/paco-complice.webp"
                    alt="Paco"
                  />
                  <p>
                    Alors Inès, tu as pu annoncer ton repère cette fois&nbsp;?
                  </p>
                </div>
              </div>
              <ProgressPreview />
            </div>
          </section>
          <section
            id="premium"
            className="wrap plans"
            aria-labelledby="plans-title"
          >
            <div>
              <h2 id="plans-title">
                Découverte et{" "}
                <span>
                  Premium
                  <Underline />
                </span>
              </h2>
              <p>
                {trial} Avec le compte gratuit, tu peux noter tes leçons et
                consulter un aperçu de ton suivi.
              </p>
              {premium.fullHistory && (
                <p>
                  Premium te donne accès à tout ton historique d’exercices
                  {premium.personalized && " et à des entraînements ciblés"}.
                  Les messages vocaux, quand ils sont disponibles, ne décomptent
                  pas de minutes d’appel.
                </p>
              )}
            </div>
            <Link href="/premium" prefetch={false} className="outline">
              Voir les offres <ArrowRight aria-hidden size={20} />
            </Link>
          </section>
          <section
            className="wrap questions"
            id="faq"
            aria-labelledby="faq-title"
          >
            <h2 id="faq-title">
              Tu as des{" "}
              <span>
                questions&nbsp;?
                <Underline />
              </span>
            </h2>
            <details>
              <summary>Peut-on écrire plutôt que parler&nbsp;?</summary>
              <p>
                Oui. Écris ton message dans le fil de Paco. Tu peux aussi
                choisir de recevoir uniquement des réponses écrites.
              </p>
            </details>
            <details>
              <summary>Comment lire une réponse sans le son&nbsp;?</summary>
              <p>
                Le texte reste visible dans la conversation, même quand une
                version audio est disponible. Pas besoin de lancer la lecture.
              </p>
            </details>
            <details>
              <summary>Comment Paco reprend-il mon objectif&nbsp;?</summary>
              <p>
                Depuis l’accueil, choisis « Préparer ma leçon avec Paco ». Tu
                retrouves ton objectif dans le fil. Avec Premium et ton accord,
                Paco peut s’appuyer sur tes bilans pour te répondre.
              </p>
            </details>
            <details>
              <summary>Que comprend la découverte&nbsp;?</summary>
              <p>
                {trial} Tu peux garder tes bilans même sans abonnement. Les
                limites de chaque formule sont détaillées dans{" "}
                <Link prefetch={false} href="/premium#comparatif">
                  le comparatif
                </Link>
                .
              </p>
            </details>
            <details>
              <summary>Paco remplace-t-il mon moniteur&nbsp;?</summary>
              <p>
                Non. Utilise Paco entre les séances, à l’arrêt. Seul ton
                moniteur peut observer ta conduite réelle et te guider en
                voiture.
              </p>
            </details>
          </section>
          <section className="closing">
            <h2>Qu’est-ce qui t’a posé problème à ta dernière leçon&nbsp;?</h2>
            <Start />
          </section>
        </main>
      </LandingSession>
      <footer>
        <div className="wrap foot">
          <a
            className="brand"
            href="#haut"
            aria-label="Mon Mono, retour en haut"
          >
            <Image
              unoptimized
              fetchPriority="low"
              src="/monmono/logo-creme.png"
              width={1790}
              height={350}
              alt="Mon Mono"
            />
          </a>
          <div>
            <Link href="/videos-paco" prefetch={false}>
              Vidéos de Paco
            </Link>
            <Link href="/defis" prefetch={false}>
              Défis gratuits
            </Link>
            <a href={links.support ?? "/assistance"}>Assistance</a>
          </div>
          <div>
            <Link href="/premium" prefetch={false}>
              Premium
            </Link>
            <Link href="/app/parametres#mon-abonnement" prefetch={false}>
              Mon abonnement
            </Link>
            <Link href="/app/parametres#mon-abonnement" prefetch={false}>
              Résilier votre contrat
            </Link>
          </div>
          <div>
            <a href={links.cgv ?? "/cgv"}>CGV</a>
            <a href={links.withdrawal ?? "/retractation"}>Se rétracter</a>
            <Link href="/confidentialite" prefetch={false}>
              Confidentialité
            </Link>
            <CookieControls />
          </div>
        </div>
      </footer>
    </div>
  );
}
