# La voix privée de Paco via Vercel AI Gateway

## Vérification du 18 décembre 2026

La voix privée **Mon Mono - Paco** appartient à l’espace ElevenLabs de Mon Mono. Le compte système de Vercel a renvoyé `voice_not_found`. Le titulaire a autorisé l’emploi de ses crédits ElevenLabs pour les réponses du fil, puis validé à l’écoute le timbre de l’extrait de contrôle. Le chat et la dictée gardent leur financement Vercel. Les appels continus et le Studio conservent leurs propres réglages.

Le contrôle isolé a transmis une phrase fictive de 135 caractères en français à Eleven v4 via Gateway avec l’identité OIDC du projet. Une tentative BYOK, aucune tentative système, aucun avertissement et un MP3 valide de 111 220 octets, environ sept secondes. Le reçu indique 0 USD pour Gateway et 0,0108 USD de référence fournisseur. La variation immédiate du compteur ElevenLabs ne permettait pas de confirmer le débit définitif. Le compte Creator était actif, sans dépassement ni recharge automatique, avec un multiplicateur de 1 pour v4.

La clé serveur est ajoutée au dernier moment dans `providerOptions.gateway.byok.elevenlabs`, uniquement pour une demande de lecture v4. Aucune clé ajoutée à l’équipe Gateway. Les paramètres du SDK, les diagnostics, le registre et le navigateur ne reçoivent pas cette clé. Une preuve absente ou contradictoire du mode de financement, une autre voix, un autre modèle ou une seconde tentative détectée entraînent un repli vers le texte. Aucun appel de synthèse direct.

## Réponses du fil avec Eleven v4

