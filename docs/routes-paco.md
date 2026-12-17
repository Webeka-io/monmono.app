# Accès à Paco et compatibilité des anciens liens

L’espace élève a trois entrées principales, **Accueil**, **Paco** et **Progression**. L’avatar donne accès aux paramètres. Pour ouvrir directement les bilans, utiliser `/app/progression?tab=progression`. Sans paramètre, la page s’ouvre sur **Objectifs**.

## Inventaire et décisions

La version de référence est `main` à `4bc6d01`. Elle contient les commits de la branche locale `work` à `4bae953`, puis 39 autres commits, dont le journal quotidien et la suppression de l’ancienne carte de progression. Avant modification, le routeur Next.js comptait 33 fichiers `page.tsx` et 52 fichiers `route.ts`, sans groupe de routes. Les trois segments dynamiques sont indiqués par `[id]` dans les tableaux. Après modification, la seule nouvelle page est `/defis`. Le dépôt ne contient pas de plan du site.

La fusion avec `main` à `412c777` conserve le préchargement du journal, la pagination des exercices et la mise en cache de la page publique. Cette version ajoute le gestionnaire privé `/api/session`, soit 53 fichiers `route.ts` au total. La fusion avec `3905c5a` conserve les deux onglets de Paco v4, la modification des objectifs et la formule gratuite sans essai Premium.

L’inventaire croise les routes avec les liens des composants, les réglages, les modèles de retour après connexion, les appels serveur, les notifications, les médias publiés, la documentation et les tests. Aucune campagne documentée dans le dépôt ne fournit d’autre adresse à conserver. Les sources contiennent la configuration de la mesure et les requêtes de cohorte, sans statistiques de fréquentation par page.

### Entrées publiques

| Entrée | Décision et destination | Justification |
| --- | --- | --- |
| `/` | Remplacer le parcours principal par l’exemple en HTML sur `/#exemple`. | L’histoire fictive se lit sans compte, sans micro et sans requête de coaching. La session adapte les liens. Le compte gratuit est accessible sans période d’essai. Aucune donnée personnelle n’est affichée. |
| `/#rubriques` | Garder une ancre au niveau de la démonstration. | Les anciens liens fonctionnent même si le navigateur n’envoie pas le fragment au serveur. |
| Anciennes fenêtres du défi, de l’épreuve, du chiffre et de la correction | Déplacer les activités vers `/defis`, accessible depuis le pied de page. La fiche, la question et la correction ont respectivement les paramètres `?exercice=examen`, `?exercice=chiffre` et `?exercice=film`. | L’élève peut toujours jouer en invité, conserver un résultat local pendant une heure et choisir de l’importer après connexion. L’exemple de conversation ne crée aucune tentative. |
| Ancienne présentation vidéo | Supprimer le lecteur de présentation et ses médias spécifiques. | La fenêtre était le seul point d’entrée de la présentation. Le film du cycliste et les lecteurs pédagogiques restent utilisés. |
| `/videos-paco` et `/videos-paco/sous-titres` | Conserver le lecteur public et les sous-titres. | Le pied de page, l’entraînement et les liens publiés utilisent les séries et épisodes. Le lecteur garde `serie`, `episode`, `etape` et `phase`. Les sous-titres sont liés à la version du clip. |
| `/premium` | Conserver les offres, le comparatif et les retours de paiement. | Le catalogue serveur fixe les formules disponibles. Les messages vocaux et les minutes d’appel ont des règles différentes. |
| `/assistance`, `/cgv`, `/confidentialite`, `/retractation` | Conserver les pages et les liens vers l’abonnement. | L’aide, les droits sur les données, les cookies, la rétractation et la résiliation doivent rester accessibles. |

### Espace élève

