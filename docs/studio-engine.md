# Moteur des épisodes

Le [worker](./studio-worker.md) appelle `renderEpisode` dans `worker/engine/index.ts`. Cette fonction accepte une rubrique et le contenu d’une version, un répertoire temporaire privé neuf, un signal d’annulation, le choix explicite `offline`, un rappel de progression et un rappel de réservation du coût. Elle rend un MP4 intermédiaire, une miniature JPEG, des sous-titres SRT et VTT et un relevé des plans. Le worker passe ensuite le MP4 au normaliseur et au contrôle technique. Seul l’export contrôlé est destiné au lecteur.

## Reproduire les démonstrations privées

Installer les dépendances avec pnpm et les outils du [worker](./studio-worker.md). En l’absence de la bibliothèque système eSpeak NG, une autre installation locale possible est un environnement virtuel Python contenant Pillow, NumPy et `espeakng-loader==0.2.4`. Fixer `PACO_PYTHON` au chemin absolu de son interpréteur. La commande suivante s’exécute depuis le dépôt dans un terminal local. Choisir un répertoire de sortie neuf hors du dépôt.

```sh
export PACO_KIT_DIR=/chemin/prive/Studio-Paco/kit
export SUPABASE_ENV=local PACO_PUBLISH_ENABLED=false PACO_TIKTOK_ENABLED=false
export OUTPUT_DIR="$(mktemp -d)"
pnpm exec tsx --test tests/studio-engine.test.ts tests/studio-voice.test.ts
pnpm exec tsx worker/engine/examples.ts "$OUTPUT_DIR"
pnpm exec tsx tests/studio-engine.verify.ts "$OUTPUT_DIR"
```

Le script fabrique un Défi sur le ballon et un Chiffre sur l’épreuve pratique. Il ne se connecte ni à la base ni à un fournisseur. La narration française d’essai vient d’eSpeak NG. La signature conserve la voix du fichier officiel. Chaque démonstration porte un bandeau de test et le commentaire MP4 `PACO_TEST_ONLY`. Ces vidéos sont exclues de la diffusion. Le contrôle automatisé vérifie notamment les deux pistes, le nombre d’images, les repères vocaux, le délai de réflexion et la présence unique du site dans les deux fichiers de sous-titres. Examiner aussi les mouvements de la bouche, les gestes, les indices et les accents à vitesse normale et image par image. Vérifier le son sur téléphone avec la vraie voix avant validation.

### Sept vidéos et trente essais pour l’app

Avec les mêmes exports de variables, lancer les vérifications suivantes sur un poste privé. Prévoir plusieurs gigaoctets disponibles. Les commandes de rendu ci-dessous utilisent les textes de simulation, sans demande de synthèse payante ni session administrateur.

```sh
export PACO_RENDER_OFFLINE=true
export WEEK_DIR="$(mktemp -d)" APP_DIR="$(mktemp -d)"
pnpm exec tsx worker/engine/week.ts "$WEEK_DIR" 2026-12-16
pnpm exec tsx tests/studio-library.verify.ts "$APP_DIR" --render
pnpm exec tsx tests/studio-playback.verify.ts "$WEEK_DIR" "$APP_DIR"
```

Le premier programme crée sept MP4 numérotés et leurs fichiers JPEG, SRT, WebVTT, chronologie et contrôle. Le deuxième traite les pilotes 10, 13, 14 et 29 en premier. Ajouter des ID complets après `--render` pour limiter les essais. Les dossiers terminés sont revérifiés sans écrasement. Retirer `--render` pour un contrôle seul. Chaque dossier de l’app contient le master `episode.mp4`, le dossier éditorial d’essai, l’affiche, le relevé des plans, les sous-titres et le résultat technique. Les douze défis comprennent également deux MP4 et leurs WebVTT. Pour examiner ces essais dans une base de démonstration locale migrée avec stockage local activé, lancer `pnpm studio:library demo "$APP_DIR"`. La commande sans chemin génère les démonstrations directement via le worker.

La troisième commande parcourt les trois rubriques sociales puis les quatre pilotes en entier, avec le son activé puis coupé et les sous-titres affichés, dans Chromium. Fixer `CHROMIUM_PATH` si nécessaire. Le rapport indique les images sautées par le navigateur, avec des compteurs cumulés sur les deux lectures de chaque fichier. Cette mesure est distincte du décodage intégral par FFmpeg. Elle ne constitue ni une écoute humaine ni une approbation.

