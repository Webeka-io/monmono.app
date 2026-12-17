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
| Accueil direct · délai (ms) | 10 / 10 | 2 406 / 2 510,5 | 2 903 | 2 644 | 259 | 8,9 | < 800 ms | manquée |
| Accueil direct · LCP (ms) | 10 / 10 | 2 442 / 2 140 | 3 008 | 2 304 | 704 | 23,4 | — | — |
| Accueil direct · CLS | 10 / 10 | 0,00116 / 0,00119 | 0,00116 | 0,00119 | -0,00003 | -2,6 | ≤ 0,10 | atteinte, à répéter |
| Accueil → Paco · délai (ms) | 10 / 10 | 834,5 / 680,5 | 1 015 | 729 | 286 | 28,2 | < 500 ms | manquée |
| Première réponse écrite simulée · délai (ms) | 10 / 10 | 417,5 / 432 | 530 | 492 | 38 | 7,2 | — | — |
| Audio simulé disponible · délai (ms) | 10 / 10 | 475 / 411 | 527 | 465 | 62 | 11,8 | — | — |
| Paco → Progression · délai (ms) | 10 / 10 | 458 / 196,5 | 476 | 259 | 217 | 45,6 | — | — |
| Progression → Accueil · délai (ms) | 10 / 10 | 319,5 / 247,5 | 351 | 255 | 96 | 27,4 | — | — |
| Retour arrière · délai (ms) | 10 / 10 | 226 / 224,5 | 257 | 274 | -17 | -6,6 | — | — |
| Rechargement de Progression · délai (ms) | 10 / 10 | 1 001,5 / 1 024,5 | 1 157 | 1 139 | 18 | 1,6 | — | — |
| Rechargement de Progression · LCP (ms) | 10 / 10 | 962 / 1 014 | 1 132 | 1 128 | 4 | 0,4 | — | — |
| Rechargement de Progression · CLS | 10 / 10 | 0,00797 / 0,00797 | 0,00797 | 0,0083 | -0,00033 | -4,1 | ≤ 0,10 | atteinte, à répéter |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Accueil direct · élément LCP | /monmono/ciel.svg × 10 | /monmono/ciel.svg × 10 |
| Accueil direct · Document (octets, p75) | 5 936 | 6 268 |
| Accueil direct · Fetch (octets, p75) | 12 006 | 0 |
| Accueil direct · Font (octets, p75) | 72 080 | 72 080 |
| Accueil direct · Image (octets, p75) | 236 829 | 236 829 |
| Accueil direct · Other (octets, p75) | 886 | 886 |
| Accueil direct · Script (octets, p75) | 216 823 | 217 968 |
| Accueil direct · Stylesheet (octets, p75) | 19 479 | 19 427 |
| Rechargement de Progression · élément LCP | P × 10 | P × 10 |
| Rechargement de Progression · Document (octets, p75) | 6 046 | 6 059 |
| Rechargement de Progression · Fetch (octets, p75) | 8 712 | 3 406 |
| Rechargement de Progression · Font (octets, p75) | 2 076 | 2 076 |
| Rechargement de Progression · Image (octets, p75) | 519 | 519 |
| Rechargement de Progression · Other (octets, p75) | 518 | 518 |
| Rechargement de Progression · Script (octets, p75) | 0 | 0 |
| Rechargement de Progression · Stylesheet (octets, p75) | 0 | 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Accueil direct · TTFB (ms) | 10 / 10 | 177,5 / 212,5 | 234 | 330 | -96 | -41 | — | à répéter |
| Accueil direct · FCP (ms) | 10 / 10 | 872 / 1 108 | 1 060 | 1 132 | -72 | -6,8 | — | — |
| Accueil direct · total transféré (octets) | 10 / 10 | 562 355 / 553 458 | 564 039 | 553 458 | 10 581 | 1,9 | — | — |
| Accueil direct · JavaScript (octets) | 10 / 10 | 216 823 / 217 968 | 216 823 | 217 968 | -1 145 | -0,5 | — | — |
| Accueil direct · requêtes | 10 / 10 | 33 / 24 | 34 | 24 | 10 | 29,4 | — | — |
| Accueil direct · tâches longues | 10 / 10 | 3,5 / 4 | 4 | 5 | -1 | -25 | — | — |
| Accueil direct · temps bloquant (ms) | 10 / 10 | 604,5 / 758 | 823 | 814 | 9 | 1,1 | — | — |
| Accueil direct · requêtes anticipées | 10 / 10 | 8 / 0 | 8 | 0 | 8 | 100 | — | — |
| Accueil direct · volume anticipé (octets) | 10 / 10 | 9 493 / 0 | 11 177 | 0 | 11 177 | 100 | — | — |
| Accueil direct · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · total transféré (octets) | 10 / 10 | 36 620,5 / 40 840 | 36 621 | 41 199 | -4 578 | -12,5 | — | — |
| Accueil → Paco · JavaScript (octets) | 10 / 10 | 28 484 / 28 677 | 28 484 | 28 677 | -193 | -0,7 | — | — |
| Accueil → Paco · requêtes | 10 / 10 | 11 / 16 | 11 | 16 | -5 | -45,5 | — | — |
| Accueil → Paco · tâches longues | 10 / 10 | 3 / 2 | 4 | 3 | 1 | 25 | — | — |
| Accueil → Paco · temps bloquant (ms) | 10 / 10 | 118,5 / 80 | 144 | 90 | 54 | 37,5 | — | — |
| Accueil → Paco · requêtes anticipées | 10 / 10 | 0 / 2 | 0 | 2 | -2 | — | — | — |
| Accueil → Paco · volume anticipé (octets) | 10 / 10 | 0 / 1 844 | 0 | 1 844 | -1 844 | — | — | — |
| Accueil → Paco · erreurs | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Première réponse écrite simulée · total transféré (octets) | 10 / 10 | 2 869 / 2 655 | 2 869 | 2 655 | 214 | 7,5 | — | — |
| Première réponse écrite simulée · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · requêtes | 10 / 10 | 5 / 3 | 5 | 3 | 2 | 40 | — | — |
| Première réponse écrite simulée · tâches longues | 10 / 10 | 1 / 1,5 | 2 | 3 | -1 | -50 | — | — |
| Première réponse écrite simulée · temps bloquant (ms) | 10 / 10 | 84 / 92,5 | 168 | 127 | 41 | 24,4 | — | — |
| Première réponse écrite simulée · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · erreurs | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Audio simulé disponible · total transféré (octets) | 10 / 10 | 518 / 518 | 518 | 518 | 0 | 0 | — | — |
| Audio simulé disponible · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · requêtes | 10 / 10 | 1 / 1 | 1 | 1 | 0 | 0 | — | — |
| Audio simulé disponible · tâches longues | 10 / 10 | 1 / 1 | 3 | 2 | 1 | 33,3 | — | — |
| Audio simulé disponible · temps bloquant (ms) | 10 / 10 | 57,5 / 30,5 | 78 | 42 | 36 | 46,2 | — | — |
| Audio simulé disponible · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · total transféré (octets) | 10 / 10 | 13 916,5 / 1 347 | 13 918 | 1 347 | 12 571 | 90,3 | — | — |
| Paco → Progression · JavaScript (octets) | 10 / 10 | 10 443 / 0 | 10 443 | 0 | 10 443 | 100 | — | — |
| Paco → Progression · requêtes | 10 / 10 | 5 / 2 | 5 | 2 | 3 | 60 | — | — |
| Paco → Progression · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · total transféré (octets) | 10 / 10 | 3 334 / 3 336 | 3 334 | 3 337 | -3 | -0,1 | — | — |
| Progression → Accueil · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · requêtes | 10 / 10 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Progression → Accueil · tâches longues | 10 / 10 | 0 / 0,5 | 0 | 1 | -1 | — | — | — |
| Progression → Accueil · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 10 | -10 | — | — | — |
| Progression → Accueil · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · total transféré (octets) | 10 / 10 | 1 606 / 1 865 | 1 865 | 1 865 | 0 | 0 | — | — |
| Retour arrière · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · requêtes | 10 / 10 | 2,5 / 3 | 3 | 3 | 0 | 0 | — | — |
| Retour arrière · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · TTFB (ms) | 10 / 10 | 28,5 / 30 | 39 | 44 | -5 | -12,8 | — | — |
| Rechargement de Progression · FCP (ms) | 10 / 10 | 326 / 268 | 364 | 664 | -300 | -82,4 | — | à répéter |
| Rechargement de Progression · total transféré (octets) | 10 / 10 | 17 695 / 12 577 | 17 871 | 12 578 | 5 293 | 29,6 | — | — |
| Rechargement de Progression · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · requêtes | 10 / 10 | 30 / 25 | 31 | 25 | 6 | 19,4 | — | — |
| Rechargement de Progression · tâches longues | 10 / 10 | 1 / 1,5 | 2 | 2 | 0 | 0 | — | — |
| Rechargement de Progression · temps bloquant (ms) | 10 / 10 | 75,5 / 107 | 104 | 134 | -30 | -28,8 | — | — |
| Rechargement de Progression · requêtes anticipées | 10 / 10 | 7 / 2 | 7 | 2 | 5 | 71,4 | — | — |
| Rechargement de Progression · volume anticipé (octets) | 10 / 10 | 7 703 / 2 576 | 7 783 | 2 577 | 5 206 | 66,9 | — | — |
| Rechargement de Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Accueil direct · délai (ms) | 2 309 – 2 903 | 2 362 – 2 644 |
| Accueil direct · TTFB (ms) | 143 – 234 | 158 – 330 |
| Accueil direct · FCP (ms) | 800 – 1 060 | 1 048 – 1 132 |
| Accueil direct · LCP (ms) | 2 360 – 3 008 | 2 028 – 2 304 |
| Accueil direct · CLS | 0,00116 – 0,00116 | 0,00119 – 0,00119 |
| Accueil direct · total transféré (octets) | 562 352 – 564 039 | 553 458 – 553 458 |
| Accueil direct · JavaScript (octets) | 216 823 – 216 823 | 217 968 – 217 968 |
| Accueil direct · requêtes | 33 – 34 | 24 – 24 |
| Accueil direct · tâches longues | 3 – 4 | 4 – 5 |
| Accueil direct · temps bloquant (ms) | 568 – 823 | 646 – 814 |
| Accueil direct · requêtes anticipées | 8 – 8 | 0 – 0 |
| Accueil direct · volume anticipé (octets) | 9 490 – 11 177 | 0 – 0 |
| Accueil direct · erreurs | 0 – 0 | 0 – 0 |
| Accueil → Paco · délai (ms) | 802 – 1 015 | 668 – 729 |
| Accueil → Paco · total transféré (octets) | 36 617 – 36 621 | 38 554 – 41 199 |
| Accueil → Paco · JavaScript (octets) | 28 484 – 28 484 | 28 677 – 28 677 |
| Accueil → Paco · requêtes | 11 – 11 | 15 – 16 |
| Accueil → Paco · tâches longues | 3 – 4 | 2 – 3 |
| Accueil → Paco · temps bloquant (ms) | 96 – 144 | 54 – 90 |
| Accueil → Paco · requêtes anticipées | 0 – 0 | 2 – 2 |
| Accueil → Paco · volume anticipé (octets) | 0 – 0 | 1 844 – 1 844 |
| Accueil → Paco · erreurs | 2 – 2 | 0 – 0 |
| Première réponse écrite simulée · délai (ms) | 371 – 530 | 321 – 492 |
| Première réponse écrite simulée · total transféré (octets) | 2 864 – 2 869 | 2 655 – 2 655 |
| Première réponse écrite simulée · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · requêtes | 5 – 5 | 3 – 3 |
| Première réponse écrite simulée · tâches longues | 1 – 2 | 1 – 3 |
| Première réponse écrite simulée · temps bloquant (ms) | 57 – 168 | 44 – 127 |
| Première réponse écrite simulée · requêtes anticipées | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · erreurs | 2 – 2 | 0 – 0 |
| Audio simulé disponible · délai (ms) | 407 – 527 | 387 – 465 |
| Audio simulé disponible · total transféré (octets) | 518 – 518 | 518 – 518 |
| Audio simulé disponible · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes | 1 – 1 | 1 – 1 |
| Audio simulé disponible · tâches longues | 1 – 3 | 1 – 2 |
| Audio simulé disponible · temps bloquant (ms) | 21 – 78 | 2 – 42 |
| Audio simulé disponible · requêtes anticipées | 0 – 0 | 0 – 0 |
| Audio simulé disponible · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · erreurs | 0 – 0 | 0 – 0 |
| Paco → Progression · délai (ms) | 453 – 476 | 188 – 259 |
| Paco → Progression · total transféré (octets) | 11 790 – 13 918 | 1 347 – 1 347 |
| Paco → Progression · JavaScript (octets) | 10 443 – 10 443 | 0 – 0 |
| Paco → Progression · requêtes | 5 – 5 | 2 – 2 |
| Paco → Progression · tâches longues | 0 – 0 | 0 – 0 |
| Paco → Progression · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Paco → Progression · requêtes anticipées | 0 – 0 | 0 – 0 |
| Paco → Progression · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Paco → Progression · erreurs | 0 – 0 | 0 – 0 |
| Progression → Accueil · délai (ms) | 309 – 351 | 243 – 255 |
| Progression → Accueil · total transféré (octets) | 3 332 – 3 334 | 3 335 – 3 337 |
| Progression → Accueil · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes | 3 – 3 | 3 – 3 |
| Progression → Accueil · tâches longues | 0 – 0 | 0 – 1 |
| Progression → Accueil · temps bloquant (ms) | 0 – 0 | 0 – 10 |
| Progression → Accueil · requêtes anticipées | 0 – 0 | 0 – 0 |
| Progression → Accueil · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · erreurs | 0 – 0 | 0 – 0 |
| Retour arrière · délai (ms) | 205 – 257 | 196 – 274 |
| Retour arrière · total transféré (octets) | 1 347 – 1 865 | 1 347 – 1 865 |
| Retour arrière · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes | 2 – 3 | 2 – 3 |
| Retour arrière · tâches longues | 0 – 0 | 0 – 0 |
| Retour arrière · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes anticipées | 0 – 0 | 0 – 0 |
| Retour arrière · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · erreurs | 0 – 0 | 0 – 0 |
| Rechargement de Progression · délai (ms) | 882 – 1 157 | 981 – 1 139 |
| Rechargement de Progression · TTFB (ms) | 24 – 39 | 23 – 44 |
| Rechargement de Progression · FCP (ms) | 252 – 364 | 252 – 664 |
| Rechargement de Progression · LCP (ms) | 864 – 1 132 | 940 – 1 128 |
| Rechargement de Progression · CLS | 0,00797 – 0,00797 | 0,00797 – 0,0083 |
| Rechargement de Progression · total transféré (octets) | 16 086 – 17 871 | 11 855 – 12 578 |
| Rechargement de Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Rechargement de Progression · requêtes | 30 – 31 | 25 – 25 |
| Rechargement de Progression · tâches longues | 1 – 2 | 1 – 2 |
| Rechargement de Progression · temps bloquant (ms) | 58 – 104 | 78 – 134 |
| Rechargement de Progression · requêtes anticipées | 7 – 7 | 2 – 2 |
| Rechargement de Progression · volume anticipé (octets) | 6 098 – 7 783 | 1 854 – 2 577 |
| Rechargement de Progression · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · mobile · cache vide · invité

| Parcours | Échecs / essais avant → après | Erreurs avant → après |
|---|---:|---:|
| Page publique | 0/10 → 0/10 | 0 → 0 |
| Premier média | 0/10 → 0/10 | 0 → 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · délai (ms) | 10 / 10 | 2 584,5 / 2 400 | 2 675 | 2 619 | 56 | 2,1 | — | — |
| Page publique · LCP (ms) | 10 / 10 | 1 648 / 1 356 | 1 720 | 1 540 | 180 | 10,5 | < 1 500 ms | manquée |
| Page publique · CLS | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | ≤ 0,10 | atteinte |
| Premier média · délai (ms) | 10 / 10 | 717,5 / 707 | 829 | 744 | 85 | 10,3 | — | — |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Page publique · élément LCP | /monmono/paysage.svg × 10 | /monmono/paco-conseil.webp × 1, /monmono/paysage.svg × 9 |
| Page publique · Document (octets, p75) | 7 347 | 7 015 |
| Page publique · Fetch (octets, p75) | 3 399 | 817 |
| Page publique · Font (octets, p75) | 138 922 | 138 922 |
| Page publique · Image (octets, p75) | 719 483 | 315 919 |
| Page publique · Other (octets, p75) | 886 | 1 659 |
| Page publique · Script (octets, p75) | 174 411 | 175 337 |
| Page publique · Stylesheet (octets, p75) | 26 697 | 26 685 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · TTFB (ms) | 10 / 10 | 135 / 40 | 163 | 99 | 64 | 39,3 | — | — |
| Page publique · FCP (ms) | 10 / 10 | 1 450 / 1 298 | 1 484 | 1 512 | -28 | -1,9 | — | — |
| Page publique · total transféré (octets) | 10 / 10 | 1 071 145 / 666 354 | 1 071 145 | 666 354 | 404 791 | 37,8 | — | — |
| Page publique · JavaScript (octets) | 10 / 10 | 174 411 / 175 337 | 174 411 | 175 337 | -926 | -0,5 | — | — |
| Page publique · requêtes | 10 / 10 | 33 / 32 | 33 | 32 | 1 | 3 | — | — |
| Page publique · tâches longues | 10 / 10 | 4 / 3 | 5 | 4 | 1 | 20 | — | — |
| Page publique · temps bloquant (ms) | 10 / 10 | 532,5 / 413 | 623 | 536 | 87 | 14 | — | — |
| Page publique · requêtes anticipées | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Page publique · volume anticipé (octets) | 10 / 10 | 2 582 / 0 | 2 582 | 0 | 2 582 | 100 | — | — |
| Page publique · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · total transféré (octets) | 10 / 10 | 640 070 / 568 694 | 768 820 | 618 688 | 150 132 | 19,5 | — | — |
| Premier média · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · requêtes | 10 / 10 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Premier média · tâches longues | 10 / 10 | 2 / 2 | 2 | 2 | 0 | 0 | — | — |
| Premier média · temps bloquant (ms) | 10 / 10 | 168,5 / 181,5 | 233 | 221 | 12 | 5,2 | — | — |
| Premier média · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Page publique · délai (ms) | 2 385 – 2 675 | 2 235 – 2 619 |
| Page publique · TTFB (ms) | 89 – 163 | 27 – 99 |
| Page publique · FCP (ms) | 1 264 – 1 484 | 1 232 – 1 512 |
| Page publique · LCP (ms) | 1 512 – 1 720 | 1 252 – 1 540 |
| Page publique · CLS | 0 – 0 | 0 – 0 |
| Page publique · total transféré (octets) | 1 070 233 – 1 071 145 | 666 354 – 666 354 |
| Page publique · JavaScript (octets) | 174 411 – 174 411 | 175 337 – 175 337 |
| Page publique · requêtes | 33 – 33 | 32 – 32 |
| Page publique · tâches longues | 3 – 5 | 2 – 4 |
| Page publique · temps bloquant (ms) | 412 – 623 | 344 – 536 |
| Page publique · requêtes anticipées | 2 – 2 | 0 – 0 |
| Page publique · volume anticipé (octets) | 1 670 – 2 582 | 0 – 0 |
| Page publique · erreurs | 0 – 0 | 0 – 0 |
| Premier média · délai (ms) | 681 – 829 | 649 – 744 |
| Premier média · total transféré (octets) | 538 320 – 768 820 | 557 188 – 618 688 |
| Premier média · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Premier média · requêtes | 3 – 3 | 3 – 3 |
| Premier média · tâches longues | 2 – 2 | 2 – 2 |
| Premier média · temps bloquant (ms) | 158 – 233 | 139 – 221 |
| Premier média · requêtes anticipées | 0 – 0 | 0 – 0 |
| Premier média · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Premier média · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · mobile · cache vide · historique volumineux

