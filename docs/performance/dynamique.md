# Comparaison détaillée des parcours

Les p75 de chaque ligne sont indépendants. La médiane est la moyenne des deux valeurs centrales pour un effectif pair. Les quartiles utilisent le rang supérieur (8ᵉ sur 10 pour le p75). Les verdicts utilisent les valeurs sans arrondi.

N compte les valeurs valides de chaque métrique. Les échecs restent dans le bilan des essais. Un gain positif correspond à une baisse du p75. Le pourcentage vaut 100 × (avant − après) / avant et reste indéfini si la référence vaut zéro.

Les objectifs concernent le mobile. Pour Paco à chaud, les deux seuils s’appliquent. Une alerte signale une hausse du p75 de plus de 10 % et 50 ms, une hausse de plus de 10 % du volume initial ou du JavaScript initial, une hausse du CLS (p75 ou maximum), du taux d’échec ou du nombre moyen d’erreurs par essai.

## local · mobile · cache vide · historique volumineux

| Parcours | Échecs / essais avant → après | Erreurs avant → après |
|---|---:|---:|
| Page publique | 0/10 → 0/10 | 0 → 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · délai (ms) | 10 / 10 | 2 088 / 2 245,5 | 2 462 | 2 480 | -18 | -0,7 | — | — |
| Page publique · LCP (ms) | 10 / 10 | 1 544 / 1 654 | 2 000 | 2 000 | 0 | 0 | < 1 500 ms | manquée |
| Page publique · CLS | 10 / 10 | 0,00221 / 0,00221 | 0,00221 | 0,00221 | 0 | 0 | ≤ 0,10 | atteinte |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Page publique · élément LCP | /monmono/paysage.svg × 10 | /monmono/paysage.svg × 10 |
| Page publique · Document (octets, p75) | 7 928 | 7 927 |
| Page publique · Fetch (octets, p75) | 3 392 | 3 394 |
| Page publique · Font (octets, p75) | 138 922 | 138 922 |
| Page publique · Image (octets, p75) | 719 483 | 719 483 |
| Page publique · Other (octets, p75) | 886 | 886 |
| Page publique · Script (octets, p75) | 174 411 | 174 686 |
| Page publique · Stylesheet (octets, p75) | 26 697 | 26 645 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · TTFB (ms) | 10 / 10 | 66,5 / 50 | 88 | 140 | -52 | -59,1 | — | à répéter |
| Page publique · FCP (ms) | 10 / 10 | 522 / 546 | 772 | 668 | 104 | 13,5 | — | — |
| Page publique · total transféré (octets) | 10 / 10 | 1 071 718,5 / 1 071 943 | 1 071 719 | 1 071 943 | -224 | -0 | — | — |
| Page publique · JavaScript (octets) | 10 / 10 | 174 411 / 174 686 | 174 411 | 174 686 | -275 | -0,2 | — | — |
| Page publique · requêtes | 10 / 10 | 33 / 33 | 33 | 33 | 0 | 0 | — | — |
| Page publique · tâches longues | 10 / 10 | 4 / 4 | 5 | 5 | 0 | 0 | — | — |
| Page publique · temps bloquant (ms) | 10 / 10 | 528 / 549,5 | 691 | 784 | -93 | -13,5 | — | à répéter |
| Page publique · requêtes anticipées | 10 / 10 | 2 / 2 | 2 | 2 | 0 | 0 | — | — |
| Page publique · volume anticipé (octets) | 10 / 10 | 2 574,5 / 2 577 | 2 575 | 2 577 | -2 | -0,1 | — | — |
| Page publique · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Page publique · délai (ms) | 1 774 – 2 462 | 2 099 – 2 480 |
| Page publique · TTFB (ms) | 46 – 88 | 39 – 140 |
| Page publique · FCP (ms) | 456 – 772 | 528 – 668 |
| Page publique · LCP (ms) | 1 348 – 2 000 | 1 360 – 2 000 |
| Page publique · CLS | 0,00221 – 0,00221 | 0,00221 – 0,00221 |
| Page publique · total transféré (octets) | 1 071 718 – 1 071 719 | 1 071 226 – 1 071 943 |
| Page publique · JavaScript (octets) | 174 411 – 174 411 | 174 686 – 174 686 |
| Page publique · requêtes | 33 – 33 | 33 – 33 |
| Page publique · tâches longues | 3 – 5 | 4 – 5 |
| Page publique · temps bloquant (ms) | 437 – 691 | 435 – 784 |
| Page publique · requêtes anticipées | 2 – 2 | 2 – 2 |
| Page publique · volume anticipé (octets) | 2 574 – 2 575 | 1 860 – 2 577 |
| Page publique · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · mobile · cache chaud · historique volumineux

