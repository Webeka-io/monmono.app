# Comparaison détaillée des parcours

Les p75 de chaque ligne sont indépendants. La médiane est la moyenne des deux valeurs centrales pour un effectif pair. Les quartiles utilisent le rang supérieur (8ᵉ sur 10 pour le p75). Les verdicts utilisent les valeurs sans arrondi.

N compte les valeurs valides de chaque métrique. Les échecs restent dans le bilan des essais. Un gain positif correspond à une baisse du p75. Le pourcentage vaut 100 × (avant − après) / avant et reste indéfini si la référence vaut zéro.

Les objectifs concernent le mobile. Pour Paco à chaud, les deux seuils s’appliquent. Une alerte signale une hausse du p75 de plus de 10 % et 50 ms, une hausse de plus de 10 % du volume initial ou du JavaScript initial, une hausse du CLS (p75 ou maximum), du taux d’échec ou du nombre moyen d’erreurs par essai.

## local · mobile · cache vide · historique volumineux

| Parcours | Échecs / essais avant → après | Erreurs avant → après |
|---|---:|---:|
| Page publique | 0/11 → 1/11 | 0 → 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · délai (ms) | 11 / 10 | 2 025 / 1 956 | 2 214 | 2 186 | 28 | 1,3 | — | — |
| Page publique · LCP (ms) | 11 / 10 | 1 448 / 1 444 | 1 564 | 1 548 | 16 | 1 | < 1 500 ms | manquée |
| Page publique · CLS | 11 / 10 | 0,00221 / 0,00221 | 0,00221 | 0,00221 | 0 | 0 | ≤ 0,10 | atteinte |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Page publique · élément LCP | /monmono/paysage.svg × 11 | /monmono/paysage.svg × 10 |
| Page publique · Document (octets, p75) | 7 928 | 7 927 |
| Page publique · Fetch (octets, p75) | 3 392 | 3 394 |
| Page publique · Font (octets, p75) | 138 922 | 138 922 |
| Page publique · Image (octets, p75) | 719 483 | 719 483 |
| Page publique · Other (octets, p75) | 886 | 886 |
| Page publique · Script (octets, p75) | 174 411 | 174 686 |
| Page publique · Stylesheet (octets, p75) | 26 697 | 26 645 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · TTFB (ms) | 11 / 10 | 46 / 54,5 | 58 | 68 | -10 | -17,2 | — | — |
| Page publique · FCP (ms) | 11 / 10 | 456 / 528 | 576 | 544 | 32 | 5,6 | — | — |
| Page publique · total transféré (octets) | 11 / 10 | 1 071 718 / 1 071 943 | 1 071 719 | 1 071 943 | -224 | -0 | — | — |
| Page publique · JavaScript (octets) | 11 / 10 | 174 411 / 174 686 | 174 411 | 174 686 | -275 | -0,2 | — | — |
| Page publique · requêtes | 11 / 10 | 33 / 33 | 33 | 33 | 0 | 0 | — | — |
| Page publique · tâches longues | 11 / 10 | 3 / 3 | 5 | 5 | 0 | 0 | — | — |
| Page publique · temps bloquant (ms) | 11 / 10 | 548 / 473 | 647 | 526 | 121 | 18,7 | — | — |
| Page publique · requêtes anticipées | 11 / 10 | 2 / 2 | 2 | 2 | 0 | 0 | — | — |
| Page publique · volume anticipé (octets) | 11 / 10 | 2 574 / 2 577 | 2 575 | 2 577 | -2 | -0,1 | — | — |
| Page publique · erreurs | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Page publique · délai (ms) | 1 838 – 2 214 | 1 797 – 2 186 |
| Page publique · TTFB (ms) | 30 – 58 | 39 – 68 |
| Page publique · FCP (ms) | 416 – 576 | 448 – 544 |
| Page publique · LCP (ms) | 1 308 – 1 564 | 1 420 – 1 548 |
| Page publique · CLS | 0,00221 – 0,00221 | 0,00221 – 0,00221 |
| Page publique · total transféré (octets) | 1 071 717 – 1 071 719 | 1 071 942 – 1 071 943 |
| Page publique · JavaScript (octets) | 174 411 – 174 411 | 174 686 – 174 686 |
| Page publique · requêtes | 33 – 33 | 33 – 33 |
| Page publique · tâches longues | 2 – 5 | 3 – 5 |
| Page publique · temps bloquant (ms) | 414 – 647 | 419 – 526 |
| Page publique · requêtes anticipées | 2 – 2 | 2 – 2 |
| Page publique · volume anticipé (octets) | 2 573 – 2 575 | 2 576 – 2 577 |
| Page publique · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · mobile · cache chaud · historique volumineux

