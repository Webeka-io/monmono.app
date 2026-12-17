# Voix de Paco avec ElevenLabs

## Choisir le transport serveur

| Mode   | Conditions                                                                                                                                                                              |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `off`  | Valeur par défaut. Les appels sont fermés.                                                                                                                                              |
| `mock` | Serveur et Supabase locaux, hors Vercel. [Simulation](paco-vocal.md) sans fournisseur.                                                                                                  |
| `test` | Exige une Preview Vercel et Supabase isolée ainsi que `PACO_VOICE_TEST_USER_IDS`. Le contrôle des crédits directs exclut la Preview, donc cette liste seule ne permet aucun appel réel. |
| `live` | Production MonMono uniquement, avec `PACO_VOICE_TRANSPORT=direct` et tous les contrôles ci-dessous.                                                                                     |

`PACO_VOICE_MODE` et `PACO_VOICE_TRANSPORT` sont des réglages serveur. Le transport direct envoie chaque tour au serveur Mon Mono. OpenAI effectue la transcription et, si nécessaire, la génération. Seule la réponse courte validée, limitée à 240 unités UTF-16, part à ElevenLabs pour la synthèse. Le navigateur reçoit le son MP3 et aucun jeton fournisseur. Aucune bascule vers Vercel AI Gateway, Agents ou une voix de secours.

## Conditions cumulatives

- Vérifier le [coach direct](ai.md), les migrations et le tarif daté dans [Rentabilité](rentabilite.md). Le coach et les appels partagent au maximum 15 $ de crédits OpenAI inclus. Les plafonds de la plateforme, de la fonction et du compte élève s’appliquent en plus.
- Réserver `ELEVENLABS_API_KEY` au serveur. Vérifier les droits de lecture sur `voices/{voice}`, `models` et `user/subscription` ainsi que la synthèse sur `text-to-speech/{voice}`. Le contrôle de `lib/vocal/synthesis.ts` exige la voix officielle possédée et non partagée, le modèle `eleven_flash_v2_5` de `config/paco-vocal-v1.json`, des crédits disponibles et un coefficient de coût admissible. La sortie est `mp3_44100_128`. Refuser les dépassements et les extensions payantes. Garder les recharges automatiques désactivées.
- `PACO_VOICE_MAX_CREDITS` accepte 1 à 3 000 crédits ElevenLabs et `PACO_VOICE_MONTHLY_BUDGET_CENTS` de 1 à 1 000 centimes d’euro. Ces plafonds couvrent aussi les essais. L’enveloppe vocale de 10 € maximum s’applique également en cumul jusqu’au 13 janvier 2027 inclus, avec la même coupure anticipée que le coach. Aucun redéploiement ni changement de mois ne reconstitue ces crédits. Les budgets du Studio sont séparés. Si le compte fournisseur est partagé, contrôler le solde réel commun.
- Définir les bornes en millionièmes d’euro entiers `PACO_VOICE_MAX_BASE_MICROS` à partir de zéro et `PACO_VOICE_MAX_SECOND_MICROS` strictement positif. Si renseigné, `PACO_VOICE_DAILY_BUDGET_CENTS` doit être positif. Une provision prudente par tour couvre la transcription, le modèle et la voix. Un coût non confirmé reste provisionné jusqu’au rapprochement. Ces bornes ne constituent pas une facture.

## Agents reste verrouillé

Les paramètres historiques `PACO_VOICE_ELEVENLABS_KEY`, `PACO_VOICE_AGENT_ID`, `PACO_VOICE_AGENT_VERSION` et `PACO_VOICE_WEBHOOK_SECRET` ne configurent pas le transport direct. Aucun jeton WebRTC, agent distant ou point de réception de fin d’appel n’est activé. Les tests de signature sur données fictives ne prouvent pas le fonctionnement d’un agent. Avant toute évolution vers Agents, démontrer la liaison entre réservation et session, le coût maximum, une coupure indépendante du navigateur, la réception authentifiée des événements et le rapprochement des montants sans accès aux conversations.

## Recette locale

```sh
pnpm exec tsx --test tests/voice-direct.test.ts tests/voice-client-direct.test.ts tests/vocal-client.test.ts
pnpm exec playwright test e2e/voice.spec.ts
```

Vérifier sur base locale jetable les registres de durée, de crédits et de coûts. Contrôler le refus du micro, le retrait sur un autre appareil, la fin des secondes, le dépassement de budget, un fournisseur indisponible et le retour à l’écrit. Ces essais ne prouvent ni le solde ni l’identité de la voix en production. Avant tout essai réel autorisé, valider la [confidentialité](privacy.md), le périmètre des clés et les limites du compte. Voir la [procédure d’arrêt](paco-vocal.md#interruption-et-reprise).
