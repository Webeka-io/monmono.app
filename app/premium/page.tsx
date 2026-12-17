import { MetaPixel } from "@/components/marketing/MetaPixel";
import { CookieControls } from "@/components/marketing/CookieControls";
import { PremiumTrial } from "@/components/PremiumTrial";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { offer } from "@/lib/billing/offer";
import { getPremiumPage } from "@/lib/billing/page";
import { legacySchema } from "@/lib/billing/policy";
import { trialOpen } from "@/lib/billing/trial";
import { configured } from "@/lib/server";
import Action, { Offers } from "./Action";
import Return from "./Return";
import { settings, Terms, type Details } from "./Terms";
import s from "./premium.module.css";

export const dynamic = "force-dynamic";
type Props = { searchParams: Promise<{ billing?: string | string[] }> };
export async function generateMetadata({
  searchParams,
}: Props): Promise<Metadata> {
  const title = "Mon Mono Premium – Progresse avec Paco entre tes leçons";
  const description =
    "Compare le compte gratuit et Mon Mono Premium. Retrouve tes bilans, suis tes progrès et entraîne-toi selon tes priorités pour le permis B.";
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
    return "Ton accès Pilote inclut déjà les fonctions Premium.";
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
  return "Retrouve tes bilans, suis tes progrès et travaille tes points faibles avec des exercices adaptés.";
}

function Hero({
  details,
  discovery,
}: {
  details: Details;
  discovery: boolean;
}) {
  const { billing } = details;
  const member = billing.active || billing.subscribed;
  return (
    <section className={s.hero}>
      <div className={s.title}>
        <span className={s.label}>Mon Mono Premium</span>
        <h1>
          Entre deux leçons, continue de progresser <em>avec Paco.</em>
        </h1>
      </div>
      <Paco />
      <div className={s.description}>
        <p className={s.intro}>
          {discovery ? (
            <PremiumTrial until={billing.trialUntil ?? undefined} />
          ) : (
            introduction(details)
          )}
        </p>
        {discovery && !details.userId && (
          <div className={s.actions}>
            <Link className={s.primary} href="/inscription">
              Essayer Premium gratuitement
            </Link>
          </div>
        )}
        {billing.mode === "test" && (billing.checkout || member) && (
          <strong className={s.test}>Mode test · Aucun paiement réel</strong>
        )}
        {(!discovery || details.userId) && <Action details={details} />}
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
    dictation,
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
    ["Débrief manuel et défi du jour", "Inclus", "Inclus"],
    [
      "Suivi",
      "Premier bilan, dernier objectif et progression de base",
      "Historique complet, mémoire avec ton accord et exercices ciblés",
    ],
    ["Messages à Paco", amounts(free.chat), amounts(paid.chat), !chat],
    [
      "Vocaux de Paco dans le fil",
      vocaux(false),
      vocaux(true),
      !details.replies,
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
      "Dictée de 90 s maximum",
      free.transcribe.lifetime ? "Un essai par compte" : "Désactivée",
      amounts(paid.transcribe),
      !dictation,
    ],
    [
      "Appels avec Paco",
      freeMinutes + " minutes à vie",
      paidMinutes + " minutes par mois",
      !voice,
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
          <h2>Un giratoire t’a posé problème&nbsp;?</h2>
          <p>
            Note ce qui t’a gêné dans ton bilan. Avec Premium, retrouve les
            remarques de ton moniteur d’une leçon à l’autre et révise les
            priorités avant de reprendre le volant.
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

function Faq({ details, discovery }: { details: Details; discovery: boolean }) {
  const { voice, withdrawal, cgv, support } = details;
  return (
    <section id="faq" className={s.faq} aria-labelledby="faq-title">
      <h2 id="faq-title">Tu as des questions&nbsp;?</h2>
      <details>
        <summary>Je peux essayer gratuitement&nbsp;?</summary>
        <p>
          {discovery
            ? `Oui. Tu as ${offer.trialDays} jours de Premium dès ton inscription. Si tu avais déjà un compte gratuit, tes ${offer.trialDays} jours commencent au lancement de l’offre. Confirme ton adresse e-mail pour en profiter. À la fin de l’essai, tu retrouves la formule gratuite et tu gardes tes bilans, sans prélèvement.`
            : "Oui, le compte gratuit reste disponible sans carte bancaire."}
          {voice && (
            <>
              {" "}
              Tu as {freeMinutes} minutes offertes à vie pour parler à Paco en
              direct, même si tu changes d’appareil. La dictée transforme ta
              voix en texte. Elle ne consomme pas tes minutes d’appel.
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
            continuer par écrit. Aucun dépassement ne sera facturé. Au retour au
            gratuit, tu retrouves seulement les minutes offertes que tu n’avais
            pas utilisées.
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
  const discovery =
    !!details.billing.trialUntil ||
    (!details.userId && !details.billing.status && configured() && trialOpen());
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
              <Hero details={details} discovery={discovery} />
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
            <Faq details={details} discovery={discovery} />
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
