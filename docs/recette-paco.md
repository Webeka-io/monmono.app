# Mon Mono · Recette du parcours élève

Sur `/`, vérifier que **Voir un exemple** donne accès à l’échange fictif sans connexion. **Commencer avec Paco** doit conduire à l’inscription, puis au fil après confirmation et accueil initial. Pour une session ouverte, vérifier **Retrouver Paco** et **Mon espace**. Voir le [tableau des routes et des anciens favoris](routes-paco.md).

## Captures de référence avant la refonte des accueils

Ces captures de la version fusionnée avec `main` utilisent des comptes fictifs et aucun appel payant.

| [Accueil](captures/accueil.png) | [Paco](captures/paco.png) | [Progression](captures/progression.png) |
| --- | --- | --- |
| ![Objectif de la prochaine leçon et lien vers le bilan](captures/accueil.png) | ![Transcription corrigée et précision sur le guidage du moniteur](captures/paco.png) | ![Créneaux avec aide et prochain exercice](captures/progression.png) |
| Un geste à travailler et le dernier bilan | Un seul fil pour les écrits et le micro | Une fiche modifiable par date de pratique |

Les captures Chromium utilisent des récits fictifs. Voir aussi la [première ouverture](captures/premiere-visite.png) et le [journal vide](captures/premier-bilan.png).

## Parcours à vérifier sur un compte fictif

1. Depuis un accueil sans historique, l’élève choisit **Parler à Paco**. Il active l’aide de Paco puis les bilans. Il réécoute sa dictée locale et demande la transcription. Il remplace « insertion » par « créneau » puis envoie « Aujourd’hui, j’ai réussi un créneau sans aide. » Seule cette dernière version est enregistrée.
2. Le serveur rattache l’extrait au message accepté et à la date de Paris. Paco lui propose de vérifier ses repères dans un autre contexte accompagné. Le journal indique « Réussi seul une fois ».
3. « En fait il m’a guidé » remplace ce repère par « Avec aide ». Un second écrit complète la même journée. À la réouverture, l’accueil propose les repères pendant le créneau. Le test vérifie aussi le déplacement et la correction manuelle, la reprise du sujet sans envoi et l’effacement.
4. Le parcours écrit utilise les mêmes données. [L’extraction locale](ai.md) peut manquer une formulation ou demander une date. L’élève peut toujours corriger le bilan. Les leçons et heures confirmées restent séparées.
5. Dans **Progression**, vérifier que **Objectifs** s’ouvre par défaut et que le deuxième onglet, **Progression**, affiche le journal. Depuis l’accueil, **Voir mon bilan** ouvre la bonne date. Les anciens favoris `?vue=conduite`, `?vue=defis` et `/app/progression/route` ramènent au journal, y compris après reconnexion.
6. Depuis l’avatar, ouvrir **Mon suivi**. Vérifier les heures, les séances validées, les observations, les exercices et les repères de formation selon les droits du compte. Comparer avec le favori `/app/suivi`. Les ajustements d’une séance confirmée restent distincts des corrections du journal.

## Dépenses et voix

[Plafonds et calcul](quotas.md) · Pour un mois pilote, au plus 300 chats, 30 dictées et 8 synthèses du fil. Aux tarifs vérifiés, la borne des opérations réussies est `300 × C_chat + 30 × C_dictée + 8 × C_voix` avec les provisions unitaires converties dans la même devise. Le bilan automatique ajoute zéro. Les échecs potentiellement facturés restent soumis aux plafonds globaux et par poste. Le plafond réel partagé est aussi limité à 14,95 USD par mois. Sans tarif ou enveloppe vérifiable, le poste est fermé. La découverte conserve une dictée à vie et son droit vocal existant. Une seule offre de synthèse du fil à vie est possible en découverte, sous réserve des contrôles.

Le 17 décembre 2026, le registre Gateway de production indiquait les tarifs suivants. Ils sont relus avant chaque réservation.

| Poste | Tarif enregistré | Provision maximale par appel |
| --- | --- | --- |
| Chat | 0,40 USD par million de jetons en entrée non cachée et 1,60 USD en sortie | 0,030 USD |
| Dictée | 0,000075 USD par seconde, arrondie à la seconde supérieure | 0,008 USD |
| Synthèse du fil | Aucun tarif actif | Service fermé |

