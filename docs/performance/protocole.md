# Rejouer les mesures Mon Mono

## Version et environnement

Le 17 décembre 2026, le répertoire d’origine était propre sur `work` à `4bae953`. Le HEAD distant pointait vers `work` à `d5f3699`. La branche de production `main` à `4bc6d014617596015535d524309481c45ca20f14` contenait 39 commits de plus que le répertoire local. C’est la révision du déploiement vérifié. Le nouveau worktree `codex/perf-monmono` en est issu. L’ancien reste intact. Voir [régions et preview](region.md).

La référence exécutée est `63b68b4`, le même code avec le chronométrage serveur de test. L’outil est extérieur à la compilation de référence. Les 76 [relevés exploratoires](pilote.jsonl) ont été enregistrés avant la première modification du produit. Les autres suites tournaient aussi lors de cet essai de repérage. Les chiffres comparatifs viennent de la relecture alternée des deux versions.

- Poste cloud Linux Debian 13, Xeon Platinum 8573C, quota 4 CPU, 16 Gio. Client, Next.js et Supabase sur la même machine, adresses de bouclage. Géographie du client sans effet sur ces requêtes locales. Aucun facteur de conversion vers la production.
- Node 24.22.3, pnpm 11.25.0, versions figées de Next.js 16.5.2, React 19.3.1, Playwright 1.66.0 et Chromium système 156.0.8078.79 sans affichage. Français, Europe/Paris, animations normales. Les captures seules stabilisent les animations et masquent le curseur. Le service worker est désactivé pour isoler le cache HTTP. La suite PWA le teste séparément.
- Profil mobile tactile 390 × 844, DPR 2, processeur ralenti ×4. Émulation CDP 4G, latence configurée 80 ms, débits descendant et montant 9 et 1,5 Mbit/s. Ordinateur 1 440 × 900, DPR 1, CPU ×1, 20 ms, 50 et 10 Mbit/s. Les valeurs sont des paramètres du navigateur. Sur la boucle locale, le TTFB du document peut être inférieur à la latence configurée. Aucun délai ajouté à Supabase.
- Deux comptes jetables par exécution. Le compte Découverte a fini l’accueil initial, sans leçon ni tentative. Le compte Premium dispose d’un droit Stripe de test écrit en base, de 40 leçons, 40 bilans, 80 messages et 1 200 tentatives. Les deux autorisent l’aide et le journal, avec écoute sur demande et mesure produit désactivée. Aucun consentement publicitaire, aucun SDK marketing actif. Une connexion locale par mot de passe crée les sessions hors mesure. Les cookies sont réinjectés en mémoire avant la première navigation, puis les comptes supprimés en fin d’exécution.
- Les lectures de profil, d’historique, de droits, de quota et du journal utilisent les vrais services locaux. Le navigateur modifie uniquement les indicateurs de disponibilité du chat et de l’écoute dans les lectures correspondantes. Il intercepte les écritures de chat et d’écoute avec un flux NDJSON déterministe après 120 ms et un WAV synthétique après 80 ms. L’affichage, le décodage et la lecture utilisent le code du site. La dictée n’est pas configurée. La référence en sonde la disponibilité et reçoit un 503 local. L’erreur HTTP et son écho console sont comptés séparément. Ni paiement, courriel sortant, texte ou voix vers un fournisseur, ni débit réel.
- Un contexte neuf par paire. La première séquence part à cache HTTP vide. La seconde repasse par `about:blank` puis la même URL, avec le cache HTTP et la session conservés et un nouvel état du routeur. Les étiquettes désignent le **début de la séquence**. Un rechargement de Progression réutilise donc déjà les ressources de la visite dans les deux cas. Un média peut être partiellement en cache. Les processus sont conservés. Une première observation dans la série ne prouve aucun réveil de fonction.

## Marqueurs et limites

Chaque visite commence au début de la navigation du document. Une transition commence à l’horodatage du clic capturé dans la page, le retour arrière à l’appel de `history.back()`. On attend la condition ci-dessous et deux callbacks d’animation pour laisser une peinture au navigateur. Les temps de clic sont des mesures de laboratoire. L’INP terrain reste à mesurer.

| Parcours | Condition observable |
|---|---|
| / invité ou Premium | Bouton vidéo visible, gestionnaire React attaché, libellé de connexion attendu. Le libellé invité peut déjà être correct avant le retour de la requête privée. |
| Premier média public | Premier clic sur « Voir la vidéo », vidéo du dialogue en lecture, données disponibles et position strictement positive. |
| /app et retour depuis Progression | Chemin /app, portrait de l’introduction, lien principal visible et interactif, absence d’alerte, lien vers le bilan daté pour le compte avec historique. |
| Accueil → Paco | Journal de conversation présent et champ « Message » visible, éditable, sans alerte. La saisie et l’envoi suivants vérifient son fonctionnement. |
| Premier écrit | Clic sur « Envoyer à Paco » jusqu’au paragraphe de réponse simulée visible dans le fil. |
| Écoute | Clic sur « Écouter Paco » jusqu’à la lecture effective du WAV. Le bouton doit déjà être disponible. |
| Paco → Progression, précédent et rechargement | Détail renseigné et ouvert avec lien de reprise, ou action interactive de premier bilan sur compte vide. |

Les lectures de contrôles utilisent les propriétés hôtes de React 19 pour vérifier l’hydratation des boutons et liens déjà rendus. Revoir ces sélecteurs lors d’une mise à jour majeure. Aucun texte de message ou de page n’est stocké dans les mesures.

Le délai utile s’arrête avant la fenêtre d’observation. Les chargements attendent ensuite l’événement load, les fontes et 500 ms supplémentaires. Pour les interactions, la fenêtre supplémentaire est de 100 ms. Le pilote utilisait 550 et 200 ms. Les requêtes CDP du même site commencées dans la fenêtre sont comptées avec leurs octets encodés à la fin de celle-ci, en incluant les en-têtes selon Chromium. Les transferts encore en cours, notamment la vidéo, peuvent être partiels. Les préchargements comptés séparément sont les requêtes signalées par les en-têtes de préchargement Next ou Purpose. Les octets de scripts et de styles associés font déjà partie du volume global. Les tâches longues sont mesurées à partir de 50 ms, le temps bloquant cumule leur excédent. CLS retient la fenêtre de décalages maximale hors entrée récente. Les valeurs de LCP et CLS décrivent uniquement la fenêtre de laboratoire.

