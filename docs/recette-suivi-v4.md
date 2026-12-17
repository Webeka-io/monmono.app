# Paco entre deux leçons

Recette locale du 17 décembre 2026 sur la branche `codex/paco-objectifs-v4`. La branche locale `work` à `4bae953` est un ancêtre de `main` à `4bc6d01`. Les 39 commits suivants comprennent le fil et le journal récents. Le travail est parti de ce dernier état en conservant la branche initiale. Aucun déploiement, envoi de message externe, achat ni modification des prix Stripe ou des vidéos du Studio.

## Ce qu’Inès retrouve

Inès a réussi un créneau avec l’aide de son moniteur. Paco lui propose d’annoncer son repère avant l’indication. Elle dit merci et quitte la conversation. Les vues ci-dessous proviennent du même compte fictif avant toute écoute. Le mode limité signale l’absence de fournisseur de chat. Le transport de synthèse est simulé dans ce parcours local. Les captures sans objectif utilisent un second profil fictif.

| Accueil | Fil de Paco | Objectifs |
| --- | --- | --- |
| [![Carte sous le bouton de préparation](captures/suivi/accueil-390.png)](captures/suivi/accueil-390.png) | [![Vocal replié et conclusion écrite](captures/suivi/paco-390.png)](captures/suivi/paco-390.png) | [![Objectif, critère et actions](captures/suivi/objectifs-390.png)](captures/suivi/objectifs-390.png) |

| Vue de contrôle | 375 × 812 | 390 × 844 | 1 440 × 900 |
| --- | --- | --- | --- |
| Accueil sans objectif | [375](captures/suivi/premiere-visite-375.png) | [390](captures/suivi/premiere-visite-390.png) | [Ordinateur](captures/suivi/premiere-visite-1440.png) |
| Accueil après la leçon | [375](captures/suivi/accueil-375.png) | [390](captures/suivi/accueil-390.png) | [Ordinateur](captures/suivi/accueil-1440.png) |
| Fil avant lecture | [375](captures/suivi/paco-375.png) | [390](captures/suivi/paco-390.png) | [Ordinateur](captures/suivi/paco-1440.png) |
| Transcription dépliée | [375](captures/suivi/transcription-375.png) | [390](captures/suivi/transcription-390.png) | [Ordinateur](captures/suivi/transcription-1440.png) |
| Objectifs | [375](captures/suivi/objectifs-375.png) | [390](captures/suivi/objectifs-390.png) | [Ordinateur](captures/suivi/objectifs-1440.png) |
| Progression et bilan daté | [375](captures/suivi/journal-375.png) | [390](captures/suivi/journal-390.png) | [Ordinateur](captures/suivi/journal-1440.png) |

À son retour, Paco vérifie l’occasion d’essayer. Une séance en ville sans créneau laisse l’objectif ouvert. Si Inès a trouvé son repère sans aide mais peine à le justifier, l’essai reste dans l’historique et l’objectif suivant porte sur l’explication en une phrase. L’application n’interprète ni son retour, ni une écoute, ni une date passée comme un essai.

## Décisions et limites

- Les [objectifs](paco-objectifs.md) suivent le consentement aux bilans. La réponse finale et sa décision sont publiées ensemble. Le serveur utilise un ensemble d’exercices relus pour les situations reconnues et contrôle la dernière phrase de la réponse IA pour les autres cas. Si la formulation ne permet pas une extraction fiable, la réponse reste lisible et la priorité antérieure subsiste. La couverture du français libre reste partielle. Aucune seconde inférence ni tâche de clôture. La fenêtre configurable de 30 minutes commence au dernier événement pertinent.
- Le prénom provient seulement du profil. La question écrite de retour est personnalisée localement quand le prénom est exploitable et absent des réponses récentes. Le plan de travail de l’élève et ses bilans restent soumis aux droits et à la mémoire autorisée.
- Pour chaque [réponse du fil](paco-vocal.md), le serveur choisit le format après validation du texte. Au premier clic, l’API exige l’identifiant du tour et relit le contenu autorisé. Le MP3 est limité à 1 000 000 octets, de 0,5 à 60 secondes. Avec accord de conservation, le fichier appartient au message et reste dans le schéma privé Supabase. Sans cet accord, seule la session peut le relire. Le retrait des droits, la perte du fichier et l’échec après envoi ne donnent jamais lieu à une nouvelle synthèse du même tour.
- Le [rapport de rentabilité](quotas.md) distingue les propositions, demandes, générations, caractères, réécoutes demandées, échecs, provisions et coûts connus. Une requête de lecture ne prouve pas une écoute complète. Les plafonds du fil sont distincts des minutes d’appel. Les appels continus et le Studio conservent leurs modèles.

