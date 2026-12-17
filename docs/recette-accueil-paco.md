# Les deux accueils de Mon Mono

Depuis la page publique, **Voir un exemple** montre la conversation fictive d’Inès. **Commencer avec Paco** ouvre l’inscription, puis la confirmation par e-mail et l’accueil initial. Avec une session ouverte, **Retrouver Paco** ouvre directement le fil. L’accueil élève affiche le prochain objectif, puis un lien vers le dernier bilan disponible.

Le [tableau des routes](routes-paco.md) détaille les destinations, les droits conservés et les fichiers supprimés. La référence « avant » est `main` à `4bc6d01`. Elle intègre la branche locale `work` ainsi que le journal quotidien et les dernières modifications de la messagerie.

## Avant et après

Les captures ont été réalisées dans Chromium en français, avec les mêmes dimensions et les mêmes données fictives de chaque côté. Ouvrir une image pour la voir à sa taille d’origine.

| Téléphone · 390 × 844 | Avant | Après |
| --- | --- | --- |
| Page publique | [![Avant, défi de conduite](captures-accueil/avant/public-390.png)](captures-accueil/avant/public-390.png) | [![Après, conseil et objectif](captures-accueil/apres/public-390.png)](captures-accueil/apres/public-390.png) |
| Accueil élève | [![Avant, choix de l’activité](captures-accueil/avant/eleve-390.png)](captures-accueil/avant/eleve-390.png) | [![Après, préparation, objectif et bilan](captures-accueil/apres/eleve-390.png)](captures-accueil/apres/eleve-390.png) |

| Ordinateur · 1 440 × 900 | Avant | Après |
| --- | --- | --- |
| Page publique | [![Avant, présentation et défi](captures-accueil/avant/public-1440.png)](captures-accueil/avant/public-1440.png) | [![Après, composition avec Paco et la discussion](captures-accueil/apres/public-1440.png)](captures-accueil/apres/public-1440.png) |
| Accueil élève | [![Avant, accueil élève sur ordinateur](captures-accueil/avant/eleve-1440.png)](captures-accueil/avant/eleve-1440.png) | [![Après, préparation de la leçon et bilan](captures-accueil/apres/eleve-1440.png)](captures-accueil/apres/eleve-1440.png) |

### Navigation publique

| Largeur | Page | Navigation |
| --- | --- | --- |
| 360 px | [Premier écran](captures-accueil/apres/public-360.png) | [Menu ouvert](captures-accueil/apres/menu-360.png) |
| 390 px | [Page entière](captures-accueil/apres/complet-390.png) | [Menu ouvert](captures-accueil/apres/menu-390.png) |
| 768 px | [Premier écran](captures-accueil/apres/public-768.png) | [Menu ouvert](captures-accueil/apres/menu-768.png) |
| 1 440 px | [Page entière](captures-accueil/apres/complet-1440.png) | [Navigation toujours visible](captures-accueil/apres/public-1440.png) |

Le bouton se termine à 416, 434, 486 et 641 pixels du haut de la page, respectivement. Le titre tient sur trois lignes. Le menu mobile s’ouvre avec Entrée et place le focus sur le premier lien. Échap le referme et rend le focus au bouton.

### Accueil selon le profil

Au [premier accès](captures-accueil/apres/first-390.png), Paco propose de parler sans afficher de leçon fictive. [Sans objectif](captures-accueil/apres/nogoal-390.png), l’élève peut ouvrir le fil et retrouver son dernier bilan.

## Comparaison du suivi

Le même compte fictif a été ouvert avant et après via `/app/suivi`. Les données restent dans le journal, le profil et l’historique existants. La fusion ne demande aucune migration.

| Information | Avant | Après |
| --- | --- | --- |
| Objectif validé | Prochain objectif, avec la question à poser au moniteur | Objectifs par défaut, même texte que sur l’accueil et dans le fil |
| Repères de formation | Quatre blocs de 9, 7, 9 et 7 repères | 32 repères dans la section **Mon suivi**, indépendants de l’objectif de séance |
| Heures et séances du compte Pilote | 10 h déclarées, puis 90 min et 60 min | 12 h 30 au total, avec le détail des deux séances et leurs corrections |
| Observations | Deux réussites et accès aux souvenirs | Deux réussites, mêmes dates et provenance, correction et oubli accessibles |
| Exercices du compte Pilote | Un premier essai incorrect, puis une réussite | Les deux tentatives et les filtres restent accessibles |
| Ancien abonnement, sans droit à l’historique complet | Dernier résultat uniquement, détail des heures réservé | Même limite, même dernier résultat, accès aux réglages et à la correction |

| Profil | Ancien écran | Nouvel onglet | Nouvelle section dépliée |
| --- | --- | --- | --- |
| Pilote | [Mon suivi](captures-accueil/avant/suivi-goal-1440.png) | [Objectifs](captures-accueil/apres/objectifs-goal-390.png) | [Journal et historique](captures-accueil/apres/suivi-goal-1440.png) |
| Abonnement échu | [Mon suivi](captures-accueil/avant/suivi-expired-1440.png) | [Objectifs](captures-accueil/apres/objectifs-expired-390.png) | [Journal et aperçu](captures-accueil/apres/suivi-expired-1440.png) |

Les données de la séance du 15 décembre sont fictives. Un changement de bilan, sa suppression, une leçon manuelle plus récente et une séance planifiée déjà passée font l’objet de vérifications distinctes. La date prévue ne suffit jamais à valider une séance.

## Contrôles de la refonte initiale (`50fba4f`)

