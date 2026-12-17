# Paco interactif · essais locaux

La branche part de 497147e. Aucun fichier du kit ni rendu dans Git. Tous les exports sont muets et portent PACO_TEST_ONLY. Les ressources d’origine doivent rester hors dépôt et en lecture seule. La variable PACO_KIT_DIR vise le sous-dossier kit de l’archive complète, avec plan-video.json, Paco-v2 et audio-paco-v4 au même niveau que kit.

## Reproduire sur la machine de travail

Depuis la racine du dépôt, avec Node, pnpm, Python 3, Pillow, FFmpeg et les dépendances du verrou installées.

```sh
export PACO_KIT_DIR=/workspace/work/kit/Paco-Interactif/kit
export PACO_APP_DIR=/workspace/work/films
pnpm studio:app
pnpm studio:app --lot=1 --render
pnpm studio:app --render
python3 worker/engine/check_interactive.py
```

La troisième commande analyse uniquement. Pour reprendre après une interruption, réutiliser les deux variables et relancer la cinquième commande. Les fichiers d’une étape sont réutilisés si les empreintes concordent. Les lignes BLOCAGE et le décodage complet sont à vérifier avant revue. Ne pas lancer deux workers sur le même répertoire. Il n’y a pas d’appel réseau de production dans le moteur ni de synthèse.

## Essayer l’intégration

Sur Supabase local migré uniquement, avec la configuration de test du dépôt, un compte administrateur Studio et l’accès à l’examen. Conserver PACO_APP_DIR dans le processus Next.

```sh
export APP_URL=http://127.0.0.1:3013
pnpm build
pnpm start --hostname 127.0.0.1 -p 3013
```

- Ouvrir /admin/studio-paco?lot=1 puis choisir une activité.
- La série /app/entrainement/oral?serie=02 conserve ses réponses dans la session existante. Un pointage ne valide jamais le geste pratique.
- Pour le vélo, ouvrir /app/entrainement/manoeuvres?fiche=creneau&scene=3. Pour le giratoire, ouvrir /app/entrainement/programme/C2.6?exercice=mm-c2-6-s1.
- Depuis un second terminal avec Chromium système et Playwright WebKit disponibles, exécuter `MM_LOCAL_PORT=3013 node_modules/.bin/tsx --env-file=.env.local scripts/check-interactive.ts`. Le test crée puis supprime des comptes locaux. Le dossier facultatif PACO_PROOF_DIR doit être privé.

## Limites et retrait

La route admin locale vérifie le rôle, les droits et l’intégrité des fichiers. Les étapes orales exigent aussi la phase et la révision courantes. Les autres corrections sont consultables par un administrateur connaissant l’identifiant. Les activités C1.6 conservent leur texte adapté à la boîte. Les scènes génériques, dessins d’équipements, secours et consignes de manœuvre demandent une nouvelle passe et une validation professionnelle. Aucun parcours d’approbation de ces essais ne doit les rendre publics.

Pour couper la lecture, retirer PACO_APP_DIR et redémarrer Next. Pour annuler le changement de code, revenir sur la branche de départ ou inverser le commit dédié. Aucune migration spécifique à annuler. Ne pas effacer l’historique des élèves.

La mise en service nécessitera des masters vérifiés avec prise de voix autorisée et alignée, les références à jour, les visas pédagogiques, le rattachement au stockage et au cycle de validation privé du Studio, la vérification des accès élève par version et une recette en preview isolée. Ne jamais copier le dossier d’essais dans public.