| Parcours | Échecs / essais avant → après | Erreurs avant → après |
|---|---:|---:|
| Page publique | 0/10 → 0/10 | 0 → 0 |
| Accueil direct | 0/10 → 0/10 | 0 → 0 |
| Accueil → Paco | 0/10 → 0/10 | 18 → 0 |
| Première réponse écrite simulée | 0/10 → 0/10 | 20 → 0 |
| Audio simulé disponible | 0/10 → 0/10 | 0 → 0 |
| Paco → Progression | 0/10 → 0/10 | 0 → 0 |
| Progression → Accueil | 0/10 → 0/10 | 0 → 0 |
| Retour arrière | 0/10 → 0/10 | 0 → 0 |
| Rechargement de Progression | 0/10 → 0/10 | 0 → 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · délai (ms) | 10 / 10 | 2 442 / 2 637,5 | 3 046 | 2 790 | 256 | 8,4 | — | — |
| Page publique · LCP (ms) | 10 / 10 | 1 930 / 1 412 | 2 216 | 1 512 | 704 | 31,8 | < 1 500 ms | manquée |
| Page publique · CLS | 10 / 10 | 0,00221 / 0 | 0,00221 | 0 | 0,00221 | 100 | ≤ 0,10 | atteinte, à répéter |
| Accueil direct · délai (ms) | 10 / 10 | 2 788,5 / 2 672 | 3 032 | 2 725 | 307 | 10,1 | < 800 ms | manquée |
| Accueil direct · LCP (ms) | 10 / 10 | 2 848 / 2 254 | 3 084 | 2 384 | 700 | 22,7 | — | — |
| Accueil direct · CLS | 10 / 10 | 0,0016 / 0,00203 | 0,0016 | 0,00203 | -0,00043 | -26,9 | ≤ 0,10 | atteinte, à répéter |
| Accueil → Paco · délai (ms) | 10 / 10 | 1 031,5 / 844 | 1 129 | 1 019 | 110 | 9,7 | < 500 ms | manquée |
| Première réponse écrite simulée · délai (ms) | 10 / 10 | 644,5 / 365 | 709 | 490 | 219 | 30,9 | — | — |
| Audio simulé disponible · délai (ms) | 10 / 10 | 607,5 / 446 | 711 | 561 | 150 | 21,1 | — | — |
| Paco → Progression · délai (ms) | 10 / 10 | 644,5 / 307,5 | 690 | 481 | 209 | 30,3 | — | — |
| Progression → Accueil · délai (ms) | 10 / 10 | 342,5 / 296,5 | 355 | 391 | -36 | -10,1 | — | — |
| Retour arrière · délai (ms) | 10 / 10 | 358,5 / 282,5 | 382 | 315 | 67 | 17,5 | — | — |
| Rechargement de Progression · délai (ms) | 10 / 10 | 1 238 / 1 109,5 | 1 437 | 1 160 | 277 | 19,3 | — | — |
| Rechargement de Progression · LCP (ms) | 10 / 10 | 1 210 / 1 088 | 1 400 | 1 156 | 244 | 17,4 | — | — |
| Rechargement de Progression · CLS | 10 / 10 | 0,07708 / 0,07674 | 0,07708 | 0,07708 | 0 | 0 | ≤ 0,10 | atteinte |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Page publique · élément LCP | /monmono/paysage.svg × 10 | /monmono/paysage.svg × 9, /monmono/paco-conseil.webp × 1 |
| Page publique · Document (octets, p75) | 7 928 | 7 015 |
| Page publique · Fetch (octets, p75) | 3 392 | 817 |
| Page publique · Font (octets, p75) | 138 922 | 138 922 |
| Page publique · Image (octets, p75) | 719 483 | 315 919 |
| Page publique · Other (octets, p75) | 886 | 1 658 |
| Page publique · Script (octets, p75) | 174 411 | 175 337 |
| Page publique · Stylesheet (octets, p75) | 26 697 | 26 685 |
| Accueil direct · élément LCP | /monmono/ciel.svg × 10 | /monmono/ciel.svg × 10 |
| Accueil direct · Document (octets, p75) | 33 854 | 8 045 |
| Accueil direct · Fetch (octets, p75) | 14 175 | 0 |
| Accueil direct · Font (octets, p75) | 72 080 | 72 080 |
| Accueil direct · Image (octets, p75) | 236 829 | 236 829 |
| Accueil direct · Other (octets, p75) | 886 | 886 |
| Accueil direct · Script (octets, p75) | 216 823 | 217 968 |
| Accueil direct · Stylesheet (octets, p75) | 19 479 | 19 427 |
| Rechargement de Progression · élément LCP | P × 10 | P × 10 |
| Rechargement de Progression · Document (octets, p75) | 33 967 | 7 556 |
| Rechargement de Progression · Fetch (octets, p75) | 10 778 | 3 880 |
| Rechargement de Progression · Font (octets, p75) | 2 076 | 2 076 |
| Rechargement de Progression · Image (octets, p75) | 519 | 519 |
| Rechargement de Progression · Other (octets, p75) | 518 | 518 |
| Rechargement de Progression · Script (octets, p75) | 0 | 0 |
| Rechargement de Progression · Stylesheet (octets, p75) | 0 | 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · TTFB (ms) | 10 / 10 | 108 / 34,5 | 218 | 45 | 173 | 79,4 | — | — |
| Page publique · FCP (ms) | 10 / 10 | 936 / 1 294 | 1 016 | 1 396 | -380 | -37,4 | — | à répéter |
| Page publique · total transféré (octets) | 10 / 10 | 1 071 718,5 / 666 353 | 1 071 719 | 666 353 | 405 366 | 37,8 | — | — |
| Page publique · JavaScript (octets) | 10 / 10 | 174 411 / 175 337 | 174 411 | 175 337 | -926 | -0,5 | — | — |
| Page publique · requêtes | 10 / 10 | 33 / 32 | 33 | 32 | 1 | 3 | — | — |
| Page publique · tâches longues | 10 / 10 | 5 / 3 | 7 | 5 | 2 | 28,6 | — | — |
| Page publique · temps bloquant (ms) | 10 / 10 | 708 / 447 | 749 | 487 | 262 | 35 | — | — |
| Page publique · requêtes anticipées | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Page publique · volume anticipé (octets) | 10 / 10 | 2 574,5 / 0 | 2 575 | 0 | 2 575 | 100 | — | — |
| Page publique · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil direct · TTFB (ms) | 10 / 10 | 206,5 / 182 | 236 | 413 | -177 | -75 | — | à répéter |
| Accueil direct · FCP (ms) | 10 / 10 | 888 / 1 088 | 960 | 1 244 | -284 | -29,6 | — | à répéter |
| Accueil direct · total transféré (octets) | 10 / 10 | 594 124 / 555 235 | 594 126 | 555 235 | 38 891 | 6,5 | — | — |
| Accueil direct · JavaScript (octets) | 10 / 10 | 216 823 / 217 968 | 216 823 | 217 968 | -1 145 | -0,5 | — | — |
| Accueil direct · requêtes | 10 / 10 | 34 / 24 | 34 | 24 | 10 | 29,4 | — | — |
| Accueil direct · tâches longues | 10 / 10 | 5 / 4 | 6 | 4 | 2 | 33,3 | — | — |
| Accueil direct · temps bloquant (ms) | 10 / 10 | 754,5 / 690,5 | 993 | 740 | 253 | 25,5 | — | — |
| Accueil direct · requêtes anticipées | 10 / 10 | 9 / 0 | 9 | 0 | 9 | 100 | — | — |
| Accueil direct · volume anticipé (octets) | 10 / 10 | 12 870 / 0 | 12 872 | 0 | 12 872 | 100 | — | — |
| Accueil direct · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · total transféré (octets) | 10 / 10 | 37 784 / 42 365 | 37 784 | 42 366 | -4 582 | -12,1 | — | — |
| Accueil → Paco · JavaScript (octets) | 10 / 10 | 28 484 / 28 677 | 28 484 | 28 677 | -193 | -0,7 | — | — |
| Accueil → Paco · requêtes | 10 / 10 | 11 / 16 | 11 | 16 | -5 | -45,5 | — | — |
| Accueil → Paco · tâches longues | 10 / 10 | 4 / 3 | 4 | 4 | 0 | 0 | — | — |
| Accueil → Paco · temps bloquant (ms) | 10 / 10 | 230 / 184,5 | 345 | 293 | 52 | 15,1 | — | — |
| Accueil → Paco · requêtes anticipées | 10 / 10 | 0 / 2 | 0 | 2 | -2 | — | — | — |
| Accueil → Paco · volume anticipé (octets) | 10 / 10 | 0 / 1 844 | 0 | 1 844 | -1 844 | — | — | — |
| Accueil → Paco · erreurs | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Première réponse écrite simulée · total transféré (octets) | 10 / 10 | 2 871 / 3 818 | 2 871 | 3 818 | -947 | -33 | — | — |
| Première réponse écrite simulée · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · requêtes | 10 / 10 | 5 / 3 | 5 | 3 | 2 | 40 | — | — |
| Première réponse écrite simulée · tâches longues | 10 / 10 | 2 / 1 | 3 | 2 | 1 | 33,3 | — | — |
| Première réponse écrite simulée · temps bloquant (ms) | 10 / 10 | 273 / 79,5 | 338 | 120 | 218 | 64,5 | — | — |
| Première réponse écrite simulée · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · erreurs | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Audio simulé disponible · total transféré (octets) | 10 / 10 | 518 / 518 | 518 | 518 | 0 | 0 | — | — |
| Audio simulé disponible · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · requêtes | 10 / 10 | 1 / 1 | 1 | 1 | 0 | 0 | — | — |
| Audio simulé disponible · tâches longues | 10 / 10 | 2,5 / 1 | 3 | 3 | 0 | 0 | — | — |
| Audio simulé disponible · temps bloquant (ms) | 10 / 10 | 146 / 25,5 | 168 | 67 | 101 | 60,1 | — | — |
| Audio simulé disponible · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · total transféré (octets) | 10 / 10 | 14 391 / 1 821 | 16 093 | 1 821 | 14 272 | 88,7 | — | — |
| Paco → Progression · JavaScript (octets) | 10 / 10 | 10 443 / 0 | 10 443 | 0 | 10 443 | 100 | — | — |
| Paco → Progression · requêtes | 10 / 10 | 6 / 2 | 6 | 2 | 4 | 66,7 | — | — |
| Paco → Progression · tâches longues | 10 / 10 | 1 / 1 | 2 | 2 | 0 | 0 | — | — |
| Paco → Progression · temps bloquant (ms) | 10 / 10 | 88 / 6,5 | 97 | 97 | 0 | 0 | — | — |
| Paco → Progression · requêtes anticipées | 10 / 10 | 1 / 0 | 1 | 0 | 1 | 100 | — | — |
| Paco → Progression · volume anticipé (octets) | 10 / 10 | 1 702 / 0 | 1 703 | 0 | 1 703 | 100 | — | — |
| Paco → Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · total transféré (octets) | 10 / 10 | 3 806,5 / 3 809 | 3 808 | 3 810 | -2 | -0,1 | — | — |
| Progression → Accueil · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · requêtes | 10 / 10 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Progression → Accueil · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · total transféré (octets) | 10 / 10 | 2 339 / 2 339 | 2 339 | 2 339 | 0 | 0 | — | — |
| Retour arrière · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · requêtes | 10 / 10 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Retour arrière · tâches longues | 10 / 10 | 1 / 0 | 2 | 0 | 2 | 100 | — | — |
| Retour arrière · temps bloquant (ms) | 10 / 10 | 31 / 0 | 78 | 0 | 78 | 100 | — | — |
| Retour arrière · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · TTFB (ms) | 10 / 10 | 30,5 / 40,5 | 38 | 50 | -12 | -31,6 | — | — |
| Rechargement de Progression · FCP (ms) | 10 / 10 | 358 / 354 | 460 | 404 | 56 | 12,2 | — | — |
| Rechargement de Progression · total transféré (octets) | 10 / 10 | 47 856 / 14 548 | 47 858 | 14 549 | 33 309 | 69,6 | — | — |
| Rechargement de Progression · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · requêtes | 10 / 10 | 30 / 25 | 31 | 25 | 6 | 19,4 | — | — |
| Rechargement de Progression · tâches longues | 10 / 10 | 3 / 2,5 | 4 | 3 | 1 | 25 | — | — |
| Rechargement de Progression · temps bloquant (ms) | 10 / 10 | 113 / 107,5 | 128 | 148 | -20 | -15,6 | — | — |
| Rechargement de Progression · requêtes anticipées | 10 / 10 | 7 / 2 | 7 | 2 | 5 | 71,4 | — | — |
| Rechargement de Progression · volume anticipé (octets) | 10 / 10 | 9 472,5 / 2 576 | 9 474 | 2 577 | 6 897 | 72,8 | — | — |
| Rechargement de Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Page publique · délai (ms) | 2 387 – 3 046 | 2 488 – 2 790 |
| Page publique · TTFB (ms) | 96 – 218 | 23 – 45 |
| Page publique · FCP (ms) | 796 – 1 016 | 1 248 – 1 396 |
| Page publique · LCP (ms) | 1 844 – 2 216 | 1 292 – 1 512 |
| Page publique · CLS | 0,00221 – 0,00221 | 0 – 0 |
| Page publique · total transféré (octets) | 1 071 718 – 1 071 719 | 666 353 – 666 353 |
| Page publique · JavaScript (octets) | 174 411 – 174 411 | 175 337 – 175 337 |
| Page publique · requêtes | 33 – 33 | 32 – 32 |
| Page publique · tâches longues | 4 – 7 | 2 – 5 |
| Page publique · temps bloquant (ms) | 542 – 749 | 313 – 487 |
| Page publique · requêtes anticipées | 2 – 2 | 0 – 0 |
| Page publique · volume anticipé (octets) | 2 574 – 2 575 | 0 – 0 |
| Page publique · erreurs | 0 – 0 | 0 – 0 |
| Accueil direct · délai (ms) | 2 624 – 3 032 | 2 418 – 2 725 |
| Accueil direct · TTFB (ms) | 104 – 236 | 123 – 413 |
| Accueil direct · FCP (ms) | 812 – 960 | 964 – 1 244 |
| Accueil direct · LCP (ms) | 2 684 – 3 084 | 2 152 – 2 384 |
| Accueil direct · CLS | 0,0016 – 0,0016 | 0,00203 – 0,00203 |
| Accueil direct · total transféré (octets) | 592 622 – 594 126 | 555 235 – 555 235 |
| Accueil direct · JavaScript (octets) | 216 823 – 216 823 | 217 968 – 217 968 |
| Accueil direct · requêtes | 34 – 34 | 24 – 24 |
| Accueil direct · tâches longues | 5 – 6 | 3 – 4 |
| Accueil direct · temps bloquant (ms) | 601 – 993 | 635 – 740 |
| Accueil direct · requêtes anticipées | 9 – 9 | 0 – 0 |
| Accueil direct · volume anticipé (octets) | 11 368 – 12 872 | 0 – 0 |
| Accueil direct · erreurs | 0 – 0 | 0 – 0 |
| Accueil → Paco · délai (ms) | 944 – 1 129 | 822 – 1 019 |
| Accueil → Paco · total transféré (octets) | 37 679 – 37 784 | 41 038 – 42 366 |
| Accueil → Paco · JavaScript (octets) | 28 484 – 28 484 | 28 677 – 28 677 |
| Accueil → Paco · requêtes | 11 – 11 | 16 – 16 |
| Accueil → Paco · tâches longues | 2 – 4 | 3 – 4 |
| Accueil → Paco · temps bloquant (ms) | 184 – 345 | 132 – 293 |
| Accueil → Paco · requêtes anticipées | 0 – 0 | 2 – 2 |
| Accueil → Paco · volume anticipé (octets) | 0 – 0 | 1 844 – 1 844 |
| Accueil → Paco · erreurs | 2 – 2 | 0 – 0 |
| Première réponse écrite simulée · délai (ms) | 565 – 709 | 356 – 490 |
| Première réponse écrite simulée · total transféré (octets) | 1 568 – 2 871 | 3 818 – 3 818 |
| Première réponse écrite simulée · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · requêtes | 5 – 5 | 3 – 3 |
| Première réponse écrite simulée · tâches longues | 2 – 3 | 1 – 2 |
| Première réponse écrite simulée · temps bloquant (ms) | 213 – 338 | 57 – 120 |
| Première réponse écrite simulée · requêtes anticipées | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · erreurs | 2 – 2 | 0 – 0 |
| Audio simulé disponible · délai (ms) | 590 – 711 | 391 – 561 |
| Audio simulé disponible · total transféré (octets) | 518 – 518 | 518 – 518 |
| Audio simulé disponible · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes | 1 – 1 | 1 – 1 |
| Audio simulé disponible · tâches longues | 2 – 3 | 1 – 3 |
| Audio simulé disponible · temps bloquant (ms) | 115 – 168 | 4 – 67 |
| Audio simulé disponible · requêtes anticipées | 0 – 0 | 0 – 0 |
| Audio simulé disponible · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · erreurs | 0 – 0 | 0 – 0 |
| Paco → Progression · délai (ms) | 590 – 690 | 289 – 481 |
| Paco → Progression · total transféré (octets) | 13 966 – 16 093 | 1 821 – 1 821 |
| Paco → Progression · JavaScript (octets) | 10 443 – 10 443 | 0 – 0 |
| Paco → Progression · requêtes | 6 – 6 | 2 – 2 |
| Paco → Progression · tâches longues | 1 – 2 | 0 – 2 |
| Paco → Progression · temps bloquant (ms) | 33 – 97 | 0 – 97 |
| Paco → Progression · requêtes anticipées | 1 – 1 | 0 – 0 |
| Paco → Progression · volume anticipé (octets) | 0 – 1 703 | 0 – 0 |
| Paco → Progression · erreurs | 0 – 0 | 0 – 0 |
| Progression → Accueil · délai (ms) | 331 – 355 | 226 – 391 |
| Progression → Accueil · total transféré (octets) | 1 821 – 3 808 | 3 809 – 3 810 |
| Progression → Accueil · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes | 3 – 3 | 3 – 3 |
| Progression → Accueil · tâches longues | 0 – 0 | 0 – 0 |
| Progression → Accueil · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes anticipées | 0 – 0 | 0 – 0 |
| Progression → Accueil · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · erreurs | 0 – 0 | 0 – 0 |
| Retour arrière · délai (ms) | 318 – 382 | 246 – 315 |
| Retour arrière · total transféré (octets) | 2 339 – 2 339 | 2 339 – 2 339 |
| Retour arrière · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes | 3 – 3 | 3 – 3 |
| Retour arrière · tâches longues | 1 – 2 | 0 – 0 |
| Retour arrière · temps bloquant (ms) | 14 – 78 | 0 – 0 |
| Retour arrière · requêtes anticipées | 0 – 0 | 0 – 0 |
| Retour arrière · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · erreurs | 0 – 0 | 0 – 0 |
| Rechargement de Progression · délai (ms) | 1 159 – 1 437 | 1 060 – 1 160 |
| Rechargement de Progression · TTFB (ms) | 28 – 38 | 27 – 50 |
| Rechargement de Progression · FCP (ms) | 260 – 460 | 344 – 404 |
| Rechargement de Progression · LCP (ms) | 1 104 – 1 400 | 1 048 – 1 156 |
| Rechargement de Progression · CLS | 0,07674 – 0,07708 | 0,07674 – 0,07708 |
| Rechargement de Progression · total transféré (octets) | 47 855 – 47 858 | 14 547 – 14 549 |
| Rechargement de Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Rechargement de Progression · requêtes | 30 – 31 | 25 – 25 |
| Rechargement de Progression · tâches longues | 2 – 4 | 2 – 3 |
| Rechargement de Progression · temps bloquant (ms) | 77 – 128 | 82 – 148 |
| Rechargement de Progression · requêtes anticipées | 7 – 7 | 2 – 2 |
| Rechargement de Progression · volume anticipé (octets) | 9 472 – 9 474 | 2 575 – 2 577 |
| Rechargement de Progression · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · mobile · cache chaud · compte neuf

