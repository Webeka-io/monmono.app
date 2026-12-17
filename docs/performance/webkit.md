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

Un premier lancement a échoué avant l’extraction de libgles2. Après extraction, l’ouverture d’une page synthétique a réussi. Un appui tactile a modifié le contenu attendu et `canPlayType` a renvoyé « probably » pour MP4 H.264 / AAC. Les scénarios réels de lecture restent à valider par Playwright.
