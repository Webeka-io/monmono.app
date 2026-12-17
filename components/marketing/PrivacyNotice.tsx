import type { ReactNode } from "react";

export function PrivacyNotice({ children }: { children?: ReactNode }) {
  return (
    <section
      className="panel stack"
      id="cookies-publicitaires"
      aria-labelledby="titre-cookies-publicitaires"
    >
      <h2 id="titre-cookies-publicitaires">Cookies publicitaires et Meta</h2>
      <p>
        L’éditeur de Mon Mono utilise cette mesure facultative pour savoir
        combien d’abonnements viennent de ses publicités sur Facebook et
        Instagram et combien lui coûte chaque nouvel abonné. Tu peux tout
        refuser, garder l’accès au site et t’abonner au même prix.
      </p>
      {children}
      <h3>Ce que reçoit Meta si tu acceptes</h3>
      <p>
        Le pixel Meta signale la consultation de l’accueil et de la page
        Premium. En se connectant à Meta, ton navigateur lui communique
        notamment ton adresse IP et des informations sur ton appareil.
      </p>
      <p>
        Nos serveurs peuvent aussi signaler ton inscription confirmée, le début
        du paiement et ton premier abonnement payant. Ils transmettent l’heure,
        la page publique d’origine sans ses paramètres, un identifiant aléatoire
        de l’événement, le type de navigateur et des identifiants de visite ou
        de clic publicitaire. Pour le paiement, ils indiquent le montant et la
        devise. Nous n’incluons ni ton e-mail, ni les références Stripe, ni tes
        bilans, tes exercices ou tes échanges avec Paco.
      </p>
      <h3>Ton choix sur ce navigateur</h3>
      <p>
        Ton choix est mémorisé pendant six mois au maximum dans ce navigateur et
        sur nos serveurs. Le cookie <code>mm-ad-proof</code> permet de le
        vérifier. Après accord, <code>mm-ad-ok</code> indique sa date et la page
        publique visitée (accueil ou Premium). Le cookie <code>_fbp</code>{" "}
        identifie le navigateur et <code>_fbc</code> peut relier ta visite à un
        clic publicitaire. Mon Mono limite l’utilisation de ces identifiants à
        90 jours. Les données nécessaires aux envois en attente expirent au plus
        tard après six jours.
      </p>
      <p>
        Pour changer d’avis, ouvre « Gérer mes cookies » puis choisis « Tout
        refuser ». La mesure s’arrête immédiatement dans ton navigateur. Dès que
        le serveur reçoit le retrait, il annule les envois en attente. Les
        données déjà reçues par Meta suivent ses propres règles. Tes choix pour
        le micro, les rappels et les statistiques du pilote restent
        indépendants.
      </p>
      <p>
        Si tu as moins de 15 ans, ne donne pas ton accord seul. Parles-en avec
        un parent ou ton représentant légal. En cas de doute, refuse.
      </p>
      <p>
        Les traitements de Meta peuvent impliquer des transferts hors de
        l’Espace économique européen. Les coordonnées du responsable, les
        garanties de transfert et les durées appliquées par Meta doivent être
        précisées avant activation. Consulte les{" "}
        <a
          href="https://www.facebook.com/privacy/policies/cookies/"
          rel="noreferrer"
        >
          règles de Meta sur les cookies
        </a>
        , sa{" "}
        <a href="https://www.facebook.com/privacy/policy/" rel="noreferrer">
          politique de confidentialité
        </a>{" "}
        et les{" "}
        <a
          href="https://www.cnil.fr/fr/cookies-et-autres-traceurs/regles/cookies/FAQ"
          rel="noreferrer"
        >
          réponses de la CNIL
        </a>
        .
      </p>
    </section>
  );
}
