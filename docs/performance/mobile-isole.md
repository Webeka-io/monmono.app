# Comparaison détaillée des parcours

Les p75 de chaque ligne sont indépendants. La médiane est la moyenne des deux valeurs centrales pour un effectif pair. Les quartiles utilisent le rang supérieur (8ᵉ sur 10 pour le p75). Les verdicts utilisent les valeurs sans arrondi.

N compte les valeurs valides de chaque métrique. Les échecs restent dans le bilan des essais. Un gain positif correspond à une baisse du p75. Le pourcentage vaut 100 × (avant − après) / avant et reste indéfini si la référence vaut zéro.

Les objectifs concernent le mobile. Pour Paco à chaud, les deux seuils s’appliquent. Une alerte signale une hausse du p75 de plus de 10 % et 50 ms, une hausse de plus de 10 % du volume initial ou du JavaScript initial, une hausse du CLS (p75 ou maximum), du taux d’échec ou du nombre moyen d’erreurs par essai.

## local · mobile · cache vide · compte neuf

| Parcours | Échecs / essais avant → après | Erreurs avant → après |
|---|---:|---:|
| Accueil direct | 0/10 → 0/10 | 0 → 0 |
| Accueil → Paco | 0/10 → 0/10 | 20 → 0 |
| Première réponse écrite simulée | 0/10 → 0/10 | 18 → 0 |
| Audio simulé disponible | 0/10 → 0/10 | 1 → 0 |
| Paco → Progression | 0/10 → 0/10 | 0 → 0 |
| Progression → Accueil | 0/10 → 0/10 | 0 → 0 |
| Retour arrière | 0/10 → 0/10 | 0 → 0 |
| Rechargement de Progression | 0/10 → 0/10 | 0 → 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Accueil direct · délai (ms) | 10 / 10 | 1 779,5 / 1 560 | 1 901 | 1 808 | 93 | 4,9 | < 800 ms | manquée |
| Accueil direct · LCP (ms) | 10 / 10 | 1 824 / 1 342 | 1 924 | 1 456 | 468 | 24,3 | — | — |
| Accueil direct · CLS | 10 / 10 | 0,00116 / 0,00058 | 0,00116 | 0,00119 | -0,00003 | -2,6 | ≤ 0,10 | atteinte, à répéter |
| Accueil → Paco · délai (ms) | 10 / 10 | 747 / 522,5 | 850 | 663 | 187 | 22 | < 500 ms | manquée |
| Première réponse écrite simulée · délai (ms) | 10 / 10 | 336,5 / 315 | 354 | 393 | -39 | -11 | — | — |
| Audio simulé disponible · délai (ms) | 10 / 10 | 384 / 343 | 440 | 375 | 65 | 14,8 | — | — |
| Paco → Progression · délai (ms) | 10 / 10 | 460 / 188,5 | 491 | 243 | 248 | 50,5 | — | — |
| Progression → Accueil · délai (ms) | 10 / 10 | 326,5 / 210 | 384 | 223 | 161 | 41,9 | — | — |
| Retour arrière · délai (ms) | 10 / 10 | 207 / 208,5 | 244 | 312 | -68 | -27,9 | — | à répéter |
| Rechargement de Progression · délai (ms) | 10 / 10 | 854 / 852,5 | 901 | 921 | -20 | -2,2 | — | — |
| Rechargement de Progression · LCP (ms) | 10 / 10 | 836 / 838 | 876 | 900 | -24 | -2,7 | — | — |
| Rechargement de Progression · CLS | 10 / 10 | 0,00797 / 0,00797 | 0,00797 | 0,00797 | 0 | 0 | ≤ 0,10 | atteinte, à répéter |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Accueil direct · élément LCP | /monmono/ciel.svg × 10 | /monmono/ciel.svg × 10 |
| Accueil direct · Document (octets, p75) | 5 936 | 6 653 |
| Accueil direct · Fetch (octets, p75) | 12 008 | 0 |
| Accueil direct · Font (octets, p75) | 72 080 | 72 080 |
| Accueil direct · Image (octets, p75) | 236 829 | 236 829 |
| Accueil direct · Other (octets, p75) | 886 | 886 |
| Accueil direct · Script (octets, p75) | 216 823 | 218 094 |
| Accueil direct · Stylesheet (octets, p75) | 19 479 | 19 427 |
| Rechargement de Progression · élément LCP | P × 10 | P × 10 |
| Rechargement de Progression · Document (octets, p75) | 6 047 | 6 057 |
| Rechargement de Progression · Fetch (octets, p75) | 10 289 | 3 404 |
| Rechargement de Progression · Font (octets, p75) | 2 076 | 2 076 |
| Rechargement de Progression · Image (octets, p75) | 519 | 519 |
| Rechargement de Progression · Other (octets, p75) | 518 | 518 |
| Rechargement de Progression · Script (octets, p75) | 0 | 0 |
| Rechargement de Progression · Stylesheet (octets, p75) | 0 | 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Accueil direct · TTFB (ms) | 10 / 10 | 34,5 / 39 | 40 | 64 | -24 | -60 | — | — |
| Accueil direct · FCP (ms) | 10 / 10 | 390 / 412 | 468 | 596 | -128 | -27,4 | — | à répéter |
| Accueil direct · total transféré (octets) | 10 / 10 | 562 355 / 553 969 | 564 041 | 553 969 | 10 072 | 1,8 | — | — |
| Accueil direct · JavaScript (octets) | 10 / 10 | 216 823 / 218 094 | 216 823 | 218 094 | -1 271 | -0,6 | — | — |
| Accueil direct · requêtes | 10 / 10 | 33 / 24 | 34 | 24 | 10 | 29,4 | — | — |
| Accueil direct · tâches longues | 10 / 10 | 2,5 / 3 | 3 | 3 | 0 | 0 | — | — |
| Accueil direct · temps bloquant (ms) | 10 / 10 | 527,5 / 498 | 556 | 609 | -53 | -9,5 | — | — |
| Accueil direct · requêtes anticipées | 10 / 10 | 8 / 0 | 9 | 0 | 9 | 100 | — | — |
| Accueil direct · volume anticipé (octets) | 10 / 10 | 9 493 / 0 | 11 179 | 0 | 11 179 | 100 | — | — |
| Accueil direct · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · total transféré (octets) | 10 / 10 | 36 621 / 40 512,5 | 36 621 | 41 230 | -4 609 | -12,6 | — | — |
| Accueil → Paco · JavaScript (octets) | 10 / 10 | 28 484 / 28 706 | 28 484 | 28 706 | -222 | -0,8 | — | — |
| Accueil → Paco · requêtes | 10 / 10 | 11 / 16 | 11 | 16 | -5 | -45,5 | — | — |
| Accueil → Paco · tâches longues | 10 / 10 | 2 / 2 | 3 | 3 | 0 | 0 | — | — |
| Accueil → Paco · temps bloquant (ms) | 10 / 10 | 104 / 24 | 143 | 68 | 75 | 52,4 | — | — |
| Accueil → Paco · requêtes anticipées | 10 / 10 | 0 / 2 | 0 | 2 | -2 | — | — | — |
| Accueil → Paco · volume anticipé (octets) | 10 / 10 | 0 / 1 844 | 0 | 1 844 | -1 844 | — | — | — |
| Accueil → Paco · erreurs | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Première réponse écrite simulée · total transféré (octets) | 10 / 10 | 2 869 / 2 655 | 2 869 | 2 655 | 214 | 7,5 | — | — |
| Première réponse écrite simulée · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · requêtes | 10 / 10 | 5 / 3 | 5 | 3 | 2 | 40 | — | — |
| Première réponse écrite simulée · tâches longues | 10 / 10 | 1 / 1 | 1 | 2 | -1 | -100 | — | — |
| Première réponse écrite simulée · temps bloquant (ms) | 10 / 10 | 46 / 36,5 | 65 | 56 | 9 | 13,8 | — | — |
| Première réponse écrite simulée · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · erreurs | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Audio simulé disponible · total transféré (octets) | 10 / 10 | 518 / 518 | 518 | 518 | 0 | 0 | — | — |
| Audio simulé disponible · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · requêtes | 10 / 10 | 1 / 1 | 1 | 1 | 0 | 0 | — | — |
| Audio simulé disponible · tâches longues | 10 / 10 | 1 / 0 | 2 | 1 | 1 | 50 | — | — |
| Audio simulé disponible · temps bloquant (ms) | 10 / 10 | 13 / 0 | 20 | 24 | -4 | -20 | — | — |
| Audio simulé disponible · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · total transféré (octets) | 10 / 10 | 13 917 / 1 347 | 13 918 | 1 347 | 12 571 | 90,3 | — | — |
| Paco → Progression · JavaScript (octets) | 10 / 10 | 10 443 / 0 | 10 443 | 0 | 10 443 | 100 | — | — |
| Paco → Progression · requêtes | 10 / 10 | 5 / 2 | 5 | 2 | 3 | 60 | — | — |
| Paco → Progression · tâches longues | 10 / 10 | 0 / 0 | 0 | 1 | -1 | — | — | — |
| Paco → Progression · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 29 | -29 | — | — | — |
| Paco → Progression · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · total transféré (octets) | 10 / 10 | 3 334 / 3 322 | 3 335 | 3 323 | 12 | 0,4 | — | — |
| Progression → Accueil · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · requêtes | 10 / 10 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Progression → Accueil · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · total transféré (octets) | 10 / 10 | 1 865 / 1 865 | 1 865 | 1 865 | 0 | 0 | — | — |
| Retour arrière · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · requêtes | 10 / 10 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Retour arrière · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · TTFB (ms) | 10 / 10 | 18,5 / 19,5 | 21 | 21 | 0 | 0 | — | — |
| Rechargement de Progression · FCP (ms) | 10 / 10 | 234 / 260 | 268 | 336 | -68 | -25,4 | — | à répéter |
| Rechargement de Progression · total transféré (octets) | 10 / 10 | 19 088,5 / 12 573,5 | 19 449 | 12 574 | 6 875 | 35,3 | — | — |
| Rechargement de Progression · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · requêtes | 10 / 10 | 30 / 25 | 30 | 25 | 5 | 16,7 | — | — |
| Rechargement de Progression · tâches longues | 10 / 10 | 1 / 1 | 2 | 2 | 0 | 0 | — | — |
| Rechargement de Progression · temps bloquant (ms) | 10 / 10 | 42 / 66,5 | 65 | 103 | -38 | -58,5 | — | — |
| Rechargement de Progression · requêtes anticipées | 10 / 10 | 7 / 2 | 7 | 2 | 5 | 71,4 | — | — |
| Rechargement de Progression · volume anticipé (octets) | 10 / 10 | 9 099,5 / 2 574,5 | 9 460 | 2 575 | 6 885 | 72,8 | — | — |
| Rechargement de Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Accueil direct · délai (ms) | 1 612 – 1 901 | 1 519 – 1 808 |
| Accueil direct · TTFB (ms) | 28 – 40 | 35 – 64 |
| Accueil direct · FCP (ms) | 360 – 468 | 380 – 596 |
| Accueil direct · LCP (ms) | 1 668 – 1 924 | 1 240 – 1 456 |
| Accueil direct · CLS | 0,00116 – 0,00116 | 0 – 0,00119 |
| Accueil direct · total transféré (octets) | 562 351 – 564 041 | 553 969 – 553 969 |
| Accueil direct · JavaScript (octets) | 216 823 – 216 823 | 218 094 – 218 094 |
| Accueil direct · requêtes | 33 – 34 | 24 – 24 |
| Accueil direct · tâches longues | 2 – 3 | 3 – 3 |
| Accueil direct · temps bloquant (ms) | 390 – 556 | 455 – 609 |
| Accueil direct · requêtes anticipées | 8 – 9 | 0 – 0 |
| Accueil direct · volume anticipé (octets) | 9 489 – 11 179 | 0 – 0 |
| Accueil direct · erreurs | 0 – 0 | 0 – 0 |
| Accueil → Paco · délai (ms) | 682 – 850 | 503 – 663 |
| Accueil → Paco · total transféré (octets) | 36 619 – 36 621 | 39 104 – 41 230 |
| Accueil → Paco · JavaScript (octets) | 28 484 – 28 484 | 28 706 – 28 706 |
| Accueil → Paco · requêtes | 11 – 11 | 14 – 16 |
| Accueil → Paco · tâches longues | 1 – 3 | 2 – 3 |
| Accueil → Paco · temps bloquant (ms) | 54 – 143 | 11 – 68 |
| Accueil → Paco · requêtes anticipées | 0 – 0 | 2 – 2 |
| Accueil → Paco · volume anticipé (octets) | 0 – 0 | 1 844 – 1 844 |
| Accueil → Paco · erreurs | 2 – 2 | 0 – 0 |
| Première réponse écrite simulée · délai (ms) | 319 – 354 | 290 – 393 |
| Première réponse écrite simulée · total transféré (octets) | 2 869 – 2 869 | 2 655 – 2 655 |
| Première réponse écrite simulée · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · requêtes | 5 – 5 | 3 – 3 |
| Première réponse écrite simulée · tâches longues | 1 – 1 | 1 – 2 |
| Première réponse écrite simulée · temps bloquant (ms) | 38 – 65 | 22 – 56 |
| Première réponse écrite simulée · requêtes anticipées | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · erreurs | 2 – 2 | 0 – 0 |
| Audio simulé disponible · délai (ms) | 355 – 440 | 323 – 375 |
| Audio simulé disponible · total transféré (octets) | 518 – 518 | 518 – 518 |
| Audio simulé disponible · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes | 1 – 1 | 1 – 1 |
| Audio simulé disponible · tâches longues | 0 – 2 | 0 – 1 |
| Audio simulé disponible · temps bloquant (ms) | 0 – 20 | 0 – 24 |
| Audio simulé disponible · requêtes anticipées | 0 – 0 | 0 – 0 |
| Audio simulé disponible · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · erreurs | 0 – 0 | 0 – 0 |
| Paco → Progression · délai (ms) | 440 – 491 | 158 – 243 |
| Paco → Progression · total transféré (octets) | 11 790 – 13 918 | 1 347 – 1 347 |
| Paco → Progression · JavaScript (octets) | 10 443 – 10 443 | 0 – 0 |
| Paco → Progression · requêtes | 5 – 5 | 2 – 2 |
| Paco → Progression · tâches longues | 0 – 0 | 0 – 1 |
| Paco → Progression · temps bloquant (ms) | 0 – 0 | 0 – 29 |
| Paco → Progression · requêtes anticipées | 0 – 0 | 0 – 0 |
| Paco → Progression · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Paco → Progression · erreurs | 0 – 0 | 0 – 0 |
| Progression → Accueil · délai (ms) | 293 – 384 | 193 – 223 |
| Progression → Accueil · total transféré (octets) | 3 334 – 3 335 | 1 347 – 3 323 |
| Progression → Accueil · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes | 3 – 3 | 3 – 3 |
| Progression → Accueil · tâches longues | 0 – 0 | 0 – 0 |
| Progression → Accueil · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes anticipées | 0 – 0 | 0 – 0 |
| Progression → Accueil · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · erreurs | 0 – 0 | 0 – 0 |
| Retour arrière · délai (ms) | 205 – 244 | 205 – 312 |
| Retour arrière · total transféré (octets) | 1 865 – 1 865 | 1 865 – 1 865 |
| Retour arrière · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes | 3 – 3 | 3 – 3 |
| Retour arrière · tâches longues | 0 – 0 | 0 – 0 |
| Retour arrière · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes anticipées | 0 – 0 | 0 – 0 |
| Retour arrière · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · erreurs | 0 – 0 | 0 – 0 |
| Rechargement de Progression · délai (ms) | 785 – 901 | 796 – 921 |
| Rechargement de Progression · TTFB (ms) | 16 – 21 | 17 – 21 |
| Rechargement de Progression · FCP (ms) | 224 – 268 | 228 – 336 |
| Rechargement de Progression · LCP (ms) | 760 – 876 | 784 – 900 |
| Rechargement de Progression · CLS | 0 – 0,00797 | 0 – 0,00797 |
| Rechargement de Progression · total transféré (octets) | 17 772 – 19 449 | 12 573 – 12 574 |
| Rechargement de Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Rechargement de Progression · requêtes | 30 – 30 | 25 – 25 |
| Rechargement de Progression · tâches longues | 1 – 2 | 1 – 2 |
| Rechargement de Progression · temps bloquant (ms) | 35 – 65 | 39 – 103 |
| Rechargement de Progression · requêtes anticipées | 7 – 7 | 2 – 2 |
| Rechargement de Progression · volume anticipé (octets) | 7 783 – 9 460 | 2 574 – 2 575 |
| Rechargement de Progression · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · mobile · cache vide · historique volumineux