| Parcours | Échecs / essais avant → après | Erreurs avant → après |
|---|---:|---:|
| Page publique | 0/10 → 0/10 | 0 → 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · délai (ms) | 10 / 10 | 788,5 / 831 | 930 | 995 | -65 | -7 | — | — |
| Page publique · LCP (ms) | 10 / 10 | 786 / 790 | 832 | 964 | -132 | -15,9 | < 1 500 ms | atteinte, à répéter |
| Page publique · CLS | 10 / 10 | 0 / 0 | 0,00116 | 0 | 0,00116 | 100 | ≤ 0,10 | atteinte |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Page publique · élément LCP | /monmono/paysage.svg × 10 | /monmono/paysage.svg × 10 |
| Page publique · Document (octets, p75) | 7 928 | 7 927 |
| Page publique · Fetch (octets, p75) | 3 392 | 3 395 |
| Page publique · Font (octets, p75) | 2 596 | 2 596 |
| Page publique · Image (octets, p75) | 4 673 | 4 673 |
| Page publique · Other (octets, p75) | 518 | 518 |
| Page publique · Script (octets, p75) | 0 | 0 |
| Page publique · Stylesheet (octets, p75) | 0 | 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · TTFB (ms) | 10 / 10 | 23 / 30 | 27 | 34 | -7 | -25,9 | — | — |
| Page publique · FCP (ms) | 10 / 10 | 222 / 240 | 324 | 300 | 24 | 7,4 | — | — |
| Page publique · total transféré (octets) | 10 / 10 | 19 106 / 19 108 | 19 107 | 19 109 | -2 | -0 | — | — |
| Page publique · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Page publique · requêtes | 10 / 10 | 33 / 33 | 33 | 33 | 0 | 0 | — | — |
| Page publique · tâches longues | 10 / 10 | 2 / 2 | 2 | 3 | -1 | -50 | — | — |
| Page publique · temps bloquant (ms) | 10 / 10 | 31,5 / 60 | 91 | 122 | -31 | -34,1 | — | — |
| Page publique · requêtes anticipées | 10 / 10 | 2 / 2 | 2 | 2 | 0 | 0 | — | — |
| Page publique · volume anticipé (octets) | 10 / 10 | 2 574 / 2 577 | 2 575 | 2 578 | -3 | -0,1 | — | — |
| Page publique · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Page publique · délai (ms) | 698 – 930 | 685 – 995 |
| Page publique · TTFB (ms) | 21 – 27 | 27 – 34 |
| Page publique · FCP (ms) | 204 – 324 | 212 – 300 |
| Page publique · LCP (ms) | 680 – 832 | 688 – 964 |
| Page publique · CLS | 0 – 0,00116 | 0 – 0 |
| Page publique · total transféré (octets) | 19 106 – 19 107 | 19 107 – 19 109 |
| Page publique · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Page publique · requêtes | 33 – 33 | 33 – 33 |
| Page publique · tâches longues | 1 – 2 | 1 – 3 |
| Page publique · temps bloquant (ms) | 23 – 91 | 26 – 122 |
| Page publique · requêtes anticipées | 2 – 2 | 2 – 2 |
| Page publique · volume anticipé (octets) | 2 574 – 2 575 | 2 576 – 2 578 |
| Page publique · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · ordinateur · cache vide · historique volumineux

| Parcours | Échecs / essais avant → après | Erreurs avant → après |
|---|---:|---:|
| Page publique | 0/10 → 0/10 | 0 → 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · délai (ms) | 10 / 10 | 942 / 725 | 1 060 | 928 | 132 | 12,5 | — | — |
| Page publique · LCP (ms) | 10 / 10 | 804 / 624 | 840 | 672 | 168 | 20 | — | — |
| Page publique · CLS | 10 / 10 | 0,0021 / 0,0021 | 0,0021 | 0,0021 | 0 | 0 | — | — |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Page publique · élément LCP | /monmono/paco-conseil.webp × 10 | /monmono/paco-conseil.webp × 10 |
| Page publique · Document (octets, p75) | 7 928 | 7 927 |
| Page publique · Fetch (octets, p75) | 3 392 | 3 394 |
| Page publique · Font (octets, p75) | 138 922 | 138 922 |
| Page publique · Image (octets, p75) | 719 483 | 719 483 |
| Page publique · Other (octets, p75) | 886 | 886 |
| Page publique · Script (octets, p75) | 174 411 | 174 686 |
| Page publique · Stylesheet (octets, p75) | 26 697 | 26 645 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · TTFB (ms) | 10 / 10 | 33 / 29 | 45 | 34 | 11 | 24,4 | — | — |
| Page publique · FCP (ms) | 10 / 10 | 234 / 216 | 288 | 232 | 56 | 19,4 | — | — |
| Page publique · total transféré (octets) | 10 / 10 | 1 071 001 / 1 070 277 | 1 071 719 | 1 071 943 | -224 | -0 | — | — |
| Page publique · JavaScript (octets) | 10 / 10 | 174 411 / 174 686 | 174 411 | 174 686 | -275 | -0,2 | — | — |
| Page publique · requêtes | 10 / 10 | 33 / 33 | 33 | 33 | 0 | 0 | — | — |
| Page publique · tâches longues | 10 / 10 | 3 / 3 | 4 | 3 | 1 | 25 | — | — |
| Page publique · temps bloquant (ms) | 10 / 10 | 203 / 81,5 | 267 | 142 | 125 | 46,8 | — | — |
| Page publique · requêtes anticipées | 10 / 10 | 2 / 2 | 2 | 2 | 0 | 0 | — | — |
| Page publique · volume anticipé (octets) | 10 / 10 | 1 857 / 911 | 2 575 | 2 577 | -2 | -0,1 | — | — |
| Page publique · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Page publique · délai (ms) | 861 – 1 060 | 685 – 928 |
| Page publique · TTFB (ms) | 29 – 45 | 24 – 34 |
| Page publique · FCP (ms) | 180 – 288 | 216 – 232 |
| Page publique · LCP (ms) | 688 – 840 | 460 – 672 |
| Page publique · CLS | 0,0021 – 0,0021 | 0,0021 – 0,0021 |
| Page publique · total transféré (octets) | 1 070 809 – 1 071 719 | 1 070 277 – 1 071 943 |
| Page publique · JavaScript (octets) | 174 411 – 174 411 | 174 686 – 174 686 |
| Page publique · requêtes | 33 – 33 | 33 – 33 |
| Page publique · tâches longues | 3 – 4 | 2 – 3 |
| Page publique · temps bloquant (ms) | 116 – 267 | 56 – 142 |
| Page publique · requêtes anticipées | 2 – 2 | 2 – 2 |
| Page publique · volume anticipé (octets) | 1 665 – 2 575 | 911 – 2 577 |
| Page publique · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · ordinateur · cache chaud · historique volumineux

