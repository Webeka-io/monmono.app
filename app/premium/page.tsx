import { MetaPixel } from "@/components/marketing/MetaPixel";
import { CookieControls } from "@/components/marketing/CookieControls";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { offer } from "@/lib/billing/offer";
import { getPremiumPage } from "@/lib/billing/page";
import { legacySchema } from "@/lib/billing/policy";
import Action, { Offers } from "./Action";
import Return from "./Return";
import { settings, Terms, type Details } from "./Terms";
import s from "./premium.module.css";

export const dynamic = "force-dynamic";
type Props = { searchParams: Promise<{ billing?: string | string[] }> };
export async function generateMetadata({
  searchParams,
}: Props): Promise<Metadata> {
  const title = "Mon Mono Premium | Prépare ta prochaine leçon avec Paco";
  const description =
    "Compare les offres de Mon Mono pour retrouver tes objectifs, suivre tes leçons de conduite et échanger avec Paco.";
  const index =
    process.env.VERCEL_ENV === "production" && !(await searchParams).billing;
  return {
    title,
    description,
    alternates: { canonical: "https://www.monmono.app/premium" },
    robots: { index, follow: index },
    openGraph: { title, description, locale: "fr_FR" },
  };
}

function Logo({ footer = false }: { footer?: boolean }) {
  return (
    <Link href="/" aria-label="Mon Mono, accueil" className={s.logo}>
      <Image
        unoptimized
        loading="eager"
        src={footer ? "/monmono/logo-creme.png" : "/monmono/logo.png"}
        width={1790}
        height={350}
        alt="Mon Mono"
      />
    </Link>
  );
}

function Paco() {
  return (
    <div className={s.art} aria-hidden="true">
      <Image
        unoptimized
        loading="eager"
        fetchPriority="high"
        src="/monmono/paco-complice.webp"
        width={1122}
        height={1402}
        alt=""
      />
      <svg viewBox="0 0 450 470" fill="var(--cream)">
        <path d="M75 127q-7 12-10 6l-24-20q-1-8 9-10zm10-19-9-33q0-9 12-7l5 37q-1 6-8 3m-31 45-36-5q-5-8 1-13l37 10q5 5-2 8" />
        <path d="M355 40q3 27 24 30-21 2-24 30-2-28-24-30 22-3 24-30M410 149q3 19 18 21-15 3-18 21-2-18-18-21 16-2 18-21M45 326q3 22 22 25-19 2-22 25-3-23-22-25 19-3 22-25" />
      </svg>
    </div>
  );
}

function introduction({ billing, context, voice, video }: Details) {
  if (billing.status === "unavailable")
    return "Impossible de vérifier ton abonnement pour le moment. Retrouve tes paramètres ou reviens un peu plus tard.";
  if (["past_due", "unpaid", "incomplete"].includes(billing.status ?? ""))
    return "Une facture est en attente. Tu peux régulariser ton abonnement sans en souscrire un deuxième.";
  if (billing.active)
    return billing.cancellation
      ? "Ton accès Premium reste actif jusqu’à la fin de la période payée."
      : "Ton abonnement est actif.";
  if (billing.subscribed)
    return "Tu as déjà un abonnement. Vérifie son état dans tes paramètres.";
  if (billing.pilot)
    return "Ton accès pilote inclut déjà l’historique complet et les exercices ciblés, sans abonnement Premium.";
  if (context === "video" && video)
    return "Revois la situation en vidéo avec Paco et repère les indices à observer au volant.";
  if (context === "exam" && voice)
    return "Entraîne-toi à répondre à l’oral avec Paco et repère les points à revoir avant l’examen.";
  if (context === "voice" && voice)
    return (
      "Parle à Paco pendant " +
      paidMinutes +
      " minutes par mois pour préparer ta leçon ou en faire le bilan."
    );
  if (context === "debrief")
    return "Garde le fil de tes bilans pour voir ce que tu maîtrises et ce qu’il te reste à travailler.";
  if (context === "progress")
    return "Repars de ton dernier objectif et compare tes bilans pour voir tes progrès depuis ta première leçon.";
  return "Le compte gratuit te permet de suivre ton dernier objectif sans limite de durée. Avec Premium, retrouve l’historique de tes bilans et des exercices adaptés à tes priorités.";
}

