# Du fil de Paco au journal

`/app` propose un objectif ou invite à raconter une première leçon. Les liens `/app/paco?intent=raconter`, `preparer`, `commencer` et `revoir` ouvrent le même fil. Le dernier peut préciser le jour par `&date=AAAA-MM-JJ`. L’amorce affichée reste locale. Ouvrir une page ne lance ni message au nom de l’élève ni appel payant. Voir les captures sur compte fictif de [l’accueil](captures/accueil.png), du [fil](captures/paco.png) et de [Progression](captures/progression.png).

## Accords et mode limité

| Situation                                                        | Comportement                                                                                                                                                                      |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Aide IA désactivée                                               | Quelques réponses sur l’appareil, sans envoi du message, historique supplémentaire ni bilan. Ces échanges disparaissent en quittant la page.                                      |
| Aide IA activée, bilans désactivés                               | La conversation reste dans le fil du compte. Aucun traitement automatique du journal.                                                                                             |
| Aide IA et bilans activés                                        | Chaque nouveau message élève accepté peut enrichir le bilan. L’activation ne relit pas les anciens échanges pour en extraire des faits.                                           |
| Aide IA activée, fournisseur absent ou quota de questions épuisé | Le serveur peut toujours enregistrer le tour, préparer le bilan autorisé et répondre avec les règles locales. Ces tours limités n’engagent aucune génération ni synthèse payante. |
| Hors connexion avec l’aide activée                               | Le brouillon reste sur la page. L’élève décide de réessayer après reconnexion.                                                                                                    |

Dans le fil, choisir **Activer l’aide IA de Paco**, puis **Activer mes bilans**. Les deux accords sont distincts. Désactiver les bilans efface les bilans et la file de traitement. La conversation peut continuer. Retirer l’accord IA ou oublier le fil purge aussi le journal. Les leçons et notes validées se gèrent séparément. Voir [confidentialité et conservation](privacy.md).

## Essai avec un récit fictif

1. Sur un compte pilote avec dictée disponible, autoriser le micro, enregistrer puis écouter ou annuler sur l’appareil. Choisir la transcription, corriger le texte et appuyer sur **Envoyer à Paco**. L’autorisation du micro ne déclenche aucun appel continu. Sans dictée disponible, saisir directement le message.
2. Envoyer « Hier j’ai réussi un créneau ». Seul le texte envoyé et accepté sert de source. Le bilan d’hier mentionne une réussite, avec un degré d’aide **À préciser**. L’élève peut déjà lire le conseil dans le fil.
3. Ajouter « En fait, il m’a guidé. » Dans **Progression**, le même bilan indique maintenant **Avec aide**. L’ancienne interprétation est écartée. La date, le contenu et l’origine sont accessibles depuis les détails. Déplacer le bilan vers une date déjà renseignée regroupe les observations.
4. Revenir à l’accueil, puis préparer la leçon ou choisir **En reparler avec Paco** depuis le bilan. L’écran propose le sujet avant tout envoi. Un objectif validé du même jour ou plus récent prime sur la suggestion tirée du récit.
5. Si le serveur propose **Écouter**, le texte est déjà visible. Seul un clic demande la synthèse de cette même réponse. Le réglage **Réponses écrites uniquement** laisse la dictée disponible selon les droits. Voir [propositions, lecture et appel secondaire](paco-vocal.md).

## Source et limites du bilan

L’extraction du journal repose sur des règles françaises dans [lib/journal](../lib/journal/). Elle ne lance aucun appel de modèle, même lors d’une correction. La RPC de service contrôle le propriétaire, le tour élève complet, la révision, l’extrait et la version du journal. Un brouillon, une réponse de Paco et une transcription abandonnée ne constituent aucune preuve. Une entrée corrigée depuis Progression a une provenance manuelle.

Le schéma strict distingue geste, contexte, aide déclarée, résultat, ressenti, remarque rapportée, moment de la séance et éventuelle correction. Il reprend les identifiants d’objectifs du livret quand le rapprochement est justifié, notamment C2.7 pour les créneaux et C3.5 pour les insertions. Cela ne modifie ni les compétences validées, ni le nombre de leçons, ni les heures. Une évolution suppose des observations comparables sur des jours distincts.