| Parcours | Échecs / essais avant → après | Erreurs avant → après |
|---|---:|---:|
| Accueil direct | 0/10 → 0/10 | 0 → 0 |
| Accueil → Paco | 0/10 → 0/10 | 20 → 0 |
| Première réponse écrite simulée | 0/10 → 0/10 | 20 → 0 |
| Audio simulé disponible | 0/10 → 0/10 | 0 → 0 |
| Paco → Progression | 0/10 → 0/10 | 0 → 0 |
| Progression → Accueil | 0/10 → 0/10 | 0 → 0 |
| Retour arrière | 0/10 → 0/10 | 0 → 0 |
| Rechargement de Progression | 0/10 → 0/10 | 0 → 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Accueil direct · délai (ms) | 10 / 10 | 1 904 / 1 634 | 2 283 | 1 743 | 540 | 23,7 | < 800 ms | manquée |
| Accueil direct · LCP (ms) | 10 / 10 | 1 948 / 1 358 | 2 276 | 1 408 | 868 | 38,1 | — | — |
| Accueil direct · CLS | 10 / 10 | 0,0016 / 0,00182 | 0,0016 | 0,00203 | -0,00043 | -26,9 | ≤ 0,10 | atteinte, à répéter |
| Accueil → Paco · délai (ms) | 10 / 10 | 1 086,5 / 799 | 1 158 | 918 | 240 | 20,7 | < 500 ms | manquée |
| Première réponse écrite simulée · délai (ms) | 10 / 10 | 619,5 / 395 | 733 | 501 | 232 | 31,7 | — | — |
| Audio simulé disponible · délai (ms) | 10 / 10 | 565 / 457 | 771 | 538 | 233 | 30,2 | — | — |
| Paco → Progression · délai (ms) | 10 / 10 | 589,5 / 250 | 658 | 293 | 365 | 55,5 | — | — |
| Progression → Accueil · délai (ms) | 10 / 10 | 324 / 232,5 | 369 | 270 | 99 | 26,8 | — | — |
| Retour arrière · délai (ms) | 10 / 10 | 270,5 / 262 | 306 | 272 | 34 | 11,1 | — | — |
| Rechargement de Progression · délai (ms) | 10 / 10 | 1 143 / 822,5 | 1 315 | 1 021 | 294 | 22,4 | — | — |
| Rechargement de Progression · LCP (ms) | 10 / 10 | 1 090 / 810 | 1 240 | 992 | 248 | 20 | — | — |
| Rechargement de Progression · CLS | 10 / 10 | 0,07708 / 0,03837 | 0,07708 | 0,07674 | 0,00034 | 0,4 | ≤ 0,10 | atteinte |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Accueil direct · élément LCP | /monmono/ciel.svg × 10 | /monmono/ciel.svg × 10 |
| Accueil direct · Document (octets, p75) | 33 874 | 8 622 |
| Accueil direct · Fetch (octets, p75) | 14 173 | 0 |
| Accueil direct · Font (octets, p75) | 72 080 | 72 080 |
| Accueil direct · Image (octets, p75) | 236 829 | 236 829 |
| Accueil direct · Other (octets, p75) | 886 | 886 |
| Accueil direct · Script (octets, p75) | 216 823 | 218 094 |
| Accueil direct · Stylesheet (octets, p75) | 19 479 | 19 427 |
| Rechargement de Progression · élément LCP | P × 10 | P × 10 |
| Rechargement de Progression · Document (octets, p75) | 33 987 | 7 563 |
| Rechargement de Progression · Fetch (octets, p75) | 11 359 | 3 877 |
| Rechargement de Progression · Font (octets, p75) | 2 076 | 2 076 |
| Rechargement de Progression · Image (octets, p75) | 519 | 519 |
| Rechargement de Progression · Other (octets, p75) | 518 | 518 |
| Rechargement de Progression · Script (octets, p75) | 0 | 0 |
| Rechargement de Progression · Stylesheet (octets, p75) | 0 | 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Accueil direct · TTFB (ms) | 10 / 10 | 47 / 52 | 59 | 63 | -4 | -6,8 | — | — |
| Accueil direct · FCP (ms) | 10 / 10 | 432 / 472 | 484 | 508 | -24 | -5 | — | — |
| Accueil direct · total transféré (octets) | 10 / 10 | 592 460,5 / 555 938 | 594 144 | 555 938 | 38 206 | 6,4 | — | — |
| Accueil direct · JavaScript (octets) | 10 / 10 | 216 823 / 218 094 | 216 823 | 218 094 | -1 271 | -0,6 | — | — |
| Accueil direct · requêtes | 10 / 10 | 34 / 24 | 34 | 24 | 10 | 29,4 | — | — |
| Accueil direct · tâches longues | 10 / 10 | 3 / 3,5 | 5 | 4 | 1 | 20 | — | — |
| Accueil direct · temps bloquant (ms) | 10 / 10 | 543,5 / 490 | 642 | 553 | 89 | 13,9 | — | — |
| Accueil direct · requêtes anticipées | 10 / 10 | 9 / 0 | 9 | 0 | 9 | 100 | — | — |
| Accueil direct · volume anticipé (octets) | 10 / 10 | 11 187,5 / 0 | 12 871 | 0 | 12 871 | 100 | — | — |
| Accueil direct · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · total transféré (octets) | 10 / 10 | 37 783 / 42 393 | 37 783 | 42 395 | -4 612 | -12,2 | — | — |
| Accueil → Paco · JavaScript (octets) | 10 / 10 | 28 484 / 28 706 | 28 484 | 28 706 | -222 | -0,8 | — | — |
| Accueil → Paco · requêtes | 10 / 10 | 11 / 16 | 11 | 16 | -5 | -45,5 | — | — |
| Accueil → Paco · tâches longues | 10 / 10 | 3 / 3 | 4 | 3 | 1 | 25 | — | — |
| Accueil → Paco · temps bloquant (ms) | 10 / 10 | 350 / 149 | 425 | 210 | 215 | 50,6 | — | — |
| Accueil → Paco · requêtes anticipées | 10 / 10 | 0 / 2 | 0 | 2 | -2 | — | — | — |
| Accueil → Paco · volume anticipé (octets) | 10 / 10 | 0 / 1 844 | 0 | 1 844 | -1 844 | — | — | — |
| Accueil → Paco · erreurs | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Première réponse écrite simulée · total transféré (octets) | 10 / 10 | 4 501,5 / 3 817 | 4 504 | 3 817 | 687 | 15,3 | — | — |
| Première réponse écrite simulée · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · requêtes | 10 / 10 | 5 / 3 | 5 | 3 | 2 | 40 | — | — |
| Première réponse écrite simulée · tâches longues | 10 / 10 | 3 / 1 | 3 | 2 | 1 | 33,3 | — | — |
| Première réponse écrite simulée · temps bloquant (ms) | 10 / 10 | 225 / 64,5 | 315 | 148 | 167 | 53 | — | — |
| Première réponse écrite simulée · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · erreurs | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Audio simulé disponible · total transféré (octets) | 10 / 10 | 518 / 518 | 518 | 518 | 0 | 0 | — | — |
| Audio simulé disponible · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · requêtes | 10 / 10 | 1 / 1 | 1 | 1 | 0 | 0 | — | — |
| Audio simulé disponible · tâches longues | 10 / 10 | 2,5 / 1 | 3 | 2 | 1 | 33,3 | — | — |
| Audio simulé disponible · temps bloquant (ms) | 10 / 10 | 115 / 37,5 | 207 | 82 | 125 | 60,4 | — | — |
| Audio simulé disponible · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · total transféré (octets) | 10 / 10 | 16 094 / 1 820 | 16 095 | 1 820 | 14 275 | 88,7 | — | — |
| Paco → Progression · JavaScript (octets) | 10 / 10 | 10 443 / 0 | 10 443 | 0 | 10 443 | 100 | — | — |
| Paco → Progression · requêtes | 10 / 10 | 6 / 2 | 6 | 2 | 4 | 66,7 | — | — |
| Paco → Progression · tâches longues | 10 / 10 | 1 / 0 | 2 | 0 | 2 | 100 | — | — |
| Paco → Progression · temps bloquant (ms) | 10 / 10 | 32 / 0 | 78 | 0 | 78 | 100 | — | — |
| Paco → Progression · requêtes anticipées | 10 / 10 | 1 / 0 | 1 | 0 | 1 | 100 | — | — |
| Paco → Progression · volume anticipé (octets) | 10 / 10 | 1 705 / 0 | 1 706 | 0 | 1 706 | 100 | — | — |
| Paco → Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · total transféré (octets) | 10 / 10 | 3 807 / 3 795 | 3 808 | 3 796 | 12 | 0,3 | — | — |
| Progression → Accueil · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · requêtes | 10 / 10 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Progression → Accueil · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · total transféré (octets) | 10 / 10 | 2 338 / 2 338 | 2 338 | 2 338 | 0 | 0 | — | — |
| Retour arrière · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · requêtes | 10 / 10 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Retour arrière · tâches longues | 10 / 10 | 1 / 0 | 1 | 1 | 0 | 0 | — | — |
| Retour arrière · temps bloquant (ms) | 10 / 10 | 8,5 / 0 | 42 | 13 | 29 | 69 | — | — |
| Retour arrière · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · TTFB (ms) | 10 / 10 | 20,5 / 21 | 23 | 29 | -6 | -26,1 | — | — |
| Rechargement de Progression · FCP (ms) | 10 / 10 | 306 / 234 | 332 | 252 | 80 | 24,1 | — | — |
| Rechargement de Progression · total transféré (octets) | 10 / 10 | 47 877,5 / 14 551,5 | 48 459 | 14 553 | 33 906 | 70 | — | — |
| Rechargement de Progression · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · requêtes | 10 / 10 | 30,5 / 25 | 31 | 25 | 6 | 19,4 | — | — |
| Rechargement de Progression · tâches longues | 10 / 10 | 3 / 2 | 4 | 2 | 2 | 50 | — | — |
| Rechargement de Progression · temps bloquant (ms) | 10 / 10 | 108,5 / 46 | 200 | 83 | 117 | 58,5 | — | — |
| Rechargement de Progression · requêtes anticipées | 10 / 10 | 7 / 2 | 7 | 2 | 5 | 71,4 | — | — |
| Rechargement de Progression · volume anticipé (octets) | 10 / 10 | 9 474 / 2 573,5 | 9 476 | 2 575 | 6 901 | 72,8 | — | — |
| Rechargement de Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Accueil direct · délai (ms) | 1 731 – 2 283 | 1 548 – 1 743 |
| Accueil direct · TTFB (ms) | 35 – 59 | 27 – 63 |
| Accueil direct · FCP (ms) | 404 – 484 | 432 – 508 |
| Accueil direct · LCP (ms) | 1 748 – 2 276 | 1 284 – 1 408 |
| Accueil direct · CLS | 0,0016 – 0,0016 | 0 – 0,00203 |
| Accueil direct · total transféré (octets) | 592 456 – 594 144 | 555 938 – 555 938 |
| Accueil direct · JavaScript (octets) | 216 823 – 216 823 | 218 094 – 218 094 |
| Accueil direct · requêtes | 34 – 34 | 24 – 24 |
| Accueil direct · tâches longues | 3 – 5 | 3 – 4 |
| Accueil direct · temps bloquant (ms) | 428 – 642 | 455 – 553 |
| Accueil direct · requêtes anticipées | 9 – 9 | 0 – 0 |
| Accueil direct · volume anticipé (octets) | 11 183 – 12 871 | 0 – 0 |
| Accueil direct · erreurs | 0 – 0 | 0 – 0 |
| Accueil → Paco · délai (ms) | 1 003 – 1 158 | 756 – 918 |
| Accueil → Paco · total transféré (octets) | 37 782 – 37 783 | 41 154 – 42 395 |
| Accueil → Paco · JavaScript (octets) | 28 484 – 28 484 | 28 706 – 28 706 |
| Accueil → Paco · requêtes | 11 – 11 | 16 – 16 |
| Accueil → Paco · tâches longues | 3 – 4 | 3 – 3 |
| Accueil → Paco · temps bloquant (ms) | 262 – 425 | 134 – 210 |
| Accueil → Paco · requêtes anticipées | 0 – 0 | 2 – 2 |
| Accueil → Paco · volume anticipé (octets) | 0 – 0 | 1 844 – 1 844 |
| Accueil → Paco · erreurs | 2 – 2 | 0 – 0 |
| Première réponse écrite simulée · délai (ms) | 585 – 733 | 318 – 501 |
| Première réponse écrite simulée · total transféré (octets) | 4 499 – 4 504 | 3 817 – 3 817 |
| Première réponse écrite simulée · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · requêtes | 5 – 5 | 3 – 3 |
| Première réponse écrite simulée · tâches longues | 3 – 3 | 1 – 2 |
| Première réponse écrite simulée · temps bloquant (ms) | 173 – 315 | 47 – 148 |
| Première réponse écrite simulée · requêtes anticipées | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · erreurs | 2 – 2 | 0 – 0 |
| Audio simulé disponible · délai (ms) | 491 – 771 | 361 – 538 |
| Audio simulé disponible · total transféré (octets) | 518 – 518 | 518 – 518 |
| Audio simulé disponible · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes | 1 – 1 | 1 – 1 |
| Audio simulé disponible · tâches longues | 2 – 3 | 1 – 2 |
| Audio simulé disponible · temps bloquant (ms) | 83 – 207 | 8 – 82 |
| Audio simulé disponible · requêtes anticipées | 0 – 0 | 0 – 0 |
| Audio simulé disponible · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · erreurs | 0 – 0 | 0 – 0 |
| Paco → Progression · délai (ms) | 508 – 658 | 224 – 293 |
| Paco → Progression · total transféré (octets) | 15 377 – 16 095 | 1 820 – 1 820 |
| Paco → Progression · JavaScript (octets) | 10 443 – 10 443 | 0 – 0 |
| Paco → Progression · requêtes | 6 – 6 | 2 – 2 |
| Paco → Progression · tâches longues | 1 – 2 | 0 – 0 |
| Paco → Progression · temps bloquant (ms) | 23 – 78 | 0 – 0 |
| Paco → Progression · requêtes anticipées | 1 – 1 | 0 – 0 |
| Paco → Progression · volume anticipé (octets) | 1 702 – 1 706 | 0 – 0 |
| Paco → Progression · erreurs | 0 – 0 | 0 – 0 |
| Progression → Accueil · délai (ms) | 307 – 369 | 207 – 270 |
| Progression → Accueil · total transféré (octets) | 1 820 – 3 808 | 1 820 – 3 796 |
| Progression → Accueil · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes | 3 – 3 | 3 – 3 |
| Progression → Accueil · tâches longues | 0 – 0 | 0 – 0 |
| Progression → Accueil · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes anticipées | 0 – 0 | 0 – 0 |
| Progression → Accueil · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · erreurs | 0 – 0 | 0 – 0 |
| Retour arrière · délai (ms) | 260 – 306 | 232 – 272 |
| Retour arrière · total transféré (octets) | 2 338 – 2 338 | 2 338 – 2 338 |
| Retour arrière · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes | 3 – 3 | 3 – 3 |
| Retour arrière · tâches longues | 0 – 1 | 0 – 1 |
| Retour arrière · temps bloquant (ms) | 0 – 42 | 0 – 13 |
| Retour arrière · requêtes anticipées | 0 – 0 | 0 – 0 |
| Retour arrière · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · erreurs | 0 – 0 | 0 – 0 |
| Rechargement de Progression · délai (ms) | 1 070 – 1 315 | 781 – 1 021 |
| Rechargement de Progression · TTFB (ms) | 16 – 23 | 18 – 29 |
| Rechargement de Progression · FCP (ms) | 240 – 332 | 220 – 252 |
| Rechargement de Progression · LCP (ms) | 1 044 – 1 240 | 756 – 992 |
| Rechargement de Progression · CLS | 0,07674 – 0,07708 | 0 – 0,07674 |
| Rechargement de Progression · total transféré (octets) | 46 759 – 48 459 | 14 551 – 14 553 |
| Rechargement de Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Rechargement de Progression · requêtes | 30 – 31 | 25 – 25 |
| Rechargement de Progression · tâches longues | 3 – 4 | 2 – 2 |
| Rechargement de Progression · temps bloquant (ms) | 82 – 200 | 40 – 83 |
| Rechargement de Progression · requêtes anticipées | 7 – 7 | 2 – 2 |
| Rechargement de Progression · volume anticipé (octets) | 7 773 – 9 476 | 2 573 – 2 575 |
| Rechargement de Progression · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · mobile · cache chaud · compte neuf