function Hero({ details }: { details: Details }) {
  const { billing } = details;
  const member = billing.active || billing.subscribed;
  return (
    <section className={s.hero}>
      <div className={s.title}>
        <span className={s.label}>Mon Mono Premium</span>
        <h1>
          Prépare ta prochaine leçon <em>avec Paco.</em>
        </h1>
      </div>
      <Paco />
      <div className={s.description}>
        <p className={s.intro}>{introduction(details)}</p>
        {billing.mode === "test" && (billing.checkout || member) && (
          <strong className={s.test}>Mode test · Aucun paiement réel</strong>
        )}
        <Action details={details} />
      </div>
    </section>
  );
}

const freeMinutes = offer.free / 60,
  paidMinutes = offer.premium / 60;
function Compare({ details }: { details: Details }) {
  const {
    chat,
    analysis,
    dictationSeconds,
    voice,
    video,
    limits: { free, paid },
  } = details;
  function amounts(rule: { day?: number | null; month: number | null }) {
    if (!rule.month || rule.day === 0) return "Désactivé";
    return (
      (rule.day ? rule.day + " par jour et " : "") + rule.month + " par mois"
    );
  }
  function vocaux(paid: boolean) {
    const rule = paid ? details.replyLimits?.paid : details.replyLimits?.free;
    if (!rule) return "À confirmer";
    if (!rule.generations || !rule.characters) return "Désactivé";
    return [
      rule.generations === 1 ? "1 vocal" : rule.generations + " vocaux",
      "et",
      rule.characters.toLocaleString("fr-FR"),
      paid ? "caractères par mois" : "caractères à vie par compte",
    ].join(" ");
  }
  const rows = [
    ["Bilan manuel et objectif de séance", "Inclus", "Inclus"],
    [
      "Suivi de tes leçons",
      "Dernier objectif et journal selon tes réglages",
      "Historique complet des séances validées, heures déclarées et suivi par compétence",
    ],
    ["Réponses IA dans le fil", amounts(free.chat), amounts(paid.chat), !chat],
    [
      dictationSeconds
        ? `Messages vocaux (dictée de ${dictationSeconds} s maximum)`
        : "Messages vocaux (dictée)",
      free.transcribe.lifetime ? "Une dictée à vie par compte" : "Désactivée",
      amounts(paid.transcribe),
      !dictationSeconds,
    ],
    [
      "Vocaux de Paco dans le fil",
      vocaux(false),
      vocaux(true),
      !details.replies,
    ],
    [
      "Appels en direct avec Paco",
      freeMinutes + " minutes à vie",
      paidMinutes + " minutes par mois",
      !voice,
    ],
    [
      legacySchema()
        ? "Analyses de leçons par l’IA"
        : "Analyses IA et corrections de l’oral",
      amounts(free.analysis) + " pour les leçons",
      amounts(paid.analysis) + " au total",
      !analysis,
    ],
    [
      "Exercices",
      "Défi du jour et dernier résultat",
      "Exercices ciblés et historique des résultats",
    ],
    [
      "Défis vidéo",
      "Un nouveau défi par jour, à refaire à volonté",
      "Catalogue publié et relectures",
      !video,
    ],
    [
      "Examen",
      "Activités gratuites",
      "Préparation ciblée et retour sur l’épreuve",
    ],
  ] as const;
  return (
    <section id="comparatif" className={s.compare}>
      <div className={s.example}>
        <Image
          unoptimized
          width={200}
          height={200}
          src="/monmono/chrono.svg"
          alt=""
        />
        <div>
          <h2>Tu travailles ton créneau&nbsp;?</h2>
          <p>
            Note quand ton moniteur a dû te guider. À la prochaine leçon, essaie
            de lui annoncer ton repère. Avec Premium, compare les remarques que
            tu as notées à chaque séance.
          </p>
        </div>
      </div>
      <h2 id="compare-title">
        Gratuit ou <em>Premium&nbsp;?</em>
      </h2>
      <table aria-labelledby="compare-title">
        <thead>
          <tr>
            <th scope="col">Ton compte</th>
            <th scope="col">Gratuit</th>
            <th scope="col">Premium</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, free, paid, unavailable]) => (
            <tr key={label}>
              <th scope="row">
                {label}
                {unavailable && (
                  <small className={s.unavailable}>
                    Indisponible actuellement
                  </small>
                )}
              </th>
              <td>{free}</td>
              <td>{paid}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className={s.fineprint}>
        Dans le fil, chaque transcription d’un message vocal utilise une dictée.
        Une réponse de l’IA compte comme une question. Seuls les appels en
        direct consomment des minutes. Si Paco propose une réponse audio, tu
        peux aussi la lire.
      </p>
      {chat && paid.chat.day > 0 && paid.chat.month > 0 && (
        <p>
          Avec Premium, si tu actives l’aide IA et les bilans, Paco peut
          s’appuyer sur tes dernières leçons pour préparer la suivante.
        </p>
      )}
      <p className={s.fineprint}>
        Pour chaque fonction, la première limite atteinte s’applique. Les jours
        et les mois gratuits suivent l’heure de Paris. En Premium, un nouveau
        solde s’ouvre chaque mois à la date anniversaire, même si tu paies
        plusieurs mois d’avance.
      </p>
      <p>
        Tu peux toujours écrire ton bilan à la main. Aucun dépassement facturé.
      </p>
    </section>
  );
}

