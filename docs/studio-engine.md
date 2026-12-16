# Moteur des épisodes

Le [worker](./studio-worker.md) appelle `renderEpisode` dans `worker/engine/index.ts`. Cette fonction accepte une rubrique et le contenu d’une version, un répertoire temporaire privé neuf, un signal d’annulation, le choix explicite `offline`, un rappel de progression et un rappel de réservation du coût. Elle rend un MP4 intermédiaire, une miniature JPEG, des sous-titres SRT et VTT et un relevé des plans. Le worker passe ensuite le MP4 au normaliseur et au contrôle technique. Seul l’export contrôlé est destiné au lecteur.

## Reproduire les démonstrations privées

Installer les dépendances avec pnpm et les outils du [worker](./studio-worker.md). En l’absence de la bibliothèque système eSpeak NG, une autre installation locale possible est un environnement virtuel Python contenant Pillow, NumPy et `espeakng-loader==0.2.4`. Fixer `PACO_PYTHON` au chemin absolu de son interpréteur. La commande suivante s’exécute depuis le dépôt dans un terminal local. Choisir un répertoire de sortie neuf hors du dépôt.

```sh
export PACO_KIT_DIR=/chemin/prive/Studio-Paco/kit
export SUPABASE_ENV=local PACO_PUBLISH_ENABLED=false PACO_TIKTOK_ENABLED=false
export OUTPUT_DIR="$(mktemp -d)"
pnpm exec tsx --test tests/studio-engine.test.ts
pnpm exec tsx worker/engine/examples.ts "$OUTPUT_DIR"
pnpm exec tsx tests/studio-engine.verify.ts "$OUTPUT_DIR"
```

Le script fabrique un Défi sur le ballon et un Chiffre sur l’épreuve pratique. Il ne se connecte ni à la base ni à un fournisseur. La narration française d’essai vient d’eSpeak NG. La signature conserve la voix du fichier officiel. Chaque démonstration porte un bandeau de test et le commentaire MP4 `PACO_TEST_ONLY`. Ces vidéos sont exclues de la diffusion. Le contrôle automatisé vérifie notamment les deux pistes, le nombre d’images, les repères vocaux, le délai de réflexion et la présence unique du site dans les deux fichiers de sous-titres. Examiner aussi les mouvements de la bouche, les gestes, les indices et les accents à vitesse normale et image par image. Vérifier le son sur téléphone avec la vraie voix avant validation.

## Paramètres de montage

- Pour le Défi, sélectionner l’un des quatre plans de `lib/studio/planning.ts` ou donner son nom exact, Ballon, Angle mort, Passage piéton ou Stop. Le moteur dessine la chaussée et les trajectoires. Le plan est rejoué avec l’indice entouré. Les indications libres de mise en scène restent des notes de travail.
- Donner la question, la réponse et l’explication. Dans une transcription explicite, reprendre ces répliques à l’identique, inclure « Minute, je balise ! » juste après la question du Défi et finir par une question au spectateur. Ne pas écrire la signature. Laisser le champ des sous-titres vide pour les produire depuis les prises, ou fournir le texte de la transcription. Une réplique accepte 180 caractères, le montage 24 prises et 1 500 caractères au total. Privilégier des phrases courtes.
- À l’examen, Paco présente la question et la réponse. Le rappel utilise la première référence renseignée. Pour Le Chiffre, écrire la valeur en chiffres en premier dans la réponse. Le cartouche reprend l’article, l’année de consultation et le contexte de la première source. Préciser le périmètre et la période de validité dans le texte. Les vérifications réglementaires et la revue restent nécessaires.
- La miniature reprend la question ou le titre court saisi dans le champ dédié. La musique du kit est abaissée sous les voix. Écrire « sans musique » pour couper ce fond, hors signature.

## Voix, synchronisation et isolation

La voix de production est **Mon Mono - Paco**. Le worker contrôle `ELEVENLABS_VOICE_ID=2obo5BDZJao0uNveDo1G`, exige `ELEVENLABS_API_KEY` et appelle le modèle français `eleven_multilingual_v2` avec horodatage. L’absence de clé, de budget, d’alignement exploitable ou de quota interrompt le rendu. Le cache privé `PACO_CACHE_DIR` contient les prises et leurs repères. Sa clé SHA-256 couvre la phrase, la voix, le modèle, les options, le format et la version du kit. Modifier un plan seul réutilise donc les voix. Sans volume de cache, les prises sont temporaires. Les tests simulent les réponses du fournisseur, y compris le refus de quota.

Le moteur vérifie l’empreinte du manifeste et les fichiers du kit privé. Le seul code compilé du kit est le module facial dont les octets sont vérifiés séparément. Les scripts de montage historiques et les prises de référence ne sont pas exécutés ou intégrés. Les secrets Node ne sont pas transmis à Python. Monter les sources privées en lecture seule et vérifier leurs licences.

Le son travaille à 48 kHz, soit 1 600 échantillons par image à 30 images/s. La fin de la question du Défi est alignée sur une image par un ajustement initial de moins d’une image. Les 192 000 échantillons suivants gardent la scène visible avec le compte à rebours. La réaction commence juste après. Les repères phonétiques de test ou les caractères horodatés du fournisseur pilotent les lèvres. Les gestes suivent le temps local de chaque prise. Les 138 images et le son de `Mon-Mono-Outro-v2.mp4` sont ajoutés une seule fois après la relance. La durée totale varie avec la voix et le script.