| Parcours | Échecs / essais avant → après | Erreurs avant → après |
|---|---:|---:|
| Page publique | 0/11 → 1/11 | 0 → 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · délai (ms) | 11 / 10 | 807 / 700 | 1 069 | 953 | 116 | 10,9 | — | — |
| Page publique · LCP (ms) | 11 / 10 | 764 / 666 | 1 024 | 836 | 188 | 18,4 | < 1 500 ms | atteinte |
| Page publique · CLS | 11 / 10 | 0 / 0 | 0,00221 | 0 | 0,00221 | 100 | ≤ 0,10 | atteinte |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Page publique · élément LCP | /monmono/paysage.svg × 11 | /monmono/paysage.svg × 10 |
| Page publique · Document (octets, p75) | 7 928 | 7 927 |
| Page publique · Fetch (octets, p75) | 3 392 | 3 394 |
| Page publique · Font (octets, p75) | 2 596 | 2 596 |
| Page publique · Image (octets, p75) | 4 673 | 4 673 |
| Page publique · Other (octets, p75) | 518 | 518 |
| Page publique · Script (octets, p75) | 0 | 0 |
| Page publique · Stylesheet (octets, p75) | 0 | 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · TTFB (ms) | 11 / 10 | 25 / 29 | 34 | 33 | 1 | 2,9 | — | — |
| Page publique · FCP (ms) | 11 / 10 | 256 / 234 | 384 | 344 | 40 | 10,4 | — | — |
| Page publique · total transféré (octets) | 11 / 10 | 19 106 / 19 107 | 19 107 | 19 108 | -1 | -0 | — | — |
| Page publique · JavaScript (octets) | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Page publique · requêtes | 11 / 10 | 33 / 33 | 33 | 33 | 0 | 0 | — | — |
| Page publique · tâches longues | 11 / 10 | 2 / 2 | 2 | 2 | 0 | 0 | — | — |
| Page publique · temps bloquant (ms) | 11 / 10 | 52 / 43,5 | 86 | 76 | 10 | 11,6 | — | — |
| Page publique · requêtes anticipées | 11 / 10 | 2 / 2 | 2 | 2 | 0 | 0 | — | — |
| Page publique · volume anticipé (octets) | 11 / 10 | 2 574 / 2 576 | 2 575 | 2 577 | -2 | -0,1 | — | — |
| Page publique · erreurs | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Page publique · délai (ms) | 771 – 1 069 | 652 – 953 |
| Page publique · TTFB (ms) | 20 – 34 | 26 – 33 |
| Page publique · FCP (ms) | 208 – 384 | 192 – 344 |
| Page publique · LCP (ms) | 708 – 1 024 | 628 – 836 |
| Page publique · CLS | 0 – 0,00221 | 0 – 0 |
| Page publique · total transféré (octets) | 19 105 – 19 107 | 19 106 – 19 108 |
| Page publique · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Page publique · requêtes | 33 – 33 | 33 – 33 |
| Page publique · tâches longues | 2 – 2 | 1 – 2 |
| Page publique · temps bloquant (ms) | 36 – 86 | 23 – 76 |
| Page publique · requêtes anticipées | 2 – 2 | 2 – 2 |
| Page publique · volume anticipé (octets) | 2 573 – 2 575 | 2 575 – 2 577 |
| Page publique · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · ordinateur · cache vide · historique volumineux

| Parcours | Échecs / essais avant → après | Erreurs avant → après |
|---|---:|---:|
| Page publique | 0/10 → 0/10 | 0 → 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · délai (ms) | 10 / 10 | 670 / 785 | 704 | 821 | -117 | -16,6 | — | à répéter |
| Page publique · LCP (ms) | 10 / 10 | 460 / 642 | 612 | 728 | -116 | -19 | — | à répéter |
| Page publique · CLS | 10 / 10 | 0,0021 / 0,0021 | 0,0021 | 0,0021 | 0 | 0 | — | — |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Page publique · élément LCP | /monmono/paco-conseil.webp × 10 | /monmono/paco-conseil.webp × 10 |
| Page publique · Document (octets, p75) | 7 928 | 7 927 |
| Page publique · Fetch (octets, p75) | 3 392 | 2 676 |
| Page publique · Font (octets, p75) | 138 922 | 138 922 |
| Page publique · Image (octets, p75) | 719 483 | 719 483 |
| Page publique · Other (octets, p75) | 886 | 886 |
| Page publique · Script (octets, p75) | 174 411 | 174 686 |
| Page publique · Stylesheet (octets, p75) | 26 697 | 26 645 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · TTFB (ms) | 10 / 10 | 27,5 / 28 | 39 | 33 | 6 | 15,4 | — | — |
| Page publique · FCP (ms) | 10 / 10 | 196 / 200 | 216 | 228 | -12 | -5,6 | — | — |
| Page publique · total transféré (octets) | 10 / 10 | 1 071 717,5 / 1 070 528 | 1 071 719 | 1 071 225 | 494 | 0 | — | — |
| Page publique · JavaScript (octets) | 10 / 10 | 174 411 / 174 686 | 174 411 | 174 686 | -275 | -0,2 | — | — |
| Page publique · requêtes | 10 / 10 | 33 / 33 | 33 | 33 | 0 | 0 | — | — |
| Page publique · tâches longues | 10 / 10 | 2 / 2 | 2 | 2 | 0 | 0 | — | — |
| Page publique · temps bloquant (ms) | 10 / 10 | 61 / 77,5 | 79 | 199 | -120 | -151,9 | — | à répéter |
| Page publique · requêtes anticipées | 10 / 10 | 2 / 2 | 2 | 2 | 0 | 0 | — | — |
| Page publique · volume anticipé (octets) | 10 / 10 | 2 573,5 / 1 162 | 2 575 | 1 859 | 716 | 27,8 | — | — |
| Page publique · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Page publique · délai (ms) | 603 – 704 | 762 – 821 |
| Page publique · TTFB (ms) | 21 – 39 | 19 – 33 |
| Page publique · FCP (ms) | 180 – 216 | 176 – 228 |
| Page publique · LCP (ms) | 444 – 612 | 584 – 728 |
| Page publique · CLS | 0,0021 – 0,0021 | 0,0021 – 0,0021 |
| Page publique · total transféré (octets) | 1 070 053 – 1 071 719 | 1 070 277 – 1 071 225 |
| Page publique · JavaScript (octets) | 174 411 – 174 411 | 174 686 – 174 686 |
| Page publique · requêtes | 33 – 33 | 33 – 33 |
| Page publique · tâches longues | 2 – 2 | 2 – 2 |
| Page publique · temps bloquant (ms) | 38 – 79 | 59 – 199 |
| Page publique · requêtes anticipées | 2 – 2 | 2 – 2 |
| Page publique · volume anticipé (octets) | 909 – 2 575 | 911 – 1 859 |
| Page publique · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · ordinateur · cache chaud · historique volumineux

