# Worker de Studio Paco

Le serveur Next.js valide la session, réserve un chemin et inscrit les tâches dans PostgreSQL. Le processus Node séparé traite un média à la fois, puis les autres tâches disponibles. Il rapproche aussi les reçus Make chaque minute, sans réserver ni transmettre de vidéo aux trois réseaux. La branche TikTok traite uniquement les ordres authentifiés de Make quand tous les contrôles sont actifs. Conserver `PACO_PUBLISH_ENABLED=false`, `PACO_TIKTOK_ENABLED=false` et le scénario en pause pendant les essais.

## Démarrage local

Installer le projet, démarrer Supabase et appliquer les migrations comme indiqué dans le README. Installer FFmpeg 7 avec FFprobe, libx264 et le filtre binaire noise. Pour le rendu uniquement, ajouter Python 3, Pillow, NumPy et g++. Le mode de démonstration local nécessite aussi libespeak-ng1 et espeak-ng-data. Choisir au besoin l’interpréteur avec `PACO_PYTHON`. Depuis la racine du dépôt, ces commandes démarrent un worker de démonstration.

```sh
export PACO_KIT_DIR=/chemin/prive/Studio-Paco/kit
export PACO_RENDER_OFFLINE=true
export PACO_PUBLISH_ENABLED=false PACO_TIKTOK_ENABLED=false
pnpm studio:worker
```

Le script charge `.env.local` si présent. Pour traiter au plus une tâche vidéo, ajouter `--once`. L’absence du kit laisse le circuit import disponible. Pour le rendu, monter le kit vérifié, avec son manifeste et les licences, hors de Git et de tout répertoire servi. Les rendus hors ligne sont marqués « TEST LOCAL », sans substituer une voix de simulation en cas de panne du service réel.

Le stockage sur disque est réservé à `SUPABASE_ENV=local` hors Vercel. Il utilise un répertoire privé temporaire par utilisateur système. Pour conserver les données locales entre les redémarrages, configurer dans Next et dans le worker le même `PACO_LOCAL_STORAGE_DIR` absolu hors du dépôt, accessible au seul propriétaire (mode 0700 sous Linux). La signature utilise `PACO_LOCAL_STORAGE_KEY` d’au moins 32 octets, ou à défaut la clé serveur Supabase locale dans un contexte HMAC propre au Studio. Les URL locales demandent aussi une session studio vérifiée. Le lien PUT local est valable 15 minutes et toute réécriture échoue.

## Production contrôlée

- Dans chaque environnement hébergé, utiliser le projet Supabase Mon Mono correspondant, deux buckets **privés** `paco-imports` et `paco-exports`, et les politiques de la migration Studio. Les créer après activation de Storage. Si la migration a été appliquée avant Storage, appliquer explicitement son bloc Storage après avoir vérifié les buckets et politiques existants. Vérifier la limite globale du projet, qui doit autoriser 95 000 000 octets, et les limites des buckets. L’import admet uniquement `video/mp4`, l’export admet aussi `image/jpeg`. Ne jamais rendre publics les objets. Pour éprouver cet adaptateur avec une pile locale disposant de Storage, définir `PACO_STORAGE=supabase`.
- Stocker les secrets exclusivement dans le gestionnaire du service. Le worker exige les paramètres Auth Supabase du même environnement, dont l’origine HTTPS, la référence du projet de preview si nécessaire, la clé serveur du projet et `PACO_WORKER_DATABASE_URL` du rôle restreint `paco_worker`. En poste local, la base est celle de la CLI. Les clés des autres rôles SQL et la clé Make ne sont pas nécessaires au worker.
- Choisir explicitement le même mode dans le Studio et le worker. Pour une génération vocale autorisée, fixer `PACO_RENDER_OFFLINE=false` et vérifier `ELEVENLABS_VOICE_ID`, les droits et la clé du fournisseur. Configurer `PACO_COST_PER_CHARACTER` en euros, `PACO_DAILY_BUDGET` et `PACO_MONTHLY_BUDGET` en euros strictement positifs. Le worker réserve le coût estimé de chaque nouvelle prise sous verrou SQL, avant l’appel. Un échec ambigu reste compté par prudence. Le jour et le mois suivent Europe/Paris. Ces plafonds concernent la voix. Contrôler séparément les coûts éditoriaux et la facturation réelle. Définir `PACO_CACHE_DIR` sur un volume privé persistant pour réutiliser les prises inchangées.
- Vérifier les droits de la musique et des pistes, l’intelligibilité sur téléphone et l’accord entre voix, image, légendes et sources. Un fichier techniquement conforme requiert toujours une validation humaine. Les empreintes SHA-256, des signatures visuelles du cycliste, le marquage MP4 et la détection du bandeau de test écartent les médias connus de la file réelle. Ces contrôles ne permettent pas de reconnaître toutes les modifications arbitraires. Ne jamais valider de fixture, d’exemple ou de média d’origine incertaine.

