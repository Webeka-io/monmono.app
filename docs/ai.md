# Conversation, analyse et voix

Les appels des élèves partent des Route Handlers Node. Pour utiliser le débrief sans fournisseur, laisser les clés vides et passer par le tri local puis la relecture. Le suivi, la préparation et les exercices restent disponibles selon les droits de l’élève.

## Accord, disponibilité et décompte

L’accord IA est facultatif. Il se donne au dernier écran du bilan initial, depuis les paramètres ou dans l’activité. Les nouveaux comptes commencent avec la case décochée. Une fois l’accord enregistré, l’IA devient le premier choix si le service et le solde le permettent. L’élève décide de chaque envoi. Retirer l’accord dans les paramètres bloque les demandes suivantes. L’accord vocal, les permissions du micro, la mesure d’usage et la publicité restent indépendants. Voir le [parcours élève](parcours-ia.md) et la [notice de traitement](privacy.md).

| Fonction               | Découverte                | Premium et pilote                                        |
| ---------------------- | ------------------------- | -------------------------------------------------------- |
| Questions écrites      | 3 par jour et 30 par mois | 30 par jour et 300 par mois                              |
| Analyses de leçon      | 2 par mois                | 30 par mois, partagées avec les corrections IA de l’oral |
| Dictée                 | 1 essai à vie par compte  | 10 par jour et 30 par mois                               |
| Conversation en direct | 120 secondes à vie        | 1 200 secondes par mois, pilote réductible               |

Le premier plafond atteint s’applique. L’essai Premium de sept jours conserve uniquement les 120 secondes de découverte pour les appels, sans cumul. Les jours et les mois gratuits suivent Paris. Les offres payées reçoivent une enveloppe par mois anniversaire UTC, même si plusieurs mois ont été payés ensemble. Les soldes sont affichés en heure de Paris, sans report. La fréquence par défaut est de cinq tentatives par minute et par fonction IA. Le réglage se fait avec les variables `PACO_V2_*` et `PACO_RATE_PER_MINUTE`. Voir [les règles versionnées](quotas.md). L’envoi d’une dictée puis du texte corrigé pour analyse consomme séparément les deux services. Les tours d’un [appel](paco-vocal.md) relèvent du compteur vocal.

## Routage et financement

Le serveur de l’application et le worker Node utilisent [le même noyau Gateway](../lib/ai/gateway.ts). Les paramètres sont décrits dans [la procédure de mise en service](gateway-monmono.md). Garder `PACO_AI_MODE=off` pendant les vérifications. Une ancienne configuration OpenAI ne sélectionne aucun fournisseur. La compatibilité avec le schéma historique sert à préserver les droits et les soldes. Elle ne permet pas de lancer l’inférence.

Le chat, l’analyse avec révision, l’oral et la réponse courte en appel utilisent `openai/gpt-4.1-mini` au palier standard, sans outil, uniquement chez OpenAI, avec les filtres ZDR et sans entraînement. Le SDK reçoit un client authentifié explicitement et n’effectue aucune relance. La liste publique des modèles ne suffit pas à vérifier le financement ni les restrictions de conservation.

La dictée et chaque tour vocal utilisent `openai/gpt-transcribe`. La réponse parlée nécessite séparément la voix privée et les droits associés. Une incompatibilité de synthèse ferme les appels, tout en préservant la dictée et le chat. Les conditions de traitement sont propres à chaque modalité. Voir [Confidentialité](privacy.md) et [Voix](eleven-vocal.md).

Le [registre](gateway-budget.md) réserve la dépense maximale avant chaque tentative en base, avec un plafond global et un plafond de poste. La session serveur fournit le compte. L’opération de quota fournit les droits lors du service. Le coût technique, la décision pédagogique et le quota élève sont suivis séparément. L’ancien crédit OpenAI de 15 USD reste historique avec son échéance du 13 janvier 2027.

## Distinguer configuration et réponse réelle

`GET /api/ai/status` exige une session. Pour chaque tâche, `configured` indique la préparation technique et la vérification préliminaire des budgets applicables, `allowed` le droit associé à l’offre et `enabled` les plafonds activés. `consent` reflète le choix enregistré. Cette lecture n’effectue aucune inférence et ne teste ni le solde de l’équipe, ni la disponibilité du modèle. La confirmation nécessite un appel complet au fournisseur pour chaque tâche. En Preview, lancer `pnpm test:ia:preview` avec les accès de test autorisés, hors CI ordinaire.