| Parcours | Échecs / essais avant → après | Erreurs avant → après |
|---|---:|---:|
| Accueil direct | 0/10 → 0/10 | 0 → 0 |
| Accueil → Paco | 0/10 → 0/10 | 20 → 0 |
| Première réponse écrite simulée | 0/10 → 0/10 | 20 → 0 |
| Audio simulé disponible | 0/10 → 0/10 | 0 → 0 |
| Paco → Progression | 0/10 → 0/10 | 0 → 0 |
| Progression → Accueil | 0/10 → 0/10 | 0 → 0 |
| Retour arrière | 0/10 → 0/10 | 0 → 0 |
| Rechargement de Progression | 0/10 → 0/10 | 0 → 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Accueil direct · délai (ms) | 10 / 10 | 770,5 / 600 | 897 | 621 | 276 | 30,8 | < 800 ms | atteinte |
| Accueil direct · LCP (ms) | 10 / 10 | 826 / 620 | 956 | 632 | 324 | 33,9 | — | — |
| Accueil direct · CLS | 10 / 10 | 0,00116 / 0 | 0,00116 | 0 | 0,00116 | 100 | ≤ 0,10 | atteinte |
| Accueil → Paco · délai (ms) | 10 / 10 | 491 / 334 | 557 | 350 | 207 | 37,2 | < 200 et < 500 ms | manquée, Paco atteint |
| Première réponse écrite simulée · délai (ms) | 10 / 10 | 306 / 284 | 363 | 302 | 61 | 16,8 | — | — |
| Audio simulé disponible · délai (ms) | 10 / 10 | 364 / 358 | 404 | 373 | 31 | 7,7 | — | — |
| Paco → Progression · délai (ms) | 10 / 10 | 343 / 175 | 373 | 223 | 150 | 40,2 | < 200 ms | manquée |
| Progression → Accueil · délai (ms) | 10 / 10 | 312 / 226,5 | 322 | 257 | 65 | 20,2 | < 200 ms | manquée |
| Retour arrière · délai (ms) | 10 / 10 | 206,5 / 207 | 237 | 251 | -14 | -5,9 | < 200 ms | manquée |
| Rechargement de Progression · délai (ms) | 10 / 10 | 779 / 676 | 830 | 757 | 73 | 8,8 | — | — |
| Rechargement de Progression · LCP (ms) | 10 / 10 | 752 / 668 | 812 | 736 | 76 | 9,4 | — | — |
| Rechargement de Progression · CLS | 10 / 10 | 0 / 0 | 0,00797 | 0 | 0,00797 | 100 | ≤ 0,10 | atteinte |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Accueil direct · élément LCP | /monmono/ciel.svg × 10 | /monmono/ciel.svg × 10 |
| Accueil direct · Document (octets, p75) | 5 936 | 6 653 |
| Accueil direct · Fetch (octets, p75) | 12 008 | 0 |
| Accueil direct · Font (octets, p75) | 2 076 | 2 076 |
| Accueil direct · Image (octets, p75) | 1 557 | 1 557 |
| Accueil direct · Other (octets, p75) | 518 | 518 |
| Accueil direct · Script (octets, p75) | 0 | 0 |
| Accueil direct · Stylesheet (octets, p75) | 0 | 0 |
| Rechargement de Progression · élément LCP | P × 10 | P × 10 |
| Rechargement de Progression · Document (octets, p75) | 6 047 | 6 057 |
| Rechargement de Progression · Fetch (octets, p75) | 10 288 | 3 404 |
| Rechargement de Progression · Font (octets, p75) | 2 076 | 2 076 |
| Rechargement de Progression · Image (octets, p75) | 519 | 519 |
| Rechargement de Progression · Other (octets, p75) | 518 | 518 |
| Rechargement de Progression · Script (octets, p75) | 0 | 0 |
| Rechargement de Progression · Stylesheet (octets, p75) | 0 | 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Accueil direct · TTFB (ms) | 10 / 10 | 21 / 22,5 | 26 | 26 | 0 | 0 | — | — |
| Accueil direct · FCP (ms) | 10 / 10 | 218 / 222 | 240 | 232 | 8 | 3,3 | — | — |
| Accueil direct · total transféré (octets) | 10 / 10 | 21 722,5 / 10 804 | 22 095 | 10 804 | 11 291 | 51,1 | — | — |
| Accueil direct · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil direct · requêtes | 10 / 10 | 33 / 24 | 34 | 24 | 10 | 29,4 | — | — |
| Accueil direct · tâches longues | 10 / 10 | 1 / 1 | 2 | 1 | 1 | 50 | — | — |
| Accueil direct · temps bloquant (ms) | 10 / 10 | 46 / 44 | 64 | 52 | 12 | 18,8 | — | — |
| Accueil direct · requêtes anticipées | 10 / 10 | 8 / 0 | 8 | 0 | 8 | 100 | — | — |
| Accueil direct · volume anticipé (octets) | 10 / 10 | 10 806,5 / 0 | 11 178 | 0 | 11 178 | 100 | — | — |
| Accueil direct · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · total transféré (octets) | 10 / 10 | 5 521 / 7 780 | 5 521 | 7 782 | -2 261 | -41 | — | — |
| Accueil → Paco · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · requêtes | 10 / 10 | 11 / 14 | 11 | 15 | -4 | -36,4 | — | — |
| Accueil → Paco · tâches longues | 10 / 10 | 0 / 0 | 1 | 1 | 0 | 0 | — | — |
| Accueil → Paco · temps bloquant (ms) | 10 / 10 | 0 / 0 | 6 | 1 | 5 | 83,3 | — | — |
| Accueil → Paco · requêtes anticipées | 10 / 10 | 0 / 2 | 0 | 2 | -2 | — | — | — |
| Accueil → Paco · volume anticipé (octets) | 10 / 10 | 0 / 1 844 | 0 | 1 844 | -1 844 | — | — | — |
| Accueil → Paco · erreurs | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Première réponse écrite simulée · total transféré (octets) | 10 / 10 | 2 869 / 2 655 | 2 869 | 2 655 | 214 | 7,5 | — | — |
| Première réponse écrite simulée · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · requêtes | 10 / 10 | 5 / 3 | 5 | 5 | 0 | 0 | — | — |
| Première réponse écrite simulée · tâches longues | 10 / 10 | 1 / 1 | 1 | 1 | 0 | 0 | — | — |
| Première réponse écrite simulée · temps bloquant (ms) | 10 / 10 | 13,5 / 16,5 | 21 | 33 | -12 | -57,1 | — | — |
| Première réponse écrite simulée · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · erreurs | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Audio simulé disponible · total transféré (octets) | 10 / 10 | 518 / 518 | 518 | 518 | 0 | 0 | — | — |
| Audio simulé disponible · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · requêtes | 10 / 10 | 1 / 1 | 1 | 1 | 0 | 0 | — | — |
| Audio simulé disponible · tâches longues | 10 / 10 | 1 / 1 | 1 | 1 | 0 | 0 | — | — |
| Audio simulé disponible · temps bloquant (ms) | 10 / 10 | 19,5 / 9 | 28 | 25 | 3 | 10,7 | — | — |
| Audio simulé disponible · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · total transféré (octets) | 10 / 10 | 3 474,5 / 1 347 | 3 475 | 1 347 | 2 128 | 61,2 | — | — |
| Paco → Progression · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · requêtes | 10 / 10 | 5 / 2 | 5 | 2 | 3 | 60 | — | — |
| Paco → Progression · tâches longues | 10 / 10 | 0 / 0 | 0 | 1 | -1 | — | — | — |
| Paco → Progression · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 3 | -3 | — | — | — |
| Paco → Progression · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · total transféré (octets) | 10 / 10 | 3 334 / 3 323 | 3 334 | 3 324 | 10 | 0,3 | — | — |
| Progression → Accueil · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · requêtes | 10 / 10 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Progression → Accueil · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · total transféré (octets) | 10 / 10 | 1 865 / 1 865 | 1 865 | 1 865 | 0 | 0 | — | — |
| Retour arrière · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · requêtes | 10 / 10 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Retour arrière · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · TTFB (ms) | 10 / 10 | 22,5 / 23,5 | 36 | 29 | 7 | 19,4 | — | — |
| Rechargement de Progression · FCP (ms) | 10 / 10 | 248 / 254 | 344 | 324 | 20 | 5,8 | — | — |
| Rechargement de Progression · total transféré (octets) | 10 / 10 | 19 446 / 12 573,5 | 19 448 | 12 574 | 6 874 | 35,3 | — | — |
| Rechargement de Progression · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · requêtes | 10 / 10 | 30 / 25 | 30 | 25 | 5 | 16,7 | — | — |
| Rechargement de Progression · tâches longues | 10 / 10 | 1 / 1 | 1 | 1 | 0 | 0 | — | — |
| Rechargement de Progression · temps bloquant (ms) | 10 / 10 | 30 / 26 | 60 | 50 | 10 | 16,7 | — | — |
| Rechargement de Progression · requêtes anticipées | 10 / 10 | 7 / 2 | 7 | 2 | 5 | 71,4 | — | — |
| Rechargement de Progression · volume anticipé (octets) | 10 / 10 | 9 457 / 2 574,5 | 9 459 | 2 575 | 6 884 | 72,8 | — | — |
| Rechargement de Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Accueil direct · délai (ms) | 702 – 897 | 534 – 621 |
| Accueil direct · TTFB (ms) | 17 – 26 | 17 – 26 |
| Accueil direct · FCP (ms) | 208 – 240 | 196 – 232 |
| Accueil direct · LCP (ms) | 744 – 956 | 568 – 632 |
| Accueil direct · CLS | 0,00116 – 0,00116 | 0 – 0 |
| Accueil direct · total transféré (octets) | 20 418 – 22 095 | 10 804 – 10 804 |
| Accueil direct · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Accueil direct · requêtes | 33 – 34 | 24 – 24 |
| Accueil direct · tâches longues | 1 – 2 | 1 – 1 |
| Accueil direct · temps bloquant (ms) | 31 – 64 | 37 – 52 |
| Accueil direct · requêtes anticipées | 8 – 8 | 0 – 0 |
| Accueil direct · volume anticipé (octets) | 9 502 – 11 178 | 0 – 0 |
| Accueil direct · erreurs | 0 – 0 | 0 – 0 |
| Accueil → Paco · délai (ms) | 424 – 557 | 319 – 350 |
| Accueil → Paco · total transféré (octets) | 5 520 – 5 521 | 7 264 – 7 782 |
| Accueil → Paco · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Accueil → Paco · requêtes | 11 – 11 | 14 – 15 |
| Accueil → Paco · tâches longues | 0 – 1 | 0 – 1 |
| Accueil → Paco · temps bloquant (ms) | 0 – 6 | 0 – 1 |
| Accueil → Paco · requêtes anticipées | 0 – 0 | 2 – 2 |
| Accueil → Paco · volume anticipé (octets) | 0 – 0 | 1 844 – 1 844 |
| Accueil → Paco · erreurs | 2 – 2 | 0 – 0 |
| Première réponse écrite simulée · délai (ms) | 280 – 363 | 258 – 302 |
| Première réponse écrite simulée · total transféré (octets) | 2 869 – 2 869 | 2 655 – 2 655 |
| Première réponse écrite simulée · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · requêtes | 5 – 5 | 3 – 5 |
| Première réponse écrite simulée · tâches longues | 1 – 1 | 1 – 1 |
| Première réponse écrite simulée · temps bloquant (ms) | 12 – 21 | 7 – 33 |
| Première réponse écrite simulée · requêtes anticipées | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · erreurs | 2 – 2 | 0 – 0 |
| Audio simulé disponible · délai (ms) | 338 – 404 | 323 – 373 |
| Audio simulé disponible · total transféré (octets) | 518 – 518 | 518 – 518 |
| Audio simulé disponible · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes | 1 – 1 | 1 – 1 |
| Audio simulé disponible · tâches longues | 1 – 1 | 0 – 1 |
| Audio simulé disponible · temps bloquant (ms) | 8 – 28 | 0 – 25 |
| Audio simulé disponible · requêtes anticipées | 0 – 0 | 0 – 0 |
| Audio simulé disponible · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · erreurs | 0 – 0 | 0 – 0 |
| Paco → Progression · délai (ms) | 325 – 373 | 161 – 223 |
| Paco → Progression · total transféré (octets) | 3 474 – 3 475 | 1 347 – 1 347 |
| Paco → Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Paco → Progression · requêtes | 5 – 5 | 2 – 2 |
| Paco → Progression · tâches longues | 0 – 0 | 0 – 1 |
| Paco → Progression · temps bloquant (ms) | 0 – 0 | 0 – 3 |
| Paco → Progression · requêtes anticipées | 0 – 0 | 0 – 0 |
| Paco → Progression · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Paco → Progression · erreurs | 0 – 0 | 0 – 0 |
| Progression → Accueil · délai (ms) | 293 – 322 | 206 – 257 |
| Progression → Accueil · total transféré (octets) | 3 332 – 3 334 | 3 321 – 3 324 |
| Progression → Accueil · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes | 3 – 3 | 3 – 3 |
| Progression → Accueil · tâches longues | 0 – 0 | 0 – 0 |
| Progression → Accueil · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes anticipées | 0 – 0 | 0 – 0 |
| Progression → Accueil · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · erreurs | 0 – 0 | 0 – 0 |
| Retour arrière · délai (ms) | 190 – 237 | 195 – 251 |
| Retour arrière · total transféré (octets) | 1 865 – 1 865 | 1 865 – 1 865 |
| Retour arrière · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes | 3 – 3 | 3 – 3 |
| Retour arrière · tâches longues | 0 – 0 | 0 – 0 |
| Retour arrière · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes anticipées | 0 – 0 | 0 – 0 |
| Retour arrière · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · erreurs | 0 – 0 | 0 – 0 |
| Rechargement de Progression · délai (ms) | 671 – 830 | 608 – 757 |
| Rechargement de Progression · TTFB (ms) | 16 – 36 | 19 – 29 |
| Rechargement de Progression · FCP (ms) | 240 – 344 | 224 – 324 |
| Rechargement de Progression · LCP (ms) | 648 – 812 | 592 – 736 |
| Rechargement de Progression · CLS | 0 – 0,00797 | 0 – 0 |
| Rechargement de Progression · total transféré (octets) | 17 056 – 19 448 | 12 573 – 12 574 |
| Rechargement de Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Rechargement de Progression · requêtes | 30 – 30 | 25 – 25 |
| Rechargement de Progression · tâches longues | 1 – 1 | 1 – 1 |
| Rechargement de Progression · temps bloquant (ms) | 23 – 60 | 20 – 50 |
| Rechargement de Progression · requêtes anticipées | 7 – 7 | 2 – 2 |
| Rechargement de Progression · volume anticipé (octets) | 7 067 – 9 459 | 2 574 – 2 575 |
| Rechargement de Progression · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · mobile · cache chaud · historique volumineux