### Conteneur persistant

Construire depuis la racine du dépôt avec Docker et Compose 2.30 ou ultérieur. Le fichier `worker/Dockerfile.dockerignore` limite le contexte aux dépendances et aux sources requises. Le kit, le cache et le fichier de configuration restent externes. Placer les valeurs brutes du gestionnaire de secrets dans un fichier privé du service, une par ligne sans guillemets, mode 0600. Pour la production autorisée seulement, définir `PACO_WORKER_ENV=production`. En preview, utiliser ses propres accès et laisser les fournisseurs désactivés.

```sh
export PACO_IMAGE_TAG="$(git rev-parse --short HEAD)"
export PACO_HOST_KIT=/chemin/prive/Studio-Paco/kit
export PACO_WORKER_FILE=/chemin/prive/paco-worker.env
docker compose -f worker/compose.yaml config --quiet
docker compose -f worker/compose.yaml build
docker compose -f worker/compose.yaml up -d --no-build
docker compose -f worker/compose.yaml ps
```

Pour la vidéothèque, monter également les poses Paco-v2 en lecture seule. Définir `PACO_HOST_KIT_V2` avec le chemin absolu du dossier contenant `empreintes.json`. Ajouter `-f worker/compose.library.yaml` immédiatement après `-f worker/compose.yaml` dans les commandes de démarrage et de gestion. En son absence, le diagnostic avertit du manque des poses. L'import MP4 reste indépendant.

Éviter d'imprimer la configuration résolue qui contient les secrets. Le processus sous le compte `node` lit le kit en montage privé, écrit dans un volume persistant pour les prises et dispose d'un répertoire de travail temporaire. Vérifier ses droits d'accès sur l'hôte. Le conteneur ne publie aucun port. Le service redémarre automatiquement après arrêt inattendu. Le contrôle Docker signale une absence de passage réussi en base depuis trois minutes. Une alerte de santé ne provoque pas de redémarrage automatique. Prévoir une alerte externe. Limiter les sorties réseau aux services requis. Pour les essais avec Supabase CLI sur la machine hôte, préférer le démarrage Node local car l’adresse de boucle locale est propre à chaque conteneur.

### Diagnostic et activation progressive