| Parcours | Échecs / essais avant → après | Erreurs avant → après |
|---|---:|---:|
| Accueil direct | 0/10 → 0/10 | 0 → 0 |
| Accueil → Paco | 0/10 → 0/10 | 20 → 0 |
| Première réponse écrite simulée | 0/10 → 0/10 | 14 → 0 |
| Audio simulé disponible | 0/10 → 0/10 | 3 → 0 |
| Paco → Progression | 0/10 → 0/10 | 0 → 0 |
| Progression → Accueil | 0/10 → 0/10 | 0 → 0 |
| Retour arrière | 0/10 → 0/10 | 0 → 0 |
| Rechargement de Progression | 0/10 → 0/10 | 0 → 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Accueil direct · délai (ms) | 10 / 10 | 929 / 671 | 946 | 752 | 194 | 20,5 | < 800 ms | atteinte |
| Accueil direct · LCP (ms) | 10 / 10 | 988 / 644 | 1 092 | 688 | 404 | 37 | — | — |
| Accueil direct · CLS | 10 / 10 | 0,00116 / 0 | 0,00116 | 0 | 0,00116 | 100 | ≤ 0,10 | atteinte, à répéter |
| Accueil → Paco · délai (ms) | 10 / 10 | 502 / 428 | 550 | 501 | 49 | 8,9 | < 200 et < 500 ms | manquée, Paco manqué |
| Première réponse écrite simulée · délai (ms) | 10 / 10 | 363 / 299,5 | 405 | 346 | 59 | 14,6 | — | — |
| Audio simulé disponible · délai (ms) | 10 / 10 | 366,5 / 370 | 451 | 408 | 43 | 9,5 | — | — |
| Paco → Progression · délai (ms) | 10 / 10 | 373,5 / 162 | 425 | 194 | 231 | 54,4 | < 200 ms | atteinte |
| Progression → Accueil · délai (ms) | 10 / 10 | 333,5 / 213,5 | 356 | 232 | 124 | 34,8 | < 200 ms | manquée |
| Retour arrière · délai (ms) | 10 / 10 | 215,5 / 205 | 281 | 227 | 54 | 19,2 | < 200 ms | manquée |
| Rechargement de Progression · délai (ms) | 10 / 10 | 960 / 819,5 | 1 032 | 877 | 155 | 15 | — | — |
| Rechargement de Progression · LCP (ms) | 10 / 10 | 916 / 800 | 1 000 | 848 | 152 | 15,2 | — | — |
| Rechargement de Progression · CLS | 10 / 10 | 0,00797 / 0,00399 | 0,00797 | 0,00797 | 0 | 0 | ≤ 0,10 | atteinte |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Accueil direct · élément LCP | /monmono/ciel.svg × 10 | /monmono/ciel.svg × 10 |
| Accueil direct · Document (octets, p75) | 5 936 | 6 268 |
| Accueil direct · Fetch (octets, p75) | 12 006 | 0 |
| Accueil direct · Font (octets, p75) | 2 076 | 2 076 |
| Accueil direct · Image (octets, p75) | 1 557 | 1 557 |
| Accueil direct · Other (octets, p75) | 518 | 518 |
| Accueil direct · Script (octets, p75) | 0 | 0 |
| Accueil direct · Stylesheet (octets, p75) | 0 | 0 |
| Rechargement de Progression · élément LCP | P × 10 | P × 10 |
| Rechargement de Progression · Document (octets, p75) | 6 046 | 6 059 |
| Rechargement de Progression · Fetch (octets, p75) | 10 288 | 3 406 |
| Rechargement de Progression · Font (octets, p75) | 2 076 | 2 076 |
| Rechargement de Progression · Image (octets, p75) | 519 | 519 |
| Rechargement de Progression · Other (octets, p75) | 518 | 518 |
| Rechargement de Progression · Script (octets, p75) | 0 | 0 |
| Rechargement de Progression · Stylesheet (octets, p75) | 0 | 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Accueil direct · TTFB (ms) | 10 / 10 | 29 / 26,5 | 32 | 29 | 3 | 9,4 | — | — |
| Accueil direct · FCP (ms) | 10 / 10 | 238 / 236 | 284 | 292 | -8 | -2,8 | — | — |
| Accueil direct · total transféré (octets) | 10 / 10 | 20 406,5 / 10 419 | 22 093 | 10 419 | 11 674 | 52,8 | — | — |
| Accueil direct · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil direct · requêtes | 10 / 10 | 33 / 24 | 33 | 24 | 9 | 27,3 | — | — |
| Accueil direct · tâches longues | 10 / 10 | 1 / 1 | 1 | 1 | 0 | 0 | — | — |
| Accueil direct · temps bloquant (ms) | 10 / 10 | 53,5 / 41 | 65 | 49 | 16 | 24,6 | — | — |
| Accueil direct · requêtes anticipées | 10 / 10 | 8 / 0 | 8 | 0 | 8 | 100 | — | — |
| Accueil direct · volume anticipé (octets) | 10 / 10 | 9 490,5 / 0 | 11 177 | 0 | 11 177 | 100 | — | — |
| Accueil direct · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · total transféré (octets) | 10 / 10 | 5 521 / 7 521,5 | 5 522 | 7 782 | -2 260 | -40,9 | — | — |
| Accueil → Paco · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · requêtes | 10 / 10 | 11 / 14 | 11 | 15 | -4 | -36,4 | — | — |
| Accueil → Paco · tâches longues | 10 / 10 | 0,5 / 1 | 1 | 1 | 0 | 0 | — | — |
| Accueil → Paco · temps bloquant (ms) | 10 / 10 | 0,5 / 7,5 | 13 | 12 | 1 | 7,7 | — | — |
| Accueil → Paco · requêtes anticipées | 10 / 10 | 0 / 2 | 0 | 2 | -2 | — | — | — |
| Accueil → Paco · volume anticipé (octets) | 10 / 10 | 0 / 1 844 | 0 | 1 844 | -1 844 | — | — | — |
| Accueil → Paco · erreurs | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Première réponse écrite simulée · total transféré (octets) | 10 / 10 | 2 864 / 2 655 | 2 864 | 2 655 | 209 | 7,3 | — | — |
| Première réponse écrite simulée · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · requêtes | 10 / 10 | 5 / 3 | 5 | 5 | 0 | 0 | — | — |
| Première réponse écrite simulée · tâches longues | 10 / 10 | 1,5 / 1 | 2 | 1 | 1 | 50 | — | — |
| Première réponse écrite simulée · temps bloquant (ms) | 10 / 10 | 37,5 / 15,5 | 58 | 54 | 4 | 6,9 | — | — |
| Première réponse écrite simulée · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · erreurs | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Audio simulé disponible · total transféré (octets) | 10 / 10 | 518 / 518 | 518 | 518 | 0 | 0 | — | — |
| Audio simulé disponible · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · requêtes | 10 / 10 | 1 / 1 | 1 | 1 | 0 | 0 | — | — |
| Audio simulé disponible · tâches longues | 10 / 10 | 1 / 1 | 2 | 1 | 1 | 50 | — | — |
| Audio simulé disponible · temps bloquant (ms) | 10 / 10 | 17 / 6,5 | 53 | 21 | 32 | 60,4 | — | — |
| Audio simulé disponible · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · erreurs | 10 / 10 | 0 / 0 | 1 | 0 | 1 | 100 | — | — |
| Paco → Progression · total transféré (octets) | 10 / 10 | 3 474 / 1 347 | 3 475 | 1 347 | 2 128 | 61,2 | — | — |
| Paco → Progression · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · requêtes | 10 / 10 | 5 / 2 | 5 | 2 | 3 | 60 | — | — |
| Paco → Progression · tâches longues | 10 / 10 | 0 / 0 | 1 | 0 | 1 | 100 | — | — |
| Paco → Progression · temps bloquant (ms) | 10 / 10 | 0 / 0 | 17 | 0 | 17 | 100 | — | — |
| Paco → Progression · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · total transféré (octets) | 10 / 10 | 3 334,5 / 3 335,5 | 3 335 | 3 336 | -1 | -0 | — | — |
| Progression → Accueil · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · requêtes | 10 / 10 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Progression → Accueil · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · total transféré (octets) | 10 / 10 | 1 865 / 1 606 | 1 865 | 1 865 | 0 | 0 | — | — |
| Retour arrière · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · requêtes | 10 / 10 | 3 / 2,5 | 3 | 3 | 0 | 0 | — | — |
| Retour arrière · tâches longues | 10 / 10 | 0 / 0 | 1 | 0 | 1 | 100 | — | — |
| Retour arrière · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · TTFB (ms) | 10 / 10 | 25,5 / 32 | 35 | 34 | 1 | 2,9 | — | — |
| Rechargement de Progression · FCP (ms) | 10 / 10 | 284 / 306 | 444 | 340 | 104 | 23,4 | — | — |
| Rechargement de Progression · total transféré (octets) | 10 / 10 | 19 447 / 12 577 | 19 447 | 12 578 | 6 869 | 35,3 | — | — |
| Rechargement de Progression · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · requêtes | 10 / 10 | 30 / 25 | 30 | 25 | 5 | 16,7 | — | — |
| Rechargement de Progression · tâches longues | 10 / 10 | 1 / 1 | 2 | 1 | 1 | 50 | — | — |
| Rechargement de Progression · temps bloquant (ms) | 10 / 10 | 69,5 / 95,5 | 98 | 129 | -31 | -31,6 | — | — |
| Rechargement de Progression · requêtes anticipées | 10 / 10 | 7 / 2 | 7 | 2 | 5 | 71,4 | — | — |
| Rechargement de Progression · volume anticipé (octets) | 10 / 10 | 9 458,5 / 2 576 | 9 459 | 2 577 | 6 882 | 72,8 | — | — |
| Rechargement de Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Accueil direct · délai (ms) | 789 – 946 | 632 – 752 |
| Accueil direct · TTFB (ms) | 24 – 32 | 23 – 29 |
| Accueil direct · FCP (ms) | 208 – 284 | 220 – 292 |
| Accueil direct · LCP (ms) | 868 – 1 092 | 616 – 688 |
| Accueil direct · CLS | 0,00116 – 0,00116 | 0 – 0 |
| Accueil direct · total transféré (octets) | 19 686 – 22 093 | 10 419 – 10 419 |
| Accueil direct · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Accueil direct · requêtes | 33 – 33 | 24 – 24 |
| Accueil direct · tâches longues | 1 – 1 | 1 – 1 |
| Accueil direct · temps bloquant (ms) | 45 – 65 | 24 – 49 |
| Accueil direct · requêtes anticipées | 8 – 8 | 0 – 0 |
| Accueil direct · volume anticipé (octets) | 8 770 – 11 177 | 0 – 0 |
| Accueil direct · erreurs | 0 – 0 | 0 – 0 |
| Accueil → Paco · délai (ms) | 449 – 550 | 359 – 501 |
| Accueil → Paco · total transféré (octets) | 5 520 – 5 522 | 7 259 – 7 782 |
| Accueil → Paco · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Accueil → Paco · requêtes | 11 – 11 | 14 – 15 |
| Accueil → Paco · tâches longues | 0 – 1 | 0 – 1 |
| Accueil → Paco · temps bloquant (ms) | 0 – 13 | 0 – 12 |
| Accueil → Paco · requêtes anticipées | 0 – 0 | 2 – 2 |
| Accueil → Paco · volume anticipé (octets) | 0 – 0 | 1 844 – 1 844 |
| Accueil → Paco · erreurs | 2 – 2 | 0 – 0 |
| Première réponse écrite simulée · délai (ms) | 314 – 405 | 286 – 346 |
| Première réponse écrite simulée · total transféré (octets) | 1 083 – 2 864 | 2 655 – 2 655 |
| Première réponse écrite simulée · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · requêtes | 5 – 5 | 3 – 5 |
| Première réponse écrite simulée · tâches longues | 1 – 2 | 1 – 1 |
| Première réponse écrite simulée · temps bloquant (ms) | 33 – 58 | 2 – 54 |
| Première réponse écrite simulée · requêtes anticipées | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · erreurs | 0 – 2 | 0 – 0 |
| Audio simulé disponible · délai (ms) | 341 – 451 | 340 – 408 |
| Audio simulé disponible · total transféré (octets) | 518 – 518 | 518 – 518 |
| Audio simulé disponible · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes | 1 – 1 | 1 – 1 |
| Audio simulé disponible · tâches longues | 0 – 2 | 1 – 1 |
| Audio simulé disponible · temps bloquant (ms) | 0 – 53 | 1 – 21 |
| Audio simulé disponible · requêtes anticipées | 0 – 0 | 0 – 0 |
| Audio simulé disponible · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · erreurs | 0 – 1 | 0 – 0 |
| Paco → Progression · délai (ms) | 352 – 425 | 157 – 194 |
| Paco → Progression · total transféré (octets) | 3 474 – 3 475 | 1 347 – 1 347 |
| Paco → Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Paco → Progression · requêtes | 5 – 5 | 2 – 2 |
| Paco → Progression · tâches longues | 0 – 1 | 0 – 0 |
| Paco → Progression · temps bloquant (ms) | 0 – 17 | 0 – 0 |
| Paco → Progression · requêtes anticipées | 0 – 0 | 0 – 0 |
| Paco → Progression · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Paco → Progression · erreurs | 0 – 0 | 0 – 0 |
| Progression → Accueil · délai (ms) | 321 – 356 | 199 – 232 |
| Progression → Accueil · total transféré (octets) | 3 333 – 3 335 | 1 347 – 3 336 |
| Progression → Accueil · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes | 3 – 3 | 3 – 3 |
| Progression → Accueil · tâches longues | 0 – 0 | 0 – 0 |
| Progression → Accueil · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes anticipées | 0 – 0 | 0 – 0 |
| Progression → Accueil · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · erreurs | 0 – 0 | 0 – 0 |
| Retour arrière · délai (ms) | 201 – 281 | 192 – 227 |
| Retour arrière · total transféré (octets) | 1 347 – 1 865 | 1 347 – 1 865 |
| Retour arrière · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes | 2 – 3 | 2 – 3 |
| Retour arrière · tâches longues | 0 – 1 | 0 – 0 |
| Retour arrière · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes anticipées | 0 – 0 | 0 – 0 |
| Retour arrière · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · erreurs | 0 – 0 | 0 – 0 |
| Rechargement de Progression · délai (ms) | 853 – 1 032 | 760 – 877 |
| Rechargement de Progression · TTFB (ms) | 22 – 35 | 27 – 34 |
| Rechargement de Progression · FCP (ms) | 256 – 444 | 244 – 340 |
| Rechargement de Progression · LCP (ms) | 844 – 1 000 | 740 – 848 |
| Rechargement de Progression · CLS | 0,00797 – 0,00797 | 0 – 0,00797 |
| Rechargement de Progression · total transféré (octets) | 17 760 – 19 447 | 12 577 – 12 578 |
| Rechargement de Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Rechargement de Progression · requêtes | 30 – 30 | 25 – 25 |
| Rechargement de Progression · tâches longues | 1 – 2 | 1 – 1 |
| Rechargement de Progression · temps bloquant (ms) | 61 – 98 | 56 – 129 |
| Rechargement de Progression · requêtes anticipées | 7 – 7 | 2 – 2 |
| Rechargement de Progression · volume anticipé (octets) | 7 772 – 9 459 | 2 576 – 2 577 |
| Rechargement de Progression · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · mobile · cache chaud · invité