## Installation et retour arrière

Après sauvegarde, appliquer dans l’ordre les trois migrations entières de `supabase/migrations/`. L’état de départ attendu va jusqu’à `20261218000400_paco_forgotten.sql`. Les [instructions de repli](paco-migrations.md) décrivent les contrôles d’empreinte et les conditions d’arrêt des écritures.

| Ordre | Installation et repli portant le même nom | Restauration dans `supabase/rollback/` |
| --- | --- | --- |
| 1 | `20261218000500_paco_goals.sql` | `restore_paco_goals.sql` |
| 2 | `20261218000600_paco_reply_turns.sql` | `restore_paco_reply_turns.sql` |
| 3 | `20261218000700_paco_reply_gateway.sql` | `restore_paco_reply_gateway.sql` |

Suspendre les écritures concernées, attendre les opérations en cours et rapprocher les provisions. Le repli fonctionnel utilise les fichiers homonymes dans `supabase/rollback/` dans l’ordre **3, 2, 1** avec le code compatible en mode écrit. Les données, fichiers et compteurs restent en place, ainsi que les protections d’effacement. Pour reprendre, restaurer dans l’ordre **1, 2, 3** et vérifier les droits et la réécoute avant réouverture. Le test combiné compare les données avant et après le cycle.

## Voix privée et coût

