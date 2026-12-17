import { PrivacyNotice } from "@/components/marketing/PrivacyNotice";
import { CookieControls } from "@/components/marketing/CookieControls";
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
      <PrivacyNotice>
        <CookieControls />
      </PrivacyNotice>
      <section className="panel stack">
        <h2>Fréquentation du site</h2>
        <p>
          Mon Mono utilise Vercel Web Analytics pour compter les visites des
          pages publiques sans cookie de mesure d’audience. Dans ton espace
          élève, les pages vues ne sont comptées que si tu actives la mesure
          d’usage du pilote dans tes{" "}
          <Link href="/app/parametres">paramètres</Link>.
        </p>
        <p>
          Les statistiques indiquent les pages consultées, le pays, le type
          d’appareil et le navigateur. Nous retirons les paramètres et les
          fragments des adresses des pages visitées. Nous n’ajoutons ni ton
          identifiant de compte, ni tes réponses, ni tes échanges avec Paco.
        </p>
      </section>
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
          échanges récents sont transmis à OpenAI via Vercel AI Gateway pour
          préparer sa réponse.
        </p>
        <p>
          Paco peut se tromper. Relis ses suggestions avant de les ajouter. Les
          échanges restent dans ton fil même si tu désactives l’IA.
        </p>
        <p>
          Tu peux réviser les questions de l’examen et comparer tes réponses
          toi-même. Si tu as autorisé l’IA et que tu demandes une correction, ta
          réponse et les critères de cette question sont transmis à OpenAI via
          Vercel AI Gateway. Un geste reste à vérifier en voiture, à l’arrêt
          avec ton moniteur.
        </p>
        <p>
          Pour reprendre une série, Mon Mono garde les étapes terminées, les
          aides utilisées, les critères et les résultats. Ton texte libre à
          l’oral et le son ne font pas partie de cet historique. Tu peux effacer
          les entraînements et leurs rappels dans les paramètres.
        </p>
        <p>
          Pour suivre les dépenses de Paco, les administrateurs autorisés
          peuvent consulter par compte les dates, les types d’utilisation, les
          quantités, les coûts et les références techniques. Ce registre ne
          contient ni ton audio, ni tes textes, ni les réponses de Paco.
        </p>
        <h2>Les bilans de Paco</h2>
        <p>
          Si tu les actives, les nouveaux récits que tu envoies à Paco servent à
          préparer un bilan par jour de conduite. Il contient des extraits de
          tes messages et des repères sur tes gestes. Il ne valide aucune
          compétence et n’ajoute aucune heure.
        </p>
        <p>
          Paco peut aussi te proposer un objectif pour ta prochaine leçon. Tu
          peux le corriger dans{" "}
          <Link href="/app/progression?tab=objectifs">Objectifs</Link>. Dans{" "}
          <Link href="/app/progression?tab=progression">Progression</Link>, tu
          peux vérifier les extraits, corriger la date ou le contenu et
          supprimer un bilan. Effacer le fil, désactiver les bilans ou retirer
          ton accord IA efface le journal et les objectifs que Paco a proposés.
          Les leçons, notes et objectifs de ton suivi validé restent
          accessibles.
        </p>
        <h2>Si tu dictes un message</h2>
        <p>
          À l’arrêt, enregistre uniquement ta voix. Tu peux écouter le vocal et
          l’effacer avant l’envoi. À ta demande, Mon Mono transmet le son à
          OpenAI via Vercel AI Gateway pour obtenir le texte. Tu peux le
          corriger. Mon Mono ne conserve pas ta voix. Seul le texte que tu
          envoies sert au journal.
        </p>
        <h2 id="vocaux-du-fil">Si tu écoutes une réponse de Paco</h2>
        <p>
          Tu peux ouvrir sa transcription sans générer de son. Si tu choisis «
          Écouter », Mon Mono transmet le texte de la réponse à ElevenLabs via
          Vercel AI Gateway pour créer ce vocal une seule fois.
        </p>
        <p>
          Si tu as activé les bilans, Mon Mono garde le vocal dans un espace
          privé de Supabase pendant la durée de conservation du message. Tu peux
          le réécouter sur tes appareils tant que tu as accès au message. Sans
          les bilans, la réécoute se limite à la session en cours.
        </p>
        <p>
          La correction ou la suppression du récit retire le vocal associé.
          Effacer le fil, désactiver les bilans, retirer ton accord IA ou
          choisir « Réponses écrites uniquement » dans tes{" "}
          <Link href="/app/parametres#journal">paramètres</Link> efface les
          vocaux conservés. Les compteurs de ton offre restent en place. Nous
          comptons les demandes de lecture et de réécoute reçues par le serveur.
          Nous ne savons pas si tu as écouté le message en entier.
        </p>
        <p>
          Les délais de conservation chez les prestataires restent à confirmer
          pour ce pilote. Les appels demandent un accord séparé.
        </p>
      </section>
      <section id="paco-vocal" className="panel stack">
        <h2>Si tu appelles Paco</h2>
        <p>
          Paco est une IA. Utilise-le uniquement quand tu es stationné en
          sécurité. Avant chaque appel, tu choisis si tu veux lui parler.
          L’accord vocal est séparé des rappels et des statistiques. Tu peux
          toujours écrire ton bilan toi-même.
        </p>
        <p>
          Pendant un appel, Vercel AI Gateway fait suivre chaque prise de parole
          à OpenAI pour la transcription. Si nécessaire, OpenAI prépare une
          réponse à partir de ta question et de trois échanges récents au plus.
          Via cette même passerelle, ElevenLabs reçoit seulement le texte de la
          réponse pour le lire avec la voix de Paco. Évite les noms, lieux
          précis et coordonnées. Selon ta demande, Paco peut utiliser ton type
          de boîte, le thème de ton objectif actif, une correction déjà
          affichée, un passage vidéo ou les fiches d’entraînement. Ton
          historique complet reste dans Mon Mono. En simulation locale, aucun
          son ne quitte ton appareil.
        </p>
        <p>
          Mon Mono ne conserve ni enregistrement de l’appel ni transcription
          intégrale. Tu choisis ce que tu reprends à l’écrit et ce que tu
          valides dans ton suivi. Vercel, OpenAI et ElevenLabs peuvent conserver
          des données techniques ou du contenu selon leurs paramètres de
          sécurité et de confidentialité.
        </p>
        <p>
          Tu peux{" "}
          <Link href="/app/parametres#paco-vocal">
            retirer ton accord vocal
          </Link>{" "}
          et interrompre l’appel en cours. Le retrait laisse tes bilans et les
          compteurs d’utilisation en place. Ton export inclut l’accord et les
          durées utilisées par formule.
        </p>
        <p>
          Le nettoyage automatique retire les données de session vocale 30 jours
          après le décompte définitif et les compteurs mensuels 90 jours après
          la période concernée, une fois les appels réglés. L’accord et les
          compteurs à vie restent liés à ton compte jusqu’à sa suppression. Les
          totaux anonymes sont conservés 13 mois. Un montant en attente de
          vérification reste réservé jusqu’à sa résolution.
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
        <h2>Ton abonnement</h2>
        <p>
          Si tu choisis Premium, Stripe gère le paiement et les factures sur sa
          page sécurisée. Mon Mono conserve les références techniques de ton
          abonnement, les périodes payées et tes demandes de résiliation. La
          confirmation utilise ton adresse de compte. Les données de ta carte ne
          transitent pas par Mon Mono.
        </p>
        <p>
          Un cookie temporaire chiffré valable une heure facilite le retour à
          ton activité. Il ne contient ni texte de bilan ni donnée bancaire. Si
          tu acceptes les statistiques internes, elles distinguent les
          consultations de l’offre, les clics, les débuts de paiement et les
          activations. Tu peux toujours résilier depuis{" "}
          <Link href="/app/parametres#mon-abonnement">tes paramètres</Link>.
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