Exécuter aussi `"${PACO_PYTHON:-python3}" -B tests/studio-scenes.verify.py` pour contrôler les poses de bouche, la pause et la reprise de l’animation, les variations des scènes et la réutilisation des plans. Le kit monté permet de vérifier les scènes avec la police officielle. Après les 37 rendus, `"${PACO_PYTHON:-python3}" -B tests/studio-audio.verify.py "$WEEK_DIR" "$APP_DIR"` compare la signature sonore à celle du kit et les pistes des questions et corrections à leur portion de master. Le décalage se mesure sur un signal mono décodé à 12 kHz.

## Paramètres de montage

- Pour le Défi, sélectionner l’un des quatre plans de `lib/studio/planning.ts` ou donner son nom exact, Ballon, Angle mort, Passage piéton ou Stop. Le moteur dessine la chaussée et les trajectoires. Le plan est rejoué avec l’indice entouré. Les indications libres de mise en scène restent des notes de travail.
- Donner la question, la réponse et l’explication. Dans une transcription explicite, reprendre ces répliques à l’identique, inclure « Minute, je balise ! » juste après la question du Défi et finir par une question au spectateur. Ne pas écrire la signature. Laisser le champ des sous-titres vide pour les produire depuis les prises, ou fournir le texte de la transcription. Une réplique accepte 180 caractères, le montage 24 prises et 1 500 caractères au total. Privilégier des phrases courtes.
- À l’examen, Paco présente la question et la réponse. Le rappel utilise la première référence renseignée. Pour Le Chiffre, écrire la valeur en chiffres en premier dans la réponse. Le cartouche reprend l’article, l’année de consultation et le contexte de la première source. Préciser le périmètre et la période de validité dans le texte. Les vérifications réglementaires et la revue restent nécessaires.
- La miniature reprend la question ou le titre court saisi dans le champ dédié. La musique du kit est abaissée sous les voix. Écrire « sans musique » pour couper ce fond, hors signature.

## Voix, synchronisation et isolation

La voix de production est **Mon Mono - Paco**. Le worker vérifie que `ELEVENLABS_VOICE_ID` et `PACO_GATEWAY_PRIVATE_VOICE_ID` correspondent au kit privé avant de demander une nouvelle prise à `elevenlabs/eleven-multilingual-v2` via Gateway. Le mode, les droits et l’alignement doivent être confirmés séparément. Tout avertissement du modèle, format différent ou alignement caractère par caractère inexploitable interrompt le rendu. Le cache privé persistant `PACO_CACHE_DIR` reste obligatoire en production, sur un chemin absolu hors dépôt. Sa clé SHA-256 couvre la phrase, la voix, le modèle, les options, le format et la version du kit. Modifier un plan seul réutilise donc les voix.