Le [catalogue public de Vercel](https://ai-gateway.vercel.sh/v1/models) consulté le 17 décembre 2026 indique pour `elevenlabs/eleven-v4` une facturation au caractère en entrée de 0,00008 USD et les spécifications v3 et v4. La [grille ElevenLabs API](https://elevenlabs.io/pricing/api) affiche 0,08 USD par millier pour v4 standard. Les deux valeurs correspondent à 80 USD par million de caractères. La [documentation Vercel](https://vercel.com/docs/ai-gateway/modalities/text-to-speech) décrit la génération avec une voix explicite. Les paramètres de [Text to Dialogue](https://elevenlabs.io/docs/api-reference/text-to-dialogue/convert) autorisent notamment une langue et le contrôle de normalisation. Le SDK transmet un seul texte et une voix, via Gateway exclusivement. La fiche du modèle ne garantit ni la conservation nulle ni l’exclusion de l’entraînement. L’option `enableLogging: false` du SDK ne constitue pas une garantie contractuelle.

| Paramètre serveur | Contrôle du fil |
| --- | --- |
| `PACO_AI_MODE`, `PACO_VOICE_MODE`, `PACO_VOICE_TRANSPORT` | `gateway`, environnement autorisé du tableau ci-dessous, `direct` côté navigateur vers Mon Mono. Les modes fermés prévalent. |
| `PACO_REPLY_MODEL` | `elevenlabs/eleven-v4` exclusivement, modèle fournisseur `eleven_v4`. Une autre valeur ferme la synthèse. |
| `PACO_REPLY_FUNDING` | `vercel` par défaut. `elevenlabs` sélectionne le compte Mon Mono pour cette seule requête Gateway. Valeur inconnue ou secret absent en mode ElevenLabs, lecture fermée. |
| `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID` | Secret existant du serveur et référence de voix si renseignée, obligatoirement identique à celle du kit. OIDC du projet requis en production. En cas de rotation, vérifier à nouveau le compte, les droits, la facture et le timbre. |
| `PACO_GATEWAY_PRIVATE_VOICE_ID`, `PACO_GATEWAY_VOICE_RIGHTS_VERIFIED` | Voix privée exacte et droits vérifiés par le titulaire. |
| `PACO_GATEWAY_VERIFIED_REPLY_V4` | Désactivé par défaut. Attester séparément la route, le prix effectif, le comptage, les traitements de données, le financement choisi, l’absence de relance et les droits sur cette voix avec v4. |
| `PACO_REPLY_V4_TIMBRE_VERIFIED` | Désactivé par défaut. Attendre la validation du rendu français par le titulaire. Les anciennes attestations Flash ne suffisent jamais. |
| `PACO_REPLY_MONTHLY_CENTS` | Enveloppe commune en centimes d’euro par mois civil de Paris. Zéro ou absence ferme le service. Conserver également les deux plafonds mensuels voix et global, ainsi que l’éventuel plafond quotidien voix. |
| `PACO_REPLY_TEXT_THRESHOLD` | Taille maximale d’un message bref écrit, 80 caractères par défaut, de 1 à 299. Au-delà de 300 caractères, conserver intégralement le texte. |
| `PACO_REPLY_MOCK` | Réservé aux tests avec `PACO_VOICE_MODE=mock`, application et Supabase en boucle locale hors Vercel. Un MP3 silencieux de cinq secondes sert à tester le lecteur. |

L’application conserve les contrôles d’identité, de confidentialité et de financement du [guide Gateway](gateway-monmono.md). Il faut un tarif daté propre à v4 dans le registre de rentabilité, en USD par caractère, un change documenté et une provision couvrant le coût maximum du message. À titre d’exemple, 300 caractères à 0,00008 USD représenteraient 0,024 USD avant éventuels suppléments. La migration ne fixe ni prix, ni change, ni crédit. La vérification de l’enveloppe ne consomme aucune minute d’appel.

**Contrat de comptage.** Le texte est débarrassé des espaces périphériques puis normalisé en NFC. Les espaces internes et les apostrophes restent intacts. Le serveur compte les points de code Unicode du texte transmis, comme `char_length` en PostgreSQL. Il conserve séparément la mesure `usage.inputCharacters` renvoyée par le fournisseur lorsqu’elle existe. Le catalogue ne précise pas le traitement d’un caractère astral ou d’un accent décomposé. Avant ouverture, comparer des exemples fictifs avec les justificatifs du compte autorisé. En cas d’écart, garder les attestations désactivées et adapter la convention.

**Lecture et coût.** Seul le clic explicite ouvre la transaction de réservation. Une seule activation du ticket autorise le SDK. Le serveur envoie exclusivement le texte final, avec `maxRetries: 0`, sans balises d’expression, sans voix de secours et sans bascule de modèle. Il contrôle les trames MP3 à 44,1 kHz et 128 kbit/s, la durée de 0,5 à 60 secondes et la limite de 1 000 000 d’octets. La synthèse dispose de 15 secondes au maximum. Une suppression, un retrait des droits, un avertissement ou un fichier non conforme suspend la lecture. Le texte reste disponible. L’échec avant activation libère la provision si le registre confirme l’absence d’envoi. Si le processus perd le ticket avant de l’activer, le registre constate l’absence de tout envoi après deux minutes, lors du prochain contrôle de disponibilité, de la prochaine réservation ou de l’ouverture du tableau de bord. Il traite dix lignes au plus par passage sous verrou. Un ticket activé reste provisionné en cas de coupure incertaine, même sans identifiant de génération, jusqu’au rapprochement. Voir les [modalités de réécoute et de conservation](paco-vocal.md).

**Retour arrière.** Pour suspendre les nouvelles synthèses du fil, mettre `PACO_VOICE_MODE=off` et `PACO_GATEWAY_VERIFIED_REPLY_V4=false` puis redéployer et vérifier le domaine. Laisser terminer les tentatives en cours et conserver les preuves. Le changement de financement ne demande aucune migration SQL. Pour revenir aussi sur la migration antérieure, suivre la procédure ci-dessous.

 `supabase/rollback/20261218000700_paco_reply_gateway.sql` ferme le financement v4 sans supprimer les tarifs, les anciennes dépenses Flash, les preuves ou les accès de rapprochement. Exécuter ensuite la procédure de suspension de la migration des tours. Pour rétablir après le repli complet, exécuter dans l’ordre `supabase/rollback/restore_paco_goals.sql`, `supabase/rollback/restore_paco_reply_turns.sql` puis `supabase/rollback/restore_paco_reply_gateway.sql` et vérifier les droits du fil. Les paramètres et attestations ne changent jamais automatiquement.

## Transport et fournisseur

| Mode de conversation | Conditions |
| --- | --- |
| `off` | Valeur par défaut. Les appels sont fermés. |
| `mock` | Serveur et Supabase locaux, hors Vercel. [Simulation](paco-vocal.md) sans fournisseur. |
| `test` | Preview Vercel de Mon Mono, Supabase de test isolé et compte présent dans `PACO_VOICE_TEST_USER_IDS`. |
| `live` | Production Mon Mono et compte éligible. Nécessite une décision de mise en service distincte. |

`PACO_VOICE_MODE` contrôle les deux usages de la voix de Paco. En mode `live`, la publication vérifie séparément chaque usage déclaré. Pour ouvrir uniquement le fil après validation, activer `PACO_GATEWAY_VERIFIED_REPLY_V4` et garder `PACO_GATEWAY_VERIFIED_SPEECH=false`. Flash et la transcription ne sont alors pas requis pour écouter une réponse. Si les deux usages sont déclarés, les deux doivent être prêts. Sans usage validé, laisser `PACO_VOICE_MODE=off` ou absent. Pour suspendre les deux, remettre le mode sur `off`, redéployer et vérifier le domaine.

`PACO_VOICE_TRANSPORT=direct` signifie que chaque prise de parole va du navigateur au serveur Mon Mono. Le serveur utilise exclusivement `PACO_AI_MODE=gateway`. Le navigateur ne reçoit aucun jeton de prestataire. Le client WebRTC Agents et l’émission de jetons ont été retirés. Les anciens paramètres Agents, les clés OpenAI et `ELEVENLABS_API_KEY` ne donnent accès à aucun appel.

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
pnpm exec tsx --test tests/voice-reply.test.ts tests/voice-direct.test.ts tests/voice-client-direct.test.ts tests/vocal-client.test.ts tests/ai.test.ts
pnpm exec tsx --env-file=.env.local --test tests/reply-gateway.integration.ts tests/voice-reply.integration.ts
pnpm exec playwright test e2e/voice.spec.ts e2e/ai.spec.ts
```

Le test SDK utilise les dépendances installées, une identité Preview fictive et des transports HTTP et Supabase simulés. Le test navigateur s’appuie sur la base de test locale. Tester également sur appareils réels Safari iOS et Chromium Android, le refus du micro, le retrait sur un autre appareil, la fin des secondes, le dépassement de budget, une panne fournisseur et le retour à l’écrit. Aucune de ces simulations ne prouve le solde ou la voix en production.