| Parcours | Échecs / essais avant → après | Erreurs avant → après |
|---|---:|---:|
| Accueil direct | 0/10 → 0/10 | 0 → 0 |
| Accueil → Paco | 0/10 → 0/10 | 20 → 0 |
| Première réponse écrite simulée | 0/10 → 0/10 | 20 → 0 |
| Audio simulé disponible | 0/10 → 0/10 | 0 → 0 |
| Paco → Progression | 0/10 → 0/10 | 0 → 0 |
| Progression → Accueil | 0/10 → 0/10 | 0 → 0 |
| Retour arrière | 0/10 → 0/10 | 0 → 0 |
| Rechargement de Progression | 0/10 → 0/10 | 0 → 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Accueil direct · délai (ms) | 10 / 10 | 920 / 664,5 | 1 151 | 677 | 474 | 41,2 | < 800 ms | atteinte |
| Accueil direct · LCP (ms) | 10 / 10 | 942 / 652 | 1 208 | 668 | 540 | 44,7 | — | — |
| Accueil direct · CLS | 10 / 10 | 0,0016 / 0 | 0,0016 | 0 | 0,0016 | 100 | ≤ 0,10 | atteinte |
| Accueil → Paco · délai (ms) | 10 / 10 | 627,5 / 527,5 | 719 | 590 | 129 | 17,9 | < 200 et < 500 ms | manquée, Paco manqué |
| Première réponse écrite simulée · délai (ms) | 10 / 10 | 495,5 / 359 | 568 | 378 | 190 | 33,5 | — | — |
| Audio simulé disponible · délai (ms) | 10 / 10 | 535,5 / 381 | 591 | 463 | 128 | 21,7 | — | — |
| Paco → Progression · délai (ms) | 10 / 10 | 420 / 203 | 436 | 231 | 205 | 47 | < 200 ms | manquée |
| Progression → Accueil · délai (ms) | 10 / 10 | 311 / 209,5 | 366 | 228 | 138 | 37,7 | < 200 ms | manquée |
| Retour arrière · délai (ms) | 10 / 10 | 273,5 / 242,5 | 292 | 256 | 36 | 12,3 | < 200 ms | manquée |
| Rechargement de Progression · délai (ms) | 10 / 10 | 976 / 895,5 | 1 005 | 1 013 | -8 | -0,8 | — | — |
| Rechargement de Progression · LCP (ms) | 10 / 10 | 950 / 876 | 988 | 1 000 | -12 | -1,2 | — | — |
| Rechargement de Progression · CLS | 10 / 10 | 0,07674 / 0 | 0,07674 | 0,07674 | 0 | 0 | ≤ 0,10 | atteinte |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Accueil direct · élément LCP | /monmono/ciel.svg × 10 | /monmono/ciel.svg × 10 |
| Accueil direct · Document (octets, p75) | 33 874 | 8 622 |
| Accueil direct · Fetch (octets, p75) | 14 368 | 0 |
| Accueil direct · Font (octets, p75) | 2 076 | 2 076 |
| Accueil direct · Image (octets, p75) | 1 557 | 1 557 |
| Accueil direct · Other (octets, p75) | 518 | 518 |
| Accueil direct · Script (octets, p75) | 0 | 0 |
| Accueil direct · Stylesheet (octets, p75) | 0 | 0 |
| Rechargement de Progression · élément LCP | P × 10 | P × 10 |
| Rechargement de Progression · Document (octets, p75) | 33 987 | 7 563 |
| Rechargement de Progression · Fetch (octets, p75) | 11 356 | 3 878 |
| Rechargement de Progression · Font (octets, p75) | 2 076 | 2 076 |
| Rechargement de Progression · Image (octets, p75) | 519 | 519 |
| Rechargement de Progression · Other (octets, p75) | 518 | 518 |
| Rechargement de Progression · Script (octets, p75) | 0 | 0 |
| Rechargement de Progression · Stylesheet (octets, p75) | 0 | 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Accueil direct · TTFB (ms) | 10 / 10 | 18 / 26 | 19 | 29 | -10 | -52,6 | — | — |
| Accueil direct · FCP (ms) | 10 / 10 | 288 / 214 | 388 | 244 | 144 | 37,1 | — | — |
| Accueil direct · total transféré (octets) | 10 / 10 | 50 800,5 / 12 773 | 52 393 | 12 773 | 39 620 | 75,6 | — | — |
| Accueil direct · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil direct · requêtes | 10 / 10 | 34,5 / 24 | 35 | 24 | 11 | 31,4 | — | — |
| Accueil direct · tâches longues | 10 / 10 | 1 / 1 | 2 | 1 | 1 | 50 | — | — |
| Accueil direct · temps bloquant (ms) | 10 / 10 | 27,5 / 26 | 43 | 56 | -13 | -30,2 | — | — |
| Accueil direct · requêtes anticipées | 10 / 10 | 9 / 0 | 9 | 0 | 9 | 100 | — | — |
| Accueil direct · volume anticipé (octets) | 10 / 10 | 11 181,5 / 0 | 12 874 | 0 | 12 874 | 100 | — | — |
| Accueil direct · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · total transféré (octets) | 10 / 10 | 6 683 / 11 071 | 6 683 | 11 072 | -4 389 | -65,7 | — | — |
| Accueil → Paco · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · requêtes | 10 / 10 | 11 / 16 | 11 | 16 | -5 | -45,5 | — | — |
| Accueil → Paco · tâches longues | 10 / 10 | 1 / 1 | 2 | 2 | 0 | 0 | — | — |
| Accueil → Paco · temps bloquant (ms) | 10 / 10 | 120,5 / 58 | 141 | 113 | 28 | 19,9 | — | — |
| Accueil → Paco · requêtes anticipées | 10 / 10 | 0 / 2 | 0 | 2 | -2 | — | — | — |
| Accueil → Paco · volume anticipé (octets) | 10 / 10 | 0 / 1 844 | 0 | 1 844 | -1 844 | — | — | — |
| Accueil → Paco · erreurs | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Première réponse écrite simulée · total transféré (octets) | 10 / 10 | 2 871 / 3 817 | 4 504 | 3 817 | 687 | 15,3 | — | — |
| Première réponse écrite simulée · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · requêtes | 10 / 10 | 5 / 3 | 5 | 3 | 2 | 40 | — | — |
| Première réponse écrite simulée · tâches longues | 10 / 10 | 2 / 1 | 3 | 2 | 1 | 33,3 | — | — |
| Première réponse écrite simulée · temps bloquant (ms) | 10 / 10 | 171 / 29,5 | 238 | 49 | 189 | 79,4 | — | — |
| Première réponse écrite simulée · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · erreurs | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Audio simulé disponible · total transféré (octets) | 10 / 10 | 518 / 518 | 518 | 518 | 0 | 0 | — | — |
| Audio simulé disponible · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · requêtes | 10 / 10 | 1 / 1 | 1 | 1 | 0 | 0 | — | — |
| Audio simulé disponible · tâches longues | 10 / 10 | 2 / 1 | 3 | 2 | 1 | 33,3 | — | — |
| Audio simulé disponible · temps bloquant (ms) | 10 / 10 | 114 / 7 | 132 | 43 | 89 | 67,4 | — | — |
| Audio simulé disponible · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · total transféré (octets) | 10 / 10 | 5 650,5 / 1 820 | 5 652 | 1 820 | 3 832 | 67,8 | — | — |
| Paco → Progression · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · requêtes | 10 / 10 | 6 / 2 | 6 | 2 | 4 | 66,7 | — | — |
| Paco → Progression · tâches longues | 10 / 10 | 1 / 0 | 1 | 0 | 1 | 100 | — | — |
| Paco → Progression · temps bloquant (ms) | 10 / 10 | 16,5 / 0 | 34 | 0 | 34 | 100 | — | — |
| Paco → Progression · requêtes anticipées | 10 / 10 | 1 / 0 | 1 | 0 | 1 | 100 | — | — |
| Paco → Progression · volume anticipé (octets) | 10 / 10 | 1 703,5 / 0 | 1 704 | 0 | 1 704 | 100 | — | — |
| Paco → Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · total transféré (octets) | 10 / 10 | 3 807 / 3 795,5 | 3 808 | 3 796 | 12 | 0,3 | — | — |
| Progression → Accueil · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · requêtes | 10 / 10 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Progression → Accueil · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · total transféré (octets) | 10 / 10 | 2 338 / 2 338 | 2 338 | 2 338 | 0 | 0 | — | — |
| Retour arrière · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · requêtes | 10 / 10 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Retour arrière · tâches longues | 10 / 10 | 1 / 0 | 1 | 0 | 1 | 100 | — | — |
| Retour arrière · temps bloquant (ms) | 10 / 10 | 1 / 0 | 18 | 0 | 18 | 100 | — | — |
| Retour arrière · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · TTFB (ms) | 10 / 10 | 19 / 20 | 28 | 22 | 6 | 21,4 | — | — |
| Rechargement de Progression · FCP (ms) | 10 / 10 | 296 / 298 | 320 | 344 | -24 | -7,5 | — | — |
| Rechargement de Progression · total transféré (octets) | 10 / 10 | 47 879 / 14 552,5 | 48 456 | 14 554 | 33 902 | 70 | — | — |
| Rechargement de Progression · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · requêtes | 10 / 10 | 30,5 / 25 | 31 | 25 | 6 | 19,4 | — | — |
| Rechargement de Progression · tâches longues | 10 / 10 | 2 / 2 | 2 | 3 | -1 | -50 | — | — |
| Rechargement de Progression · temps bloquant (ms) | 10 / 10 | 41,5 / 42,5 | 76 | 80 | -4 | -5,3 | — | — |
| Rechargement de Progression · requêtes anticipées | 10 / 10 | 7 / 2 | 7 | 2 | 5 | 71,4 | — | — |
| Rechargement de Progression · volume anticipé (octets) | 10 / 10 | 9 474,5 / 2 574,5 | 9 477 | 2 576 | 6 901 | 72,8 | — | — |
| Rechargement de Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Accueil direct · délai (ms) | 800 – 1 151 | 591 – 677 |
| Accueil direct · TTFB (ms) | 17 – 19 | 22 – 29 |
| Accueil direct · FCP (ms) | 232 – 388 | 204 – 244 |
| Accueil direct · LCP (ms) | 844 – 1 208 | 620 – 668 |
| Accueil direct · CLS | 0,0016 – 0,0016 | 0 – 0 |
| Accueil direct · total transféré (octets) | 50 008 – 52 393 | 12 274 – 12 773 |
| Accueil direct · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Accueil direct · requêtes | 34 – 35 | 24 – 24 |
| Accueil direct · tâches longues | 1 – 2 | 1 – 1 |
| Accueil direct · temps bloquant (ms) | 14 – 43 | 17 – 56 |
| Accueil direct · requêtes anticipées | 9 – 9 | 0 – 0 |
| Accueil direct · volume anticipé (octets) | 10 102 – 12 874 | 0 – 0 |
| Accueil direct · erreurs | 0 – 0 | 0 – 0 |
| Accueil → Paco · délai (ms) | 535 – 719 | 482 – 590 |
| Accueil → Paco · total transféré (octets) | 6 682 – 6 683 | 11 068 – 11 072 |
| Accueil → Paco · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Accueil → Paco · requêtes | 11 – 11 | 16 – 16 |
| Accueil → Paco · tâches longues | 1 – 2 | 1 – 2 |
| Accueil → Paco · temps bloquant (ms) | 91 – 141 | 46 – 113 |
| Accueil → Paco · requêtes anticipées | 0 – 0 | 2 – 2 |
| Accueil → Paco · volume anticipé (octets) | 0 – 0 | 1 844 – 1 844 |
| Accueil → Paco · erreurs | 2 – 2 | 0 – 0 |
| Première réponse écrite simulée · délai (ms) | 483 – 568 | 342 – 378 |
| Première réponse écrite simulée · total transféré (octets) | 2 871 – 4 504 | 3 817 – 3 817 |
| Première réponse écrite simulée · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · requêtes | 5 – 5 | 3 – 3 |
| Première réponse écrite simulée · tâches longues | 2 – 3 | 1 – 2 |
| Première réponse écrite simulée · temps bloquant (ms) | 142 – 238 | 25 – 49 |
| Première réponse écrite simulée · requêtes anticipées | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · erreurs | 2 – 2 | 0 – 0 |
| Audio simulé disponible · délai (ms) | 523 – 591 | 352 – 463 |
| Audio simulé disponible · total transféré (octets) | 518 – 518 | 518 – 518 |
| Audio simulé disponible · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes | 1 – 1 | 1 – 1 |
| Audio simulé disponible · tâches longues | 2 – 3 | 0 – 2 |
| Audio simulé disponible · temps bloquant (ms) | 94 – 132 | 0 – 43 |
| Audio simulé disponible · requêtes anticipées | 0 – 0 | 0 – 0 |
| Audio simulé disponible · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · erreurs | 0 – 0 | 0 – 0 |
| Paco → Progression · délai (ms) | 406 – 436 | 174 – 231 |
| Paco → Progression · total transféré (octets) | 3 948 – 5 652 | 1 820 – 1 820 |
| Paco → Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Paco → Progression · requêtes | 6 – 6 | 2 – 2 |
| Paco → Progression · tâches longues | 1 – 1 | 0 – 0 |
| Paco → Progression · temps bloquant (ms) | 6 – 34 | 0 – 0 |
| Paco → Progression · requêtes anticipées | 1 – 1 | 0 – 0 |
| Paco → Progression · volume anticipé (octets) | 1 701 – 1 704 | 0 – 0 |
| Paco → Progression · erreurs | 0 – 0 | 0 – 0 |
| Progression → Accueil · délai (ms) | 308 – 366 | 208 – 228 |
| Progression → Accueil · total transféré (octets) | 3 084 – 3 808 | 3 794 – 3 796 |
| Progression → Accueil · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes | 3 – 3 | 3 – 3 |
| Progression → Accueil · tâches longues | 0 – 0 | 0 – 0 |
| Progression → Accueil · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes anticipées | 0 – 0 | 0 – 0 |
| Progression → Accueil · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · erreurs | 0 – 0 | 0 – 0 |
| Retour arrière · délai (ms) | 254 – 292 | 227 – 256 |
| Retour arrière · total transféré (octets) | 2 338 – 2 338 | 2 338 – 2 338 |
| Retour arrière · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes | 3 – 3 | 3 – 3 |
| Retour arrière · tâches longues | 0 – 1 | 0 – 0 |
| Retour arrière · temps bloquant (ms) | 0 – 18 | 0 – 0 |
| Retour arrière · requêtes anticipées | 0 – 0 | 0 – 0 |
| Retour arrière · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · erreurs | 0 – 0 | 0 – 0 |
| Rechargement de Progression · délai (ms) | 933 – 1 005 | 838 – 1 013 |
| Rechargement de Progression · TTFB (ms) | 17 – 28 | 16 – 22 |
| Rechargement de Progression · FCP (ms) | 268 – 320 | 240 – 344 |
| Rechargement de Progression · LCP (ms) | 912 – 988 | 820 – 1 000 |
| Rechargement de Progression · CLS | 0 – 0,07674 | 0 – 0,07674 |
| Rechargement de Progression · total transféré (octets) | 47 872 – 48 456 | 14 552 – 14 554 |
| Rechargement de Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Rechargement de Progression · requêtes | 30 – 31 | 25 – 25 |
| Rechargement de Progression · tâches longues | 2 – 2 | 2 – 3 |
| Rechargement de Progression · temps bloquant (ms) | 31 – 76 | 30 – 80 |
| Rechargement de Progression · requêtes anticipées | 7 – 7 | 2 – 2 |
| Rechargement de Progression · volume anticipé (octets) | 9 470 – 9 477 | 2 574 – 2 576 |
| Rechargement de Progression · erreurs | 0 – 0 | 0 – 0 |

</details>
