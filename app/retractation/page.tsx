import Link from "next/link";
import { ArrowUpRight, Download } from "lucide-react";
import { CommercePage, Contact, membership } from "@/components/CommercePage";
import s from "@/components/commerce.module.css";
import { seller } from "@/lib/billing/commerce";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Droit de rétractation · Mon Mono",
  alternates: { canonical: "https://www.monmono.app/retractation" },
};

export default function WithdrawalPage() {
  const { name, address, email } = seller();
  const form = [
    "Formulaire de rétractation · Mon Mono Premium",
    "",
    "À l’attention de " +
      [name || "Mon Mono", address, email].filter(Boolean).join(" · "),
    "",
    "Je vous notifie par la présente ma rétractation du contrat portant sur la fourniture du service Mon Mono Premium.",
    "",
    "Formule et date de souscription …",
    "Nom et prénom …",
    "Adresse postale …",
    "Adresse e-mail du compte …",
    "Date …",
    "Signature (seulement pour un envoi papier) …",
  ].join("\n");
  return (
    <CommercePage
      path="/retractation"
      title="Se rétracter"
      lead="Tu souhaites revenir sur ta souscription à Mon Mono Premium ? Tu peux exercer ce droit sans avoir à justifier ta décision."
    >
      <section>
        <h2>Quel est le délai&nbsp;?</h2>
        <p>
          Pour un contrat de service conclu à distance, le délai est en principe
          de 14 jours calendaires. Il commence le lendemain de la conclusion du
          contrat. Si le dernier jour tombe un samedi, un dimanche ou un jour
          férié ou chômé, il est prolongé jusqu’au premier jour ouvrable
          suivant.
        </p>
        <p>
          Envoie ta décision avant la fin du délai et garde une preuve datée.
          Les éventuelles prolongations légales restent applicables.
        </p>
        <p className={s.notice}>
          Pour arrêter uniquement les prochains prélèvements, tu peux{" "}
          <Link href={membership} prefetch={false}>
            résilier ton abonnement
          </Link>{" "}
          et garder l’accès jusqu’à la fin de la période payée.
        </p>
      </section>
      <section>
        <h2>Faire la demande en ligne</h2>
        <ol>
          <li>
            Connecte-toi au compte utilisé pour la souscription et ouvre « Mon
            abonnement ».
          </li>
          <li>
            Choisis « Renoncer au contrat ici » et vérifie la formule concernée.
          </li>
          <li>
            Choisis « Confirmer ma demande de rétractation », puis télécharge
            ton accusé de réception.
          </li>
        </ol>
        <Link className={s.action} prefetch={false} href={membership}>
          Renoncer au contrat ici <ArrowUpRight size={18} aria-hidden />
        </Link>
        <p>
          Ce lien ouvre tes paramètres. Aucune demande n’est envoyée par la
          simple ouverture de la page. Si tu n’as pas accès à ton compte ou si
          le bouton manque, utilise la procédure écrite ci-dessous.
        </p>
      </section>
      <section id="formulaire">
        <h2>Faire la demande par écrit</h2>
        <p>
          Une déclaration claire de ta décision par e-mail ou courrier suffit.
          Tu peux aussi compléter ce modèle et le transmettre au vendeur. Le
          téléchargement seul ne transmet rien.
        </p>
        <Contact subject="Rétractation Mon Mono Premium" />
        <p className={s.template}>{form}</p>
        <a
          className={s.action}
          download="Mon-Mono-formulaire-retractation.txt"
          href={
            "data:text/plain;charset=utf-8," + encodeURIComponent(form + "\n")
          }
        >
          <Download size={18} aria-hidden />
          Télécharger le modèle
        </a>
      </section>
      <section>
        <h2>Après ta demande</h2>
        <p>
          L’accusé confirme la réception. Le remboursement dû intervient au plus
          tard dans les 14 jours suivant la notification de ta décision, par le
          même moyen de paiement, sauf accord exprès pour un autre moyen sans
          frais.
        </p>
        <p>
          Si tu as expressément demandé le début du service avant la fin du
          délai, une part proportionnelle au service fourni peut rester à ta
          charge lorsque les conditions légales sont réunies. Le simple usage de
          ton compte ne supprime pas ce droit.
        </p>
        <p>
          Consulte les <Link href="/cgv">conditions de vente</Link> ou{" "}
          <Link href="/assistance">l’assistance</Link> si tu as besoin d’aide.
        </p>
      </section>
    </CommercePage>
  );
}