| Parcours | Échecs / essais avant → après | Erreurs avant → après |
|---|---:|---:|
| Page publique | 0/10 → 0/10 | 0 → 0 |
| Premier média | 0/10 → 0/10 | 0 → 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · délai (ms) | 10 / 10 | 836 / 840 | 899 | 893 | 6 | 0,7 | — | — |
| Page publique · LCP (ms) | 10 / 10 | 664 / 504 | 768 | 540 | 228 | 29,7 | < 1 500 ms | atteinte |
| Page publique · CLS | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | ≤ 0,10 | atteinte |
| Premier média · délai (ms) | 10 / 10 | 344,5 / 357 | 365 | 379 | -14 | -3,8 | — | — |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Page publique · élément LCP | /monmono/paysage.svg × 10 | /monmono/paysage.svg × 10 |
| Page publique · Document (octets, p75) | 7 347 | 626 |
| Page publique · Fetch (octets, p75) | 3 400 | 817 |
| Page publique · Font (octets, p75) | 2 596 | 2 596 |
| Page publique · Image (octets, p75) | 4 673 | 3 114 |
| Page publique · Other (octets, p75) | 518 | 1 291 |
| Page publique · Script (octets, p75) | 0 | 0 |
| Page publique · Stylesheet (octets, p75) | 0 | 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · TTFB (ms) | 10 / 10 | 28 / 7 | 42 | 10 | 32 | 76,2 | — | — |
| Page publique · FCP (ms) | 10 / 10 | 276 / 332 | 312 | 488 | -176 | -56,4 | — | à répéter |
| Page publique · total transféré (octets) | 10 / 10 | 18 533,5 / 8 444 | 18 534 | 8 444 | 10 090 | 54,4 | — | — |
| Page publique · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Page publique · requêtes | 10 / 10 | 33 / 32 | 33 | 32 | 1 | 3 | — | — |
| Page publique · tâches longues | 10 / 10 | 1 / 1 | 2 | 2 | 0 | 0 | — | — |
| Page publique · temps bloquant (ms) | 10 / 10 | 11,5 / 24 | 59 | 39 | 20 | 33,9 | — | — |
| Page publique · requêtes anticipées | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Page publique · volume anticipé (octets) | 10 / 10 | 2 582,5 / 0 | 2 583 | 0 | 2 583 | 100 | — | — |
| Page publique · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · total transféré (octets) | 10 / 10 | 159 634 / 164 884 | 197 169 | 194 169 | 3 000 | 1,5 | — | — |
| Premier média · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · requêtes | 10 / 10 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Premier média · tâches longues | 10 / 10 | 1 / 1 | 1 | 1 | 0 | 0 | — | — |
| Premier média · temps bloquant (ms) | 10 / 10 | 51 / 40,5 | 54 | 63 | -9 | -16,7 | — | — |
| Premier média · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Page publique · délai (ms) | 723 – 899 | 798 – 893 |
| Page publique · TTFB (ms) | 24 – 42 | 6 – 10 |
| Page publique · FCP (ms) | 248 – 312 | 256 – 488 |
| Page publique · LCP (ms) | 468 – 768 | 432 – 540 |
| Page publique · CLS | 0 – 0 | 0 – 0 |
| Page publique · total transféré (octets) | 18 533 – 18 534 | 8 444 – 8 444 |
| Page publique · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Page publique · requêtes | 33 – 33 | 32 – 32 |
| Page publique · tâches longues | 1 – 2 | 1 – 2 |
| Page publique · temps bloquant (ms) | 5 – 59 | 6 – 39 |
| Page publique · requêtes anticipées | 2 – 2 | 0 – 0 |
| Page publique · volume anticipé (octets) | 2 582 – 2 583 | 0 – 0 |
| Page publique · erreurs | 0 – 0 | 0 – 0 |
| Premier média · délai (ms) | 329 – 365 | 335 – 379 |
| Premier média · total transféré (octets) | 143 134 – 197 169 | 152 134 – 194 169 |
| Premier média · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Premier média · requêtes | 3 – 3 | 3 – 3 |
| Premier média · tâches longues | 1 – 1 | 1 – 1 |
| Premier média · temps bloquant (ms) | 40 – 54 | 32 – 63 |
| Premier média · requêtes anticipées | 0 – 0 | 0 – 0 |
| Premier média · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Premier média · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · mobile · cache chaud · historique volumineux

| Parcours | Échecs / essais avant → après | Erreurs avant → après |
|---|---:|---:|
| Page publique | 0/10 → 0/10 | 0 → 0 |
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
| Page publique · délai (ms) | 10 / 10 | 988,5 / 895 | 1 081 | 1 086 | -5 | -0,5 | — | — |
| Page publique · LCP (ms) | 10 / 10 | 846 / 520 | 1 040 | 596 | 444 | 42,7 | < 1 500 ms | atteinte |
| Page publique · CLS | 10 / 10 | 0 / 0 | 0,00221 | 0 | 0,00221 | 100 | ≤ 0,10 | atteinte |
| Accueil direct · délai (ms) | 10 / 10 | 1 069,5 / 747 | 1 202 | 828 | 374 | 31,1 | < 800 ms | manquée |
| Accueil direct · LCP (ms) | 10 / 10 | 1 116 / 688 | 1 240 | 744 | 496 | 40 | — | — |
| Accueil direct · CLS | 10 / 10 | 0,0016 / 0 | 0,0016 | 0 | 0,0016 | 100 | ≤ 0,10 | atteinte, à répéter |
| Accueil → Paco · délai (ms) | 10 / 10 | 784 / 589,5 | 822 | 719 | 103 | 12,5 | < 200 et < 500 ms | manquée, Paco manqué |
| Première réponse écrite simulée · délai (ms) | 10 / 10 | 578,5 / 400 | 816 | 427 | 389 | 47,7 | — | — |
| Audio simulé disponible · délai (ms) | 10 / 10 | 589 / 447,5 | 662 | 478 | 184 | 27,8 | — | — |
| Paco → Progression · délai (ms) | 10 / 10 | 506,5 / 271 | 570 | 338 | 232 | 40,7 | < 200 ms | manquée |
| Progression → Accueil · délai (ms) | 10 / 10 | 321 / 239,5 | 346 | 291 | 55 | 15,9 | < 200 ms | manquée |
| Retour arrière · délai (ms) | 10 / 10 | 297 / 245 | 308 | 271 | 37 | 12 | < 200 ms | manquée |
| Rechargement de Progression · délai (ms) | 10 / 10 | 1 072 / 1 034 | 1 166 | 1 091 | 75 | 6,4 | — | — |
| Rechargement de Progression · LCP (ms) | 10 / 10 | 1 050 / 1 012 | 1 136 | 1 076 | 60 | 5,3 | — | — |
| Rechargement de Progression · CLS | 10 / 10 | 0,07674 / 0,07674 | 0,07708 | 0,07674 | 0,00034 | 0,4 | ≤ 0,10 | atteinte |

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
| Accueil direct · élément LCP | /monmono/ciel.svg × 10 | /monmono/ciel.svg × 10 |
| Accueil direct · Document (octets, p75) | 33 854 | 8 045 |
| Accueil direct · Fetch (octets, p75) | 14 177 | 0 |
| Accueil direct · Font (octets, p75) | 2 076 | 2 076 |
| Accueil direct · Image (octets, p75) | 1 557 | 1 557 |
| Accueil direct · Other (octets, p75) | 518 | 518 |
| Accueil direct · Script (octets, p75) | 0 | 0 |
| Accueil direct · Stylesheet (octets, p75) | 0 | 0 |
| Rechargement de Progression · élément LCP | P × 10 | P × 10 |
| Rechargement de Progression · Document (octets, p75) | 33 967 | 7 556 |
| Rechargement de Progression · Fetch (octets, p75) | 11 362 | 3 880 |
| Rechargement de Progression · Font (octets, p75) | 2 076 | 2 076 |
| Rechargement de Progression · Image (octets, p75) | 519 | 519 |
| Rechargement de Progression · Other (octets, p75) | 518 | 518 |
| Rechargement de Progression · Script (octets, p75) | 0 | 0 |
| Rechargement de Progression · Stylesheet (octets, p75) | 0 | 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · TTFB (ms) | 10 / 10 | 31,5 / 10 | 34 | 13 | 21 | 61,8 | — | — |
| Page publique · FCP (ms) | 10 / 10 | 248 / 314 | 316 | 432 | -116 | -36,7 | — | à répéter |
| Page publique · total transféré (octets) | 10 / 10 | 19 106 / 8 443 | 19 107 | 8 443 | 10 664 | 55,8 | — | — |
| Page publique · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Page publique · requêtes | 10 / 10 | 33 / 32 | 33 | 32 | 1 | 3 | — | — |
| Page publique · tâches longues | 10 / 10 | 2,5 / 1 | 3 | 2 | 1 | 33,3 | — | — |
| Page publique · temps bloquant (ms) | 10 / 10 | 120 / 43 | 171 | 56 | 115 | 67,3 | — | — |
| Page publique · requêtes anticipées | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Page publique · volume anticipé (octets) | 10 / 10 | 2 574 / 0 | 2 575 | 0 | 2 575 | 100 | — | — |
| Page publique · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil direct · TTFB (ms) | 10 / 10 | 34,5 / 37 | 53 | 52 | 1 | 1,9 | — | — |
| Accueil direct · FCP (ms) | 10 / 10 | 342 / 250 | 432 | 292 | 140 | 32,4 | — | — |
| Accueil direct · total transféré (octets) | 10 / 10 | 51 653,5 / 12 196 | 52 182 | 12 196 | 39 986 | 76,6 | — | — |
| Accueil direct · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil direct · requêtes | 10 / 10 | 35 / 24 | 35 | 24 | 11 | 31,4 | — | — |
| Accueil direct · tâches longues | 10 / 10 | 1 / 2 | 2 | 2 | 0 | 0 | — | — |
| Accueil direct · temps bloquant (ms) | 10 / 10 | 52,5 / 73 | 127 | 91 | 36 | 28,3 | — | — |
| Accueil direct · requêtes anticipées | 10 / 10 | 9 / 0 | 9 | 0 | 9 | 100 | — | — |
| Accueil direct · volume anticipé (octets) | 10 / 10 | 12 053 / 0 | 12 873 | 0 | 12 873 | 100 | — | — |
| Accueil direct · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · total transféré (octets) | 10 / 10 | 6 683 / 11 071,5 | 6 685 | 11 074 | -4 389 | -65,7 | — | — |
| Accueil → Paco · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · requêtes | 10 / 10 | 11 / 16 | 11 | 16 | -5 | -45,5 | — | — |
| Accueil → Paco · tâches longues | 10 / 10 | 2 / 2 | 2 | 3 | -1 | -50 | — | — |
| Accueil → Paco · temps bloquant (ms) | 10 / 10 | 186,5 / 91,5 | 261 | 117 | 144 | 55,2 | — | — |
| Accueil → Paco · requêtes anticipées | 10 / 10 | 0 / 2 | 0 | 2 | -2 | — | — | — |
| Accueil → Paco · volume anticipé (octets) | 10 / 10 | 0 / 1 844 | 0 | 1 844 | -1 844 | — | — | — |
| Accueil → Paco · erreurs | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Première réponse écrite simulée · total transféré (octets) | 10 / 10 | 4 506 / 3 818 | 4 506 | 3 818 | 688 | 15,3 | — | — |
| Première réponse écrite simulée · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · requêtes | 10 / 10 | 5 / 3 | 5 | 3 | 2 | 40 | — | — |
| Première réponse écrite simulée · tâches longues | 10 / 10 | 3 / 2 | 3 | 2 | 1 | 33,3 | — | — |
| Première réponse écrite simulée · temps bloquant (ms) | 10 / 10 | 259,5 / 53 | 458 | 94 | 364 | 79,5 | — | — |
| Première réponse écrite simulée · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · erreurs | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Audio simulé disponible · total transféré (octets) | 10 / 10 | 518 / 518 | 518 | 518 | 0 | 0 | — | — |
| Audio simulé disponible · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · requêtes | 10 / 10 | 1 / 1 | 1 | 1 | 0 | 0 | — | — |
| Audio simulé disponible · tâches longues | 10 / 10 | 2 / 1 | 3 | 2 | 1 | 33,3 | — | — |
| Audio simulé disponible · temps bloquant (ms) | 10 / 10 | 127 / 22 | 207 | 37 | 170 | 82,1 | — | — |
| Audio simulé disponible · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · total transféré (octets) | 10 / 10 | 5 649 / 1 821 | 5 655 | 1 821 | 3 834 | 67,8 | — | — |
| Paco → Progression · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · requêtes | 10 / 10 | 6 / 2 | 6 | 2 | 4 | 66,7 | — | — |
| Paco → Progression · tâches longues | 10 / 10 | 1 / 0,5 | 2 | 1 | 1 | 50 | — | — |
| Paco → Progression · temps bloquant (ms) | 10 / 10 | 29 / 8,5 | 130 | 22 | 108 | 83,1 | — | — |
| Paco → Progression · requêtes anticipées | 10 / 10 | 1 / 0 | 1 | 0 | 1 | 100 | — | — |
| Paco → Progression · volume anticipé (octets) | 10 / 10 | 1 703 / 0 | 1 706 | 0 | 1 706 | 100 | — | — |
| Paco → Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · total transféré (octets) | 10 / 10 | 3 808 / 3 810 | 3 808 | 3 810 | -2 | -0,1 | — | — |
| Progression → Accueil · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · requêtes | 10 / 10 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Progression → Accueil · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · total transféré (octets) | 10 / 10 | 2 339 / 2 339 | 2 339 | 2 339 | 0 | 0 | — | — |
| Retour arrière · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · requêtes | 10 / 10 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Retour arrière · tâches longues | 10 / 10 | 1 / 0 | 1 | 0 | 1 | 100 | — | — |
| Retour arrière · temps bloquant (ms) | 10 / 10 | 14,5 / 0 | 22 | 0 | 22 | 100 | — | — |
| Retour arrière · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · TTFB (ms) | 10 / 10 | 24,5 / 21,5 | 44 | 26 | 18 | 40,9 | — | — |
| Rechargement de Progression · FCP (ms) | 10 / 10 | 268 / 362 | 336 | 416 | -80 | -23,8 | — | à répéter |
| Rechargement de Progression · total transféré (octets) | 10 / 10 | 48 440 / 14 548 | 48 442 | 14 549 | 33 893 | 70 | — | — |
| Rechargement de Progression · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · requêtes | 10 / 10 | 31 / 25 | 31 | 25 | 6 | 19,4 | — | — |
| Rechargement de Progression · tâches longues | 10 / 10 | 2 / 2 | 3 | 3 | 0 | 0 | — | — |
| Rechargement de Progression · temps bloquant (ms) | 10 / 10 | 103 / 69,5 | 193 | 155 | 38 | 19,7 | — | — |
| Rechargement de Progression · requêtes anticipées | 10 / 10 | 7 / 2 | 7 | 2 | 5 | 71,4 | — | — |
| Rechargement de Progression · volume anticipé (octets) | 10 / 10 | 9 474 / 2 576 | 9 475 | 2 577 | 6 898 | 72,8 | — | — |
| Rechargement de Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Page publique · délai (ms) | 858 – 1 081 | 822 – 1 086 |
| Page publique · TTFB (ms) | 31 – 34 | 7 – 13 |
| Page publique · FCP (ms) | 224 – 316 | 260 – 432 |
| Page publique · LCP (ms) | 776 – 1 040 | 444 – 596 |
| Page publique · CLS | 0 – 0,00221 | 0 – 0 |
| Page publique · total transféré (octets) | 18 387 – 19 107 | 8 443 – 8 443 |
| Page publique · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Page publique · requêtes | 33 – 33 | 32 – 32 |
| Page publique · tâches longues | 2 – 3 | 1 – 2 |
| Page publique · temps bloquant (ms) | 65 – 171 | 5 – 56 |
| Page publique · requêtes anticipées | 2 – 2 | 0 – 0 |
| Page publique · volume anticipé (octets) | 1 855 – 2 575 | 0 – 0 |
| Page publique · erreurs | 0 – 0 | 0 – 0 |
| Accueil direct · délai (ms) | 1 012 – 1 202 | 665 – 828 |
| Accueil direct · TTFB (ms) | 27 – 53 | 26 – 52 |
| Accueil direct · FCP (ms) | 280 – 432 | 244 – 292 |
| Accueil direct · LCP (ms) | 1 044 – 1 240 | 660 – 744 |
| Accueil direct · CLS | 0,0016 – 0,0016 | 0 – 0 |
| Accueil direct · total transféré (octets) | 51 069 – 52 182 | 12 196 – 12 196 |
| Accueil direct · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Accueil direct · requêtes | 34 – 35 | 24 – 24 |
| Accueil direct · tâches longues | 1 – 2 | 1 – 2 |
| Accueil direct · temps bloquant (ms) | 44 – 127 | 62 – 91 |
| Accueil direct · requêtes anticipées | 9 – 9 | 0 – 0 |
| Accueil direct · volume anticipé (octets) | 11 181 – 12 873 | 0 – 0 |
| Accueil direct · erreurs | 0 – 0 | 0 – 0 |
| Accueil → Paco · délai (ms) | 717 – 822 | 584 – 719 |
| Accueil → Paco · total transféré (octets) | 6 679 – 6 685 | 10 557 – 11 074 |
| Accueil → Paco · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Accueil → Paco · requêtes | 11 – 11 | 16 – 16 |
| Accueil → Paco · tâches longues | 1 – 2 | 1 – 3 |
| Accueil → Paco · temps bloquant (ms) | 157 – 261 | 54 – 117 |
| Accueil → Paco · requêtes anticipées | 0 – 0 | 2 – 2 |
| Accueil → Paco · volume anticipé (octets) | 0 – 0 | 1 844 – 1 844 |
| Accueil → Paco · erreurs | 2 – 2 | 0 – 0 |
| Première réponse écrite simulée · délai (ms) | 539 – 816 | 380 – 427 |
| Première réponse écrite simulée · total transféré (octets) | 4 501 – 4 506 | 3 818 – 3 818 |
| Première réponse écrite simulée · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · requêtes | 5 – 5 | 3 – 3 |
| Première réponse écrite simulée · tâches longues | 3 – 3 | 1 – 2 |
| Première réponse écrite simulée · temps bloquant (ms) | 205 – 458 | 37 – 94 |
| Première réponse écrite simulée · requêtes anticipées | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · erreurs | 2 – 2 | 0 – 0 |
| Audio simulé disponible · délai (ms) | 446 – 662 | 397 – 478 |
| Audio simulé disponible · total transféré (octets) | 518 – 518 | 518 – 518 |
| Audio simulé disponible · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes | 1 – 1 | 1 – 1 |
| Audio simulé disponible · tâches longues | 1 – 3 | 1 – 2 |
| Audio simulé disponible · temps bloquant (ms) | 47 – 207 | 13 – 37 |
| Audio simulé disponible · requêtes anticipées | 0 – 0 | 0 – 0 |
| Audio simulé disponible · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · erreurs | 0 – 0 | 0 – 0 |
| Paco → Progression · délai (ms) | 424 – 570 | 203 – 338 |
| Paco → Progression · total transféré (octets) | 3 948 – 5 655 | 1 821 – 1 821 |
| Paco → Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Paco → Progression · requêtes | 6 – 6 | 2 – 2 |
| Paco → Progression · tâches longues | 1 – 2 | 0 – 1 |
| Paco → Progression · temps bloquant (ms) | 13 – 130 | 0 – 22 |
| Paco → Progression · requêtes anticipées | 1 – 1 | 0 – 0 |
| Paco → Progression · volume anticipé (octets) | 1 701 – 1 706 | 0 – 0 |
| Paco → Progression · erreurs | 0 – 0 | 0 – 0 |
| Progression → Accueil · délai (ms) | 309 – 346 | 225 – 291 |
| Progression → Accueil · total transféré (octets) | 3 806 – 3 808 | 3 809 – 3 810 |
| Progression → Accueil · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes | 3 – 3 | 3 – 3 |
| Progression → Accueil · tâches longues | 0 – 0 | 0 – 0 |
| Progression → Accueil · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes anticipées | 0 – 0 | 0 – 0 |
| Progression → Accueil · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · erreurs | 0 – 0 | 0 – 0 |
| Retour arrière · délai (ms) | 266 – 308 | 228 – 271 |
| Retour arrière · total transféré (octets) | 2 339 – 2 339 | 1 821 – 2 339 |
| Retour arrière · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes | 3 – 3 | 2 – 3 |
| Retour arrière · tâches longues | 1 – 1 | 0 – 0 |
| Retour arrière · temps bloquant (ms) | 3 – 22 | 0 – 0 |
| Retour arrière · requêtes anticipées | 0 – 0 | 0 – 0 |
| Retour arrière · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · erreurs | 0 – 0 | 0 – 0 |
| Rechargement de Progression · délai (ms) | 1 037 – 1 166 | 814 – 1 091 |
| Rechargement de Progression · TTFB (ms) | 21 – 44 | 18 – 26 |
| Rechargement de Progression · FCP (ms) | 256 – 336 | 264 – 416 |
| Rechargement de Progression · LCP (ms) | 1 012 – 1 136 | 800 – 1 076 |
| Rechargement de Progression · CLS | 0,07674 – 0,07708 | 0 – 0,07674 |
| Rechargement de Progression · total transféré (octets) | 47 722 – 48 442 | 14 548 – 14 549 |
| Rechargement de Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Rechargement de Progression · requêtes | 31 – 31 | 25 – 25 |
| Rechargement de Progression · tâches longues | 2 – 3 | 1 – 3 |
| Rechargement de Progression · temps bloquant (ms) | 69 – 193 | 38 – 155 |
| Rechargement de Progression · requêtes anticipées | 7 – 7 | 2 – 2 |
| Rechargement de Progression · volume anticipé (octets) | 8 754 – 9 475 | 2 576 – 2 577 |
| Rechargement de Progression · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · ordinateur · cache vide · compte neuf