Les en-têtes `x-paco-task` et `x-paco-model` donnent la tâche et le modèle demandé. Sur le chat ils précèdent la génération. Exiger une réponse française utile, la fin de flux, l’historique persisté une seule fois et la reprise du contexte. Une fiche, une réponse rejouée ou un simple statut 200 ne suffisent pas. Pour l’analyse, la transcription et l’oral, contrôler le résultat structuré correspondant. Consigner séparément pour chaque tâche le délai, la révision, le modèle lorsque connu, le statut et le code d’échec éventuel. Les incidents de fournisseur sont signalés par `configuration`, `identity`, `policy`, `model`, `budget`, `rate_limit`, `timeout`, `invalid_output` et `provider`. Aucun détail privé d’une erreur amont n’est renvoyé.

## Garanties et limites du parcours

[Conversation mobile avec un vocal et réponse en cours](conversation-paco.png) — capture réalisée avec des échanges fictifs, un micro simulé et un fournisseur de test.

Dans `/app/paco`, le fil affiche les heures des messages enregistrés et les trois points pendant la réponse. Quand le chat IA est indisponible ou sans accord, le mode limité répond sur l’appareil à partir des fiches vérifiées et des dates ou heures renseignées. Ces tours disparaissent en quittant la page. Ils ne déclenchent aucun envoi différé. La préparation de leçon est accessible depuis l’accueil, sur `/app/preparation`.

« Envoyer le vocal à Paco » lance la transcription puis envoie son texte avec le brouillon éventuel. Le navigateur garde le son en mémoire pour le réécouter dans la bulle jusqu’à la fermeture ou au rechargement du fil. Seul le texte figure dans l’historique. « Relire avant l’envoi » ou un dépassement de la limite ouvre le texte modifiable sans appeler le chat. Après une erreur du chat, réessayer la même question réutilise la transcription et l’identifiant du tour.

