# Conversation, analyse et voix

Tous les appels de fournisseur partent des Route Handlers Node. Pour utiliser le débrief sans fournisseur, laisser les clés vides et passer par le tri local puis la relecture. Le suivi, la préparation et les exercices restent disponibles selon les droits de l’élève.

## Activer chaque fonction en prévisualisation isolée

1. Dans les paramètres serveur de la prévisualisation, ajouter `AI_GATEWAY_API_KEY` et les identifiants `PACO_CHAT_MODEL`, `PACO_ANALYSIS_MODEL` au format `fournisseur/modèle`. Sélectionner des modèles de langage disponibles pour le projet dans le [catalogue AI Gateway](https://vercel.com/docs/ai-gateway). L’analyse requiert une sortie structurée. Les modèles se configurent séparément. Aucun modèle distant par défaut.
2. À chaque demande, `lib/ai/provider.ts` vérifie la présence du modèle dans `getAvailableModels()`. La passerelle doit permettre `zeroDataRetention` et `disallowPromptTraining`, ainsi que `has: ["structured-output"]` pour l’analyse. Ces conditions peuvent restreindre le choix des prestataires ou nécessiter une offre Vercel compatible. Tester les droits effectifs avec les données fictives de prévisualisation avant ouverture. Le SDK ne journalise pas les entrées, sorties ou détails d’erreurs du fournisseur dans l’application.
3. Pour le vocal, renseigner séparément `OPENAI_API_KEY` et `PACO_TRANSCRIPTION_MODEL`. Les valeurs reconnues sont `gpt-4o-mini-transcribe`, `gpt-4o-transcribe` et `whisper-1`. Vérifier l’accès du projet au modèle. Réduire les plafonds avec `PACO_AUDIO_SECONDS` (2 à 90 secondes) et `PACO_AUDIO_BYTES` (1 000 à 4 000 000 octets). Garder une marge pour le multipart et les [limites des fonctions Vercel](https://vercel.com/docs/functions/limitations).
4. Activer les échanges IA depuis le compte de test. L’enregistrement est réservé aux offres Pilote et Premium, dans un contexte HTTPS ou en local. Vérifier les origines, la politique réseau pour `ai-gateway.vercel.sh` et `api.openai.com`, puis les politiques de conservation de chaque prestataire. Voir [Données et pilote](privacy.md).

## Garanties et limites du parcours

- `lib/ai/safety.ts` contient la consigne Paco versionnée. Les messages sont des données. Le modèle ne dispose ni d’outil, ni de permission de lecture ou d’écriture. Les requêtes sur des règles reconnues reçoivent uniquement la fiche fournie par le serveur avec son ID et l’URL du catalogue, ou une invitation à demander au moniteur. Les fiches ne peuvent être utilisées dans ce canal que durant 90 jours à compter du contrôle documentaire. Renouveler la vérification à chaque changement et avant l’expiration. Voir [Sources](sources.md).
- `lib/ai/context.ts` sélectionne le stade, la boîte, l’objectif actif, quelques faits confirmés, les trois dernières leçons et au plus six messages de la révision courante. Une correction de profil exclut les anciens messages du contexte. Supprimer le fil dans les paramètres et retirer séparément les notes validées pour les oublier. Les identifiants de compte, noms de profil et coordonnées d’authentification restent hors contexte. Un filtre réduit les données personnelles dans les textes libres. Comme la détection de conduite en cours, de règles ou de consignes indésirables, ce filtre est heuristique. N’inclure aucun nom de tiers ni donnée sensible. Évaluer les formulations adverses et les réponses réelles avant ouverture.
- `POST /api/chat` accepte seulement un UUID de tour, le fil du compte et la question (1 200 caractères). Une clé par utilisateur, tour et rôle évite les doublons. Le serveur lit l’historique sous RLS. Les deux messages du tour sont réservés ensemble. Le flux NDJSON propose les textes par phrases contrôlées. Seul l’événement `done` confirme la réponse terminée et persistée. Après une coupure, réessayer avec le même UUID et texte. Un tour abandonné sur le serveur redevient réutilisable après deux minutes.
- `POST /api/analysis` propose un objet validé avec Zod. Les observations doivent être extraites du récit et leur provenance est vérifiée. Le choix de l’exercice doit correspondre au catalogue publié et à la boîte. Les suggestions restent séparées de la validation de la leçon. Si une réponse ne satisfait pas le contrat, le débrief revient à la relecture manuelle.
- `POST /api/transcribe` accepte un seul fichier multipart `audio`. Le serveur contrôle les octets reçus et les paquets des pistes avec Mediabunny. WebM ou Ogg Opus et MP4 AAC ou Opus sont acceptés. Après écoute et envoi volontaire, le serveur utilise l’API OpenAI de transcription française, sans conserver le fichier. Le résultat est éditable. Le fournisseur reçoit l’audio non filtré. Vérifier les [conditions de conservation](https://platform.openai.com/docs/guides/your-data) applicables à `/v1/audio/transcriptions` avant tout usage réel.
- Les limites de fréquence et de volume par compte sont décrites dans [Offres et quotas](billing.md). Pour le chat, PostgreSQL confirme le débit juste avant l’envoi de la première phrase filtrée. Une interruption ultérieure conserve le débit, même si l’historique reste incomplet. Relancer la génération peut consommer une autre question. Relire une réponse terminée ne coûte rien. La conversation limite chaque sortie à 450 jetons et l’analyse à 1 100. Les appels du modèle ne font pas de nouvelle tentative automatique. Les unités agrégées donnent des jetons ou des secondes audio, sans représenter un montant facturé. Régler aussi les budgets au niveau des fournisseurs.

## Vérifications reproductibles

```sh
pnpm exec tsx --test tests/ai.test.ts
# Avec Supabase local, Next sur le port 3000 et les clés IA absentes
pnpm exec tsx --env-file=.env.local --test tests/ai.integration.ts
pnpm exec playwright test e2e/ai.spec.ts
```

Le contrôle audio génère deux flux avec FFmpeg quand il est installé. Les tests simulent un refus de permission du navigateur et une interruption de réponse fournisseur. L’intégration utilise une vraie session Supabase locale et des Route Handlers Next sans fournisseur payant. Le test Playwright crée et efface un compte pilote temporaire, avec deux messages de test en base.

Sur la prévisualisation autorisée, vérifier avec les prestataires actifs et des données de test l’accès aux modèles, les sorties structurées, la coupure réseau, les quotas et le renouvellement des fiches. Contrôler aussi le microphone sur Safari iOS et Chromium Android, la transcription française, le refus d’accès et le nettoyage des journaux.

## Références techniques

[AI Gateway](https://github.com/vercel/ai/blob/main/content/providers/01-ai-sdk-providers/00-ai-gateway.mdx), [persistance des messages](https://github.com/vercel/ai/blob/main/content/docs/04-ai-sdk-ui/03-chatbot-message-persistence.mdx), [API OpenAI](https://github.com/openai/openai-openapi/blob/master/openapi.yaml), guides inclus dans les versions installées de Next.js et de l’AI SDK.
