import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { CommercePage, Contact, membership } from "@/components/CommercePage";
import s from "@/components/commerce.module.css";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Assistance · Mon Mono",
  alternates: { canonical: "https://www.monmono.app/assistance" },
};

export default function HelpPage() {
  return (
    <CommercePage
      path="/assistance"
      title="Comment t’aider ?"
      lead="Retrouve ton compte, vérifie un paiement ou arrête le renouvellement de ton abonnement."
    >
      <section>
        <h2>Accéder à ton espace</h2>
        <p>
          Connecte-toi avec l’adresse utilisée à l’inscription. Si tu ne
          retrouves plus ton mot de passe, tu peux{" "}
          <Link href="/auth/oubli">demander un lien de réinitialisation</Link>.
          Vérifie aussi les courriers indésirables.
        </p>
        <Link className={s.action} href={membership} prefetch={false}>
          Gérer mon abonnement <ArrowUpRight size={18} aria-hidden />
        </Link>
      </section>
      <section>
        <h2>Questions fréquentes</h2>
        <details>
          <summary>
            Mon compte peut-il devenir payant automatiquement&nbsp;?
          </summary>
          <p>
            Non. Dès l’inscription, tu as un compte gratuit sans limite de durée
            et sans carte bancaire. Premium s’active uniquement si tu choisis un
            abonnement et que ton paiement est confirmé.
          </p>
        </details>
        <details>
          <summary>J’ai payé et Premium reste inaccessible</summary>
          <p>
            Ne paie pas une seconde fois. Vérifie que tu utilises le bon compte,
            puis actualise{" "}
            <Link prefetch={false} href={membership}>
              Mon abonnement
            </Link>
            . Si le paiement est confirmé sans accès, conserve ta facture et{" "}
            <a href="#contact">signale le problème</a>.
          </p>
        </details>
        <details>
          <summary>Où sont mes factures et ma carte&nbsp;?</summary>
          <p>
            Dans les paramètres, ouvre Mon abonnement, puis le portail Stripe
            pour consulter tes factures ou mettre à jour ta carte. Ce lien
            apparaît pour les comptes concernés. Si une facture est en attente,
            régularise-la depuis ce même espace.
          </p>
        </details>
        <details>
          <summary>Comment arrêter le prochain prélèvement&nbsp;?</summary>
          <p>
            Choisis « Résilier votre contrat » dans{" "}
            <Link prefetch={false} href={membership}>
              Mon abonnement
            </Link>
            , puis confirme. Conserve la date de fin affichée et le
            justificatif. Premium reste accessible jusqu’à la fin de la période
            payée.
          </p>
          <p>
            Pour revenir sur une souscription récente, consulte plutôt la{" "}
            <Link href="/retractation">procédure de rétractation</Link>.
          </p>
        </details>
        <details>
          <summary>
            Pourquoi une fonction de Paco est-elle indisponible&nbsp;?
          </summary>
          <p>
            Une fonction peut être suspendue ou son quota atteint. Consulte le{" "}
            <Link href="/premium#comparatif">comparatif des accès</Link>. Tu
            peux toujours saisir ton bilan à la main. Aucun dépassement de quota
            n’est facturé.
          </p>
        </details>
      </section>
      <section id="contact">
        <h2>Contacter l’assistance</h2>
        <p>
          Indique l’adresse de ton compte, la date du problème et l’étape où tu
          es bloqué. Pour une facture, ajoute sa référence si tu l’as.
        </p>
        <Contact />
        <p className={s.notice}>
          <strong>Protège tes informations.</strong> Ne donne jamais ton mot de
          passe, un code de connexion, ton numéro de carte ou un relevé bancaire
          complet.
        </p>
      </section>
    </CommercePage>
  );
}
