# La voix de Paco

## Ce que l’élève décide

Le micro permet d’enregistrer, de réécouter et d’annuler sur l’appareil. L’élève demande ensuite la transcription, peut corriger ses mots et choisit de les envoyer. La dictée et le chat ont chacun leur contrôle de droits et leur coût. Seul le texte envoyé et accepté peut constituer une preuve pour le journal, selon l’accord de l’élève.

Paco conserve une seule réponse écrite dans le fil. Quand une écoute est proposée, la première demande transmet le texte contrôlé à ElevenLabs via Vercel AI Gateway. Aucun audio n’est produit à l’ouverture. Le réglage **Réponses écrites uniquement** bloque les nouvelles synthèses du fil et les appels continus. Il laisse la dictée disponible selon les droits.

## La bulle de réponse

Pour les conseils courants, la consigne `paco-chat-fr-5` vise deux phrases de 120 à 200 caractères au total. Si une consigne d’exercice accompagné fait dépasser le plafond, le serveur peut raccourcir son introduction avant de l’afficher. Par exemple, « À la prochaine leçon, essaie de décrire au moniteur… » devient « En leçon, décris au moniteur… ». Le geste, le contexte et les conditions restent entiers. Le texte doit repasser les contrôles de lecture. Cette opération ne demande aucune seconde génération.

Le serveur choisit une seule fois après la réponse définitive, que l’élève ait écrit ou dicté. Jusqu’à 80 caractères inclus, les phrases restent écrites. Pour un conseil de 81 à 300 caractères, le serveur vérifie le contenu et les droits. Les questions brèves, alertes, listes complexes, liens, erreurs, propos sensibles et réponses dépassant 300 caractères restent en texte intégral. La décision appartient au compte et au tour assistant. Les anciennes réponses écrites restent écrites.

La réponse du serveur et le dernier événement du flux peuvent porter un état `voice`. L’historique renvoie un dictionnaire `voices` indexé par tour. La transcription repliée est le texte final. L’ouvrir ou consulter un [objectif](paco-objectifs.md) ne réserve ni crédit ni audio. La génération n’est jamais nécessaire pour enregistrer l’objectif.

## Première demande et réécoutes

`POST /api/voice/listen` exige une session, une origine et un en-tête `x-student` cohérents. Le corps est limité à `{"id":"UUID du tour"}`. Le serveur relit la paire de messages terminée du compte dans la fenêtre d’historique autorisée. Il vérifie les préférences et la configuration. Les demandes d’un même élève sont sérialisées. Seule la transaction qui réserve le tour obtient le droit de joindre la passerelle. Elle contrôle aussi les deux quotas individuels et le budget financier. Une requête simultanée attend l’issue du premier traitement.

Avec les bilans activés, un MP3 validé de 1 Mo au maximum est conservé dans `paco_voice.reply_audio`, schéma privé de PostgreSQL Supabase exclu de PostgREST. Aucune URL publique. Seul le serveur peut rendre les octets après vérification, avec `Cache-Control: private, no-store`. Les clés étrangères et les déclencheurs purgent le fichier quand sa source disparaît ou à la révocation. Sans accord de conservation, la réécoute se limite au fichier en mémoire de la session, après nouveau contrôle serveur. Un fichier perdu ou effacé ne déclenche jamais une seconde synthèse. La [notice de confidentialité](privacy.md) précise les durées et les retraits.

Si la demande échoue, l’élève garde le texte. Une tentative échouée ou abandonnée ne débite pas définitivement le quota de génération. Le registre financier conserve une dépense connue ou une provision en attente de preuve. Le rapport compte des demandes de lecture et de réécoute, sans affirmer que le son a été entendu en entier. Les données Flash restent identifiables. Une offre historique sans écoute ne consomme aucun crédit.

## Réglages du fil

| Réglage | Unité et effet |
|---|---|
| `PACO_REPLY_TEXT_THRESHOLD` | Caractères, 80 par défaut, de 1 à 299. La borne supérieure vocale reste fixée à 300. |
| `PACO_REPLY_MONTHLY_CENTS` | Centimes d’euro par mois, communs au fil. Zéro ou absence ferme les nouvelles synthèses. Les autres plafonds globaux, vocaux et l’arrêt d’urgence s’appliquent aussi. |
| `PACO_REPLY_MODEL` | `elevenlabs/eleven-v4` uniquement, via AI Gateway avec la voix privée `PACO_GATEWAY_PRIVATE_VOICE_ID`. |
| `PACO_REPLY_FUNDING` | `vercel` par défaut. `elevenlabs` pour la voix privée de Mon Mono, via Gateway pour cette seule demande de lecture. |
| `PACO_GATEWAY_VERIFIED_REPLY_V4` et `PACO_REPLY_V4_TIMBRE_VERIFIED` | Attestations spécifiques à v4, fermées par défaut. Les contrôles communs de traitement des données et de droits de la voix demeurent nécessaires. |
| `PACO_REPLY_MOCK` | Seulement avec `PACO_VOICE_MODE=mock` et Supabase en boucle locale. Le transport renvoie du silence au format MP3. |

