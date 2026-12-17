# Vidéos et activités pédagogiques

## Périmètre au 17 décembre 2026

Le rapprochement porte sur les 287 activités du catalogue et les 30 sujets de la collection Studio. Il indique quelle scène pourrait aider à comprendre une activité. La disponibilité réelle dépend ensuite de la validation humaine, de la publication, des droits du compte et de la boîte de vitesses.

| Catalogue                             | Activités | Défi public intégré | Sujet direct | Complément thématique | Sans épisode adapté |
| ------------------------------------- | --------: | ------------------: | -----------: | --------------------: | ------------------: |
| Fiches, quiz, préparations et défi V1 |        12 |                   1 |            8 |                     3 |                   0 |
| Situations V2, variantes comprises    |        64 |                   1 |           23 |                    20 |                  20 |
| Manœuvres                             |         7 |                   0 |            3 |                     2 |                   2 |
| Repères d’examen                      |         8 |                   0 |            2 |                     2 |                   4 |
| Véhicule et sécurité                  |        63 |                   0 |            0 |                     8 |                  55 |
| Premiers secours                      |        33 |                   0 |            0 |                     0 |                  33 |
| Séries orales                         |       100 |                   0 |            0 |                    11 |                  89 |
| **Ensemble**                          |   **287** |               **2** |       **36** |                **46** |             **203** |

Les deux emplois du défi public utilisent le même film du cycliste. Les 36 sujets directs désignent des activités pour lesquelles un des 30 épisodes traite l’objectif recherché. Les 46 compléments illustrent seulement un aspect de la situation. Un lien thématique ne remplace jamais le corrigé d’une fiche. Une série orale réunit une vérification, une question sur le véhicule et une question de secours. Les 100 séries réutilisent les fiches liées. Les 63 gestes de vérification figurent sur leur fiche véhicule et possèdent une correspondance distincte pour éviter d’assimiler la démonstration d’un geste à une explication du risque.

## Choix des scènes

- **Lire un giratoire** et **Décider de s’engager** privilégient respectivement les épisodes 13 et 14. Chaque activité peut également suggérer l’autre point de vue.
- En V2, utiliser `exerciceId`. L’installation `mm-c1-2-s1` et la sortie côté rue `mm-c1-2-s2` partagent l’objectif C1.2. La première propose la scène du siège et la seconde le complément sur l’angle mort.
- Le virage à droite devant un cycliste renvoie au défi public `cycliste`. L’épisode 20 traite du dépassement en ligne droite. Son usage thématique concerne notamment la visibilité pour dépasser un tracteur.
- La carte `ve-66` peut montrer la perte de visibilité sous les projections de l’épisode 21. Elle doit conserver séparément la vérification des gicleurs et les conseils propres au modèle utilisé. La série 00 respecte ce renvoi. Aucune scène du lot initial ne montre les gestes de premiers secours.

## Application des droits

`lib/library/coverage.ts` contient des identifiants éditoriaux sans réponses de quiz, chemins privés ni médias. `coverageTargets(kind, id)` rend les candidats dans l’ordre pédagogique. `coverageExercise` identifie le défi public intégré. `coveredVideo(kind, id, videos)` choisit seulement parmi les cartes déjà autorisées par le serveur pour l’élève. Les objets explicitement signalés comme tests ou brouillons sont également écartés. Une liste vide laisse l’activité utilisable sans vidéo.

La lecture doit passer par le catalogue élève et les contrôles du lecteur. Une fiche, une correspondance ou un fichier de travail n’ouvre aucun droit de lecture. En Découverte, seul le défi vidéo du jour peut apparaître parmi les candidats Studio. Un retrait ou une expiration doit être vérifié à nouveau à l’ouverture du média. Conserver les corrigés masqués jusqu’à la réponse et, pour l’examen blanc, jusqu’au bilan autorisé.

## Préparer les séquences manquantes

La colonne **Cible pédagogique** du CSV donne une consigne par activité. Traiter en priorité les 20 situations V2 sans scène adaptée, le stationnement en épi et le demi-tour, puis les quatre repères relatifs à la durée, à la composition de l’oral, à son barème et à la formulation des réponses. Pour les deux variantes de C1.6, compléter le sélecteur automatique par un exemple sur boîte manuelle.

Pour l’oral, produire d’abord des séquences par fiche véhicule et par fiche de secours, puis les réutiliser selon les identifiants des séries. Vérifier les gestes sur un modèle précisément identifié et soumettre les contenus de secours à une personne qualifiée. La bibliothèque n’expose aucun épisode fictif pour combler une lacune.

## Visionner les 287 mémos locaux

`worker/recaps.ts` a généré un MP4 muet par activité dans `/workspace/scratch/recaps`. Les 287 fichiers ont passé deux contrôles de décodage. Un exemple de chacune des sept catégories a été lu dans Chromium. La dernière colonne du CSV permet de retrouver le fichier correspondant. Pour vérifier à nouveau le lot sans le modifier, exécuter `pnpm exec tsx worker/recaps.ts /workspace/scratch/recaps --verify`.

Sur le serveur local avec Supabase local, définir `PACO_RECAP_LOCAL_DIR=/workspace/scratch/recaps`. Se connecter avec le rôle administrateur, ouvrir `/admin/studio-paco?videotheque=eleves` et déplier **Mémos de révision**. Ces aperçus sont réservés aux administrateurs locaux et restent inaccessibles aux élèves, aux éditeurs et sur Vercel.

Les contrôles techniques confirment la lisibilité des fichiers. Le manifeste les classe comme essais non publiables. Aucun mémo ne vaut approbation pédagogique ou publication dans Studio Paco. Les épisodes destinés aux élèves nécessitent une production distincte, une validation humaine et une publication explicite.

## Reproduire l’inventaire hors ligne

Depuis la racine du dépôt, choisir un emplacement privé hors du dépôt. La date UTC est facultative. Elle sert à recalculer la validité éditoriale des fiches V2. Le CSV contient aussi les fiches en attente ou expirées pour suivre la relecture.

```sh
pnpm exec tsx --test tests/coverage.test.ts
umask 077
pnpm exec tsx scripts/coverage-report.ts 2026-12-17 > ../couverture-videos.csv
```

Le séparateur est le point-virgule et l’encodage UTF-8. Importer la colonne ID comme texte pour conserver les numéros 00 à 09. Le statut décrit la fiche pédagogique. La publication des vidéos se contrôle séparément dans Studio Paco.
