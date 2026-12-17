# Mon Mono · le temps attendu par un élève sur téléphone

**17 décembre 2026 · Comparaison complète à `55ad0d6` · Correctif ciblé à `0819028` · Tests de production en local · Mise en production déconseillée à ce stade**

Sur une connexion 4G simulée et à cache navigateur vide, **un élève Premium attend 1 086 ms de moins au p75** sur le parcours qui commence à l’accueil élève et se termine à l’ouverture de Progression. Son attente cumulée passe de 6 228 à 5 142 ms, soit **17,4 % de moins**. Le compte neuf gagne 500 ms, de 4 939 à 4 439 ms, soit **10,1 % de moins**. Ces durées comprennent une première réponse et une écoute simulées. La page publique et la connexion sont mesurées à part ou réalisées avant le chronomètre.

Le premier écran public gagne entre 476 et 764 ms au p75 du LCP à cache vide. Les deux cas passent sous 1 500 ms sur cette série. Les gains les plus réguliers dans l’espace élève se situent entre Paco et Progression. L’accueil direct et l’ouverture de Paco manquent encore leurs cibles. L’écoute simulée du compte neuf et certains retours ralentissent. Les chiffres locaux ne permettent aucune estimation du gain d’un déplacement de la région Vercel.

| Repère mobile, p75 | Avant | Après | Cible | Résultat |
|---|---:|---:|---:|---|
| LCP de /, invité, cache vide | 1 820 ms | 1 344 ms | < 1 500 ms | atteinte |
| LCP de /, connecté, cache vide | 2 160 ms | 1 396 ms | < 1 500 ms | atteinte |
| Accueil direct neuf, vide | 2 756 ms | 2 783 ms | < 800 ms | manquée, +27 ms |
| Accueil direct Premium, vide | 2 945 ms | 2 844 ms | < 800 ms | manquée |
| Accueil direct neuf / Premium, chaud | 967 / 1 137 ms | 923 / 887 ms | < 800 ms | manquée dans les deux cas |
| Accueil → Paco neuf / Premium, vide | 981 / 1 254 ms | 729 / 954 ms | < 500 ms | manquée dans les deux cas |
| Accueil → Paco neuf / Premium, chaud | 716 / 837 ms | 591 / 604 ms | < 500 ms et < 200 ms | deux cibles manquées |
| Paco → Progression neuf / Premium, chaud | 392 / 471 ms | 168 / 349 ms | < 200 ms | atteinte pour le compte neuf |
| Écoute simulée du compte neuf, vide | 557 ms | 705 ms | — | alerte, +148 ms |
| Premier média public, vide | 821 ms | 842 ms | — | +21 ms |
| CLS mobile maximal, tous les chargements | 0,07708 | 0,07708 | ≤ 0,10 | tous les p75 dans la cible |

**Périmètre conseillé pour la recette** — Commencer par le diff 01, qui garde la page publique dynamique. Le diff 02 contient le prérendu dont le FCP connecté est dégradé, le diff 03 isole la tentative de correction du retour arrière. Les chiffres de la comparaison complète ci-dessus concernent 01 et 02 ensemble.

Les différences de temps sont calculées au sein de chaque série. Les résultats des quatre comparaisons restent séparés. Les dix passages à cache vide et les dix passages à chaud de chaque scénario mobile de la dernière série ont abouti sur les deux versions.

## Cadre de la décision

**Référence et candidat.** L’origine `Webeka-io/monmono.app` publiait `main` à `4bc6d014617596015535d524309481c45ca20f14`. La branche locale `work` à `4bae953` est restée intacte. La branche de travail `codex/perf-monmono` part du SHA publié. La référence `63b68b4` ajoute uniquement les horloges serveur de test. Les [premières mesures](pilote.jsonl) ont été figées dans `bec9a10` avant le premier lot applicatif. Le code métier de départ ne présente aucun écart avec le SHA publié. La dernière campagne complète compare le produit à `55ad0d6` avec le banc commun `db47e56` et les tests complémentaires `19ed903` et `ec18f42`. Le correctif `0819028` du retour arrière a sa propre comparaison mobile. Les quantiles du tableau principal portent sur `55ad0d6` uniquement.

**Mesure locale.** Deux builds de production Next.js 16.5.2 avec pnpm 11.25.0 et Chromium 156.0.8078.79 sur le même poste Linux à quatre CPU. Téléphone simulé à 390 × 844 avec CPU ×4, latence configurée à 80 ms, débits de 9 et 1,5 Mbit/s. Ordinateur à 1 440 × 900 avec CPU ×1, 20 ms, 50 et 10 Mbit/s. Supabase et le navigateur tournent sur le même poste. Les deux versions alternent à chaque passage. Deux contextes indépendants de la même version partagent les ressources. Ce profil amplifie la variabilité sur les tâches de rendu. Le cache indiqué est celui du navigateur au début de la séquence. Les processus sont déjà démarrés.

**Parcours.** La page publique anonyme, la page publique connectée et l’accès direct à l’espace élève sont chronométrés séparément. Les comptes jetables ont déjà une session valide au départ. Le compte Découverte débute sans historique et le compte Premium a 40 leçons, 40 bilans, 80 messages et 1 200 tentatives. Les lectures serveur sont réelles sur la base de test locale. Les temps d’écriture et d’écoute incluent le navigateur, un flux simulé après 120 ms et un WAV synthétique après 80 ms. Aucune conclusion sur la vitesse du modèle ou du fournisseur vocal. Le premier média public utilise la vraie vidéo locale. Le consentement publicitaire et le suivi produit sont désactivés.

**Reproduction.** Le [protocole](protocole.md) donne les commandes, les critères d’interactivité, les essais intermédiaires et le calcul des p75. Les tableaux détaillent les octets, les erreurs, les requêtes anticipées, les tâches longues et la dispersion. Les [traces serveur](serveur-final.md) montrent le recouvrement des lectures. Les [captures avant et après](captures-finales/README.md) comparent les deux formats.

| Mesure | Avant et après | Rapport |
|---|---|---|
| Première série | [Avant](avant.jsonl) · [Après](apres.jsonl) | [Première analyse](premiere.md) · [Chiffres](comparaison.md) |
| Répétition avant correction | [Avant](controle-avant.jsonl) · [Après](controle-apres.jsonl) | [Contrôle](controle.md) · [Alertes initiales](alertes.md) |
| Diagnostic de la page connectée sans concurrence | [Avant](isole-avant.jsonl) · [Après](isole-apres.jsonl) | [Affichage initial](isole.md) |
| Bilan diffusé séparément et requête de session moins prioritaire | [Avant](correction-avant.jsonl) · [Après](correction-apres.jsonl) | [Correction](correction.md) |
| Candidat final avec contrôle de session et reprise vidéo | [Avant](final-avant.jsonl) · [Après](final-apres.jsonl) | [Mesures finales](final.md) · [Alertes des quatre séries](alertes-finales.md) |

## Attente cumulée dans l’espace élève

Pour chaque séquence complète, on additionne les cinq temps effectivement observés sur ce passage, de l’accès direct à l’accueil jusqu’à Progression en passant par Paco, la première réponse écrite et la première écoute simulées. On calcule ensuite les quantiles de ces sommes. Le temps de lecture, la saisie et les pauses imposées au banc sont exclus. L’entrée publique et la connexion sont des scénarios séparés. Les p75 individuels et leurs alertes restent déterminants pour décider de livrer chaque lot.

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Mobile · vide · neuf (ms) | 10 / 10 | 4 839 / 4 321,5 | 4 939 | 4 439 | 500 | 10,1 | — | baisse |
| Mobile · vide · Premium (ms) | 10 / 10 | 5 834 / 4 711,5 | 6 228 | 5 142 | 1 086 | 17,4 | — | baisse |
| Mobile · chaud · neuf (ms) | 10 / 10 | 2 535,5 / 2 083 | 2 649 | 2 411 | 238 | 9 | — | baisse |
| Mobile · chaud · Premium (ms) | 10 / 10 | 3 573 / 2 603 | 3 777 | 2 901 | 876 | 23,2 | — | baisse |
| Ordinateur · vide · neuf (ms) | 11 / 10 | 2 165 / 1 901,5 | 2 426 | 2 470 | −44 | −1,8 | — | hausse |
| Ordinateur · vide · Premium (ms) | 11 / 11 | 2 341 / 1 988 | 2 607 | 2 506 | 101 | 3,9 | — | baisse |
| Ordinateur · chaud · neuf (ms) | 11 / 10 | 1 235 / 1 121,5 | 1 317 | 1 244 | 73 | 5,5 | — | baisse |
| Ordinateur · chaud · Premium (ms) | 11 / 11 | 1 379 / 1 195 | 1 506 | 1 295 | 211 | 14 | — | baisse |