Les [quotas](quotas.md) dans `paco_voice.reply_limits` sont distincts des appels continus et des questions. Découverte reçoit 5 générations et 1 000 caractères à vie. Premium reçoit 200 générations et 30 000 caractères par période mensuelle de droits. Le texte effectivement envoyé est élagué aux extrémités, normalisé en NFC et compté en points de code Unicode. Une réponse trop longue pour le solde reste intégralement disponible à l’écrit. Une réponse plus courte peut encore passer.

Vérifier le [contrat v4, les droits et les prix](eleven-vocal.md) avant toute activation et suivre la [procédure de migration et de repli](paco-migrations.md). Le test local `pnpm e2e e2e/follow-up.spec.ts` utilise le serveur compilé et deux sessions. Aucun justificatif fournisseur réel ne résulte de ce test.

## Appels continus

Conversation libre, débrief guidé, question sur une correction déjà affichée, passage d'une vidéo accessible et trois fiches d'examen vérifiées selon les droits. Le chat et la dictée gardent chacun leur parcours et leur compteur. Aucun appel de téléphone. Aucune action de paiement sur cet écran.

Le module se charge au clic sur **Appeler Paco** dans le menu du fil, après authentification. L'appel exige l'autorisation IA, un accord vocal distinct, la confirmation que l'élève est à l'arrêt, un geste volontaire et un microphone accessible. L'autorisation refusée, l'absence de plateforme ou de minutes laisse l'écrit disponible. En simulation, le champ **Parole simulée** alimente le dialogue. Les réponses et l'onde sont simulées, sans voix de substitution. Le micro sert au contrôle de permission et de libération des pistes. Aucun son n'est envoyé au fournisseur.

Dans le débrief, corriger la transcription puis choisir **Relire mon bilan**. Les propos de Paco ne deviennent jamais des faits sur l'élève. Les passages ambigus attendent une saisie. Seule la validation explicite enregistre le bilan. L'édition d'un brouillon existant requiert une confirmation. La relecture s'appuie sur le parcours et la révision du suivi. Un conflit laisse les données existantes en place. L'abandon ne crée aucune leçon. Le récapitulatif d'une conversation libre reste facultatif.

## Configuration locale

