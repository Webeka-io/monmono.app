# Mon Mono · Le permis avec Paco

Application mobile en français pour préparer le permis B entre deux leçons. Sur `/`, **Voir un exemple** montre en texte le récit d’une élève, le conseil de Paco et l’objectif de la prochaine leçon. Cette démonstration ne demande ni compte ni micro. **Commencer avec Paco** ouvre l’inscription. Une fois connecté, l’élève retrouve son objectif sur **Accueil**, écrit ou dicte son récit à **Paco** et consulte ses objectifs et ses bilans dans **Progression**.

Next.js 16 App Router, React 19, TypeScript strict, Tailwind CSS 4, Supabase Auth et Postgres. Les médias, les polices et leurs licences sont dans `public/monmono/`. Aucun modèle ni paiement n’est nécessaire pour le parcours pilote de Lucas.

## Parcours du permis B

- [Captures avant et après, comparaison du suivi et contrôles](docs/recette-accueil-paco.md).
- [Tableau des routes, anciens favoris et droits](docs/routes-paco.md).
- [Objectifs entre les leçons](docs/paco-objectifs.md), [vocaux de Paco](docs/paco-vocal.md) et [migrations à appliquer](docs/paco-migrations.md). Voir aussi la [recette locale avec captures](docs/recette-suivi-v4.md).
- [Programme, manœuvres, erreurs et jour J](docs/programme-v2.md) et [révision de l’oral](docs/oral.md) avec ou sans IA.
- [Catalogue, sources, relecture et échéances](docs/catalogue-v2.md). Lancer `pnpm audit:v2` pour identifier les fiches retirées. Les 32 objectifs et leurs identifiants sont propres à Mon Mono.
- [Procédure de recette Preview](docs/preview-v2.md) pour contrôler les fournisseurs avec une base distincte et un compte jetable.

## Démarrer en local

Utiliser Node 24, pnpm 11.25.0 et le dépôt courant. Utiliser uniquement des comptes fictifs sur la machine de développement.

```sh
pnpm install --frozen-lockfile
pnpm dev --hostname 127.0.0.1
```

Sans configuration, la démonstration et les défis invités (`/defis`) fonctionnent sur le port 3000. Le compte est signalé indisponible. Pour activer l’espace élève, arrêter Next, suivre [Supabase local](docs/local.md) puis redémarrer Next. Cette procédure installe la CLI 2.122.1, démarre Docker, applique les migrations et produit `.env.local` à partir de la pile locale. Mailpit intercepte les confirmations et réinitialisations sur le port 54324. Garder la même origine, `http://127.0.0.1:3000`, pendant tout le parcours. La sonde Docker Auth peut échouer derrière le proxy cloud. Utiliser le diagnostic du guide et le contrôle fonctionnel avant de considérer le service disponible.

### Essayer le scénario de Lucas