Avant chaque nouvelle prise, le worker réserve les caractères, le coût en dollars et sa conversion en euros dans les [enveloppes du Studio](studio-worker.md#configuration-gateway-du-studio). Le montant estimé reste à rapprocher même si le montage rejette la prise. Le MP3 et ses repères valides sont déposés par renommage atomique. Un reçu Gateway confirmé remplace l’estimation. Si le résultat d’un appel est incertain, confronter le journal Gateway, la réservation et le volume de cache avant toute intervention. Conserver les réservations et le cache lors d’un redémarrage. Les tests simulent les réponses du fournisseur, y compris le refus de quota.

Le moteur vérifie l’empreinte du manifeste et les fichiers du kit privé. Le seul code compilé du kit est le module facial dont les octets sont vérifiés séparément. Les scripts de montage historiques et les prises de référence ne sont pas exécutés ou intégrés. Les secrets Node ne sont pas transmis à Python. Monter les sources privées en lecture seule et vérifier leurs licences.

Le son travaille à 48 kHz, soit 1 600 échantillons par image à 30 images/s. La fin de la question du Défi est alignée sur une image par un ajustement initial de moins d’une image. Les 192 000 échantillons suivants gardent la scène visible avec le compte à rebours. La réaction commence juste après. Les repères phonétiques de test ou les caractères horodatés du fournisseur pilotent les lèvres. Les gestes suivent le temps local de chaque prise. Les 138 images et le son de `Mon-Mono-Outro-v2.mp4` sont ajoutés une seule fois après la relance. La durée totale varie avec la voix et le script.

## Vidéothèque élèves

Le moteur `worker/engine/library.ts` vérifie les sources du dossier avant les prises officielles. Il sélectionne les scènes dessinées de `classroom.py` par ID. Le dossier pilote les répliques, les gestes et les chapitres. Les positions des véhicules, les repères et les trajectoires relèvent des scènes programmées. Comparer les indications du dossier aux images visibles avant de valider une vidéo ou une correction. La version verticale se lit entière sur ordinateur comme sur téléphone.

Pour les corrections en production, `PACO_CACHE_DIR/images-v1` conserve séparément les plans animés sans perte. La clé inclut le moteur, les ressources, la réplique, son horloge locale et ses repères. Une correction qui décale le début d’un plan sans en changer le contenu réutilise ses images. Le moteur vérifie l’empreinte avant réemploi, recalcule les repères absolus et réencode le master. Le relevé `reusedShots` indique combien de plans ont été repris. Prévoir de la place supplémentaire sur le volume privé et surveiller sa capacité. Un essai local de 25 secondes avec ce cache a occupé environ 170 Mio pour les images. S’il reste moins d’un gigaoctet au début d’un nouveau plan, le moteur renonce à le mettre en cache. Les prises audio sont conservées indépendamment.

Le kit d’origine et la mise à jour des poses restent en lecture seule, hors dépôt et hors répertoire web. Les empreintes SHA-256 du code se trouvent dans `lib/studio/kit.ts`.

| Fichier contrôlé                  | SHA-256 attendu                                                    |
| --------------------------------- | ------------------------------------------------------------------ |
| `PACO_KIT_DIR/manifeste.json`     | `26165da82057a5548006e0782f6de2e2b156f1f7dfd07b7f5daddddc3184587c` |
| `PACO_KIT_V2_DIR/empreintes.json` | `b3f4d06b3577bbf5ee0e34931b6c5a777d12d682b94bb9afc5688c9b5a283ed3` |

Par défaut, le second dossier est `Paco-v2/` à côté de `kit/`. Chaque fichier répertorié est contrôlé. Les trois PNG de Paco doivent être identifiables par les noms conseil, volant et complice. Cette archive est indispensable à la synthèse officielle de la vidéothèque. Si elle est absente et que `PACO_KIT_V2_DIR` est vide, seul l’essai local peut employer les trois poses du kit initial. Le relevé technique indique alors `appRig: null`. Une empreinte incorrecte bloque aussi les essais. Le module facial historique vérifié est adapté en mémoire pour éviter l’ombrage des plis de joue dans l’app. Contrôler le calage sur les trois illustrations mises à jour dès leur installation.

| Format de l’app  | Plage du master, signature incluse |
| ---------------- | ---------------------------------- |
| Défi             | 20 à 40 s                          |
| Leçon            | 60 à 180 s                         |
| Erreur classique | 30 à 60 s                          |
| Objectif examen  | 45 à 90 s                          |

Ces limites sont propres à l’app. Les fichiers restent sous 95 Mo, en H.264 progressif à 30 images/s, 1080 × 1920, piste AAC-LC stéréo à 48 kHz et débit audio moyen de 96 à 144 kbit/s. Les chapitres commencent à l’image où change le titre d’étape. Pour le défi, le moteur réencode séparément les images et les échantillons avant et après le décompte, avec l’origine des sous-titres recalée. La question contient uniquement la situation et la réplique initiale. La correction commence à « Minute, je balise ! ». Le master linéaire et sa minuterie restent réservés à la revue.

Le contrôle technique décode les pistes, mesure le niveau sonore, vérifie les repères des voix, les intervalles des sous-titres et la correspondance avec le texte attendu. Il examine l’affiche et plusieurs images par plan, dont les transitions. Les 138 dernières images sont comparées à la signature du kit en luminance réduite. Les empreintes couvrent le MP4, l’affiche, les sous-titres et la chronologie. Ces mesures ne déterminent ni la justesse pédagogique d’une scène ni les droits d’utilisation des ressources. La relecture humaine reste indispensable.