1. Installer Node 24, pnpm 11.25, les dépendances verrouillées et [Supabase CLI local](local.md). Utiliser exclusivement des comptes fictifs. Laisser les clés vocales vides. En dehors de la simulation, les valeurs par défaut sont `PACO_VOICE_MODE=off` et `PACO_VOICE_MONTHLY_BUDGET_CENTS=0`.
2. Examiner l'ordre des migrations puis exécuter `supabase migration up --local` sans réinitialisation. La migration `20261216000700_voice.sql` suit celles du Studio, de l’entraînement et des rappels. La migration `20261217000200_quotas.sql` ajoute les périodes anniversaires et le renouvellement des droits pilotes. La migration `20261217000400_paco_costs.sql` ajoute le suivi des coûts partagé avec le coach. Le schéma privé `paco_voice` reste hors de la Data API. La fonction de service vérifie le rôle admin avant tout contrôle collectif.
3. Démarrer avec des montants **fictifs**. Le mode mock requiert le serveur et Supabase en boucle locale. Il n'est jamais autorisé sur Vercel. Ces montants ne sont ni des tarifs ni un mandat de dépense. Pour les tests automatisés, Playwright crée son serveur séparé avec un compte jetable.

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm exec playwright test e2e/voice.spec.ts
PACO_VOICE_MODE=mock PACO_VOICE_MONTHLY_BUDGET_CENTS=10000 PACO_VOICE_MAX_BASE_MICROS=500 PACO_VOICE_MAX_SECOND_MICROS=100 PACO_VOICE_PILOT_SECONDS=1200 pnpm start --hostname 127.0.0.1
```

## Temps et dépenses

- Le plafond se trouve dans `lib/billing/offer.ts` et les tarifs dans `lib/billing/catalogue.ts`. Le serveur ouvre 1 200 secondes par mois anniversaire UTC à l’intérieur de la période acquittée, pour chacune des trois offres. Le temps inutilisé ne se reporte pas. Les 120 secondes gratuites sont liées au compte à vie. Le reliquat gratuit reprend après la fin des droits payés. Le pilote dispose de 1 200 secondes par mois civil de Paris par défaut. `PACO_VOICE_PILOT_SECONDS` peut le restreindre. Voir les [règles de transition](quotas.md).
- Les limites de la plateforme suivent les jours et mois de Paris. Elles n'ajoutent aucune seconde aux crédits élèves. Le plafond mensuel est obligatoire et le quotidien facultatif. En simulation, réserver la base technique et le maximum par seconde multiplié par les secondes proposées, en millionièmes d'euro entiers. Arrondir les bornes vers le haut. Refuser si le montant ne tient pas. Une seule transaction réserve temps et coût. Une seule conversation active par compte. Une session non connectée expire en 30 secondes. Une session connectée exige un signal toutes les 5 secondes et se clôt au plus tard 20 secondes après le dernier signal en simulation. Un montant inconnu reste provisionné jusqu'au rapprochement.
- Avant un essai facturable, valider le plafond, les frais de démarrage, voix, modèle, transcription, synthèse, jetons, change, majorations, fiscalité et arrondis. Aucun crédit Studio imputé au vocal. Le calcul actuel suppose un projet isolé sans forfait fixe partagé. En présence d'un forfait, bloquer l'ouverture tant que sa part fixe attribuée n'a pas été réservée une seule fois et que seuls les suppléments hors forfait ne sont pas prouvés. Ne pas compter deux fois une minute déjà incluse.
- La vue **Budget Paco Vocal** dans les [réglages privés](/admin/studio-paco?vocal=budget) affiche les montants réservés et confirmés, le temps par formule, les seuils de 80, 90 et 100 % et l'arrêt d'urgence. Le journal de 90 jours ne contient aucun enregistrement vocal. Appels soldés conservés 30 jours, soldes Premium 90 jours après échéance, agrégats anonymes 13 mois. Le consentement et le reliquat de découverte disparaissent avec le compte. La purge intervient au premier passage de la journée. Contrôler les anciennes promesses commerciales avant tout changement. La dictée ne débite rien ici.
- Le serveur vérifie l'identité confirmée, l'origine, la taille et la forme des requêtes. Il limite les ouvertures par compte. Les inscriptions restent soumises aux protections Supabase Auth. Configurer les limites de création et la vérification d'adresse sans conserver d'empreinte appareil. Le serveur ne donne aucune autorité au navigateur sur le montant, la durée ou l'identité du payeur.

## Appels réels par tours

La simulation ci-dessus ne valide aucun appel fournisseur. Le transport entre le navigateur et Mon Mono exige la [validation de la voix privée](eleven-vocal.md) et les contrôles du [coach via Vercel AI Gateway](ai.md). L’appel se déroule par prises de parole successives. Le navigateur n’ouvre aucune session Agents.

1. À l’ouverture, `POST /api/voice/session` contrôle le compte, le profil, les accords, la confirmation d’arrêt, l’activité demandée, les secondes et les budgets. Le serveur réserve les droits et contrôle localement la configuration de la synthèse avant connexion, sans générer de son. Un échec avant connexion libère la réservation.
2. Chaque `POST /api/voice/turn` associe le compte, une session et une référence de tour unique. Le serveur accepte un court WAV mono PCM 16 bits à 16 kHz, de 0,25 à 15 secondes, avec au plus trois échanges précédents de cet appel. Il filtre le silence et espace les tours de trois secondes. La durée de traitement est limitée à 22 secondes ou au temps restant si celui-ci est inférieur.
3. Le serveur contrôle les droits, la révision du profil, les accords, l’arrêt d’urgence et le budget avant la suite du traitement. La passerelle appelle `openai/gpt-transcribe` avec l’indication de français, puis `openai/gpt-4.1-mini` si une génération est nécessaire, avec 120 jetons de sortie au maximum. Un silence peut rendre la main avant tout appel de texte. Une réponse locale évite cette génération. Le serveur applique les garde-fous pédagogiques. Les fiches réglementaires restent affichées mot pour mot avec leur source. La passerelle transmet uniquement la réponse contrôlée à `elevenlabs/eleven-flash-v2.5`. Aucun retour vers un fournisseur direct ou une autre voix.
4. Si la réponse ou sa lecture échoue, l’appel s’arrête. Lorsque les droits le permettent encore, l’élève peut reprendre sa transcription à la main. Aucun tour n’est relancé automatiquement. La fermeture du micro ou de l’onglet ne garantit pas l’annulation de frais déjà engagés.

## Décompte d’un tour

Chaque tour partage son identifiant d’opération et sa session entre les étapes de transcription, de texte éventuel et de synthèse. Ces étapes utilisent le budget de la voix et le plafond global, sans débiter une dictée ou une question. Les secondes de l’appel proviennent du registre de session. La durée du WAV mesurée à partir du PCM et la durée facturée par le transcripteur sont deux métriques distinctes. Si la transcription est déjà facturée, l’échec d’une étape ultérieure ne supprime pas cette dépense.

La dictée hors appel reste indépendante. Le serveur valide une piste audio unique, les codecs WebM ou Ogg Opus et MP4 AAC ou Opus, les paquets, la durée et les octets. Les plafonds configurables sont bornés à 90 secondes et 4 000 000 octets. L’élève peut écouter et effacer le fichier avant de choisir de le transcrire. Il peut modifier le résultat et doit demander toute analyse séparément. Un texte vide est refusé pour la dictée.

## Interruption et reprise

Confirmer l’arrêt d’urgence dans **Budget Paco Vocal**. Le serveur refuse les nouvelles ouvertures et les sessions actives s’interrompent au contrôle suivant. Pour maintenir la fermeture, prévoir `PACO_VOICE_MODE=off`, `PACO_VOICE_TRANSPORT=off` et un plafond vocal nul dans l’environnement concerné. La fermeture de session et le retrait du consentement restent disponibles. Conserver les compteurs et rapprocher les engagements incertains avant toute réouverture. Vérifier la [notice de confidentialité](privacy.md).
