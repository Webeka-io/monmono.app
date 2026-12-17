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
| Page publique · délai (ms) | 10 / 10 | 2 096 / 1 942 | 2 299 | 2 091 | 208 | 9 | — | — |
| Page publique · LCP (ms) | 10 / 10 | 1 568 / 844 | 1 748 | 968 | 780 | 44,6 | < 1 500 ms | atteinte |
| Page publique · CLS | 10 / 10 | 0,00221 / 0 | 0,00221 | 0 | 0,00221 | 100 | ≤ 0,10 | atteinte |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Page publique · élément LCP | /monmono/paysage.svg × 10 | /monmono/paysage.svg × 10 |
| Page publique · Document (octets, p75) | 7 928 | 7 015 |
| Page publique · Fetch (octets, p75) | 3 392 | 817 |
| Page publique · Font (octets, p75) | 138 922 | 138 922 |
| Page publique · Image (octets, p75) | 719 483 | 315 919 |
| Page publique · Other (octets, p75) | 886 | 1 658 |
| Page publique · Script (octets, p75) | 174 411 | 175 337 |
| Page publique · Stylesheet (octets, p75) | 26 697 | 26 685 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · TTFB (ms) | 10 / 10 | 42,5 / 16 | 60 | 17 | 43 | 71,7 | — | — |
| Page publique · FCP (ms) | 10 / 10 | 456 / 782 | 632 | 920 | -288 | -45,6 | — | à répéter |
| Page publique · total transféré (octets) | 10 / 10 | 1 071 718 / 666 353 | 1 071 719 | 666 353 | 405 366 | 37,8 | — | — |
| Page publique · JavaScript (octets) | 10 / 10 | 174 411 / 175 337 | 174 411 | 175 337 | -926 | -0,5 | — | — |
| Page publique · requêtes | 10 / 10 | 33 / 32 | 33 | 32 | 1 | 3 | — | — |
| Page publique · tâches longues | 10 / 10 | 3,5 / 3 | 5 | 4 | 1 | 20 | — | — |
| Page publique · temps bloquant (ms) | 10 / 10 | 619 / 336,5 | 740 | 480 | 260 | 35,1 | — | — |
| Page publique · requêtes anticipées | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Page publique · volume anticipé (octets) | 10 / 10 | 2 574 / 0 | 2 575 | 0 | 2 575 | 100 | — | — |
| Page publique · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Page publique · délai (ms) | 1 988 – 2 299 | 1 902 – 2 091 |
| Page publique · TTFB (ms) | 34 – 60 | 12 – 17 |
| Page publique · FCP (ms) | 436 – 632 | 728 – 920 |
| Page publique · LCP (ms) | 1 416 – 1 748 | 728 – 968 |
| Page publique · CLS | 0,00221 – 0,00221 | 0 – 0 |
| Page publique · total transféré (octets) | 1 071 717 – 1 071 719 | 666 353 – 666 353 |
| Page publique · JavaScript (octets) | 174 411 – 174 411 | 175 337 – 175 337 |
| Page publique · requêtes | 33 – 33 | 32 – 32 |
| Page publique · tâches longues | 3 – 5 | 2 – 4 |
| Page publique · temps bloquant (ms) | 531 – 740 | 311 – 480 |
| Page publique · requêtes anticipées | 2 – 2 | 0 – 0 |
| Page publique · volume anticipé (octets) | 2 573 – 2 575 | 0 – 0 |
| Page publique · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · mobile · cache chaud · historique volumineux