Avec les plafonds pilotes par défaut, le chat et la dictée représentent donc au plus `300 × 0,030 + 30 × 0,008 = 9,24 USD` de provisions sur les opérations réussies d’un mois. Ce montant exclut les autres usages et les tentatives potentiellement facturées. Les plafonds communs restent prioritaires. Le montant réellement débité dépend des consommations rapprochées.

[Voix privée](eleven-vocal.md) · La référence du fichier est `2obo5BDZJao0uNveDo1G`. Au contrôle de mise en service, `PACO_GATEWAY_PRIVATE_VOICE_ID` était absent en local et de la configuration de production du projet. Le transport simulé a été testé. L’accès Gateway à la voix, les droits réels, la tarification de la synthèse et le timbre à l’écoute restent à vérifier. Le modèle conversationnel prévu est `elevenlabs/eleven-flash-v2.5`. Les vidéos restent inchangées.

[Réglages](paco-vocal.md) · Les modes IA et voix sont désactivés par défaut. L’enveloppe `PACO_REPLY_MONTHLY_CENTS` vaut zéro et `PACO_REPLY_TIMBRE_VERIFIED` est faux. Une fois les prérequis vérifiés, les taux initiaux sont 80 % au premier échange éligible, puis 50 % après une dictée ou 25 % après un écrit les jours suivants. Une seule décision par jour. Seul **Écouter** peut engager une synthèse, dans la limite de 200 caractères.

## Recette locale de la fusion avec `main`

`pnpm lint`, `pnpm typecheck` et `pnpm build` ont réussi sur la version intégrée à `2265504`. Les 348 tests unitaires et les 81 tests d’intégration passent, dont les contrôles de concurrence, d’oubli du fil et de réinstallation.

Playwright a validé 75 des 78 parcours au premier passage. La dictée dispose de nouveau d’une source audio locale dès l’arrêt et peut être retranscrite avec le même identifiant après un échec. Un brouillon existant redevient éditable immédiatement. Après un appel, le test vérifie le retour à l’accueil puis la disponibilité de l’éditeur dans Paco. Les dix parcours rejoués après correction ont réussi, dont les trois en échec au premier passage.

```sh
pnpm e2e --workers=3
pnpm e2e e2e/voice-message.spec.ts e2e/voice.spec.ts e2e/journal.spec.ts e2e/reglages.spec.ts --workers=2
```

## Résultats antérieurs à l’ajout de l’onglet Objectifs

Les 349 tests unitaires, 81 tests d’intégration et 21 parcours Chromium ciblés ont réussi. Les anciens liens ont été vérifiés à 320, 390, 430, 768 et 1 440 px. La consultation du journal ne modifie ni les leçons confirmées ni leurs résultats. Le test de reconnexion utilise un compte Découverte fictif.

```sh
pnpm e2e e2e/progression.spec.ts e2e/road.spec.ts e2e/reglages.spec.ts e2e/journal.spec.ts e2e/coaching-v2.spec.ts e2e/lucas.spec.ts e2e/other.spec.ts e2e/premium.spec.ts e2e/programme.spec.ts e2e/videos.spec.ts --workers=3
```

## Exploitation et limites

- [Installation et repli](paco-migrations.md) sur Supabase local, avec restauration testée en base jetable. Pour fermer les écoutes, remettre l’enveloppe à zéro. Après sauvegarde et suspension des écritures, appliquer le repli voix puis celui du journal. Conserver le blocage des rejeux.
- [Recette reproductible](local.md#recette-du-parcours-élève) avec simulations de la capture sonore, des fournisseurs et du clavier mobile. Chromium a couvert 320, 390, 430 et 1 440 px, le clavier et les noms accessibles. Restent à contrôler le matériel réel, Safari iOS et la lecture effective avec VoiceOver ou TalkBack.
- Les anciens liens de préparation et de progression ouvrent le fil ou le journal. Les pages des vidéos, les rappels et les achats conservent leurs routes de `main`.
