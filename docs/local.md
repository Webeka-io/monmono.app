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

Actualiser l’espace de l’élève avec `PILOT_ENABLED=true`. Choisir boîte manuelle, 12 heures initiales et la date du vendredi suivant pour la prochaine leçon. Les séances ultérieures seront comptées séparément. La commande suivante révoque le droit dans le même terminal en conservant les données.

```sh
node --env-file=.env.local scripts/local-pilot.mjs revoke "$LUCAS_ID"
```

Le script accepte aussi l’UUID d’un autre compte de test local déjà confirmé. Il ne modifie que le droit pilote et ne confère aucun rôle administratif.