| Entrée | Décision et destination | Justification |
| --- | --- | --- |
| `/app` | Conserver l’accueil. Les boutons ouvrent le fil de Paco ou sa préparation. | L’objectif complet et le dernier bilan proviennent du compte. Une date dépassée ne confirme aucune leçon. |
| `/app/paco` | Conserver le fil, les intentions `preparer`, `bilan`, `raconter`, `commencer` et `revoir` ainsi que le jour à revoir. Les parcours de préparation et de bilan acceptent un identifiant d’objectif au format UUID. | L’amorce de préparation reprend l’objectif sans envoi automatique. Le récit reste possible dans le fil. |
| `/app/progression`, `?tab=objectifs` | Ouvrir **Objectifs**. | L’accueil, le fil et le journal utilisent le même [historique d’objectifs](paco-objectifs.md). Les 32 repères de formation restent distincts de l’objectif de séance. |
| `/app/progression?tab=progression`, `/app/progression?date=AAAA-MM-JJ` | Ouvrir le journal, à la date demandée si elle est valide. | Les liens **Voir mon bilan** et les anciens favoris datés doivent retrouver la journée et ses corrections. |
| `/app/suivi` | Fusionner l’interface dans le journal. Rediriger vers `/app/progression?tab=progression&section=suivi#suivi` en conservant une éventuelle date ISO valide. | L’ancien écran regroupait l’objectif, les heures, les leçons confirmées, les observations et les tentatives. La section repliable reprend l’historique et ses actions. Le paramètre ouvre la section même après reconnexion. |
| `/app/progression/route`, `/app/progression?vue=conduite`, `/app/progression?vue=defis` | Rediriger vers `/app/progression?tab=progression`, avec `&date=AAAA-MM-JJ` si la date est valide. | Ces favoris ouvraient déjà les bilans avant l’ajout de l’onglet par défaut. |
| `/app/preparation` | Conserver la redirection vers `/app/paco?intent=preparer`. Garder la fiche sur `/app/preparation?fiche=1`. | Les paramètres proposent encore la fiche, la question à poser au moniteur et le rappel lié à la date. |
| `/app/debrief` | Conserver la saisie manuelle, le brouillon et le paramètre `objectif`. | Ce parcours permet de confirmer une séance sans IA. Il est lié depuis le suivi, l’examen, le programme, le retour d’appel et les rappels. |
| `/app/entrainement` et `/app/entrainement/[id]` | Conserver le catalogue et les exercices publiés. | Les réglages, le défi du jour, les vidéos, les rappels et les corrections donnent accès aux exercices autorisés. |
| `/app/entrainement/programme` et `/app/entrainement/programme/[id]` | Conserver les grilles, chaque repère et ses variantes `?exercice=…`. | L’index des 32 repères, la reprise des erreurs et le retour d’examen mènent à des situations différentes. |
| `/app/entrainement/erreurs`, `/app/entrainement/examen`, `/app/entrainement/manoeuvres`, `/app/entrainement/oral` | Conserver les quatre activités. | Révision des erreurs, échéances de l’examen, fiches et scènes de manœuvre, séries et reprise d’une session orale dépendent de ces routes. |
| `/app/videos` | Conserver le catalogue privé, les filtres et les liens par `id` ou par version `video`. | Les réglages, les corrections et les rappels utilisent le lecteur privé. Le serveur vérifie les droits, la version et la progression. |
| `/app/parametres` | Conserver les réglages via l’avatar, dont `#mon-abonnement`. | Le profil, les accords, les corrections, l’aide, les rappels et la gestion du contrat y restent accessibles. |
| `/app/rappel/[id]` | Conserver le relais des notifications. | Le serveur vérifie le compte, l’éligibilité et la destination à l’ouverture. |

### Authentification et services