| Parcours | Échecs / essais avant → après | Erreurs avant → après |
|---|---:|---:|
| Page publique | 0/10 → 0/10 | 0 → 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · délai (ms) | 10 / 10 | 306 / 249,5 | 340 | 301 | 39 | 11,5 | — | — |
| Page publique · LCP (ms) | 10 / 10 | 206 / 202 | 220 | 208 | 12 | 5,5 | — | — |
| Page publique · CLS | 10 / 10 | 0,0021 / 0,0021 | 0,0021 | 0,0021 | 0 | 0 | — | — |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Page publique · élément LCP | /monmono/paco-conseil.webp × 10 | /monmono/paco-conseil.webp × 10 |
| Page publique · Document (octets, p75) | 7 928 | 7 927 |
| Page publique · Fetch (octets, p75) | 3 392 | 3 394 |
| Page publique · Font (octets, p75) | 2 596 | 2 596 |
| Page publique · Image (octets, p75) | 4 673 | 4 673 |
| Page publique · Other (octets, p75) | 518 | 518 |
| Page publique · Script (octets, p75) | 0 | 0 |
| Page publique · Stylesheet (octets, p75) | 0 | 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · TTFB (ms) | 10 / 10 | 16,5 / 22 | 18 | 29 | -11 | -61,1 | — | — |
| Page publique · FCP (ms) | 10 / 10 | 206 / 202 | 220 | 208 | 12 | 5,5 | — | — |
| Page publique · total transféré (octets) | 10 / 10 | 19 106 / 19 107 | 19 107 | 19 108 | -1 | -0 | — | — |
| Page publique · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Page publique · requêtes | 10 / 10 | 33 / 33 | 33 | 33 | 0 | 0 | — | — |
| Page publique · tâches longues | 10 / 10 | 1 / 0 | 1 | 1 | 0 | 0 | — | — |
| Page publique · temps bloquant (ms) | 10 / 10 | 5 / 0 | 22 | 1 | 21 | 95,5 | — | — |
| Page publique · requêtes anticipées | 10 / 10 | 2 / 2 | 2 | 2 | 0 | 0 | — | — |
| Page publique · volume anticipé (octets) | 10 / 10 | 2 574 / 2 576 | 2 575 | 2 577 | -2 | -0,1 | — | — |
| Page publique · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Page publique · délai (ms) | 272 – 340 | 225 – 301 |
| Page publique · TTFB (ms) | 15 – 18 | 19 – 29 |
| Page publique · FCP (ms) | 196 – 220 | 188 – 208 |
| Page publique · LCP (ms) | 196 – 220 | 188 – 208 |
| Page publique · CLS | 0,0021 – 0,0021 | 0,0021 – 0,0021 |
| Page publique · total transféré (octets) | 17 441 – 19 107 | 17 442 – 19 108 |
| Page publique · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Page publique · requêtes | 33 – 33 | 33 – 33 |
| Page publique · tâches longues | 0 – 1 | 0 – 1 |
| Page publique · temps bloquant (ms) | 0 – 22 | 0 – 1 |
| Page publique · requêtes anticipées | 2 – 2 | 2 – 2 |
| Page publique · volume anticipé (octets) | 909 – 2 575 | 911 – 2 577 |
| Page publique · erreurs | 0 – 0 | 0 – 0 |

</details>
