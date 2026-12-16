# Studio Paco · Préparation des textes et statistiques

## De l’idée à la relecture

Une préparation de 7 ou 30 sujets alterne Le défi, À l’examen et Le chiffre. Elle choisit les sujets inédits en premier parmi 60 idées, puis les moins récemment utilisées. Les énoncés et plans restent modifiables. Chaque brouillon demande une réponse, une explication, la vérification des sources applicables, la confirmation des droits et les déclarations YouTube. L’ouverture d’un brouillon ou la génération de texte ne valent jamais accord de diffusion.

Pour Le défi, écrire la question dès le début. Le plan proposé utilise une scène contrôlée parmi le ballon, l’angle mort, le passage piéton et le stop. Comparer le sens des déplacements, la visibilité, les trajectoires et le moment où l’indice apparaît avec la vidéo. Pour un autre décor, privilégier l’import d’un montage vérifié. Après la question, laisser quatre secondes entières de réflexion, puis enchaîner sur « Minute, je balise ! ». Contrôler cette durée à l’écoute de l’export réel. Le scénario présente l’indice, le bon réflexe et la relance avant l’unique signature.

Le bouton de régénération de scène ne change que le plan. La régénération de phrase cible l’explication. Elle modifie également ses occurrences exactes dans la transcription et les sous-titres. Si ces textes ont été reformulés à la main, les réaligner manuellement. Revoir la nouvelle version et le média correspondant avant de les approuver.

## Sources et droits

Pour chaque affirmation, renseigner l’adresse HTTPS directe de la publication officielle, sa référence précise, l’extrait pertinent, le cas, la date de consultation, le début d’effet, la fin de validité connue et la personne ayant fait le contrôle. Choisir « Vérifié » uniquement après relecture. En cas de doute ou de contradiction, choisir l’état correspondant. Un nouvel épisode ne réutilise aucun visa de l’exemple du cycliste.

Les contrôles locaux couvrent notamment les domaines autorisés, les dates, les champs manquants, les états litigieux, les montants, points et vitesses chiffrés et certaines mentions de sanction ou d’erreur éliminatoire. Le Studio ne télécharge pas les documents et ne peut pas décider si leur sens justifie la réponse. Cette vérification revient au responsable éditorial, y compris pour les propos du montage, les images, les sous-titres et chaque réseau. Refaire le contrôle si un report ou une modification remet la vérification en cause. Une date de fin vide suppose qu’aucune échéance n’est connue. Ne jamais confirmer des droits sans justificatifs couvrant les supports et la période.

Les hashtags sont ajoutés aux trois descriptions. Leur longueur entre dans les contrôles de diffusion. Le titre YouTube est limité à 100 caractères et sa description à 5 000 octets en UTF-8. Les chevrons sont refusés. Les deux déclarations YouTube exigent chacune une réponse explicite.

## Génération facultative

Le serveur appelle uniquement le modèle configuré avec `PACO_STUDIO_MODEL` ou, à défaut, `PACO_ANALYSIS_MODEL` et `AI_GATEWAY_API_KEY`. Utiliser un modèle de langage compatible avec la sortie structurée et les options de confidentialité de la passerelle. Seuls les champs éditoriaux utiles et les extraits vérifiés du dossier sont fournis au modèle. Aucune conversation ou donnée de formation ne lui est lue. Éviter les coordonnées et secrets dans les champs libres.

Les plafonds globaux `PACO_SCRIPT_DAILY` et `PACO_SCRIPT_MONTHLY` comptent respectivement 30 et 120 demandes par défaut, au calendrier de Paris. Zéro ferme la génération. Une réservation SQL précède chaque appel. Un délai dépassé peut quand même avoir coûté des jetons, donc cette tentative reste comptée. Le journal conserve la catégorie de génération et l’horodatage sans le prompt. Ces limites de demandes s’ajoutent aux plafonds de sortie et aux budgets distincts de rendu et de voix. Régler aussi un plafond de dépense chez le fournisseur.

Pour des essais sur le serveur de développement local uniquement, `PACO_SCRIPT_LOCAL=true` active des textes déterministes d’observation pour Le défi. Le mode refuse la production, Vercel et toute base non locale. Le marquage « Simulation locale » bloque la validation. Ne jamais exporter ces essais vers un compte réel. Si la passerelle manque ou refuse le modèle, utiliser l’édition manuelle.

## Import CSV

En l’absence d’API de lecture, utiliser les analyses natives du réseau puis importer un CSV UTF‑8 séparé par virgules ou points-virgules. Respecter l’ordre des colonnes. Chaque ligne renseigne l’identifiant externe exact et l’instant de collecte avec fuseau. Conserver les identifiants en texte, notamment lors d’une ouverture dans un tableur. Le fichier accepte jusqu’à 500 lignes de données et 128 000 octets.

```csv
platform,external_id,collected_at,views,retention,reactions,shares,comments,clicks
```

- `platform` accepte `instagram`, `facebook`, `youtube` ou `tiktok`.
- `views` correspond aux vues mesurées par le réseau. Les seuils de comptage diffèrent entre plateformes.
- `retention` exprime le pourcentage de spectateurs encore présents à la fin de la vidéo, entre 0 et 100. Laisser vide si seul un temps moyen ou un pourcentage moyen visionné est disponible.
- `reactions` comptabilise les réactions Facebook ou les mentions J’aime sur les autres réseaux. `shares` et `comments` reprennent les partages et commentaires.
- `clicks` est le nombre de clics vers monmono.app attribuables à cette publication, sans les visites du profil.

Ces valeurs sont des relevés cumulatifs. Ne pas additionner plusieurs relevés de la même publication. Laisser vide toute donnée absente. Un zéro explicite représente un résultat mesuré. Les imports refusent notamment les valeurs négatives, les doublons publication/instant, les cellules de formule, les dates futures et les lignes entièrement dépourvues de mesure.

## Tests

```sh
pnpm exec tsx --test tests/studio-editorial.test.ts
pnpm exec tsx --env-file=.env.local --test tests/studio-editorial.integration.ts
```

Le test d’intégration utilise PostgreSQL local dans une base éphémère. Le transport HTTP de la passerelle est simulé. Le SDK, la validation Zod et la réservation concurrente de budget s’exécutent réellement.
