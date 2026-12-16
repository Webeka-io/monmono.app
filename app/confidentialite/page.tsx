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
        <p>
          Tu peux réviser les questions de l’examen et comparer tes réponses
          toi-même. Si tu as autorisé l’IA et que tu demandes une correction, ta
          réponse et les critères de cette question sont transmis via la même
          passerelle. Un geste reste à vérifier en voiture, à l’arrêt avec ton
          moniteur.
        </p>
        <p>
          Pour reprendre une série, Mon Mono garde les étapes terminées, les
          aides utilisées, les critères et les résultats. Ton texte libre à
          l’oral et le son ne font pas partie de cet historique. Tu peux effacer
          les entraînements et leurs rappels dans les paramètres.
        </p>
        <h2>Si tu utilises le micro</h2>
        <p>
          À l’arrêt, enregistre uniquement ta voix. Tu peux écouter le vocal et
          l’effacer avant l’envoi. Quand tu choisis « Transcrire avec OpenAI »,
          Mon Mono transmet le son à OpenAI pour obtenir le texte. Tu peux
          ensuite le corriger.
        </p>
        <p>
          Mon Mono ne conserve pas le fichier audio. Le texte peut rester dans
          ton brouillon ou ton bilan. Les délais de conservation chez les
          prestataires restent à confirmer pour ce pilote.
        </p>
      </section>
      <section className="panel stack">
        <h2>Les rappels de Paco</h2>
        <p>
          Tu peux installer Mon Mono sans compte. Pour recevoir des rappels,
          connecte-toi puis choisis les sujets, l’heure et l’appareil dans tes
          <Link href="/app/parametres#rappels"> paramètres</Link>. Tu peux
          laisser l’IA et les statistiques désactivées. Aucun message
          commercial.
        </p>
        <p>
          Mon Mono garde tes choix, ton fuseau, le moment de ta dernière
          activité et un abonnement chiffré par appareil. Un cookie identifie
          cette installation pendant un an au maximum. Selon le navigateur,
          Apple, Google ou Mozilla transmettent le message chiffré. L’aperçu
          reste discret. Si tu choisis d’afficher un thème, une autre personne
          pourrait le lire sur ton écran verrouillé.
        </p>
        <p>
          Tu peux tout arrêter ou retirer seulement cet appareil. La déconnexion
          retire cet appareil. Un message déjà transmis peut encore s’afficher.
          Les journaux d’envoi sont conservés 30 jours. Une empreinte permet
          d’éviter un doublon ensuite. La suppression du compte efface aussi tes
          choix et tes abonnements.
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