| Parcours | Échecs / essais avant → après | Erreurs avant → après |
|---|---:|---:|
| Accueil direct | 0/10 → 0/10 | 0 → 0 |
| Accueil → Paco | 0/10 → 0/10 | 20 → 0 |
| Première réponse écrite simulée | 0/10 → 0/10 | 16 → 0 |
| Audio simulé disponible | 0/10 → 0/10 | 2 → 0 |
| Paco → Progression | 0/10 → 0/10 | 0 → 0 |
| Progression → Accueil | 0/10 → 0/10 | 0 → 0 |
| Retour arrière | 0/10 → 0/10 | 0 → 0 |
| Rechargement de Progression | 0/10 → 0/10 | 0 → 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Accueil direct · délai (ms) | 10 / 10 | 1 394,5 / 1 234 | 1 548 | 1 439 | 109 | 7 | — | — |
| Accueil direct · LCP (ms) | 10 / 10 | 1 480 / 1 110 | 1 564 | 1 184 | 380 | 24,3 | — | — |
| Accueil direct · CLS | 10 / 10 | 0,00221 / 0,00221 | 0,00221 | 0,00221 | 0 | 0 | — | à répéter |
| Accueil → Paco · délai (ms) | 10 / 10 | 291,5 / 303,5 | 324 | 364 | -40 | -12,3 | — | — |
| Première réponse écrite simulée · délai (ms) | 10 / 10 | 196 / 202 | 200 | 219 | -19 | -9,5 | — | — |
| Audio simulé disponible · délai (ms) | 10 / 10 | 216,5 / 225,5 | 223 | 296 | -73 | -32,7 | — | à répéter |
| Paco → Progression · délai (ms) | 10 / 10 | 185 / 124 | 210 | 142 | 68 | 32,4 | — | — |
| Progression → Accueil · délai (ms) | 10 / 10 | 133,5 / 105,5 | 146 | 122 | 24 | 16,4 | — | — |
| Retour arrière · délai (ms) | 10 / 10 | 118,5 / 128 | 179 | 143 | 36 | 20,1 | — | — |
| Rechargement de Progression · délai (ms) | 10 / 10 | 463,5 / 477 | 519 | 595 | -76 | -14,6 | — | à répéter |
| Rechargement de Progression · LCP (ms) | 10 / 10 | 430 / 446 | 496 | 548 | -52 | -10,5 | — | à répéter |
| Rechargement de Progression · CLS | 10 / 10 | 0,00012 / 0,00012 | 0,00012 | 0,00012 | 0 | 0 | — | — |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Accueil direct · élément LCP | /monmono/ciel.svg × 10 | /monmono/ciel.svg × 10 |
| Accueil direct · Document (octets, p75) | 5 936 | 6 268 |
| Accueil direct · Fetch (octets, p75) | 5 950 | 0 |
| Accueil direct · Font (octets, p75) | 72 080 | 72 080 |
| Accueil direct · Image (octets, p75) | 236 829 | 236 829 |
| Accueil direct · Other (octets, p75) | 886 | 886 |
| Accueil direct · Script (octets, p75) | 216 823 | 217 968 |
| Accueil direct · Stylesheet (octets, p75) | 19 479 | 19 427 |
| Rechargement de Progression · élément LCP | P × 10 | P × 10 |
| Rechargement de Progression · Document (octets, p75) | 6 046 | 6 059 |
| Rechargement de Progression · Fetch (octets, p75) | 7 809 | 3 405 |
| Rechargement de Progression · Font (octets, p75) | 2 076 | 2 076 |
| Rechargement de Progression · Image (octets, p75) | 519 | 519 |
| Rechargement de Progression · Other (octets, p75) | 518 | 518 |
| Rechargement de Progression · Script (octets, p75) | 0 | 0 |
| Rechargement de Progression · Stylesheet (octets, p75) | 0 | 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Accueil direct · TTFB (ms) | 10 / 10 | 117,5 / 120,5 | 135 | 175 | -40 | -29,6 | — | — |
| Accueil direct · FCP (ms) | 10 / 10 | 576 / 482 | 656 | 772 | -116 | -17,7 | — | à répéter |
| Accueil direct · total transféré (octets) | 10 / 10 | 556 620 / 553 458 | 557 983 | 553 458 | 4 525 | 0,8 | — | — |
| Accueil direct · JavaScript (octets) | 10 / 10 | 216 823 / 217 968 | 216 823 | 217 968 | -1 145 | -0,5 | — | — |
| Accueil direct · requêtes | 10 / 10 | 33 / 24 | 33 | 24 | 9 | 27,3 | — | — |
| Accueil direct · tâches longues | 10 / 10 | 2,5 / 2 | 3 | 3 | 0 | 0 | — | — |
| Accueil direct · temps bloquant (ms) | 10 / 10 | 178,5 / 321,5 | 208 | 339 | -131 | -63 | — | à répéter |
| Accueil direct · requêtes anticipées | 10 / 10 | 8 / 0 | 8 | 0 | 8 | 100 | — | — |
| Accueil direct · volume anticipé (octets) | 10 / 10 | 3 758 / 0 | 5 121 | 0 | 5 121 | 100 | — | — |
| Accueil direct · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · total transféré (octets) | 10 / 10 | 36 620 / 49 291 | 36 621 | 49 704 | -13 083 | -35,7 | — | — |
| Accueil → Paco · JavaScript (octets) | 10 / 10 | 28 484 / 39 268 | 28 484 | 39 268 | -10 784 | -37,9 | — | — |
| Accueil → Paco · requêtes | 10 / 10 | 11 / 16 | 11 | 16 | -5 | -45,5 | — | — |
| Accueil → Paco · tâches longues | 10 / 10 | 0 / 0 | 0 | 1 | -1 | — | — | — |
| Accueil → Paco · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · requêtes anticipées | 10 / 10 | 0 / 2 | 0 | 2 | -2 | — | — | — |
| Accueil → Paco · volume anticipé (octets) | 10 / 10 | 0 / 925 | 0 | 1 844 | -1 844 | — | — | — |
| Accueil → Paco · erreurs | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Première réponse écrite simulée · total transféré (octets) | 10 / 10 | 2 864 / 2 655 | 2 869 | 2 655 | 214 | 7,5 | — | — |
| Première réponse écrite simulée · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · requêtes | 10 / 10 | 5 / 3 | 5 | 3 | 2 | 40 | — | — |
| Première réponse écrite simulée · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · erreurs | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Audio simulé disponible · total transféré (octets) | 10 / 10 | 518 / 518 | 518 | 518 | 0 | 0 | — | — |
| Audio simulé disponible · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · requêtes | 10 / 10 | 1 / 1 | 1 | 1 | 0 | 0 | — | — |
| Audio simulé disponible · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · total transféré (octets) | 10 / 10 | 13 917 / 1 347 | 13 919 | 1 347 | 12 572 | 90,3 | — | — |
| Paco → Progression · JavaScript (octets) | 10 / 10 | 10 443 / 0 | 10 443 | 0 | 10 443 | 100 | — | — |
| Paco → Progression · requêtes | 10 / 10 | 5 / 2 | 5 | 2 | 3 | 60 | — | — |
| Paco → Progression · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · total transféré (octets) | 10 / 10 | 2 672 / 2 974 | 3 333 | 3 336 | -3 | -0,1 | — | — |
| Progression → Accueil · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · requêtes | 10 / 10 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Progression → Accueil · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · total transféré (octets) | 10 / 10 | 1 347 / 1 347 | 1 347 | 1 347 | 0 | 0 | — | — |
| Retour arrière · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · requêtes | 10 / 10 | 2 / 2 | 2 | 2 | 0 | 0 | — | — |
| Retour arrière · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · TTFB (ms) | 10 / 10 | 26,5 / 32,5 | 28 | 40 | -12 | -42,9 | — | — |
| Rechargement de Progression · FCP (ms) | 10 / 10 | 162 / 192 | 180 | 248 | -68 | -37,8 | — | à répéter |
| Rechargement de Progression · total transféré (octets) | 10 / 10 | 14 214,5 / 11 760,5 | 16 968 | 12 577 | 4 391 | 25,9 | — | — |
| Rechargement de Progression · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · requêtes | 10 / 10 | 30 / 25 | 30 | 25 | 5 | 16,7 | — | — |
| Rechargement de Progression · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · requêtes anticipées | 10 / 10 | 7 / 2 | 7 | 2 | 5 | 71,4 | — | — |
| Rechargement de Progression · volume anticipé (octets) | 10 / 10 | 4 226,5 / 1 759,5 | 6 980 | 2 576 | 4 404 | 63,1 | — | — |
| Rechargement de Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Accueil direct · délai (ms) | 1 212 – 1 548 | 1 155 – 1 439 |
| Accueil direct · TTFB (ms) | 65 – 135 | 89 – 175 |
| Accueil direct · FCP (ms) | 504 – 656 | 452 – 772 |
| Accueil direct · LCP (ms) | 1 272 – 1 564 | 948 – 1 184 |
| Accueil direct · CLS | 0,00221 – 0,00221 | 0,00221 – 0,00221 |
| Accueil direct · total transféré (octets) | 555 785 – 557 983 | 553 458 – 553 458 |
| Accueil direct · JavaScript (octets) | 216 823 – 216 823 | 217 968 – 217 968 |
| Accueil direct · requêtes | 33 – 33 | 24 – 24 |
| Accueil direct · tâches longues | 2 – 3 | 2 – 3 |
| Accueil direct · temps bloquant (ms) | 160 – 208 | 175 – 339 |
| Accueil direct · requêtes anticipées | 8 – 8 | 0 – 0 |
| Accueil direct · volume anticipé (octets) | 2 923 – 5 121 | 0 – 0 |
| Accueil direct · erreurs | 0 – 0 | 0 – 0 |
| Accueil → Paco · délai (ms) | 262 – 324 | 254 – 364 |
| Accueil → Paco · total transféré (octets) | 36 619 – 36 621 | 48 575 – 49 704 |
| Accueil → Paco · JavaScript (octets) | 28 484 – 28 484 | 39 268 – 39 268 |
| Accueil → Paco · requêtes | 11 – 11 | 16 – 16 |
| Accueil → Paco · tâches longues | 0 – 0 | 0 – 1 |
| Accueil → Paco · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Accueil → Paco · requêtes anticipées | 0 – 0 | 2 – 2 |
| Accueil → Paco · volume anticipé (octets) | 0 – 0 | 207 – 1 844 |
| Accueil → Paco · erreurs | 2 – 2 | 0 – 0 |
| Première réponse écrite simulée · délai (ms) | 193 – 200 | 195 – 219 |
| Première réponse écrite simulée · total transféré (octets) | 2 035 – 2 869 | 2 655 – 2 655 |
| Première réponse écrite simulée · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · requêtes | 5 – 5 | 3 – 3 |
| Première réponse écrite simulée · tâches longues | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · requêtes anticipées | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · erreurs | 2 – 2 | 0 – 0 |
| Audio simulé disponible · délai (ms) | 201 – 223 | 202 – 296 |
| Audio simulé disponible · total transféré (octets) | 518 – 518 | 518 – 518 |
| Audio simulé disponible · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes | 1 – 1 | 1 – 1 |
| Audio simulé disponible · tâches longues | 0 – 0 | 0 – 0 |
| Audio simulé disponible · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes anticipées | 0 – 0 | 0 – 0 |
| Audio simulé disponible · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · erreurs | 0 – 0 | 0 – 0 |
| Paco → Progression · délai (ms) | 179 – 210 | 107 – 142 |
| Paco → Progression · total transféré (octets) | 11 790 – 13 919 | 1 347 – 1 347 |
| Paco → Progression · JavaScript (octets) | 10 443 – 10 443 | 0 – 0 |
| Paco → Progression · requêtes | 5 – 5 | 2 – 2 |
| Paco → Progression · tâches longues | 0 – 0 | 0 – 0 |
| Paco → Progression · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Paco → Progression · requêtes anticipées | 0 – 0 | 0 – 0 |
| Paco → Progression · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Paco → Progression · erreurs | 0 – 0 | 0 – 0 |
| Progression → Accueil · délai (ms) | 123 – 146 | 96 – 122 |
| Progression → Accueil · total transféré (octets) | 1 347 – 3 333 | 2 611 – 3 336 |
| Progression → Accueil · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes | 3 – 3 | 3 – 3 |
| Progression → Accueil · tâches longues | 0 – 0 | 0 – 0 |
| Progression → Accueil · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes anticipées | 0 – 0 | 0 – 0 |
| Progression → Accueil · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · erreurs | 0 – 0 | 0 – 0 |
| Retour arrière · délai (ms) | 96 – 179 | 117 – 143 |
| Retour arrière · total transféré (octets) | 1 347 – 1 347 | 1 347 – 1 347 |
| Retour arrière · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes | 2 – 2 | 2 – 2 |
| Retour arrière · tâches longues | 0 – 0 | 0 – 0 |
| Retour arrière · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes anticipées | 0 – 0 | 0 – 0 |
| Retour arrière · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · erreurs | 0 – 0 | 0 – 0 |
| Rechargement de Progression · délai (ms) | 343 – 519 | 350 – 595 |
| Rechargement de Progression · TTFB (ms) | 23 – 28 | 23 – 40 |
| Rechargement de Progression · FCP (ms) | 104 – 180 | 124 – 248 |
| Rechargement de Progression · LCP (ms) | 316 – 496 | 328 – 548 |
| Rechargement de Progression · CLS | 0,00012 – 0,00012 | 0,00012 – 0,00012 |
| Rechargement de Progression · total transféré (octets) | 12 754 – 16 968 | 11 667 – 12 577 |
| Rechargement de Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Rechargement de Progression · requêtes | 30 – 30 | 25 – 25 |
| Rechargement de Progression · tâches longues | 0 – 0 | 0 – 0 |
| Rechargement de Progression · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Rechargement de Progression · requêtes anticipées | 7 – 7 | 2 – 2 |
| Rechargement de Progression · volume anticipé (octets) | 2 766 – 6 980 | 1 666 – 2 576 |
| Rechargement de Progression · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · ordinateur · cache vide · invité

