# Appeler Paco

## Ce que l'on peut essayer

Conversation libre, débrief guidé, question sur une correction déjà affichée, passage d'une vidéo accessible et trois fiches d'examen vérifiées selon les droits. Le chat et la dictée gardent chacun leur parcours et leur compteur. Aucun appel de téléphone. Aucune action de paiement sur cet écran.

Le module se charge au clic sur **Appeler Paco** dans l'accueil élève, après authentification. L'appel exige l'autorisation IA, un accord vocal distinct, la confirmation que l'élève est à l'arrêt, un geste volontaire et un microphone accessible. L'autorisation refusée, l'absence de plateforme ou de minutes laisse l'écrit disponible. En simulation, le champ **Parole simulée** alimente le dialogue. Les réponses et l'onde sont simulées, sans voix de substitution. Le micro sert au contrôle de permission et de libération des pistes. Aucun son n'est envoyé au fournisseur.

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

- Le plafond se trouve dans `lib/billing/offer.ts` et les tarifs dans `lib/billing/catalogue.ts`. Le serveur ouvre 1 200 secondes par mois anniversaire UTC à l’intérieur de la période acquittée, pour chacune des trois offres. Le temps inutilisé ne se reporte pas. Les 120 secondes gratuites sont liées au compte à vie, y compris pendant la semaine de découverte. Le reliquat gratuit reprend après la fin des droits payés. Le pilote dispose de 1 200 secondes par mois civil de Paris par défaut. `PACO_VOICE_PILOT_SECONDS` peut le restreindre. Voir les [règles de transition](quotas.md).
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