En local seulement, `MM_PERF=1` ajoute au proxy un identifiant aléatoire par requête et chronomètre chaque appel Supabase jusqu’aux en-têtes par `performance.now()`. La corrélation inclut les opérations lancées simultanément dans la même requête. Dans les fichiers livrés, `server[].intervals` exprime le début relatif `at` et la durée `ms` en millisecondes. Les horloges de deux requêtes ainsi recentrées ne sont pas directement comparables. `firstObserved` marque le premier groupe rencontré par route dans le fichier, pas un démarrage à froid. Aucun identifiant ne subsiste après conversion. Une validation cryptographique locale sans accès HTTP ne crée pas de ligne. Les noms inconnus sont classés `other`, dont la lecture des bilans en attente. Aucun contenu, paramètre d’URL ou secret n’est copié. Ne jamais ajouter au dépôt les journaux de processus, cookies, traces Playwright ou fichiers d’environnement.

## Préparer la référence

Commandes exécutées depuis le dépôt d’origine, après vérification de son origine GitHub HTTPS. Pour rejouer avec d’autres chemins, modifier les répertoires et conserver la même version des scripts pour les deux serveurs.

```sh
git status -sb
git remote -v
git ls-remote --symref origin HEAD refs/heads/work refs/heads/main
git fetch origin refs/heads/work:refs/remotes/origin/work refs/heads/main:refs/remotes/origin/main
git rev-list --left-right --count HEAD...origin/main
git worktree add -b codex/perf-monmono /workspace/perf origin/main
cd /workspace/perf
export XDG_DATA_HOME=/workspace/work/data XDG_CACHE_HOME=/workspace/work/cache
export NEXT_TELEMETRY_DISABLED=1
unset ELEVENLABS_API_KEY PACO_OPENAI_API_KEY SUPABASE_ACCESS_TOKEN VERCEL_TOKEN
pnpm install --frozen-lockfile
```

Le premier essai sans les variables XDG a échoué car le répertoire utilisateur de pnpm était indisponible. Le second a utilisé le magasin privé du poste de test. Au rejeu, se placer sur la branche livrée dans le worktree candidat au lieu de recréer la branche. Suivre [l’installation locale](../local.md) sur une pile de test isolée. La pile Docker locale était déjà démarrée et vide de comptes et de profils. Ne jamais lier à un projet distant.

```sh
export PATH=/workspace/.monmono-tools/node_modules/.bin:$PATH
export SUPABASE_INTERNAL_IMAGE_REGISTRY=docker.io
supabase migration list --local
node scripts/local-env.mjs
supabase migration up --local
node --env-file=.env.local scripts/local-check.mjs
git worktree add --detach /workspace/work/ref 63b68b4
cp .env.local /workspace/work/ref/
cd /workspace/work/ref
pnpm install --frozen-lockfile --offline
pnpm build
MM_PERF=1 pnpm start --hostname 127.0.0.1 > ../ref-start 2>&1
```

L’environnement de test de la CLI Supabase 2.122.1 utilisait `HOME=/workspace/work/infra`. PostgreSQL sur 54322, Auth et PostgREST sur 54321, Mailpit sur 54324. Vérification des 28 migrations et d’un échange PKCE complet, sans livraison externe. Les scénarios Stripe, Studio et voix lancent leurs propres doubles. L’authentification par courriel et certaines suites imposent le port 3000, même si `MM_LOCAL_PORT=3011` est compris par Playwright.

