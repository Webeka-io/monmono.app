# La voix dans le fil de Paco

## Ce que l’élève décide

Le micro permet d’enregistrer, de réécouter et d’annuler sur l’appareil. L’élève demande ensuite la transcription, peut corriger ses mots et choisit de les envoyer. La dictée et le chat ont chacun leur contrôle de droits et leur coût. Seul le texte envoyé et accepté peut constituer une preuve pour le journal, selon l’accord de l’élève.

Paco conserve une seule réponse écrite dans le fil. Quand une écoute est proposée, la première demande transmet le texte contrôlé à ElevenLabs via Vercel AI Gateway. Aucun audio n’est produit à l’ouverture. Le réglage **Réponses écrites uniquement** bloque les nouvelles synthèses du fil et les appels continus. Il laisse la dictée disponible selon les droits.

## Une seule occasion par jour

La date du serveur suit Europe/Paris. Après l’enregistrement d’une paire complète de messages, le serveur exclut les salutations, les erreurs, les alertes et les réponses de sécurité. Il applique à la première réponse utile les contrôles de contenu, d’accès et de coût. Une liste, une réponse sensible, inachevée ou de plus de 200 unités UTF-16 reste écrite. Le texte n’est jamais tronqué ni reformulé par un second appel au modèle.

La RPC de service `paco_reply_action` sérialise par compte et conserve dans `paco_reply_decisions` une décision, y compris le choix du texte. La clé unique compte/jour limite aussi les onglets et appareils concurrents. Le premier tirage éligible depuis la migration a priorité sur le mode du message. Les anciens échanges ne sont pas analysés. Les taux s’appliquent aux seules réponses admissibles.

| Variable du serveur          | Défaut    | Usage                                                                        |
| ---------------------------- | --------- | ---------------------------------------------------------------------------- |
| `PACO_REPLY_FIRST_PERCENT`   | 80        | Premier échange éligible                                                     |
| `PACO_REPLY_VOCAL_PERCENT`   | 50        | Autre jour, transcription envoyée                                            |
| `PACO_REPLY_WRITTEN_PERCENT` | 25        | Autre jour, texte envoyé                                                     |
| `PACO_REPLY_MONTHLY_CENTS`   | 0         | Enveloppe mensuelle interne commune aux réponses vocales, en centimes d’euro |
| `PACO_REPLY_TIMBRE_VERIFIED` | désactivé | Attestation après contrôle à l’écoute de la [voix privée](eleven-vocal.md)   |

Un taux hors de 0 à 100 ou non entier vaut zéro. Une enveloppe absente ou invalide ferme les propositions. Le maximum est d’une offre par jour et de huit offres par mois civil de Paris, même sans écoute. Le plafond supplémentaire de découverte est d’une offre à vie pour les comptes qui y auraient droit. Sur cette base, le contrôle d’accès `permissions(plan).voice` réserve la voix au pilote et au Premium. Un essai pédagogique ne constitue pas un crédit d’appel.

## Une écoute et une dépense au plus

`POST /api/voice/listen` exige une session confirmée, la même origine, `x-student` cohérent et uniquement `{"id":"UUID du tour"}`. Le serveur relit le texte final du propriétaire, le droit, l’accord IA, la préférence, la date, le solde de voix et les plafonds. Le clic est la demande explicite de lecture. La transition atomique de l’offre vers une demande empêche un second envoi, y compris après perte de la réponse HTTP.

La réservation Gateway se fait sous le verrou budgétaire existant. Une preuve d’écoute de moins de 30 secondes remplace la preuve d’appel pour la seule étape de synthèse de ce tour. Les plafonds globaux, vocaux, en dollars et l’arrêt d’urgence continuent de s’appliquer. La limite interne mensuelle s’ajoute à ces contrôles. Aucune seconde d’appel, analyse, dictée ou question n’est débitée par l’écoute. L’adaptateur conserve le justificatif de génération et solde la tentative une fois, même si le client se déconnecte. Une preuve incomplète garde la provision jusqu’au rapprochement. Voir les [formules et limites](quotas.md).

Le MP3 est renvoyé en privé avec `no-store`. Seule la session courante peut le relire en mémoire. Un échec conserve le texte, sans nouvelle synthèse. Le journal de décision consigne le tour, le jour, l’offre, le geste d’écoute et l’issue technique. Il ne contient aucun enregistrement, texte ou caractéristique de la voix. Le geste indique une écoute demandée, sans affirmer que le son a été entendu en entier. Les décisions restent liées au compte pour les plafonds à vie et sont supprimées par cascade avec le compte. La comptabilité financière conserve les preuves pseudonymisées.

## Appel continu secondaire

L’entrée dans le menu du fil conserve les contrôles des appels. `POST /api/voice/session` exige l’accord distinct, la confirmation que l’élève est à l’arrêt et un solde vérifié. Chaque `POST /api/voice/turn` est limité à 15 secondes de WAV mono PCM 16 bits à 16 kHz, trois tours d’historique et 22 secondes de traitement au maximum. Le registre contrôle les périodes, les secondes et l’arrêt d’urgence. La dictée conserve son propre endpoint `/api/transcribe`.

Sur Supabase en boucle locale avec un compte pilote fictif, le mode `PACO_VOICE_MODE=mock` fournit un dialogue d’appel simulé à l’écrit et libère le micro à la fermeture. Pour ce test, renseigner des bornes fictives de budget et de durée conformes aux [prérequis du transport](eleven-vocal.md). La synthèse des réponses du fil reste fermée dans ce mode. Les tests de la synthèse utilisent exclusivement un transport simulé.

## Interruption et reprise

Pour fermer immédiatement les réponses vocales, mettre `PACO_REPLY_MONTHLY_CENTS` à zéro. Pour suspendre aussi les appels, choisir `PACO_VOICE_MODE=off`. Le retrait du consentement et la fin d’appel restent possibles. Pour revenir en arrière sur une base isolée après arrêt des clients, sauvegarder les décisions, appliquer `supabase/rollback/20261218000300_paco_replies.sql` avant tout retrait de la migration du journal. Cette opération place les décisions hors de l’API dans le schéma privé `paco_voice` et restaure le contrôle Gateway d’origine. Les écritures financières et la suppression en cascade restent intactes. La réinstallation de la migration remet ces décisions en service pour préserver les plafonds à vie.