La date de référence est celle du message en Europe/Paris. Plusieurs séances peuvent enrichir le même jour. Le moteur reconnaît notamment les démarrages, calages, créneaux et insertions. Un récit complexe, une négation inhabituelle, plusieurs conducteurs ou une date implicite peuvent échapper à ces règles. Une précision peut alors être nécessaire. Pour un souvenir ancien, donner une date explicite ou corriger la fiche correspondante. Une question théorique ou un ressenti seul ne suffit pas à documenter une pratique.

Le traitement se fait après acceptation du texte, indépendamment de la génération et de l’écoute. Le serveur lit les seize derniers jours modifiés et complète cette fenêtre si une date cible est plus ancienne. Il conserve au plus 64 observations par jour. En cas d’échec, le dernier état fiable reste visible et la mise à jour est signalée en attente. Le serveur traite jusqu’à cinq tâches du compte par passage lors d’un envoi ou d’une lecture du journal, avec trois échecs au maximum par tâche. Les éditions concurrentes requièrent parfois de recharger la dernière version. Les suppressions et corrections invalident la mémoire concernée. Voir [transactions, migrations et retour arrière](paco-migrations.md).

## Conversation, mémoire et sécurité

Le contrat commun est dans [safety.ts](../lib/ai/safety.ts). La consigne de conversation `paco-chat-fr-3` de [prompts.ts](../lib/ai/prompts.ts) demande une priorité utile, un geste ou une question à reprendre avec le moniteur et au plus une question par réponse. Le modèle ne voit pas la conduite, ne prédit aucune aptitude à l’examen et ne dispose d’aucun outil d’écriture. Le vocal du fil utilise le texte définitif contrôlé.

- **Sécurité.** Le client et le serveur interrompent les échanges en cas de conduite détectée et invitent à reprendre une fois stationné. Les demandes réglementaires reconnues passent par le serveur. Il restitue une fiche officielle autorisée encore valide, avec sa référence, ou explique le manque de source. Les fiches expirent au plus tard 90 jours après contrôle. Renouveler la vérification à chaque changement et avant l’échéance. Voir [sources et limites documentaires](sources.md). Les détections et le masquage de données personnelles restent heuristiques. Utiliser uniquement des récits fictifs pendant les essais.
- **Historique.** `GET /api/chat` retourne au maximum 6 messages pour un compte gratuit et 30 pour un pilote ou Premium, avec la disponibilité technique et l’éventuel identifiant de réponse écoutable. Cette lecture ne prouve aucun accès réel au fournisseur.
- **Contexte.** Le modèle reçoit la demande, le stade et la boîte déclarés, l’intention et, selon les droits, des titres d’activités. La personnalisation pilote ou Premium peut ajouter l’objectif, trois difficultés, quatre notes, trois leçons et au plus six messages terminés de la révision active, filtrés après la dernière borne d’oubli. Si les bilans sont activés, le serveur sélectionne une priorité, deux observations récentes et éventuellement le thème demandé. Les extraits de provenance restent hors de ce résumé. L’historique affiché et la mémoire du modèle ont des périmètres différents.
- **Envoi et reprise.** `POST /api/chat` reçoit le fil du compte, un UUID du tour et le texte de 1 à 1 200 caractères. Les champs facultatifs sont `intent`, `date`, `vocal` et `localOnly: true`. Ce dernier interdit la génération sur ce tour. Les deux lignes élève et Paco sont créées ensemble. Une réponse locale ou rejouée revient en JSON. Le flux distant NDJSON délivre des phrases contrôlées. Seul `done` confirme la réponse terminée et persistée. Après une coupure, réessayer avec le même UUID et le même texte. Une réponse complète est relue sans nouveau débit. Un autre texte sous le même UUID est refusé. Un tour en cours est protégé deux minutes. Le premier fragment affichable peut déjà avoir consommé une question. Préparer un nouvel envoi après une interruption confirmée exige une action explicite.
- **Journal.** `GET /api/journal` lit huit jours par page, avec `before` ou un jour ciblé par `date`. `POST /api/journal` écrit les préférences ou une modification datée et versionnée. La suppression utilise `changes: null`. Les routes du journal, de transcription à l’envoi et d’écoute vérifient `x-student` contre la session. Le serveur contrôle aussi l’origine des mutations.
- **Ancienne analyse de leçon.** `POST /api/analysis` reste distinct du journal. Les observations proposées sont contrôlées par Zod, avec vérification des citations dans le récit et sa précision. La révision réutilise la même génération et le catalogue filtré selon les droits. Cette analyse ne valide aucune leçon automatiquement.