| Parcours | Échecs / essais avant → après | Erreurs avant → après |
|---|---:|---:|
| Page publique | 0/10 → 0/10 | 0 → 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · délai (ms) | 10 / 10 | 879 / 815,5 | 1 009 | 855 | 154 | 15,3 | — | — |
| Page publique · LCP (ms) | 10 / 10 | 834 / 442 | 928 | 568 | 360 | 38,8 | < 1 500 ms | atteinte |
| Page publique · CLS | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | ≤ 0,10 | atteinte |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Page publique · élément LCP | /monmono/paysage.svg × 10 | /monmono/paysage.svg × 10 |
| Page publique · Document (octets, p75) | 7 928 | 626 |
| Page publique · Fetch (octets, p75) | 3 392 | 817 |
| Page publique · Font (octets, p75) | 2 596 | 2 596 |
| Page publique · Image (octets, p75) | 4 673 | 3 114 |
| Page publique · Other (octets, p75) | 518 | 1 290 |
| Page publique · Script (octets, p75) | 0 | 0 |
| Page publique · Stylesheet (octets, p75) | 0 | 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · TTFB (ms) | 10 / 10 | 27 / 7 | 34 | 11 | 23 | 67,6 | — | — |
| Page publique · FCP (ms) | 10 / 10 | 226 / 372 | 284 | 440 | -156 | -54,9 | — | à répéter |
| Page publique · total transféré (octets) | 10 / 10 | 19 106,5 / 8 443 | 19 107 | 8 443 | 10 664 | 55,8 | — | — |
| Page publique · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Page publique · requêtes | 10 / 10 | 33 / 32 | 33 | 32 | 1 | 3 | — | — |
| Page publique · tâches longues | 10 / 10 | 1,5 / 1 | 2 | 1 | 1 | 50 | — | — |
| Page publique · temps bloquant (ms) | 10 / 10 | 95 / 13,5 | 141 | 18 | 123 | 87,2 | — | — |
| Page publique · requêtes anticipées | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Page publique · volume anticipé (octets) | 10 / 10 | 2 574,5 / 0 | 2 575 | 0 | 2 575 | 100 | — | — |
| Page publique · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Page publique · délai (ms) | 739 – 1 009 | 754 – 855 |
| Page publique · TTFB (ms) | 22 – 34 | 6 – 11 |
| Page publique · FCP (ms) | 216 – 284 | 248 – 440 |
| Page publique · LCP (ms) | 724 – 928 | 416 – 568 |
| Page publique · CLS | 0 – 0 | 0 – 0 |
| Page publique · total transféré (octets) | 19 106 – 19 107 | 8 443 – 8 443 |
| Page publique · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Page publique · requêtes | 33 – 33 | 32 – 32 |
| Page publique · tâches longues | 1 – 2 | 1 – 1 |
| Page publique · temps bloquant (ms) | 47 – 141 | 1 – 18 |
| Page publique · requêtes anticipées | 2 – 2 | 0 – 0 |
| Page publique · volume anticipé (octets) | 2 574 – 2 575 | 0 – 0 |
| Page publique · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · ordinateur · cache vide · historique volumineux

| Parcours | Échecs / essais avant → après | Erreurs avant → après |
|---|---:|---:|
| Page publique | 0/10 → 0/10 | 0 → 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · délai (ms) | 10 / 10 | 852,5 / 731,5 | 983 | 781 | 202 | 20,5 | — | — |
| Page publique · LCP (ms) | 10 / 10 | 732 / 576 | 780 | 640 | 140 | 17,9 | — | — |
| Page publique · CLS | 10 / 10 | 0,0021 / 0,0021 | 0,0021 | 0,0021 | 0 | 0 | — | — |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Page publique · élément LCP | /monmono/paco-conseil.webp × 10 | /monmono/paco-conseil.webp × 10 |
| Page publique · Document (octets, p75) | 7 928 | 7 015 |
| Page publique · Fetch (octets, p75) | 3 391 | 817 |
| Page publique · Font (octets, p75) | 138 922 | 138 922 |
| Page publique · Image (octets, p75) | 719 483 | 307 951 |
| Page publique · Other (octets, p75) | 886 | 1 658 |
| Page publique · Script (octets, p75) | 174 411 | 175 337 |
| Page publique · Stylesheet (octets, p75) | 26 697 | 26 685 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · TTFB (ms) | 10 / 10 | 32 / 10 | 35 | 18 | 17 | 48,6 | — | — |
| Page publique · FCP (ms) | 10 / 10 | 228 / 492 | 280 | 528 | -248 | -88,6 | — | à répéter |
| Page publique · total transféré (octets) | 10 / 10 | 1 071 359 / 658 385 | 1 071 718 | 658 385 | 413 333 | 38,6 | — | — |
| Page publique · JavaScript (octets) | 10 / 10 | 174 411 / 175 337 | 174 411 | 175 337 | -926 | -0,5 | — | — |
| Page publique · requêtes | 10 / 10 | 33 / 32 | 33 | 32 | 1 | 3 | — | — |
| Page publique · tâches longues | 10 / 10 | 3 / 1 | 4 | 1 | 3 | 75 | — | — |
| Page publique · temps bloquant (ms) | 10 / 10 | 120,5 / 98,5 | 144 | 123 | 21 | 14,6 | — | — |
| Page publique · requêtes anticipées | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Page publique · volume anticipé (octets) | 10 / 10 | 2 215 / 0 | 2 574 | 0 | 2 574 | 100 | — | — |
| Page publique · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Page publique · délai (ms) | 735 – 983 | 655 – 781 |
| Page publique · TTFB (ms) | 25 – 35 | 10 – 18 |
| Page publique · FCP (ms) | 200 – 280 | 388 – 528 |
| Page publique · LCP (ms) | 668 – 780 | 524 – 640 |
| Page publique · CLS | 0,0021 – 0,0021 | 0,0021 – 0,0021 |
| Page publique · total transféré (octets) | 1 070 811 – 1 071 718 | 658 385 – 658 385 |
| Page publique · JavaScript (octets) | 174 411 – 174 411 | 175 337 – 175 337 |
| Page publique · requêtes | 33 – 33 | 32 – 32 |
| Page publique · tâches longues | 3 – 4 | 1 – 1 |
| Page publique · temps bloquant (ms) | 64 – 144 | 92 – 123 |
| Page publique · requêtes anticipées | 2 – 2 | 0 – 0 |
| Page publique · volume anticipé (octets) | 1 667 – 2 574 | 0 – 0 |
| Page publique · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · ordinateur · cache chaud · historique volumineux