## Vérifications et candidats intermédiaires

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm integration
pnpm e2e --workers=3
# Depuis le répertoire des scripts du candidat, contre la référence sur 3000
pnpm bench --runs 1 --out ../work/initial --shots
pnpm exec tsx --test tests/{pwa,activity-video,marketing,web-analytics}.test.ts
pnpm exec tsx --test tests/student-bootstrap.test.ts
pnpm exec tsx --env-file=.env.local --test tests/student-history.integration.ts
pnpm exec tsx --test tests/navigation-reads.test.ts
pnpm exec tsx --test tests/performance-metrics.test.ts
```

Les répertoires intermédiaires ont chacun reçu le fichier local ignoré et l’installation gelée hors ligne. Le lot public et le lot élève ont ensuite été compilés séparément. Pour chaque séquence, exécuter le serveur et les tests dans des terminaux distincts avec les mêmes variables.

```sh
git worktree add --detach /workspace/work/public aa062d5
git worktree add --detach /workspace/work/student 87f4da6
# Dans public
export APP_URL=http://127.0.0.1:3011 MM_LOCAL_PORT=3011
pnpm build
MM_PERF=1 pnpm start --hostname 127.0.0.1 -p 3011
pnpm e2e e2e/landing-cache.spec.ts e2e/public.spec.ts
pnpm bench --url http://127.0.0.1:3011 --scenario guest,connected --runs 1 --out ../c-quick --label C --shots
# Dans student
unset MM_LOCAL_PORT
export APP_URL=http://127.0.0.1:3012
pnpm build
MM_PERF=1 pnpm start --hostname 127.0.0.1 -p 3012
pnpm bench --url http://127.0.0.1:3012 --scenario heavy,fresh --profile mobile --runs 1 --out ../b-quick --label B
```

## Suivi terrain désactivé

Le projet garde ses pages vues Vercel et ses règles de consentement. L’adaptateur facultatif reste absent du parcours normal. Aucun collecteur de performance n’est autorisé. Après autorisation, compiler avec `NEXT_PUBLIC_MM_PERFORMANCE=true` et `NEXT_PUBLIC_MM_PERFORMANCE_VERSION` égal au SHA court en minuscules, de 7 à 12 caractères hexadécimaux. Le composant reste soumis aux conditions de production, au consentement du profil et à `PILOT_ANALYTICS` pour l’espace privé, ainsi qu’à une autorisation vérifiée sur l’accueil public. L’événement DOM local `mm:performance` à la mise en arrière-plan ne contient que des effectifs agrégés par version, format d’écran (mobile jusqu’à 800 px), route dans une liste fixe, métrique et valeur arrondie. Ni URL complète, ni contenu, ni identifiant. Aucune transmission réseau. Laisser le drapeau absent ou faux pour désactiver le module au prochain build.

Pour une étude future, brancher seulement un collecteur approuvé sur cet événement. Comparer deux semaines entières avant et après stabilisation avec jours, pays de desserte, mix d’appareils, campagnes et critères de consentement comparables. Écarter les déploiements partiels. Séparer chaque version, route et format, publier N et le taux de données manquantes. Cumuler les effectifs par valeur croissante et prendre la première classe atteignant ⌈0,75 N⌉. Vérifier la dispersion, les erreurs, le CLS et l’INP réel séparément des délais de navigation. Ne pas combiner des p75 calculés sur des populations différentes.

## Contrôles ciblés et essais écartés

Les [relevés par lot](essais/) sont des vérifications de fonctionnement à un passage, sous charge variable. Le tableau final repose sur des séries distinctes. Les builds publics et privés ont chacun utilisé `pnpm build`, puis `pnpm start`.

- **C, `aa062d5`**. Les dix contrôles publics ont réussi sous Chromium et sous WebKit après correction du répertoire temporaire de lecture. Les 12 mesures sont dans `public.jsonl`. Premier chargement invité mobile de 1 071 146 à 666 256 octets. L’image du premier écran invité est identique pixel par pixel aux deux tailles.
- **B, `87f4da6` avec `5d1f8f1`**. Les 32 étapes dans `eleve.jsonl` atteignent leur marqueur. Onze signaux HTTP ou console sur six lignes dans le contexte sans transcription. Aucun GET du journal sur les quatre ouvertures directes, contre un ou deux. Le document Premium avec historique passe de 33 849 à 8 049 octets et le neuf de 5 934 à 6 264. La médiane ne peut être estimée de manière fiable sur cet essai. La session seule a pris 126,6 ms au lieu de 13,4 ms pour le Premium à chaud sous charge. L’ouverture à froid a pris 8 946 ms au lieu de 4 502. La série alternée sert à trancher.
- **D, `a6f216f`**. Sur les quatre séquences mobiles de `avant-mobile.jsonl` et `navigation-mobile.jsonl`, les lectures privées des deux onglets commencent à la navigation. Sur ordinateur, le préchargement systématique des deux onglets transfère 257 159 octets de JS sur l’accueil neuf dans `navigation-ordinateur.jsonl`. Ce coût a motivé `d7d0b6f`. L’accueil attend désormais un survol ou un focus. Depuis Paco, Progression peut aussi se préparer une fois la navigation commune initialisée depuis 150 ms. Ce délai peut déjà être écoulé à l’entrée dans Paco. Sur réseau réduit ou en économie de données, le code des onglets attend le clic. Le navigateur doit exposer ces informations pour que la détection fonctionne.
- La première version des tests de navigation signalait le POST de fond de `ReminderProvider`, déjà présent sans préchargement. Le contrôle vérifie désormais la commande de rappel (`read` ou `reconcile`, une au plus), l’absence des autres POST, les API privées avant le clic, le nombre de lectures après le clic et la présence du texte saisi. Le test d’authentification distingue une indisponibilité du service (503) d’un départ du compte (403). La durée de conservation en mémoire des lectures au clic est bornée à huit secondes, sans réutilisation après consommation ni entre comptes.

```sh
# Référence, second processus conservé sur 3013
cd /workspace/work/ref
APP_URL=http://127.0.0.1:3013 MM_PERF=1 pnpm start --hostname 127.0.0.1 -p 3013 > ../ab-ref 2>&1
# Premier candidat D, compilé depuis /workspace/perf
APP_URL=http://127.0.0.1:3014 MM_PERF=1 pnpm start --hostname 127.0.0.1 -p 3014
APP_URL=http://127.0.0.1:3011 MM_LOCAL_PORT=3011 MM_PERF=1 pnpm start --hostname 127.0.0.1 -p 3011
APP_URL=http://127.0.0.1:3011 MM_LOCAL_PORT=3011 pnpm e2e e2e/performance.spec.ts e2e/landing-cache.spec.ts
pnpm bench --url http://127.0.0.1:3013 --other http://127.0.0.1:3014 --runs 1 --out ../work/quick --profile mobile --paired --shots
pnpm bench --url http://127.0.0.1:3014 --runs 1 --out ../work/desktopQuick --profile desktop --label D --scenario fresh
```

Le contrôle de l’historique mobile a été pérennisé dans `scripts/perf/history.mjs`. Deux comptes sont utilisés dans un seul contexte Chromium tactile. Pour 1 002 tentatives à la même date, on attend 1 000 résultats sans totaux, puis les deux dernières lignes, les totaux complets et 501 réponses correctes au filtrage. Après retrait des droits, on vérifie la dernière tentative seule et le refus HTTP 403. Sur l’autre compte, une correction de bilan doit être visible après retour puis rechargement. Aucune erreur de page ou console admise.

## Série principale avant corrections

Produit candidat `3b7c324`, banc `dcdd2cd`. Une première série avec le banc `1527d52` a été interrompue au deuxième passage. Progression sur un compte vide proposait déjà le même lien principal vers Paco. Ce seul contrôle risquait de valider le retour à l’accueil avant que la page n’ait changé. Le chronomètre attend désormais aussi le chemin et le portrait de l’introduction de l’accueil. Les [44 lignes de référence](essais/marqueur-avant.jsonl) et les [60 du candidat](essais/marqueur-apres.jsonl) ont été conservées à part, dont deux interactions interrompues par la fermeture du navigateur et treize étapes non atteintes. Le critère renforcé est appliqué aux deux versions à partir du premier passage de la nouvelle série. Le serveur de référence occupe 3013. Le candidat remplace le processus de référence sur 3000 après les tests initiaux. Lancer les commandes du serveur et des contrôles dans des terminaux distincts depuis `/workspace/perf`. Garder les variables XDG précédentes. Rétablir `.env.local` sans surcharge des ports. L’adresse de boucle locale est obligatoire, y compris pour les comptes synthétiques.

```sh
unset MM_LOCAL_PORT APP_URL
pnpm build
MM_PERF=1 pnpm start --hostname 127.0.0.1 > ../work/after-start 2>&1
pnpm lint
pnpm typecheck
pnpm test
pnpm integration
pnpm e2e e2e/performance.spec.ts --output=test-results/smoke-d2
pnpm e2e --workers=3
pnpm exec tsx --env-file=.env.local scripts/perf/history.mjs
```

Pour [WebKit](webkit.md), le moteur vidéo doit pouvoir écrire dans le répertoire temporaire du système. La comparaison des durées est réservée à Chromium. Attendre la fin des compilations et suites avant les mesures. Les fichiers d’entrée du banc sont créés en mode exclusif. Changer de répertoire pour chaque répétition.

```sh
pnpm bench --url http://127.0.0.1:3013 --other http://127.0.0.1:3000 --runs 10 --out ../work/final --paired --shots
node scripts/perf/server.mjs ../work/final/before.jsonl ../work/ab-ref docs/performance/avant.jsonl
node scripts/perf/server.mjs ../work/final/after.jsonl ../work/after-start docs/performance/apres.jsonl
pnpm bench:compare docs/performance/avant.jsonl docs/performance/apres.jsonl docs/performance/comparaison.md > ../work/comparison.json
```

Le banc alterne A puis B aux passages impairs et B puis A aux passages pairs, sur les mêmes comptes, en commençant par le mobile. Avec `--paired`, il ouvre simultanément deux contextes de la **même version**, invité et connecté puis neuf et Premium. Les deux versions ne sont jamais mesurées en même temps. Cela limite la durée du test et crée de la contention sur ce poste partagé. Les chiffres caractérisent ce profil de charge. Pour isoler une seule visite, omettre `--paired`. Les captures de la première itération se font après la mesure de chaque écran à cache initial vide. Utiliser par exemple `--scenario fresh,heavy --profile mobile --label reference --otherLabel candidat` pour cibler l’espace privé. Les quatre scénarios sélectionnables sont `guest`, `connected`, `fresh` et `heavy`.

Dans cette série, `calls` inclut les requêtes Fetch, XHR et API du site, dont la vérification privée du bouton. Chromium classe le préchargement HTML de `/api/session` dans Other. Les premières sondes ne l’incluaient que dans les totaux et dans les traces côté serveur des personnes connectées. `anticipations` et `preloadBytes` désignent uniquement les requêtes signalées Next ou Purpose. Les modules associés et la vérification du bouton entrent dans le bilan du chargement. `unfinished` signale les transferts non terminés à la fin de la fenêtre. Une réponse arrivée plus tard peut échapper au détail HTTP. `cancelled` compte les annulations du navigateur à part. `networkErrors` indique les autres échecs réseau. `errors` additionne ces derniers, les codes HTTP ≥ 400, les erreurs de page et les messages console de niveau erreur. Le rapport distingue ces signaux des échecs de parcours.

Pour contrôler les en-têtes sans imprimer de cookie, utiliser par exemple les sondes locales suivantes.

```sh
for url in http://127.0.0.1:3013/ http://127.0.0.1:3000/ http://127.0.0.1:3000/api/session
do
  curl -sS -D - -o /dev/null "$url" | grep -Ei 'HTTP/|^cache-control:|^vary:|^x-nextjs-cache:|^X-Robots-Tag:'