1. Installer les migrations additives sur une base isolée avant le nouveau worker. Laisser préparation, courriel et diffusion désactivés. Vérifier la connexion restreinte, le dernier passage horodaté dans Réglages, l'intégrité de chaque fichier du kit et le contrôle des buckets. Une connexion locale sous `SET LOCAL ROLE paco_worker` valide les privilèges mais ne teste pas le droit LOGIN de l’hébergement. Le dernier succès reste visible après une panne. Une absence de données signifie « Non vérifié ». Un processus arrêté ne peut plus enregistrer d'erreur, surveiller également le dernier passage.
2. Configurer l’accès direct à OpenAI `gpt-6.3-astra` avec `PACO_OPENAI_API_KEY` et `PACO_OPENAI_ORG_ID`. Confirmer le solde de l’organisation avant tout appel. Fixer `PACO_OPENAI_INCLUDED_USD` au plafond cumulé de crédits inclus autorisé pour le projet et `PACO_OPENAI_INCLUDED_UNTIL` à sa date limite UTC exclusive au format AAAA-MM-JJ. Ce plafond inclut les réservations déjà inscrites, toutes périodes confondues. Le reste estimé ne tient pas compte des dépenses réalisées hors Studio. Réconcilier régulièrement avec le fournisseur. En cas de doute, suspendre les générations. Renseigner les limites cumulées de texte et de recherche `PACO_OPENAI_DAILY_USD`, `PACO_OPENAI_MONTHLY_USD` en dollars et le plafond mensuel `PACO_ELEVENLABS_CHARACTER_LIMIT` en caractères. Pour sept épisodes sans reprise, prévoir 21 appels Astra, 7 recherches et au plus 10 500 caractères de voix avant réutilisation des prises. Renseigner les plafonds journaliers et mensuels `PACO_ASTRA_DAILY_BUDGET`, `PACO_ASTRA_MONTHLY_BUDGET`, `PACO_SEARCH_DAILY_BUDGET`, `PACO_SEARCH_MONTHLY_BUDGET` en appels. Contrôler les prix des fournisseurs et le coût par caractère avant d’autoriser le moindre appel. En production autorisée seulement, `PACO_PROVIDER_CHECKS=true` permet des lectures de métadonnées au démarrage puis toutes les heures pour Astra et ElevenLabs. L'accès au catalogue ne garantit ni la recherche, ni la sortie structurée, ni la synthèse. Contrôler le premier traitement autorisé.
3. Activer la préparation seule dans les Réglages. Le vendredi à 9 h de Paris par défaut, le service prépare les jours libres de la semaine suivante. Un redémarrage durant le week-end conserve les versions et les travaux. Le dimanche à 10 h par défaut, le contrôle du fichier et de son empreinte précède le récapitulatif privé dans le Studio. Un fichier inaccessible reste signalé. Aucune approbation automatique.
4. Si l'envoi externe est autorisé, renseigner sur le worker de production `PACO_REMINDER_ADMIN_ID` avec l'UUID Auth de l'administrateur choisi, `PACO_RESEND_KEY` avec une clé d'envoi dédiée au domaine vérifié et `PACO_REMINDER_FROM` avec une adresse de ce domaine Mon Mono. Couper le suivi chez Resend. Activer `PACO_EMAIL_ENABLED=true` et le réglage de notification. Le destinataire est l'adresse confirmée du compte administrateur vérifié. Le courriel contient le nombre de vidéos à vérifier, les dates bloquées et un lien de connexion au Studio sans jeton. L'unicité sur le lundi et une clé d'idempotence écartent les doublons. Contrôler les résultats inconnus chez le fournisseur, sans nouvel envoi automatique. Les doubles de test interceptent les messages et aucune adresse n'est enregistrée en base Studio.
5. Conserver la diffusion suspendue jusqu'à autorisation distincte et suivre [la procédure Make](studio-make.md). Pour revenir en arrière, couper la préparation et les notifications, suspendre toute diffusion puis exécuter `docker compose -f worker/compose.yaml stop`. Conserver volumes, historique, reçus et migrations. Réutiliser la précédente valeur de `PACO_IMAGE_TAG` et relancer avec `up -d --no-build` après validation de la compatibilité des tâches en attente.

## Exploitation et reprise

Le worker utilise un bail de 90 secondes renouvelé toutes les 5 secondes. Un verrou expiré est repris avec un nouveau jeton, au plus trois essais en tout. Le jeton précédent ne peut plus finaliser. Les erreurs définitives de format, configuration ou doublon exigent une correction. Le traitement d’une tâche est limité à 30 minutes. Une annulation invalide le bail. Un arrêt SIGTERM interrompt la tâche, qui redevient disponible après expiration du bail.

Le contrôle adapte `controle/paco-video.mjs` en mode asynchrone. Limites initiales de 3 à 90 secondes, vidéo 9:16 sans rotation (270 à 2160 px de large), une piste vidéo et une piste audio synchronisées. La copie finale est entièrement décodée et contrôlée en 1080 × 1920, H.264 progressif, pixels carrés, 30 images/s, GOP fermés et débit glissant sur 30 paquets limité à 5 Mbit/s. Audio AAC-LC stéréo 48 kHz ciblant 128 kbit/s, moyenne acceptée de 115,2 à 128 kbit/s comme dans le kit. MP4 non fragmenté, faststart sans liste de montage. Décalages tolérés inférieurs à 2 ms au départ et au plus 34 ms à la fin.

Les originaux restent séparés des copies de diffusion. Les dossiers de travail sont supprimés à la fin de chaque tâche. Après arrêt brutal, purger les résidus de la zone temporaire du conteneur arrêté. Les transferts incomplets sans référence en base sont rapprochés après dix minutes pour les tâches terminées. Fixer la conservation des originaux, des exports et du cache selon les droits et les besoins de reprise. Aucune purge automatique des versions validées. Contrôler les événements techniques et les échecs depuis le Studio et superviser le processus indépendamment. Ne jamais journaliser de lien signé, de jeton ou de contenu privé.

```sh
pnpm exec tsx --test tests/studio-worker.test.ts tests/studio-health.test.ts
pnpm exec tsx --env-file=.env.local --test tests/studio-worker.integration.ts tests/studio-health.integration.ts
```

La deuxième commande exige le cluster local et crée des bases temporaires isolées. Les contrôles vidéo nécessitent FFmpeg et sont marqués ignorés s’il est absent.
