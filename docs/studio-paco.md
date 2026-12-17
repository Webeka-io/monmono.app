# Studio Paco

Depuis `/admin`, ouvrir **Studio Paco**. L’adresse directe est `/admin/studio-paco`. Le site et les comptes élèves restent indépendants de cette extension. Seul le [scénario Make 9240027](https://eu1.make.com/1026124/scenarios/9240027) peut déclencher une diffusion. La base neuve suspend les envois.

## Essayer sur une machine locale

1. Installer Node 24, pnpm 11.25, Docker et FFmpeg 7. Exécuter `pnpm install --frozen-lockfile`. Suivre [Supabase local](local.md) jusqu’au contrôle des services. Pour une base locale existante, exécuter `supabase migration up --local`. Ne pas réinitialiser la base. Garder les variables Auth de la pile locale dans le fichier privé `.env.local`.
2. Pour une simple importation, le kit et les clés de génération sont facultatifs. Pour générer, décompresser le kit en dehors du dépôt, garder ses licences et suivre le [guide du moteur](studio-engine.md). Exécuter les deux contrôles ci-dessous depuis le dossier contenant `kit/` et `integration/`.

   ```sh
   python3 kit/verifier.py --decoder
   node --test integration/verifier-contrat.mjs
   ```

3. Lancer le serveur depuis le dépôt. Utiliser les mêmes paramètres de diffusion et de rendu sur le serveur et le worker. Le chemin du kit est absolu. La pile locale par défaut utilise un stockage privé sur disque partagé par les deux processus.

   ```sh
   export PACO_PUBLISH_ENABLED=false PACO_TIKTOK_ENABLED=false
   export PACO_RENDER_OFFLINE=true
   export PACO_KIT_DIR=/chemin/prive/Studio-Paco/kit
   pnpm build
   pnpm start --hostname 127.0.0.1
   ```

4. Sur `http://127.0.0.1:3000/inscription`, créer un compte de test et confirmer l’adresse depuis Mailpit sur le port 54324 dans le même navigateur. Relever son UUID Auth en local. Avec la pile CLI par défaut et un client PostgreSQL, la requête suivante identifie le compte fictif choisi.

   ```sh
   psql -h 127.0.0.1 -p 54322 -U postgres -d postgres \
     -c "select id from auth.users where email='studio-test@example.com'"
   ```

5. Depuis un deuxième terminal, appliquer les mêmes exports et lancer les commandes suivantes en remplaçant le paramètre UUID. L’amorçage ne fonctionne que pour un utilisateur existant en l’absence d’administrateur. Pour les accès suivants, un administrateur choisit le rôle d’une autre personne dans **Réglages**. Aucun inscrit n’obtient de rôle automatiquement.

   ```sh
   pnpm studio:admin --bootstrap <UUID>
   pnpm studio:worker
   ```

6. Ouvrir `http://127.0.0.1:3000/admin/studio-paco`. Un visiteur rejoint la connexion. Un élève sans rôle reçoit une page introuvable et les API du Studio refusent son accès. L’éditeur prépare les brouillons. L’administrateur valide, programme et gère la diffusion. Pour traiter une tâche vidéo au maximum puis sortir, utiliser `pnpm studio:worker --once`.

## Retrouver la semaine et la vidéothèque

**Ma semaine** est la page d’entrée. La préparation, l’accès des élèves aux nouvelles vidéos, les rappels et la diffusion ont chacun leur propre interrupteur. Lire [Automatisation et vidéothèque](studio-automatisation.md) avant de les activer. La préparation du vendredi et le lancement unique du lot des 30 se font sur le service vidéo séparé. Aucun rendu long n’est exécuté par Vercel.

## Préparer une semaine manuellement

- Cliquer sur **Préparer la semaine**, choisir les sujets puis ajuster chaque plan. L’option **Importer un MP4** conserve l’original et crée une copie vérifiée par le worker. Pour les sources, les droits, la régénération partielle et le CSV des statistiques, voir [Préparation des textes et statistiques](studio-editorial.md).
- Contrôler la scène, l’indice, la réponse, les sources et l’export avec le son. Vérifier les textes Instagram, Facebook et YouTube et les déclarations de public et de contenu synthétique. Approuver les versions relues. La restauration crée une nouvelle version. Une modification nécessite une nouvelle validation.
- Choisir une date libre. Un seul épisode peut partir chaque jour à 18 h de Paris. Les premiers départs figent le lot. Un jour vide reste vide. La page Diffusion distingue les résultats de chaque réseau. Vérifier un résultat inconnu chez le diffuseur avant tout réarmement.
- Pour tester la planification, utiliser un MP4 personnel autorisé sur la pile locale avec diffusion coupée. Les rendus qui portent la mention « TEST LOCAL » servent à vérifier le montage et ne sont pas publiables.

## Préparer une prévisualisation hébergée

Utiliser un projet Supabase de test isolé, sans données élèves réelles, avec Storage actif avant la migration. Définir les cinq paramètres Auth du [README](../README.md) pour ce projet, notamment `SUPABASE_ENV=preview`, l’origine HTTPS de la preview dans `APP_URL` et la référence exacte dans `SUPABASE_PREVIEW_PROJECT_REF`. Laisser `PACO_PUBLISH_ENABLED=false`, `PACO_TIKTOK_ENABLED=false` et les simulations locales coupées. La préparation manuelle et l’import restent disponibles sans appeler les fournisseurs de génération.

La [migration additive](../supabase/migrations/20261216000100_studio.sql) crée 22 tables sous RLS dans le schéma privé `studio` et trois rôles techniques. Le seul rattachement d’identité est l’UUID Auth du membre. Ne pas exposer ce schéma via PostgREST. Si Storage est installé, la migration crée les buckets privés `paco-imports` et `paco-exports` et restreint les accès directs. Contrôler les politiques et la limite globale du forfait. Une limite inférieure aux 95 Mo du Studio réduit la taille acceptée. Ne pas changer de forfait automatiquement.

| Processus | Variable de connexion serveur | Rôle PostgreSQL |
| --- | --- | --- |
| Administration Next.js | `PACO_DATABASE_URL` | `paco_admin` |
| Routes Make dans Next.js | `PACO_MAKE_DATABASE_URL` | `paco_make` |
| Worker distinct | `PACO_WORKER_DATABASE_URL` | `paco_worker` |

Les rôles neufs sont créés en `NOLOGIN`. En local, le serveur utilise le cluster CLI et réduit les privilèges dans chaque transaction. Pour un hébergement autorisé, l’opérateur de la base doit activer `LOGIN` pour chaque rôle requis et définir trois mots de passe distincts avec les outils sécurisés du projet, par exemple la commande interactive `\password` de psql. Ne pas accorder de privilèges généraux. Utiliser les URL PostgreSQL TLS du même projet, avec le mot de passe encodé pour l’URL, le rôle comme utilisateur, l’hôte `db.<ref>.supabase.co`, le port 5432 et la base `postgres`. Pour le pooler Supabase, utiliser `<rôle>.<ref>` et son hôte officiel. Si nécessaire, fournir le certificat racine dans `PACO_DB_CA`. Conserver les secrets dans le gestionnaire de chaque service, jamais dans le client, le dépôt ou Make.

## Mise en service et retour arrière

1. Après validation de la preview et autorisation, reproduire l’installation dans le projet Mon Mono dédié à la production, avec `SUPABASE_ENV=production`, `APP_URL=https://www.monmono.app` et les clés du bon projet. Vérifier les migrations déjà en place avant d’appliquer la migration manquante. Les comptes élèves existants n’exigent aucune réinstallation. Vérifier la connexion, les permissions et un aller-retour du stockage privé. Pour les confirmations envoyées aux élèves extérieurs à l’équipe Supabase, configurer un fournisseur SMTP et un domaine d’envoi vérifié.
2. Déployer le [worker](studio-worker.md) hors des requêtes Vercel. Définir `NODE_ENV=production` et `PACO_WORKER_ENV=production` sur ce service de production uniquement. Monter le kit privé en lecture seule. La page Réglages reflète les paramètres visibles par Next.js. Pour un worker séparé, vérifier le montage et la santé directement sur ce service. Fixer les budgets et les droits avant toute génération payante. `PACO_RETENTION_DAYS` indique l’objectif de conservation. La purge des versions validées est manuelle.
3. Suivre la [procédure Make](studio-make.md). Contrôler les trois POST sur `www.monmono.app` sans redirection, la clé dédiée du module 3, puis les valeurs de `3.data` en précontrôle avec toute diffusion coupée. N’activer le scénario existant qu’après validation des comptes, du premier fichier réel et des contrôles. Surveiller les trois reçus au prochain 18 h. L’[option TikTok](studio-tiktok.md) reste indépendante et exige une confirmation par vidéo. Ne créer aucune seconde planification.
4. En cas d’incident, suspendre les départs côté Studio et serveur, mettre Make en pause et rapprocher les opérations en cours. Conserver les preuves, les reçus et les fichiers. Arrêter le worker après traitement des tâches engagées. Revenir au déploiement précédent. Si la base doit aussi être isolée, un opérateur habilité peut exécuter le [repli SQL](../supabase/rollback/20261216000100_studio.sql) après sauvegarde. Il refuse les opérations en cours, retire les accès, révoque les consentements TikTok, efface les états OAuth temporaires et renomme le schéma en `studio_hold_20261216000100`. Il conserve l’historique et les buckets. La [restauration](../supabase/rollback/restore_studio.sql) remet le schéma en place, diffusion suspendue. Refaire les contrôles et les consentements avant reprise. Ne pas rejouer la migration initiale du Studio.

## Vérification reproductible

Avec Supabase CLI local, un compte PostgreSQL local autorisé à créer des bases temporaires, FFmpeg et Chromium installés, exécuter `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm integration` et `pnpm build`. Démarrer le serveur compilé sur le port 3000 puis exécuter `pnpm e2e` dans un second terminal avec le port 3218 libre. Les tests Studio créent des bases isolées sur le cluster local. Les essais navigateur utilisent des comptes de test temporaires. Les fournisseurs sociaux et la synthèse payante ne sont pas sollicités. Les contrôles de rendu des deux épisodes sont décrits dans le [guide du moteur](studio-engine.md).