done
```
### Compléments et répétition

Deux séquences de référence ont dépassé le délai de 15 secondes sur leur première page, mobile Premium direct au passage 1 et ordinateur connecté sur le site public au passage 7. Le banc a conservé les délais dépassés et les étapes non atteintes. Par prudence, `series.mjs` annote également les observations à chaud correspondantes `cache-unconfirmed` et garde leurs valeurs brutes. Elles sont exclues des quantiles. Deux passages complémentaires conservent le même appariement et les mêmes règles, chacun avec ses comptes jetables. Une nouvelle série complète est séparée de la première pour contrôler les alertes. Les numéros 11 et 12 des compléments identifient les lancements additionnels. Les chemins `joint-*` contiennent encore les clés de corrélation éphémères et restent hors Git.

```sh
pnpm bench --url http://127.0.0.1:3013 --other http://127.0.0.1:3000 --runs 1 --out ../work/extra --scenario fresh,heavy --profile mobile --paired --shots
pnpm bench --url http://127.0.0.1:3013 --other http://127.0.0.1:3000 --runs 1 --out ../work/extraPc --scenario guest,connected --profile desktop --paired --shots
node scripts/perf/series.mjs ../work/joint-a.jsonl ../work/final/before.jsonl ../work/extra/before.jsonl ../work/extraPc/before.jsonl
node scripts/perf/series.mjs ../work/joint-b.jsonl ../work/final/after.jsonl ../work/extra/after.jsonl ../work/extraPc/after.jsonl
node scripts/perf/server.mjs ../work/joint-a.jsonl ../work/ab-ref docs/performance/avant.jsonl
node scripts/perf/server.mjs ../work/joint-b.jsonl ../work/after-start docs/performance/apres.jsonl
pnpm bench:compare docs/performance/avant.jsonl docs/performance/apres.jsonl docs/performance/comparaison.md > ../work/joint.json

