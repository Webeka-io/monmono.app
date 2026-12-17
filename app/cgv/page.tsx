import Link from "next/link";
import { CommercePage, Contact, membership } from "@/components/CommercePage";
import s from "@/components/commerce.module.css";
import { catalogue, codes } from "@/lib/billing/catalogue";
import { approvedTerms, seller, termsRevision } from "@/lib/billing/commerce";
import { offer } from "@/lib/billing/offer";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Conditions générales de vente · Mon Mono Premium",
  alternates: { canonical: "https://www.monmono.app/cgv" },
};
const euros = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "EUR",
});

export default function TermsPage() {
  const approved = approvedTerms();
  const business = seller();
  return (
    <CommercePage
      path="/cgv"
      title="Conditions générales de vente"
      lead="Mon Mono Premium est un abonnement personnel pour préparer le permis B et suivre tes progrès entre deux leçons."
    >
      <section>
        {approved ? (
          <strong>Version {termsRevision}</strong>
        ) : (
          <p className={s.notice}>
            <strong>Projet de CGV · {termsRevision}</strong>
            <br />
            Le texte est en cours de validation. Les souscriptions payantes sont
            fermées.
          </p>
        )}
        <h2>Qui propose Mon Mono&nbsp;?</h2>
        <Contact />
        {business.registration && <p>{business.registration}</p>}
        {business.vat && <p>{business.vat}</p>}
        <p>
          Ces conditions concernent les particuliers qui souscrivent en ligne
          sur Mon Mono. Si tu es mineur, demande à ton représentant légal de
          lire ces conditions avec toi et de prendre en charge la souscription.
        </p>
      </section>
      <section>
        <h2>Ce que comprend Premium</h2>
        <p>
          Premium donne accès à l’historique complet de tes bilans, aux
          exercices ciblés et à la préparation de l’examen. Consulte le{" "}
          <Link href="/premium#comparatif">comparatif à jour</Link> avant de
          choisir. Les fonctions marquées « Indisponible actuellement » ne sont
          pas proposées à la souscription.
        </p>
        <p>
          Il te faut un compte confirmé, un navigateur récent et une connexion
          Internet. Ton opérateur peut facturer l’accès à Internet. Les
          fonctions vocales nécessitent un microphone et ton accord.
        </p>
        <p>
          Utilise Mon Mono à l’arrêt, en sécurité. Les exercices complètent tes
          leçons de conduite. Ton moniteur reste ton interlocuteur pour la
          conduite réelle. La réussite à l’examen n’est pas garantie.
        </p>
      </section>
      <section id="prix">
        <h2>Prix et durée</h2>
        <p>
          Chaque montant correspond au prix total TTC prélevé en une fois à la
          souscription, puis à chaque renouvellement de même durée.
        </p>
        <dl className={s.prices}>
          {codes.map((code) => (
            <div key={code}>
              <dt>{catalogue[code].label}</dt>
              <dd>{euros.format(catalogue[code].cents / 100)}</dd>
            </div>
          ))}
        </dl>
        <p>
          La découverte de {offer.trialDays} jours se fait sans carte. Elle
          prend fin automatiquement et ne déclenche aucun achat. Le compte
          gratuit reste accessible.
        </p>
        <p>
          Les limites d’utilisation sont indiquées dans le comparatif. Un
          plafond atteint interrompt la fonction concernée sans frais
          supplémentaires. Les soldes mensuels inutilisés ne sont pas reportés.
        </p>
      </section>
      <section>
        <h2>Commande et paiement</h2>
        <p>
          Vérifie la durée, le total et le renouvellement dans le récapitulatif.
          Tu peux modifier ton choix ou quitter la page avant de payer. Après
          acceptation des conditions, Stripe affiche la page de paiement
          sécurisé. La confirmation finale entraîne l’obligation de payer.
        </p>
        <p>
          La période payée commence après confirmation du paiement. Tes droits,
          la date d’échéance et les factures se consultent dans{" "}
          <Link prefetch={false} href={membership}>
            Mon abonnement
          </Link>
          . Un paiement échoué peut interrompre l’accès à la fin de la période
          déjà réglée.
        </p>
      </section>
      <section>
        <h2>Renouvellement et résiliation</h2>
        <p>
          Le contrat se renouvelle automatiquement pour un, trois ou six mois
          selon la formule choisie, au même prix. Si le mois ne comporte pas le
          jour de l’échéance, le prélèvement intervient le dernier jour de ce
          mois.
        </p>
        <p>
          Pour arrêter le renouvellement avant la prochaine échéance, choisis{" "}
          <Link prefetch={false} href={membership}>
            Résilier votre contrat
          </Link>{" "}
          et confirme ta décision. Conserve le justificatif. L’accès reste
          ouvert jusqu’au terme payé, puis ton compte redevient gratuit. Tu peux
          alors changer de durée.
        </p>
        <p>
          La résiliation ne rembourse pas à elle seule une période commencée.
          Tes droits légaux, notamment la rétractation et les garanties, restent
          applicables.
        </p>
      </section>
      <section>
        <h2>Droit de rétractation</h2>
        <p>
          Tu disposes en principe de quatorze jours à compter du lendemain de la
          conclusion du contrat à distance pour te rétracter, sans donner de
          motif. Tu peux utiliser la{" "}
          <Link href="/retractation">
            procédure en ligne ou le modèle de formulaire
          </Link>
          .
        </p>
        <p>
          Si tu as expressément demandé à commencer le service avant la fin du
          délai, une somme proportionnelle à la prestation déjà fournie peut
          être due dans les conditions prévues par la loi. Le simple accès au
          compte ne vaut pas renonciation au droit de rétractation.
        </p>
      </section>
      <section>
        <h2>Conformité et mises à jour</h2>
        <p>
          La garantie légale de conformité des services numériques s’applique
          pendant la période de fourniture continue du service. Le vendeur
          assure les mises à jour nécessaires au maintien de la conformité, y
          compris celles de sécurité.
        </p>
        <p>
          En cas de défaut, demande la mise en conformité sans frais, dans un
          délai raisonnable et sans inconvénient majeur. Si elle est impossible,
          refusée ou tarde, tu peux obtenir une réduction de prix ou la
          résolution du contrat dans les conditions légales. La garantie des
          vices cachés reste applicable lorsqu’elle est due.
        </p>
        <p>
          Retrouve les règles sur les services numériques aux articles L.
          224-25-12 et suivants du Code de la consommation et celles sur les
          vices cachés aux articles 1641 et suivants du Code civil.
        </p>
      </section>
      <section>
        <h2>Réclamation et médiation</h2>
        <p>
          Adresse d’abord ta réclamation écrite à{" "}
          <Link href="/assistance#contact">l’assistance Mon Mono</Link>. Garde
          une copie de ta demande. Si le différend persiste, tu peux recourir
          gratuitement au médiateur de la consommation compétent dans les
          conditions légales, dans l’année qui suit ta réclamation écrite.
        </p>
        {business.mediatorUrl &&
        business.mediatorName &&
        business.mediatorAddress ? (
          <p>
            <a href={business.mediatorUrl} rel="noreferrer">
              {business.mediatorName}
            </a>{" "}
            · {business.mediatorAddress}
          </p>
        ) : (
          <p>
            Les coordonnées du médiateur seront indiquées avant l’ouverture des
            ventes.
          </p>
        )}
        <p>
          Le droit français s’applique sous réserve des protections impératives
          du pays de résidence du consommateur. Tu gardes la possibilité de
          saisir les juridictions compétentes.
        </p>
        <p>
          Consulte aussi les informations sur{" "}
          <Link href="/confidentialite">tes données et tes droits</Link>. Tu
          peux conserver ces conditions en les imprimant ou en les enregistrant
          au format PDF depuis ton navigateur.
        </p>
      </section>
    </CommercePage>
  );
}
