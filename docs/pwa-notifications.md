# Installer Mon Mono et activer les rappels

L’installation et le suivi fonctionnent sans clé de notification. Le mode par défaut est `off`. Le serveur ne sollicite ni modèle, ni compte social, ni crédit élève. Les confirmations du fournisseur indiquent une acceptation technique. Le système de l’appareil décide quand afficher le message. Aucun accusé de lecture ou suivi marketing n’est ajouté.

## 1. Configurer un environnement distinct

1. Vérifier la branche et les variables [Auth](auth.md), l’origine `APP_URL` exacte, la référence Supabase isolée, les cookies et les autorisations de l’hébergeur. En production, la seule origine de l’élève est `https://www.monmono.app`. Contrôler que la navigation publique depuis l’apex y mène avec `curl -sSI https://monmono.app/`. Le scénario Make a ses propres exigences de routage. Ne modifier ni DNS ni authentification pour ce contrôle.
2. Garder `PACO_PUSH_MODE=off`. Avec Node 24, exécuter `pnpm install --frozen-lockfile` puis, uniquement quand des clés sont nécessaires, `node scripts/push-keys.mjs` sur un poste privé. Le script écrit un nouveau fichier temporaire privé et affiche uniquement son chemin. Transférer ses trois valeurs dans le gestionnaire de secrets puis retirer le fichier temporaire. Répéter séparément pour chaque environnement.
3. Définir `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (adresse de contact réelle en `mailto:` ou origine HTTPS), `PACO_PUSH_CRON_SECRET` et, en test, `PACO_PUSH_TEST_USER_IDS` (UUID des comptes de test autorisés, séparés par des virgules). La seule clé remise au navigateur est la clé publique. Aucune valeur privée dans les variables `NEXT_PUBLIC_*`, journaux, captures ou commandes partagées. Exclure les corps HTTP, chemins d’abonnement, clés et en-têtes sensibles des traces et outils d’observation.
4. Le protocole est Web Push chiffré AES128GCM signé avec VAPID via `web-push`. Les abonnements persistés sont chiffrés en AES-256-GCM sous une clé dérivée par HKDF propre au compte et à l’installation. Le serveur limite les destinations HTTPS à FCM, Mozilla Push et Web Push Apple et interdit les redirections. Un navigateur utilisant un autre relais devra attendre la vérification de son origine et de son chemin.

## 2. Appliquer et tester les migrations

Sur une base locale ou de preview dédiée, suivre [la procédure des migrations](database.md). Appliquer dans l’ordre les migrations du compte et de l’entraînement puis `20261216000600_push.sql`, `20261216000610_push_lifecycle.sql` et `20261216000630_push_accounts.sql`. Les migrations n’activent aucun ordonnanceur. Laisser le schéma `paco_push` hors de la Data API. Les RPC publiques `push_*` ont un chemin de recherche vide, une exécution réservée au service, et ne délèguent pas l’identité à l’élève. Les choix ne changent aucune révision du profil. Installer la migration de progression vidéo avant la dernière migration des rappels pour que la première réponse à une vidéo compte comme une activité. Reprendre la lecture ne change pas la date d’activité.

```sh
supabase migration up --local
pnpm exec tsx --test tests/push-provider.test.ts tests/push-rules.test.ts
pnpm exec tsx --env-file=.env.local --test tests/push-delivery.integration.ts
pnpm lint
pnpm typecheck
pnpm build
pnpm start --hostname 127.0.0.1
```

Dans un autre terminal, exécuter `pnpm exec playwright test e2e/pwa.spec.ts e2e/push-api.spec.ts`. Suivre [le guide d’installation et les contrôles sur appareils](pwa-install.md). Le test PostgreSQL crée une base aléatoire sur le cluster local, intercepte les appels RPC vers cette base et remplace le transport externe après chiffrement. Il ne faut fournir aucune clé de production. Vérifier aussi `pnpm test`, `pnpm integration` et `pnpm e2e`.

## 3. Simuler puis essayer sur comptes autorisés

- En `dry-run`, effectuer un POST interne sur `/api/push/dispatch` avec le secret de cet environnement en en-tête `Authorization` de type Bearer et un JSON vide `{}`. Ne transmettre aucun paramètre de compte. Les compteurs `would_send_*` évaluent les profils déjà inscrits qui sont dans leur créneau. Sur une installation neuve, la simulation locale ci-dessus fournit les données fictives. Aucun appel au fournisseur, aucun bail ni réservation de notification, y compris via « Recevoir un test ».
- Avec autorisation, passer à `test` dans le projet de preview indépendant ou en local, avec uniquement des comptes fictifs désignés. Sur chaque appareil autorisé, choisir les sujets et l’heure, activer explicitement et demander un test. Le test vise seulement cette installation et est limité à un essai par deux minutes. Le dernier appareil activé devient principal pour les rappels automatiques. Une simple ouverture ne le change pas.
- La veille d’un examen, prévoir aussi une leçon et un défi le même jour. Deux appels concurrents pendant le créneau doivent choisir uniquement l’examen. Vérifier le retour depuis la notification avec et sans session, la protection contre un autre compte, la suppression d’une date, le retrait de permission système et la déconnexion. Un téléphone déjà destinataire peut encore afficher un message accepté avant le retrait.
- Sur un appareil partagé, se reconnecter au même compte après expiration de session conserve l’abonnement. Si un autre compte se connecte par mot de passe ou par lien, le serveur révoque l’abonnement de cet appareil dès la connexion, même avant l’accueil et sans JavaScript. En cas d’indisponibilité persistante de la base, le cookie d’installation est conservé pour permettre une nouvelle tentative au prochain contrôle. Des rappels peuvent encore être envoyés dans cet intervalle.
- En `off`, sans paire de clés correcte ou sans autorisation de test, aucune nouvelle souscription ni envoi. Le retrait reste disponible. Après rotation VAPID, l’ancienne inscription est révoquée au contrôle de clé. Suspendre d’abord l’ordonnanceur, installer une nouvelle paire dédiée à l’environnement et demander une nouvelle activation explicite. Pour changer le secret de la tâche, remplacer simultanément la valeur côté serveur et dans Vault, puis vérifier un POST authentifié.

## 4. Un seul ordonnanceur

Le forfait Vercel du projet doit être vérifié avant toute décision. [Hobby limite les tâches à un passage quotidien](https://vercel.com/docs/cron-jobs/usage-and-pricing). Aucun cron Vercel n’est ajouté. Le chemin livré utilise [Supabase Cron, pg_net](https://supabase.com/docs/guides/functions/schedule-functions) et [Vault](https://supabase.com/docs/guides/database/vault). Le script [push-cron.sql](../supabase/push-cron.sql) est une action d’exploitation séparée. Ne pas l’appliquer sans autorisation.

1. Activer les extensions requises sur l’environnement autorisé. Vérifier et restreindre les droits de lecture de Vault, des tables de file et des traces d’exécution, notamment `net.http_request_queue`. Le secret y passe déchiffré en attendant la requête.
2. Créer dans Vault les entrées `monmono_push_url` avec l’URL complète HTTPS de la route et `monmono_push_secret` avec la valeur du secret d’ordonnancement. Vérifier le domaine du projet isolé dans la liste autorisée du script et le POST HTTPS sans redirection. Une preview protégée ou une autre origine exigent une configuration d’accès autorisée avant planification.
3. Vérifier que ni Vercel ni une autre tâche ne sollicite cette route. Exécuter le script sous un seul propriétaire. Le nom stable met à jour la même tâche. Contrôler `select jobid,active,schedule from cron.job where jobname='monmono-push'` puis `select checked_at,mode,counters from paco_push.health`. Attendre un passage chaque quart d’heure et vérifier le code HTTP. Une exécution de pg_net seule ne confirme aucune acceptation.
4. Si un forfait Vercel compatible est retenu ultérieurement, arrêter d’abord cette tâche. Vercel Cron appelle en GET avec CRON_SECRET. Avant remplacement, adapter explicitement la route authentifiée et son secret à ce contrat et valider à nouveau les tests. Ne jamais activer les deux mécanismes.

## 5. Production future et surveillance

Le mode `live` est réservé au déploiement Vercel de production sur l’origine canonique. N’activer qu’après validation des usages, des durées, des appareils et autorisation. Installer les variables distinctes et les migrations, vérifier les droits SQL et l’origine puis valider le diagnostic en simulation avant d’ouvrir les inscriptions. Le test sur compte désigné appartient exclusivement à l’environnement isolé.

L’heure de rappel est locale, entre 8 h et 20 h 30 par quarts d’heure. Si la vidéothèque est indisponible, les autres sujets restent évalués. Le calcul du défi reste à Paris. Les créneaux expirent après 30 minutes. Une activité réelle dans les 15 dernières minutes retarde l’évaluation. La sélection suit l’ordre examen, débrief, progression, nouvelle vidéo, reprise puis défi. La vidéo exige une publication pédagogique récente, encore accessible et non consultée, postérieure à l’activation. Les vidéos de présentation, la correction du cycliste et les exports sociaux ne sont pas des nouveautés.

Chaque appel prend au plus 40 comptes dus, huit traitements simultanés. Dimensionner le service et surveiller la profondeur de file avant ouverture. Aucun rattrapage hors créneau. Les index uniques protègent le compte, le jour local et l’événement. Une garde de 20 heures empêche les envois rapprochés lors d’un changement de fuseau. Un bail de 90 secondes protège une réservation récupérable. Dès `sending`, une interruption devient `unknown`, sans nouvel essai. Les réponses 404/410 invalident l’installation. Les erreurs d’authentification suspendent l’abonnement concerné. Sur refus temporaire 429 ou 5xx pris en charge, le premier essai et deux reprises au maximum respectent Retry-After et l’expiration. Le TTL est borné à cinq minutes et au temps restant. Vérifier les motifs `gone`, `auth`, `rotation`, `transport`, `transient` et `throttled`. La purge des journaux et installations révoquées après 30 jours s’exécute lors des traitements actifs. L’empreinte d’un événement transmis ou incertain reste pour éviter de le réarmer. La suppression du compte supprime aussi ces marqueurs.

## Arrêt et repli

Passer immédiatement à `off` et redéployer, désactiver la tâche avec `select cron.unschedule('monmono-push')`, révoquer son secret et vérifier que le dernier diagnostic ne progresse plus. Une requête déjà transmise ne peut pas être rappelée. En arrêt prolongé, maintenir la purge des journaux selon [le guide de confidentialité](privacy.md). Conserver le schéma et les preuves, revenir à la dernière version compatible et corriger par migration additive. Ne pas réinitialiser les profils, les sessions ou les leçons. Pour retirer le service worker, suivre [la procédure dédiée](pwa-install.md), en conservant les autres données locales des élèves.
