# Appeler Paco

## Ce que l'on peut essayer

Conversation libre, débrief guidé, question sur une correction déjà affichée, passage d'une vidéo accessible et trois fiches d'examen vérifiées selon les droits. Le chat et la dictée gardent chacun leur parcours et leur compteur. Aucun appel de téléphone. Aucune action de paiement sur cet écran.

Le module se charge au clic sur **Appeler Paco** dans l'accueil élève, après authentification. L'appel exige l'autorisation IA, un accord vocal distinct, la confirmation que l'élève est à l'arrêt, un geste volontaire et un microphone accessible. L'autorisation refusée, l'absence de plateforme ou de minutes laisse l'écrit disponible. En simulation, le champ **Parole simulée** alimente le dialogue. Les réponses et l'onde sont simulées, sans voix de substitution. Le micro sert au contrôle de permission et de libération des pistes. Aucun son n'est envoyé au fournisseur.

Dans le débrief, corriger la transcription puis choisir **Relire mon bilan**. Les propos de Paco ne deviennent jamais des faits sur l'élève. Les passages ambigus attendent une saisie. Seule la validation explicite enregistre le bilan. L'édition d'un brouillon existant requiert une confirmation. La relecture s'appuie sur le parcours et la révision du suivi. Un conflit laisse les données existantes en place. L'abandon ne crée aucune leçon. Le récapitulatif d'une conversation libre reste facultatif.

## Configuration locale

1. Installer Node 24, pnpm 11.25, les dépendances verrouillées et [Supabase CLI local](local.md). Utiliser exclusivement des comptes fictifs. Laisser les clés vocales vides. En dehors de la simulation, les valeurs par défaut sont `PACO_VOICE_MODE=off` et `PACO_VOICE_MONTHLY_BUDGET_CENTS=0`.
2. Examiner l'ordre des migrations puis exécuter `supabase migration up --local` sans réinitialisation. La migration `20261216000700_voice.sql` suit les migrations du Studio, de l'entraînement et des rappels. Le schéma privé `paco_voice` reste hors de la Data API. La fonction de service vérifie le rôle admin avant tout contrôle collectif.
3. Démarrer avec des montants **fictifs**. Le mode mock requiert le serveur et Supabase en boucle locale. Il n'est jamais autorisé sur Vercel. Ces montants ne sont ni des tarifs ni un mandat de dépense. Pour les tests automatisés, Playwright crée son serveur séparé avec un compte jetable.

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm exec playwright test e2e/voice.spec.ts
PACO_VOICE_MODE=mock PACO_VOICE_MONTHLY_BUDGET_CENTS=10000 PACO_VOICE_MAX_BASE_MICROS=500 PACO_VOICE_MAX_SECOND_MICROS=100 PACO_VOICE_PILOT_SECONDS=300 pnpm start --hostname 127.0.0.1
```

## Temps et dépenses

- `lib/billing/offer.ts` centralise le temps et le prix. Les périodes payées proviennent des factures vérifiées côté serveur. Le crédit gratuit de 120 secondes reste lié au compte à vie. En Premium, 1 200 secondes par période mensuelle payée de 9,99 € TTC sans report ni cumul. Le reliquat gratuit reprend après la fin des droits payés. La simulation d'examen suit les droits d'examen. La limite pilote de test se définit en secondes dans `PACO_VOICE_PILOT_SECONDS` et vaut zéro sans configuration.
- Les limites de la plateforme suivent les jours et mois de Paris. Elles n'ajoutent aucune seconde aux crédits élèves. Le plafond mensuel est obligatoire et le quotidien facultatif. En simulation, réserver la base technique et le maximum par seconde multiplié par les secondes proposées, en millionièmes d'euro entiers. Arrondir les bornes vers le haut. Refuser si le montant ne tient pas. Une seule transaction réserve temps et coût. Une seule conversation active par compte. Une session non connectée expire en 30 secondes. Une session connectée exige un signal toutes les 5 secondes et se clôt au plus tard 20 secondes après le dernier signal en simulation. Un montant inconnu reste provisionné jusqu'au rapprochement.
- Avant un essai facturable, valider le plafond, les frais de démarrage, voix, modèle, transcription, synthèse, jetons, change, majorations, fiscalité et arrondis. Aucun crédit Studio imputé au vocal. Le calcul actuel suppose un projet isolé sans forfait fixe partagé. En présence d'un forfait, bloquer l'ouverture tant que sa part fixe attribuée n'a pas été réservée une seule fois et que seuls les suppléments hors forfait ne sont pas prouvés. Ne pas compter deux fois une minute déjà incluse.
- La vue **Budget Paco Vocal** dans les [réglages privés](/admin/studio-paco?vocal=budget) affiche les montants réservés et confirmés, le temps par formule, les seuils de 80, 90 et 100 % et l'arrêt d'urgence. Le journal de 90 jours ne contient aucun enregistrement vocal. Appels soldés conservés 30 jours, soldes Premium 90 jours après échéance, agrégats anonymes 13 mois. Le consentement et le reliquat de découverte disparaissent avec le compte. La purge intervient au premier passage de la journée. Contrôler les anciennes promesses commerciales avant tout changement. La dictée ne débite rien ici.
- Le serveur vérifie l'identité confirmée, l'origine, la taille et la forme des requêtes. Il limite les ouvertures par compte. Les inscriptions restent soumises aux protections Supabase Auth. Configurer les limites de création et la vérification d'adresse sans conserver d'empreinte appareil. Le serveur ne donne aucune autorité au navigateur sur le montant, la durée ou l'identité du payeur.

## Conditions d'ouverture et retour arrière

Suivre [le dossier ElevenLabs](eleven-vocal.md) et la [notice de confidentialité](privacy.md). `test` est réservé à la preview isolée et aux comptes listés, `live` à la production. Tous deux restent verrouillés. L'API du fournisseur ne démontre pas ici un coût maximal ni une coupure indépendante du navigateur pour chaque réservation. La vérification cryptographique de reçus signés est testée sur des corps fictifs. Aucun point de réception externe n'est activé. Il reste à lier chaque conversation privée à sa réservation côté serveur et à rapprocher les frais facturés. Un solde en crédits ne vaut pas un montant confirmé en euros.

Pour interrompre les simulations, confirmer l'arrêt dans les réglages. Le serveur ferme les réservations simulées et bloque les nouvelles. Les écrans actifs se ferment au prochain contrôle. Fixer ensuite le mode à off et le plafond à zéro puis redéployer uniquement l'environnement concerné. Avant un éventuel retour de version, garder la base et rapprocher les engagements incertains. Ne pas détruire le suivi. L'arrêt éventuel d'une session réelle devrait aussi être confirmé par le prestataire.