pnpm bench --url http://127.0.0.1:3013 --other http://127.0.0.1:3000 --runs 10 --out ../work/repeat --profile mobile,desktop --paired --shots
node scripts/perf/series.mjs ../work/repeat-a.jsonl ../work/repeat/before.jsonl
node scripts/perf/series.mjs ../work/repeat-b.jsonl ../work/repeat/after.jsonl
node scripts/perf/server.mjs ../work/repeat-a.jsonl ../work/ab-ref docs/performance/controle-avant.jsonl
node scripts/perf/server.mjs ../work/repeat-b.jsonl ../work/after-start docs/performance/controle-apres.jsonl
pnpm bench:compare docs/performance/controle-avant.jsonl docs/performance/controle-apres.jsonl docs/performance/controle.md > ../work/repeat.json
```

### Diagnostic du premier affichage

Le banc `2398e65` ajoute un observateur de la première peinture sur la page publique. `fcpView` indique si le bouton du premier média (`landing`) ou le message d’attente (`loading`) était visible à la notification. Les autres cas restent indéterminés. `lastResponse` conserve le dernier temps de fin de réponse pour quelques catégories fixes de ressources depuis la navigation, sans URL ni arguments. Le banc relève aussi l’étape en cas de délai dépassé. La sonde a d’abord été employée sur les deux versions de la première campagne, sans concurrence entre les contextes et sans les captures.

```sh
pnpm bench --url http://127.0.0.1:3013 --other http://127.0.0.1:3000 --runs 10 --out ../work/solo --scenario connected
node scripts/perf/series.mjs ../work/solo-a.jsonl ../work/solo/before.jsonl
node scripts/perf/series.mjs ../work/solo-b.jsonl ../work/solo/after.jsonl
node scripts/perf/server.mjs ../work/solo-a.jsonl ../work/ab-ref docs/performance/isole-avant.jsonl
node scripts/perf/server.mjs ../work/solo-b.jsonl ../work/after-start docs/performance/isole-apres.jsonl
pnpm bench:compare docs/performance/isole-avant.jsonl docs/performance/isole-apres.jsonl docs/performance/isole.md > ../work/solo.json
```

## Première validation des corrections de chargement

Les modifications de chargement sont celles du commit `35d3a71`. Le serveur de référence est inchangé. Le serveur du candidat a été arrêté avant reconstruction dans son worktree. Les tests sont relancés avec le dernier banc `2398e65`. Les profils et critères d’arrêt restent ceux de la première campagne. Les diagnostics de peinture complètent les métriques et n’entrent pas dans le calcul du délai utile.

```sh
pnpm lint
pnpm test
pnpm build
pnpm typecheck
MM_PERF=1 pnpm start --hostname 127.0.0.1 > ../work/correct-start 2>&1
pnpm integration
pnpm e2e --workers=3
PLAYWRIGHT_BROWSERS_PATH=/workspace/work/webkit pnpm e2e --config=playwright.webkit.config.ts e2e/public.spec.ts e2e/progression.spec.ts e2e/journal.spec.ts e2e/landing-cache.spec.ts e2e/performance.spec.ts --grep-invert 'Dictée' --output=test-results/correct-wk
pnpm bench --url http://127.0.0.1:3013 --other http://127.0.0.1:3000 --runs 10 --out ../work/last --paired --shots
node scripts/perf/series.mjs ../work/last-a.jsonl ../work/last/before.jsonl
node scripts/perf/series.mjs ../work/last-b.jsonl ../work/last/after.jsonl
node scripts/perf/server.mjs ../work/last-a.jsonl ../work/ab-ref docs/performance/final-avant.jsonl
node scripts/perf/server.mjs ../work/last-b.jsonl ../work/correct-start docs/performance/final-apres.jsonl
pnpm bench:compare docs/performance/final-avant.jsonl docs/performance/final-apres.jsonl docs/performance/final.md > ../work/last.json
```

Ces résultats intermédiaires sont publiés sous [correction.md](correction.md) avec les [mesures de référence](correction-avant.jsonl) et les [mesures du candidat](correction-apres.jsonl). Le candidat a dépassé 15 secondes sur trois visites connectées de la page publique sur ordinateur à cache vide, passages 2, 6 et 7. Le document est engagé mais la condition interactive échoue. La tentative de capture de diagnostic échoue aussi. Aucun message d’erreur console, de page ou HTTP ne l’explique. Les trois parcours chauds suivants téléchargent encore des ressources et sont exclus par prudence. Le profil concerné conserve donc 7/10 essais valides pour chacun des deux états de cache sur cette seule série. La série mobile a 10/10 partout. Les deux versions sont rejouées en entier après la correction de session.

## Vérification de la session et de la reprise après un blocage vidéo

Le test ajouté au commit `19ed903` suspend les scripts du document avant l’hydratation et retire la session pendant ce temps. Il reproduit la défaillance sur `35d3a71`. La réponse des rappels vaut 403 et l’onglet ne revalide pas le compte. Le second scénario force un 403 suivi d’une panne Auth au moment de la vérification. Il attend la réponse 503 avant de continuer la saisie dans Paco. Les interceptions des deux scénarios utilisent un contexte sans service worker. WebKit affiche le statut de chargement tant que les modules sont suspendus. Son test `ec18f42` retarde donc la livraison du document après son rendu authentifié. Voir les [détails par moteur](webkit.md). La correction `f9fa326` ne change que le traitement d’un refus. Aucun délai, filtrage d’échec ou marqueur de succès n’a été modifié. Le banc `db47e56` enregistre aussi les compteurs réseau partiels en cas d’échec, dont le début et la fin des transferts et les statuts du document et de la session lorsqu’ils sont connus.

```sh
# Tests du worktree livré, serveur du candidat précédent encore sur 3000
pnpm e2e e2e/performance.spec.ts --grep 'Déconnexion entre le HTML' --output=test-results/before-session
# Arrêter uniquement ce serveur. Reconstruire le candidat puis lancer son serveur dans un terminal séparé
pnpm lint
pnpm test
pnpm build
pnpm typecheck
MM_PERF=1 pnpm start --hostname 127.0.0.1 > ../work/safe-start 2>&1
pnpm e2e e2e/performance.spec.ts -g 'Session de l’élève' --output=test-results/after-session
pnpm exec tsx --env-file=.env.local scripts/perf/history.mjs
pnpm integration
pnpm e2e --workers=3
PLAYWRIGHT_BROWSERS_PATH=/workspace/work/webkit pnpm e2e --config=playwright.webkit.config.ts e2e/public.spec.ts e2e/progression.spec.ts e2e/journal.spec.ts e2e/landing-cache.spec.ts e2e/performance.spec.ts --grep-invert 'Dictée' --output=test-results/safe-wk
# Pour le dernier build, conserver le premier journal de processus après arrêt de son serveur
mv ../work/safe-start ../work/safety-first-start
# Refaire les contrôles avec la reprise de lecture du défi (55ad0d6)
pnpm lint
pnpm test
pnpm build
pnpm typecheck
MM_PERF=1 pnpm start --hostname 127.0.0.1 > ../work/safe-start 2>&1
pnpm exec tsx --env-file=.env.local scripts/perf/history.mjs
pnpm integration
pnpm e2e --workers=3
export PLAYWRIGHT_BROWSERS_PATH=/workspace/work/webkit
pnpm e2e --config=playwright.webkit.config.ts e2e/public.spec.ts -g 'Défi public' --repeat-each=3 --output=test-results/media-replay
pnpm e2e --config=playwright.webkit.config.ts e2e/public.spec.ts e2e/progression.spec.ts e2e/journal.spec.ts e2e/landing-cache.spec.ts e2e/performance.spec.ts --grep-invert 'Dictée' --output=test-results/media-wk
```

## Série finale

Le produit mesuré est `55ad0d6`. Les mesures sont lancées une fois les suites terminées. Les contrôles du lecteur et l’analyse de la reprise sont dans [la note WebKit](webkit.md).

```sh
# Conserver séparément les résultats des deux builds
mv docs/performance/final-avant.jsonl docs/performance/correction-avant.jsonl
mv docs/performance/final-apres.jsonl docs/performance/correction-apres.jsonl
mv docs/performance/final.md docs/performance/correction.md
pnpm bench --url http://127.0.0.1:3013 --other http://127.0.0.1:3000 --runs 10 --out ../work/release --paired --shots
node scripts/perf/series.mjs ../work/release-a.jsonl ../work/release/before.jsonl
node scripts/perf/series.mjs ../work/release-b.jsonl ../work/release/after.jsonl
node scripts/perf/server.mjs ../work/release-a.jsonl ../work/ab-ref docs/performance/final-avant.jsonl
node scripts/perf/server.mjs ../work/release-b.jsonl ../work/safe-start docs/performance/final-apres.jsonl
pnpm bench:compare docs/performance/final-avant.jsonl docs/performance/final-apres.jsonl docs/performance/final.md > ../work/release.json
```

Les chemins sous `docs/performance` correspondent à une exécution de travail. Utiliser une copie jetable du dépôt ou remplacer ces destinations par des chemins de sortie neufs afin de conserver les fichiers livrés.

## Compléments et diagnostics de la dernière série

Les deux compléments sur ordinateur ajoutent les passages 11 et 12 avec de nouveaux comptes synthétiques, les mêmes serveurs et les deux versions à chaque fois. Les résultats réunis gardent les trois dépassements du délai de 15 s. Aucun serveur n’a été redémarré entre le début de cette série et les compléments. Les exécutions suivantes omettent `--paired` pour observer un contexte à la fois. Elles omettent aussi les captures. Elles ont leur propre comparateur et restent hors des p75 de la série principale.

```sh
pnpm bench --url http://127.0.0.1:3013 --other http://127.0.0.1:3000 --runs 1 --out ../work/release-extra-1 --scenario guest,connected --profile desktop --paired --shots
pnpm bench --url http://127.0.0.1:3013 --other http://127.0.0.1:3000 --runs 1 --out ../work/release-extra-2 --scenario fresh,heavy --profile desktop --paired --shots
node scripts/perf/series.mjs ../work/assembled-1-a.jsonl ../work/release/before.jsonl ../work/release-extra-1/before.jsonl ../work/release-extra-2/before.jsonl
node scripts/perf/server.mjs ../work/assembled-1-a.jsonl ../work/ab-ref docs/performance/final-avant.jsonl
node scripts/perf/series.mjs ../work/assembled-1-b.jsonl ../work/release/after.jsonl ../work/release-extra-1/after.jsonl ../work/release-extra-2/after.jsonl
node scripts/perf/server.mjs ../work/assembled-1-b.jsonl ../work/safe-start docs/performance/final-apres.jsonl
pnpm bench:compare docs/performance/final-avant.jsonl docs/performance/final-apres.jsonl docs/performance/final.md > ../work/release.json
pnpm bench --url http://127.0.0.1:3013 --other http://127.0.0.1:3000 --runs 10 --out ../work/isolated-release --scenario connected --profile desktop
node scripts/perf/series.mjs ../work/isolated-release-a.jsonl ../work/isolated-release/before.jsonl
node scripts/perf/server.mjs ../work/isolated-release-a.jsonl ../work/ab-ref docs/performance/bureau-isole-avant.jsonl
node scripts/perf/series.mjs ../work/isolated-release-b.jsonl ../work/isolated-release/after.jsonl
node scripts/perf/server.mjs ../work/isolated-release-b.jsonl ../work/safe-start docs/performance/bureau-isole-apres.jsonl
pnpm bench:compare docs/performance/bureau-isole-avant.jsonl docs/performance/bureau-isole-apres.jsonl docs/performance/bureau-isole.md > ../work/bureau-isole.json
pnpm bench --url http://127.0.0.1:3013 --other http://127.0.0.1:3000 --runs 10 --out ../work/mobile-diagnostic --scenario fresh,heavy --profile mobile
node scripts/perf/series.mjs ../work/mobile-diagnostic-a.jsonl ../work/mobile-diagnostic/before.jsonl
node scripts/perf/server.mjs ../work/mobile-diagnostic-a.jsonl ../work/ab-ref docs/performance/mobile-isole-avant.jsonl
node scripts/perf/series.mjs ../work/mobile-diagnostic-b.jsonl ../work/mobile-diagnostic/after.jsonl
node scripts/perf/server.mjs ../work/mobile-diagnostic-b.jsonl ../work/safe-start docs/performance/mobile-isole-apres.jsonl
pnpm bench:compare docs/performance/mobile-isole-avant.jsonl docs/performance/mobile-isole-apres.jsonl docs/performance/mobile-isole.md > ../work/mobile-isole.json
```

## Contrôle sans le prérendu public et essai du retour arrière

La variante de contrôle provient du même produit que `55ad0d6`. Le retrait du prérendu préserve la reprise de lecture WebKit. Cette vérification fonctionnelle en parallèle des autres suites ne fournit aucun p75. Créer une copie vierge et garder les valeurs locales de test hors de Git. Les commandes supposent le répertoire de travail décrit plus haut et des destinations libres.

```sh
mkdir ../work/variant
(
  export GIT_INDEX_FILE=/workspace/work/verify-without-static
  git read-tree 0df984c
  for c in 35d3a71 aa062d5; do
    git diff --binary "$c^" "$c" | git apply --cached --3way -R
  done
  git checkout-index -a --prefix=/workspace/work/variant/
)
cp .env.local ../work/variant/
cd ../work/variant
export APP_URL=http://127.0.0.1:3011 MM_LOCAL_PORT=3011
pnpm install --frozen-lockfile --offline
pnpm build
MM_PERF=1 pnpm start --hostname 127.0.0.1 -p 3011 > ../variant-start 2>&1 &
# Attendre le démarrage avant les contrôles.
pnpm typecheck
pnpm e2e e2e/public.spec.ts e2e/performance.spec.ts e2e/progression.spec.ts --workers=2 --output=test-results/variant
pnpm bench --url http://127.0.0.1:3011 --runs 1 --profile mobile --out ../variant-smoke --label eleve
node scripts/perf/server.mjs ../variant-smoke/eleve.jsonl ../variant-start /workspace/perf/docs/performance/essais/variante-eleve.jsonl
```

Sur le candidat avec prérendu à `0819028`, le retour du navigateur vers Progression sans filtre de date déclenche la lecture au moment du parcours réel de l’historique. Revenir au worktree principal dans un autre terminal. Conserver la référence sur le port 3013. Arrêter uniquement le serveur du candidat précédent sur le port 3000 avant de reconstruire. Les vérifications fonctionnelles peuvent se chevaucher. Lancer la nouvelle comparaison seulement quand elles sont terminées, sans captures ni contextes simultanés.

```sh
cd /workspace/perf
pnpm lint
pnpm test
pnpm build
pnpm typecheck
MM_PERF=1 pnpm start --hostname 127.0.0.1 > ../work/back-start 2>&1 &
# Attendre le démarrage avant les contrôles.
pnpm e2e e2e/performance.spec.ts --output=test-results/traversal
pnpm exec tsx --env-file=.env.local scripts/perf/history.mjs
PLAYWRIGHT_BROWSERS_PATH=/workspace/work/webkit pnpm e2e --config=playwright.webkit.config.ts e2e/performance.spec.ts e2e/progression.spec.ts --output=test-results/back-wk
pnpm integration
pnpm e2e --workers=4
pnpm bench --url http://127.0.0.1:3013 --other http://127.0.0.1:3000 --runs 10 --out ../work/back-mobile --scenario fresh --profile mobile
node scripts/perf/series.mjs ../work/back-a.jsonl ../work/back-mobile/before.jsonl
node scripts/perf/series.mjs ../work/back-b.jsonl ../work/back-mobile/after.jsonl
node scripts/perf/server.mjs ../work/back-a.jsonl ../work/ab-ref docs/performance/retour-avant.jsonl
node scripts/perf/server.mjs ../work/back-b.jsonl ../work/back-start docs/performance/retour-apres.jsonl
pnpm bench:compare docs/performance/retour-avant.jsonl docs/performance/retour-apres.jsonl docs/performance/retour.md > ../work/back.json
```

## Vérification du retrait du prérendu

Une fois les suites, la mesure du retour et la vérification rapide de la variante terminées, comparer directement le rendu dynamique des deux versions. La référence reste sur le port 3013, le contrôle sans prérendu sur 3011. Les deux profils et les deux états de cache sont conservés. Un seul contexte est actif à la fois.

```sh
pnpm bench --url http://127.0.0.1:3013 --other http://127.0.0.1:3011 --runs 10 --out ../work/variant-compare --scenario connected
node scripts/perf/series.mjs ../work/variant-a.jsonl ../work/variant-compare/before.jsonl
node scripts/perf/series.mjs ../work/variant-b.jsonl ../work/variant-compare/after.jsonl
node scripts/perf/server.mjs ../work/variant-a.jsonl ../work/ab-ref docs/performance/dynamique-avant.jsonl
node scripts/perf/server.mjs ../work/variant-b.jsonl ../work/variant-start docs/performance/dynamique-apres.jsonl
pnpm bench:compare docs/performance/dynamique-avant.jsonl docs/performance/dynamique-apres.jsonl docs/performance/dynamique.md > ../work/dynamique.json
```

Le LCP à chaud sur mobile a franchi le seuil d’alerte. La répétition reprend sans changement les deux profils et les deux états de cache du navigateur.

```sh
pnpm bench --url http://127.0.0.1:3013 --other http://127.0.0.1:3011 --runs 10 --out ../work/variant-repeat --scenario connected
node scripts/perf/series.mjs ../work/variant-repeat-a.jsonl ../work/variant-repeat/before.jsonl
node scripts/perf/series.mjs ../work/variant-repeat-b.jsonl ../work/variant-repeat/after.jsonl
node scripts/perf/server.mjs ../work/variant-repeat-a.jsonl ../work/ab-ref docs/performance/dynamique-bis-avant.jsonl
node scripts/perf/server.mjs ../work/variant-repeat-b.jsonl ../work/variant-start docs/performance/dynamique-bis-apres.jsonl
pnpm bench:compare docs/performance/dynamique-bis-avant.jsonl docs/performance/dynamique-bis-apres.jsonl docs/performance/dynamique-bis.md > ../work/dynamique-bis.json
```

Le dépassement du délai d’une visite à cache vide rend aussi le cache de la visite suivante incertain. Pour conserver ces deux lignes et obtenir au moins dix mesures valides par état, ajouter un passage sur les deux versions. Les commandes ci-dessous ont régénéré les fichiers de la répétition en incluant la série entière et le complément.

```sh
pnpm bench --url http://127.0.0.1:3013 --other http://127.0.0.1:3011 --runs 1 --out ../work/variant-extra --profile mobile --scenario connected
node scripts/perf/series.mjs ../work/variant-total-a.jsonl ../work/variant-repeat/before.jsonl ../work/variant-extra/before.jsonl
node scripts/perf/series.mjs ../work/variant-total-b.jsonl ../work/variant-repeat/after.jsonl ../work/variant-extra/after.jsonl
node scripts/perf/server.mjs ../work/variant-total-a.jsonl ../work/ab-ref docs/performance/dynamique-bis-avant.jsonl
node scripts/perf/server.mjs ../work/variant-total-b.jsonl ../work/variant-start docs/performance/dynamique-bis-apres.jsonl
pnpm bench:compare docs/performance/dynamique-bis-avant.jsonl docs/performance/dynamique-bis-apres.jsonl docs/performance/dynamique-bis.md > ../work/dynamique-bis.json
```

## Vérifier les calculs complémentaires

Depuis la racine du worktree livré avec Node 24, la commande suivante donne les effectifs, la médiane et le p75 en millisecondes du parcours privé à cinq étapes. La fenêtre « Accueil → Progression » exclut les retours et le rechargement. Une étape requise absente écarte la séquence de cette seule analyse. Le contrôle final compte les documents où les intervalles de profil, d’historique et de droits se recouvrent, puis les lectures du journal effectuées par le navigateur pendant l’ouverture de l’accueil.

```sh
node <<'NODE'
const fs = require("node:fs");
const actions = ["home","paco","text","audio","progression"];
const p75 = v => v[Math.ceil(0.75 * v.length) - 1];
function median(v) {
  const i = Math.floor(v.length / 2);
  return v.length % 2 ? v[i] : (v[i-1] + v[i]) / 2;
}
for (const version of ["avant", "apres"]) {
  const file = "docs/performance/final-" + version + ".jsonl";
  const rows = fs.readFileSync(file, "utf8").trim().split("\n").map(s => JSON.parse(s));
  const usable = rows.filter(r => !r.failed && actions.includes(r.scenario));
  const groups = Object.groupBy(usable, r => [r.environment, r.profile, r.cache, r.account].join("/"));
  for (const [key, list] of Object.entries(groups)) {
    const runs = Object.values(Object.groupBy(list, r => r.run));
    const totals = runs.filter(rs =>
      actions.every(s => rs.filter(r => r.scenario === s && Number.isFinite(r.ms)).length === 1)
    ).map(rs => rs.reduce((sum,r) => sum + r.ms, 0)).sort((a,b) => a-b);
    console.log(version, key, totals.length, median(totals), p75(totals));
  }
  const home = usable.filter(r => r.scenario === "home");
  const docs = home.map(r => r.server?.find(s => s.route === "/app" &&
    s.intervals.some(i => i.step === "history"))).filter(Boolean);
  const overlap = docs.filter(d => {
    const three = ["profile","history","rights"].map(name => d.intervals.find(i => i.step === name));
    return three.every(Boolean) &&
      Math.max(...three.map(i => i.at)) < Math.min(...three.map(i => i.at + i.ms));
  });
  const calls = home.map(r => r.calls["GET /api/journal"] ?? 0);
  console.log(version, "chevauchements / documents / accueils", overlap.length, docs.length, home.length);
  console.log("GET journal / accueils avec répétition", calls.reduce((x,y) => x+y,0), calls.filter(n => n>1).length);
}
NODE
```

La commande ci-dessous compare les captures finales après décodage RVB, sans compression supplémentaire ni seuil de couleur. Sharp est chargé depuis l’installation locale de Next. Les colonnes donnent le nombre de pixels différents, leur part en pourcentage, puis les deux coins du rectangle qui les contient. Pour refaire le contrôle sur une autre série, remplacer le chemin par le répertoire de sortie du banc lancé avec `--shots`.

```sh
node - docs/performance/captures-finales <<'NODE'
const fs = require("node:fs");
const path = require("node:path");
const sharp = require(require.resolve("sharp", {paths:[fs.realpathSync("node_modules/next")]}));
const dir=process.argv[2];
(async()=>{
for(const name of fs.readdirSync(dir).filter(n=>n.startsWith("before-")&&n.endsWith(".png"))){
 const after=name.replace("before-","after-");
 if(!fs.existsSync(path.join(dir,after))) continue;
 const [a,b]=await Promise.all([name,after].map(s=>sharp(path.join(dir,s)).removeAlpha().raw().toBuffer({resolveWithObject:true})));
 const {width:w,height:h}=a.info;
 if(w!==b.info.width||h!==b.info.height) throw Error("Taille différente");
 let d=0,x1=w,y1=h,x2=0,y2=0;
 for(let i=0;i<w*h;i++){
 const j=3*i;
 if(a.data[j]===b.data[j] && a.data[j+1]===b.data[j+1] && a.data[j+2]===b.data[j+2]) continue;
 d++; const x=i%w,y=Math.floor(i/w);
 x1=Math.min(x,x1);y1=Math.min(y,y1);x2=Math.max(x,x2);y2=Math.max(y,y2);
 }
 console.log(name,d,(100*d/w/h).toFixed(3),d?[x1,y1,x2,y2].join(","):"-");
}
})();
NODE
```

### Diffs à examiner séparément

Le dossier de travail contient le diff complet `test-results/monmono-perf.patch`, captures et résultats compris. Les trois autres diffs excluent les documents de performance. Les utiliser sur la référence `4bc6d014` avec `git apply --check` avant chaque application.

1. `01-eleve-media.patch` contient les changements élève, la reprise vidéo, les contrôles et les outils. Il maintient la page publique dynamique et le traitement de la session par le serveur. Cette variante a été compilée, typée, testée et parcourue une fois sur mobile, puis comparée à la référence sur la page publique connectée.
2. `02-accueil-public.patch` ajoute au premier diff le prérendu de la page publique, la session privée et les changements d’images. Ces deux diffs reconstituent le produit mesuré dans la dernière campagne complète. Garder le second hors du périmètre d’intégration pour le moment.
3. `03-retour.patch` ajoute le correctif du retour arrière et les assertions associées. On peut l’appliquer après le premier diff, indépendamment du second. Les trois diffs reconstituent exactement les sources de la branche livrée.

La combinaison 01 et 03 seule doit faire l’objet d’une campagne complète avant toute décision. Aucun p75 de la branche complète ne lui est attribué. Playwright peut nettoyer le répertoire temporaire. Pour régénérer les diffs, utiliser les commandes suivantes depuis le dernier commit livré dans le dépôt qui contient cet historique.

```sh
set -eu
mkdir -p test-results
base=4bc6d014617596015535d524309481c45ca20f14
git diff --binary "$base" HEAD > test-results/monmono-perf.patch
# Un index distinct préserve le dépôt et tous les changements en cours.
tmp=$(mktemp -d test-results/index.XXXXXX)
export GIT_INDEX_FILE="$PWD/$tmp/index"
git read-tree 0df984c
for c in 35d3a71 aa062d5; do
  git diff --binary "$c^" "$c" | git apply --cached --3way -R
done
split=$(git write-tree)
git diff --binary "$base" "$split" -- . ':!docs/performance' > test-results/01-eleve-media.patch
git diff --binary "$split" 0df984c -- . ':!docs/performance' > test-results/02-accueil-public.patch
git diff --binary 0df984c 0819028 -- . ':!docs/performance' > test-results/03-retour.patch
git read-tree "$base"
git apply --cached --check test-results/monmono-perf.patch
git apply --cached test-results/01-eleve-media.patch
git diff --cached --exit-code "$split" -- . ':!docs/performance'
git apply --cached test-results/03-retour.patch
git apply --cached test-results/02-accueil-public.patch
git diff --cached --exit-code HEAD -- . ':!docs/performance'
```