function Faq({ details }: { details: Details }) {
  const { voice, withdrawal, cgv, support } = details;
  return (
    <section id="faq" className={s.faq} aria-labelledby="faq-title">
      <h2 id="faq-title">Tu as des questions&nbsp;?</h2>
      <details>
        <summary>
          Combien de temps puis-je garder le compte gratuit&nbsp;?
        </summary>
        <p>
          Aussi longtemps que tu veux, sans carte bancaire. Tu gardes le défi du
          jour, le bilan écrit et ton dernier objectif. Les échanges avec Paco
          respectent les limites du <a href="#comparatif">comparatif</a>.
          Premium s’active uniquement après confirmation de ton paiement.
          {voice && (
            <>
              {" "}
              Tu as {freeMinutes} minutes offertes à vie pour parler à Paco en
              direct, même si tu changes d’appareil.
            </>
          )}
        </p>
      </details>
      <details>
        <summary>Comment sont comptés les vocaux de Paco&nbsp;?</summary>
        <p>
          Tu peux lire la transcription gratuitement. Lors de la première
          écoute, la création du vocal utilise un crédit et autant de caractères
          que le texte lu.{" "}
          {details.replyLimits && (
            <>
              Avec Premium, une moyenne de 200 caractères permet ainsi jusqu’à{" "}
              {Math.min(
                details.replyLimits.paid.generations,
                Math.floor(details.replyLimits.paid.characters / 200),
              )}{" "}
              vocaux par mois.{" "}
            </>
          )}
          Si le message dépasse ton solde, tu gardes tout le texte et peux
          encore écouter un message plus court. Les réécoutes d’un fichier
          disponible sont illimitées. Tes minutes d’appel restent séparées.
        </p>
      </details>
      {voice && (
        <details>
          <summary>Comment fonctionnent les minutes avec Paco&nbsp;?</summary>
          <p>
            Tu as {paidMinutes} minutes par mois en Premium, même si ton
            abonnement dure trois ou six mois. Pas de report ni de cumul avec
            les minutes offertes. Une fois les minutes épuisées, tu peux
            continuer par écrit selon ton solde de questions. Aucun dépassement
            ne sera facturé. Au retour au gratuit, tu retrouves seulement les
            minutes offertes que tu n’avais pas utilisées.
          </p>
        </details>
      )}
      <details>
        <summary>Et si je quitte la page de paiement&nbsp;?</summary>
        <p>
          Sans paiement confirmé, tu gardes ton accès actuel. Si tu as déjà
          validé le paiement, vérifie d’abord{" "}
          <Link prefetch={false} href={settings}>
            ton abonnement
          </Link>
          , même si tu as fermé la page de Stripe.
        </p>
      </details>
      <details>
        <summary>
          Quand serai-je prélevé et où trouver mes factures&nbsp;?
        </summary>
        <p>
          Tu paies le total choisi à la souscription. Le même montant est
          prélevé chaque mois, tous les trois mois ou tous les six mois. Si la
          date n’existe pas, le prélèvement a lieu le dernier jour du mois. Pour
          changer de durée, arrête le renouvellement et attends la fin de ton
          accès payé. Pour consulter tes factures sur Stripe, ouvre{" "}
          <Link prefetch={false} href={settings}>
            Mon abonnement
          </Link>{" "}
          dans tes paramètres.
        </p>
      </details>
      <details>
        <summary>Comment résilier et que deviennent mes bilans&nbsp;?</summary>
        <p>
          Dans{" "}
          <Link prefetch={false} href={settings}>
            Mon abonnement
          </Link>
          , choisis « Résilier votre contrat » puis confirme. Le renouvellement
          s’arrête. Premium reste accessible jusqu’à la fin de la période payée.
          Tes bilans restent enregistrés et tu retrouves le suivi gratuit.
        </p>
      </details>
      <details>
        <summary>La rétractation, c’est différent&nbsp;?</summary>
        <p>
          Oui. Résilier arrête les prochains renouvellements. La rétractation
          concerne la souscription elle-même.
          {cgv && (
            <>
              {" "}
              Consulte les{" "}
              <a rel="noreferrer" href={cgv}>
                CGV
              </a>{" "}
              pour connaître les conditions applicables.
            </>
          )}{" "}
          {withdrawal && (
            <a rel="noreferrer" href={withdrawal}>
              Se rétracter
            </a>
          )}{" "}
          {support && (
            <a rel="noreferrer" href={support}>
              Contacter le support
            </a>
          )}
        </p>
      </details>
    </section>
  );
}