## Coût du préchargement

Mobile à cache initial vide. Les valeurs sont des p75 calculés séparément. Les flux encore ouverts peuvent continuer après la fin de leur fenêtre. Les requêtes d’anticipation comptées ici portent les en-têtes de Next ou Purpose. Les octets totaux incluent aussi les modules chargés avant le clic suivant.

| Compte et fenêtre | Requêtes avant → après | Dont anticipées | Octets anticipés identifiés | Octets totaux | Délai utile, ms |
|---|---:|---:|---:|---:|---:|
| neuf · Accueil | 33 → 24 | 8 → 0 | 11 182 → 0 | 564 041 → 553 967 | 2 756 → 2 783 |
| neuf · Paco | 11 → 16 | 0 → 2 | 0 → 1 844 | 36 623 → 41 232 | 981 → 729 |
| neuf · Progression | 5 → 2 | 0 → 0 | 0 → 0 | 13 918 → 1 347 | 638 → 232 |
| Premium · Accueil | 34 → 24 | 9 → 0 | 12 872 → 0 | 594 108 → 555 931 | 2 945 → 2 844 |
| Premium · Paco | 11 → 16 | 0 → 2 | 0 → 1 844 | 37 787 → 42 397 | 1 254 → 954 |
| Premium · Progression | 6 → 2 | 1 → 0 | 1 706 → 0 | 16 097 → 1 821 | 744 → 416 |

Sur mobile à cache vide, l’ouverture de Paco passe de 11 à 16 requêtes au p75, pour environ 4,6 ko supplémentaires dont 1 844 octets identifiés comme anticipés. L’ouverture de Progression demande ensuite 2 requêtes contre 5 à 6. Sur les 82 accueils directs valides du candidat, aucune anticipation Next identifiée et aucun GET du journal par le navigateur. La référence effectue 90 GET du journal sur 84 accueils dont six avec deux appels. La première variante qui chargeait automatiquement le code de Paco sur l’accueil a été retirée à cause de ses 40 ko de JavaScript supplémentaires.

## Ce que les traces permettent d’attribuer

Le chevauchement des lectures profil, droits et historique passe de **0/84 à 82/82** sur les accueils directs documentés. Au deuxième passage Premium mobile à cache vide, la référence lance ces lectures à 66,3, 369,2 et 434,2 ms après le début de l’appel de session. Sur le candidat, elles démarrent à 56,4, 63,5 et 56,5 ms. Le [détail serveur](serveur-final.md) montre aussi que la facturation suit les droits et que la lecture du bilan suit les préférences.

Le document mobile Premium à cache vide passe de 33 836 à 8 615 octets au p75. Celui du compte neuf augmente de 5 933 à 6 651 octets. Le navigateur télécharge moins d’octets au total sur les deux accueils. Le JavaScript privé initial passe de 216 823 à 218 094 octets. Aucune hausse de plus de 10 % du total initial ou du JavaScript initial ne ressort des 76 groupes de la dernière série. Les hausses sur un type de ressource, dont le document du compte neuf, restent visibles dans les tableaux.

### Premier octet et travail du navigateur

Le TTFB Premium à cache vide franchit le seuil d’alerte mobile dans les quatre séries. Il passe de 157 à 240 ms dans la dernière. L’intervalle des appels Supabase du document, lui, passe de 391 à 253 ms au p75, même en intégrant le bilan. Ces deux horloges couvrent des étapes différentes. Le proxy, le début de la diffusion HTML et la contention du poste interviennent aussi. On ne peut pas assimiler le TTFB à l’exécution des requêtes Supabase, ni attribuer les 83 ms supplémentaires à la distance entre les régions.

L’écart du premier octet Premium sur mobile est de 106 et 177 ms sur les deux premières séries, puis de 57 et 83 ms dans les séries qui intègrent Suspense. Sur l’accueil neuf mobile à cache vide, le premier octet passe de 173 à 317 ms, le FCP de 1 020 à 1 180 ms et le temps bloquant de 847 à 992 ms. Sur ordinateur, l’accueil Premium à cache vide affiche un FCP de 676 ms contre 588 et un temps bloquant de 339 ms contre 264. Les appels plus parallèles ne garantissent donc pas une première peinture plus rapide. Le temps bloquant représente l’excédent des tâches de plus de 50 ms dans la fenêtre, sans attribution à un module précis.

### Page publique et contenu visible

Sur mobile à cache vide, le transfert initial invité passe de 1 071 146 à 666 501 octets au p75, soit une baisse de **37,8 %**. Les scripts passent de 174 411 à 175 469 octets. La baisse vient surtout des images secondaires. Le véritable élément LCP est le paysage dans 19 des 20 visites mobiles candidates à cache vide, le portrait de Paco dans l’autre visite. Le premier geste sur la vidéo de présentation prend 842 ms au lieu de 821 ms à cache vide, puis 471 ms au lieu de 528 ms à chaud. Ce chiffre inclut la lecture effective. La reprise exceptionnelle d’une scène figée du défi est documentée séparément dans [les essais WebKit](webkit.md).