| Parcours | Échecs / essais avant → après | Erreurs avant → après |
|---|---:|---:|
| Page publique | 0/10 → 0/10 | 0 → 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · délai (ms) | 10 / 10 | 346 / 318 | 618 | 392 | 226 | 36,6 | — | — |
| Page publique · LCP (ms) | 10 / 10 | 242 / 256 | 532 | 296 | 236 | 44,4 | — | — |
| Page publique · CLS | 10 / 10 | 0,0021 / 0,0021 | 0,0021 | 0,0021 | 0 | 0 | — | — |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Page publique · élément LCP | /monmono/paco-conseil.webp × 10 | /monmono/paco-conseil.webp × 10 |
| Page publique · Document (octets, p75) | 7 928 | 7 927 |
| Page publique · Fetch (octets, p75) | 3 391 | 3 394 |
| Page publique · Font (octets, p75) | 2 596 | 2 596 |
| Page publique · Image (octets, p75) | 4 673 | 4 673 |
| Page publique · Other (octets, p75) | 518 | 518 |
| Page publique · Script (octets, p75) | 0 | 0 |
| Page publique · Stylesheet (octets, p75) | 0 | 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · TTFB (ms) | 10 / 10 | 21,5 / 25 | 25 | 30 | -5 | -20 | — | — |
| Page publique · FCP (ms) | 10 / 10 | 222 / 220 | 240 | 252 | -12 | -5 | — | — |
| Page publique · total transféré (octets) | 10 / 10 | 19 106 / 19 107 | 19 106 | 19 108 | -2 | -0 | — | — |
| Page publique · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Page publique · requêtes | 10 / 10 | 33 / 33 | 33 | 33 | 0 | 0 | — | — |
| Page publique · tâches longues | 10 / 10 | 1 / 0,5 | 2 | 1 | 1 | 50 | — | — |
| Page publique · temps bloquant (ms) | 10 / 10 | 24,5 / 1 | 59 | 6 | 53 | 89,8 | — | — |
| Page publique · requêtes anticipées | 10 / 10 | 2 / 2 | 2 | 2 | 0 | 0 | — | — |
| Page publique · volume anticipé (octets) | 10 / 10 | 2 574 / 2 576 | 2 574 | 2 577 | -3 | -0,1 | — | — |
| Page publique · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Page publique · délai (ms) | 322 – 618 | 255 – 392 |
| Page publique · TTFB (ms) | 19 – 25 | 20 – 30 |
| Page publique · FCP (ms) | 192 – 240 | 192 – 252 |
| Page publique · LCP (ms) | 224 – 532 | 196 – 296 |
| Page publique · CLS | 0,0021 – 0,0021 | 0,0021 – 0,0021 |
| Page publique · total transféré (octets) | 17 441 – 19 106 | 17 442 – 19 108 |
| Page publique · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Page publique · requêtes | 33 – 33 | 33 – 33 |
| Page publique · tâches longues | 1 – 2 | 0 – 1 |
| Page publique · temps bloquant (ms) | 14 – 59 | 0 – 6 |
| Page publique · requêtes anticipées | 2 – 2 | 2 – 2 |
| Page publique · volume anticipé (octets) | 909 – 2 574 | 911 – 2 577 |
| Page publique · erreurs | 0 – 0 | 0 – 0 |

</details>
