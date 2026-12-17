# Vidéos des activités

La fiche, l’exercice et le bilan restent utilisables quand la vidéothèque est vide, désactivée ou inaccessible.

- Après un exercice, la vidéo vient après la correction enregistrée. Un nouvel essai masque la vidéo. La fiche de présentation de l’épreuve, sans question notée, l’affiche directement.
- Chaque variante du programme utilise sa propre référence `exerciceId`. Les fiches de manœuvre et les repères « Jour J » utilisent l’identifiant de la fiche consultée.
- À l’oral, seul le bilan final fournit les identifiants de notions. Les vérifications, la sécurité routière et les premiers secours gardent leurs propres correspondances, y compris quand une série renvoie à une autre fiche. Aucune vidéo complémentaire n’apparaît pendant les questions ni entre deux réponses.
- Le défi du cycliste et la situation de virage à droite correspondante réutilisent le film public sous-titré existant. L’élève lance la correction lui-même. Cette lecture ne modifie aucun compteur de la vidéothèque.

## Accès et progression

`ActivityVideo` consulte les correspondances éditoriales et les croise avec le catalogue renvoyé par `POST /api/videos` pour la session. Le catalogue tient compte de la publication, des droits, du profil et de la boîte de vitesses. Plusieurs fiches d’une même page partagent une seule lecture. Le composant ne fabrique aucun lien à partir d’un épisode manquant. Les mémos muets d’activité et de série sont des maquettes réservées aux administrateurs locaux. `Recap` ne les affiche que si leur fichier figure dans la liste des aperçus autorisés. Ils ne constituent pas une publication élève.

La carte affiche le titre, la durée et la progression. Son lien ouvre le lecteur habituel et conserve le thème. Aucune réponse, source de correction, URL de stockage ou donnée de leçon ne figure dans le lien. Le lecteur vérifie à nouveau les droits et la disponibilité. Seul un visionnage effectif met à jour le suivi. Un défi vidéo conserve sa propre question avant de dévoiler sa correction.

## Vérification locale

```sh
pnpm exec tsx --test tests/activity-video.test.ts tests/videos.test.ts tests/oral.test.ts tests/programme.test.ts
```

Vérifier sur écran étroit qu’une activité sans vidéo conserve sa correction et que le passage à la variante suivante masque l’ancienne vidéo.