Le [catalogue Gateway](https://ai-gateway.vercel.sh/v1/models) et la [grille de l’API ElevenLabs](https://elevenlabs.io/pricing/api) indiquent 80 USD par million de caractères pour v4 standard au moment du contrôle. La convention locale compte les points de code Unicode après suppression des blancs périphériques et normalisation NFC du texte transmis. Au tarif de référence, hors suppléments, incidents facturés, stockage, transfert et autres IA, les plafonds théoriques sont les suivants.

| Formule | Générations | Caractères | Coût théorique de synthèse |
| --- | --- | --- | --- |
| Découverte | 5 à vie | 1 000 à vie | 0,08 USD |
| Premium 1, 3 ou 6 mois | 200 par période mensuelle | 30 000 par période | 2,40 USD |

Le premier plafond atteint bloque la génération. Une moyenne de 200 caractères donne 150 synthèses Premium. Atteindre 200 synthèses exige 150 caractères ou moins en moyenne. La limite de 60 000 caractères reste inactive. Le compte pilote conserve son calendrier de droits.

**La voix privée n’est pas validée sur ce compte.** Le SDK Gateway installé a été exercé avec un transport simulé, y compris les refus et les délais dépassés. Une vérification autorisée avec le titulaire doit encore établir l’accès à la voix « Mon Mono - Paco » sur `elevenlabs/eleven-v4`, le timbre français, les droits d’usage, le traitement des données, le format reçu, la latence et le montant facturé, y compris les caractères accentués et les suppléments éventuels. Aucun reçu réel n’a été produit.

Conserver les réglages fermés dans [le modèle de configuration](../.env.example). `PACO_REPLY_MONTHLY_CENTS` représente des centimes d’euro par mois civil de Paris pour l’ensemble des élèves. À zéro, le fil reste écrit. Les plafonds globaux et vocaux restent cumulatifs. Le [guide d’activation](eleven-vocal.md) décrit le tarif daté du registre, le change, l’identité privée côté serveur et les attestations propres à v4. Aucun budget réel, aucune recharge et aucune attestation n’ont été activés.

## Résultats du 17 décembre 2026

| Contrôle | Résultat et portée |
| --- | --- |
| Types, lint et compilation | `pnpm typecheck`, `pnpm lint` et `pnpm build` réussis. Vérification ESLint des derniers fichiers retouchés et nouveau contrôle TypeScript réussis. |
| Tests unitaires | 361 réussis sur 361. Cas du créneau avec aide, refus d’attribuer un résultat à un quiz ou à un ancien échange, négation du geste, prénom absent, sécurité, seuils 80/81 et 300/301, accents et comptage. |
| Intégrations | 90 réussies sur 90. Schéma neuf, reprise Flash, droits historiques, dernier crédit concurrent, fin de mois, gratuit → Premium → gratuit, limitation de débit, échec de stockage, réconciliation des provisions, effacement et repli combiné. Le contrôle Next et Supabase du chat a aussi été rejoué après le durcissement de la fenêtre d’historique. |
| Chromium | Les 89 scénarios ont réussi sur l’ensemble des exécutions. La suite complète a donné 88 réussites et un échec de redirection après suppression du compte. L’actualisation inutile du journal a été retirée. Le scénario corrigé et les cinq tests du lecteur ont ensuite réussi ensemble sur une compilation isolée. Les cinq parcours du compte, des réglages et du suivi à deux appareils ont aussi réussi sur la compilation finale du dépôt. |
| WebKit | 7 réussis sur 7. Durée réelle du MP3 de test, pause, vitesse, second geste, cache, incident de flux, sécurité, déconnexion entre fenêtres et refus de session au retour au premier plan. |
| Non-régression | Appel continu, dictée, historique, préférences, soldes Découverte et pilote, rentabilité, achat simulé, Studio Paco et vidéos validés localement. Le contrôle des 131 fichiers JavaScript publics compilés n’a trouvé aucune occurrence de l’identifiant privé de la voix. |

Le test à deux sessions a également été relancé après ajout d’un changement d’identité sur le second appareil. Alors que le fichier du premier compte existe encore, un ancien en-tête ou un identifiant de tour connu ne permet pas de récupérer son fichier, ses textes ou ses objectifs. Le nombre de réécoutes reste inchangé.

## Vérification reproductible

Node 24.22.3, pnpm 11.25.0, Next.js 16.5.2, PostgreSQL et Supabase locaux. Les tests de migration construisent des bases jetables depuis `template0`, avec fonctions Auth de test et politiques RLS. D’autres cas s’arrêtent au schéma Flash, insèrent des décisions historiques puis appliquent les trois migrations. Les parcours du navigateur utilisent Supabase Auth local, des comptes fictifs, des sessions distinctes et un serveur Next compilé. Aucun appel payant.

```sh
pnpm install --frozen-lockfile
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm start --hostname 127.0.0.1 --port 3000
```

Dans un autre terminal, avec [l’environnement local](local.md) et les navigateurs Playwright installés, exécuter les contrôles suivants.

```sh
pnpm integration
PACO_FOLLOW_SHOTS=test-results/suivi pnpm e2e --workers=2
PACO_JOURNAL_SHOTS=test-results/premiere-visite pnpm e2e e2e/journal.spec.ts --grep "Nouvel élève"
MM_BROWSER=webkit pnpm e2e e2e/reply-player.spec.ts e2e/journal.spec.ts --grep 'Cinq tours|Historique, cache|Écoute volontaire|Hors connexion|Intention explicite|Une déconnexion|Au retour dans la fenêtre'
```

La suite `e2e/follow-up.spec.ts` observe les requêtes de lecture et les décisions dans PostgreSQL. Deux sessions demandent simultanément le premier fichier, puis une autre réponse est lue et le premier fichier est redemandé. Les octets sont identiques et le décompte final donne deux synthèses pour deux tours distincts. La consultation des trois écrans et de la transcription ne produit aucune demande audio. Les compteurs de transport et les erreurs financières sont contrôlés séparément dans `tests/voice-synthesis.ts`, `tests/reply-gateway.integration.ts` et `tests/voice-reply.integration.ts`.

Les dimensions mobiles et les gestes tactiles ont été émulés. Les tests du lecteur emploient du silence encodé en MP3. Les contrôles d’accessibilité automatiques portent sur le clavier, les rôles et les libellés. L’écoute par une personne, les téléphones physiques, VoiceOver et TalkBack restent à contrôler.