Le FCP connecté à cache vide reste dégradé au p75, de 984 à 1 336 ms. Sur la référence, le statut « Chargement… » est encore visible à la notification de première peinture dans 10 visites sur 10. Le candidat présente directement la page dans les 10 cas. La [première vérification sans concurrence](premiere.md#pourquoi-le-fcp-connecté-est-à-lire-avec-le-lcp) avait retrouvé cet écart. Une notification peut suivre la peinture de quelques millisecondes. Le premier contenu arrive donc plus tard, tandis que le LCP arrive plus tôt. Les commandes connectées sont utilisables à 2 776 ms contre 2 675 ms à cache vide. Le FCP invité à chaud passe de 368 à 512 ms, avec la page déjà présente dans les deux cas. Cette hausse doit être vérifiée même si les commandes invitées à chaud passent de 901 à 841 ms.

### Écoute, retour et rechargement

Sur les deux versions, le LCP de l’accueil élève correspond au fond `/monmono/ciel.svg` et le LCP du rechargement de Progression à un paragraphe. Les compteurs réseau au moment de passer à l’étape suivante peuvent être partiels. Au moins un transfert n’est pas terminé à la fin de la fenêtre d’ouverture de Paco dans 84 cas sur 84 avant et 31 sur 82 après.

L’écoute simulée du compte neuf à cache vide se dégrade au-delà des deux seuils dans les deux dernières séries, de 443 à 569 ms puis de 557 à 705 ms. Dans la série finale, la requête et ses 518 octets restent identiques. Le temps bloquant de la fenêtre passe de 85 à 124 ms au p75. Les deux ouvertures les plus lentes du candidat durent 990 et 976 ms avec 291 et 481 ms de blocage. Le même indicateur d’écoute du compte Premium passe de 740 à 456 ms à cache vide mais de 692 à 758 ms à chaud. Aucun fournisseur distant ne participe à la mesure.

Sur le compte neuf, le retour arrière à cache chaud passe de 233 à 325 ms et de deux à trois requêtes au p75. À cache initial vide, le retour arrière passe de 232 à 308 ms et le rechargement de Progression de 1 063 à 1 172 ms. Sur le compte Premium, le retour à l’accueil à cache initial vide passe de 438 à 543 ms, contre une amélioration à chaud de 459 à 288 ms. Ces cas restent visibles indépendamment des gains du parcours complet.

### Les écarts sur ordinateur

Sur ordinateur, l’élément LCP public est le portrait `paco-conseil.webp` sur les deux versions. Le LCP connecté à cache vide passe de 1 200 à 1 100 ms. Les commandes sont disponibles plus tard, de 1 434 à 1 593 ms. À chaud, elles passent de 454 à 516 ms. Le contrôle complémentaire [sans concurrence](bureau-isole.md), soit 40 ouvertures réussies, retrouve un FCP plus tardif, de 268 à 432 ms à cache vide et de 208 à 268 ms à chaud. Le délai utile y passe de 808 à 797 ms à cache vide et de 381 à 408 ms à chaud. La hausse de ce délai au-delà des deux seuils ne se reproduit donc pas hors concurrence. La priorité basse donnée à la requête privée n’a pas résolu le décalage du FCP.

À cache vide, le compte neuf sur ordinateur attend 423 ms pour entrer dans Paco contre 337 ms. Cet écart dépasse le seuil dans deux séries sur quatre. Le gain d’entrée dans Paco sur téléphone ne se généralise donc pas à tous les appareils. Les changements du temps bloquant ne sont pas uniformes, notamment sur la page publique invitée. La mesure du dernier build sur ordinateur passe de 279 à 465 ms alors que la deuxième série passait de 383 à 323 ms. Il faudrait un profil détaillé des tâches du navigateur pour attribuer ce coût à un module précis.

## Effectifs, alertes et échecs conservés

Le comparateur final traite **798 lignes par version** pour 76 combinaisons de scénario, profil, état de cache et compte. Les p75 utilisent 794 observations de référence et 778 du candidat. Chaque combinaison dispose de 10 ou 11 délais valides par version. Aucune métrique obligatoire ne manque à l’échelle d’un groupe. Le premier passage complémentaire reprend les deux scénarios publics sur ordinateur, le second les deux parcours privés sur ordinateur. Les quantiles incluent toutes les réussites admissibles. Aucun échec n’est supprimé et les répétitions indépendantes restent à part.

| Version et parcours sur ordinateur à cache vide | Passage | Statut document | Transferts terminés / démarrés | Scripts terminés | Conséquence |
|---|---:|---:|---:|---:|---|
| Référence, invité | 4 | 200 | 8 / 29 | 1 | 15 s dépassées, vidéo non atteinte, deux mesures à chaud exclues |
| Candidat, accueil neuf | 6 | 200 | 0 / 15 | 0 | 15 s dépassées, sept étapes non atteintes, huit mesures à chaud exclues |
| Candidat, invité | 7 | 200 | 5 / 30 | 0 | 15 s dépassées, vidéo non atteinte, deux mesures à chaud exclues |

Ces trois expirations interviennent avant le marqueur interactif, après le début de la réponse HTML. Le navigateur n’a pas produit de capture de l’échec. Les compteurs montrent des ressources manquantes. Ils ne suffisent pas à déterminer si Chromium, l’émulation réseau ou le serveur est en cause. Le nombre de dépassements du candidat est supérieur à celui de la référence, de 1 à 2. Les 16 lignes privées écartées du candidat correspondent à un seul incident. Sur la série précédente, trois pages publiques connectées sur ordinateur avaient dépassé le délai sur le candidat. Ce scénario atteint 11/11 sur les deux versions et les deux états de cache dans la série finale.

La référence émet 164 réponses HTTP 503 pour la sonde de transcription indisponible et 167 erreurs de console. Les échos console peuvent apparaître dans une autre fenêtre. Le candidat ne présente aucun signal HTTP ≥ 400 ou de console dans la série finale. Il n’y a aucune erreur de page ni échec de transport hors annulation sur les deux versions. Chromium signale séparément 586 et 176 annulations. La cause individuelle n’est pas déterminée. Une mesure qui expire reste un échec même si aucun compteur d’erreurs n’augmente.

Les quatre séries et toutes leurs hausses sont comparées [ligne à ligne](alertes-finales.md). Sur mobile à cache vide, le CLS de l’accueil Premium passe de 0,00160 à 0,00203 à chaque série, celui du compte neuf de 0,00116 à 0,00119. Le maximum mobile de toutes les pages reste 0,07708, celui de l’ordinateur 0,01333. Les changements de police et l’apparition du bilan peuvent y contribuer, mais le relevé ne donne pas la part de chaque élément. Le contrôle des images stabilisées ne permet pas d’exclure un déplacement pendant la peinture.

### Ce qui se reproduit avec un seul contexte

Les mesures complémentaires alternent les deux versions sur le même poste, sans exécution simultanée de deux scénarios ni capture d’écran. Elles ne remplacent aucun point de la comparaison principale.

| Série indépendante | Données de référence | Données du candidat | Détail |
|---|---|---|---|
| Ordinateur, page publique connectée | [20 visites](bureau-isole-avant.jsonl) | [20 visites](bureau-isole-apres.jsonl) | [Tableau](bureau-isole.md) |
| Mobile, espace élève, deux comptes | [320 étapes](mobile-isole-avant.jsonl) | [320 étapes](mobile-isole-apres.jsonl) | [Tableau](mobile-isole.md) |

Les 640 étapes mobiles aboutissent. Chez l’élève Premium à cache vide, l’accueil passe de 2 283 à 1 743 ms, l’ouverture de Paco de 1 158 à 918 ms et celle de Progression de 658 à 293 ms. Le TTFB de l’accueil Premium ne varie plus que de 59 à 63 ms. Chez l’élève neuf, l’écoute simulée passe de 440 à 375 ms, toujours avec une requête de 518 octets. Les ralentissements du premier octet et de l’écoute sont donc sensibles aux conditions de charge. Ces mesures ne permettent pas d’en attribuer la cause à un seul traitement.

Pour le compte neuf à cache vide, le FCP de l’accueil passe encore de 468 à 596 ms, celui du rechargement de 268 à 336 ms et le délai du retour arrière de 244 à 312 ms. Ce dernier conserve une seule lecture du journal et ne présente pas de temps bloquant au p75. En remontant dans l’historique, le navigateur ne passe pas par le gestionnaire du clic. Le journal attendait donc le montage de la vue suivante.

### Écrans et variante sans prérendu public

Sur les [16 paires d’écrans](captures-finales/README.md), 13 sont identiques pixel par pixel. Deux écarts correspondent à la place réservée au lien de compte connecté sur la page publique, soit 0,416 % de l’image mobile et 0,491 % sur ordinateur. Les 70 pixels restants sur l’écran Paco Premium de bureau se situent sur le bord du portrait. Les images stabilisées ne mesurent ni le CLS ni la durée d’affichage du statut transitoire.

Pour écarter la hausse reproductible du premier affichage public connecté, la variante `01-eleve-media.patch` rétablit la page dynamique d’origine tout en gardant la reprise vidéo sur demande. Cette variante conserve aussi le poids initial des images d’origine. La compilation et le typage réussissent, tout comme les **13 contrôles Chromium** du public, de la navigation, des sessions et de Progression. [Un passage mobile](essais/variante-eleve.jsonl) couvre 38 étapes, sans échec. Il ne suffit pas pour conclure sur les p75 privés. Deux séries dédiées à la page publique connectée le complètent. Cette variante précède le correctif du retour dans l’historique. Le prérendu et les optimisations d’images associées sont fournis à part pour investigation.

### Retour au rendu dynamique pour la page connectée

Le [premier contrôle de la variante 01](dynamique.md) compare les deux rendus dynamiques à un seul contexte. Les 80 visites aboutissent. À cache vide, le FCP connecté passe de 772 à 668 ms sur mobile et de 288 à 232 ms sur ordinateur. Les deux versions montrent encore le statut de chargement dans les dix observations mobiles à cache vide. Le LCP reste à **2 000 ms** sur téléphone, au-dessus de la cible.

Cette première série contient trois alertes sur mobile. À cache vide, le TTFB passe de 88 à 140 ms et le temps bloquant de 691 à 784 ms. À chaud, le LCP passe de 832 à 964 ms. Le paysage, le nombre de requêtes et le JavaScript transféré à chaud sont identiques sur les vingt visites mobiles à chaud, soit 33 requêtes et aucun transfert de script. Les trois LCP les plus lents du candidat à chaud coïncident avec 122, 203 et 444 ms de temps bloquant. Ces observations motivent une répétition à conditions constantes.

La [répétition](dynamique-bis.md) conserve les dix passages initiaux et un passage mobile supplémentaire sur chaque version. Sur mobile, le quatrième passage de la variante a dépassé 15 secondes à cache vide. Le document a répondu HTTP 200 mais un seul transfert sur 17 était terminé et aucun script n’avait fini de charger. L’ouverture à chaud suivante ne permet pas de garantir l’état du cache. Sur 42 lignes par version, il reste 42 mesures valides avant et 40 après. Le retard initial du FCP connecté ne franchit plus les deux seuils sur les deux appareils. Sur mobile, le LCP à chaud passe de 1 024 à 836 ms, le TTFB à cache vide de 58 à 68 ms et le temps bloquant à cache vide de 647 à 526 ms. Les trois alertes de départ ne se répètent pas. À cache vide, le LCP reste supérieur à la cible sur les deux versions avec 1 564 et 1 548 ms.

Sur ordinateur à cache vide, la seconde série relève en revanche une hausse du délai utile de 704 à 821 ms, du LCP de 612 à 728 ms et du temps bloquant de 79 à 199 ms. La première série donnait pour ce même délai utile 1 060 puis 928 ms. La variabilité de ces écarts et l’échec sur mobile interdisent de considérer cette variante comme validée pour la production.

### Contrôle après correction du retour arrière

Le commit `0819028` ouvre la lecture du journal sur l’événement de navigation réelle du navigateur vers `/app/progression` sans date. Les vues datées gardent leur propre requête. Le résultat est consommé une seule fois par la vue du même compte. Le test Chromium et WebKit vérifie une lecture unique et aucune écriture, avec et sans économie de données.

Le nouveau [contrôle alterné](retour.md) du compte neuf comporte 160 étapes par version, sans échec, dans les mêmes conditions que le diagnostic à un seul contexte. Les 20 retours de chaque version ont effectué exactement 20 lectures du journal. À cache initial vide, le p75 de retour est de **219 → 234 ms**, soit 15 ms de plus. À chaud, il reste à **207 → 244 ms**, soit 37 ms de plus. La dégradation au-delà des deux seuils ne se reproduit plus. Aucun gain du retour par rapport à la référence n’est démontré. L’essai ne compare pas directement deux builds différant uniquement par ce correctif. Le diff 03 reste donc séparé du premier périmètre proposé pour la recette.

Dans ce contrôle, le rechargement de Progression après une séquence initialement à cache vide reste interactif à 871 ms contre 885 ms mais le FCP passe de 244 à 312 ms. Ce décalage de 68 ms se reproduit après les 268 → 336 ms de la série précédente. Le temps bloquant de l’accueil passe de 559 à 623 ms. Le CLS de l’accueil à cache vide passe de 0,00116 à 0,00119. Au rechargement, le maximum à cache initial vide passe de 0,00797 à 0,00826 et le p75 à chaud de 0 à 0,00797. Ces valeurs restent sous 0,10. Les marqueurs ne permettent pas d’identifier l’élément qui s’est déplacé. Il faut vérifier le coût de la première peinture et du montage du journal avant de retenir ce lot.

## Ce qui change pour l’élève

### Arrivée et premier média

Sur la référence, même un invité passe par le proxy et un rendu dynamique. Le proxy essaie de renouveler une session présente. Le rendu appelle ensuite `getUser()` et choisit le libellé. Le candidat sert le même document public à tout le monde. Le build passe de `ƒ /` à `○ /`. Sur le serveur de production local, le document porte `s-maxage=31536000`, `x-nextjs-cache: HIT` et varie notamment selon RSC. La réponse de session conserve `private, no-cache, no-store, max-age=0, must-revalidate`. Les en-têtes de sécurité communs restent actifs. L’indexation publique garde les métadonnées existantes. La configuration hors production conserve son `noindex`.

Le navigateur précharge à priorité basse une vérification privée de la session sur la même origine. Le libellé dispose de la largeur de « Se connecter ». Avant sa résolution, le lien natif mène à `/app`, qui vérifie la session et redirige si nécessaire. Pour conserver un résultat, le serveur revalide l’identité au moment du clic. Le test `landing-cache.spec.ts` compare les empreintes HTML et RSC des réponses invité → A → B → invité, l’absence de Set-Cookie sur le document et sa variante de navigation, la session, la destination et le propriétaire de l’export privé. Il retarde aussi la session pendant le défi et vérifie le lien sans JavaScript.

Le fond CSS `paysage.svg` bénéficie d’une priorité haute sur les petits écrans. Le portrait `paco-conseil.webp` conserve sa source et sa priorité. Les vignettes secondaires utilisent des tailles adaptées et les images hors écran passent en priorité basse. Les polices WOFF locales et les visuels restent en place. `Landing` utilise le sous-ensemble public du catalogue, ce qui ne garantit pas la suppression de tout le reste par webpack. `ExercisePlayer` et `Film` restent dans le module initial. Les lanceurs de vidéo restent synchrones pour garder l’activation tactile. Les instructions d’installation se chargent à la correction. Aucune source MP4 cachée n’est attachée pendant le chargement initial. Les mesures d’ouverture de la présentation comprennent l’attente du premier geste jusqu’à la lecture. Le bouton « Revoir la scène » du défi peut réinitialiser une seule fois la source si WebKit accepte la lecture mais reste à zéro après 1,2 seconde. Ce secours peut occasionner une seconde requête de la scène après le clic. Il ne concerne pas la vidéo de présentation chronométrée. Les pages vues Vercel restent en place en production. Les contrôles Meta interceptent le SDK et les sorties réseau.

### Authentification, droits et historique

Le proxy garde le renouvellement des cookies et l’indication de retour limitée aux chemins autorisés. La validation serveur exige toujours un utilisateur confirmé. Une session absente mène à la connexion et un profil à compléter mène à l’accueil initial. Le rendu lit le profil, les droits et la dernière tentative en parallèle après identification. Toutes les promesses sont observées même en cas de redirection. Une panne de droits ne peut ni accorder un accès ni supplanter une redirection de profil. Le contrôle de l’essai Premium réutilise les attributs vérifiés quand ils existent déjà dans cette requête. Le cache React est limité à l’arbre de rendu. Les vérifications de consentement et de révision qui protègent les mutations relisent les données.

Sur l’accès direct à `/app`, les préférences et la présence d’un bilan en attente sont lues après le profil. S’il est actif, le journal fournit un seul bilan initial. Une limite React Suspense permet à la navigation vérifiée de partir avant ce bilan, sans avancer le marqueur utile. En cas d’attente ou d’erreur, l’API privée reprend le chargement. Le rendu n’exécute aucun travail en attente. L’état initial est abandonné dès la sortie. Un retour lit à nouveau le journal, y compris après correction. La lecture initiale n’est plus répétée lors du premier `pageshow`, et la notification d’une écriture aux autres onglets ne reboucle plus sur son auteur.

Le détail des défis appartient à `/app/suivi`. Les liens de recommandation utilisent la dernière tentative. Les pages de 1 000 entrées suivent l’ordre décroissant date puis identifiant. Le curseur contenant les deux valeurs évite les trous et doublons aux dates identiques. Les totaux ne sont affichés qu’après la dernière page, le niveau Découverte reste limité à la dernière réponse. Chaque lecture repasse par l’identité, la concordance du compte, les droits et RLS. Dans la section des défis, la mention des 1 000 résultats devient un décompte des résultats réellement chargés. Une commande « Voir les résultats précédents » donne accès à la suite. Les états de chargement et d’erreur offrent un moyen de réessayer après un échec. Aucune modification du schéma, des quotas ou du modèle pédagogique.

### Navigation et consentement

Les préchargements automatiques de Next sur la référence incluaient plusieurs variantes de Paco et de Progression, sans préparer tout le code utile au premier clic. Après [l’essai écarté](protocole.md#contrôles-ciblés-et-essais-écartés), le candidat désactive les variantes et limite les préchargements aux deux onglets. Le code respecte l’économie de données et renonce à cette anticipation sur 2G, 3G ou sous 2 Mbit/s lorsque le navigateur fournit ces indications. Les lectures du journal, du fil et des soldes commencent sur une navigation effective et sont consommées une seule fois par le même élève. La consultation du journal peut traiter un bilan en attente, elle reste donc exclue de toute anticipation. Un changement de compte confirmé au retour dans l’onglet provoque un rechargement. Si la déconnexion intervient pendant l’arrivée des scripts, le refus de la lecture habituelle des rappels ou du journal déclenche la même vérification. Cette lecture refusée ne suffit pas à prendre la décision. Le contrôle local des droits doit confirmer le changement d’identité. Une indisponibilité temporaire Auth préserve le brouillon. Une voix indisponible dans les quotas ne provoque plus de sonde de transcription vouée à l’échec dans la conversation. Une mise à jour des quotas réactive la sonde si le service redevient disponible.

L’[adaptateur facultatif](protocole.md#suivi-terrain-désactivé) est inactif. Les tests vérifient l’agrégation, la liste des routes, le retrait du consentement et l’absence de données de compte. Aucune collecte terrain n’a eu lieu.

## Revenir en arrière

Utiliser une branche de correction propre. Les inversions ci-dessous ont été vérifiées sur un index Git temporaire. Après chaque sélection, examiner le diff, reconstruire et rejouer les contrôles du lot et les tests privés. Les anciennes branches et le schéma de base restent inchangés.

| Lot | Opération de retour |
|---|---|
| A, région | Aucun changement appliqué. Si la proposition est testée, retirer uniquement la ligne `regions` de la variante Dublin. Si un réglage du projet a été changé, rétablir `iad1`, reconstruire et vérifier les fonctions comme dans [la procédure](region.md). |
| C, accueil public | `git revert --no-commit 55ad0d6 35d3a71 aa062d5`. Pour retirer seulement la reprise de lecture, utiliser `git revert --no-commit 55ad0d6`. Après retrait intégral du lot, le proxy reprend `/` et le rendu public redevient dynamique. Vérifier la purge de la réponse statique sur l’environnement autorisé. |
| D, mesures | Laisser le drapeau à faux et reconstruire, ou `git revert --no-commit 019e483`. |
| D, navigation | `git revert --no-commit 0819028 ec18f42 19ed903 f9fa326 717426d 3b7c324 d7d0b6f a6f216f`. Vérifier de nouveau la déconnexion et les brouillons. |
| B, élève | Annuler le découplage du bilan par `git revert --no-commit 0ef1f8b d863c27`. Retirer aussi D navigation qui s’appuie sur ce bootstrap. Puis `git revert --no-commit 87f4da6 5d1f8f1`. Cette opération rétablit aussi la limite antérieure des résultats. |
| Retour intégral du produit | Ordre vérifié par application des diffs inverses sur un index temporaire. Utiliser `git revert --no-commit 0819028 55ad0d6 ec18f42 19ed903 f9fa326 717426d 35d3a71 0ef1f8b d863c27 3b7c324 d7d0b6f a6f216f 019e483 87f4da6 5d1f8f1 aa062d5`. Le produit correspond alors à la référence instrumentée. Laisser `MM_PERF` absent. Pour repartir strictement du code publié, utiliser le SHA `4bc6d014`. |

Pour retirer seulement la lecture au retour dans l’historique, utiliser `git revert --no-commit 0819028`. Les [commandes d’export](protocole.md#diffs-à-examiner-séparément) permettent de vérifier le diff complet et de reproduire les trois diffs séparés.

## Contrôles de non-régression

| Vérification locale | Référence | Candidat complet `55ad0d6` |
|---|---:|---:|
| `pnpm lint`, `pnpm typecheck` | réussis | réussis |
| `pnpm test` | 350/350 | 364/364 |
| `pnpm build` puis `pnpm start` | réussi | réussi |
| `pnpm integration` | 81/81 | 82/82 |
| `pnpm e2e --workers=3` Chromium | 79/79 | 87/87 |
| WebKit mobile, sélection commune après correction du dispositif | 12/12 | 12/12 |
| WebKit mobile, huit cas ajoutés | sans objet | 8/8 |

Les contrôles couvrent notamment invité, défi et import, inscription et confirmation Mailpit, connexion et onboarding, compte supprimé, sortie et changement de compte, export, correction et suppression de données, droits gratuits et Premium, essai et quotas, facturation et webhooks simulés, navigation arrière, brouillons, conversation longue, envoi au clavier, dictée synthétique sous Chromium, écoute, réécoute et repli texte, coupure, HTTP 503 et reprise. Les scénarios publics vérifient la présentation, la rotation, les sous-titres, la correction, les sources et la FAQ. La suite comprend le clavier, les paramètres d’accessibilité, la PWA et l’absence de collecte publicitaire sans accord. Les [premiers échecs WebKit et leur résolution](webkit.md) sont documentés. Les contrôles complémentaires sur l’historique à dates identiques ont été rejoués sur la compilation finale.

Les doubles ne reproduisent pas l’attente du modèle, la synthèse vocale distante, la délivrabilité d’un courriel ou les délais des prestataires de paiement. La suite ne couvre pas un véritable iPhone. Les règles statiques et le comportement de la session sur un CDN Vercel restent à contrôler sur une preview isolée.

Les tests de session ont été renforcés en réponse à un échec WebKit. Ils vérifient le 403 après sortie dans un autre onglet depuis l’accueil et depuis un brouillon Paco, une déconnexion pendant l’hydratation et la saisie après indisponibilité simulée du service d’identité. Voir les [essais intermédiaires](webkit.md).

Après le correctif `0819028`, les vérifications ont été rejouées sur un nouveau build. Lint et typage passent, de même que les **364 tests unitaires**, les **82 tests d’intégration**, les **87 tests Chromium** avec quatre travailleurs et les **six tests ciblés WebKit** sur la navigation, les sessions et Progression. Les cinq tests de performance ont aussi été rejoués séparément sous Chromium. Le contrôle supplémentaire à 1 002 tentatives, dont plusieurs à la même date, retrouve les 501 bonnes réponses, un seul résultat accessible après retrait du droit, le bon compte et le bilan modifié au retour comme au rechargement. Aucune assertion antérieure n’a été retirée. La sélection WebKit de vingt cas porte sur `55ad0d6`.

## Preview et terrain

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---|---|---|---|---|---|---|
| Preview, mêmes parcours et profils, région des fonctions, démarrage et TTFB | 0 / 0 | non mesuré | non mesuré | non mesuré | non mesuré | non mesuré | mêmes cibles mobiles | base de recette isolée et configuration absentes |
| Production, Web Vitals et navigation par version et appareil | 0 / 0 | non mesuré | non mesuré | non mesuré | non mesuré | non mesuré | mêmes cibles mobiles | aucun déploiement, collecte désactivée |
| Fournisseurs réels, première réponse et première écoute | 0 / 0 | non mesuré | non mesuré | non mesuré | non mesuré | non mesuré | — | appels payants exclus du protocole |

Vercel est configuré en Virginie (`iad1`) et la base Supabase est en Irlande (`eu-west-1`). La mesure par région d’invocation a renvoyé HTTP 402. Le point de présence CDN et les quatre anciennes médianes de requêtes ne permettent pas de chiffrer un gain régional. La [procédure Dublin](region.md) conserve les clés de `vercel.json` et détaille le diff proposé, la commande de prévisualisation et la vérification des fonctions. Aucun réglage réseau actif n’a changé.

Pour une validation ultérieure, il faut d’abord deux previews protégées du même code et une base de recette isolée en Irlande. Comparer les régions à code constant, puis les versions dans une même région. Vérifier les en-têtes HTML et RSC, les sorties de compte, la diffusion des bilans et la première trame des doubles de Paco. Le banc local refuse toute adresse distante pour ne jamais y transférer de session locale. Une recette distante nécessite son propre jeu de comptes et son propre adaptateur d’authentification. Aucun lancement du banc local ne peut produire à lui seul ces mesures.

Pour le terrain, voir la [procédure de comparaison de deux fenêtres](protocole.md#suivi-terrain-désactivé). L’adaptateur agrégé sans transmission réseau est testé par `pnpm exec tsx --test tests/performance-metrics.test.ts`. Un INP terrain ne se déduit pas de ces clics de laboratoire.

## Tableaux de décision par parcours

Le gain absolu est le p75 avant moins le p75 après. Le pourcentage vaut 100 × (avant − après) / avant. Une valeur négative indique un ralentissement ou une hausse du CLS. Le tiret signale une cible non définie, un pourcentage indéfini pour une base nulle ou l’absence de verdict de seuil. La médiane utilise la moyenne des deux rangs centraux pour un effectif pair. Le p75 utilise le rang supérieur. Un seuil d’alerte déclenche une vérification, même si la cible est atteinte. Les [tableaux complets](final.md) incluent échecs par groupe, signaux d’erreur et intervalles interquartiles. Une étape échouée ou dont le cache est invérifiable ne contribue pas au p75. Les mesures d’une autre série ne la remplacent pas.

### Local · mobile · cache vide · compte neuf

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Accueil direct · délai (ms) | 10 / 10 | 2 442,5 / 2 618,5 | 2 756 | 2 783 | -27 | -1 | < 800 ms | manquée |
| Accueil direct · LCP (ms) | 10 / 10 | 2 462 / 2 304 | 2 816 | 2 456 | 360 | 12,8 | — | — |
| Accueil direct · CLS | 10 / 10 | 0,00116 / 0,00119 | 0,00116 | 0,00119 | -0,00003 | -2,6 | ≤ 0,10 | atteinte, alerte |
| Accueil → Paco · délai (ms) | 10 / 10 | 864,5 / 691 | 981 | 729 | 252 | 25,7 | < 500 ms | manquée |
| Première réponse écrite simulée · délai (ms) | 10 / 10 | 410 / 347 | 419 | 410 | 9 | 2,1 | — | — |
| Audio simulé disponible · délai (ms) | 10 / 10 | 433,5 / 459 | 557 | 705 | -148 | -26,6 | — | alerte |
| Paco → Progression · délai (ms) | 10 / 10 | 519,5 / 189,5 | 638 | 232 | 406 | 63,6 | — | — |
| Progression → Accueil · délai (ms) | 10 / 10 | 322 / 274,5 | 340 | 355 | -15 | -4,4 | — | — |
| Retour arrière · délai (ms) | 10 / 10 | 206,5 / 252 | 232 | 308 | -76 | -32,8 | — | alerte |
| Rechargement de Progression · délai (ms) | 10 / 10 | 1 021,5 / 934 | 1 063 | 1 172 | -109 | -10,3 | — | alerte |
| Rechargement de Progression · LCP (ms) | 10 / 10 | 994 / 922 | 1 036 | 1 156 | -120 | -11,6 | — | alerte |
| Rechargement de Progression · CLS | 10 / 10 | 0,00797 / 0,00797 | 0,0083 | 0,00797 | 0,00033 | 4 | ≤ 0,10 | atteinte |

### Local · mobile · cache vide · invité

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · délai (ms) | 10 / 10 | 2 628,5 / 2 494,5 | 2 721 | 2 675 | 46 | 1,7 | — | — |
| Page publique · LCP (ms) | 10 / 10 | 1 514 / 1 288 | 1 820 | 1 344 | 476 | 26,2 | < 1 500 ms | atteinte |
| Page publique · CLS | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | ≤ 0,10 | atteinte, alerte |
| Premier média · délai (ms) | 10 / 10 | 782 / 819,5 | 821 | 842 | -21 | -2,6 | — | — |

### Local · mobile · cache vide · Premium avec historique

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · délai (ms) | 10 / 10 | 2 589 / 2 510,5 | 2 675 | 2 776 | -101 | -3,8 | — | — |
| Page publique · LCP (ms) | 10 / 10 | 2 056 / 1 268 | 2 160 | 1 396 | 764 | 35,4 | < 1 500 ms | atteinte |
| Page publique · CLS | 10 / 10 | 0,00221 / 0 | 0,00221 | 0,00223 | -0,00002 | -0,9 | ≤ 0,10 | atteinte, alerte |
| Accueil direct · délai (ms) | 10 / 10 | 2 747 / 2 582,5 | 2 945 | 2 844 | 101 | 3,4 | < 800 ms | manquée |
| Accueil direct · LCP (ms) | 10 / 10 | 2 792 / 2 198 | 3 020 | 2 368 | 652 | 21,6 | — | — |
| Accueil direct · CLS | 10 / 10 | 0,0016 / 0,00203 | 0,0016 | 0,00203 | -0,00043 | -26,9 | ≤ 0,10 | atteinte, alerte |
| Accueil → Paco · délai (ms) | 10 / 10 | 1 060 / 866 | 1 254 | 954 | 300 | 23,9 | < 500 ms | manquée |
| Première réponse écrite simulée · délai (ms) | 10 / 10 | 685 / 447 | 768 | 610 | 158 | 20,6 | — | — |
| Audio simulé disponible · délai (ms) | 10 / 10 | 623,5 / 409 | 740 | 456 | 284 | 38,4 | — | — |
| Paco → Progression · délai (ms) | 10 / 10 | 616 / 305,5 | 744 | 416 | 328 | 44,1 | — | — |
| Progression → Accueil · délai (ms) | 10 / 10 | 345 / 267,5 | 438 | 543 | -105 | -24 | — | alerte |
| Retour arrière · délai (ms) | 10 / 10 | 304 / 276 | 350 | 322 | 28 | 8 | — | — |
| Rechargement de Progression · délai (ms) | 10 / 10 | 1 268 / 983 | 1 380 | 1 128 | 252 | 18,3 | — | — |
| Rechargement de Progression · LCP (ms) | 10 / 10 | 1 228 / 960 | 1 276 | 1 072 | 204 | 16 | — | — |
| Rechargement de Progression · CLS | 10 / 10 | 0,07708 / 0,07674 | 0,07708 | 0,07674 | 0,00034 | 0,4 | ≤ 0,10 | atteinte |

### Local · mobile · cache chaud · compte neuf

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Accueil direct · délai (ms) | 10 / 10 | 840,5 / 702 | 967 | 923 | 44 | 4,6 | < 800 ms | manquée |
| Accueil direct · LCP (ms) | 10 / 10 | 928 / 666 | 1 008 | 952 | 56 | 5,6 | — | — |
| Accueil direct · CLS | 10 / 10 | 0,00116 / 0 | 0,00116 | 0 | 0,00116 | 100 | ≤ 0,10 | atteinte, alerte |
| Accueil → Paco · délai (ms) | 10 / 10 | 533 / 439,5 | 716 | 591 | 125 | 17,5 | < 200 et < 500 ms | manquée, Paco manqué |
| Première réponse écrite simulée · délai (ms) | 10 / 10 | 370 / 310 | 417 | 399 | 18 | 4,3 | — | — |
| Audio simulé disponible · délai (ms) | 10 / 10 | 368 / 408 | 434 | 481 | -47 | -10,8 | — | — |
| Paco → Progression · délai (ms) | 10 / 10 | 360,5 / 158 | 392 | 168 | 224 | 57,1 | < 200 ms | atteinte |
| Progression → Accueil · délai (ms) | 10 / 10 | 351,5 / 219,5 | 421 | 223 | 198 | 47 | < 200 ms | manquée |
| Retour arrière · délai (ms) | 10 / 10 | 208,5 / 213 | 233 | 325 | -92 | -39,5 | < 200 ms | manquée, alerte |
| Rechargement de Progression · délai (ms) | 10 / 10 | 899,5 / 811,5 | 950 | 929 | 21 | 2,2 | — | — |
| Rechargement de Progression · LCP (ms) | 10 / 10 | 866 / 798 | 940 | 908 | 32 | 3,4 | — | — |
| Rechargement de Progression · CLS | 10 / 10 | 0 / 0,00399 | 0,00797 | 0,00797 | 0 | 0 | ≤ 0,10 | atteinte, alerte |

### Local · mobile · cache chaud · invité

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · délai (ms) | 10 / 10 | 809,5 / 788 | 901 | 841 | 60 | 6,7 | — | — |
| Page publique · LCP (ms) | 10 / 10 | 516 / 482 | 576 | 512 | 64 | 11,1 | < 1 500 ms | atteinte |
| Page publique · CLS | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | ≤ 0,10 | atteinte |
| Premier média · délai (ms) | 10 / 10 | 384,5 / 398 | 528 | 471 | 57 | 10,8 | — | — |

### Local · mobile · cache chaud · Premium avec historique

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · délai (ms) | 10 / 10 | 993,5 / 930 | 1 104 | 1 110 | -6 | -0,5 | — | — |
| Page publique · LCP (ms) | 10 / 10 | 952 / 518 | 964 | 656 | 308 | 32 | < 1 500 ms | atteinte |
| Page publique · CLS | 10 / 10 | 0,00107 / 0 | 0,00221 | 0 | 0,00221 | 100 | ≤ 0,10 | atteinte |
| Accueil direct · délai (ms) | 10 / 10 | 1 016,5 / 780,5 | 1 137 | 887 | 250 | 22 | < 800 ms | manquée |
| Accueil direct · LCP (ms) | 10 / 10 | 1 054 / 764 | 1 184 | 848 | 336 | 28,4 | — | — |
| Accueil direct · CLS | 10 / 10 | 0,0016 / 0 | 0,0016 | 0 | 0,0016 | 100 | ≤ 0,10 | atteinte |
| Accueil → Paco · délai (ms) | 10 / 10 | 769,5 / 551 | 837 | 604 | 233 | 27,8 | < 200 et < 500 ms | manquée, Paco manqué |
| Première réponse écrite simulée · délai (ms) | 10 / 10 | 632,5 / 387,5 | 643 | 409 | 234 | 36,4 | — | — |
| Audio simulé disponible · délai (ms) | 10 / 10 | 639 / 536,5 | 692 | 758 | -66 | -9,5 | — | — |
| Paco → Progression · délai (ms) | 10 / 10 | 452,5 / 251,5 | 471 | 349 | 122 | 25,9 | < 200 ms | manquée |
| Progression → Accueil · délai (ms) | 10 / 10 | 363,5 / 240 | 459 | 288 | 171 | 37,3 | < 200 ms | manquée |
| Retour arrière · délai (ms) | 10 / 10 | 295 / 274 | 349 | 286 | 63 | 18,1 | < 200 ms | manquée |
| Rechargement de Progression · délai (ms) | 10 / 10 | 986,5 / 921 | 1 180 | 1 159 | 21 | 1,8 | — | — |
| Rechargement de Progression · LCP (ms) | 10 / 10 | 962 / 906 | 1 144 | 1 128 | 16 | 1,4 | — | — |
| Rechargement de Progression · CLS | 10 / 10 | 0,07674 / 0,03837 | 0,07674 | 0,07674 | 0 | 0 | ≤ 0,10 | atteinte |

### Local · ordinateur · cache vide · compte neuf

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Accueil direct · délai (ms) | 11 / 10 | 1 304 / 1 090 | 1 423 | 1 439 | -16 | -1,1 | — | — |
| Accueil direct · LCP (ms) | 11 / 10 | 1 368 / 944 | 1 496 | 1 048 | 448 | 29,9 | — | — |
| Accueil direct · CLS | 11 / 10 | 0,00221 / 0,00221 | 0,00221 | 0,00221 | 0 | 0 | — | — |
| Accueil → Paco · délai (ms) | 11 / 10 | 289 / 322,5 | 337 | 423 | -86 | -25,5 | — | alerte |
| Première réponse écrite simulée · délai (ms) | 11 / 10 | 194 / 203 | 214 | 213 | 1 | 0,5 | — | — |
| Audio simulé disponible · délai (ms) | 11 / 10 | 210 / 207 | 226 | 259 | -33 | -14,6 | — | — |
| Paco → Progression · délai (ms) | 11 / 10 | 172 / 98 | 179 | 115 | 64 | 35,8 | — | — |
| Progression → Accueil · délai (ms) | 11 / 10 | 134 / 114,5 | 144 | 126 | 18 | 12,5 | — | — |
| Retour arrière · délai (ms) | 11 / 10 | 112 / 127 | 125 | 132 | -7 | -5,6 | — | — |
| Rechargement de Progression · délai (ms) | 11 / 10 | 463 / 349 | 543 | 507 | 36 | 6,6 | — | — |
| Rechargement de Progression · LCP (ms) | 11 / 10 | 444 / 328 | 520 | 488 | 32 | 6,2 | — | — |
| Rechargement de Progression · CLS | 11 / 10 | 0,00012 / 0,00012 | 0,00012 | 0,00012 | 0 | 0 | — | — |

### Local · ordinateur · cache vide · invité

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · délai (ms) | 10 / 10 | 1 448,5 / 1 283,5 | 1 635 | 1 583 | 52 | 3,2 | — | — |
| Page publique · LCP (ms) | 10 / 10 | 994 / 936 | 1 296 | 1 188 | 108 | 8,3 | — | — |
| Page publique · CLS | 10 / 10 | 0,0021 / 0,0021 | 0,0021 | 0,0021 | 0 | 0 | — | — |
| Premier média · délai (ms) | 10 / 10 | 418,5 / 392,5 | 477 | 447 | 30 | 6,3 | — | — |

### Local · ordinateur · cache vide · Premium avec historique

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · délai (ms) | 11 / 11 | 1 290 / 1 256 | 1 434 | 1 593 | -159 | -11,1 | — | alerte |
| Page publique · LCP (ms) | 11 / 11 | 1 024 / 960 | 1 200 | 1 100 | 100 | 8,3 | — | — |
| Page publique · CLS | 11 / 11 | 0,0021 / 0,0021 | 0,0021 | 0,0021 | 0 | 0 | — | alerte |
| Accueil direct · délai (ms) | 11 / 11 | 1 355 / 1 122 | 1 385 | 1 295 | 90 | 6,5 | — | — |
| Accueil direct · LCP (ms) | 11 / 11 | 1 356 / 980 | 1 456 | 1 104 | 352 | 24,2 | — | — |
| Accueil direct · CLS | 11 / 11 | 0,00143 / 0,00144 | 0,00143 | 0,00144 | -0,00001 | -0,7 | — | alerte |
| Accueil → Paco · délai (ms) | 11 / 11 | 325 / 354 | 425 | 381 | 44 | 10,4 | — | — |
| Première réponse écrite simulée · délai (ms) | 11 / 11 | 252 / 201 | 296 | 214 | 82 | 27,7 | — | — |
| Audio simulé disponible · délai (ms) | 11 / 11 | 224 / 226 | 264 | 260 | 4 | 1,5 | — | — |
| Paco → Progression · délai (ms) | 11 / 11 | 178 / 111 | 242 | 153 | 89 | 36,8 | — | — |
| Progression → Accueil · délai (ms) | 11 / 11 | 113 / 123 | 146 | 144 | 2 | 1,4 | — | — |
| Retour arrière · délai (ms) | 11 / 11 | 137 / 125 | 160 | 145 | 15 | 9,4 | — | — |
| Rechargement de Progression · délai (ms) | 11 / 11 | 590 / 508 | 716 | 595 | 121 | 16,9 | — | — |
| Rechargement de Progression · LCP (ms) | 11 / 11 | 584 / 496 | 708 | 576 | 132 | 18,6 | — | — |
| Rechargement de Progression · CLS | 11 / 11 | 0,01333 / 0,01333 | 0,01333 | 0,01333 | 0 | 0 | — | — |

### Local · ordinateur · cache chaud · compte neuf

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Accueil direct · délai (ms) | 11 / 10 | 514 / 430,5 | 581 | 487 | 94 | 16,2 | — | — |
| Accueil direct · LCP (ms) | 11 / 10 | 524 / 436 | 584 | 480 | 104 | 17,8 | — | — |
| Accueil direct · CLS | 11 / 10 | 0,00221 / 0,00221 | 0,00221 | 0,00221 | 0 | 0 | — | alerte |
| Accueil → Paco · délai (ms) | 11 / 10 | 165 / 188,5 | 210 | 212 | -2 | -1 | — | — |
| Première réponse écrite simulée · délai (ms) | 11 / 10 | 188 / 186 | 210 | 200 | 10 | 4,8 | — | — |
| Audio simulé disponible · délai (ms) | 11 / 10 | 204 / 192 | 215 | 229 | -14 | -6,5 | — | — |
| Paco → Progression · délai (ms) | 11 / 10 | 155 / 104,5 | 179 | 162 | 17 | 9,5 | — | — |
| Progression → Accueil · délai (ms) | 11 / 10 | 114 / 107,5 | 129 | 125 | 4 | 3,1 | — | — |
| Retour arrière · délai (ms) | 11 / 10 | 134 / 117 | 181 | 128 | 53 | 29,3 | — | — |
| Rechargement de Progression · délai (ms) | 11 / 10 | 476 / 306 | 568 | 349 | 219 | 38,6 | — | — |
| Rechargement de Progression · LCP (ms) | 11 / 10 | 452 / 280 | 544 | 332 | 212 | 39 | — | — |
| Rechargement de Progression · CLS | 11 / 10 | 0,00012 / 0,00012 | 0,00012 | 0,00012 | 0 | 0 | — | — |

### Local · ordinateur · cache chaud · invité

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · délai (ms) | 10 / 10 | 249,5 / 271,5 | 314 | 291 | 23 | 7,3 | — | — |
| Page publique · LCP (ms) | 10 / 10 | 236 / 214 | 296 | 256 | 40 | 13,5 | — | — |
| Page publique · CLS | 10 / 10 | 0,0021 / 0,00064 | 0,0021 | 0,0021 | 0 | 0 | — | — |
| Premier média · délai (ms) | 10 / 10 | 202 / 212 | 242 | 222 | 20 | 8,3 | — | — |

### Local · ordinateur · cache chaud · Premium avec historique

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · délai (ms) | 11 / 11 | 372 / 408 | 454 | 516 | -62 | -13,7 | — | alerte |
| Page publique · LCP (ms) | 11 / 11 | 256 / 260 | 376 | 432 | -56 | -14,9 | — | alerte |
| Page publique · CLS | 11 / 11 | 0,0021 / 0,0019 | 0,0021 | 0,0021 | 0 | 0 | — | — |
| Accueil direct · délai (ms) | 11 / 11 | 553 / 453 | 585 | 486 | 99 | 16,9 | — | — |
| Accueil direct · LCP (ms) | 11 / 11 | 564 / 460 | 596 | 560 | 36 | 6 | — | — |
| Accueil direct · CLS | 11 / 11 | 0,00143 / 0,00144 | 0,00143 | 0,00144 | -0,00001 | -0,7 | — | alerte |
| Accueil → Paco · délai (ms) | 11 / 11 | 243 / 190 | 281 | 230 | 51 | 18,1 | — | — |
| Première réponse écrite simulée · délai (ms) | 11 / 11 | 231 / 191 | 256 | 229 | 27 | 10,5 | — | — |
| Audio simulé disponible · délai (ms) | 11 / 11 | 228 / 229 | 247 | 293 | -46 | -18,6 | — | — |
| Paco → Progression · délai (ms) | 11 / 11 | 154 / 111 | 207 | 129 | 78 | 37,7 | — | — |
| Progression → Accueil · délai (ms) | 11 / 11 | 144 / 90 | 163 | 134 | 29 | 17,8 | — | — |
| Retour arrière · délai (ms) | 11 / 11 | 111 / 126 | 125 | 144 | -19 | -15,2 | — | — |
| Rechargement de Progression · délai (ms) | 11 / 11 | 504 / 342 | 540 | 487 | 53 | 9,8 | — | — |
| Rechargement de Progression · LCP (ms) | 11 / 11 | 500 / 336 | 552 | 476 | 76 | 13,8 | — | — |
| Rechargement de Progression · CLS | 11 / 11 | 0,01333 / 0,01333 | 0,01333 | 0,01333 | 0 | 0 | — | — |

### Local · compte neuf sur mobile après le correctif du retour

Comparaison indépendante avec la référence instrumentée. Un contexte à la fois. [Détail des métriques et des échecs](retour.md) · [Avant](retour-avant.jsonl) · [Après](retour-apres.jsonl).

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| mobile · cache vide · retour arrière · délai (ms) | 10 / 10 | 204,5 / 192,5 | 219 | 234 | -15 | -6,8 | — | — |
| mobile · cache chaud · retour arrière · délai (ms) | 10 / 10 | 200 / 205,5 | 207 | 244 | -37 | -17,9 | < 200 ms | manquée |

### Local · compte connecté sur la page publique dynamique, variante 01

Comparaison indépendante avec la référence instrumentée. Un contexte à la fois. [Détail des métriques et des échecs](dynamique.md) · [Avant](dynamique-avant.jsonl) · [Après](dynamique-apres.jsonl).

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| mobile · cache vide · délai (ms) | 10 / 10 | 2 088 / 2 245,5 | 2 462 | 2 480 | -18 | -0,7 | — | — |
| mobile · cache vide · LCP (ms) | 10 / 10 | 1 544 / 1 654 | 2 000 | 2 000 | 0 | 0 | < 1 500 ms | manquée |
| mobile · cache vide · CLS | 10 / 10 | 0,00221 / 0,00221 | 0,00221 | 0,00221 | 0 | 0 | ≤ 0,10 | atteinte |
| mobile · cache vide · FCP (ms) | 10 / 10 | 522 / 546 | 772 | 668 | 104 | 13,5 | — | — |
| mobile · cache chaud · délai (ms) | 10 / 10 | 788,5 / 831 | 930 | 995 | -65 | -7 | — | — |
| mobile · cache chaud · LCP (ms) | 10 / 10 | 786 / 790 | 832 | 964 | -132 | -15,9 | < 1 500 ms | atteinte, alerte |
| mobile · cache chaud · CLS | 10 / 10 | 0 / 0 | 0,00116 | 0 | 0,00116 | 100 | ≤ 0,10 | atteinte |
| mobile · cache chaud · FCP (ms) | 10 / 10 | 222 / 240 | 324 | 300 | 24 | 7,4 | — | — |
| ordinateur · cache vide · délai (ms) | 10 / 10 | 942 / 725 | 1 060 | 928 | 132 | 12,5 | — | — |
| ordinateur · cache vide · LCP (ms) | 10 / 10 | 804 / 624 | 840 | 672 | 168 | 20 | — | — |
| ordinateur · cache vide · CLS | 10 / 10 | 0,0021 / 0,0021 | 0,0021 | 0,0021 | 0 | 0 | — | — |
| ordinateur · cache vide · FCP (ms) | 10 / 10 | 234 / 216 | 288 | 232 | 56 | 19,4 | — | — |
| ordinateur · cache chaud · délai (ms) | 10 / 10 | 346 / 318 | 618 | 392 | 226 | 36,6 | — | — |
| ordinateur · cache chaud · LCP (ms) | 10 / 10 | 242 / 256 | 532 | 296 | 236 | 44,4 | — | — |
| ordinateur · cache chaud · CLS | 10 / 10 | 0,0021 / 0,0021 | 0,0021 | 0,0021 | 0 | 0 | — | — |
| ordinateur · cache chaud · FCP (ms) | 10 / 10 | 222 / 220 | 240 | 252 | -12 | -5 | — | — |

### Local · compte connecté sur la page publique dynamique, variante 01 · répétition

Comparaison indépendante avec la référence instrumentée. Un contexte à la fois. [Détail des métriques et des échecs](dynamique-bis.md) · [Avant](dynamique-bis-avant.jsonl) · [Après](dynamique-bis-apres.jsonl).

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| mobile · cache vide · délai (ms) | 11 / 10 | 2 025 / 1 956 | 2 214 | 2 186 | 28 | 1,3 | — | — |
| mobile · cache vide · LCP (ms) | 11 / 10 | 1 448 / 1 444 | 1 564 | 1 548 | 16 | 1 | < 1 500 ms | manquée |
| mobile · cache vide · CLS | 11 / 10 | 0,00221 / 0,00221 | 0,00221 | 0,00221 | 0 | 0 | ≤ 0,10 | atteinte |
| mobile · cache vide · FCP (ms) | 11 / 10 | 456 / 528 | 576 | 544 | 32 | 5,6 | — | — |
| mobile · cache chaud · délai (ms) | 11 / 10 | 807 / 700 | 1 069 | 953 | 116 | 10,9 | — | — |
| mobile · cache chaud · LCP (ms) | 11 / 10 | 764 / 666 | 1 024 | 836 | 188 | 18,4 | < 1 500 ms | atteinte |
| mobile · cache chaud · CLS | 11 / 10 | 0 / 0 | 0,00221 | 0 | 0,00221 | 100 | ≤ 0,10 | atteinte |
| mobile · cache chaud · FCP (ms) | 11 / 10 | 256 / 234 | 384 | 344 | 40 | 10,4 | — | — |
| ordinateur · cache vide · délai (ms) | 10 / 10 | 670 / 785 | 704 | 821 | -117 | -16,6 | — | alerte |
| ordinateur · cache vide · LCP (ms) | 10 / 10 | 460 / 642 | 612 | 728 | -116 | -19 | — | alerte |
| ordinateur · cache vide · CLS | 10 / 10 | 0,0021 / 0,0021 | 0,0021 | 0,0021 | 0 | 0 | — | — |
| ordinateur · cache vide · FCP (ms) | 10 / 10 | 196 / 200 | 216 | 228 | -12 | -5,6 | — | — |
| ordinateur · cache chaud · délai (ms) | 10 / 10 | 306 / 249,5 | 340 | 301 | 39 | 11,5 | — | — |
| ordinateur · cache chaud · LCP (ms) | 10 / 10 | 206 / 202 | 220 | 208 | 12 | 5,5 | — | — |
| ordinateur · cache chaud · CLS | 10 / 10 | 0,0021 / 0,0021 | 0,0021 | 0,0021 | 0 | 0 | — | — |
| ordinateur · cache chaud · FCP (ms) | 10 / 10 | 206 / 202 | 220 | 208 | 12 | 5,5 | — | — |

## Décision

**Ne pas déployer cette branche en l’état.** Les gains sur l’ouverture de Progression, la taille du document Premium et la quantité d’images publiques transférées sont mesurés localement. Le premier affichage connecté ralentit avec le prérendu. L’accueil privé et l’accès à Paco restent au-dessus des cibles dans la comparaison complète. Les retards de peinture de l’accueil et du rechargement, le premier octet sous charge et les dépassements de délai sur ordinateur exigent une nouvelle validation.

| Lot | Décision proposée |
|---|---|
| A · Région | Conserver la configuration actuelle. Tester Dublin uniquement sur deux previews protégées avec la même base de recette. Aucun gain régional annoncé. |
| B · Espace élève | Retenir pour la recette la réduction de l’historique initial et les lectures parallèles. Reprendre le profilage de la première peinture et de la diffusion HTML sous charge avant publication. |
| C · Accueil et vidéo | Écarter le diff du prérendu et des images de la prochaine intégration. Garder la reprise vidéo sur demande en recette et vérifier le premier geste sur un vrai iPhone. |
| D · Navigation et suivi | Laisser le diff 03 à part jusqu’à un essai direct avec et sans le correctif. Contrôler l’historique et les transitions à chaud sur les deux offres. Garder les mesures terrain désactivées tant qu’un collecteur conforme et le consentement ne sont pas validés. |

La prochaine comparaison devrait commencer par le diff 01 seul, avec les mêmes marqueurs, dix mesures valides par groupe, vérification des échecs et contrôle du cache sur le CDN. Les [diffs séparés](protocole.md#diffs-à-examiner-séparément) permettent de le reconstruire sans réintroduire le prérendu public. Aucune fusion, publication ou modification des réglages de production n’a été effectuée.