- `lib/ai/safety.ts` contient le contrat commun de Paco. `lib/ai/prompts.ts` versionne séparément conversation, débrief, révision et oral. Les messages sont des données. Le modèle ne dispose ni d’outil, ni de permission de lecture ou d’écriture. Les requêtes sur des règles reconnues reçoivent uniquement la fiche fournie par le serveur avec son ID et l’URL du catalogue, ou une invitation à demander au moniteur. Les fiches ne peuvent être utilisées dans ce canal que durant 90 jours à compter du contrôle documentaire. Renouveler la vérification à chaque changement et avant l’expiration. Le barème de l’oral se fonde sur [l’article 28 de l’arrêté](https://www.legifrance.gouv.fr/loda/article_lc/LEGIARTI000045902421) contrôlé le 16 décembre 2026. La demande d’heures additionne les durées déclarées, les leçons sans durée sont signalées. En cas d’urgence signalée, le dialogue s’interrompt avec le [112](https://www.service-public.gouv.fr/particuliers/vosdroits/F33954). Voir [Sources](sources.md).
- `lib/ai/context.ts` sélectionne le stade, la boîte, l’objectif actif, quelques faits confirmés, les trois dernières leçons et au plus six messages de la révision courante. Une correction de profil exclut les anciens messages du contexte. Supprimer le fil dans les paramètres et retirer séparément les notes validées pour les oublier. Les identifiants de compte, noms de profil et coordonnées d’authentification restent hors contexte. Un filtre réduit les données personnelles dans les textes libres. Comme la détection de conduite en cours, de règles ou de consignes indésirables, ce filtre est heuristique. N’inclure aucun nom de tiers ni donnée sensible. Évaluer les formulations adverses et les réponses réelles avant ouverture.
- `POST /api/chat` accepte seulement un UUID de tour, le fil du compte et la question (1 200 caractères). Une clé par utilisateur, tour et rôle évite les doublons. Le serveur lit l’historique sous RLS. Les deux messages du tour sont réservés ensemble. Le flux NDJSON propose les textes par phrases contrôlées. Seul l’événement `done` confirme la réponse terminée et persistée. Après une coupure, réessayer avec le même UUID et texte. Une réponse terminée est relue sans nouveau débit. Après une interruption confirmée, préparer un nouvel envoi demande une action explicite et une nouvelle référence. Une attente de deux minutes ne garantit pas la restitution du crédit.
- `POST /api/analysis` propose un objet validé avec Zod. Les observations doivent être extraites du récit et leur provenance est vérifiée. La révision utilise le même appel. Le serveur limite la sélection à trois candidats publiés en fonction des droits, du thème, de la boîte, du stade, des essais des dernières 24 heures et de la proximité de l’examen. Seuls leurs identifiants, thèmes et titres sont envoyés. Le serveur valide le choix et la présence de chaque citation dans le texte source. Les suggestions restent séparées de la validation de la leçon. Si une réponse ne satisfait pas le contrat, le débrief revient à la relecture manuelle.
- Sur `POST /api/oral`, le modèle rapproche des extraits de la réponse libre des critères chargés côté serveur. Les identifiants reconnus et manquants doivent former une partition exacte. Le serveur vérifie ensuite contradictions, négations, valeurs, unités et alternatives. Le corrigé reste éditorial. En cas d’incertitude, l’élève peut comparer lui-même. Aucun geste n’est évalué par le modèle.
- `POST /api/transcribe` accepte un seul fichier multipart `audio`. Le serveur contrôle les octets reçus et les paquets des pistes avec Mediabunny. WebM ou Ogg Opus et MP4 AAC ou Opus sont acceptés. Après écoute et envoi volontaire, le serveur demande la transcription en français via le SDK Gateway, sans conserver le fichier. Le résultat est éditable. Le fournisseur reçoit l’audio non filtré. Vérifier les [conditions de conservation](https://platform.openai.com/docs/guides/your-data) du fournisseur et de la passerelle pour le son avant tout usage réel.
- Les clients V2 associent un UUID à une analyse (`requestId`) ou un vocal (`x-paco-request`). La réservation atomique rejette un doublon en cours ou consommé avec 409. Après perte de la réponse, revenir au mode manuel. Les anciens clients sans identifiant suivent les [quotas V2](quotas.md) avec un identifiant dérivé du contenu, du compte et de la fonction. La base ne conserve aucun son ni copie de réponse pour rejouer l’appel.
- Les limites de fréquence et de volume par compte sont décrites dans [Offres et quotas](billing.md). Pour le chat, PostgreSQL confirme le débit juste avant l’envoi de la première phrase filtrée. Une interruption ultérieure conserve le débit, même si l’historique reste incomplet. Relancer la génération peut consommer une autre question. Relire une réponse terminée ne coûte rien. La conversation limite chaque sortie à 450 jetons et l’analyse à 1 400. La correction orale utilise au plus 700 jetons de sortie. Les appels du modèle ne font pas de nouvelle tentative automatique. Les unités agrégées donnent des jetons ou des secondes audio, sans représenter un montant facturé. Régler aussi les budgets au niveau des fournisseurs.

## Vérifications reproductibles

```sh
pnpm exec tsx --test tests/ai*.test.ts
# Avec Supabase local, Next sur le port 3000 et les clés IA absentes
pnpm exec tsx --env-file=.env.local --test tests/ai.integration.ts
pnpm exec playwright test e2e/ai.spec.ts e2e/ai-priority.spec.ts e2e/paco-chat.spec.ts e2e/voice-message.spec.ts
```

Le contrôle audio génère deux flux avec FFmpeg quand il est installé. Les tests simulent un refus de permission du navigateur et une interruption de réponse fournisseur. L’intégration utilise une vraie session Supabase locale et des Route Handlers Next sans fournisseur payant. Le test Playwright crée et efface un compte pilote temporaire, vérifie les réponses sans IA et capture un signal synthétique avec le vrai MediaRecorder du navigateur. La transcription HTTP est simulée pour contrôler la révocation de l’URL du son et l’édition du texte avant analyse.

Sur la prévisualisation autorisée, vérifier avec les prestataires actifs et des données de test l’accès aux modèles, les sorties structurées, la coupure réseau, les quotas et le renouvellement des fiches. Contrôler aussi le microphone sur Safari iOS et Chromium Android, la transcription française, le refus d’accès et le nettoyage des journaux.

Le test des messages vocaux utilise le micro simulé de Chromium et son enregistreur natif. Il simule la transcription et le chat pour vérifier la réécoute, la reprise après erreur et la correction avant envoi.

## Références techniques

[AI Gateway](https://github.com/vercel/ai/blob/main/content/providers/01-ai-sdk-providers/00-ai-gateway.mdx), [persistance des messages](https://github.com/vercel/ai/blob/main/content/docs/04-ai-sdk-ui/03-chatbot-message-persistence.mdx), [API OpenAI](https://github.com/openai/openai-openapi/blob/master/openapi.yaml), guides inclus dans les versions installées de Next.js et de l’AI SDK.
