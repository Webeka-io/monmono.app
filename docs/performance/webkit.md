## WebKit mobile en local

Le moteur Playwright 1.66.0 est WebKit 27.2, révision 2405. L’émulation iPhone 13 conserve la zone 390 × 844 du projet, en français et à l’heure de Paris. Ce test Linux ne couvre pas un vrai iPhone.

```sh
cd /workspace/perf
export PLAYWRIGHT_BROWSERS_PATH=/workspace/work/webkit XDG_CACHE_HOME=/workspace/work/cache XDG_DATA_HOME=/workspace/work/data
unset SUPABASE_ACCESS_TOKEN ELEVENLABS_API_KEY PACO_OPENAI_API_KEY VERCEL_TOKEN
pnpm exec playwright install webkit
```

Le téléchargement a réussi. Le contrôle automatique des bibliothèques signalait six absences, dont deux pour GTK en mode graphique. Sur ce poste Debian 13 amd64, sans modification du système, le moteur WPE sans affichage utilise les bibliothèques ci-dessous. Les archives proviennent de la source configurée dans `/etc/apt/sources.list.d/caas-snapshot.list`. Commandes de vérification et d’extraction dans le cache propre à Playwright.

```sh
mkdir -p /workspace/work/infra
cd /workspace/work/infra
set -eo pipefail
src=https://snapshot.debian.org/archive/debian/20261117T190000Z
curl -fsSL --max-time 30 "$src/dists/trixie/InRelease" -o InRelease
sqv --keyring=/usr/share/keyrings/debian-archive-keyring.gpg --output=checked.release --cleartext InRelease
curl -fsSL --max-time 60 "$src/dists/trixie/main/binary-amd64/Packages.xz" -o Packages.xz
awk 'length($1)==64 && $3=="main/binary-amd64/Packages.xz" {print $1"  Packages.xz"}' checked.release | sha256sum --check
xzcat Packages.xz | awk 'BEGIN{RS=""; FS="\n"} $1~"^Package: (libhyphen0|libmanette-0.2-0|libharfbuzz-icu0)$" {print $0"\n"}' > checked.packages
if ! ldconfig -p | grep -q 'libhidapi-hidraw.so.0'; then
  xzcat Packages.xz | awk 'BEGIN{RS=""; FS="\n"} $1=="Package: libhidapi-hidraw0" {print $0"\n"}' >> checked.packages
fi
mkdir -p webkitlibs
awk '/^Filename:/ {p=$2} /^SHA256:/ {print p" "$2}' checked.packages | while read path digest; do
  file=${path##*/}
  curl -fsSL --max-time 30 "$src/$path" -o "$file"
  echo "$digest  $file" | sha256sum --check
  dpkg-deb --fsys-tarfile "$file" | tar -x -C webkitlibs --wildcards --strip-components=4 './usr/lib/x86_64-linux-gnu/*.so.*'
done
w=../webkit/webkit-2405/minibrowser-wpe
cp -an webkitlibs/* "$w/sys/lib/"
LD_LIBRARY_PATH=$w/lib:$w/sys/lib ldd $w/bin/MiniBrowser | grep 'not found' || true
xzcat Packages.xz | awk 'BEGIN{RS=""; FS="\n"} $1=="Package: libgles2" {print $0"\n"}' > checked.gles
awk '/^Filename:/ {p=$2} /^SHA256:/ {print p" "$2}' checked.gles | while read path digest; do
  file=${path##*/}
  curl -fsSL --max-time 30 "$src/$path" -o "$file"
  echo "$digest  $file" | sha256sum --check
  dpkg-deb --fsys-tarfile "$file" | tar -x -C webkitlibs --wildcards --strip-components=4 './usr/lib/x86_64-linux-gnu/*.so.*'
done
cp -an webkitlibs/* "$w/sys/lib/"
cd /workspace/perf
pnpm e2e --config=playwright.webkit.config.ts --list
MM_LOCAL_PORT=3011 pnpm e2e --config=playwright.webkit.config.ts --list e2e/public.spec.ts
```

Un premier lancement a échoué avant l’extraction de libgles2. Après extraction, l’ouverture d’une page synthétique a réussi. Un appui tactile a modifié le contenu attendu et `canPlayType` a renvoyé « probably » pour MP4 H.264 / AAC. La suite des contrôles porte sur la lecture réelle dans Playwright.

## Vérification des scénarios réels

Le lecteur système ouvre un fichier temporaire `/var/tmp/WebKit-Media-XXXXXX`. Au premier essai, le téléchargement MP4 a abouti, mais GStreamer n’avait pas le droit de créer ce fichier. Il a renvoyé le code média 4, malgré un geste actif. En autorisant cette écriture pour les tests locaux, la même vidéo atteint `readyState=4` et avance au premier geste. Le test du lot public seul est passé sur les dix scénarios après reprise des deux cas vidéo.