| Parcours | Échecs / essais avant → après | Erreurs avant → après |
|---|---:|---:|
| Page publique | 0/10 → 0/10 | 0 → 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · délai (ms) | 10 / 10 | 277,5 / 294 | 366 | 349 | 17 | 4,6 | — | — |
| Page publique · LCP (ms) | 10 / 10 | 234 / 222 | 260 | 260 | 0 | 0 | — | — |
| Page publique · CLS | 10 / 10 | 0,0021 / 0,00128 | 0,0021 | 0,00205 | 0,00005 | 2,4 | — | — |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Page publique · élément LCP | /monmono/paco-conseil.webp × 10 | /monmono/paco-conseil.webp × 10 |
| Page publique · Document (octets, p75) | 7 928 | 626 |
| Page publique · Fetch (octets, p75) | 3 391 | 817 |
| Page publique · Font (octets, p75) | 2 596 | 2 596 |
| Page publique · Image (octets, p75) | 4 673 | 3 114 |
| Page publique · Other (octets, p75) | 518 | 1 290 |
| Page publique · Script (octets, p75) | 0 | 0 |
| Page publique · Stylesheet (octets, p75) | 0 | 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · TTFB (ms) | 10 / 10 | 17,5 / 7 | 22 | 7 | 15 | 68,2 | — | — |
| Page publique · FCP (ms) | 10 / 10 | 232 / 222 | 236 | 260 | -24 | -10,2 | — | — |
| Page publique · total transféré (octets) | 10 / 10 | 18 746,5 / 8 443 | 19 106 | 8 443 | 10 663 | 55,8 | — | — |
| Page publique · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Page publique · requêtes | 10 / 10 | 33 / 32 | 33 | 32 | 1 | 3 | — | — |
| Page publique · tâches longues | 10 / 10 | 1 / 0 | 1 | 1 | 0 | 0 | — | — |
| Page publique · temps bloquant (ms) | 10 / 10 | 3,5 / 0 | 15 | 1 | 14 | 93,3 | — | — |
| Page publique · requêtes anticipées | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Page publique · volume anticipé (octets) | 10 / 10 | 2 214,5 / 0 | 2 574 | 0 | 2 574 | 100 | — | — |
| Page publique · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Page publique · délai (ms) | 254 – 366 | 267 – 349 |
| Page publique · TTFB (ms) | 17 – 22 | 6 – 7 |
| Page publique · FCP (ms) | 204 – 236 | 216 – 260 |
| Page publique · LCP (ms) | 220 – 260 | 216 – 260 |
| Page publique · CLS | 0,0021 – 0,0021 | 0 – 0,00205 |
| Page publique · total transféré (octets) | 17 441 – 19 106 | 8 443 – 8 443 |
| Page publique · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Page publique · requêtes | 33 – 33 | 32 – 32 |
| Page publique · tâches longues | 0 – 1 | 0 – 1 |
| Page publique · temps bloquant (ms) | 0 – 15 | 0 – 1 |
| Page publique · requêtes anticipées | 2 – 2 | 0 – 0 |
| Page publique · volume anticipé (octets) | 909 – 2 574 | 0 – 0 |
| Page publique · erreurs | 0 – 0 | 0 – 0 |

</details>
