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

### Conteneur

Construire depuis la racine du dépôt. Le fichier `worker/Dockerfile.dockerignore` limite le contexte aux dépendances et aux sources requises. Le kit, le cache et le fichier de configuration restent externes.

```sh
docker build -f worker/Dockerfile -t monmono-paco-worker .
docker run --init --rm --name paco-worker \
  --env-file /chemin/prive/paco-worker.env \
  --mount type=bind,src=/chemin/prive/Studio-Paco/kit,dst=/mnt/kit,readonly \
  --mount type=volume,src=paco-voice-cache,dst=/var/cache/paco \
  monmono-paco-worker
```

Prévoir un service de fond persistant, sans port entrant, avec reprise automatique et accès réseau limité aux fournisseurs approuvés. Le compte non privilégié `node` doit pouvoir lire le kit et écrire dans le cache et le répertoire temporaire. Limiter mémoire, CPU, nombre de processus et stockage temporaire. Pour les essais avec Supabase CLI sur la machine hôte, préférer le démarrage Node local car l’adresse de boucle locale est propre à chaque conteneur.

## Exploitation et reprise

Le worker utilise un bail de 90 secondes renouvelé toutes les 5 secondes. Un verrou expiré est repris avec un nouveau jeton, au plus trois essais en tout. Le jeton précédent ne peut plus finaliser. Les erreurs définitives de format, configuration ou doublon exigent une correction. Le traitement d’une tâche est limité à 30 minutes. Une annulation invalide le bail. Un arrêt SIGTERM interrompt la tâche, qui redevient disponible après expiration du bail.

Le contrôle adapte `controle/paco-video.mjs` en mode asynchrone. Limites initiales de 3 à 90 secondes, vidéo 9:16 sans rotation (270 à 2160 px de large), une piste vidéo et une piste audio synchronisées. La copie finale est entièrement décodée et contrôlée en 1080 × 1920, H.264 progressif, pixels carrés, 30 images/s, GOP fermés et débit glissant sur 30 paquets limité à 5 Mbit/s. Audio AAC-LC stéréo 48 kHz ciblant 128 kbit/s, moyenne acceptée de 115,2 à 128 kbit/s comme dans le kit. MP4 non fragmenté, faststart sans liste de montage. Décalages tolérés inférieurs à 2 ms au départ et au plus 34 ms à la fin.

Les originaux restent séparés des copies de diffusion. Les dossiers de travail sont supprimés à la fin de chaque tâche. Après arrêt brutal, purger les résidus de la zone temporaire du conteneur arrêté. Les transferts incomplets sans référence en base sont rapprochés après dix minutes pour les tâches terminées. Fixer la conservation des originaux, des exports et du cache selon les droits et les besoins de reprise. Aucune purge automatique des versions validées. Contrôler les événements techniques et les échecs depuis le Studio et superviser le processus indépendamment. Ne jamais journaliser de lien signé, de jeton ou de contenu privé.

```sh
pnpm exec tsx --test tests/studio-worker.test.ts
pnpm exec tsx --env-file=.env.local --test tests/studio-worker.integration.ts
```

La deuxième commande exige le cluster local et crée des bases temporaires isolées. Les contrôles vidéo nécessitent FFmpeg et sont marqués ignorés s’il est absent.
