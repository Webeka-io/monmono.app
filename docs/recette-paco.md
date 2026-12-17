# Mon Mono · Recette du parcours élève

Branche `work` issue de `4bae953`. La messagerie, les adaptateurs et les registres de coût viennent des briques compatibles de `main` à `2265504`. La recette est locale, sans fusion, publication ni appel payant.

| [Accueil](captures/accueil.png) | [Paco](captures/paco.png) | [Progression](captures/progression.png) |
| --- | --- | --- |
| ![Objectif de la prochaine leçon et lien vers le bilan](captures/accueil.png) | ![Transcription corrigée et précision sur le guidage du moniteur](captures/paco.png) | ![Créneaux avec aide et prochain exercice](captures/progression.png) |
| Un geste à travailler et le dernier bilan | Un seul fil pour les écrits et le micro | Une fiche modifiable par date de pratique |

Les captures Chromium utilisent des récits fictifs. Voir aussi la [première ouverture](captures/premiere-visite.png) et le [journal vide](captures/premier-bilan.png).

## Parcours vérifié

1. L’élève active l’aide de Paco puis les bilans. Il réécoute sa dictée locale et demande la transcription. Il remplace « insertion » par « créneau » puis envoie « Aujourd’hui, j’ai réussi un créneau sans aide. » Seule cette dernière version est enregistrée.
2. Le serveur rattache l’extrait au message accepté et à la date de Paris. Paco lui propose de vérifier ses repères dans un autre contexte accompagné. Le journal indique « Réussi seul une fois ».
3. « En fait il m’a guidé » remplace ce repère par « Avec aide ». Un second écrit complète la même journée. À la réouverture, l’accueil propose les repères pendant le créneau. Le test vérifie aussi le déplacement et la correction manuelle, la reprise du sujet sans envoi et l’effacement.
4. Le parcours écrit utilise les mêmes données. [L’extraction locale](ai.md) peut manquer une formulation ou demander une date. L’élève peut toujours corriger le bilan. Les leçons et heures confirmées restent séparées.

## Dépenses et voix

[Plafonds et calcul](quotas.md) · Pour un mois pilote, au plus 300 chats, 30 dictées et 8 synthèses du fil. Aux tarifs vérifiés, la borne des opérations réussies est `300 × C_chat + 30 × C_dictée + 8 × C_voix` avec les provisions unitaires converties dans la même devise. Le bilan automatique ajoute zéro. Les échecs potentiellement facturés restent soumis aux plafonds globaux et par poste. Le plafond réel partagé est aussi limité à 14,95 USD par mois. Sans tarif ou enveloppe vérifiable, le poste est fermé. Le compte gratuit de cette branche conserve ses restrictions vocales.

[Voix privée](eleven-vocal.md) · La référence du fichier est `2obo5BDZJao0uNveDo1G`. Le serveur local n’a pas de `PACO_GATEWAY_PRIVATE_VOICE_ID` configuré. Le transport simulé a été testé. L’accès Gateway, les droits réels, la tarification du compte et le timbre à l’écoute restent à vérifier. Le modèle conversationnel prévu est `elevenlabs/eleven-flash-v2.5`. Les vidéos restent inchangées.

[Réglages](paco-vocal.md) · Les modes IA et voix sont désactivés par défaut. L’enveloppe `PACO_REPLY_MONTHLY_CENTS` vaut zéro et `PACO_REPLY_TIMBRE_VERIFIED` est faux. Une fois les prérequis vérifiés, les taux initiaux sont 80 % au premier échange éligible, puis 50 % après une dictée ou 25 % après un écrit les jours suivants. Une seule décision par jour. Seul **Écouter** peut engager une synthèse, dans la limite de 200 caractères.

## Résultats locaux

`pnpm lint`, `pnpm typecheck` et `pnpm build` ont réussi. Les 110 tests unitaires et les 41 tests d’intégration passent, dont les contrôles de concurrence, d’oubli du fil et de réinstallation. Les 26 parcours Playwright ont réussi. Après le dernier ajustement du plafond de l’analyse manuelle, les 13 parcours ciblés du fil, des bilans, des limites et des réglages ont été rejoués avec succès.

## Exploitation et limites

- [Installation et repli](paco-migrations.md) sur Supabase local, avec restauration testée en base jetable. Pour fermer les écoutes, remettre l’enveloppe à zéro. Après sauvegarde et suspension des écritures, appliquer le repli voix, celui du journal puis celui des prérequis si nécessaire. Conserver le blocage des rejeux.
- [Recette reproductible](local.md#recette-du-parcours-élève) avec simulations de la capture sonore, des fournisseurs et du clavier mobile. Chromium a couvert 320, 390, 430 et 1 440 px, le clavier et les noms accessibles. Restent à contrôler le matériel réel, Safari iOS et la lecture effective avec VoiceOver ou TalkBack.
- Les anciens liens de préparation et de progression ouvrent le fil ou le journal. Cette base ne contient ni bibliothèque vidéo élève ni service de rappel de la branche plus récente. Les liens vidéo et programme renvoient aux exercices, les rappels à l’accueil. Les achats spécifiques à ces contenus n’ont pas pu être vérifiés.