La fixture [Playwright Lucas](e2e/lucas.spec.ts) crée puis supprime un compte temporaire et lui donne le seul droit pilote. Pour un parcours manuel, confirmer un compte local puis utiliser [la commande d’octroi ou de révocation](docs/local.md#lucas-en-mode-pilote). Pour un compte existant en prévisualisation, utiliser les [requêtes SQL d’exploitation](docs/billing.md). Aucun bouton ne permet de changer de rôle.

1. Ouvrir `/defis` depuis le pied de page, essayer le défi et garder la réponse. Confirmer l’e-mail sur le même navigateur et accepter l’import. La tentative expire après une heure. Sur un deuxième appareil, se connecter après confirmation et continuer sans import.
2. Choisir les leçons en cours et la boîte manuelle. Renseigner les 12 heures initiales et la date de la prochaine leçon depuis l’avatar. Les heures ne déterminent aucun niveau.
3. Depuis **Accueil**, choisir **Parler à Paco**. Activer l’aide IA puis les bilans dans le fil. Écrire « Aujourd’hui, j’ai réussi mon créneau, mais il me disait à chaque fois quand tourner. » Avec les réglages locaux, la réponse écrite et le journal fonctionnent sans prestataire.
4. Revenir à l’accueil sans lancer de lecture. La carte sous **Préparer ma leçon avec Paco** contient l’objectif. Choisir **Voir mes objectifs**, vérifier le critère, puis ouvrir **Faire le point avec Paco**. Le fil s’ouvre sans envoi.
5. Le lien **Voir mon bilan** ouvre l’onglet **Progression** à la date du récit. Vérifier la mention « Avec aide » et l’objectif de cette séance. **Origine et corrections** permet de rectifier le récit ou de supprimer le bilan.

Les [captures de la recette antérieure](docs/recette-paco.md) documentent le parcours avant l’ajout des deux onglets. Le [guide du fil](docs/ai.md) décrit les accords, les limites du tri des récits et le contexte transmis. La [recette locale](docs/local.md#recette-du-parcours-élève) explique la simulation du micro, de la transcription et de la réponse vocale.

Le scénario de compatibilité de Lucas vérifie aussi le débrief manuel sur `/app/debrief`, les exercices sur `/app/entrainement` et les leçons validées dans la section du journal accessible depuis **Paramètres → Mon suivi**. Les heures et objectifs confirmés restent indépendants des bilans de Paco.

## Studio Paco

Le [guide du Studio](docs/studio-paco.md) détaille l’installation, la création du premier administrateur, les essais locaux, le worker vidéo et le retour arrière. L’entrée est dans `/admin`. L’accès élève ne donne aucun droit de production. L’import de MP4 reste disponible sans fournisseur de voix ou de texte. La diffusion est désactivée par défaut. Seul le scénario Make 9240027 peut demander le départ d’un épisode.

## Environnements et prévisualisation Vercel

Les noms et valeurs non sensibles figurent dans [`.env.example`](.env.example). Ne jamais committer de fichier de secrets. Laisser vides les options non utilisées.

| Fonction     | Configuration                                                                                                                                                                                                                            |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Comptes      | `APP_URL`, `SUPABASE_ENV`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` et `SUPABASE_SECRET_KEY` côté serveur                                                                                                      |
| Preview      | `SUPABASE_ENV=preview` et `SUPABASE_PREVIEW_PROJECT_REF` correspondant au sous-domaine du projet de test                                                                                                                                 |
| Pilote       | `PILOT_ENABLED=true` et droit individuel. `PILOT_ANALYTICS=false` suspend la collecte. La participation demande aussi l’accord de l’élève                                                                                                |
| IA           | [Coach via Gateway](docs/ai.md), [activation et IA par élève](docs/gateway-monmono.md), [priorité donnée à Paco après accord](docs/parcours-ia.md) et [soldes par formule](docs/quotas.md). Aucun basculement automatique en cas d’échec |
| Vocal        | [Écoute des réponses et appels](docs/paco-vocal.md). La dictée indépendante reste limitée à 90 s et 4 Mo par défaut                                                                                                                      |
| Stripe       | `STRIPE_MODE=off` et ventes fermées par défaut. [Guide de production directe](docs/stripe-production.md), [environnement isolé](docs/stripe-demarrage.md) et [facturation](docs/billing.md)                                              |
| Exploitation | [Préparation du lancement](docs/lancement.md), [rentabilité](docs/rentabilite.md) et [rapprochement](docs/rapprochement.md)                                                                                                              |
| Vidéos       | [Préparation hebdomadaire](docs/studio-automatisation.md), [vidéos des activités](docs/videos-activites.md) et [couverture du catalogue](docs/couverture-videos.md)                                                                      |

1. Pour une preview autorisée, sélectionner le dépôt à sa racine dans un projet Vercel Mon Mono, preset Next.js, Node 24 et gestionnaire pnpm épinglé par `packageManager`. Activer Corepack si nécessaire. Installer avec `pnpm install --frozen-lockfile`, compiler avec `pnpm build` et garder le répertoire de sortie par défaut.
2. Utiliser un **projet Supabase de test indépendant**. Vérifier son identifiant et sa sauvegarde. Appliquer les migrations manquantes de `supabase/migrations/` dans l’ordre de leur horodatage après vérification de l’existant. En cas de retour arrière, suspendre les écritures, rétablir la dernière application compatible et conserver les tables. Corriger par migration additive. Une restauration éventuelle se fait dans une autre base avec rapprochement des écritures. [Modèle, génération des types et restauration](docs/database.md).
3. Définir les variables pour la portée **Preview** uniquement. Pour la recette sur une URL de déploiement Mon Mono générée par Vercel, omettre `APP_URL` afin d’utiliser son origine HTTPS exacte. Sinon, déclarer une origine HTTPS stable sans chemin. Dans Supabase, activer e-mail, mot de passe et confirmation, régler Site URL et autoriser uniquement le retour de cette origine vers `/auth/callback**`. Vérifier les réglages de messagerie de test et la protection d’accès Vercel. [Détails Auth](docs/auth.md).
4. Reconstruire après changement des variables publiques. Contrôler confirmation, récupération, isolation de deux comptes de test, vidéo et débrief avant toute diffusion. En production, utiliser exclusivement des variables séparées et `SUPABASE_ENV=production`. Vérifier que les pages privées et les retours de paiement restent exclus de l’indexation. La canonique n’implique aucune modification DNS. Garder les ventes fermées tant que les conditions de lancement ne sont pas réunies.
5. Avant toute ouverture, valider [les traitements et l’information des mineurs](docs/privacy.md), les journaux des prestataires, le budget IA, les appareils mobiles réels et [les sources réglementaires](docs/sources.md). Les vérifications documentaires locales ont utilisé des copies des données ouvertes de la DILA. Recontrôler les versions officielles en vigueur et les sanctions avant diffusion.

## Développement, sécurité et mesure

- `lib/model.ts`, `lib/coach.ts` et `lib/catalog.ts` définissent les données éditables, la priorité et les contenus. `app/api/student` confirme le document complet par contrôle de révision. La limite du document est de 2 Mio. La section de suivi du journal affiche le dernier résultat d’exercice en Découverte et jusqu’à 1 000 tentatives avec le droit `fullHistory`. L’export paginé couvre l’ensemble des lignes du compte.
- `lib/server.ts`, `proxy.ts` et `lib/student-server.ts` vérifient la session et les écritures. Les corrections, les réponses attribuées à Paco, les quotas et la facturation passent par des opérations serveur cloisonnées. Le serveur recalcule chaque résultat importé. Le brouillon invité n’est pas une preuve d’examen.
- `lib/ai/` sépare l’historique, la consigne versionnée, le filtrage, l’audio et les adaptateurs. Les limites de détection et le traitement des données libres sont décrits dans [le guide IA](docs/ai.md). L’oubli des échanges est distinct des éléments explicitement ajoutés au suivi.
- `supabase/cohorte_pilote.sql` produit les numérateurs et dénominateurs sur 30 jours pour les seuls pilotes consentants. Exécution réservée à l’exploitant. [Fenêtre, dédoublonnage et absence de deuxième leçon connue](docs/database.md#mesure-du-pilote).

### Modifier l’interface dans v0.dev

Conserver une seule branche de travail. Utiliser le diff pour revoir les changements. Les composants de présentation sont éditables dans `components/`, `app/bienvenue/Welcome.tsx` et `app/app/`. Par exemple, modifier l’accueil dans `app/app/CoachingHome.tsx`, `Bubble` dans `app/app/paco/Messages.tsx`, les onglets et le suivi dans `app/app/progression/` (`Goals.tsx`, `Journal.tsx`, `History.tsx` et `Training.tsx`), `DebriefReview` et `ExercisePlayer` dans `components/`. Préserver les types, les libellés accessibles, les états d’erreur et de chargement, les liens, le contrat de `useStudent` et les confirmations. Les utilitaires Tailwind utilisent le préfixe `tw:`. Les styles communs sont dans `app/globals.css`. La démonstration publique utilise `components/Landing.tsx`, `components/LandingControls.tsx` et `app/landing.css`. Le rendu des bulles est partagé avec le fil via `app/app/paco/MessageFrame.tsx`. Aucun HTML injecté ni iframe. Ne pas déplacer les opérations privilégiées ou les clés dans un composant client.

### Ajouter un défi vidéo ou un Reel

Déposer les fichiers autorisés avec leur licence, une affiche et un WebVTT français dans `public/monmono/`. Dans `lib/catalog.ts`, reprendre la structure de `cycliste` sous un nouvel identifiant stable. Définir version, thème, compétence, niveau, boîte, durée, question, choix, index de réponse, correction et explication. Renseigner `video.src`, `poster`, `captions` et `pauseAt` en secondes, ainsi que l’URL officielle et sa date de contrôle si applicable. Tester la pause, les sous-titres et le replay. Garder le statut `draft` jusqu’à validation, puis choisir `published` pour l’intégrer automatiquement au catalogue. Conserver les références des contenus déjà joués. Incrémenter la version lors d’une modification pédagogique. Pour les réponses réglementaires de Paco, revoir séparément les règles d’admission dans `lib/ai/safety.ts`.

## Tests

Installer Chromium avec `pnpm exec playwright install chromium` ou définir `CHROMIUM_PATH` pour un navigateur installé. FFmpeg permet de tester les vrais conteneurs audio. Démarrer Supabase local sans clé IA ni Stripe distante. Arrêter le serveur de développement avant la compilation.

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm start --hostname 127.0.0.1
```

Dans un deuxième terminal, sur cette même machine, lancer les suites qui créent et suppriment leurs comptes locaux.

```sh
pnpm integration
pnpm e2e
```

Les intégrations utilisent Auth, PostgreSQL, PostgREST et Mailpit locaux. Les tests de Stripe utilisent des événements signés localement et simulent les appels réseau. Les scénarios IA vérifient les filtres, les erreurs, les limites, la reprise et le repli sans clés. Ils ne valident pas un compte fournisseur.

Pour comparer l’accueil public, servir la version de référence isolée sur un autre port. Lancer `node scripts/capture.mjs URL DOSSIER` une fois par serveur dans le même Chromium, puis comparer les PNG de même nom. Les cinq tailles sont 320 × 720, 390 × 844, 768 × 1 024, 1 280 × 900 et 1 440 × 900. Le script attend les polices, décode les images et réduit les animations.
