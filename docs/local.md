# Supabase local

Les tests de bout en bout utilisent de vrais services locaux. Docker doit être lancé. Sur Linux ou macOS, depuis la racine du dépôt avec Node, npm et les dépendances du projet installées, placer la CLI Supabase 2.122.1 dans un dossier d’outils hors du dépôt. La version 3 introduit un autre format de configuration.

```sh
npm install --prefix "$HOME/.local/monmono-tools" supabase@2.122.1
export PATH="$HOME/.local/monmono-tools/node_modules/.bin:$PATH"
export SUPABASE_INTERNAL_IMAGE_REGISTRY=docker.io
supabase start --exclude realtime,storage-api,imgproxy,postgres-meta,studio,edge-runtime,logflare,vector,supavisor
supabase migration up --local
node scripts/local-env.mjs
node --env-file=.env.local scripts/local-check.mjs
pnpm dev --hostname 127.0.0.1
```

La commande de démarrage installe la base locale PostgreSQL 17 (port 54322), Auth, PostgREST et la passerelle sur le port 54321, ainsi que Mailpit (54324). Elle applique les migrations sur une base neuve. Relancer `supabase migration up --local` après ajout de migrations. Ne pas lier ce dépôt à un projet distant pour ces tests. Garder ces services sur une machine isolée et ne pas ouvrir leurs ports au public. La CLI affiche des identifiants locaux au démarrage, à exclure des journaux partagés.

Le script `scripts/local-env.mjs` lit les clés de la pile locale et crée un fichier privé `.env.local` ignoré par Git. Un fichier existant est conservé. Si la configuration locale change, vérifier les variables en privé et sauvegarder le fichier existant avant de répéter la génération. Utiliser uniquement des identités de test en local. Ne jamais copier ces identifiants dans un déploiement.

## Vérifier les services

La commande `node --env-file=.env.local scripts/local-check.mjs` vérifie la santé HTTP d’Auth, une inscription temporaire, la réception du courriel dans Mailpit, la redirection, l’échange PKCE, la reconnexion avec mot de passe, les appels PostgREST et l’octroi puis la révocation du droit pilote. Le compte temporaire est supprimé à la fin. Cette vérification appelle Supabase directement, avant les tests de l’interface.

Dans ce poste cloud, la sonde `wget` interne du conteneur Auth adresse sa requête locale au proxy HTTP, qui refuse la requête avec le statut 403. La CLI arrête alors les conteneurs. Si cette cause précise est confirmée, ajouter `--ignore-health-check` à la commande de démarrage pour conserver les services et effectuer le contrôle HTTP et fonctionnel ci-dessus depuis l’hôte. Docker pourra encore signaler Auth comme indisponible. Un échec du script doit être diagnostiqué avant de poursuivre.

## Confirmer une adresse de test

1. Utiliser la même origine dans le navigateur et la configuration serveur, soit `http://127.0.0.1:3000`.
2. Créer un compte avec une adresse de test unique en `example.com`. Supabase Auth exige la confirmation de l’adresse.
3. Dans une autre fenêtre du même profil, ouvrir Mailpit sur le port 54324 de la machine locale, sélectionner le message et suivre le lien. Le courriel reste dans Mailpit. Le navigateur d’origine conserve le vérificateur de connexion PKCE et la tentative invitée, le cas échéant.
4. Vérifier le retour par `/auth/callback`. La réinitialisation du mot de passe utilise également cette boîte.

Pour arrêter ces services et conserver l’état local, exécuter `supabase stop`. Au prochain démarrage, relancer la commande `supabase start` ci-dessus et démarrer Next.js séparément.

## Lucas en mode pilote

Créer et confirmer le compte de test `lucas@example.com` en utilisant le parcours précédent. Trouver son identifiant sur l’instance Docker locale puis accorder l’accès avec le script d’exploitation.

```sh
LUCAS_ID=$(docker exec supabase_db_monmono psql -U postgres -d postgres -Atc "select id from auth.users where email='lucas@example.com'")
node --env-file=.env.local scripts/local-pilot.mjs grant "$LUCAS_ID"
```