| Parcours | Échecs / essais avant → après | Erreurs avant → après |
|---|---:|---:|
| Page publique | 0/10 → 1/10 | 0 → 0 |
| Premier média | 0/10 → 1/10 | 0 → 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · délai (ms) | 10 / 9 | 1 555 / 1 351 | 1 798 | 1 440 | 358 | 19,9 | — | — |
| Page publique · LCP (ms) | 10 / 9 | 1 106 / 1 148 | 1 464 | 1 180 | 284 | 19,4 | — | — |
| Page publique · CLS | 10 / 9 | 0,0021 / 0,0021 | 0,0021 | 0,0021 | 0 | 0 | — | à répéter |
| Premier média · délai (ms) | 10 / 9 | 360 / 324 | 430 | 446 | -16 | -3,7 | — | — |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Page publique · élément LCP | /monmono/paco-conseil.webp × 10 | /monmono/paco-conseil.webp × 9 |
| Page publique · Document (octets, p75) | 7 347 | 7 015 |
| Page publique · Fetch (octets, p75) | 2 682 | 817 |
| Page publique · Font (octets, p75) | 138 922 | 138 922 |
| Page publique · Image (octets, p75) | 719 483 | 307 951 |
| Page publique · Other (octets, p75) | 886 | 1 659 |
| Page publique · Script (octets, p75) | 174 411 | 175 337 |
| Page publique · Stylesheet (octets, p75) | 26 697 | 26 685 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · TTFB (ms) | 10 / 9 | 94,5 / 28 | 169 | 35 | 134 | 79,3 | — | — |
| Page publique · FCP (ms) | 10 / 9 | 996 / 848 | 1 212 | 944 | 268 | 22,1 | — | — |
| Page publique · total transféré (octets) | 10 / 9 | 1 069 653,5 / 658 386 | 1 070 428 | 658 386 | 412 042 | 38,5 | — | — |
| Page publique · JavaScript (octets) | 10 / 9 | 174 411 / 175 337 | 174 411 | 175 337 | -926 | -0,5 | — | — |
| Page publique · requêtes | 10 / 9 | 33 / 32 | 33 | 32 | 1 | 3 | — | — |
| Page publique · tâches longues | 10 / 9 | 2 / 2 | 3 | 3 | 0 | 0 | — | — |
| Page publique · temps bloquant (ms) | 10 / 9 | 324,5 / 250 | 383 | 323 | 60 | 15,7 | — | — |
| Page publique · requêtes anticipées | 10 / 9 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Page publique · volume anticipé (octets) | 10 / 9 | 1 090,5 / 0 | 1 865 | 0 | 1 865 | 100 | — | — |
| Page publique · erreurs | 10 / 9 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · total transféré (octets) | 10 / 9 | 2 194 176 / 2 034 142 | 2 635 426 | 2 409 006 | 226 420 | 8,6 | — | — |
| Premier média · JavaScript (octets) | 10 / 9 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · requêtes | 10 / 9 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Premier média · tâches longues | 10 / 9 | 0 / 0 | 1 | 1 | 0 | 0 | — | — |
| Premier média · temps bloquant (ms) | 10 / 9 | 0 / 0 | 4 | 4 | 0 | 0 | — | — |
| Premier média · requêtes anticipées | 10 / 9 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · volume anticipé (octets) | 10 / 9 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · erreurs | 10 / 9 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Page publique · délai (ms) | 1 387 – 1 798 | 1 298 – 1 440 |
| Page publique · TTFB (ms) | 64 – 169 | 27 – 35 |
| Page publique · FCP (ms) | 888 – 1 212 | 752 – 944 |
| Page publique · LCP (ms) | 924 – 1 464 | 1 052 – 1 180 |
| Page publique · CLS | 0,0021 – 0,0021 | 0,0021 – 0,0021 |
| Page publique · total transféré (octets) | 1 069 476 – 1 070 428 | 658 386 – 658 386 |
| Page publique · JavaScript (octets) | 174 411 – 174 411 | 175 337 – 175 337 |
| Page publique · requêtes | 33 – 33 | 32 – 32 |
| Page publique · tâches longues | 1 – 3 | 2 – 3 |
| Page publique · temps bloquant (ms) | 230 – 383 | 162 – 323 |
| Page publique · requêtes anticipées | 2 – 2 | 0 – 0 |
| Page publique · volume anticipé (octets) | 913 – 1 865 | 0 – 0 |
| Page publique · erreurs | 0 – 0 | 0 – 0 |
| Premier média · délai (ms) | 307 – 430 | 263 – 446 |
| Premier média · total transféré (octets) | 1 904 926 – 2 635 426 | 1 710 314 – 2 409 006 |
| Premier média · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Premier média · requêtes | 3 – 3 | 3 – 3 |
| Premier média · tâches longues | 0 – 1 | 0 – 1 |
| Premier média · temps bloquant (ms) | 0 – 4 | 0 – 4 |
| Premier média · requêtes anticipées | 0 – 0 | 0 – 0 |
| Premier média · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Premier média · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · ordinateur · cache vide · historique volumineux

