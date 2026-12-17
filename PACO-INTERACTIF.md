# Mon Mono · Paco v4 en revue privée

La branche feature/paco-interactif part de 497147e. Aucun fichier du kit, rendu ou enregistrement brut dans Git. Les nouvelles prises sont dans un cache privé hors dépôt, séparé du dossier des exports. Les MP4 portent la marque PACO_TEST_ONLY. Ils ne sont jamais destinés au circuit social.

## Reproduire le montage sans synthèse

Avec FFmpeg, g++, Python 3, Pillow, NumPy et les dépendances pnpm du dépôt, partir du répertoire monmono.app. Le plan et les prises du travail initial doivent être présents. La commande de montage travaille hors ligne.

```sh
export PACO_KIT_DIR=/workspace/work/kit/Paco-Interactif/kit
export PACO_APP_DIR=/workspace/work/films
export PACO_TAKES=/workspace/work/voix
export PACO_REVIEW=/workspace/work/parlants
export OPENBLAS_NUM_THREADS=1
pnpm studio:app:mix
```

Le premier dossier est en lecture seule. Le deuxième contient le plan initial des 19 lots. Le troisième contient les prises alignées et le registre de consommation, à conserver ensemble. Le dernier reçoit les films sonorisés. Le moteur détecte les changements de script, moteur ou dessin et contrôle les empreintes des fichiers. Le contrôle final décode les deux flux et mesure les crêtes après compression. Un second passage ne consomme aucun crédit.

Le script paco_takes.py est réservé à la production privée des prises initiales. Il effectue des requêtes facturables. Le plafond de 60 000 crédits inclus s’appliquait à cette exécution de 504 prises uniquement. Ne pas renouveler cette opération. Si une réservation reste en suspens, rapprocher la requête avec l’historique ElevenLabs avant de poursuivre. Ne pas supprimer le registre ni recopier une clé dans les fichiers.

## Lecture dans Mon Mono

Démarrer sur une instance Supabase locale migrée avec le compte de recette, ses droits d’examen et le rôle administrateur du Studio. Pour lire directement une archive extraite, remplacer PACO_APP_DIR par le chemin absolu de son dossier films hors dépôt. Le kit et le cache ne sont pas requis pour la lecture.

```sh
export APP_URL=http://127.0.0.1:3017
export PACO_APP_DIR=/workspace/work/parlants
pnpm build
pnpm start --hostname 127.0.0.1 -p 3017
```

- Ouvrir /admin/studio-paco?lot=1 puis choisir une activité.
- La série /app/entrainement/oral?serie=02 conserve ses réponses dans la session existante. Choisir « Écouter Paco ». Le pointage s’active à la fin de la question. Il ne valide pas à lui seul un geste pratique.
- Pour le vélo, ouvrir /app/entrainement/manoeuvres?fiche=creneau&scene=3. Pour le giratoire, ouvrir /app/entrainement/programme/C2.6?exercice=mm-c2-6-s1.
- Depuis un second terminal avec Chromium système et Playwright WebKit, exécuter `MM_LOCAL_PORT=3017 node_modules/.bin/tsx --env-file=.env.local scripts/check-interactive.ts`. Le test crée puis supprime les comptes de recette locaux. Les captures facultatives vont dans PACO_PROOF_DIR.

## Limites et retrait

La route admin locale vérifie le rôle, les droits et l’intégrité des fichiers. Les étapes orales exigent aussi la phase et la révision courantes. Les autres corrections sont consultables par un administrateur connaissant l’identifiant. Une transition rapide peut invalider un chargement de la phase précédente. Le cas mm-c1-6-s2 illustre une automatique en mode D. Sur profil manuel, la fiche adaptée prend le relais. Les dessins sont des schémas de travail et les consignes doivent être vérifiées sur le véhicule réel, à l’arrêt avec un moniteur.

Pour couper la lecture, retirer PACO_APP_DIR et redémarrer Next. Pour annuler le changement de code, revenir sur la branche de départ ou inverser les commits dédiés du plus récent au plus ancien. Aucune migration spécifique à annuler. Ne pas effacer l’historique des élèves.

Avant mise en service, il reste à obtenir les visas pédagogiques, à confirmer les sources et les dessins d’équipements, puis à relier ces versions au stockage privé et au processus d’approbation du Studio sur une preview isolée. Ne jamais copier le dossier d’essais dans public.