Actualiser l’espace de l’élève avec `PILOT_ENABLED=true`. À l’arrivée, choisir « Je prends des leçons » et « Boîte manuelle ». Dans les paramètres accessibles depuis l’avatar, renseigner les 12 heures initiales et la date du vendredi suivant pour la prochaine leçon. Les séances ultérieures seront comptées séparément. La commande suivante révoque le droit dans le même terminal en conservant les données.

```sh
node --env-file=.env.local scripts/local-pilot.mjs revoke "$LUCAS_ID"
```

Le script accepte aussi l’UUID d’un autre compte de test local déjà confirmé. Il ne modifie que le droit pilote et ne confère aucun rôle administratif.

## Recette du parcours élève

Sur la pile Supabase locale, sans identifiants de fournisseur IA ni autorisation de dépenses, arrêter le serveur de développement avant la compilation. Exécuter `pnpm build`, puis `pnpm start --hostname 127.0.0.1`. Depuis un deuxième terminal, lancer la suite avec `pnpm e2e`. Les parcours utilisent des comptes fictifs isolés et les suppriment après exécution. Les tests de la réponse locale vérifient que le serveur déclare le fournisseur indisponible avant tout envoi.

### Accès aux deux onglets

- `/app/progression` et `/app/progression?tab=objectifs` ouvrent **Objectifs**. Cette vue et l’accueil affichent la priorité active de `GET /api/journal`. La réponse finale enregistrée suffit pour la retrouver. Les propositions de Paco restent identifiées. « Pas eu l’occasion » laisse l’objectif ouvert. Une correction d’un ancien objectif ne le réactive pas.
- `/app/progression?tab=progression` ouvre **Progression**. Les liens `?date=AAAA-MM-JJ` mènent au bilan de cette date, en heure de Paris. Les anciens favoris `?vue=defis`, `?vue=conduite` et `/app/progression/route` ouvrent également ce deuxième onglet. La consultation ne crée pas de séance.
- Utiliser les flèches horizontales, Début et Fin pour sélectionner un onglet. Tester le retour du navigateur et l’actualisation. **Voir mes compétences et mes exercices** donne accès au suivi détaillé selon les droits de l’élève.
- **Préparer ma leçon avec Paco** et **Faire le point avec Paco** passent respectivement `intent=preparer` et `intent=bilan`, avec la référence `goalId`. Le serveur vérifie l’appartenance et l’actualité de l’objectif. Les anciens liens `/app/paco?intent=raconter` restent valables. Aucun de ces liens ne soumet de message.

### Captures et contrôles

Pour comparer les écrans et le clavier, lancer uniquement les parcours concernés avec les captures activées.

```sh
PACO_JOURNAL_SHOTS=test-results/parcours PACO_CHAT_SHOTS=test-results/chat pnpm e2e e2e/journal.spec.ts e2e/paco-chat.spec.ts e2e/reply-player.spec.ts
```

- Les captures de l’accueil, du fil et des deux onglets sont nommées par vue et par largeur, par exemple `objectifs-390.png`. Les largeurs contrôlées sont 320, 375, 390, 430 et 1 440 px. Le lecteur de réponses simulées est testé à 375, 390 et 1 440 px. Playwright contrôle la navigation au clavier, les rôles et les noms accessibles dans Chromium. La réduction de la zone visible simule le clavier mobile. La lecture par VoiceOver ou TalkBack et l’usage sur un véritable téléphone restent à contrôler sur appareil.
- Le test de dictée donne à MediaRecorder une source sonore artificielle. Il contrôle le fichier envoyé puis simule le service de transcription. L’élève remplace « insertion » par « créneau » avant l’envoi. Le serveur local enregistre le texte corrigé. Après « En fait il m’a guidé », le repère devient « Avec aide ». Le test vérifie l’export, la reprise de l’objectif, la correction de la date et du contenu et la suppression du bilan. Une réécriture du récit invalide la proposition liée. Un autre scénario vérifie la mise à jour de la carte dans un deuxième onglet sans lecture du vocal.
- Un scénario distinct simule une offre à écouter et une réponse audio WAV de cinq secondes pour vérifier la mesure de durée, la pause et la réécoute. Cette simulation ne valide ni l’accès à la voix privée ni son timbre et n’interroge aucun fournisseur.