| Parcours | Échecs / essais avant → après | Erreurs avant → après |
|---|---:|---:|
| Page publique | 0/10 → 0/10 | 0 → 0 |
| Accueil direct | 0/10 → 0/10 | 0 → 0 |
| Accueil → Paco | 0/10 → 0/10 | 18 → 0 |
| Première réponse écrite simulée | 0/10 → 0/10 | 18 → 0 |
| Audio simulé disponible | 0/10 → 0/10 | 1 → 0 |
| Paco → Progression | 0/10 → 0/10 | 0 → 0 |
| Progression → Accueil | 0/10 → 0/10 | 0 → 0 |
| Retour arrière | 0/10 → 0/10 | 0 → 0 |
| Rechargement de Progression | 0/10 → 0/10 | 0 → 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · délai (ms) | 10 / 10 | 1 697,5 / 1 431,5 | 1 800 | 1 654 | 146 | 8,1 | — | — |
| Page publique · LCP (ms) | 10 / 10 | 1 310 / 1 120 | 1 456 | 1 236 | 220 | 15,1 | — | — |
| Page publique · CLS | 10 / 10 | 0,0021 / 0,0021 | 0,0021 | 0,0021 | 0 | 0 | — | à répéter |
| Accueil direct · délai (ms) | 10 / 10 | 1 469 / 1 217 | 1 621 | 1 301 | 320 | 19,7 | — | — |
| Accueil direct · LCP (ms) | 10 / 10 | 1 518 / 1 116 | 1 636 | 1 200 | 436 | 26,7 | — | — |
| Accueil direct · CLS | 10 / 10 | 0,00143 / 0,00144 | 0,00143 | 0,00144 | -0,00001 | -0,7 | — | à répéter |
| Accueil → Paco · délai (ms) | 10 / 10 | 358 / 306 | 379 | 389 | -10 | -2,6 | — | — |
| Première réponse écrite simulée · délai (ms) | 10 / 10 | 245,5 / 200 | 258 | 213 | 45 | 17,4 | — | — |
| Audio simulé disponible · délai (ms) | 10 / 10 | 231,5 / 210 | 305 | 225 | 80 | 26,2 | — | — |
| Paco → Progression · délai (ms) | 10 / 10 | 204,5 / 116,5 | 225 | 136 | 89 | 39,6 | — | — |
| Progression → Accueil · délai (ms) | 10 / 10 | 144,5 / 110,5 | 189 | 143 | 46 | 24,3 | — | — |
| Retour arrière · délai (ms) | 10 / 10 | 147,5 / 109 | 182 | 151 | 31 | 17 | — | — |
| Rechargement de Progression · délai (ms) | 10 / 10 | 600 / 568 | 728 | 640 | 88 | 12,1 | — | — |
| Rechargement de Progression · LCP (ms) | 10 / 10 | 588 / 544 | 728 | 640 | 88 | 12,1 | — | — |
| Rechargement de Progression · CLS | 10 / 10 | 0,01333 / 0,01333 | 0,01333 | 0,01333 | 0 | 0 | — | — |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Page publique · élément LCP | /monmono/paco-conseil.webp × 10 | /monmono/paco-conseil.webp × 10 |
| Page publique · Document (octets, p75) | 7 928 | 7 015 |
| Page publique · Fetch (octets, p75) | 3 392 | 817 |
| Page publique · Font (octets, p75) | 138 922 | 138 922 |
| Page publique · Image (octets, p75) | 719 483 | 307 951 |
| Page publique · Other (octets, p75) | 886 | 1 658 |
| Page publique · Script (octets, p75) | 174 411 | 175 337 |
| Page publique · Stylesheet (octets, p75) | 26 697 | 26 685 |
| Accueil direct · élément LCP | /monmono/ciel.svg × 10 | /monmono/ciel.svg × 10 |
| Accueil direct · Document (octets, p75) | 33 854 | 8 045 |
| Accueil direct · Fetch (octets, p75) | 8 256 | 0 |
| Accueil direct · Font (octets, p75) | 72 080 | 72 080 |
| Accueil direct · Image (octets, p75) | 236 829 | 236 829 |
| Accueil direct · Other (octets, p75) | 886 | 886 |
| Accueil direct · Script (octets, p75) | 216 823 | 217 968 |
| Accueil direct · Stylesheet (octets, p75) | 19 479 | 19 427 |
| Rechargement de Progression · élément LCP | P × 10 | P × 10 |
| Rechargement de Progression · Document (octets, p75) | 33 967 | 7 556 |
| Rechargement de Progression · Fetch (octets, p75) | 4 734 | 3 879 |
| Rechargement de Progression · Font (octets, p75) | 2 076 | 2 076 |
| Rechargement de Progression · Image (octets, p75) | 519 | 519 |
| Rechargement de Progression · Other (octets, p75) | 518 | 518 |
| Rechargement de Progression · Script (octets, p75) | 0 | 0 |
| Rechargement de Progression · Stylesheet (octets, p75) | 0 | 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · TTFB (ms) | 10 / 10 | 108 / 26 | 148 | 66 | 82 | 55,4 | — | — |
| Page publique · FCP (ms) | 10 / 10 | 644 / 900 | 928 | 1 032 | -104 | -11,2 | — | à répéter |
| Page publique · total transféré (octets) | 10 / 10 | 1 071 662,5 / 658 385 | 1 071 719 | 658 385 | 413 334 | 38,6 | — | — |
| Page publique · JavaScript (octets) | 10 / 10 | 174 411 / 175 337 | 174 411 | 175 337 | -926 | -0,5 | — | — |
| Page publique · requêtes | 10 / 10 | 33 / 32 | 33 | 32 | 1 | 3 | — | — |
| Page publique · tâches longues | 10 / 10 | 4 / 1,5 | 5 | 2 | 3 | 60 | — | — |
| Page publique · temps bloquant (ms) | 10 / 10 | 446 / 261,5 | 483 | 399 | 84 | 17,4 | — | — |
| Page publique · requêtes anticipées | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Page publique · volume anticipé (octets) | 10 / 10 | 2 573,5 / 0 | 2 575 | 0 | 2 575 | 100 | — | — |
| Page publique · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil direct · TTFB (ms) | 10 / 10 | 98,5 / 121 | 149 | 178 | -29 | -19,5 | — | — |
| Accueil direct · FCP (ms) | 10 / 10 | 510 / 624 | 604 | 720 | -116 | -19,2 | — | à répéter |
| Accueil direct · total transféré (octets) | 10 / 10 | 585 726,5 / 555 235 | 588 207 | 555 235 | 32 972 | 5,6 | — | — |
| Accueil direct · JavaScript (octets) | 10 / 10 | 216 823 / 217 968 | 216 823 | 217 968 | -1 145 | -0,5 | — | — |
| Accueil direct · requêtes | 10 / 10 | 34 / 24 | 34 | 24 | 10 | 29,4 | — | — |
| Accueil direct · tâches longues | 10 / 10 | 2,5 / 2 | 4 | 3 | 1 | 25 | — | — |
| Accueil direct · temps bloquant (ms) | 10 / 10 | 171 / 263,5 | 324 | 283 | 41 | 12,7 | — | — |
| Accueil direct · requêtes anticipées | 10 / 10 | 9 / 0 | 9 | 0 | 9 | 100 | — | — |
| Accueil direct · volume anticipé (octets) | 10 / 10 | 4 182,5 / 0 | 6 953 | 0 | 6 953 | 100 | — | — |
| Accueil direct · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · total transféré (octets) | 10 / 10 | 37 781,5 / 49 850,5 | 37 783 | 51 314 | -13 531 | -35,8 | — | — |
| Accueil → Paco · JavaScript (octets) | 10 / 10 | 28 484 / 39 268 | 28 484 | 39 268 | -10 784 | -37,9 | — | — |
| Accueil → Paco · requêtes | 10 / 10 | 11 / 16 | 11 | 16 | -5 | -45,5 | — | — |
| Accueil → Paco · tâches longues | 10 / 10 | 1 / 0 | 1 | 0 | 1 | 100 | — | — |
| Accueil → Paco · temps bloquant (ms) | 10 / 10 | 7,5 / 0 | 23 | 0 | 23 | 100 | — | — |
| Accueil → Paco · requêtes anticipées | 10 / 10 | 0 / 2 | 0 | 2 | -2 | — | — | — |
| Accueil → Paco · volume anticipé (octets) | 10 / 10 | 0 / 925 | 0 | 925 | -925 | — | — | — |
| Accueil → Paco · erreurs | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Première réponse écrite simulée · total transféré (octets) | 10 / 10 | 4 503,5 / 3 818 | 4 506 | 3 818 | 688 | 15,3 | — | — |
| Première réponse écrite simulée · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · requêtes | 10 / 10 | 5 / 3 | 5 | 3 | 2 | 40 | — | — |
| Première réponse écrite simulée · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · erreurs | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Audio simulé disponible · total transféré (octets) | 10 / 10 | 518 / 518 | 518 | 518 | 0 | 0 | — | — |
| Audio simulé disponible · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · requêtes | 10 / 10 | 1 / 1 | 1 | 1 | 0 | 0 | — | — |
| Audio simulé disponible · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · total transféré (octets) | 10 / 10 | 15 510 / 1 821 | 16 095 | 1 821 | 14 274 | 88,7 | — | — |
| Paco → Progression · JavaScript (octets) | 10 / 10 | 10 443 / 0 | 10 443 | 0 | 10 443 | 100 | — | — |
| Paco → Progression · requêtes | 10 / 10 | 6 / 2 | 6 | 2 | 4 | 66,7 | — | — |
| Paco → Progression · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · requêtes anticipées | 10 / 10 | 1 / 0 | 1 | 0 | 1 | 100 | — | — |
| Paco → Progression · volume anticipé (octets) | 10 / 10 | 1 701 / 0 | 1 703 | 0 | 1 703 | 100 | — | — |
| Paco → Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · total transféré (octets) | 10 / 10 | 3 808 / 3 449,5 | 3 808 | 3 809 | -1 | -0 | — | — |
| Progression → Accueil · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · requêtes | 10 / 10 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Progression → Accueil · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · total transféré (octets) | 10 / 10 | 1 821 / 1 821 | 1 821 | 1 821 | 0 | 0 | — | — |
| Retour arrière · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · requêtes | 10 / 10 | 2 / 2 | 2 | 2 | 0 | 0 | — | — |
| Retour arrière · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · TTFB (ms) | 10 / 10 | 19,5 / 35 | 32 | 37 | -5 | -15,6 | — | — |
| Rechargement de Progression · FCP (ms) | 10 / 10 | 176 / 224 | 184 | 256 | -72 | -39,1 | — | à répéter |
| Rechargement de Progression · total transféré (octets) | 10 / 10 | 41 659 / 14 186 | 41 814 | 14 548 | 27 266 | 65,2 | — | — |
| Rechargement de Progression · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · requêtes | 10 / 10 | 30 / 25 | 30 | 25 | 5 | 16,7 | — | — |
| Rechargement de Progression · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · requêtes anticipées | 10 / 10 | 7 / 2 | 7 | 2 | 5 | 71,4 | — | — |
| Rechargement de Progression · volume anticipé (octets) | 10 / 10 | 3 138 / 2 214 | 3 431 | 2 576 | 855 | 24,9 | — | — |
| Rechargement de Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Page publique · délai (ms) | 1 524 – 1 800 | 1 358 – 1 654 |
| Page publique · TTFB (ms) | 78 – 148 | 21 – 66 |
| Page publique · FCP (ms) | 392 – 928 | 848 – 1 032 |
| Page publique · LCP (ms) | 1 200 – 1 456 | 932 – 1 236 |
| Page publique · CLS | 0,0021 – 0,0021 | 0,0021 – 0,0021 |
| Page publique · total transféré (octets) | 1 070 053 – 1 071 719 | 658 385 – 658 385 |
| Page publique · JavaScript (octets) | 174 411 – 174 411 | 175 337 – 175 337 |
| Page publique · requêtes | 33 – 33 | 32 – 32 |
| Page publique · tâches longues | 3 – 5 | 1 – 2 |
| Page publique · temps bloquant (ms) | 356 – 483 | 136 – 399 |
| Page publique · requêtes anticipées | 2 – 2 | 0 – 0 |
| Page publique · volume anticipé (octets) | 909 – 2 575 | 0 – 0 |
| Page publique · erreurs | 0 – 0 | 0 – 0 |
| Accueil direct · délai (ms) | 1 430 – 1 621 | 1 117 – 1 301 |
| Accueil direct · TTFB (ms) | 80 – 149 | 106 – 178 |
| Accueil direct · FCP (ms) | 392 – 604 | 484 – 720 |
| Accueil direct · LCP (ms) | 1 480 – 1 636 | 980 – 1 200 |
| Accueil direct · CLS | 0,00143 – 0,00143 | 0,00144 – 0,00144 |
| Accueil direct · total transféré (octets) | 584 636 – 588 207 | 555 235 – 555 235 |
| Accueil direct · JavaScript (octets) | 216 823 – 216 823 | 217 968 – 217 968 |
| Accueil direct · requêtes | 34 – 34 | 24 – 24 |
| Accueil direct · tâches longues | 1 – 4 | 2 – 3 |
| Accueil direct · temps bloquant (ms) | 88 – 324 | 190 – 283 |
| Accueil direct · requêtes anticipées | 9 – 9 | 0 – 0 |
| Accueil direct · volume anticipé (octets) | 3 382 – 6 953 | 0 – 0 |
| Accueil direct · erreurs | 0 – 0 | 0 – 0 |
| Accueil → Paco · délai (ms) | 335 – 379 | 251 – 389 |
| Accueil → Paco · total transféré (octets) | 37 680 – 37 783 | 48 735 – 51 314 |
| Accueil → Paco · JavaScript (octets) | 28 484 – 28 484 | 39 268 – 39 268 |
| Accueil → Paco · requêtes | 11 – 11 | 16 – 16 |
| Accueil → Paco · tâches longues | 0 – 1 | 0 – 0 |
| Accueil → Paco · temps bloquant (ms) | 0 – 23 | 0 – 0 |
| Accueil → Paco · requêtes anticipées | 0 – 0 | 2 – 2 |
| Accueil → Paco · volume anticipé (octets) | 0 – 0 | 925 – 925 |
| Accueil → Paco · erreurs | 2 – 2 | 0 – 0 |
| Première réponse écrite simulée · délai (ms) | 228 – 258 | 195 – 213 |
| Première réponse écrite simulée · total transféré (octets) | 4 496 – 4 506 | 3 818 – 3 818 |
| Première réponse écrite simulée · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · requêtes | 5 – 5 | 3 – 3 |
| Première réponse écrite simulée · tâches longues | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · requêtes anticipées | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · erreurs | 2 – 2 | 0 – 0 |
| Audio simulé disponible · délai (ms) | 217 – 305 | 194 – 225 |
| Audio simulé disponible · total transféré (octets) | 518 – 518 | 518 – 518 |
| Audio simulé disponible · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes | 1 – 1 | 1 – 1 |
| Audio simulé disponible · tâches longues | 0 – 0 | 0 – 0 |
| Audio simulé disponible · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes anticipées | 0 – 0 | 0 – 0 |
| Audio simulé disponible · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · erreurs | 0 – 0 | 0 – 0 |
| Paco → Progression · délai (ms) | 162 – 225 | 108 – 136 |
| Paco → Progression · total transféré (octets) | 14 391 – 16 095 | 1 821 – 1 821 |
| Paco → Progression · JavaScript (octets) | 10 443 – 10 443 | 0 – 0 |
| Paco → Progression · requêtes | 6 – 6 | 2 – 2 |
| Paco → Progression · tâches longues | 0 – 0 | 0 – 0 |
| Paco → Progression · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Paco → Progression · requêtes anticipées | 1 – 1 | 0 – 0 |
| Paco → Progression · volume anticipé (octets) | 392 – 1 703 | 0 – 0 |
| Paco → Progression · erreurs | 0 – 0 | 0 – 0 |
| Progression → Accueil · délai (ms) | 116 – 189 | 106 – 143 |
| Progression → Accueil · total transféré (octets) | 1 821 – 3 808 | 1 821 – 3 809 |
| Progression → Accueil · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes | 3 – 3 | 3 – 3 |
| Progression → Accueil · tâches longues | 0 – 0 | 0 – 0 |
| Progression → Accueil · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes anticipées | 0 – 0 | 0 – 0 |
| Progression → Accueil · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · erreurs | 0 – 0 | 0 – 0 |
| Retour arrière · délai (ms) | 111 – 182 | 107 – 151 |
| Retour arrière · total transféré (octets) | 1 821 – 1 821 | 1 821 – 1 821 |
| Retour arrière · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes | 2 – 2 | 2 – 2 |
| Retour arrière · tâches longues | 0 – 0 | 0 – 0 |
| Retour arrière · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes anticipées | 0 – 0 | 0 – 0 |
| Retour arrière · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · erreurs | 0 – 0 | 0 – 0 |
| Rechargement de Progression · délai (ms) | 562 – 728 | 370 – 640 |
| Rechargement de Progression · TTFB (ms) | 18 – 32 | 21 – 37 |
| Rechargement de Progression · FCP (ms) | 136 – 184 | 164 – 256 |
| Rechargement de Progression · LCP (ms) | 568 – 728 | 360 – 640 |
| Rechargement de Progression · CLS | 0,01333 – 0,01333 | 0,01333 – 0,01333 |
| Rechargement de Progression · total transféré (octets) | 41 194 – 41 814 | 13 385 – 14 548 |
| Rechargement de Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Rechargement de Progression · requêtes | 30 – 30 | 25 – 25 |
| Rechargement de Progression · tâches longues | 0 – 0 | 0 – 0 |
| Rechargement de Progression · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Rechargement de Progression · requêtes anticipées | 7 – 7 | 2 – 2 |
| Rechargement de Progression · volume anticipé (octets) | 2 622 – 3 431 | 1 413 – 2 576 |
| Rechargement de Progression · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · ordinateur · cache chaud · compte neuf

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
| Accueil direct · délai (ms) | 10 / 10 | 544 / 293,5 | 691 | 437 | 254 | 36,8 | — | — |
| Accueil direct · LCP (ms) | 10 / 10 | 558 / 290 | 736 | 440 | 296 | 40,2 | — | — |
| Accueil direct · CLS | 10 / 10 | 0,00221 / 0,00221 | 0,00221 | 0,00221 | 0 | 0 | — | à répéter |
| Accueil → Paco · délai (ms) | 10 / 10 | 203 / 203 | 230 | 263 | -33 | -14,3 | — | — |
| Première réponse écrite simulée · délai (ms) | 10 / 10 | 195 / 194 | 209 | 207 | 2 | 1 | — | — |
| Audio simulé disponible · délai (ms) | 10 / 10 | 198 / 198 | 232 | 223 | 9 | 3,9 | — | — |
| Paco → Progression · délai (ms) | 10 / 10 | 143,5 / 105,5 | 178 | 111 | 67 | 37,6 | — | — |
| Progression → Accueil · délai (ms) | 10 / 10 | 137,5 / 107 | 145 | 130 | 15 | 10,3 | — | — |
| Retour arrière · délai (ms) | 10 / 10 | 128,5 / 117,5 | 154 | 142 | 12 | 7,8 | — | — |
| Rechargement de Progression · délai (ms) | 10 / 10 | 537 / 356 | 566 | 586 | -20 | -3,5 | — | — |
| Rechargement de Progression · LCP (ms) | 10 / 10 | 514 / 332 | 548 | 572 | -24 | -4,4 | — | — |
| Rechargement de Progression · CLS | 10 / 10 | 0,00012 / 0,00012 | 0,00012 | 0,00012 | 0 | 0 | — | — |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Accueil direct · élément LCP | /monmono/ciel.svg × 10 | /monmono/ciel.svg × 10 |
| Accueil direct · Document (octets, p75) | 5 936 | 6 268 |
| Accueil direct · Fetch (octets, p75) | 7 683 | 0 |
| Accueil direct · Font (octets, p75) | 2 076 | 2 076 |
| Accueil direct · Image (octets, p75) | 1 557 | 1 557 |
| Accueil direct · Other (octets, p75) | 518 | 518 |
| Accueil direct · Script (octets, p75) | 0 | 0 |
| Accueil direct · Stylesheet (octets, p75) | 0 | 0 |
| Rechargement de Progression · élément LCP | P × 10 | P × 10 |
| Rechargement de Progression · Document (octets, p75) | 6 046 | 6 059 |
| Rechargement de Progression · Fetch (octets, p75) | 7 535 | 2 496 |
| Rechargement de Progression · Font (octets, p75) | 2 076 | 2 076 |
| Rechargement de Progression · Image (octets, p75) | 519 | 519 |
| Rechargement de Progression · Other (octets, p75) | 518 | 518 |
| Rechargement de Progression · Script (octets, p75) | 0 | 0 |
| Rechargement de Progression · Stylesheet (octets, p75) | 0 | 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Accueil direct · TTFB (ms) | 10 / 10 | 27 / 21 | 50 | 32 | 18 | 36 | — | — |
| Accueil direct · FCP (ms) | 10 / 10 | 110 / 160 | 152 | 224 | -72 | -47,4 | — | à répéter |
| Accueil direct · total transféré (octets) | 10 / 10 | 14 680 / 10 419 | 17 770 | 10 419 | 7 351 | 41,4 | — | — |
| Accueil direct · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil direct · requêtes | 10 / 10 | 33 / 24 | 33 | 24 | 9 | 27,3 | — | — |
| Accueil direct · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil direct · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil direct · requêtes anticipées | 10 / 10 | 8 / 0 | 8 | 0 | 8 | 100 | — | — |
| Accueil direct · volume anticipé (octets) | 10 / 10 | 3 764 / 0 | 6 854 | 0 | 6 854 | 100 | — | — |
| Accueil direct · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · total transféré (octets) | 10 / 10 | 5 514,5 / 7 097,5 | 5 519 | 8 185 | -2 666 | -48,3 | — | — |
| Accueil → Paco · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · requêtes | 10 / 10 | 11 / 16 | 11 | 16 | -5 | -45,5 | — | — |
| Accueil → Paco · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · requêtes anticipées | 10 / 10 | 0 / 2 | 0 | 2 | -2 | — | — | — |
| Accueil → Paco · volume anticipé (octets) | 10 / 10 | 0 / 925 | 0 | 1 844 | -1 844 | — | — | — |
| Accueil → Paco · erreurs | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Première réponse écrite simulée · total transféré (octets) | 10 / 10 | 2 864 / 2 655 | 2 864 | 2 655 | 209 | 7,3 | — | — |
| Première réponse écrite simulée · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · requêtes | 10 / 10 | 5 / 3 | 5 | 3 | 2 | 40 | — | — |
| Première réponse écrite simulée · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · erreurs | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Audio simulé disponible · total transféré (octets) | 10 / 10 | 518 / 518 | 518 | 518 | 0 | 0 | — | — |
| Audio simulé disponible · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · requêtes | 10 / 10 | 1 / 1 | 1 | 1 | 0 | 0 | — | — |
| Audio simulé disponible · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · total transféré (octets) | 10 / 10 | 3 115 / 1 347 | 3 475 | 1 347 | 2 128 | 61,2 | — | — |
| Paco → Progression · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · requêtes | 10 / 10 | 5 / 2 | 5 | 2 | 3 | 60 | — | — |
| Paco → Progression · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · total transféré (octets) | 10 / 10 | 1 347 / 2 618 | 2 618 | 3 336 | -718 | -27,4 | — | — |
| Progression → Accueil · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · requêtes | 10 / 10 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Progression → Accueil · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · total transféré (octets) | 10 / 10 | 1 347 / 1 347 | 1 865 | 1 347 | 518 | 27,8 | — | — |
| Retour arrière · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · requêtes | 10 / 10 | 2 / 2 | 3 | 2 | 1 | 33,3 | — | — |
| Retour arrière · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · TTFB (ms) | 10 / 10 | 20,5 / 33 | 29 | 40 | -11 | -37,9 | — | — |
| Rechargement de Progression · FCP (ms) | 10 / 10 | 132 / 150 | 176 | 184 | -8 | -4,5 | — | — |
| Rechargement de Progression · total transféré (octets) | 10 / 10 | 13 534 / 11 667 | 16 694 | 11 668 | 5 026 | 30,1 | — | — |
| Rechargement de Progression · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · requêtes | 10 / 10 | 30 / 25 | 30 | 25 | 5 | 16,7 | — | — |
| Rechargement de Progression · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · requêtes anticipées | 10 / 10 | 7 / 2 | 7 | 2 | 5 | 71,4 | — | — |
| Rechargement de Progression · volume anticipé (octets) | 10 / 10 | 3 546 / 1 666 | 6 706 | 1 667 | 5 039 | 75,1 | — | — |
| Rechargement de Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Accueil direct · délai (ms) | 316 – 691 | 218 – 437 |
| Accueil direct · TTFB (ms) | 19 – 50 | 18 – 32 |
| Accueil direct · FCP (ms) | 96 – 152 | 108 – 224 |
| Accueil direct · LCP (ms) | 340 – 736 | 180 – 440 |
| Accueil direct · CLS | 0,00221 – 0,00221 | 0,00221 – 0,00221 |
| Accueil direct · total transféré (octets) | 13 723 – 17 770 | 10 419 – 10 419 |
| Accueil direct · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Accueil direct · requêtes | 33 – 33 | 24 – 24 |
| Accueil direct · tâches longues | 0 – 0 | 0 – 0 |
| Accueil direct · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Accueil direct · requêtes anticipées | 8 – 8 | 0 – 0 |
| Accueil direct · volume anticipé (octets) | 2 807 – 6 854 | 0 – 0 |
| Accueil direct · erreurs | 0 – 0 | 0 – 0 |
| Accueil → Paco · délai (ms) | 179 – 230 | 187 – 263 |
| Accueil → Paco · total transféré (octets) | 3 276 – 5 519 | 6 855 – 8 185 |
| Accueil → Paco · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Accueil → Paco · requêtes | 11 – 11 | 15 – 16 |
| Accueil → Paco · tâches longues | 0 – 0 | 0 – 0 |
| Accueil → Paco · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Accueil → Paco · requêtes anticipées | 0 – 0 | 2 – 2 |
| Accueil → Paco · volume anticipé (octets) | 0 – 0 | 919 – 1 844 |
| Accueil → Paco · erreurs | 2 – 2 | 0 – 0 |
| Première réponse écrite simulée · délai (ms) | 190 – 209 | 189 – 207 |
| Première réponse écrite simulée · total transféré (octets) | 2 859 – 2 864 | 2 655 – 2 655 |
| Première réponse écrite simulée · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · requêtes | 5 – 5 | 3 – 3 |
| Première réponse écrite simulée · tâches longues | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · requêtes anticipées | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · erreurs | 2 – 2 | 0 – 0 |
| Audio simulé disponible · délai (ms) | 189 – 232 | 185 – 223 |
| Audio simulé disponible · total transféré (octets) | 518 – 518 | 518 – 518 |
| Audio simulé disponible · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes | 1 – 1 | 1 – 1 |
| Audio simulé disponible · tâches longues | 0 – 0 | 0 – 0 |
| Audio simulé disponible · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes anticipées | 0 – 0 | 0 – 0 |
| Audio simulé disponible · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · erreurs | 0 – 0 | 0 – 0 |
| Paco → Progression · délai (ms) | 129 – 178 | 97 – 111 |
| Paco → Progression · total transféré (octets) | 2 303 – 3 475 | 1 347 – 1 347 |
| Paco → Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Paco → Progression · requêtes | 5 – 5 | 2 – 2 |
| Paco → Progression · tâches longues | 0 – 0 | 0 – 0 |
| Paco → Progression · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Paco → Progression · requêtes anticipées | 0 – 0 | 0 – 0 |
| Paco → Progression · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Paco → Progression · erreurs | 0 – 0 | 0 – 0 |
| Progression → Accueil · délai (ms) | 126 – 145 | 97 – 130 |
| Progression → Accueil · total transféré (octets) | 1 347 – 2 618 | 2 614 – 3 336 |
| Progression → Accueil · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes | 3 – 3 | 3 – 3 |
| Progression → Accueil · tâches longues | 0 – 0 | 0 – 0 |
| Progression → Accueil · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes anticipées | 0 – 0 | 0 – 0 |
| Progression → Accueil · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · erreurs | 0 – 0 | 0 – 0 |
| Retour arrière · délai (ms) | 105 – 154 | 109 – 142 |
| Retour arrière · total transféré (octets) | 1 347 – 1 865 | 1 347 – 1 347 |
| Retour arrière · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes | 2 – 3 | 2 – 2 |
| Retour arrière · tâches longues | 0 – 0 | 0 – 0 |
| Retour arrière · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes anticipées | 0 – 0 | 0 – 0 |
| Retour arrière · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · erreurs | 0 – 0 | 0 – 0 |
| Rechargement de Progression · délai (ms) | 370 – 566 | 268 – 586 |
| Rechargement de Progression · TTFB (ms) | 18 – 29 | 26 – 40 |
| Rechargement de Progression · FCP (ms) | 128 – 176 | 124 – 184 |
| Rechargement de Progression · LCP (ms) | 348 – 548 | 244 – 572 |
| Rechargement de Progression · CLS | 0,00012 – 0,00012 | 0,00012 – 0,00012 |
| Rechargement de Progression · total transféré (octets) | 12 335 – 16 694 | 11 666 – 11 668 |
| Rechargement de Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Rechargement de Progression · requêtes | 30 – 30 | 25 – 25 |
| Rechargement de Progression · tâches longues | 0 – 0 | 0 – 0 |
| Rechargement de Progression · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Rechargement de Progression · requêtes anticipées | 7 – 7 | 2 – 2 |
| Rechargement de Progression · volume anticipé (octets) | 2 347 – 6 706 | 1 665 – 1 667 |
| Rechargement de Progression · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · ordinateur · cache chaud · invité