Le premier essai sur la référence a donné 7 succès et 5 échecs. Les deux vidéos étaient bloquées comme décrit ci-dessus. Les trois interceptions du journal étaient contournées par le service worker. Un contrôle séparé d’une requête a donné 401 via le serveur local, au lieu du 418 imposé par le double, puis 418 après blocage du service worker. Le profil `webkit-interceptions` désactive le worker pour les seuls fichiers `journal` et `landing-cache`. La PWA et les autres parcours conservent le worker. Le test du choix des réponses écrites attend aussi la fin de la sauvegarde, puisque la case se coche avant la réponse du serveur. L’assertion sur la préférence persistée est conservée. Le second passage de référence atteint 12/12. Le cas « Dictée » utilise le MediaRecorder natif de Chromium avec une source synthétique et reste couvert dans la suite complète de ce navigateur.

Commandes depuis le worktree portant les tests. Un serveur à la fois sur 3000, sauf pour la vérification du lot public seul. Sur WebKit, utiliser un exécuteur autorisé à écrire dans le répertoire temporaire des médias.

```sh
export PLAYWRIGHT_BROWSERS_PATH=/workspace/work/webkit
# Référence, premier passage, puis même sélection après correction du dispositif
pnpm e2e --config=playwright.webkit.config.ts e2e/public.spec.ts e2e/progression.spec.ts e2e/journal.spec.ts --grep-invert 'Dictée'
pnpm e2e --config=playwright.webkit.config.ts e2e/public.spec.ts e2e/progression.spec.ts e2e/journal.spec.ts --grep-invert 'Dictée' --output=test-results/before-wk
# Lot public sur 3011
MM_LOCAL_PORT=3011 pnpm e2e --config=playwright.webkit.config.ts e2e/landing-cache.spec.ts e2e/public.spec.ts
MM_LOCAL_PORT=3011 pnpm e2e --config=playwright.webkit.config.ts e2e/public.spec.ts --output=test-results/webkit-video -g 'présentation|Défi public'
# Candidat final
pnpm e2e --config=playwright.webkit.config.ts e2e/public.spec.ts e2e/progression.spec.ts e2e/journal.spec.ts e2e/landing-cache.spec.ts e2e/performance.spec.ts --grep-invert 'Dictée' --output=test-results/after-wk
```

Les 18 cas du candidat passent avec ce profil, dont les six contrôles ajoutés pour le cache, la session et la navigation. Les modes avec et sans économie de données, l’écoute, la pause, la réécoute et la persistance du choix écrit ont été exercés. La validation sur appareil iOS physique reste à faire.

### Retour dans un onglet après déconnexion

Sur le build corrigé, 17/18 au premier passage. Le retour simulé sur l’accueil est resté sur `/app` après 12 s. Le test envoyait l’événement dès qu’un lien présent dans le HTML serveur devenait visible. Cela ne garantit pas que le gestionnaire de retour soit installé. La trace de ce premier essai ne permet pas de trancher la cause. Pour contrôler le parcours déjà ouvert, on a ensuite saisi un brouillon dans Paco et attendu le POST de vérification. Il a renvoyé 403 et l’écran a affiché la connexion. Les trois essais WebKit et un essai Chromium ont conservé à juste titre la destination `?next=%2Fapp%2Fpaco`, alors que l’assertion de l’accueil attendait encore `/connexion`.

La version `717426d` conserve le contrôle exact de la redirection de l’accueil et ajoute celui de Paco. Elle vérifie la saisie effective, le 303 de déconnexion, le 403 de la requête privée, la disparition du champ et de la navigation privée. Les deux étapes sont passées sur les deux moteurs. L’événement de focus est simulé. Le cas particulier d’un changement dans un autre onglet pendant l’hydratation initiale reste à vérifier sur appareil. Aucun changement de code applicatif entre ces essais.

```sh
PLAYWRIGHT_BROWSERS_PATH=/workspace/work/webkit pnpm e2e --config=playwright.webkit.config.ts e2e/performance.spec.ts -g 'Un changement' --repeat-each=3 --output=test-results/focus
pnpm e2e e2e/performance.spec.ts --output=test-results/focus-cr
# Contrôle renforcé
pnpm exec eslint e2e/performance.spec.ts
pnpm typecheck
pnpm e2e e2e/performance.spec.ts --output=test-results/focus-cr-final
PLAYWRIGHT_BROWSERS_PATH=/workspace/work/webkit pnpm e2e --config=playwright.webkit.config.ts e2e/public.spec.ts e2e/progression.spec.ts e2e/journal.spec.ts e2e/landing-cache.spec.ts e2e/performance.spec.ts --grep-invert 'Dictée' --output=test-results/correct-wk
```
