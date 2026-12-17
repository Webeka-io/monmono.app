# Comparaison détaillée des parcours

Les p75 de chaque ligne sont indépendants. La médiane est la moyenne des deux valeurs centrales pour un effectif pair. Les quartiles utilisent le rang supérieur (8ᵉ sur 10 pour le p75). Les verdicts utilisent les valeurs sans arrondi.

N compte les valeurs valides de chaque métrique. Les échecs restent dans le bilan des essais. Un gain positif correspond à une baisse du p75. Le pourcentage vaut 100 × (avant − après) / avant et reste indéfini si la référence vaut zéro.

Les objectifs concernent le mobile. Pour Paco à chaud, les deux seuils s’appliquent. Une alerte signale une hausse du p75 de plus de 10 % et 50 ms, une hausse de plus de 10 % du volume initial ou du JavaScript initial, une hausse du CLS (p75 ou maximum), du taux d’échec ou du nombre moyen d’erreurs par essai.

## local · mobile · cache vide · compte neuf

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
| Accueil direct · délai (ms) | 10 / 10 | 1 656,5 / 1 670,5 | 2 009 | 1 775 | 234 | 11,6 | < 800 ms | manquée |
| Accueil direct · LCP (ms) | 10 / 10 | 1 700 / 1 430 | 2 064 | 1 476 | 588 | 28,5 | — | — |
| Accueil direct · CLS | 10 / 10 | 0,00116 / 0,00119 | 0,00116 | 0,00119 | -0,00003 | -2,6 | ≤ 0,10 | atteinte, à répéter |
| Accueil → Paco · délai (ms) | 10 / 10 | 754 / 562,5 | 817 | 578 | 239 | 29,3 | < 500 ms | manquée |
| Première réponse écrite simulée · délai (ms) | 10 / 10 | 372,5 / 334 | 394 | 364 | 30 | 7,6 | — | — |
| Audio simulé disponible · délai (ms) | 10 / 10 | 418 / 390,5 | 539 | 426 | 113 | 21 | — | — |
| Paco → Progression · délai (ms) | 10 / 10 | 441 / 169 | 443 | 179 | 264 | 59,6 | — | — |
| Progression → Accueil · délai (ms) | 10 / 10 | 313 / 216 | 342 | 225 | 117 | 34,2 | — | — |
| Retour arrière · délai (ms) | 10 / 10 | 204,5 / 192,5 | 219 | 234 | -15 | -6,8 | — | — |
| Rechargement de Progression · délai (ms) | 10 / 10 | 803,5 / 827,5 | 885 | 871 | 14 | 1,6 | — | — |
| Rechargement de Progression · LCP (ms) | 10 / 10 | 786 / 814 | 868 | 860 | 8 | 0,9 | — | — |
| Rechargement de Progression · CLS | 10 / 10 | 0,00797 / 0,00399 | 0,00797 | 0,00797 | 0 | 0 | ≤ 0,10 | atteinte, à répéter |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Accueil direct · élément LCP | /monmono/ciel.svg × 10 | /monmono/ciel.svg × 10 |
| Accueil direct · Document (octets, p75) | 5 935 | 6 654 |
| Accueil direct · Fetch (octets, p75) | 12 007 | 0 |
| Accueil direct · Font (octets, p75) | 72 080 | 72 080 |
| Accueil direct · Image (octets, p75) | 236 829 | 236 829 |
| Accueil direct · Other (octets, p75) | 886 | 886 |
| Accueil direct · Script (octets, p75) | 216 823 | 218 155 |
| Accueil direct · Stylesheet (octets, p75) | 19 479 | 19 427 |
| Rechargement de Progression · élément LCP | P × 10 | P × 10 |
| Rechargement de Progression · Document (octets, p75) | 6 045 | 6 059 |
| Rechargement de Progression · Fetch (octets, p75) | 11 219 | 3 407 |
| Rechargement de Progression · Font (octets, p75) | 2 076 | 2 076 |
| Rechargement de Progression · Image (octets, p75) | 519 | 519 |
| Rechargement de Progression · Other (octets, p75) | 518 | 518 |
| Rechargement de Progression · Script (octets, p75) | 0 | 0 |
| Rechargement de Progression · Stylesheet (octets, p75) | 0 | 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Accueil direct · TTFB (ms) | 10 / 10 | 58 / 40 | 82 | 60 | 22 | 26,8 | — | — |
| Accueil direct · FCP (ms) | 10 / 10 | 450 / 462 | 520 | 564 | -44 | -8,5 | — | — |
| Accueil direct · total transféré (octets) | 10 / 10 | 562 352 / 554 031 | 564 039 | 554 031 | 10 008 | 1,8 | — | — |
| Accueil direct · JavaScript (octets) | 10 / 10 | 216 823 / 218 155 | 216 823 | 218 155 | -1 332 | -0,6 | — | — |
| Accueil direct · requêtes | 10 / 10 | 33 / 24 | 33 | 24 | 9 | 27,3 | — | — |
| Accueil direct · tâches longues | 10 / 10 | 2,5 / 3 | 3 | 4 | -1 | -33,3 | — | — |
| Accueil direct · temps bloquant (ms) | 10 / 10 | 398,5 / 487,5 | 559 | 623 | -64 | -11,4 | — | à répéter |
| Accueil direct · requêtes anticipées | 10 / 10 | 8 / 0 | 8 | 0 | 8 | 100 | — | — |
| Accueil direct · volume anticipé (octets) | 10 / 10 | 9 491 / 0 | 11 178 | 0 | 11 178 | 100 | — | — |
| Accueil direct · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · total transféré (octets) | 10 / 10 | 36 619 / 39 813 | 36 622 | 40 521 | -3 899 | -10,6 | — | — |
| Accueil → Paco · JavaScript (octets) | 10 / 10 | 28 484 / 28 706 | 28 484 | 28 706 | -222 | -0,8 | — | — |
| Accueil → Paco · requêtes | 10 / 10 | 11 / 15,5 | 11 | 16 | -5 | -45,5 | — | — |
| Accueil → Paco · tâches longues | 10 / 10 | 2 / 2 | 3 | 2 | 1 | 33,3 | — | — |
| Accueil → Paco · temps bloquant (ms) | 10 / 10 | 58,5 / 36,5 | 160 | 52 | 108 | 67,5 | — | — |
| Accueil → Paco · requêtes anticipées | 10 / 10 | 0 / 2 | 0 | 2 | -2 | — | — | — |
| Accueil → Paco · volume anticipé (octets) | 10 / 10 | 0 / 1 847 | 0 | 1 847 | -1 847 | — | — | — |
| Accueil → Paco · erreurs | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Première réponse écrite simulée · total transféré (octets) | 10 / 10 | 2 869 / 2 655 | 2 869 | 2 655 | 214 | 7,5 | — | — |
| Première réponse écrite simulée · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · requêtes | 10 / 10 | 5 / 3 | 5 | 3 | 2 | 40 | — | — |
| Première réponse écrite simulée · tâches longues | 10 / 10 | 1 / 1 | 2 | 1 | 1 | 50 | — | — |
| Première réponse écrite simulée · temps bloquant (ms) | 10 / 10 | 49 / 36,5 | 74 | 48 | 26 | 35,1 | — | — |
| Première réponse écrite simulée · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · erreurs | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Audio simulé disponible · total transféré (octets) | 10 / 10 | 518 / 518 | 518 | 518 | 0 | 0 | — | — |
| Audio simulé disponible · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · requêtes | 10 / 10 | 1 / 1 | 1 | 1 | 0 | 0 | — | — |
| Audio simulé disponible · tâches longues | 10 / 10 | 1 / 1 | 2 | 1 | 1 | 50 | — | — |
| Audio simulé disponible · temps bloquant (ms) | 10 / 10 | 40 / 14,5 | 44 | 24 | 20 | 45,5 | — | — |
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
| Progression → Accueil · total transféré (octets) | 10 / 10 | 3 333,5 / 3 326 | 3 334 | 3 326 | 8 | 0,2 | — | — |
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
| Rechargement de Progression · TTFB (ms) | 10 / 10 | 23,5 / 22 | 24 | 24 | 0 | 0 | — | — |
| Rechargement de Progression · FCP (ms) | 10 / 10 | 226 / 230 | 244 | 312 | -68 | -27,9 | — | à répéter |
| Rechargement de Progression · total transféré (octets) | 10 / 10 | 19 501 / 12 578 | 20 377 | 12 579 | 7 798 | 38,3 | — | — |
| Rechargement de Progression · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · requêtes | 10 / 10 | 31 / 25 | 31 | 25 | 6 | 19,4 | — | — |
| Rechargement de Progression · tâches longues | 10 / 10 | 1 / 1 | 2 | 1 | 1 | 50 | — | — |
| Rechargement de Progression · temps bloquant (ms) | 10 / 10 | 52,5 / 55,5 | 86 | 68 | 18 | 20,9 | — | — |
| Rechargement de Progression · requêtes anticipées | 10 / 10 | 7 / 2 | 8 | 2 | 6 | 75 | — | — |
| Rechargement de Progression · volume anticipé (octets) | 10 / 10 | 9 458,5 / 2 577 | 10 390 | 2 578 | 7 812 | 75,2 | — | — |
| Rechargement de Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Accueil direct · délai (ms) | 1 573 – 2 009 | 1 600 – 1 775 |
| Accueil direct · TTFB (ms) | 39 – 82 | 28 – 60 |
| Accueil direct · FCP (ms) | 376 – 520 | 388 – 564 |
| Accueil direct · LCP (ms) | 1 664 – 2 064 | 1 264 – 1 476 |
| Accueil direct · CLS | 0,00116 – 0,00116 | 0 – 0,00119 |
| Accueil direct · total transféré (octets) | 562 349 – 564 039 | 554 031 – 554 031 |
| Accueil direct · JavaScript (octets) | 216 823 – 216 823 | 218 155 – 218 155 |
| Accueil direct · requêtes | 33 – 33 | 24 – 24 |
| Accueil direct · tâches longues | 2 – 3 | 3 – 4 |
| Accueil direct · temps bloquant (ms) | 329 – 559 | 446 – 623 |
| Accueil direct · requêtes anticipées | 8 – 8 | 0 – 0 |
| Accueil direct · volume anticipé (octets) | 9 488 – 11 178 | 0 – 0 |
| Accueil direct · erreurs | 0 – 0 | 0 – 0 |
| Accueil → Paco · délai (ms) | 673 – 817 | 504 – 578 |
| Accueil → Paco · total transféré (octets) | 36 617 – 36 622 | 39 108 – 40 521 |
| Accueil → Paco · JavaScript (octets) | 28 484 – 28 484 | 28 706 – 28 706 |
| Accueil → Paco · requêtes | 11 – 11 | 14 – 16 |
| Accueil → Paco · tâches longues | 2 – 3 | 2 – 2 |
| Accueil → Paco · temps bloquant (ms) | 44 – 160 | 14 – 52 |
| Accueil → Paco · requêtes anticipées | 0 – 0 | 2 – 2 |
| Accueil → Paco · volume anticipé (octets) | 0 – 0 | 1 847 – 1 847 |
| Accueil → Paco · erreurs | 2 – 2 | 0 – 0 |
| Première réponse écrite simulée · délai (ms) | 330 – 394 | 294 – 364 |
| Première réponse écrite simulée · total transféré (octets) | 2 864 – 2 869 | 2 655 – 2 655 |
| Première réponse écrite simulée · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · requêtes | 5 – 5 | 3 – 3 |
| Première réponse écrite simulée · tâches longues | 1 – 2 | 1 – 1 |
| Première réponse écrite simulée · temps bloquant (ms) | 36 – 74 | 32 – 48 |
| Première réponse écrite simulée · requêtes anticipées | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · erreurs | 2 – 2 | 0 – 0 |
| Audio simulé disponible · délai (ms) | 343 – 539 | 342 – 426 |
| Audio simulé disponible · total transféré (octets) | 518 – 518 | 518 – 518 |
| Audio simulé disponible · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes | 1 – 1 | 1 – 1 |
| Audio simulé disponible · tâches longues | 0 – 2 | 1 – 1 |
| Audio simulé disponible · temps bloquant (ms) | 0 – 44 | 1 – 24 |
| Audio simulé disponible · requêtes anticipées | 0 – 0 | 0 – 0 |
| Audio simulé disponible · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · erreurs | 0 – 0 | 0 – 0 |
| Paco → Progression · délai (ms) | 421 – 443 | 159 – 179 |
| Paco → Progression · total transféré (octets) | 11 790 – 13 918 | 1 347 – 1 347 |
| Paco → Progression · JavaScript (octets) | 10 443 – 10 443 | 0 – 0 |
| Paco → Progression · requêtes | 5 – 5 | 2 – 2 |
| Paco → Progression · tâches longues | 0 – 0 | 0 – 0 |
| Paco → Progression · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Paco → Progression · requêtes anticipées | 0 – 0 | 0 – 0 |
| Paco → Progression · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Paco → Progression · erreurs | 0 – 0 | 0 – 0 |
| Progression → Accueil · délai (ms) | 307 – 342 | 206 – 225 |
| Progression → Accueil · total transféré (octets) | 1 347 – 3 334 | 3 325 – 3 326 |
| Progression → Accueil · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes | 3 – 3 | 3 – 3 |
| Progression → Accueil · tâches longues | 0 – 0 | 0 – 0 |
| Progression → Accueil · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes anticipées | 0 – 0 | 0 – 0 |
| Progression → Accueil · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · erreurs | 0 – 0 | 0 – 0 |
| Retour arrière · délai (ms) | 192 – 219 | 189 – 234 |
| Retour arrière · total transféré (octets) | 1 865 – 1 865 | 1 865 – 1 865 |
| Retour arrière · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes | 3 – 3 | 3 – 3 |
| Retour arrière · tâches longues | 0 – 0 | 0 – 0 |
| Retour arrière · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes anticipées | 0 – 0 | 0 – 0 |
| Retour arrière · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · erreurs | 0 – 0 | 0 – 0 |
| Rechargement de Progression · délai (ms) | 742 – 885 | 726 – 871 |
| Rechargement de Progression · TTFB (ms) | 17 – 24 | 19 – 24 |
| Rechargement de Progression · FCP (ms) | 224 – 244 | 216 – 312 |
| Rechargement de Progression · LCP (ms) | 736 – 868 | 708 – 860 |
| Rechargement de Progression · CLS | 0 – 0,00797 | 0 – 0,00797 |
| Rechargement de Progression · total transféré (octets) | 17 878 – 20 377 | 12 578 – 12 579 |
| Rechargement de Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Rechargement de Progression · requêtes | 30 – 31 | 25 – 25 |
| Rechargement de Progression · tâches longues | 1 – 2 | 1 – 1 |
| Rechargement de Progression · temps bloquant (ms) | 31 – 86 | 42 – 68 |
| Rechargement de Progression · requêtes anticipées | 7 – 8 | 2 – 2 |
| Rechargement de Progression · volume anticipé (octets) | 7 780 – 10 390 | 2 577 – 2 578 |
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
| Accueil direct · délai (ms) | 10 / 10 | 717,5 / 650 | 789 | 677 | 112 | 14,2 | < 800 ms | atteinte |
| Accueil direct · LCP (ms) | 10 / 10 | 772 / 648 | 856 | 692 | 164 | 19,2 | — | — |
| Accueil direct · CLS | 10 / 10 | 0,00116 / 0 | 0,00116 | 0 | 0,00116 | 100 | ≤ 0,10 | atteinte |
| Accueil → Paco · délai (ms) | 10 / 10 | 439,5 / 334 | 465 | 361 | 104 | 22,4 | < 200 et < 500 ms | manquée, Paco atteint |
| Première réponse écrite simulée · délai (ms) | 10 / 10 | 310,5 / 280 | 390 | 298 | 92 | 23,6 | — | — |
| Audio simulé disponible · délai (ms) | 10 / 10 | 372 / 358,5 | 427 | 408 | 19 | 4,4 | — | — |
| Paco → Progression · délai (ms) | 10 / 10 | 353,5 / 159 | 391 | 213 | 178 | 45,5 | < 200 ms | manquée |
| Progression → Accueil · délai (ms) | 10 / 10 | 311,5 / 226,5 | 341 | 241 | 100 | 29,3 | < 200 ms | manquée |
| Retour arrière · délai (ms) | 10 / 10 | 200 / 205,5 | 207 | 244 | -37 | -17,9 | < 200 ms | manquée |
| Rechargement de Progression · délai (ms) | 10 / 10 | 740,5 / 656,5 | 866 | 843 | 23 | 2,7 | — | — |
| Rechargement de Progression · LCP (ms) | 10 / 10 | 724 / 640 | 808 | 836 | -28 | -3,5 | — | — |
| Rechargement de Progression · CLS | 10 / 10 | 0 / 0 | 0 | 0,00797 | -0,00797 | — | ≤ 0,10 | atteinte, à répéter |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Accueil direct · élément LCP | /monmono/ciel.svg × 10 | /monmono/ciel.svg × 10 |
| Accueil direct · Document (octets, p75) | 5 935 | 6 654 |
| Accueil direct · Fetch (octets, p75) | 12 006 | 0 |
| Accueil direct · Font (octets, p75) | 2 076 | 2 076 |
| Accueil direct · Image (octets, p75) | 1 557 | 1 557 |
| Accueil direct · Other (octets, p75) | 518 | 518 |
| Accueil direct · Script (octets, p75) | 0 | 0 |
| Accueil direct · Stylesheet (octets, p75) | 0 | 0 |
| Rechargement de Progression · élément LCP | P × 10 | P × 10 |
| Rechargement de Progression · Document (octets, p75) | 6 045 | 6 059 |
| Rechargement de Progression · Fetch (octets, p75) | 10 289 | 3 407 |
| Rechargement de Progression · Font (octets, p75) | 2 076 | 2 076 |
| Rechargement de Progression · Image (octets, p75) | 519 | 519 |
| Rechargement de Progression · Other (octets, p75) | 518 | 518 |
| Rechargement de Progression · Script (octets, p75) | 0 | 0 |
| Rechargement de Progression · Stylesheet (octets, p75) | 0 | 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Accueil direct · TTFB (ms) | 10 / 10 | 19 / 22 | 23 | 26 | -3 | -13 | — | — |
| Accueil direct · FCP (ms) | 10 / 10 | 206 / 212 | 264 | 272 | -8 | -3 | — | — |
| Accueil direct · total transféré (octets) | 10 / 10 | 20 416,5 / 10 805 | 22 092 | 10 805 | 11 287 | 51,1 | — | — |
| Accueil direct · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil direct · requêtes | 10 / 10 | 33 / 24 | 33 | 24 | 9 | 27,3 | — | — |
| Accueil direct · tâches longues | 10 / 10 | 1 / 1 | 1 | 1 | 0 | 0 | — | — |
| Accueil direct · temps bloquant (ms) | 10 / 10 | 27 / 30,5 | 50 | 42 | 8 | 16 | — | — |
| Accueil direct · requêtes anticipées | 10 / 10 | 8 / 0 | 8 | 0 | 8 | 100 | — | — |
| Accueil direct · volume anticipé (octets) | 10 / 10 | 9 501,5 / 0 | 11 177 | 0 | 11 177 | 100 | — | — |
| Accueil direct · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · total transféré (octets) | 10 / 10 | 5 520 / 7 785 | 5 522 | 7 786 | -2 264 | -41 | — | — |
| Accueil → Paco · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · requêtes | 10 / 10 | 11 / 14 | 11 | 15 | -4 | -36,4 | — | — |
| Accueil → Paco · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · requêtes anticipées | 10 / 10 | 0 / 2 | 0 | 2 | -2 | — | — | — |
| Accueil → Paco · volume anticipé (octets) | 10 / 10 | 0 / 1 847 | 0 | 1 847 | -1 847 | — | — | — |
| Accueil → Paco · erreurs | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Première réponse écrite simulée · total transféré (octets) | 10 / 10 | 2 869 / 2 655 | 2 869 | 2 655 | 214 | 7,5 | — | — |
| Première réponse écrite simulée · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · requêtes | 10 / 10 | 5 / 3 | 5 | 3 | 2 | 40 | — | — |
| Première réponse écrite simulée · tâches longues | 10 / 10 | 1 / 1 | 1 | 1 | 0 | 0 | — | — |
| Première réponse écrite simulée · temps bloquant (ms) | 10 / 10 | 16 / 17,5 | 35 | 38 | -3 | -8,6 | — | — |
| Première réponse écrite simulée · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · erreurs | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Audio simulé disponible · total transféré (octets) | 10 / 10 | 518 / 518 | 518 | 518 | 0 | 0 | — | — |
| Audio simulé disponible · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · requêtes | 10 / 10 | 1 / 1 | 1 | 1 | 0 | 0 | — | — |
| Audio simulé disponible · tâches longues | 10 / 10 | 1,5 / 1 | 2 | 1 | 1 | 50 | — | — |
| Audio simulé disponible · temps bloquant (ms) | 10 / 10 | 11,5 / 13,5 | 40 | 45 | -5 | -12,5 | — | — |
| Audio simulé disponible · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · total transféré (octets) | 10 / 10 | 3 473,5 / 1 347 | 3 475 | 1 347 | 2 128 | 61,2 | — | — |
| Paco → Progression · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · requêtes | 10 / 10 | 5 / 2 | 5 | 2 | 3 | 60 | — | — |
| Paco → Progression · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · total transféré (octets) | 10 / 10 | 3 333,5 / 3 325,5 | 3 334 | 3 327 | 7 | 0,2 | — | — |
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
| Rechargement de Progression · TTFB (ms) | 10 / 10 | 21 / 19,5 | 23 | 22 | 1 | 4,3 | — | — |
| Rechargement de Progression · FCP (ms) | 10 / 10 | 248 / 248 | 324 | 292 | 32 | 9,9 | — | — |
| Rechargement de Progression · total transféré (octets) | 10 / 10 | 18 707,5 / 12 578 | 19 447 | 12 579 | 6 868 | 35,3 | — | — |
| Rechargement de Progression · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · requêtes | 10 / 10 | 30 / 25 | 31 | 25 | 6 | 19,4 | — | — |
| Rechargement de Progression · tâches longues | 10 / 10 | 1 / 1 | 1 | 1 | 0 | 0 | — | — |
| Rechargement de Progression · temps bloquant (ms) | 10 / 10 | 36,5 / 33,5 | 53 | 56 | -3 | -5,7 | — | — |
| Rechargement de Progression · requêtes anticipées | 10 / 10 | 7 / 2 | 8 | 2 | 6 | 75 | — | — |
| Rechargement de Progression · volume anticipé (octets) | 10 / 10 | 8 720,5 / 2 577 | 9 460 | 2 578 | 6 882 | 72,7 | — | — |
| Rechargement de Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Accueil direct · délai (ms) | 635 – 789 | 616 – 677 |
| Accueil direct · TTFB (ms) | 18 – 23 | 19 – 26 |
| Accueil direct · FCP (ms) | 188 – 264 | 208 – 272 |
| Accueil direct · LCP (ms) | 712 – 856 | 636 – 692 |
| Accueil direct · CLS | 0 – 0,00116 | 0 – 0 |
| Accueil direct · total transféré (octets) | 18 726 – 22 092 | 10 805 – 10 805 |
| Accueil direct · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Accueil direct · requêtes | 33 – 33 | 24 – 24 |
| Accueil direct · tâches longues | 1 – 1 | 1 – 1 |
| Accueil direct · temps bloquant (ms) | 16 – 50 | 27 – 42 |
| Accueil direct · requêtes anticipées | 8 – 8 | 0 – 0 |
| Accueil direct · volume anticipé (octets) | 7 811 – 11 177 | 0 – 0 |
| Accueil direct · erreurs | 0 – 0 | 0 – 0 |
| Accueil → Paco · délai (ms) | 412 – 465 | 321 – 361 |
| Accueil → Paco · total transféré (octets) | 5 418 – 5 522 | 7 784 – 7 786 |
| Accueil → Paco · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Accueil → Paco · requêtes | 11 – 11 | 14 – 15 |
| Accueil → Paco · tâches longues | 0 – 0 | 0 – 0 |
| Accueil → Paco · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Accueil → Paco · requêtes anticipées | 0 – 0 | 2 – 2 |
| Accueil → Paco · volume anticipé (octets) | 0 – 0 | 1 847 – 1 847 |
| Accueil → Paco · erreurs | 2 – 2 | 0 – 0 |
| Première réponse écrite simulée · délai (ms) | 291 – 390 | 262 – 298 |
| Première réponse écrite simulée · total transféré (octets) | 2 869 – 2 869 | 2 655 – 2 655 |
| Première réponse écrite simulée · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · requêtes | 5 – 5 | 3 – 3 |
| Première réponse écrite simulée · tâches longues | 1 – 1 | 1 – 1 |
| Première réponse écrite simulée · temps bloquant (ms) | 13 – 35 | 1 – 38 |
| Première réponse écrite simulée · requêtes anticipées | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · erreurs | 2 – 2 | 0 – 0 |
| Audio simulé disponible · délai (ms) | 327 – 427 | 348 – 408 |
| Audio simulé disponible · total transféré (octets) | 518 – 518 | 518 – 518 |
| Audio simulé disponible · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes | 1 – 1 | 1 – 1 |
| Audio simulé disponible · tâches longues | 1 – 2 | 1 – 1 |
| Audio simulé disponible · temps bloquant (ms) | 3 – 40 | 1 – 45 |
| Audio simulé disponible · requêtes anticipées | 0 – 0 | 0 – 0 |
| Audio simulé disponible · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · erreurs | 0 – 0 | 0 – 0 |
| Paco → Progression · délai (ms) | 326 – 391 | 143 – 213 |
| Paco → Progression · total transféré (octets) | 3 472 – 3 475 | 1 347 – 1 347 |
| Paco → Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Paco → Progression · requêtes | 5 – 5 | 2 – 2 |
| Paco → Progression · tâches longues | 0 – 0 | 0 – 0 |
| Paco → Progression · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Paco → Progression · requêtes anticipées | 0 – 0 | 0 – 0 |
| Paco → Progression · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Paco → Progression · erreurs | 0 – 0 | 0 – 0 |
| Progression → Accueil · délai (ms) | 294 – 341 | 207 – 241 |
| Progression → Accueil · total transféré (octets) | 3 332 – 3 334 | 3 324 – 3 327 |
| Progression → Accueil · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes | 3 – 3 | 3 – 3 |
| Progression → Accueil · tâches longues | 0 – 0 | 0 – 0 |
| Progression → Accueil · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes anticipées | 0 – 0 | 0 – 0 |
| Progression → Accueil · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · erreurs | 0 – 0 | 0 – 0 |
| Retour arrière · délai (ms) | 191 – 207 | 200 – 244 |
| Retour arrière · total transféré (octets) | 1 865 – 1 865 | 1 865 – 1 865 |
| Retour arrière · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes | 3 – 3 | 3 – 3 |
| Retour arrière · tâches longues | 0 – 0 | 0 – 0 |
| Retour arrière · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes anticipées | 0 – 0 | 0 – 0 |
| Retour arrière · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · erreurs | 0 – 0 | 0 – 0 |
| Rechargement de Progression · délai (ms) | 690 – 866 | 622 – 843 |
| Rechargement de Progression · TTFB (ms) | 16 – 23 | 17 – 22 |
| Rechargement de Progression · FCP (ms) | 224 – 324 | 224 – 292 |
| Rechargement de Progression · LCP (ms) | 660 – 808 | 596 – 836 |
| Rechargement de Progression · CLS | 0 – 0 | 0 – 0,00797 |
| Rechargement de Progression · total transféré (octets) | 17 768 – 19 447 | 11 860 – 12 579 |
| Rechargement de Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Rechargement de Progression · requêtes | 30 – 31 | 25 – 25 |
| Rechargement de Progression · tâches longues | 1 – 1 | 1 – 1 |
| Rechargement de Progression · temps bloquant (ms) | 25 – 53 | 28 – 56 |
| Rechargement de Progression · requêtes anticipées | 7 – 8 | 2 – 2 |
| Rechargement de Progression · volume anticipé (octets) | 7 781 – 9 460 | 1 859 – 2 578 |
| Rechargement de Progression · erreurs | 0 – 0 | 0 – 0 |

</details>
