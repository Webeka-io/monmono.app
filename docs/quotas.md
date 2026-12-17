# Coûts et plafonds de Paco

Les droits existants précèdent tous les plafonds. Les valeurs par défaut viennent de `lib/billing/quotas.ts`, les permissions de `lib/billing/policy.ts` et les périodes de la RPC `quota_v2`. La confirmation du paiement et le contrôle du pilote restent indépendants de la disponibilité de l’IA.

| Opération            | Compte gratuit                                | Pilote ou Premium                            |
| -------------------- | --------------------------------------------- | -------------------------------------------- |
| Chat                 | 3 par jour et 30 par mois                     | 30 par jour et 300 par mois                  |
| Analyse indépendante | 2 par mois                                    | 12 par jour et 30 par mois                   |
| Dictée               | Fermée par défaut                             | 10 par jour et 30 par mois                   |
| Bilan du fil         | Extraction locale, aucun appel supplémentaire | Idem                                         |
| Synthèse dans le fil | Fermée sans droit vocal                       | 1 proposition par jour et 8 par mois au plus |
| Appel continu        | Fermé sans droit vocal                        | 1 200 secondes par période au plus           |

Les journées et les mois gratuits et pilotes suivent Europe/Paris. Le mois Premium suit l’ancre UTC dans la période payée. Une ancienne échéance vérifiable conserve ses droits, sans reconstituer de facture manquante. Les appels Premium requièrent une période et une facture vérifiées. `PACO_VOICE_PILOT_SECONDS` peut abaisser le plafond pilote. Les propositions vocales du fil suivent toujours les mois civils de Paris. Une offre non écoutée compte pour cette limite et coûte zéro.

Les variables `PACO_V2_FREE_CHAT_DAY`, `PACO_V2_FREE_CHAT_MONTH`, `PACO_V2_PREMIUM_CHAT_DAY`, `PACO_V2_PREMIUM_CHAT_MONTH`, `PACO_V2_FREE_ANALYSIS_MONTH`, `PACO_V2_PREMIUM_ANALYSIS_MONTH`, `PACO_V2_PREMIUM_TRANSCRIBE_DAY` et `PACO_V2_PREMIUM_TRANSCRIBE_MONTH` règlent les plafonds ci-dessus. `PACO_V2_FREE_TRANSCRIBE_LIFETIME` vaut zéro par défaut. La valeur un ne peut ouvrir à elle seule un droit vocal. Les plafonds journaliers historiques restent prioritaires quand ils sont plus stricts. Par défaut, `PACO_FREE_CHAT_LIMIT` vaut 5, `PACO_CHAT_LIMIT` vaut 50, `PACO_TRANSCRIBE_LIMIT` vaut 10 et `PACO_ANALYSIS_LIMIT` vaut 12. `PACO_RATE_PER_MINUTE` vaut 5, maximum 60. Les tentatives précédentes, y compris celles en échec, comptent pour cette fréquence.

## Dépenses et rapprochement

Le serveur valide chaque tarif effectif par environnement, portefeuille, modèle et unité. Le registre Gateway prend une provision en micro-euros arrondie vers le haut, à partir de `max_usd × usd_to_eur × 1 000 000`. Le tarif doit couvrir le coût estimé de toutes les unités de la requête. Toute absence de tarif, de change vérifié ou de budget applicable interdit l’envoi.

| Poste                | Modèle                         | Borne unitaire en USD avant change                                                   |
| -------------------- | ------------------------------ | ------------------------------------------------------------------------------------ |
| Chat                 | `openai/gpt-4.1-mini`          | Entrée bornée à 65 536 jetons × prix d’entrée + 450 × prix de sortie                 |
| Analyse indépendante | Modèle autorisé de texte       | Même formule avec 1 400 jetons de sortie                                             |
| Dictée               | `openai/gpt-transcribe`        | Durée maximale de 90 s, arrondie au palier et minimum tarifaires, × prix par seconde |
| Voix du fil          | `elevenlabs/eleven-flash-v2.5` | 200 caractères × prix par caractère, au plus une synthèse par réponse offerte        |
| Bilan automatique    | Aucune inférence               | 0                                                                                    |

Pour une période donnée à tarif et change constants, les opérations réussies d’un élève sur le parcours principal sont bornées par `N_chat × C_chat + N_dictée × C_dictée + N_écoutes × C_voix`. Chaque C est la provision unitaire dans la même devise. Les N respectent les limites quotidiennes et leurs périodes respectives. Sur un mois de Paris couvrant deux périodes Premium, sommer les plafonds applicables à chaque intersection, en gardant la limite de huit écoutes pour le mois civil entier. Ajouter séparément les analyses manuelles et les étapes des appels continus si elles sont utilisées. Pour le vocal seul, les huit offres correspondent au plus à 1 600 caractères facturables. Le coût du bilan automatique ne dépend pas du nombre de tours.

Un appel échoué peut coûter au fournisseur sans consommer de droit pédagogique. La borne financière ferme, tous échecs compris, repose donc sur les plafonds communs. Même pour un élève seul, les coûts du fil vocal sont limités par le minimum de huit provisions maximales, de l’enveloppe `PACO_REPLY_MONTHLY_CENTS`, du budget `PACO_VOICE_MONTHLY_BUDGET_CENTS` et de `PACO_AI_GLOBAL_MONTHLY_CENTS`. Le texte et la dictée ont aussi leurs postes `PACO_AI_TEXT_MONTHLY_CENTS` et `PACO_AI_TRANSCRIPTION_MONTHLY_CENTS`. Les plafonds absents ferment les postes concernés. Le plafond USD supplémentaire du registre en mode réel est de 14,95 USD par mois de Paris pour tout le projet élève. Aucune recharge automatique. Aucun tarif réel ni accès fournisseur n’est prouvé sur la base de test, donc aucun montant unitaire réel ne peut être annoncé.

Le suivi `reportAI` sépare `chat`, `transcribe`, `analysis`, `voiceReply` et `voice`. Les synthèses du fil ont une opération UUID distincte du tour de chat, créée côté base et conservée comme référence de session de la seule tentative. Elles n’ont aucune session d’appel à débiter. La clé technique unique couvre le compte pseudonymisé, l’opération, l’étape et la tentative. Les coûts constatés et les provisions en attente restent séparés. Les décisions et gestes d’écoute sont accessibles sans contenu personnel dans `paco_reply_decisions`. Voir [La voix dans le fil](paco-vocal.md) et les [contrôles Gateway](eleven-vocal.md).

## Lecture de rentabilité

Le rapport serveur `replyUsage` est disponible depuis `POST /api/admin/paco-control` avec `{"action":"usage"}`, la session admin et l’en-tête `x-studio-user` correspondant. Le registre contrôle aussi le rôle administrateur en base. Il couvre le mois de Paris en cours, depuis minuit du premier jour. Les références `MM-…` sont pseudonymes et dépendent de l’environnement. Le résultat ne transmet ni identifiant de compte, ni numéro de tour, ni texte. Pour chaque élève, `offered` compte les propositions, `listened` les demandes explicites d’écoute, `success` les synthèses réussies et `fallback` les échecs après demande. Une demande encore en cours explique une éventuelle différence.

Les postes `chat`, `transcription`, `analysis`, `voiceReply` et `call` exposent les tentatives, les montants confirmés, les montants estimés sans confirmation et le reste provisionné en micro-euros. Le champ `missing` compte les tentatives dont le coût reste incomplet. Au-delà de 5 000 tentatives ou de 5 000 offres sur ce mois, le rapport refuse de retourner un total partiel.
