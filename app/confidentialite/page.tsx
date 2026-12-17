import type { Metadata } from "next";
import Link from "next/link";
import { Brand } from "@/components/Brand";

export const metadata: Metadata = {
  title: "Tes données et ta vie privée | Mon Mono",
  description:
    "Comprendre le suivi de tes leçons, l’aide de Paco et les choix de confidentialité.",
};

export default function PrivacyPage() {
  return (
    <main className="student standalone stack">
      <Brand />
      <h1>Tes données et ta vie privée</h1>
      <p>
        Tu peux essayer le défi sans compte. Tu peux utiliser un pseudo à la
        place de ton prénom. Si tu as moins de 18 ans, lis cette page avec un
        adulte de confiance avant de créer ton compte.
      </p>
      <section className="panel stack">
        <h2>Que garder pour toi ?</h2>
        <p>
          Raconte ce que tu as travaillé, sans donner de nom, d’adresse, de
          numéro de dossier ou de plaque. Garde tes documents et tes mots de
          passe pour toi. Évite aussi les détails sur ta santé.
        </p>
        <p>
          Par exemple, « mon moniteur m’a aidé à changer de voie » suffit pour
          préparer ta prochaine leçon.
        </p>
      </section>
      <section className="panel stack">
        <h2>Du défi à ton suivi</h2>
        <p>
          Si tu choisis de garder ton résultat, ton navigateur retient le défi,
          sa version, ta réponse, un numéro de tentative et une date
          d’expiration. Tu as une heure pour confirmer l’ajout au bon compte,
          sur ce navigateur.
        </p>
        <p>
          Supabase gère ton adresse e-mail et ta connexion. Des cookies
          permettent de garder ta session ouverte et de réinitialiser ton mot de
          passe. Déconnecte-toi sur un appareil partagé.
        </p>
        <p>
          Mon Mono enregistre ton profil, tes dates, tes brouillons, tes bilans
          et tes exercices pour te permettre de reprendre ton suivi. Un
          brouillon de bilan n’ajoute aucune heure.
        </p>
      </section>
      <section className="panel stack">
        <h2>Paco et l’intelligence artificielle</h2>
        <p>
          Tu peux remplir ton bilan à la main. Si tu actives l’IA, ta question
          ou ton récit et quelques éléments utiles de ton suivi et de tes
          échanges récents peuvent passer par Vercel AI Gateway vers le
          fournisseur du modèle.
        </p>
        <p>
          Paco peut se tromper. Relis ses suggestions avant de les ajouter. Les
          échanges restent dans ton fil même si tu désactives l’IA.
        </p>
        <h2>Les bilans de Paco</h2>
        <p>
          Si tu les actives, les nouveaux récits que tu envoies à Paco servent à
          préparer un bilan par jour de conduite. Il contient des extraits de
          tes messages et des repères sur tes gestes. Il ne valide aucune
          compétence et n’ajoute aucune heure.
        </p>
        <p>
          Dans <Link href="/app/progression">Progression</Link>, tu peux
          vérifier les extraits, corriger la date ou le contenu et supprimer un
          bilan. Effacer le fil, désactiver les bilans ou retirer ton accord IA
          efface le journal de Paco. Les leçons et notes que tu as validées
          restent accessibles.
        </p>
        <h2 id="paco-vocal">Si tu utilises le micro</h2>
        <p>
          À l’arrêt, enregistre uniquement ta voix. Tu peux écouter le vocal et
          l’effacer avant l’envoi. À ta demande, Mon Mono transmet le son à
          OpenAI via Vercel AI Gateway pour obtenir le texte. Tu peux le
          corriger. Seul le texte que tu envoies sert au journal.
        </p>
        <p>
          Si tu choisis d’écouter une réponse de Paco, son texte est envoyé à
          ElevenLabs via Vercel AI Gateway. Dans tes paramètres, tu peux choisir
          des réponses écrites uniquement et continuer à dicter tes messages.
          Les appels, quand ils sont disponibles, demandent un accord séparé.
        </p>
        <p>
          Mon Mono ne stocke pas les enregistrements. Le son reste
          temporairement en mémoire sur ton appareil pour la réécoute. Les
          délais de conservation chez les prestataires restent à confirmer pour
          ce pilote.
        </p>
      </section>
      <section className="panel stack">
        <h2>Ce que tu peux changer</h2>
        <p>
          Dans tes <Link href="/app/parametres">paramètres</Link>, tu peux
          modifier ton suivi, désactiver l’IA et effacer le fil. Les éléments
          déjà ajoutés à ton suivi se retirent séparément.
        </p>
        <p>
          Pour empêcher un ancien appareil de rétablir tes messages effacés,
          nous gardons une empreinte de leurs identifiants jusqu’à la fermeture
          de ton compte. Cette empreinte ne contient ni texte ni son.
        </p>
        <p>
          Tu peux aussi choisir de partager les étapes franchies pour aider à
          évaluer le pilote. Ces mesures n’incluent ni tes messages ni tes
          récits. Des compteurs techniques servent à limiter les demandes.
        </p>
        <p>
          Tu peux télécharger tes données avant de supprimer ton compte. Garde
          cette copie en lieu sûr. La suppression demande ton mot de passe et
          retire ton suivi et tes échanges de l’application.
        </p>
      </section>
      <p className="muted">
        Version pilote. Les coordonnées du responsable et les durées de
        conservation seront précisées avant l’ouverture au public.
      </p>
      <Link href="/">Retour à l’accueil</Link>
    </main>
  );
}