## Configuration serveur et vérification isolée

Garder `PACO_AI_MODE=off` pour la recette sans fournisseur. En local, [gateway.ts](../lib/ai/gateway.ts) exige un transport simulé pour toute génération. Ne renseigner aucune clé réelle dans ces tests. Une configuration absente, ambiguë ou incompatible bloque le routage distant.

Pour une prévisualisation isolée autorisée, vérifier d’abord la concordance du projet, de l’équipe, de la base migrée, de `PACO_GATEWAY_ENV` et de `PACO_GATEWAY_SCOPE`. Le mode `PACO_AI_MODE=gateway` exige une identité unique `PACO_GATEWAY_AUTH`, soit `oidc`, soit `key` avec `AI_GATEWAY_API_KEY` et `PACO_GATEWAY_KEY_SHA256` uniquement côté serveur. Les attestations `PACO_GATEWAY_BILLING_VERIFIED`, `PACO_GATEWAY_PRIVACY_VERIFIED` et celles de chaque opération supposent un contrôle effectif des droits, du routage, des tarifs et de la conservation. Le registre exige des budgets et des prix vérifiables. Voir [quotas et coûts](quotas.md).

| Opération                               | Modèle accepté                                   | Vérification du service                                                           |
| --------------------------------------- | ------------------------------------------------ | --------------------------------------------------------------------------------- |
| Chat, 450 jetons de sortie maximum      | `PACO_CHAT_MODEL=openai/gpt-4.1-mini`            | `PACO_GATEWAY_VERIFIED_CHAT`                                                      |
| Analyse distincte, 1 400 jetons maximum | `PACO_ANALYSIS_MODEL=openai/gpt-4.1-mini`        | `PACO_GATEWAY_VERIFIED_ANALYSIS`                                                  |
| Dictée                                  | `PACO_TRANSCRIPTION_MODEL=openai/gpt-transcribe` | `PACO_GATEWAY_VERIFIED_TRANSCRIPTION`                                             |
| Réponse vocale sur demande              | `PACO_SPEECH_MODEL=elevenlabs/eleven-flash-v2.5` | `PACO_GATEWAY_VERIFIED_SPEECH` et [conditions de la voix privée](eleven-vocal.md) |

La dictée requiert une origine sécurisée ou locale et un compte autorisé. `POST /api/transcribe` accepte un seul fichier multipart `audio`. Le serveur inspecte le fichier avant de transmettre le son non masqué à Gateway. `PACO_AUDIO_SECONDS` accepte 2 à 90 secondes et `PACO_AUDIO_BYTES` de 1 000 à 4 000 000 octets, avec le maximum par défaut. Un refus du micro ou un échec laisse la saisie écrite disponible.

Sur [Supabase local](local.md), après les migrations et avec Next sur `http://127.0.0.1:3000`, lancer les contrôles suivants.

```sh
pnpm test
pnpm integration
pnpm e2e e2e/paco-chat.spec.ts e2e/paco-limits.spec.ts e2e/journal.spec.ts
```

Une simulation valide les contrats et les états de l’interface. Pour prouver une génération réelle, contrôler séparément l’identité et le modèle effectivement utilisés, la fin du flux, la persistance unique et le rapprochement de la dépense. L’identité de la voix privée et le timbre à l’écoute demandent leurs propres vérifications.
