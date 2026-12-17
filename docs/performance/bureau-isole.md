# Comparaison détaillée des parcours

Les p75 de chaque ligne sont indépendants. La médiane est la moyenne des deux valeurs centrales pour un effectif pair. Les quartiles utilisent le rang supérieur (8ᵉ sur 10 pour le p75). Les verdicts utilisent les valeurs sans arrondi.

N compte les valeurs valides de chaque métrique. Les échecs restent dans le bilan des essais. Un gain positif correspond à une baisse du p75. Le pourcentage vaut 100 × (avant − après) / avant et reste indéfini si la référence vaut zéro.

Les objectifs concernent le mobile. Pour Paco à chaud, les deux seuils s’appliquent. Une alerte signale une hausse du p75 de plus de 10 % et 50 ms, une hausse de plus de 10 % du volume initial ou du JavaScript initial, une hausse du CLS (p75 ou maximum), du taux d’échec ou du nombre moyen d’erreurs par essai.

## local · ordinateur · cache vide · historique volumineux

| Parcours | Échecs / essais avant → après | Erreurs avant → après |
|---|---:|---:|
| Page publique | 0/10 → 0/10 | 0 → 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · délai (ms) | 10 / 10 | 717,5 / 626 | 808 | 797 | 11 | 1,4 | — | — |
| Page publique · LCP (ms) | 10 / 10 | 620 / 520 | 660 | 612 | 48 | 7,3 | — | — |
| Page publique · CLS | 10 / 10 | 0,0021 / 0,0021 | 0,0021 | 0,0021 | 0 | 0 | — | — |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Page publique · élément LCP | /monmono/paco-conseil.webp × 10 | /monmono/paco-conseil.webp × 10 |
| Page publique · Document (octets, p75) | 7 928 | 7 030 |
| Page publique · Fetch (octets, p75) | 3 392 | 817 |
| Page publique · Font (octets, p75) | 138 922 | 138 922 |
| Page publique · Image (octets, p75) | 719 483 | 307 951 |
| Page publique · Other (octets, p75) | 886 | 1 658 |
| Page publique · Script (octets, p75) | 174 411 | 175 469 |
| Page publique · Stylesheet (octets, p75) | 26 697 | 26 685 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · TTFB (ms) | 10 / 10 | 32 / 15,5 | 35 | 20 | 15 | 42,9 | — | — |
| Page publique · FCP (ms) | 10 / 10 | 196 / 396 | 268 | 432 | -164 | -61,2 | — | à répéter |
| Page publique · total transféré (octets) | 10 / 10 | 1 071 717 / 658 532 | 1 071 719 | 658 532 | 413 187 | 38,6 | — | — |
| Page publique · JavaScript (octets) | 10 / 10 | 174 411 / 175 469 | 174 411 | 175 469 | -1 058 | -0,6 | — | — |
| Page publique · requêtes | 10 / 10 | 33 / 32 | 33 | 32 | 1 | 3 | — | — |
| Page publique · tâches longues | 10 / 10 | 2 / 1 | 2 | 1 | 1 | 50 | — | — |
| Page publique · temps bloquant (ms) | 10 / 10 | 87,5 / 87,5 | 125 | 119 | 6 | 4,8 | — | — |
| Page publique · requêtes anticipées | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Page publique · volume anticipé (octets) | 10 / 10 | 2 573 / 0 | 2 575 | 0 | 2 575 | 100 | — | — |
| Page publique · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Page publique · délai (ms) | 683 – 808 | 615 – 797 |
| Page publique · TTFB (ms) | 27 – 35 | 10 – 20 |
| Page publique · FCP (ms) | 168 – 268 | 368 – 432 |
| Page publique · LCP (ms) | 560 – 660 | 484 – 612 |
| Page publique · CLS | 0,0021 – 0,0021 | 0,0021 – 0,0021 |
| Page publique · total transféré (octets) | 1 071 717 – 1 071 719 | 658 532 – 658 532 |
| Page publique · JavaScript (octets) | 174 411 – 174 411 | 175 469 – 175 469 |
| Page publique · requêtes | 33 – 33 | 32 – 32 |
| Page publique · tâches longues | 1 – 2 | 1 – 1 |
| Page publique · temps bloquant (ms) | 40 – 125 | 71 – 119 |
| Page publique · requêtes anticipées | 2 – 2 | 0 – 0 |
| Page publique · volume anticipé (octets) | 2 573 – 2 575 | 0 – 0 |
| Page publique · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · ordinateur · cache chaud · historique volumineux