| Parcours | Échecs / essais avant → après | Erreurs avant → après |
|---|---:|---:|
| Page publique | 0/10 → 1/10 | 0 → 0 |
| Premier média | 0/10 → 1/10 | 0 → 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · délai (ms) | 10 / 9 | 439 / 390 | 496 | 475 | 21 | 4,2 | — | — |
| Page publique · LCP (ms) | 10 / 9 | 290 / 344 | 348 | 392 | -44 | -12,6 | — | — |
| Page publique · CLS | 10 / 9 | 0,0021 / 0 | 0,0021 | 0,0021 | 0 | 0 | — | — |
| Premier média · délai (ms) | 10 / 9 | 241 / 265 | 294 | 305 | -11 | -3,7 | — | — |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Page publique · élément LCP | /monmono/paco-conseil.webp × 10 | /monmono/paco-conseil.webp × 9 |
| Page publique · Document (octets, p75) | 7 347 | 626 |
| Page publique · Fetch (octets, p75) | 3 400 | 817 |
| Page publique · Font (octets, p75) | 2 596 | 2 596 |
| Page publique · Image (octets, p75) | 4 673 | 3 114 |
| Page publique · Other (octets, p75) | 518 | 1 291 |
| Page publique · Script (octets, p75) | 0 | 0 |
| Page publique · Stylesheet (octets, p75) | 0 | 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · TTFB (ms) | 10 / 9 | 34 / 8 | 64 | 9 | 55 | 85,9 | — | — |
| Page publique · FCP (ms) | 10 / 9 | 290 / 320 | 348 | 380 | -32 | -9,2 | — | — |
| Page publique · total transféré (octets) | 10 / 9 | 18 532,5 / 8 444 | 18 534 | 8 444 | 10 090 | 54,4 | — | — |
| Page publique · JavaScript (octets) | 10 / 9 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Page publique · requêtes | 10 / 9 | 33 / 32 | 33 | 32 | 1 | 3 | — | — |
| Page publique · tâches longues | 10 / 9 | 0 / 0 | 1 | 1 | 0 | 0 | — | — |
| Page publique · temps bloquant (ms) | 10 / 9 | 0 / 0 | 12 | 30 | -18 | -150 | — | — |
| Page publique · requêtes anticipées | 10 / 9 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Page publique · volume anticipé (octets) | 10 / 9 | 2 581,5 / 0 | 2 583 | 0 | 2 583 | 100 | — | — |
| Page publique · erreurs | 10 / 9 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · total transféré (octets) | 10 / 9 | 1 124 848 / 1 245 746 | 1 345 594 | 1 273 022 | 72 572 | 5,4 | — | — |
| Premier média · JavaScript (octets) | 10 / 9 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · requêtes | 10 / 9 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Premier média · tâches longues | 10 / 9 | 0 / 0 | 1 | 1 | 0 | 0 | — | — |
| Premier média · temps bloquant (ms) | 10 / 9 | 0 / 0 | 6 | 17 | -11 | -183,3 | — | — |
| Premier média · requêtes anticipées | 10 / 9 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · volume anticipé (octets) | 10 / 9 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · erreurs | 10 / 9 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Page publique · délai (ms) | 363 – 496 | 316 – 475 |
| Page publique · TTFB (ms) | 22 – 64 | 7 – 9 |
| Page publique · FCP (ms) | 256 – 348 | 232 – 380 |
| Page publique · LCP (ms) | 256 – 348 | 232 – 392 |
| Page publique · CLS | 0,0021 – 0,0021 | 0 – 0,0021 |
| Page publique · total transféré (octets) | 16 864 – 18 534 | 8 444 – 8 444 |
| Page publique · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Page publique · requêtes | 33 – 33 | 32 – 32 |
| Page publique · tâches longues | 0 – 1 | 0 – 1 |
| Page publique · temps bloquant (ms) | 0 – 12 | 0 – 30 |
| Page publique · requêtes anticipées | 2 – 2 | 0 – 0 |
| Page publique · volume anticipé (octets) | 913 – 2 583 | 0 – 0 |
| Page publique · erreurs | 0 – 0 | 0 – 0 |
| Premier média · délai (ms) | 228 – 294 | 215 – 305 |
| Premier média · total transféré (octets) | 861 170 – 1 345 594 | 1 085 282 – 1 273 022 |
| Premier média · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Premier média · requêtes | 3 – 3 | 3 – 3 |
| Premier média · tâches longues | 0 – 1 | 0 – 1 |
| Premier média · temps bloquant (ms) | 0 – 6 | 0 – 17 |
| Premier média · requêtes anticipées | 0 – 0 | 0 – 0 |
| Premier média · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Premier média · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · ordinateur · cache chaud · historique volumineux

| Parcours | Échecs / essais avant → après | Erreurs avant → après |
|---|---:|---:|
| Page publique | 0/10 → 0/10 | 0 → 0 |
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
| Page publique · délai (ms) | 10 / 10 | 556 / 535,5 | 638 | 638 | 0 | 0 | — | — |
| Page publique · LCP (ms) | 10 / 10 | 418 / 324 | 560 | 436 | 124 | 22,1 | — | — |
| Page publique · CLS | 10 / 10 | 0,0021 / 0,0021 | 0,0021 | 0,0021 | 0 | 0 | — | — |
| Accueil direct · délai (ms) | 10 / 10 | 580 / 445,5 | 646 | 485 | 161 | 24,9 | — | — |
| Accueil direct · LCP (ms) | 10 / 10 | 608 / 444 | 648 | 488 | 160 | 24,7 | — | — |
| Accueil direct · CLS | 10 / 10 | 0,00143 / 0,00144 | 0,00143 | 0,00144 | -0,00001 | -0,7 | — | à répéter |
| Accueil → Paco · délai (ms) | 10 / 10 | 240,5 / 243,5 | 247 | 301 | -54 | -21,9 | — | à répéter |
| Première réponse écrite simulée · délai (ms) | 10 / 10 | 229,5 / 198 | 251 | 212 | 39 | 15,5 | — | — |
| Audio simulé disponible · délai (ms) | 10 / 10 | 267,5 / 192 | 299 | 200 | 99 | 33,1 | — | — |
| Paco → Progression · délai (ms) | 10 / 10 | 155 / 117,5 | 164 | 161 | 3 | 1,8 | — | — |
| Progression → Accueil · délai (ms) | 10 / 10 | 141 / 110,5 | 200 | 116 | 84 | 42 | — | — |
| Retour arrière · délai (ms) | 10 / 10 | 141,5 / 130,5 | 163 | 143 | 20 | 12,3 | — | — |
| Rechargement de Progression · délai (ms) | 10 / 10 | 541,5 / 483 | 614 | 540 | 74 | 12,1 | — | — |
| Rechargement de Progression · LCP (ms) | 10 / 10 | 536 / 476 | 616 | 532 | 84 | 13,6 | — | — |
| Rechargement de Progression · CLS | 10 / 10 | 0,01333 / 0,01333 | 0,01333 | 0,01333 | 0 | 0 | — | — |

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
| Accueil direct · élément LCP | /monmono/ciel.svg × 10 | /monmono/ciel.svg × 10 |
| Accueil direct · Document (octets, p75) | 33 854 | 8 045 |
| Accueil direct · Fetch (octets, p75) | 10 642 | 0 |
| Accueil direct · Font (octets, p75) | 2 076 | 2 076 |
| Accueil direct · Image (octets, p75) | 1 557 | 1 557 |
| Accueil direct · Other (octets, p75) | 518 | 518 |
| Accueil direct · Script (octets, p75) | 0 | 0 |
| Accueil direct · Stylesheet (octets, p75) | 0 | 0 |
| Rechargement de Progression · élément LCP | P × 10 | P × 10 |
| Rechargement de Progression · Document (octets, p75) | 33 967 | 7 556 |
| Rechargement de Progression · Fetch (octets, p75) | 8 186 | 3 879 |
| Rechargement de Progression · Font (octets, p75) | 2 076 | 2 076 |
| Rechargement de Progression · Image (octets, p75) | 519 | 519 |
| Rechargement de Progression · Other (octets, p75) | 518 | 518 |
| Rechargement de Progression · Script (octets, p75) | 0 | 0 |
| Rechargement de Progression · Stylesheet (octets, p75) | 0 | 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · TTFB (ms) | 10 / 10 | 40,5 / 8,5 | 50 | 10 | 40 | 80 | — | — |
| Page publique · FCP (ms) | 10 / 10 | 332 / 324 | 416 | 436 | -20 | -4,8 | — | — |
| Page publique · total transféré (octets) | 10 / 10 | 17 460 / 8 443 | 19 106 | 8 443 | 10 663 | 55,8 | — | — |
| Page publique · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Page publique · requêtes | 10 / 10 | 33 / 32 | 33 | 32 | 1 | 3 | — | — |
| Page publique · tâches longues | 10 / 10 | 1 / 0 | 2 | 2 | 0 | 0 | — | — |
| Page publique · temps bloquant (ms) | 10 / 10 | 40 / 0 | 61 | 58 | 3 | 4,9 | — | — |
| Page publique · requêtes anticipées | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Page publique · volume anticipé (octets) | 10 / 10 | 928 / 0 | 2 574 | 0 | 2 574 | 100 | — | — |
| Page publique · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil direct · TTFB (ms) | 10 / 10 | 27 / 29 | 34 | 32 | 2 | 5,9 | — | — |
| Accueil direct · FCP (ms) | 10 / 10 | 146 / 154 | 168 | 228 | -60 | -35,7 | — | à répéter |
| Accueil direct · total transféré (octets) | 10 / 10 | 44 833 / 12 196 | 48 647 | 12 196 | 36 451 | 74,9 | — | — |
| Accueil direct · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil direct · requêtes | 10 / 10 | 34 / 24 | 34 | 24 | 10 | 29,4 | — | — |
| Accueil direct · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil direct · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil direct · requêtes anticipées | 10 / 10 | 9 / 0 | 9 | 0 | 9 | 100 | — | — |
| Accueil direct · volume anticipé (octets) | 10 / 10 | 5 525 / 0 | 9 339 | 0 | 9 339 | 100 | — | — |
| Accueil direct · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · total transféré (octets) | 10 / 10 | 6 680,5 / 9 792,5 | 6 684 | 10 356 | -3 672 | -54,9 | — | — |
| Accueil → Paco · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · requêtes | 10 / 10 | 11 / 16 | 11 | 16 | -5 | -45,5 | — | — |
| Accueil → Paco · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · requêtes anticipées | 10 / 10 | 0 / 2 | 0 | 2 | -2 | — | — | — |
| Accueil → Paco · volume anticipé (octets) | 10 / 10 | 0 / 1 384,5 | 0 | 1 844 | -1 844 | — | — | — |
| Accueil → Paco · erreurs | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Première réponse écrite simulée · total transféré (octets) | 10 / 10 | 4 501 / 3 818 | 4 501 | 3 818 | 683 | 15,2 | — | — |
| Première réponse écrite simulée · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · requêtes | 10 / 10 | 5 / 3 | 5 | 3 | 2 | 40 | — | — |
| Première réponse écrite simulée · tâches longues | 10 / 10 | 0,5 / 0 | 1 | 0 | 1 | 100 | — | — |
| Première réponse écrite simulée · temps bloquant (ms) | 10 / 10 | 0,5 / 0 | 6 | 0 | 6 | 100 | — | — |
| Première réponse écrite simulée · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · erreurs | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Audio simulé disponible · total transféré (octets) | 10 / 10 | 518 / 518 | 518 | 518 | 0 | 0 | — | — |
| Audio simulé disponible · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · requêtes | 10 / 10 | 1 / 1 | 1 | 1 | 0 | 0 | — | — |
| Audio simulé disponible · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · total transféré (octets) | 10 / 10 | 4 640 / 1 821 | 5 652 | 1 821 | 3 831 | 67,8 | — | — |
| Paco → Progression · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · requêtes | 10 / 10 | 6 / 2 | 6 | 2 | 4 | 66,7 | — | — |
| Paco → Progression · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · requêtes anticipées | 10 / 10 | 1 / 0 | 1 | 0 | 1 | 100 | — | — |
| Paco → Progression · volume anticipé (octets) | 10 / 10 | 1 701,5 / 0 | 1 705 | 0 | 1 705 | 100 | — | — |
| Paco → Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · total transféré (octets) | 10 / 10 | 3 449,5 / 2 484,5 | 3 807 | 3 091 | 716 | 18,8 | — | — |
| Progression → Accueil · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · requêtes | 10 / 10 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Progression → Accueil · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · total transféré (octets) | 10 / 10 | 1 821 / 1 821 | 1 821 | 1 821 | 0 | 0 | — | — |
| Retour arrière · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · requêtes | 10 / 10 | 2 / 2 | 2 | 2 | 0 | 0 | — | — |
| Retour arrière · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · TTFB (ms) | 10 / 10 | 17,5 / 25 | 22 | 35 | -13 | -59,1 | — | — |
| Rechargement de Progression · FCP (ms) | 10 / 10 | 134 / 126 | 172 | 172 | 0 | 0 | — | — |
| Rechargement de Progression · total transféré (octets) | 10 / 10 | 43 996,5 / 13 826,5 | 45 266 | 14 548 | 30 718 | 67,9 | — | — |
| Rechargement de Progression · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · requêtes | 10 / 10 | 30 / 25 | 30 | 25 | 5 | 16,7 | — | — |
| Rechargement de Progression · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · requêtes anticipées | 10 / 10 | 7 / 2 | 7 | 2 | 5 | 71,4 | — | — |
| Rechargement de Progression · volume anticipé (octets) | 10 / 10 | 5 613,5 / 1 854,5 | 6 883 | 2 576 | 4 307 | 62,6 | — | — |
| Rechargement de Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Page publique · délai (ms) | 494 – 638 | 429 – 638 |
| Page publique · TTFB (ms) | 26 – 50 | 8 – 10 |
| Page publique · FCP (ms) | 208 – 416 | 284 – 436 |
| Page publique · LCP (ms) | 364 – 560 | 284 – 436 |
| Page publique · CLS | 0,0021 – 0,0021 | 0 – 0,0021 |
| Page publique · total transféré (octets) | 17 441 – 19 106 | 8 443 – 8 443 |
| Page publique · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Page publique · requêtes | 33 – 33 | 32 – 32 |
| Page publique · tâches longues | 1 – 2 | 0 – 2 |
| Page publique · temps bloquant (ms) | 1 – 61 | 0 – 58 |
| Page publique · requêtes anticipées | 2 – 2 | 0 – 0 |
| Page publique · volume anticipé (octets) | 909 – 2 574 | 0 – 0 |
| Page publique · erreurs | 0 – 0 | 0 – 0 |
| Accueil direct · délai (ms) | 544 – 646 | 262 – 485 |
| Accueil direct · TTFB (ms) | 19 – 34 | 18 – 32 |
| Accueil direct · FCP (ms) | 120 – 168 | 112 – 228 |
| Accueil direct · LCP (ms) | 580 – 648 | 228 – 488 |
| Accueil direct · CLS | 0,00143 – 0,00143 | 0,00144 – 0,00144 |
| Accueil direct · total transféré (octets) | 43 201 – 48 647 | 12 196 – 12 196 |
| Accueil direct · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Accueil direct · requêtes | 34 – 34 | 24 – 24 |
| Accueil direct · tâches longues | 0 – 0 | 0 – 0 |
| Accueil direct · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Accueil direct · requêtes anticipées | 9 – 9 | 0 – 0 |
| Accueil direct · volume anticipé (octets) | 3 893 – 9 339 | 0 – 0 |
| Accueil direct · erreurs | 0 – 0 | 0 – 0 |
| Accueil → Paco · délai (ms) | 226 – 247 | 177 – 301 |
| Accueil → Paco · total transféré (octets) | 4 439 – 6 684 | 8 109 – 10 356 |
| Accueil → Paco · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Accueil → Paco · requêtes | 11 – 11 | 16 – 16 |
| Accueil → Paco · tâches longues | 0 – 0 | 0 – 0 |
| Accueil → Paco · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Accueil → Paco · requêtes anticipées | 0 – 0 | 2 – 2 |
| Accueil → Paco · volume anticipé (octets) | 0 – 0 | 925 – 1 844 |
| Accueil → Paco · erreurs | 2 – 2 | 0 – 0 |
| Première réponse écrite simulée · délai (ms) | 213 – 251 | 197 – 212 |
| Première réponse écrite simulée · total transféré (octets) | 4 501 – 4 501 | 3 818 – 3 818 |
| Première réponse écrite simulée · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · requêtes | 5 – 5 | 3 – 3 |
| Première réponse écrite simulée · tâches longues | 0 – 1 | 0 – 0 |
| Première réponse écrite simulée · temps bloquant (ms) | 0 – 6 | 0 – 0 |
| Première réponse écrite simulée · requêtes anticipées | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · erreurs | 2 – 2 | 0 – 0 |
| Audio simulé disponible · délai (ms) | 220 – 299 | 178 – 200 |
| Audio simulé disponible · total transféré (octets) | 518 – 518 | 518 – 518 |
| Audio simulé disponible · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes | 1 – 1 | 1 – 1 |
| Audio simulé disponible · tâches longues | 0 – 0 | 0 – 0 |
| Audio simulé disponible · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes anticipées | 0 – 0 | 0 – 0 |
| Audio simulé disponible · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · erreurs | 0 – 0 | 0 – 0 |
| Paco → Progression · délai (ms) | 143 – 164 | 106 – 161 |
| Paco → Progression · total transféré (octets) | 3 949 – 5 652 | 1 821 – 1 821 |
| Paco → Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Paco → Progression · requêtes | 6 – 6 | 2 – 2 |
| Paco → Progression · tâches longues | 0 – 0 | 0 – 0 |
| Paco → Progression · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Paco → Progression · requêtes anticipées | 1 – 1 | 0 – 0 |
| Paco → Progression · volume anticipé (octets) | 394 – 1 705 | 0 – 0 |
| Paco → Progression · erreurs | 0 – 0 | 0 – 0 |
| Progression → Accueil · délai (ms) | 123 – 200 | 94 – 116 |
| Progression → Accueil · total transféré (octets) | 1 821 – 3 807 | 1 821 – 3 091 |
| Progression → Accueil · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes | 3 – 3 | 3 – 3 |
| Progression → Accueil · tâches longues | 0 – 0 | 0 – 0 |
| Progression → Accueil · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes anticipées | 0 – 0 | 0 – 0 |
| Progression → Accueil · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · erreurs | 0 – 0 | 0 – 0 |
| Retour arrière · délai (ms) | 111 – 163 | 115 – 143 |
| Retour arrière · total transféré (octets) | 1 821 – 1 821 | 1 821 – 1 821 |
| Retour arrière · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes | 2 – 2 | 2 – 2 |
| Retour arrière · tâches longues | 0 – 0 | 0 – 0 |
| Retour arrière · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes anticipées | 0 – 0 | 0 – 0 |
| Retour arrière · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · erreurs | 0 – 0 | 0 – 0 |
| Rechargement de Progression · délai (ms) | 538 – 614 | 319 – 540 |
| Rechargement de Progression · TTFB (ms) | 16 – 22 | 20 – 35 |
| Rechargement de Progression · FCP (ms) | 100 – 172 | 120 – 172 |
| Rechargement de Progression · LCP (ms) | 520 – 616 | 308 – 532 |
| Rechargement de Progression · CLS | 0,01333 – 0,01333 | 0,01333 – 0,01333 |
| Rechargement de Progression · total transféré (octets) | 41 846 – 45 266 | 13 114 – 14 548 |
| Rechargement de Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Rechargement de Progression · requêtes | 30 – 30 | 25 – 25 |
| Rechargement de Progression · tâches longues | 0 – 0 | 0 – 0 |
| Rechargement de Progression · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Rechargement de Progression · requêtes anticipées | 7 – 7 | 2 – 2 |
| Rechargement de Progression · volume anticipé (octets) | 3 463 – 6 883 | 1 142 – 2 576 |
| Rechargement de Progression · erreurs | 0 – 0 | 0 – 0 |

</details>