| Vérification locale | Résultat |
| --- | --- |
| `pnpm typecheck`, `pnpm lint`, `pnpm build` | Réussis. La compilation de production Next.js a abouti, y compris la génération des pages et la collecte des dépendances. |
| `pnpm test` | 352 tests réussis, aucun échec ni test ignoré. |
| `pnpm audit:v2` | 275 éléments vérifiés. Aucun contenu à corriger ni périmé. |
| Intégration ciblée | 22 tests réussis sur Supabase local, dont droits, journal, historique, consentement, facturation et traitement des événements reçus en double. |
| Chromium avec Playwright | 76 scénarios distincts réussis dans les suites ciblées détaillées ci-dessous. |

- **Page publique, consentement, installation et pages commerciales** · 40 scénarios dans `public`, `meta`, `pwa` et `commerce-pages`. Sur cette version, la seule requête d’API de l’accueil lit le consentement. La fusion ultérieure conserve aussi la vérification privée de session. Les clics sur la démonstration et le début d’inscription ne produisent aucune conversion. Le refus reste enregistré au rechargement. Les événements réels de confirmation, de début de paiement et de souscription sont couverts par les tests serveur avec un destinataire simulé.
- **Contenus** · deux scénarios supplémentaires dans `public` et `programme`. Le lecteur public conserve les paramètres de série, d’épisode, d’étape et de correction. La version des sous-titres correspond à celle du clip. Le chargement du fichier vidéo distant est bloqué pendant ce contrôle.
- **Compte et accès** · 11 scénarios dans `auth`, `lucas`, `other` et `reglages`. Ils couvrent la confirmation par e-mail, les consentements, la récupération du compte, l’import invité volontaire, le brouillon manuel, les anciens favoris et les retours après connexion.
- **Journal et anciens favoris** · 11 scénarios dans `journal`, `progression` et `road`. Une tentative de synchronisation des rappels au passage par une ancienne URL a été corrigée. Les cinq largeurs passent. Le parcours au clavier a été rejoué après avoir attendu la fin du retour vers l’accueil.
- **Accueil et messagerie** · neuf scénarios dans `home`, `coaching-v2`, `paco-chat` et `voice-message`. Ils couvrent notamment les corrections, la suppression d’objectif, la confirmation d’une séance passée, le fil au clavier et les messages vocaux avec microphone simulé.
- **Offres et vidéos privées** · trois scénarios dans `premium-trial`, `premium` et `videos`. Ils couvrent l’essai, les quotas, le retour de paiement, la réception répétée du même événement, la résiliation, la réactivation, l’échéance et la reprise de lecture.

Les suites de navigateur et d’intégration sont ciblées sur le périmètre modifié. Les essais ne sollicitent ni le réseau public de diffusion vidéo, ni les services IA et audio payants, ni les prestataires réels de paiement et de publicité.

## Intégration des optimisations de `main` (`412c777`)

La page publique utilise le même HTML pour les visiteurs et les élèves connectés. Seule la réponse privée de `/api/session` adapte les liens. Si la session tarde à arriver, le bouton passe par `/api/session?start=paco` qui vérifie le compte à l’instant du clic. Le journal conserve la lecture anticipée lors d’une navigation effective et les résultats des exercices restent paginés selon les droits.

Le typage, le lint et les 367 tests unitaires ont réussi après la fusion. Le test d’intégration de pagination a vérifié 1 002 tentatives horodatées au même instant, puis le retrait de l’accès complet.

## Intégration de Paco v4 et du Freemium de `main` (`3905c5a`)

La dernière fusion reprend les [objectifs de séance](paco-objectifs.md) et les [vocaux à la première écoute](paco-vocal.md). Le journal fournit le même objectif actif à l’accueil, au fil et aux onglets. La préparation vérifie son identifiant et affiche le contexte sans envoyer de message au nom de l’élève. Les retours sur objectif, les corrections et les suppressions restent dans le journal existant.

La formule gratuite est accessible dès l’inscription, sans essai Premium. Les conditions actuelles figurent dans [le guide de facturation](billing.md). Les captures « après » montrent cette version. L’écran de chargement de l’espace élève ne masque plus la page publique quand JavaScript est désactivé.

Les 379 tests unitaires et quatre tests d’intégration ont réussi. Ces derniers vérifient les décisions d’objectif, les droits à l’inscription et après paiement, la fin de l’ancien essai et la pagination de 1 002 tentatives.

La compilation de production, le typage et le lint ont réussi. Les 78 scénarios Chromium ciblés ont tous réussi après correction et reprise des trois parcours concernés. Le passage rapide entre onglets au clavier, qui pouvait conserver l’ancienne sélection, a réussi trois fois consécutives. Les deux autres reprises vérifient le choix d’une durée Premium après navigation et l’affichage du bon abonnement après reconnexion. Aucun paiement réel n’a été effectué.

Les onze contrôles HTTP locaux couvrent la page publique, les deux accès à la session, l’accueil élève, le fil, les anciens favoris dont un bilan daté, les offres, les défis et le manifeste.

## Dépendances et périmètre

Aucun enregistrement officiel publiable du conseil exact sur le créneau n’a été identifié. La démonstration partage la présentation des bulles, reste entièrement lisible et ne fait appel à aucun service vocal. La dictée et les réponses audio du fil restent soumises aux réglages, aux consentements et à la disponibilité déjà gérés par Mon Mono.

Les tests utilisent une base Supabase locale distincte, des comptes fictifs, des e-mails capturés localement et des services simulés. Les ports de test fixes ont été adaptés uniquement dans les copies de recette. Les vérifications locales ne déclenchent aucun paiement, envoi publicitaire ou appel vocal réel. Le déploiement du nouvel accueil ne demande aucune migration supplémentaire par rapport à `3905c5a`.