| Parcours | Échecs / essais avant → après | Erreurs avant → après |
|---|---:|---:|
| Page publique | 0/10 → 0/10 | 0 → 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · délai (ms) | 10 / 10 | 259,5 / 327 | 381 | 408 | -27 | -7,1 | — | — |
| Page publique · LCP (ms) | 10 / 10 | 204 / 214 | 232 | 268 | -36 | -15,5 | — | — |
| Page publique · CLS | 10 / 10 | 0,0021 / 0,0021 | 0,0021 | 0,0021 | 0 | 0 | — | — |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Page publique · élément LCP | /monmono/paco-conseil.webp × 10 | /monmono/paco-conseil.webp × 10 |
| Page publique · Document (octets, p75) | 7 928 | 627 |
| Page publique · Fetch (octets, p75) | 3 390 | 817 |
| Page publique · Font (octets, p75) | 2 596 | 2 596 |
| Page publique · Image (octets, p75) | 4 673 | 3 114 |
| Page publique · Other (octets, p75) | 518 | 1 290 |
| Page publique · Script (octets, p75) | 0 | 0 |
| Page publique · Stylesheet (octets, p75) | 0 | 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · TTFB (ms) | 10 / 10 | 16,5 / 5,5 | 18 | 6 | 12 | 66,7 | — | — |
| Page publique · FCP (ms) | 10 / 10 | 198 / 214 | 208 | 268 | -60 | -28,8 | — | à répéter |
| Page publique · total transféré (octets) | 10 / 10 | 17 914 / 8 444 | 19 105 | 8 444 | 10 661 | 55,8 | — | — |
| Page publique · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Page publique · requêtes | 10 / 10 | 33 / 32 | 33 | 32 | 1 | 3 | — | — |
| Page publique · tâches longues | 10 / 10 | 0 / 1 | 1 | 1 | 0 | 0 | — | — |
| Page publique · temps bloquant (ms) | 10 / 10 | 0 / 4,5 | 2 | 11 | -9 | -450 | — | — |
| Page publique · requêtes anticipées | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Page publique · volume anticipé (octets) | 10 / 10 | 1 382 / 0 | 2 573 | 0 | 2 573 | 100 | — | — |
| Page publique · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Page publique · délai (ms) | 246 – 381 | 269 – 408 |
| Page publique · TTFB (ms) | 15 – 18 | 5 – 6 |
| Page publique · FCP (ms) | 184 – 208 | 184 – 268 |
| Page publique · LCP (ms) | 188 – 232 | 184 – 268 |
| Page publique · CLS | 0,0021 – 0,0021 | 0 – 0,0021 |
| Page publique · total transféré (octets) | 17 441 – 19 105 | 8 444 – 8 444 |
| Page publique · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Page publique · requêtes | 33 – 33 | 32 – 32 |
| Page publique · tâches longues | 0 – 1 | 0 – 1 |
| Page publique · temps bloquant (ms) | 0 – 2 | 0 – 11 |
| Page publique · requêtes anticipées | 2 – 2 | 0 – 0 |
| Page publique · volume anticipé (octets) | 909 – 2 573 | 0 – 0 |
| Page publique · erreurs | 0 – 0 | 0 – 0 |

</details>