| Entrée | Décision et destination | Justification |
| --- | --- | --- |
| `/inscription`, `/connexion`, `/bienvenue` | Conserver. Depuis l’accueil public, ouvrir `/inscription?next=%2Fapp%2Fpaco` pour un visiteur et `/app/paco` pour un compte connecté. | La confirmation et l’accueil initial restent requis selon la session. Le retour interne est filtré par `internalPath`. |
| `/auth/oubli`, `/auth/nouveau`, `/auth/callback`, `/auth/session`, `/auth/logout` | Conserver la récupération, le retour d’e-mail et les opérations de session. | Le code de confirmation est lié au navigateur. La récupération a sa propre destination. |
| `/premium?billing=returned`, `cancelled`, `pending` ou `error` | Conserver ces états et le retour du portail sur `/app/parametres#mon-abonnement`. | Stripe et les formulaires de facturation les utilisent. Le serveur établit les droits à partir du compte et des paiements. |
| `/admin`, `/admin/rentabilite`, `/admin/studio-paco` | Conserver avec leurs contrôles de rôle. | Exploitation, suivi des coûts, production éditoriale et connexions externes. |
| `/relecture` | Conserver en accès restreint. | Outil de vérification du [catalogue](catalogue-v2.md) avec liste de comptes autorisés en local ou en prévisualisation isolée. |
| `/api/session` | Maintenir la vérification privée de la session indépendamment du document public. | Sans JavaScript ou avant la réponse de session, `?start=paco` dirige vers le fil ou l’inscription. `?result=1` conserve le parcours d’import volontaire du défi. |
| `/api/…` | Conserver les 47 autres gestionnaires. | Comptes, export, bilans, exercices, IA, voix, vidéos, consentement, notifications, facturation, administration et Studio ont leurs propres consommateurs. |

## Fichiers et contrôles

La démonstration utilise uniquement du texte. Le dépôt ne contient pas de prise publique correspondant exactement à la réponse sur le créneau. Dans l’espace élève, le fil existant gère les accords, l’accès à la dictée et l’éventuelle synthèse vocale. L’objectif repose sur les observations validées et sur le [journal existant](ai.md#source-et-limites-du-bilan).

- **Code retiré sur place** — le sélecteur de fenêtres, la boîte de dialogue et les symboles associés de `components/Landing.tsx`, leurs styles dans `app/landing.css`, le composant `Presentation` dans `components/ExercisePlayer.tsx` et le traitement spécial de l’ancienne carte dans `components/Student.tsx`. Le sélecteur d’accueil obsolète `homeSummary` et le composant vidéo sans appelant `LessonVideo` ont été retirés.
- **Ressources retirées** — `public/monmono/compteur.svg` et les fichiers `paco.fr.vtt`, `paysage.mp4`, `paysage.webp`, `site.mp4` et `site.webp` de `public/monmono/presentation/`.
- **Composants déplacés et adaptés** — `app/app/suivi/Progress.tsx` devient `app/app/progression/History.tsx` et `app/app/suivi/Objectives.tsx` devient `app/app/progression/Training.tsx`. L’ancien écran autonome et ses doublons ont disparu. L’onglet `Goals.tsx` de Paco v4 affiche l’objectif de séance et son critère.
- **Redirections conservées** — les fichiers de page de `/app/suivi`, `/app/preparation` et `/app/progression/route` assurent la compatibilité des anciens liens. Aucune autre page de test autonome sans consommateur n’apparaît dans l’inventaire.
- **Ressources partagées** — `defi.jpg`, `defi.mp4`, `poster.jpg`, `reel.mp4` et `reel.vtt` servent encore aux exercices. Les lecteurs, les versions publiées et le service de sous-titres restent disponibles.

Pour vérifier la parité sur une [installation locale](local.md), comparer un profil Pilote ou Premium et un profil Découverte ayant des tentatives. Contrôler les durées initiales et ajoutées, une séance sans durée, les corrections, les observations et les exercices. Sans `fullHistory`, seul le dernier résultat d’exercice est affiché dans cette section. Les données antérieures restent conservées. Corriger puis supprimer un bilan quotidien et vérifier l’objectif sur l’accueil, dans le fil et dans **Objectifs**.

Les parcours Playwright concernés sont notamment `public`, `meta`, `auth`, `journal`, `progression`, `road`, `reglages`, `lucas`, `other`, `programme`, `videos`, `premium` et `pwa` dans `e2e/`. Utiliser des comptes fictifs locaux et les doubles de fournisseurs.
