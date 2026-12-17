# La voix privée de Paco via Vercel AI Gateway

## État de la migration

Les adaptateurs de transcription et de synthèse ont été exercés avec des réponses simulées. L’accès à la voix privée de Paco avec les crédits Gateway de Mon Mono, son rendu, la latence et la conservation des données restent à vérifier. Garder les appels fermés et conserver la version servie jusqu’à décision. Le contrôle de la voix n’empêche ni d’écrire, ni d’ouvrir séparément la dictée ou le chat après leurs propres vérifications.

La référence vérifiée dans `config/paco-vocal-v1.json` est `2obo5BDZJao0uNveDo1G`. L’environnement local ne fournit pas la variable serveur correspondante. `eleven_v4` relève de la direction artistique vidéo. Le modèle conversationnel est `elevenlabs/eleven-flash-v2.5` via Gateway. Le contrôle du timbre pour les messages du fil est décrit dans [La voix dans le fil](paco-vocal.md).

## Transport et fournisseur

| Mode de conversation | Conditions                                                                                            |
| -------------------- | ----------------------------------------------------------------------------------------------------- |
| `off`                | Valeur par défaut. Les appels sont fermés.                                                            |
| `mock`               | Serveur et Supabase locaux, hors Vercel. [Simulation](paco-vocal.md) sans fournisseur.                |
| `test`               | Preview Vercel de Mon Mono, Supabase de test isolé et compte présent dans `PACO_VOICE_TEST_USER_IDS`. |
| `live`               | Production Mon Mono et compte éligible. Nécessite une décision de mise en service distincte.          |

`PACO_VOICE_MODE` contrôle les appels. `PACO_VOICE_TRANSPORT=direct` signifie que chaque prise de parole va du navigateur au serveur Mon Mono. Le serveur utilise exclusivement `PACO_AI_MODE=gateway`. Le navigateur ne reçoit aucun jeton de prestataire. Le client WebRTC Agents et l’émission de jetons ont été retirés. Les anciens paramètres Agents, les clés OpenAI et `ELEVENLABS_API_KEY` ne donnent accès à aucun appel.

## Vérifications préalables

1. Vérifier les migrations, le périmètre, le financement, la confidentialité et les tarifs du [coach](ai.md). Garder les recharges automatiques coupées. Côté Gateway, prouver l’absence de BYOK, de bascule et de relance. Les vérifications de profil, modèles et abonnement autrefois réalisées par trois GET directs ElevenLabs sont retirées. Une clé de fournisseur ne peut pas prouver les droits ni le portefeuille de la route Gateway.
2. Contrôler séparément `PACO_GATEWAY_VERIFIED_TRANSCRIPTION`, `PACO_GATEWAY_VERIFIED_CHAT` et `PACO_GATEWAY_VERIFIED_SPEECH`. Chacun reste désactivé sans preuve des droits, du tarif, de la politique des données et de la capacité effective pour le modèle, le compte et l’environnement. Un modèle présent dans un catalogue ne suffit pas. L’absence de garantie de non-conservation pour `openai/gpt-transcribe` doit être instruite avant tout essai. Les garanties demandées pour le texte ne s’étendent pas automatiquement au son.
3. Vérifier que la route `PACO_SPEECH_MODEL=elevenlabs/eleven-flash-v2.5` donne accès à la voix officielle possédée et non partagée, sans supplément et sans voix secondaire. Comparer la référence privée de `config/paco-vocal-v1.json` à celle autorisée pour ce compte. Renseigner `PACO_GATEWAY_PRIVATE_VOICE_ID` côté serveur et attester les droits avec `PACO_GATEWAY_VOICE_RIGHTS_VERIFIED=true` uniquement après contrôle. Aucune valeur par défaut ne permet une synthèse. Révoquer cette attestation en cas de changement de compte, de droits ou de modèle. Si la voix exige du BYOK, garder cette capacité bloquée et chiffrer séparément les coûts fournisseur et Gateway avant décision.
4. Le parcours de conversation transmet uniquement la réponse contrôlée, en français et normalisée NFC, au plus 240 unités UTF-16. Il fixe `language: "fr"`, `outputFormat: "mp3_44100_128"`, `providerOptions.elevenlabs.applyTextNormalization: "off"` et `enableLogging: false`, sans modifier les réglages de timbre de la voix. Le serveur contrôle au moins deux trames MP3 successives à 44,1 kHz et 128 kbit/s et limite le flux à 1 000 000 octets. Un avertissement de compatibilité interrompt le parcours. Le délai de synthèse de 9 secondes reste borné par le délai du tour et le solde de l’appel.
5. Pour une future recette isolée et autorisée, vérifier le rendu à l’écoute sur une phrase fictive avec la personne qui détient les droits. Mesurer le délai entre la fin de parole et le premier son. Confirmer l’absence de stockage, les réglages effectifs et le débit du bon compte. Un MP3 valide ne prouve ni l’identité de la voix ni la facturation. La [production Studio](studio-worker.md) exige son propre modèle, l’alignement et une enveloppe séparée.

## Budgets et arrêt

Les plafonds mensuels `PACO_AI_GLOBAL_MONTHLY_CENTS` et `PACO_VOICE_MONTHLY_BUDGET_CENTS` s’appliquent en centimes d’euro. Conserver les bornes de session en millionièmes d’euro entiers `PACO_VOICE_MAX_BASE_MICROS` à partir de zéro et `PACO_VOICE_MAX_SECOND_MICROS` strictement positif. Si renseigné, `PACO_VOICE_DAILY_BUDGET_CENTS` doit être positif. Avant chaque traitement payant, une réservation couvre le tarif maximum de l’étape à la date du service. L’ancien forfait direct, sa date limite et ses compteurs n’ouvrent aucun crédit Gateway. Les coûts de session ne doivent pas être ajoutés une deuxième fois aux étapes pour calculer la rentabilité. Voir [Appeler Paco](paco-vocal.md#interruption-et-reprise).

## Contrôles locaux

```sh
pnpm exec tsx --test tests/voice-reply.test.ts
pnpm exec tsx --env-file=.env.local --test tests/voice-reply.integration.ts
pnpm exec playwright test e2e/ai.spec.ts
```

Le test SDK utilise les dépendances installées, une identité Preview fictive et des transports HTTP et Supabase simulés. Le test navigateur s’appuie sur la base de test locale. Tester également sur appareils réels Safari iOS et Chromium Android, le refus du micro, le retrait sur un autre appareil, la fin des secondes, le dépassement de budget, une panne fournisseur et le retour à l’écrit. Aucune de ces simulations ne prouve le solde ou la voix en production.