export default async function Page({ searchParams }: Props) {
  const { billing } = await searchParams;
  const outcome =
    billing === "returned" ||
    billing === "error" ||
    billing === "cancelled" ||
    billing === "pending"
      ? billing
      : null;
  const details = await getPremiumPage();
  const login =
    "/connexion?next=" +
    encodeURIComponent(
      outcome === "returned" ? "/premium?billing=returned" : "/premium",
    );
  return (
    <div className={s.page}>
      <a className={s.skip} href="#contenu">
        Aller au contenu
      </a>
      {!outcome && (
        <>
          <MetaPixel path="/premium" />
          <CookieControls banner />
        </>
      )}
      <header>
        <nav className={s.wrap} aria-label="Navigation principale">
          <Logo />
          {!outcome && (
            <>
              <a href="#comparatif">Comparer</a>
              <a href="#faq">FAQ</a>
            </>
          )}
          {(outcome !== "returned" || details.userId) && (
            <Link className={s.account} href={details.userId ? "/app" : login}>
              {details.userId ? "Mon espace" : "Se connecter"}
            </Link>
          )}
        </nav>
      </header>
      <main id="contenu">
        <div className={s.sky}>
          <div className={s.wrap}>
            {outcome ? (
              <Return
                key={details.userId + outcome}
                outcome={outcome}
                details={details}
              />
            ) : (
              <Hero details={details} />
            )}
          </div>
          <svg
            className={s.wave}
            aria-hidden="true"
            viewBox="0 0 1440 55"
            preserveAspectRatio="none"
          >
            <path d="M0 5Q340 55 759 31T1440 9V55H0Z" fill="var(--cream)" />
          </svg>
        </div>
        {!outcome && (
          <div className={s.wrap}>
            <Offers details={details} />
            <Compare details={details} />
            <Faq details={details} />
          </div>
        )}
      </main>
      <footer>
        <div className={s.wrap}>
          <Logo footer />
          <CookieControls />
          <Terms {...details} />
        </div>
      </footer>
    </div>
  );
}
