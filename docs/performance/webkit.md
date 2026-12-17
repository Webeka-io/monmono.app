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

La version `717426d` conserve le contrôle exact de la redirection de l’accueil et ajoute celui de Paco. Elle vérifie la saisie effective, le 303 de déconnexion, le 403 de la requête privée, la disparition du champ et de la navigation privée. Les deux étapes sont passées sur les deux moteurs. L’événement de focus est simulé. Ces essais portent sur un onglet déjà interactif, sans changement de code applicatif entre les essais. Le cas plus précoce est détaillé ci-dessous.

```sh
PLAYWRIGHT_BROWSERS_PATH=/workspace/work/webkit pnpm e2e --config=playwright.webkit.config.ts e2e/performance.spec.ts -g 'Un changement' --repeat-each=3 --output=test-results/focus
pnpm e2e e2e/performance.spec.ts --output=test-results/focus-cr
# Contrôle renforcé
pnpm exec eslint e2e/performance.spec.ts
pnpm typecheck
pnpm e2e e2e/performance.spec.ts --output=test-results/focus-cr-final
PLAYWRIGHT_BROWSERS_PATH=/workspace/work/webkit pnpm e2e --config=playwright.webkit.config.ts e2e/public.spec.ts e2e/progression.spec.ts e2e/journal.spec.ts e2e/landing-cache.spec.ts e2e/performance.spec.ts --grep-invert 'Dictée' --output=test-results/correct-wk
```

### Déconnexion pendant l’hydratation

L’essai Chromium retarde les scripts de l’espace élève jusqu’après la réception du HTML privé, puis déconnecte le compte avant de les libérer. Sur `35d3a71`, on observe un 403 des rappels puis aucune vérification des droits. Après `f9fa326`, les deux refus sont observés et l’onglet affiche la connexion sans aucun événement de focus. La vérification réutilise le refus de la requête habituelle. Le chemin sans refus ne provoque aucun nouveau contrôle. Le second scénario laisse une saisie en cours pendant une réponse 503 simulée et vérifie qu’il reste possible d’ajouter du texte.

Sur WebKit, bloquer tous les scripts ou le seul module du layout empêche aussi l’apparition du lien pendant les 12 secondes du test. La page affiche encore « Chargement… » et la déconnexion n’a même pas eu lieu. Le commit `ec18f42` intercepte donc la réponse HTML authentifiée après sa production par le serveur. Il attend que la session ait été retirée avant de la remettre au navigateur. Les deux moteurs reçoivent ainsi le HTML calculé avec l’identité précédente avant que le JavaScript de l’espace élève ne puisse vérifier les droits. Les assertions portent sur le lien de l’accueil, le 303 de déconnexion, les deux refus 403 ordonnés avec l’en-tête du bon compte, la destination `/connexion` et la disparition de l’espace élève. Le cas isolé réussit. La vérification se termine après la réponse serveur. Une page déjà livrée peut rester affichée pendant cette attente. Cette garantie suppose JavaScript actif et connexion disponible.

```sh
export PLAYWRIGHT_BROWSERS_PATH=/workspace/work/webkit
# Diagnostic, avec retard du seul module du layout puis de la réponse HTML
pnpm e2e --config=playwright.webkit.config.ts e2e/performance.spec.ts --grep 'Déconnexion entre le HTML' --output=test-results/wk-layout
pnpm e2e --config=playwright.webkit.config.ts e2e/performance.spec.ts --grep 'Déconnexion entre le HTML' --output=test-results/wk-document
pnpm exec eslint e2e/performance.spec.ts scripts/perf/bench.mjs
pnpm typecheck
pnpm e2e e2e/performance.spec.ts -g 'Session de l’élève' --output=test-results/safety-cr
pnpm e2e --config=playwright.webkit.config.ts e2e/public.spec.ts e2e/progression.spec.ts e2e/journal.spec.ts e2e/landing-cache.spec.ts e2e/performance.spec.ts --grep-invert 'Dictée' --output=test-results/safe-wk-2
```

### Redémarrage du défi vidéo

Le contrôle actif est celui de `e2e/public.spec.ts`, « Défi public ». La première passe du build `f9fa326` avait réussi ce contrôle et échoué sur le dispositif de déconnexion. Une deuxième passe a été interrompue après un échec de lecture. La troisième a eu 19 succès sur 20, la position de la scène restant à zéro après l’appui sur « Revoir la scène ». La vidéo de présentation et sa rotation fonctionnaient. L’échec précédait la correction du défi et la lecture du film sous-titré.

