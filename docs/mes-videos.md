# Mes vidéos

## Accès à la vidéothèque

La page privée `/app/videos` réunit les exercices déjà accessibles et les vidéos validées pour l’app. Elle utilise la session élève existante. Les filtres par thème, format, compétence et progression portent sur les ressources auxquelles l’élève a droit. Un retour du lecteur conserve le contexte. Les comptes gratuits conservent le cycliste, les fiches publiques et la rotation des exercices historiques. Si la vidéothèque est activée, ils disposent aussi du [défi vidéo du jour](quotas.md). Le catalogue publié complet suit les droits et la boîte de vitesses. Un profil prêt sans boîte renseignée reçoit uniquement les épisodes communs aux deux transmissions. Les [mémos privés](couverture-videos.md) restent réservés aux administrateurs en local.

La mise à disposition demande les migrations Studio, puis `20261216000500_library.sql` et `20261216000550_video_progress.sql`. Vérifier la connexion serveur `PACO_DATABASE_URL` du rôle `paco_admin` et les buckets privés. Dans l’environnement autorisé, l’accès demande simultanément les trois conditions suivantes.

1. Le serveur Next a `PACO_APP_ENABLED=true`. Ce paramètre reste désactivé par défaut.
2. La collection est activée dans la vidéothèque du Studio.
3. La version publiée a obtenu une validation pédagogique portant sur la même empreinte que la relecture. Le dossier, la date d’application, le modèle, le kit, les poses, la voix et les contrôles du montage sont vérifiés par `lib/library/release.ts`.

Une fois le service activé, chaque validation prend effet à la prochaine requête sans redéploiement. Ni le calendrier social ni Make n’interviennent. Pour revenir en arrière, retirer la version concernée ou suspendre la collection dans le Studio. Pour un arrêt au niveau serveur, couper `PACO_APP_ENABLED`. Les historiques restent conservés. Une nouvelle demande de lecture ou de correction est alors refusée. Un lien de stockage déjà délivré reste utilisable pendant sa courte durée de vie. Un fichier déjà chargé dans un navigateur ne peut pas être rappelé.

## Contrôles de lecture

- `POST /api/videos` contrôle la session, l’origine, l’en-tête `x-student`, la taille et la commande. Le serveur relit le profil et les droits. Le catalogue ne livre aucun chemin de stockage, script de tournage, corrigé verrouillé ou média à précharger.
- `GET /api/videos` exige une session valable et vérifie à nouveau les droits pour l’ID, la version et la partie demandée. Le serveur compare le MP4 ou l’affiche au SHA-256 attendu. En hébergement, l’URL signée dure 240 secondes pour une vidéo et 90 secondes pour une affiche. Le lecteur peut renouveler sa demande. En local, le serveur lit les octets du stockage privé en tenant compte des plages demandées par le navigateur.
- Le master d’un défi ne passe jamais dans le lecteur élève. La question dispose de sa propre vidéo, de sa transcription et de ses sous-titres. La fin de la question attend le choix sans minuterie. Le serveur recalcule la réponse depuis la version autorisée puis permet le segment de correction. La miniature d’un défi utilise une pose neutre de Paco.
- La première réponse sur une version réserve une tentative avec le quota existant. Une réponse identique répète le résultat sans débit. Un autre choix pour la même version est refusé. Un verrou transactionnel par compte et version protège les doubles clics. La lecture, la pause, la reprise, l’objectif retenu et le ressenti après conduite restent distincts de cette tentative.
- La position est enregistrée environ toutes les cinq secondes, à la pause et lorsque l’onglet passe en arrière-plan. Les données sont privées, sous contrôle de ligne SQL dans `studio.paco_video_progress`. L’export du compte inclut aussi les versions anciennes. La suppression du compte supprime son historique vidéo. Un défi réussi ne valide aucune compétence au volant.
- Dès la première position enregistrée ou la première réponse, la version cesse de faire partie des nouveautés proposées par notification. Le catalogue garde la mention « Reprendre » jusqu’à la fin de la lecture.

## Recette isolée

Utiliser la configuration Supabase locale du dépôt avec FFmpeg et Chromium installés. Exécuter le test navigateur après le build. Il démarre son propre serveur sur le port 3219 et supprime la base et le compte de test à la fin.

```sh
pnpm exec tsx --test tests/videos.test.ts
pnpm exec tsx --env-file=.env.local --test tests/videos.integration.ts
pnpm build
pnpm exec playwright test e2e/videos.spec.ts
```

La suite unitaire parcourt les douze défis et leurs choix. L’intégration teste des réponses concurrentes, la séparation entre deux comptes, le retrait et un changement de version. Playwright utilise des segments synthétiques marqués pour vérifier les commandes mobiles et la reprise sur écran large. Cette recette vérifie le contrat du lecteur sans voix payante, vidéo de référence ou accès social. L’inspection éditoriale des vidéos de production reste une étape humaine.
