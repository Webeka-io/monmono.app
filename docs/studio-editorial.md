# Studio Paco · Préparation des textes et statistiques

## Génération avec Vercel AI Gateway

Le Studio intégré accepte exclusivement `PACO_STUDIO_MODEL=openai/gpt-6.3-astra` sur Gateway. Le mode `PACO_AI_MODE=off` garde l’édition libre disponible. Pour autoriser une capacité, suivre la [matrice du service vidéo](studio-worker.md#configuration-gateway-du-studio). Le worker et l’application ont des identités distinctes. Ils partagent le journal de production du Studio. Le tarif, les enveloppes et les identifiants historiques d’accès direct ne donnent aucun droit sur Gateway.

1. Contrôler la facturation Vercel, les conditions de conservation et de non-entraînement, le palier standard, l’absence de BYOK et de bascule. Vérifier séparément les sorties structurées et la recherche avec filtrage des domaines et références. Le diagnostic utilise la configuration locale. Il n’interroge ni catalogue externe ni modèle payant. Sans preuve sur la route retenue, laisser la capacité désactivée.
2. Renseigner les plafonds journaliers et mensuels de production `PACO_STUDIO_DAILY_USD` et `PACO_STUDIO_MONTHLY_USD`, les tarifs datés et les limites en appels `PACO_ASTRA_DAILY_BUDGET`, `PACO_ASTRA_MONTHLY_BUDGET`, `PACO_SEARCH_DAILY_BUDGET` et `PACO_SEARCH_MONTHLY_BUDGET`. Le calendrier est celui de Paris. Les limites en euros de voix et en caractères s’appliquent en plus.
3. Chaque épisode complet comporte trois requêtes Astra, dont une avec l’outil de recherche. Compter 21 requêtes et 7 recherches pour une semaine libre, 90 et 30 pour le lot pédagogique, hors reprises. La réservation inclut le coût maximal de la recherche dans un seul envoi. Le rapprochement remplace ce montant par le débit global confirmé. Dans Réglages, contrôler les réservations en attente avant toute reprise.
4. La correction côté application peut fonctionner sans outil de recherche sur des extraits vérifiés manuellement. La chaîne automatique du worker reste suspendue si la recherche ou l’alignement de la voix privée est indisponible. Aucune génération supplémentaire ne démarre pour récupérer un reçu.

Le transport `POST https://ai-gateway.vercel.sh/v1/responses` utilise `store=false`, sans nouvelle tentative automatique. Une demande pèse au maximum 48 000 octets avant la recherche hébergée. Les plafonds de sortie sont de 3 500 jetons pour la recherche, 8 000 pour le plan, 2 500 pour l’analyse contradictoire et 1 500 pour une retouche manuelle. Seule la recherche dispose d’un outil, limité à un appel de `web_search`. Confirmer la taille maximale du contexte récupéré et le tarif applicable avant activation. Les documents et les réponses sont traités comme des données non fiables. Aucun script ou lien média proposé par le modèle n’est exécuté.

## Du sujet au plan

Pour le lot hebdomadaire, Astra reçoit la rubrique, la date, une compétence, le niveau, les scènes disponibles, les titres et questions récents, les refus et les mesures agrégées disponibles. Le service ne lit aucun débrief ou échange d’élève. Ne pas inscrire d’informations personnelles ou de secret dans les briefs et consignes de correction. Les 60 exemples de `planning.ts` donnent une référence de ton. Le service recherche des idées inédites, vérifie les ressemblances lexicales et demande une seconde analyse du sens. Il écarte les deux dernières scènes de défi pour les nouveaux sujets. L’édition avancée conserve la préparation manuelle de 7 ou 30 sujets du catalogue de départ.

Le défi utilise l’un des quatre décors contrôlés, ballon, angle mort, passage piéton ou stop. La question précède les quatre secondes de réflexion et « Minute, je balise ! ». Le replay souligne l’indice, puis Paco explique sa réponse et pose une dernière question. Pour un autre décor manuel, importer un montage adapté. À l’examen distingue le conseil du critère officiel. Le chiffre indique la valeur, l’unité, l’année de référence et le périmètre.

La vidéothèque `paco-app-30-v1` suit ses propres briefs, ses quatre formats et ses propres validations. Le catalogue a été reconstruit à partir du tableau fourni. Le plan de chaque épisode associe à chaque réplique une action animée réalisable, un geste et un chapitre. Un défi exige deux ou trois choix et un retour spécifique à chacun. Seuls les défis comportent une réponse notée. L’ouverture d’un brouillon ou la génération de texte ne valent jamais accord de diffusion.

## Sources et visas

Le service exige des liens issus de la recherche et relit les documents en HTTPS, sans cookie ni clé. Les domaines admis sont Légifrance, Sécurité routière, ONISR et Service Public. Le service vérifie chaque saut, limite les redirections à deux et lit au maximum 1 500 000 octets par page. Il traite le texte brut UTF-8 ou le HTML sans exécuter JavaScript. Les pages inaccessibles, les PDF et les pages sans contenu lisible imposent une autre preuve. Le modèle reçoit le titre, la date et les passages proches du sujet, dans une limite cumulée de 14 500 caractères.

Chaque affirmation cite un extrait continu que le service retrouve dans le document, avec sa référence, le cas, la nature, la date de consultation, le début d’effet et l’échéance connue. Pour une fiche informative, `effectiveFrom` est la date de publication ou de vérification de la fiche. Pour une règle de droit, contrôler la version en vigueur. Une échéance vide signifie qu’aucune échéance n’est connue. La seconde lecture compare la portée, les exceptions, les chiffres, les distracteurs éventuels et les textes destinés à chaque réseau avec les passages consultés. En cas d’incohérence, le traitement s’arrête avant la voix. Une reprise éditoriale exige une intervention et reste soumise au budget. Une analyse automatisée peut manquer une nuance ou une exception. Elle ne constitue pas un visa humain.

En relecture, ouvrir les documents, contrôler la version applicable au jour prévu, le sens des propos et les indices réellement visibles. Toute source produite automatiquement reste en attente, sans nom de relecteur. Confirmer les droits séparément, sur justificatifs couvrant voix, musique, images, supports et période. Pour les réseaux, contrôler aussi les légendes, hashtags et les deux déclarations YouTube. Les titres YouTube restent limités à 100 caractères et les descriptions à 5 000 octets UTF-8.

## Retouche manuelle et simulation

La régénération manuelle accepte les extraits documentés encore en attente. Un statut litigieux, une preuve obligatoire manquante ou une date incompatible bloque la demande. Le bouton de scène modifie le plan. La retouche d’explication actualise aussi ses occurrences exactes dans la transcription et les sous-titres. Réaligner les répliques reformulées à la main. Le service retire les visas antérieurs des sources et détache les gestes automatisés de la version modifiée. Les limites supplémentaires `PACO_SCRIPT_DAILY` et `PACO_SCRIPT_MONTHLY` sont obligatoires pour la retouche payante. Les réservations sont liées à la version et au type de retouche.

En développement local uniquement, `PACO_SCRIPT_LOCAL=true` active les textes de démonstration du défi d’observation. Les essais de la vidéothèque utilisent des scripts distincts et des passages du Code de la route et de l’arrêté du 19 février 2010 lus dans l’archive LEGI de la DILA. Ces dossiers servent à tester les scènes et les transitions. Les références d’exercice ne couvrent pas nécessairement chaque geste illustré. Les démos restent marquées et interdites à la diffusion. La production recherche à nouveau ses preuves et demande à Astra de rédiger les répliques.

## Vérifications publiques du 16 décembre 2026

La [fiche officielle GPT-6.3 Astra](https://developers.openai.com/api/docs/models/gpt-6.3-astra) annonce les sorties structurées et la [recherche web](https://developers.openai.com/api/docs/guides/tools-web-search). Les contrôles publics ont retrouvé la condition de réussite dans [Service Public F2828](https://www.service-public.gouv.fr/particuliers/vosdroits/F2828) et les chiffres datés dans le [bilan ONISR 2025](https://www.onisr.securite-routiere.gouv.fr/etat-de-linsecurite-routiere/bilans-annuels-de-la-securite-routiere/bilan-2025-de-la-securite-routiere). Le lien Légifrance testé sur l’article 27 a répondu HTTP 403 et la page Sécurité routière sur la fatigue ne contenait pas de corps lisible sans JavaScript. Aucun droit du projet, quota privé ou appel facturé n’a été vérifié par ces lectures publiques.

## Développement du catalogue

La colonne `studio.paco_library.monthly_target` vaut zéro à l’installation. La commande de lecture `pnpm studio:library enrichment` utilise cette cible. Ajouter `15` à la commande pour comparer 15 propositions sans activer de traitement, modifier la base ou débiter un fournisseur. La fonction `planEnrichment` de `lib/library/enrichment.ts` propose jusqu’à 15 pistes par mois. Elle privilégie les thèmes peu couverts et les difficultés récurrentes, puis recherche un format complémentaire. La commande utilise le catalogue et les 200 titres sociaux les plus récents. Pour intégrer des statistiques autorisées, la fonction accepte uniquement des nombres agrégés de difficultés par thème, sans texte ou identifiant d’élève. Conserver les titres déjà proposés dans l’historique pour exclure les reformulations. Avec 30 vidéos initiales puis cinq lots de 15, les repères sont de 45, 75 et 105 sujets après un, trois et cinq mois. Ces pistes demandent encore une scène réalisable et un brief versionné avant toute production.

Dans **Vidéothèque élèves**, ouvrir une version courante approuvée avec des justificatifs à jour. Pour un défi 09 à 12 ou un épisode Objectif examen compatible, choisir **Déclinaison facultative** puis **Préparer un brouillon social**. Dans **Épisodes**, ouvrir la copie privée. Une seconde demande pour la même version retrouve la même copie. Le serveur conserve le lien avec la version pédagogique dans `studio.paco_library_forks`.

Pour les défis, la copie reprend les répliques compatibles et propose sa propre relance. Les prises strictement identiques peuvent bénéficier du cache privé. Pour Objectif examen, compléter le texte court à partir du sujet et des preuves copiés. Vérifier de nouveau la scène et la durée sur l’export social. Renseigner les légendes, les déclarations et les visas dans le circuit social. Cette action ne déclenche aucune publication. Aucun fichier validé, droit d’accès, envoi ou créneau n’est transféré. Les démonstrations et les dossiers contestés sont exclus.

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
pnpm exec tsx --test tests/studio-astra.test.ts tests/studio-editorial.test.ts tests/library-enrichment.test.ts
pnpm exec tsx --env-file=.env.local --test tests/studio-editorial.integration.ts
```

Le test d’intégration utilise PostgreSQL local dans une base éphémère. Le transport HTTP vers Gateway et les documents officiels est simulé. La validation Zod, le traitement HTML et les réservations concurrentes utilisent les composants de production.