Pour isoler la cause, un navigateur WPE a lancé les deux builds de production locale, une page neuve par essai, en conservant la PWA. On relève la position 1 350 ms après la demande de replay. Deux essais par variante appuient immédiatement et deux attendent que la première lecture ait avancé. Cette sonde à faible effectif vérifie le fonctionnement du lecteur. Elle ne mesure pas un p75.

| Version ou geste essayé | Position qui avance après replay | Constat |
|---|---:|---|
| Référence `63b68b4` | 0/4 | Le lecteur annonce `playing`, sans progression après la recherche de la position zéro. |
| `f9fa326` avant correction vidéo | 1/4 | Même symptôme, sans erreur du décodeur et avec les données disponibles. |
| Pause avant remise à zéro | 1/4 | Le blocage peut persister. |
| Demande de la position 0,001 s | 2/4 | La position peut rester exactement à la valeur demandée. |
| Réinitialisation par `load()`, puis `play()` | 4/4 | La lecture avance. Une seconde requête du MP4 est possible. |

La correction `55ad0d6` conserve l’appui d’origine et la gestion des refus de lecture par les contrôles natifs. Elle ne recharge la source qu’après un replay accepté et resté à zéro pendant 1 200 ms avec des données disponibles. Une lecture en pause, une recherche en cours, un changement de scène, un document masqué ou un autre appui annulent cette reprise. La vérification de lecture effective du test d’origine reste inchangée. Pour la répéter indépendamment et rejouer la sélection mobile complète, voir les [commandes du dernier build](protocole.md#vérification-de-la-session-et-de-la-reprise-après-un-blocage-vidéo).

Commandes du diagnostic avant correction, depuis la racine du candidat. Ces deux sondes n’envoient aucune donnée d’élève et utilisent uniquement les ports locaux 3013 et 3000. Le second essai remplace le comportement du clic dans le navigateur de test uniquement.

```sh
export PLAYWRIGHT_BROWSERS_PATH=/workspace/work/webkit
node <<'NODE'
const { webkit,devices } = require('@playwright/test');
(async () => {
const b=await webkit.launch({executablePath:webkit.executablePath()});
try {
for (const wait of [false,true,false,true]){
for(const port of [3013,3000]){
const c=await b.newContext({...devices['iPhone 13'],locale:'fr-FR',timezoneId:'Europe/Paris',viewport:{width:390,height:844}});
const page=await c.newPage();
const responses=[];
await page.addInitScript(()=>{window.vidEvents=[]; for(const name of ['loadedmetadata','canplay','pause','play','playing','seeking','seeked','waiting','stalled','error'])document.addEventListener(name,e=>{if (e.target instanceof HTMLVideoElement)window.vidEvents.push(name)},true);});
page.on('response',r=>{if(r.url().endsWith('.mp4'))responses.push(r.status())});
await page.goto('http://127.0.0.1:'+port+'/',{waitUntil:'networkidle'});
await page.getByText('Relever un défi').click();
const modal=page.locator('dialog');
const v=modal.locator('video');
if(wait)await page.waitForFunction(()=>document.querySelector('video')?.currentTime>0,null,{timeout:4400}).catch(()=>{});
const stats=()=>v.evaluate(v=>({error:v.error?.code,events:window.vidEvents.join(' '),time:v.currentTime,paused:v.paused,ready:v.readyState,network:v.networkState,seeking:v.seeking}));
const before=await stats();
await modal.getByLabel('Revoir la scène').click();
await page.waitForTimeout(1350);
console.log(port,wait,JSON.stringify(before),JSON.stringify(await stats()),responses.join(','));
await c.close();
}
}
}finally{await b.close();}
})();
NODE
```

Pour la comparaison des méthodes, exécuter la même commande avec trois modifications dans la boucle. Remplacer la boucle des ports par `for (const mode of ["pause", "load", "zero"]) { const port = 3000;`, identifier le mode dans le journal et insérer le bloc ci-dessous juste avant `const before=await stats()`.

```js
await modal.getByLabel("Revoir la scène").evaluate((el, mode) => {
  el.addEventListener("click", e => {
    e.stopImmediatePropagation();
    const v = document.querySelector("dialog video");
    if (mode === "pause") { v.pause(); v.currentTime = 0; }
    if (mode === "load") v.load();
    if (mode === "zero") v.currentTime = 0.001;
    v.play().catch(() => { v.controls = true; });
  }, true);
}, mode);
```

Le passage à 19/20 a repris la commande de la section session avec `--output=test-results/safe-wk-3`. Après le correctif vidéo, les trois répétitions ciblées ont réussi, puis la suite mobile complète a obtenu 20/20, y compris le premier geste, la rotation, les deux scénarios de session et le contrôle du défi sans affaiblir les assertions. Une vérification sur iOS physique reste souhaitable.
