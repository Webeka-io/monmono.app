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
| Accueil direct · délai (ms) | 10 / 10 | 2 442,5 / 2 618,5 | 2 756 | 2 783 | -27 | -1 | < 800 ms | manquée |
| Accueil direct · LCP (ms) | 10 / 10 | 2 462 / 2 304 | 2 816 | 2 456 | 360 | 12,8 | — | — |
| Accueil direct · CLS | 10 / 10 | 0,00116 / 0,00119 | 0,00116 | 0,00119 | -0,00003 | -2,6 | ≤ 0,10 | atteinte, à répéter |
| Accueil → Paco · délai (ms) | 10 / 10 | 864,5 / 691 | 981 | 729 | 252 | 25,7 | < 500 ms | manquée |
| Première réponse écrite simulée · délai (ms) | 10 / 10 | 410 / 347 | 419 | 410 | 9 | 2,1 | — | — |
| Audio simulé disponible · délai (ms) | 10 / 10 | 433,5 / 459 | 557 | 705 | -148 | -26,6 | — | à répéter |
| Paco → Progression · délai (ms) | 10 / 10 | 519,5 / 189,5 | 638 | 232 | 406 | 63,6 | — | — |
| Progression → Accueil · délai (ms) | 10 / 10 | 322 / 274,5 | 340 | 355 | -15 | -4,4 | — | — |
| Retour arrière · délai (ms) | 10 / 10 | 206,5 / 252 | 232 | 308 | -76 | -32,8 | — | à répéter |
| Rechargement de Progression · délai (ms) | 10 / 10 | 1 021,5 / 934 | 1 063 | 1 172 | -109 | -10,3 | — | à répéter |
| Rechargement de Progression · LCP (ms) | 10 / 10 | 994 / 922 | 1 036 | 1 156 | -120 | -11,6 | — | à répéter |
| Rechargement de Progression · CLS | 10 / 10 | 0,00797 / 0,00797 | 0,0083 | 0,00797 | 0,00033 | 4 | ≤ 0,10 | atteinte |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Accueil direct · élément LCP | /monmono/ciel.svg × 10 | /monmono/ciel.svg × 10 |
| Accueil direct · Document (octets, p75) | 5 933 | 6 651 |
| Accueil direct · Fetch (octets, p75) | 12 011 | 0 |
| Accueil direct · Font (octets, p75) | 72 080 | 72 080 |
| Accueil direct · Image (octets, p75) | 236 829 | 236 829 |
| Accueil direct · Other (octets, p75) | 886 | 886 |
| Accueil direct · Script (octets, p75) | 216 823 | 218 094 |
| Accueil direct · Stylesheet (octets, p75) | 19 479 | 19 427 |
| Rechargement de Progression · élément LCP | P × 10 | P × 10 |
| Rechargement de Progression · Document (octets, p75) | 6 046 | 6 058 |
| Rechargement de Progression · Fetch (octets, p75) | 10 286 | 3 404 |
| Rechargement de Progression · Font (octets, p75) | 2 076 | 2 076 |
| Rechargement de Progression · Image (octets, p75) | 519 | 519 |
| Rechargement de Progression · Other (octets, p75) | 518 | 518 |
| Rechargement de Progression · Script (octets, p75) | 0 | 0 |
| Rechargement de Progression · Stylesheet (octets, p75) | 0 | 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Accueil direct · TTFB (ms) | 10 / 10 | 139,5 / 196,5 | 173 | 317 | -144 | -83,2 | — | à répéter |
| Accueil direct · FCP (ms) | 10 / 10 | 908 / 1 020 | 1 020 | 1 180 | -160 | -15,7 | — | à répéter |
| Accueil direct · total transféré (octets) | 10 / 10 | 564 037 / 553 967 | 564 041 | 553 967 | 10 074 | 1,8 | — | — |
| Accueil direct · JavaScript (octets) | 10 / 10 | 216 823 / 218 094 | 216 823 | 218 094 | -1 271 | -0,6 | — | — |
| Accueil direct · requêtes | 10 / 10 | 33 / 24 | 33 | 24 | 9 | 27,3 | — | — |
| Accueil direct · tâches longues | 10 / 10 | 3 / 4,5 | 4 | 5 | -1 | -25 | — | — |
| Accueil direct · temps bloquant (ms) | 10 / 10 | 568 / 834 | 847 | 992 | -145 | -17,1 | — | à répéter |
| Accueil direct · requêtes anticipées | 10 / 10 | 8 / 0 | 8 | 0 | 8 | 100 | — | — |
| Accueil direct · volume anticipé (octets) | 10 / 10 | 11 178 / 0 | 11 182 | 0 | 11 182 | 100 | — | — |
| Accueil direct · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · total transféré (octets) | 10 / 10 | 36 622 / 40 615 | 36 623 | 41 232 | -4 609 | -12,6 | — | — |
| Accueil → Paco · JavaScript (octets) | 10 / 10 | 28 484 / 28 706 | 28 484 | 28 706 | -222 | -0,8 | — | — |
| Accueil → Paco · requêtes | 10 / 10 | 11 / 16 | 11 | 16 | -5 | -45,5 | — | — |
| Accueil → Paco · tâches longues | 10 / 10 | 3 / 2 | 4 | 3 | 1 | 25 | — | — |
| Accueil → Paco · temps bloquant (ms) | 10 / 10 | 111,5 / 50,5 | 231 | 86 | 145 | 62,8 | — | — |
| Accueil → Paco · requêtes anticipées | 10 / 10 | 0 / 2 | 0 | 2 | -2 | — | — | — |
| Accueil → Paco · volume anticipé (octets) | 10 / 10 | 0 / 1 844 | 0 | 1 844 | -1 844 | — | — | — |
| Accueil → Paco · erreurs | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Première réponse écrite simulée · total transféré (octets) | 10 / 10 | 2 870 / 2 656 | 2 870 | 2 656 | 214 | 7,5 | — | — |
| Première réponse écrite simulée · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · requêtes | 10 / 10 | 5 / 3 | 5 | 3 | 2 | 40 | — | — |
| Première réponse écrite simulée · tâches longues | 10 / 10 | 1 / 1 | 1 | 2 | -1 | -100 | — | — |
| Première réponse écrite simulée · temps bloquant (ms) | 10 / 10 | 69,5 / 58,5 | 75 | 74 | 1 | 1,3 | — | — |
| Première réponse écrite simulée · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · erreurs | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Audio simulé disponible · total transféré (octets) | 10 / 10 | 518 / 518 | 518 | 518 | 0 | 0 | — | — |
| Audio simulé disponible · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · requêtes | 10 / 10 | 1 / 1 | 1 | 1 | 0 | 0 | — | — |
| Audio simulé disponible · tâches longues | 10 / 10 | 1 / 1 | 1 | 3 | -2 | -200 | — | — |
| Audio simulé disponible · temps bloquant (ms) | 10 / 10 | 44,5 / 50 | 85 | 124 | -39 | -45,9 | — | — |
| Audio simulé disponible · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · total transféré (octets) | 10 / 10 | 13 918 / 1 347 | 13 918 | 1 347 | 12 571 | 90,3 | — | — |
| Paco → Progression · JavaScript (octets) | 10 / 10 | 10 443 / 0 | 10 443 | 0 | 10 443 | 100 | — | — |
| Paco → Progression · requêtes | 10 / 10 | 5 / 2 | 5 | 2 | 3 | 60 | — | — |
| Paco → Progression · tâches longues | 10 / 10 | 0,5 / 0 | 1 | 0 | 1 | 100 | — | — |
| Paco → Progression · temps bloquant (ms) | 10 / 10 | 11,5 / 0 | 33 | 0 | 33 | 100 | — | — |
| Paco → Progression · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · total transféré (octets) | 10 / 10 | 3 334 / 3 321,5 | 3 335 | 3 323 | 12 | 0,4 | — | — |
| Progression → Accueil · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · requêtes | 10 / 10 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Progression → Accueil · tâches longues | 10 / 10 | 0 / 0,5 | 0 | 1 | -1 | — | — | — |
| Progression → Accueil · temps bloquant (ms) | 10 / 10 | 0 / 1,5 | 0 | 20 | -20 | — | — | — |
| Progression → Accueil · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · total transféré (octets) | 10 / 10 | 1 865 / 1 865 | 1 865 | 1 865 | 0 | 0 | — | — |
| Retour arrière · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · requêtes | 10 / 10 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Retour arrière · tâches longues | 10 / 10 | 0 / 0 | 0 | 1 | -1 | — | — | — |
| Retour arrière · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 11 | -11 | — | — | — |
| Retour arrière · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · TTFB (ms) | 10 / 10 | 25 / 35,5 | 34 | 56 | -22 | -64,7 | — | — |
| Rechargement de Progression · FCP (ms) | 10 / 10 | 248 / 316 | 312 | 444 | -132 | -42,3 | — | à répéter |
| Rechargement de Progression · total transféré (octets) | 10 / 10 | 17 838 / 12 574 | 19 445 | 12 575 | 6 870 | 35,3 | — | — |
| Rechargement de Progression · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · requêtes | 10 / 10 | 30 / 25 | 31 | 25 | 6 | 19,4 | — | — |
| Rechargement de Progression · tâches longues | 10 / 10 | 1,5 / 1 | 2 | 2 | 0 | 0 | — | — |
| Rechargement de Progression · temps bloquant (ms) | 10 / 10 | 102 / 69,5 | 119 | 88 | 31 | 26,1 | — | — |
| Rechargement de Progression · requêtes anticipées | 10 / 10 | 7 / 2 | 7 | 2 | 5 | 71,4 | — | — |
| Rechargement de Progression · volume anticipé (octets) | 10 / 10 | 7 794,5 / 2 574 | 9 457 | 2 575 | 6 882 | 72,8 | — | — |
| Rechargement de Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Accueil direct · délai (ms) | 2 384 – 2 756 | 2 402 – 2 783 |
| Accueil direct · TTFB (ms) | 130 – 173 | 144 – 317 |
| Accueil direct · FCP (ms) | 756 – 1 020 | 908 – 1 180 |
| Accueil direct · LCP (ms) | 2 400 – 2 816 | 2 200 – 2 456 |
| Accueil direct · CLS | 0,00116 – 0,00116 | 0,00117 – 0,00119 |
| Accueil direct · total transféré (octets) | 562 351 – 564 041 | 553 967 – 553 967 |
| Accueil direct · JavaScript (octets) | 216 823 – 216 823 | 218 094 – 218 094 |
| Accueil direct · requêtes | 33 – 33 | 24 – 24 |
| Accueil direct · tâches longues | 2 – 4 | 3 – 5 |
| Accueil direct · temps bloquant (ms) | 479 – 847 | 744 – 992 |
| Accueil direct · requêtes anticipées | 8 – 8 | 0 – 0 |
| Accueil direct · volume anticipé (octets) | 9 492 – 11 182 | 0 – 0 |
| Accueil direct · erreurs | 0 – 0 | 0 – 0 |
| Accueil → Paco · délai (ms) | 743 – 981 | 605 – 729 |
| Accueil → Paco · total transféré (octets) | 36 619 – 36 623 | 38 587 – 41 232 |
| Accueil → Paco · JavaScript (octets) | 28 484 – 28 484 | 28 706 – 28 706 |
| Accueil → Paco · requêtes | 11 – 11 | 15 – 16 |
| Accueil → Paco · tâches longues | 2 – 4 | 2 – 3 |
| Accueil → Paco · temps bloquant (ms) | 102 – 231 | 38 – 86 |
| Accueil → Paco · requêtes anticipées | 0 – 0 | 2 – 2 |
| Accueil → Paco · volume anticipé (octets) | 0 – 0 | 1 844 – 1 844 |
| Accueil → Paco · erreurs | 2 – 2 | 0 – 0 |
| Première réponse écrite simulée · délai (ms) | 356 – 419 | 336 – 410 |
| Première réponse écrite simulée · total transféré (octets) | 2 870 – 2 870 | 2 656 – 2 656 |
| Première réponse écrite simulée · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · requêtes | 5 – 5 | 3 – 3 |
| Première réponse écrite simulée · tâches longues | 1 – 1 | 1 – 2 |
| Première réponse écrite simulée · temps bloquant (ms) | 44 – 75 | 37 – 74 |
| Première réponse écrite simulée · requêtes anticipées | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · erreurs | 2 – 2 | 0 – 0 |
| Audio simulé disponible · délai (ms) | 371 – 557 | 375 – 705 |
| Audio simulé disponible · total transféré (octets) | 518 – 518 | 518 – 518 |
| Audio simulé disponible · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes | 1 – 1 | 1 – 1 |
| Audio simulé disponible · tâches longues | 1 – 1 | 1 – 3 |
| Audio simulé disponible · temps bloquant (ms) | 3 – 85 | 4 – 124 |
| Audio simulé disponible · requêtes anticipées | 0 – 0 | 0 – 0 |
| Audio simulé disponible · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · erreurs | 0 – 0 | 0 – 0 |
| Paco → Progression · délai (ms) | 469 – 638 | 159 – 232 |
| Paco → Progression · total transféré (octets) | 13 917 – 13 918 | 1 347 – 1 347 |
| Paco → Progression · JavaScript (octets) | 10 443 – 10 443 | 0 – 0 |
| Paco → Progression · requêtes | 5 – 5 | 2 – 2 |
| Paco → Progression · tâches longues | 0 – 1 | 0 – 0 |
| Paco → Progression · temps bloquant (ms) | 0 – 33 | 0 – 0 |
| Paco → Progression · requêtes anticipées | 0 – 0 | 0 – 0 |
| Paco → Progression · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Paco → Progression · erreurs | 0 – 0 | 0 – 0 |
| Progression → Accueil · délai (ms) | 306 – 340 | 248 – 355 |
| Progression → Accueil · total transféré (octets) | 3 333 – 3 335 | 3 321 – 3 323 |
| Progression → Accueil · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes | 3 – 3 | 3 – 3 |
| Progression → Accueil · tâches longues | 0 – 0 | 0 – 1 |
| Progression → Accueil · temps bloquant (ms) | 0 – 0 | 0 – 20 |
| Progression → Accueil · requêtes anticipées | 0 – 0 | 0 – 0 |
| Progression → Accueil · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · erreurs | 0 – 0 | 0 – 0 |
| Retour arrière · délai (ms) | 192 – 232 | 219 – 308 |
| Retour arrière · total transféré (octets) | 1 865 – 1 865 | 1 865 – 1 865 |
| Retour arrière · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes | 3 – 3 | 3 – 3 |
| Retour arrière · tâches longues | 0 – 0 | 0 – 1 |
| Retour arrière · temps bloquant (ms) | 0 – 0 | 0 – 11 |
| Retour arrière · requêtes anticipées | 0 – 0 | 0 – 0 |
| Retour arrière · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · erreurs | 0 – 0 | 0 – 0 |
| Rechargement de Progression · délai (ms) | 994 – 1 063 | 863 – 1 172 |
| Rechargement de Progression · TTFB (ms) | 22 – 34 | 25 – 56 |
| Rechargement de Progression · FCP (ms) | 236 – 312 | 240 – 444 |
| Rechargement de Progression · LCP (ms) | 948 – 1 036 | 844 – 1 156 |
| Rechargement de Progression · CLS | 0,00797 – 0,0083 | 0,00797 – 0,00797 |
| Rechargement de Progression · total transféré (octets) | 17 760 – 19 445 | 12 574 – 12 575 |
| Rechargement de Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Rechargement de Progression · requêtes | 30 – 31 | 25 – 25 |
| Rechargement de Progression · tâches longues | 1 – 2 | 1 – 2 |
| Rechargement de Progression · temps bloquant (ms) | 52 – 119 | 60 – 88 |
| Rechargement de Progression · requêtes anticipées | 7 – 7 | 2 – 2 |
| Rechargement de Progression · volume anticipé (octets) | 7 772 – 9 457 | 2 574 – 2 575 |
| Rechargement de Progression · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · mobile · cache vide · invité

| Parcours | Échecs / essais avant → après | Erreurs avant → après |
|---|---:|---:|
| Page publique | 0/10 → 0/10 | 0 → 0 |
| Premier média | 0/10 → 0/10 | 0 → 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · délai (ms) | 10 / 10 | 2 628,5 / 2 494,5 | 2 721 | 2 675 | 46 | 1,7 | — | — |
| Page publique · LCP (ms) | 10 / 10 | 1 514 / 1 288 | 1 820 | 1 344 | 476 | 26,2 | < 1 500 ms | atteinte |
| Page publique · CLS | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | ≤ 0,10 | atteinte, à répéter |
| Premier média · délai (ms) | 10 / 10 | 782 / 819,5 | 821 | 842 | -21 | -2,6 | — | — |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Page publique · élément LCP | /monmono/paysage.svg × 10 | /monmono/paysage.svg × 9, /monmono/paco-conseil.webp × 1 |
| Page publique · Document (octets, p75) | 7 347 | 7 030 |
| Page publique · Fetch (octets, p75) | 3 400 | 817 |
| Page publique · Font (octets, p75) | 138 922 | 138 922 |
| Page publique · Image (octets, p75) | 719 483 | 315 919 |
| Page publique · Other (octets, p75) | 886 | 1 659 |
| Page publique · Script (octets, p75) | 174 411 | 175 469 |
| Page publique · Stylesheet (octets, p75) | 26 697 | 26 685 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · TTFB (ms) | 10 / 10 | 128 / 31,5 | 141 | 60 | 81 | 57,4 | — | — |
| Page publique · FCP (ms) | 10 / 10 | 1 238 / 1 190 | 1 524 | 1 336 | 188 | 12,3 | — | — |
| Page publique · total transféré (octets) | 10 / 10 | 1 071 146 / 666 501 | 1 071 146 | 666 501 | 404 645 | 37,8 | — | — |
| Page publique · JavaScript (octets) | 10 / 10 | 174 411 / 175 469 | 174 411 | 175 469 | -1 058 | -0,6 | — | — |
| Page publique · requêtes | 10 / 10 | 33 / 32 | 33 | 32 | 1 | 3 | — | — |
| Page publique · tâches longues | 10 / 10 | 3,5 / 3 | 4 | 4 | 0 | 0 | — | — |
| Page publique · temps bloquant (ms) | 10 / 10 | 436,5 / 593,5 | 537 | 716 | -179 | -33,3 | — | à répéter |
| Page publique · requêtes anticipées | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Page publique · volume anticipé (octets) | 10 / 10 | 2 583 / 0 | 2 583 | 0 | 2 583 | 100 | — | — |
| Page publique · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · total transféré (octets) | 10 / 10 | 637 820 / 681 864 | 774 820 | 741 388 | 33 432 | 4,3 | — | — |
| Premier média · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · requêtes | 10 / 10 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Premier média · tâches longues | 10 / 10 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Premier média · temps bloquant (ms) | 10 / 10 | 208 / 142,5 | 300 | 271 | 29 | 9,7 | — | — |
| Premier média · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Page publique · délai (ms) | 2 255 – 2 721 | 2 321 – 2 675 |
| Page publique · TTFB (ms) | 97 – 141 | 24 – 60 |
| Page publique · FCP (ms) | 1 100 – 1 524 | 1 056 – 1 336 |
| Page publique · LCP (ms) | 1 380 – 1 820 | 1 088 – 1 344 |
| Page publique · CLS | 0 – 0 | 0 – 0 |
| Page publique · total transféré (octets) | 1 071 145 – 1 071 146 | 666 501 – 666 501 |
| Page publique · JavaScript (octets) | 174 411 – 174 411 | 175 469 – 175 469 |
| Page publique · requêtes | 33 – 33 | 32 – 32 |
| Page publique · tâches longues | 2 – 4 | 3 – 4 |
| Page publique · temps bloquant (ms) | 376 – 537 | 405 – 716 |
| Page publique · requêtes anticipées | 2 – 2 | 0 – 0 |
| Page publique · volume anticipé (octets) | 2 582 – 2 583 | 0 – 0 |
| Page publique · erreurs | 0 – 0 | 0 – 0 |
| Premier média · délai (ms) | 724 – 821 | 710 – 842 |
| Premier média · total transféré (octets) | 621 320 – 774 820 | 634 820 – 741 388 |
| Premier média · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Premier média · requêtes | 3 – 3 | 3 – 3 |
| Premier média · tâches longues | 2 – 3 | 2 – 3 |
| Premier média · temps bloquant (ms) | 166 – 300 | 126 – 271 |
| Premier média · requêtes anticipées | 0 – 0 | 0 – 0 |
| Premier média · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Premier média · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · mobile · cache vide · historique volumineux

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
| Page publique · délai (ms) | 10 / 10 | 2 589 / 2 510,5 | 2 675 | 2 776 | -101 | -3,8 | — | — |
| Page publique · LCP (ms) | 10 / 10 | 2 056 / 1 268 | 2 160 | 1 396 | 764 | 35,4 | < 1 500 ms | atteinte |
| Page publique · CLS | 10 / 10 | 0,00221 / 0 | 0,00221 | 0,00223 | -0,00002 | -0,9 | ≤ 0,10 | atteinte, à répéter |
| Accueil direct · délai (ms) | 10 / 10 | 2 747 / 2 582,5 | 2 945 | 2 844 | 101 | 3,4 | < 800 ms | manquée |
| Accueil direct · LCP (ms) | 10 / 10 | 2 792 / 2 198 | 3 020 | 2 368 | 652 | 21,6 | — | — |
| Accueil direct · CLS | 10 / 10 | 0,0016 / 0,00203 | 0,0016 | 0,00203 | -0,00043 | -26,9 | ≤ 0,10 | atteinte, à répéter |
| Accueil → Paco · délai (ms) | 10 / 10 | 1 060 / 866 | 1 254 | 954 | 300 | 23,9 | < 500 ms | manquée |
| Première réponse écrite simulée · délai (ms) | 10 / 10 | 685 / 447 | 768 | 610 | 158 | 20,6 | — | — |
| Audio simulé disponible · délai (ms) | 10 / 10 | 623,5 / 409 | 740 | 456 | 284 | 38,4 | — | — |
| Paco → Progression · délai (ms) | 10 / 10 | 616 / 305,5 | 744 | 416 | 328 | 44,1 | — | — |
| Progression → Accueil · délai (ms) | 10 / 10 | 345 / 267,5 | 438 | 543 | -105 | -24 | — | à répéter |
| Retour arrière · délai (ms) | 10 / 10 | 304 / 276 | 350 | 322 | 28 | 8 | — | — |
| Rechargement de Progression · délai (ms) | 10 / 10 | 1 268 / 983 | 1 380 | 1 128 | 252 | 18,3 | — | — |
| Rechargement de Progression · LCP (ms) | 10 / 10 | 1 228 / 960 | 1 276 | 1 072 | 204 | 16 | — | — |
| Rechargement de Progression · CLS | 10 / 10 | 0,07708 / 0,07674 | 0,07708 | 0,07674 | 0,00034 | 0,4 | ≤ 0,10 | atteinte |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Page publique · élément LCP | /monmono/paysage.svg × 10 | /monmono/paysage.svg × 10 |
| Page publique · Document (octets, p75) | 7 928 | 7 030 |
| Page publique · Fetch (octets, p75) | 3 393 | 817 |
| Page publique · Font (octets, p75) | 138 922 | 138 922 |
| Page publique · Image (octets, p75) | 719 483 | 315 919 |
| Page publique · Other (octets, p75) | 886 | 1 658 |
| Page publique · Script (octets, p75) | 174 411 | 175 469 |
| Page publique · Stylesheet (octets, p75) | 26 697 | 26 685 |
| Accueil direct · élément LCP | /monmono/ciel.svg × 10 | /monmono/ciel.svg × 10 |
| Accueil direct · Document (octets, p75) | 33 836 | 8 615 |
| Accueil direct · Fetch (octets, p75) | 14 175 | 0 |
| Accueil direct · Font (octets, p75) | 72 080 | 72 080 |
| Accueil direct · Image (octets, p75) | 236 829 | 236 829 |
| Accueil direct · Other (octets, p75) | 886 | 886 |
| Accueil direct · Script (octets, p75) | 216 823 | 218 094 |
| Accueil direct · Stylesheet (octets, p75) | 19 479 | 19 427 |
| Rechargement de Progression · élément LCP | P × 10 | P × 10 |
| Rechargement de Progression · Document (octets, p75) | 33 943 | 7 552 |
| Rechargement de Progression · Fetch (octets, p75) | 11 359 | 3 878 |
| Rechargement de Progression · Font (octets, p75) | 2 076 | 2 076 |
| Rechargement de Progression · Image (octets, p75) | 519 | 519 |
| Rechargement de Progression · Other (octets, p75) | 518 | 518 |
| Rechargement de Progression · Script (octets, p75) | 0 | 0 |
| Rechargement de Progression · Stylesheet (octets, p75) | 0 | 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · TTFB (ms) | 10 / 10 | 137,5 / 26 | 153 | 35 | 118 | 77,1 | — | — |
| Page publique · FCP (ms) | 10 / 10 | 854 / 1 186 | 984 | 1 336 | -352 | -35,8 | — | à répéter |
| Page publique · total transféré (octets) | 10 / 10 | 1 071 719 / 666 500 | 1 071 719 | 666 500 | 405 219 | 37,8 | — | — |
| Page publique · JavaScript (octets) | 10 / 10 | 174 411 / 175 469 | 174 411 | 175 469 | -1 058 | -0,6 | — | — |
| Page publique · requêtes | 10 / 10 | 33 / 32 | 33 | 32 | 1 | 3 | — | — |
| Page publique · tâches longues | 10 / 10 | 6 / 2,5 | 7 | 3 | 4 | 57,1 | — | — |
| Page publique · temps bloquant (ms) | 10 / 10 | 737 / 477 | 848 | 542 | 306 | 36,1 | — | — |
| Page publique · requêtes anticipées | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Page publique · volume anticipé (octets) | 10 / 10 | 2 575 / 0 | 2 576 | 0 | 2 576 | 100 | — | — |
| Page publique · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil direct · TTFB (ms) | 10 / 10 | 134 / 199,5 | 157 | 240 | -83 | -52,9 | — | à répéter |
| Accueil direct · FCP (ms) | 10 / 10 | 906 / 960 | 1 044 | 1 052 | -8 | -0,8 | — | — |
| Accueil direct · total transféré (octets) | 10 / 10 | 592 904 / 555 931 | 594 108 | 555 931 | 38 177 | 6,4 | — | — |
| Accueil direct · JavaScript (octets) | 10 / 10 | 216 823 / 218 094 | 216 823 | 218 094 | -1 271 | -0,6 | — | — |
| Accueil direct · requêtes | 10 / 10 | 34 / 24 | 34 | 24 | 10 | 29,4 | — | — |
| Accueil direct · tâches longues | 10 / 10 | 5 / 4 | 6 | 6 | 0 | 0 | — | — |
| Accueil direct · temps bloquant (ms) | 10 / 10 | 680,5 / 804,5 | 872 | 949 | -77 | -8,8 | — | — |
| Accueil direct · requêtes anticipées | 10 / 10 | 9 / 0 | 9 | 0 | 9 | 100 | — | — |
| Accueil direct · volume anticipé (octets) | 10 / 10 | 11 668 / 0 | 12 872 | 0 | 12 872 | 100 | — | — |
| Accueil direct · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · total transféré (octets) | 10 / 10 | 37 786,5 / 41 882 | 37 787 | 42 397 | -4 610 | -12,2 | — | — |
| Accueil → Paco · JavaScript (octets) | 10 / 10 | 28 484 / 28 706 | 28 484 | 28 706 | -222 | -0,8 | — | — |
| Accueil → Paco · requêtes | 10 / 10 | 11 / 16 | 11 | 16 | -5 | -45,5 | — | — |
| Accueil → Paco · tâches longues | 10 / 10 | 3 / 3,5 | 5 | 4 | 1 | 20 | — | — |
| Accueil → Paco · temps bloquant (ms) | 10 / 10 | 295 / 169 | 379 | 237 | 142 | 37,5 | — | — |
| Accueil → Paco · requêtes anticipées | 10 / 10 | 0 / 2 | 0 | 2 | -2 | — | — | — |
| Accueil → Paco · volume anticipé (octets) | 10 / 10 | 0 / 1 844 | 0 | 1 844 | -1 844 | — | — | — |
| Accueil → Paco · erreurs | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Première réponse écrite simulée · total transféré (octets) | 10 / 10 | 4 510 / 3 822 | 4 510 | 3 822 | 688 | 15,3 | — | — |
| Première réponse écrite simulée · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · requêtes | 10 / 10 | 5 / 3 | 5 | 3 | 2 | 40 | — | — |
| Première réponse écrite simulée · tâches longues | 10 / 10 | 3 / 1,5 | 4 | 3 | 1 | 25 | — | — |
| Première réponse écrite simulée · temps bloquant (ms) | 10 / 10 | 326 / 93 | 373 | 156 | 217 | 58,2 | — | — |
| Première réponse écrite simulée · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · erreurs | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Audio simulé disponible · total transféré (octets) | 10 / 10 | 518 / 518 | 518 | 518 | 0 | 0 | — | — |
| Audio simulé disponible · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · requêtes | 10 / 10 | 1 / 1 | 1 | 1 | 0 | 0 | — | — |
| Audio simulé disponible · tâches longues | 10 / 10 | 2 / 1 | 3 | 1 | 2 | 66,7 | — | — |
| Audio simulé disponible · temps bloquant (ms) | 10 / 10 | 143,5 / 8,5 | 192 | 28 | 164 | 85,4 | — | — |
| Audio simulé disponible · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · total transféré (octets) | 10 / 10 | 16 096,5 / 1 821 | 16 097 | 1 821 | 14 276 | 88,7 | — | — |
| Paco → Progression · JavaScript (octets) | 10 / 10 | 10 443 / 0 | 10 443 | 0 | 10 443 | 100 | — | — |
| Paco → Progression · requêtes | 10 / 10 | 6 / 2 | 6 | 2 | 4 | 66,7 | — | — |
| Paco → Progression · tâches longues | 10 / 10 | 2 / 1 | 2 | 2 | 0 | 0 | — | — |
| Paco → Progression · temps bloquant (ms) | 10 / 10 | 52 / 10 | 81 | 45 | 36 | 44,4 | — | — |
| Paco → Progression · requêtes anticipées | 10 / 10 | 1 / 0 | 1 | 0 | 1 | 100 | — | — |
| Paco → Progression · volume anticipé (octets) | 10 / 10 | 1 704 / 0 | 1 706 | 0 | 1 706 | 100 | — | — |
| Paco → Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · total transféré (octets) | 10 / 10 | 3 808 / 3 796 | 3 809 | 3 797 | 12 | 0,3 | — | — |
| Progression → Accueil · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · requêtes | 10 / 10 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Progression → Accueil · tâches longues | 10 / 10 | 0 / 0 | 1 | 2 | -1 | -100 | — | — |
| Progression → Accueil · temps bloquant (ms) | 10 / 10 | 0 / 0 | 30 | 55 | -25 | -83,3 | — | — |
| Progression → Accueil · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · total transféré (octets) | 10 / 10 | 2 339 / 2 339 | 2 339 | 2 339 | 0 | 0 | — | — |
| Retour arrière · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · requêtes | 10 / 10 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Retour arrière · tâches longues | 10 / 10 | 1 / 0 | 1 | 1 | 0 | 0 | — | — |
| Retour arrière · temps bloquant (ms) | 10 / 10 | 10 / 0 | 40 | 22 | 18 | 45 | — | — |
| Retour arrière · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · TTFB (ms) | 10 / 10 | 27 / 30 | 35 | 72 | -37 | -105,7 | — | — |
| Rechargement de Progression · FCP (ms) | 10 / 10 | 366 / 318 | 504 | 336 | 168 | 33,3 | — | — |
| Rechargement de Progression · total transféré (octets) | 10 / 10 | 47 669,5 / 14 542 | 48 415 | 14 543 | 33 872 | 70 | — | — |
| Rechargement de Progression · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · requêtes | 10 / 10 | 30,5 / 25 | 31 | 25 | 6 | 19,4 | — | — |
| Rechargement de Progression · tâches longues | 10 / 10 | 2,5 / 2 | 4 | 3 | 1 | 25 | — | — |
| Rechargement de Progression · temps bloquant (ms) | 10 / 10 | 114,5 / 88,5 | 161 | 120 | 41 | 25,5 | — | — |
| Rechargement de Progression · requêtes anticipées | 10 / 10 | 7 / 2 | 7 | 2 | 5 | 71,4 | — | — |
| Rechargement de Progression · volume anticipé (octets) | 10 / 10 | 9 019,5 / 2 574 | 9 478 | 2 575 | 6 903 | 72,8 | — | — |
| Rechargement de Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Page publique · délai (ms) | 2 462 – 2 675 | 2 364 – 2 776 |
| Page publique · TTFB (ms) | 96 – 153 | 18 – 35 |
| Page publique · FCP (ms) | 780 – 984 | 1 028 – 1 336 |
| Page publique · LCP (ms) | 2 008 – 2 160 | 1 152 – 1 396 |
| Page publique · CLS | 0,00221 – 0,00221 | 0 – 0,00223 |
| Page publique · total transféré (octets) | 1 071 717 – 1 071 719 | 666 500 – 666 500 |
| Page publique · JavaScript (octets) | 174 411 – 174 411 | 175 469 – 175 469 |
| Page publique · requêtes | 33 – 33 | 32 – 32 |
| Page publique · tâches longues | 4 – 7 | 2 – 3 |
| Page publique · temps bloquant (ms) | 637 – 848 | 387 – 542 |
| Page publique · requêtes anticipées | 2 – 2 | 0 – 0 |
| Page publique · volume anticipé (octets) | 2 574 – 2 576 | 0 – 0 |
| Page publique · erreurs | 0 – 0 | 0 – 0 |
| Accueil direct · délai (ms) | 2 582 – 2 945 | 2 459 – 2 844 |
| Accueil direct · TTFB (ms) | 120 – 157 | 157 – 240 |
| Accueil direct · FCP (ms) | 780 – 1 044 | 888 – 1 052 |
| Accueil direct · LCP (ms) | 2 684 – 3 020 | 2 084 – 2 368 |
| Accueil direct · CLS | 0,0016 – 0,0016 | 0,00172 – 0,00203 |
| Accueil direct · total transféré (octets) | 592 415 – 594 108 | 555 432 – 555 931 |
| Accueil direct · JavaScript (octets) | 216 823 – 216 823 | 218 094 – 218 094 |
| Accueil direct · requêtes | 34 – 34 | 24 – 24 |
| Accueil direct · tâches longues | 4 – 6 | 3 – 6 |
| Accueil direct · temps bloquant (ms) | 615 – 872 | 712 – 949 |
| Accueil direct · requêtes anticipées | 9 – 9 | 0 – 0 |
| Accueil direct · volume anticipé (octets) | 11 179 – 12 872 | 0 – 0 |
| Accueil direct · erreurs | 0 – 0 | 0 – 0 |
| Accueil → Paco · délai (ms) | 995 – 1 254 | 794 – 954 |
| Accueil → Paco · total transféré (octets) | 37 783 – 37 787 | 39 754 – 42 397 |
| Accueil → Paco · JavaScript (octets) | 28 484 – 28 484 | 28 706 – 28 706 |
| Accueil → Paco · requêtes | 11 – 11 | 15 – 16 |
| Accueil → Paco · tâches longues | 3 – 5 | 3 – 4 |
| Accueil → Paco · temps bloquant (ms) | 208 – 379 | 128 – 237 |
| Accueil → Paco · requêtes anticipées | 0 – 0 | 2 – 2 |
| Accueil → Paco · volume anticipé (octets) | 0 – 0 | 1 844 – 1 844 |
| Accueil → Paco · erreurs | 2 – 2 | 0 – 0 |
| Première réponse écrite simulée · délai (ms) | 571 – 768 | 385 – 610 |
| Première réponse écrite simulée · total transféré (octets) | 2 872 – 4 510 | 3 822 – 3 822 |
| Première réponse écrite simulée · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · requêtes | 5 – 5 | 3 – 3 |
| Première réponse écrite simulée · tâches longues | 2 – 4 | 1 – 3 |
| Première réponse écrite simulée · temps bloquant (ms) | 292 – 373 | 75 – 156 |
| Première réponse écrite simulée · requêtes anticipées | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · erreurs | 2 – 2 | 0 – 0 |
| Audio simulé disponible · délai (ms) | 534 – 740 | 372 – 456 |
| Audio simulé disponible · total transféré (octets) | 518 – 518 | 518 – 518 |
| Audio simulé disponible · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes | 1 – 1 | 1 – 1 |
| Audio simulé disponible · tâches longues | 2 – 3 | 1 – 1 |
| Audio simulé disponible · temps bloquant (ms) | 81 – 192 | 6 – 28 |
| Audio simulé disponible · requêtes anticipées | 0 – 0 | 0 – 0 |
| Audio simulé disponible · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · erreurs | 0 – 0 | 0 – 0 |
| Paco → Progression · délai (ms) | 572 – 744 | 253 – 416 |
| Paco → Progression · total transféré (octets) | 16 092 – 16 097 | 1 821 – 1 821 |
| Paco → Progression · JavaScript (octets) | 10 443 – 10 443 | 0 – 0 |
| Paco → Progression · requêtes | 6 – 6 | 2 – 2 |
| Paco → Progression · tâches longues | 2 – 2 | 0 – 2 |
| Paco → Progression · temps bloquant (ms) | 42 – 81 | 0 – 45 |
| Paco → Progression · requêtes anticipées | 1 – 1 | 0 – 0 |
| Paco → Progression · volume anticipé (octets) | 1 701 – 1 706 | 0 – 0 |
| Paco → Progression · erreurs | 0 – 0 | 0 – 0 |
| Progression → Accueil · délai (ms) | 305 – 438 | 235 – 543 |
| Progression → Accueil · total transféré (octets) | 3 807 – 3 809 | 3 795 – 3 797 |
| Progression → Accueil · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes | 3 – 3 | 3 – 3 |
| Progression → Accueil · tâches longues | 0 – 1 | 0 – 2 |
| Progression → Accueil · temps bloquant (ms) | 0 – 30 | 0 – 55 |
| Progression → Accueil · requêtes anticipées | 0 – 0 | 0 – 0 |
| Progression → Accueil · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · erreurs | 0 – 0 | 0 – 0 |
| Retour arrière · délai (ms) | 285 – 350 | 253 – 322 |
| Retour arrière · total transféré (octets) | 2 339 – 2 339 | 1 821 – 2 339 |
| Retour arrière · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes | 3 – 3 | 2 – 3 |
| Retour arrière · tâches longues | 0 – 1 | 0 – 1 |
| Retour arrière · temps bloquant (ms) | 0 – 40 | 0 – 22 |
| Retour arrière · requêtes anticipées | 0 – 0 | 0 – 0 |
| Retour arrière · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · erreurs | 0 – 0 | 0 – 0 |
| Rechargement de Progression · délai (ms) | 1 193 – 1 380 | 938 – 1 128 |
| Rechargement de Progression · TTFB (ms) | 23 – 35 | 23 – 72 |
| Rechargement de Progression · FCP (ms) | 300 – 504 | 280 – 336 |
| Rechargement de Progression · LCP (ms) | 1 156 – 1 276 | 920 – 1 072 |
| Rechargement de Progression · CLS | 0,07708 – 0,07708 | 0,07674 – 0,07674 |
| Rechargement de Progression · total transféré (octets) | 46 129 – 48 415 | 14 541 – 14 543 |
| Rechargement de Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Rechargement de Progression · requêtes | 30 – 31 | 25 – 25 |
| Rechargement de Progression · tâches longues | 2 – 4 | 2 – 3 |
| Rechargement de Progression · temps bloquant (ms) | 99 – 161 | 71 – 120 |
| Rechargement de Progression · requêtes anticipées | 7 – 7 | 2 – 2 |
| Rechargement de Progression · volume anticipé (octets) | 7 770 – 9 478 | 2 573 – 2 575 |
| Rechargement de Progression · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · mobile · cache chaud · compte neuf

| Parcours | Échecs / essais avant → après | Erreurs avant → après |
|---|---:|---:|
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
| Accueil direct · délai (ms) | 10 / 10 | 840,5 / 702 | 967 | 923 | 44 | 4,6 | < 800 ms | manquée |
| Accueil direct · LCP (ms) | 10 / 10 | 928 / 666 | 1 008 | 952 | 56 | 5,6 | — | — |
| Accueil direct · CLS | 10 / 10 | 0,00116 / 0 | 0,00116 | 0 | 0,00116 | 100 | ≤ 0,10 | atteinte, à répéter |
| Accueil → Paco · délai (ms) | 10 / 10 | 533 / 439,5 | 716 | 591 | 125 | 17,5 | < 200 et < 500 ms | manquée, Paco manqué |
| Première réponse écrite simulée · délai (ms) | 10 / 10 | 370 / 310 | 417 | 399 | 18 | 4,3 | — | — |
| Audio simulé disponible · délai (ms) | 10 / 10 | 368 / 408 | 434 | 481 | -47 | -10,8 | — | — |
| Paco → Progression · délai (ms) | 10 / 10 | 360,5 / 158 | 392 | 168 | 224 | 57,1 | < 200 ms | atteinte |
| Progression → Accueil · délai (ms) | 10 / 10 | 351,5 / 219,5 | 421 | 223 | 198 | 47 | < 200 ms | manquée |
| Retour arrière · délai (ms) | 10 / 10 | 208,5 / 213 | 233 | 325 | -92 | -39,5 | < 200 ms | manquée, à répéter |
| Rechargement de Progression · délai (ms) | 10 / 10 | 899,5 / 811,5 | 950 | 929 | 21 | 2,2 | — | — |
| Rechargement de Progression · LCP (ms) | 10 / 10 | 866 / 798 | 940 | 908 | 32 | 3,4 | — | — |
| Rechargement de Progression · CLS | 10 / 10 | 0 / 0,00399 | 0,00797 | 0,00797 | 0 | 0 | ≤ 0,10 | atteinte, à répéter |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Accueil direct · élément LCP | /monmono/ciel.svg × 10 | /monmono/ciel.svg × 10 |
| Accueil direct · Document (octets, p75) | 5 933 | 6 651 |
| Accueil direct · Fetch (octets, p75) | 11 288 | 0 |
| Accueil direct · Font (octets, p75) | 2 076 | 2 076 |
| Accueil direct · Image (octets, p75) | 1 557 | 1 557 |
| Accueil direct · Other (octets, p75) | 518 | 518 |
| Accueil direct · Script (octets, p75) | 0 | 0 |
| Accueil direct · Stylesheet (octets, p75) | 0 | 0 |
| Rechargement de Progression · élément LCP | P × 10 | P × 10 |
| Rechargement de Progression · Document (octets, p75) | 6 046 | 6 058 |
| Rechargement de Progression · Fetch (octets, p75) | 10 290 | 3 404 |
| Rechargement de Progression · Font (octets, p75) | 2 076 | 2 076 |
| Rechargement de Progression · Image (octets, p75) | 519 | 519 |
| Rechargement de Progression · Other (octets, p75) | 518 | 518 |
| Rechargement de Progression · Script (octets, p75) | 0 | 0 |
| Rechargement de Progression · Stylesheet (octets, p75) | 0 | 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Accueil direct · TTFB (ms) | 10 / 10 | 27,5 / 33,5 | 30 | 39 | -9 | -30 | — | — |
| Accueil direct · FCP (ms) | 10 / 10 | 328 / 252 | 448 | 368 | 80 | 17,9 | — | — |
| Accueil direct · total transféré (octets) | 10 / 10 | 20 410 / 10 802 | 21 372 | 10 802 | 10 570 | 49,5 | — | — |
| Accueil direct · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil direct · requêtes | 10 / 10 | 33 / 24 | 33 | 24 | 9 | 27,3 | — | — |
| Accueil direct · tâches longues | 10 / 10 | 1 / 1 | 2 | 2 | 0 | 0 | — | — |
| Accueil direct · temps bloquant (ms) | 10 / 10 | 54,5 / 62,5 | 107 | 82 | 25 | 23,4 | — | — |
| Accueil direct · requêtes anticipées | 10 / 10 | 8 / 0 | 8 | 0 | 8 | 100 | — | — |
| Accueil direct · volume anticipé (octets) | 10 / 10 | 9 497 / 0 | 10 459 | 0 | 10 459 | 100 | — | — |
| Accueil direct · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · total transféré (octets) | 10 / 10 | 5 469 / 7 523,5 | 5 521 | 8 302 | -2 781 | -50,4 | — | — |
| Accueil → Paco · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · requêtes | 10 / 10 | 11 / 14 | 11 | 16 | -5 | -45,5 | — | — |
| Accueil → Paco · tâches longues | 10 / 10 | 0,5 / 1 | 3 | 2 | 1 | 33,3 | — | — |
| Accueil → Paco · temps bloquant (ms) | 10 / 10 | 4 / 11,5 | 49 | 61 | -12 | -24,5 | — | — |
| Accueil → Paco · requêtes anticipées | 10 / 10 | 0 / 2 | 0 | 2 | -2 | — | — | — |
| Accueil → Paco · volume anticipé (octets) | 10 / 10 | 0 / 1 844 | 0 | 1 844 | -1 844 | — | — | — |
| Accueil → Paco · erreurs | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Première réponse écrite simulée · total transféré (octets) | 10 / 10 | 2 870 / 2 656 | 2 870 | 2 656 | 214 | 7,5 | — | — |
| Première réponse écrite simulée · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · requêtes | 10 / 10 | 5 / 3 | 5 | 5 | 0 | 0 | — | — |
| Première réponse écrite simulée · tâches longues | 10 / 10 | 1 / 1 | 1 | 1 | 0 | 0 | — | — |
| Première réponse écrite simulée · temps bloquant (ms) | 10 / 10 | 39,5 / 27 | 89 | 77 | 12 | 13,5 | — | — |
| Première réponse écrite simulée · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · erreurs | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Audio simulé disponible · total transféré (octets) | 10 / 10 | 518 / 518 | 518 | 518 | 0 | 0 | — | — |
| Audio simulé disponible · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · requêtes | 10 / 10 | 1 / 1 | 1 | 1 | 0 | 0 | — | — |
| Audio simulé disponible · tâches longues | 10 / 10 | 1 / 1 | 1 | 2 | -1 | -100 | — | — |
| Audio simulé disponible · temps bloquant (ms) | 10 / 10 | 15 / 43 | 46 | 75 | -29 | -63 | — | — |
| Audio simulé disponible · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · total transféré (octets) | 10 / 10 | 3 475 / 1 347 | 3 475 | 1 347 | 2 128 | 61,2 | — | — |
| Paco → Progression · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · requêtes | 10 / 10 | 5 / 2 | 5 | 2 | 3 | 60 | — | — |
| Paco → Progression · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · total transféré (octets) | 10 / 10 | 3 334 / 1 673 | 3 335 | 3 322 | 13 | 0,4 | — | — |
| Progression → Accueil · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · requêtes | 10 / 10 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Progression → Accueil · tâches longues | 10 / 10 | 0 / 0 | 1 | 0 | 1 | 100 | — | — |
| Progression → Accueil · temps bloquant (ms) | 10 / 10 | 0 / 0 | 5 | 0 | 5 | 100 | — | — |
| Progression → Accueil · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · total transféré (octets) | 10 / 10 | 1 347 / 1 347 | 1 347 | 1 865 | -518 | -38,5 | — | — |
| Retour arrière · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · requêtes | 10 / 10 | 2 / 2 | 2 | 3 | -1 | -50 | — | — |
| Retour arrière · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · TTFB (ms) | 10 / 10 | 27,5 / 29,5 | 31 | 35 | -4 | -12,9 | — | — |
| Rechargement de Progression · FCP (ms) | 10 / 10 | 394 / 276 | 480 | 408 | 72 | 15 | — | — |
| Rechargement de Progression · total transféré (octets) | 10 / 10 | 19 067,5 / 12 574 | 19 449 | 12 575 | 6 874 | 35,3 | — | — |
| Rechargement de Progression · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · requêtes | 10 / 10 | 30 / 25 | 31 | 25 | 6 | 19,4 | — | — |
| Rechargement de Progression · tâches longues | 10 / 10 | 1 / 1 | 1 | 1 | 0 | 0 | — | — |
| Rechargement de Progression · temps bloquant (ms) | 10 / 10 | 88 / 56,5 | 105 | 67 | 38 | 36,2 | — | — |
| Rechargement de Progression · requêtes anticipées | 10 / 10 | 7 / 2 | 8 | 2 | 6 | 75 | — | — |
| Rechargement de Progression · volume anticipé (octets) | 10 / 10 | 9 079,5 / 2 574 | 9 461 | 2 575 | 6 886 | 72,8 | — | — |
| Rechargement de Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Accueil direct · délai (ms) | 764 – 967 | 651 – 923 |
| Accueil direct · TTFB (ms) | 19 – 30 | 25 – 39 |
| Accueil direct · FCP (ms) | 248 – 448 | 228 – 368 |
| Accueil direct · LCP (ms) | 844 – 1 008 | 624 – 952 |
| Accueil direct · CLS | 0,00116 – 0,00116 | 0 – 0 |
| Accueil direct · total transféré (octets) | 19 089 – 21 372 | 10 802 – 10 802 |
| Accueil direct · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Accueil direct · requêtes | 33 – 33 | 24 – 24 |
| Accueil direct · tâches longues | 1 – 2 | 1 – 2 |
| Accueil direct · temps bloquant (ms) | 33 – 107 | 37 – 82 |
| Accueil direct · requêtes anticipées | 8 – 8 | 0 – 0 |
| Accueil direct · volume anticipé (octets) | 8 176 – 10 459 | 0 – 0 |
| Accueil direct · erreurs | 0 – 0 | 0 – 0 |
| Accueil → Paco · délai (ms) | 496 – 716 | 334 – 591 |
| Accueil → Paco · total transféré (octets) | 3 277 – 5 521 | 7 146 – 8 302 |
| Accueil → Paco · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Accueil → Paco · requêtes | 11 – 11 | 14 – 16 |
| Accueil → Paco · tâches longues | 0 – 3 | 0 – 2 |
| Accueil → Paco · temps bloquant (ms) | 0 – 49 | 0 – 61 |
| Accueil → Paco · requêtes anticipées | 0 – 0 | 2 – 2 |
| Accueil → Paco · volume anticipé (octets) | 0 – 0 | 1 844 – 1 844 |
| Accueil → Paco · erreurs | 2 – 2 | 0 – 0 |
| Première réponse écrite simulée · délai (ms) | 324 – 417 | 285 – 399 |
| Première réponse écrite simulée · total transféré (octets) | 2 865 – 2 870 | 2 656 – 2 656 |
| Première réponse écrite simulée · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · requêtes | 5 – 5 | 3 – 5 |
| Première réponse écrite simulée · tâches longues | 1 – 1 | 1 – 1 |
| Première réponse écrite simulée · temps bloquant (ms) | 17 – 89 | 19 – 77 |
| Première réponse écrite simulée · requêtes anticipées | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · erreurs | 2 – 2 | 0 – 0 |
| Audio simulé disponible · délai (ms) | 329 – 434 | 359 – 481 |
| Audio simulé disponible · total transféré (octets) | 518 – 518 | 518 – 518 |
| Audio simulé disponible · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes | 1 – 1 | 1 – 1 |
| Audio simulé disponible · tâches longues | 1 – 1 | 0 – 2 |
| Audio simulé disponible · temps bloquant (ms) | 1 – 46 | 0 – 75 |
| Audio simulé disponible · requêtes anticipées | 0 – 0 | 0 – 0 |
| Audio simulé disponible · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · erreurs | 0 – 0 | 0 – 0 |
| Paco → Progression · délai (ms) | 343 – 392 | 148 – 168 |
| Paco → Progression · total transféré (octets) | 3 474 – 3 475 | 1 347 – 1 347 |
| Paco → Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Paco → Progression · requêtes | 5 – 5 | 2 – 2 |
| Paco → Progression · tâches longues | 0 – 0 | 0 – 0 |
| Paco → Progression · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Paco → Progression · requêtes anticipées | 0 – 0 | 0 – 0 |
| Paco → Progression · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Paco → Progression · erreurs | 0 – 0 | 0 – 0 |
| Progression → Accueil · délai (ms) | 335 – 421 | 209 – 223 |
| Progression → Accueil · total transféré (octets) | 3 334 – 3 335 | 1 347 – 3 322 |
| Progression → Accueil · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes | 3 – 3 | 3 – 3 |
| Progression → Accueil · tâches longues | 0 – 1 | 0 – 0 |
| Progression → Accueil · temps bloquant (ms) | 0 – 5 | 0 – 0 |
| Progression → Accueil · requêtes anticipées | 0 – 0 | 0 – 0 |
| Progression → Accueil · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · erreurs | 0 – 0 | 0 – 0 |
| Retour arrière · délai (ms) | 199 – 233 | 203 – 325 |
| Retour arrière · total transféré (octets) | 1 347 – 1 347 | 1 347 – 1 865 |
| Retour arrière · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes | 2 – 2 | 2 – 3 |
| Retour arrière · tâches longues | 0 – 0 | 0 – 0 |
| Retour arrière · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes anticipées | 0 – 0 | 0 – 0 |
| Retour arrière · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · erreurs | 0 – 0 | 0 – 0 |
| Rechargement de Progression · délai (ms) | 799 – 950 | 750 – 929 |
| Rechargement de Progression · TTFB (ms) | 20 – 31 | 25 – 35 |
| Rechargement de Progression · FCP (ms) | 248 – 480 | 236 – 408 |
| Rechargement de Progression · LCP (ms) | 772 – 940 | 732 – 908 |
| Rechargement de Progression · CLS | 0 – 0,00797 | 0 – 0,00797 |
| Rechargement de Progression · total transféré (octets) | 17 782 – 19 449 | 12 573 – 12 575 |
| Rechargement de Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Rechargement de Progression · requêtes | 30 – 31 | 25 – 25 |
| Rechargement de Progression · tâches longues | 1 – 1 | 1 – 1 |
| Rechargement de Progression · temps bloquant (ms) | 63 – 105 | 43 – 67 |
| Rechargement de Progression · requêtes anticipées | 7 – 8 | 2 – 2 |
| Rechargement de Progression · volume anticipé (octets) | 7 794 – 9 461 | 2 573 – 2 575 |
| Rechargement de Progression · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · mobile · cache chaud · invité

| Parcours | Échecs / essais avant → après | Erreurs avant → après |
|---|---:|---:|
| Page publique | 0/10 → 0/10 | 0 → 0 |
| Premier média | 0/10 → 0/10 | 0 → 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · délai (ms) | 10 / 10 | 809,5 / 788 | 901 | 841 | 60 | 6,7 | — | — |
| Page publique · LCP (ms) | 10 / 10 | 516 / 482 | 576 | 512 | 64 | 11,1 | < 1 500 ms | atteinte |
| Page publique · CLS | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | ≤ 0,10 | atteinte |
| Premier média · délai (ms) | 10 / 10 | 384,5 / 398 | 528 | 471 | 57 | 10,8 | — | — |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Page publique · élément LCP | /monmono/paysage.svg × 9, /monmono/paco-conseil.webp × 1 | /monmono/paysage.svg × 10 |
| Page publique · Document (octets, p75) | 7 347 | 627 |
| Page publique · Fetch (octets, p75) | 3 400 | 817 |
| Page publique · Font (octets, p75) | 2 596 | 2 596 |
| Page publique · Image (octets, p75) | 4 673 | 3 114 |
| Page publique · Other (octets, p75) | 518 | 1 291 |
| Page publique · Script (octets, p75) | 0 | 0 |
| Page publique · Stylesheet (octets, p75) | 0 | 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · TTFB (ms) | 10 / 10 | 20,5 / 9 | 24 | 14 | 10 | 41,7 | — | — |
| Page publique · FCP (ms) | 10 / 10 | 320 / 322 | 368 | 512 | -144 | -39,1 | — | à répéter |
| Page publique · total transféré (octets) | 10 / 10 | 18 534 / 8 445 | 18 534 | 8 445 | 10 089 | 54,4 | — | — |
| Page publique · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Page publique · requêtes | 10 / 10 | 33 / 32 | 33 | 32 | 1 | 3 | — | — |
| Page publique · tâches longues | 10 / 10 | 1,5 / 0,5 | 2 | 1 | 1 | 50 | — | — |
| Page publique · temps bloquant (ms) | 10 / 10 | 9,5 / 2 | 41 | 14 | 27 | 65,9 | — | — |
| Page publique · requêtes anticipées | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Page publique · volume anticipé (octets) | 10 / 10 | 2 583 / 0 | 2 583 | 0 | 2 583 | 100 | — | — |
| Page publique · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · total transféré (octets) | 10 / 10 | 213 669 / 202 491 | 349 169 | 264 901 | 84 268 | 24,1 | — | — |
| Premier média · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · requêtes | 10 / 10 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Premier média · tâches longues | 10 / 10 | 1 / 1 | 2 | 2 | 0 | 0 | — | — |
| Premier média · temps bloquant (ms) | 10 / 10 | 52 / 50,5 | 89 | 58 | 31 | 34,8 | — | — |
| Premier média · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Page publique · délai (ms) | 660 – 901 | 744 – 841 |
| Page publique · TTFB (ms) | 16 – 24 | 7 – 14 |
| Page publique · FCP (ms) | 292 – 368 | 288 – 512 |
| Page publique · LCP (ms) | 456 – 576 | 436 – 512 |
| Page publique · CLS | 0 – 0 | 0 – 0 |
| Page publique · total transféré (octets) | 18 532 – 18 534 | 8 445 – 8 445 |
| Page publique · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Page publique · requêtes | 33 – 33 | 32 – 32 |
| Page publique · tâches longues | 0 – 2 | 0 – 1 |
| Page publique · temps bloquant (ms) | 0 – 41 | 0 – 14 |
| Page publique · requêtes anticipées | 2 – 2 | 0 – 0 |
| Page publique · volume anticipé (octets) | 2 581 – 2 583 | 0 – 0 |
| Page publique · erreurs | 0 – 0 | 0 – 0 |
| Premier média · délai (ms) | 360 – 528 | 354 – 471 |
| Premier média · total transféré (octets) | 182 134 – 349 169 | 174 634 – 264 901 |
| Premier média · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Premier média · requêtes | 3 – 3 | 3 – 3 |
| Premier média · tâches longues | 1 – 2 | 1 – 2 |
| Premier média · temps bloquant (ms) | 31 – 89 | 22 – 58 |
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

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Page publique · élément LCP | /monmono/paysage.svg × 10 | /monmono/paysage.svg × 10 |
| Page publique · Document (octets, p75) | 7 928 | 627 |
| Page publique · Fetch (octets, p75) | 3 392 | 817 |
| Page publique · Font (octets, p75) | 2 596 | 2 596 |
| Page publique · Image (octets, p75) | 4 673 | 3 114 |
| Page publique · Other (octets, p75) | 518 | 1 290 |
| Page publique · Script (octets, p75) | 0 | 0 |
| Page publique · Stylesheet (octets, p75) | 0 | 0 |
| Accueil direct · élément LCP | /monmono/ciel.svg × 10 | /monmono/ciel.svg × 10 |
| Accueil direct · Document (octets, p75) | 33 836 | 8 615 |
| Accueil direct · Fetch (octets, p75) | 13 454 | 0 |
| Accueil direct · Font (octets, p75) | 2 076 | 2 076 |
| Accueil direct · Image (octets, p75) | 1 557 | 1 557 |
| Accueil direct · Other (octets, p75) | 518 | 518 |
| Accueil direct · Script (octets, p75) | 0 | 0 |
| Accueil direct · Stylesheet (octets, p75) | 0 | 0 |
| Rechargement de Progression · élément LCP | P × 10 | P × 10 |
| Rechargement de Progression · Document (octets, p75) | 33 943 | 7 552 |
| Rechargement de Progression · Fetch (octets, p75) | 11 358 | 3 878 |
| Rechargement de Progression · Font (octets, p75) | 2 076 | 2 076 |
| Rechargement de Progression · Image (octets, p75) | 519 | 519 |
| Rechargement de Progression · Other (octets, p75) | 518 | 518 |
| Rechargement de Progression · Script (octets, p75) | 0 | 0 |
| Rechargement de Progression · Stylesheet (octets, p75) | 0 | 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · TTFB (ms) | 10 / 10 | 25 / 10 | 30 | 16 | 14 | 46,7 | — | — |
| Page publique · FCP (ms) | 10 / 10 | 266 / 508 | 456 | 656 | -200 | -43,9 | — | à répéter |
| Page publique · total transféré (octets) | 10 / 10 | 19 106,5 / 8 444 | 19 107 | 8 444 | 10 663 | 55,8 | — | — |
| Page publique · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Page publique · requêtes | 10 / 10 | 33 / 32 | 33 | 32 | 1 | 3 | — | — |
| Page publique · tâches longues | 10 / 10 | 2 / 1 | 3 | 2 | 1 | 33,3 | — | — |
| Page publique · temps bloquant (ms) | 10 / 10 | 83,5 / 61,5 | 137 | 142 | -5 | -3,6 | — | — |
| Page publique · requêtes anticipées | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Page publique · volume anticipé (octets) | 10 / 10 | 2 574,5 / 0 | 2 575 | 0 | 2 575 | 100 | — | — |
| Page publique · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil direct · TTFB (ms) | 10 / 10 | 28 / 25 | 38 | 33 | 5 | 13,2 | — | — |
| Accueil direct · FCP (ms) | 10 / 10 | 330 / 306 | 428 | 420 | 8 | 1,9 | — | — |
| Accueil direct · total transféré (octets) | 10 / 10 | 50 113,5 / 12 766 | 51 441 | 12 766 | 38 675 | 75,2 | — | — |
| Accueil direct · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil direct · requêtes | 10 / 10 | 34 / 24 | 35 | 24 | 11 | 31,4 | — | — |
| Accueil direct · tâches longues | 10 / 10 | 2 / 1 | 2 | 1 | 1 | 50 | — | — |
| Accueil direct · temps bloquant (ms) | 10 / 10 | 53,5 / 50 | 118 | 89 | 29 | 24,6 | — | — |
| Accueil direct · requêtes anticipées | 10 / 10 | 9 / 0 | 9 | 0 | 9 | 100 | — | — |
| Accueil direct · volume anticipé (octets) | 10 / 10 | 10 823,5 / 0 | 12 151 | 0 | 12 151 | 100 | — | — |
| Accueil direct · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · total transféré (octets) | 10 / 10 | 6 686 / 11 077 | 6 688 | 11 078 | -4 390 | -65,6 | — | — |
| Accueil → Paco · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · requêtes | 10 / 10 | 11 / 16 | 11 | 16 | -5 | -45,5 | — | — |
| Accueil → Paco · tâches longues | 10 / 10 | 2 / 1 | 2 | 2 | 0 | 0 | — | — |
| Accueil → Paco · temps bloquant (ms) | 10 / 10 | 198 / 71 | 266 | 111 | 155 | 58,3 | — | — |
| Accueil → Paco · requêtes anticipées | 10 / 10 | 0 / 2 | 0 | 2 | -2 | — | — | — |
| Accueil → Paco · volume anticipé (octets) | 10 / 10 | 0 / 1 844 | 0 | 1 844 | -1 844 | — | — | — |
| Accueil → Paco · erreurs | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Première réponse écrite simulée · total transféré (octets) | 10 / 10 | 2 872 / 3 822 | 4 510 | 3 822 | 688 | 15,3 | — | — |
| Première réponse écrite simulée · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · requêtes | 10 / 10 | 5 / 3 | 5 | 3 | 2 | 40 | — | — |
| Première réponse écrite simulée · tâches longues | 10 / 10 | 2,5 / 1,5 | 3 | 2 | 1 | 33,3 | — | — |
| Première réponse écrite simulée · temps bloquant (ms) | 10 / 10 | 262,5 / 66 | 277 | 94 | 183 | 66,1 | — | — |
| Première réponse écrite simulée · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · erreurs | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Audio simulé disponible · total transféré (octets) | 10 / 10 | 518 / 518 | 518 | 518 | 0 | 0 | — | — |
| Audio simulé disponible · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · requêtes | 10 / 10 | 1 / 1 | 1 | 1 | 0 | 0 | — | — |
| Audio simulé disponible · tâches longues | 10 / 10 | 2,5 / 1 | 3 | 3 | 0 | 0 | — | — |
| Audio simulé disponible · temps bloquant (ms) | 10 / 10 | 162 / 32,5 | 175 | 130 | 45 | 25,7 | — | — |
| Audio simulé disponible · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · total transféré (octets) | 10 / 10 | 5 649 / 1 821 | 5 650 | 1 821 | 3 829 | 67,8 | — | — |
| Paco → Progression · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · requêtes | 10 / 10 | 6 / 2 | 6 | 2 | 4 | 66,7 | — | — |
| Paco → Progression · tâches longues | 10 / 10 | 1 / 0 | 2 | 0 | 2 | 100 | — | — |
| Paco → Progression · temps bloquant (ms) | 10 / 10 | 18 / 0 | 31 | 0 | 31 | 100 | — | — |
| Paco → Progression · requêtes anticipées | 10 / 10 | 1 / 0 | 1 | 0 | 1 | 100 | — | — |
| Paco → Progression · volume anticipé (octets) | 10 / 10 | 1 701,5 / 0 | 1 703 | 0 | 1 703 | 100 | — | — |
| Paco → Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · total transféré (octets) | 10 / 10 | 3 808,5 / 3 797 | 3 809 | 3 798 | 11 | 0,3 | — | — |
| Progression → Accueil · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · requêtes | 10 / 10 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Progression → Accueil · tâches longues | 10 / 10 | 0 / 0 | 1 | 1 | 0 | 0 | — | — |
| Progression → Accueil · temps bloquant (ms) | 10 / 10 | 0 / 0 | 7 | 12 | -5 | -71,4 | — | — |
| Progression → Accueil · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · total transféré (octets) | 10 / 10 | 2 339 / 2 339 | 2 339 | 2 339 | 0 | 0 | — | — |
| Retour arrière · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · requêtes | 10 / 10 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Retour arrière · tâches longues | 10 / 10 | 1 / 0 | 1 | 0 | 1 | 100 | — | — |
| Retour arrière · temps bloquant (ms) | 10 / 10 | 8 / 0 | 31 | 0 | 31 | 100 | — | — |
| Retour arrière · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · TTFB (ms) | 10 / 10 | 22,5 / 23,5 | 27 | 37 | -10 | -37 | — | — |
| Rechargement de Progression · FCP (ms) | 10 / 10 | 284 / 298 | 320 | 424 | -104 | -32,5 | — | à répéter |
| Rechargement de Progression · total transféré (octets) | 10 / 10 | 47 834 / 14 542,5 | 48 414 | 14 543 | 33 871 | 70 | — | — |
| Rechargement de Progression · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · requêtes | 10 / 10 | 30,5 / 25 | 31 | 25 | 6 | 19,4 | — | — |
| Rechargement de Progression · tâches longues | 10 / 10 | 2 / 2 | 3 | 2 | 1 | 33,3 | — | — |
| Rechargement de Progression · temps bloquant (ms) | 10 / 10 | 55,5 / 42 | 185 | 106 | 79 | 42,7 | — | — |
| Rechargement de Progression · requêtes anticipées | 10 / 10 | 7 / 2 | 8 | 2 | 6 | 75 | — | — |
| Rechargement de Progression · volume anticipé (octets) | 10 / 10 | 9 473 / 2 574,5 | 9 477 | 2 575 | 6 902 | 72,8 | — | — |
| Rechargement de Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Page publique · délai (ms) | 835 – 1 104 | 902 – 1 110 |
| Page publique · TTFB (ms) | 24 – 30 | 6 – 16 |
| Page publique · FCP (ms) | 212 – 456 | 300 – 656 |
| Page publique · LCP (ms) | 812 – 964 | 484 – 656 |
| Page publique · CLS | 0 – 0,00221 | 0 – 0 |
| Page publique · total transféré (octets) | 19 105 – 19 107 | 8 444 – 8 444 |
| Page publique · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Page publique · requêtes | 33 – 33 | 32 – 32 |
| Page publique · tâches longues | 2 – 3 | 1 – 2 |
| Page publique · temps bloquant (ms) | 71 – 137 | 28 – 142 |
| Page publique · requêtes anticipées | 2 – 2 | 0 – 0 |
| Page publique · volume anticipé (octets) | 2 573 – 2 575 | 0 – 0 |
| Page publique · erreurs | 0 – 0 | 0 – 0 |
| Accueil direct · délai (ms) | 958 – 1 137 | 676 – 887 |
| Accueil direct · TTFB (ms) | 26 – 38 | 23 – 33 |
| Accueil direct · FCP (ms) | 248 – 428 | 236 – 420 |
| Accueil direct · LCP (ms) | 1 028 – 1 184 | 696 – 848 |
| Accueil direct · CLS | 0,0016 – 0,0016 | 0 – 0 |
| Accueil direct · total transféré (octets) | 48 955 – 51 441 | 12 766 – 12 766 |
| Accueil direct · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Accueil direct · requêtes | 34 – 35 | 24 – 24 |
| Accueil direct · tâches longues | 1 – 2 | 1 – 1 |
| Accueil direct · temps bloquant (ms) | 30 – 118 | 41 – 89 |
| Accueil direct · requêtes anticipées | 9 – 9 | 0 – 0 |
| Accueil direct · volume anticipé (octets) | 9 495 – 12 151 | 0 – 0 |
| Accueil direct · erreurs | 0 – 0 | 0 – 0 |
| Accueil → Paco · délai (ms) | 706 – 837 | 515 – 604 |
| Accueil → Paco · total transféré (octets) | 4 443 – 6 688 | 10 361 – 11 078 |
| Accueil → Paco · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Accueil → Paco · requêtes | 11 – 11 | 16 – 16 |
| Accueil → Paco · tâches longues | 2 – 2 | 1 – 2 |
| Accueil → Paco · temps bloquant (ms) | 158 – 266 | 51 – 111 |
| Accueil → Paco · requêtes anticipées | 0 – 0 | 2 – 2 |
| Accueil → Paco · volume anticipé (octets) | 0 – 0 | 1 844 – 1 844 |
| Accueil → Paco · erreurs | 2 – 2 | 0 – 0 |
| Première réponse écrite simulée · délai (ms) | 565 – 643 | 362 – 409 |
| Première réponse écrite simulée · total transféré (octets) | 1 569 – 4 510 | 3 822 – 3 822 |
| Première réponse écrite simulée · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · requêtes | 5 – 5 | 3 – 3 |
| Première réponse écrite simulée · tâches longues | 2 – 3 | 1 – 2 |
| Première réponse écrite simulée · temps bloquant (ms) | 245 – 277 | 49 – 94 |
| Première réponse écrite simulée · requêtes anticipées | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · erreurs | 2 – 2 | 0 – 0 |
| Audio simulé disponible · délai (ms) | 569 – 692 | 404 – 758 |
| Audio simulé disponible · total transféré (octets) | 518 – 518 | 518 – 518 |
| Audio simulé disponible · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes | 1 – 1 | 1 – 1 |
| Audio simulé disponible · tâches longues | 2 – 3 | 1 – 3 |
| Audio simulé disponible · temps bloquant (ms) | 126 – 175 | 2 – 130 |
| Audio simulé disponible · requêtes anticipées | 0 – 0 | 0 – 0 |
| Audio simulé disponible · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · erreurs | 0 – 0 | 0 – 0 |
| Paco → Progression · délai (ms) | 409 – 471 | 202 – 349 |
| Paco → Progression · total transféré (octets) | 3 526 – 5 650 | 1 821 – 1 821 |
| Paco → Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Paco → Progression · requêtes | 6 – 6 | 2 – 2 |
| Paco → Progression · tâches longues | 0 – 2 | 0 – 0 |
| Paco → Progression · temps bloquant (ms) | 0 – 31 | 0 – 0 |
| Paco → Progression · requêtes anticipées | 1 – 1 | 0 – 0 |
| Paco → Progression · volume anticipé (octets) | 1 700 – 1 703 | 0 – 0 |
| Paco → Progression · erreurs | 0 – 0 | 0 – 0 |
| Progression → Accueil · délai (ms) | 320 – 459 | 224 – 288 |
| Progression → Accueil · total transféré (octets) | 3 807 – 3 809 | 3 796 – 3 798 |
| Progression → Accueil · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes | 3 – 3 | 3 – 3 |
| Progression → Accueil · tâches longues | 0 – 1 | 0 – 1 |
| Progression → Accueil · temps bloquant (ms) | 0 – 7 | 0 – 12 |
| Progression → Accueil · requêtes anticipées | 0 – 0 | 0 – 0 |
| Progression → Accueil · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · erreurs | 0 – 0 | 0 – 0 |
| Retour arrière · délai (ms) | 272 – 349 | 251 – 286 |
| Retour arrière · total transféré (octets) | 2 339 – 2 339 | 1 821 – 2 339 |
| Retour arrière · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes | 3 – 3 | 2 – 3 |
| Retour arrière · tâches longues | 0 – 1 | 0 – 0 |
| Retour arrière · temps bloquant (ms) | 0 – 31 | 0 – 0 |
| Retour arrière · requêtes anticipées | 0 – 0 | 0 – 0 |
| Retour arrière · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · erreurs | 0 – 0 | 0 – 0 |
| Rechargement de Progression · délai (ms) | 927 – 1 180 | 819 – 1 159 |
| Rechargement de Progression · TTFB (ms) | 17 – 27 | 20 – 37 |
| Rechargement de Progression · FCP (ms) | 268 – 320 | 236 – 424 |
| Rechargement de Progression · LCP (ms) | 876 – 1 144 | 788 – 1 128 |
| Rechargement de Progression · CLS | 0,07674 – 0,07674 | 0 – 0,07674 |
| Rechargement de Progression · total transféré (octets) | 47 832 – 48 414 | 14 542 – 14 543 |
| Rechargement de Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Rechargement de Progression · requêtes | 30 – 31 | 25 – 25 |
| Rechargement de Progression · tâches longues | 2 – 3 | 1 – 2 |
| Rechargement de Progression · temps bloquant (ms) | 41 – 185 | 37 – 106 |
| Rechargement de Progression · requêtes anticipées | 7 – 8 | 2 – 2 |
| Rechargement de Progression · volume anticipé (octets) | 9 469 – 9 477 | 2 574 – 2 575 |
| Rechargement de Progression · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · ordinateur · cache vide · compte neuf

| Parcours | Échecs / essais avant → après | Erreurs avant → après |
|---|---:|---:|
| Accueil direct | 0/11 → 1/11 | 0 → 0 |
| Accueil → Paco | 0/11 → 1/11 | 22 → 0 |
| Première réponse écrite simulée | 0/11 → 1/11 | 20 → 0 |
| Audio simulé disponible | 0/11 → 1/11 | 1 → 0 |
| Paco → Progression | 0/11 → 1/11 | 0 → 0 |
| Progression → Accueil | 0/11 → 1/11 | 0 → 0 |
| Retour arrière | 0/11 → 1/11 | 0 → 0 |
| Rechargement de Progression | 0/11 → 1/11 | 0 → 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Accueil direct · délai (ms) | 11 / 10 | 1 304 / 1 090 | 1 423 | 1 439 | -16 | -1,1 | — | — |
| Accueil direct · LCP (ms) | 11 / 10 | 1 368 / 944 | 1 496 | 1 048 | 448 | 29,9 | — | — |
| Accueil direct · CLS | 11 / 10 | 0,00221 / 0,00221 | 0,00221 | 0,00221 | 0 | 0 | — | — |
| Accueil → Paco · délai (ms) | 11 / 10 | 289 / 322,5 | 337 | 423 | -86 | -25,5 | — | à répéter |
| Première réponse écrite simulée · délai (ms) | 11 / 10 | 194 / 203 | 214 | 213 | 1 | 0,5 | — | — |
| Audio simulé disponible · délai (ms) | 11 / 10 | 210 / 207 | 226 | 259 | -33 | -14,6 | — | — |
| Paco → Progression · délai (ms) | 11 / 10 | 172 / 98 | 179 | 115 | 64 | 35,8 | — | — |
| Progression → Accueil · délai (ms) | 11 / 10 | 134 / 114,5 | 144 | 126 | 18 | 12,5 | — | — |
| Retour arrière · délai (ms) | 11 / 10 | 112 / 127 | 125 | 132 | -7 | -5,6 | — | — |
| Rechargement de Progression · délai (ms) | 11 / 10 | 463 / 349 | 543 | 507 | 36 | 6,6 | — | — |
| Rechargement de Progression · LCP (ms) | 11 / 10 | 444 / 328 | 520 | 488 | 32 | 6,2 | — | — |
| Rechargement de Progression · CLS | 11 / 10 | 0,00012 / 0,00012 | 0,00012 | 0,00012 | 0 | 0 | — | — |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Accueil direct · élément LCP | /monmono/ciel.svg × 11 | /monmono/ciel.svg × 10 |
| Accueil direct · Document (octets, p75) | 5 933 | 6 651 |
| Accueil direct · Fetch (octets, p75) | 6 764 | 0 |
| Accueil direct · Font (octets, p75) | 72 080 | 72 080 |
| Accueil direct · Image (octets, p75) | 236 829 | 236 829 |
| Accueil direct · Other (octets, p75) | 886 | 886 |
| Accueil direct · Script (octets, p75) | 216 823 | 218 094 |
| Accueil direct · Stylesheet (octets, p75) | 19 479 | 19 427 |
| Rechargement de Progression · élément LCP | P × 11 | P × 10 |
| Rechargement de Progression · Document (octets, p75) | 6 046 | 6 058 |
| Rechargement de Progression · Fetch (octets, p75) | 7 536 | 2 495 |
| Rechargement de Progression · Font (octets, p75) | 2 076 | 2 076 |
| Rechargement de Progression · Image (octets, p75) | 519 | 519 |
| Rechargement de Progression · Other (octets, p75) | 518 | 518 |
| Rechargement de Progression · Script (octets, p75) | 0 | 0 |
| Rechargement de Progression · Stylesheet (octets, p75) | 0 | 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Accueil direct · TTFB (ms) | 11 / 10 | 86 / 135,5 | 223 | 154 | 69 | 30,9 | — | — |
| Accueil direct · FCP (ms) | 11 / 10 | 628 / 554 | 684 | 684 | 0 | 0 | — | — |
| Accueil direct · total transféré (octets) | 11 / 10 | 557 150 / 553 967 | 558 794 | 553 967 | 4 827 | 0,9 | — | — |
| Accueil direct · JavaScript (octets) | 11 / 10 | 216 823 / 218 094 | 216 823 | 218 094 | -1 271 | -0,6 | — | — |
| Accueil direct · requêtes | 11 / 10 | 33 / 24 | 33 | 24 | 9 | 27,3 | — | — |
| Accueil direct · tâches longues | 11 / 10 | 2 / 2,5 | 4 | 3 | 1 | 25 | — | — |
| Accueil direct · temps bloquant (ms) | 11 / 10 | 203 / 226 | 244 | 290 | -46 | -18,9 | — | — |
| Accueil direct · requêtes anticipées | 11 / 10 | 8 / 0 | 8 | 0 | 8 | 100 | — | — |
| Accueil direct · volume anticipé (octets) | 11 / 10 | 4 287 / 0 | 5 935 | 0 | 5 935 | 100 | — | — |
| Accueil direct · erreurs | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · total transféré (octets) | 11 / 10 | 36 621 / 47 957,5 | 36 623 | 49 029 | -12 406 | -33,9 | — | — |
| Accueil → Paco · JavaScript (octets) | 11 / 10 | 28 484 / 39 325 | 28 484 | 39 325 | -10 841 | -38,1 | — | — |
| Accueil → Paco · requêtes | 11 / 10 | 11 / 16 | 11 | 16 | -5 | -45,5 | — | — |
| Accueil → Paco · tâches longues | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · temps bloquant (ms) | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · requêtes anticipées | 11 / 10 | 0 / 2 | 0 | 2 | -2 | — | — | — |
| Accueil → Paco · volume anticipé (octets) | 11 / 10 | 0 / 925 | 0 | 925 | -925 | — | — | — |
| Accueil → Paco · erreurs | 11 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Première réponse écrite simulée · total transféré (octets) | 11 / 10 | 2 865 / 2 656 | 2 865 | 2 656 | 209 | 7,3 | — | — |
| Première réponse écrite simulée · JavaScript (octets) | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · requêtes | 11 / 10 | 5 / 3 | 5 | 3 | 2 | 40 | — | — |
| Première réponse écrite simulée · tâches longues | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · temps bloquant (ms) | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · requêtes anticipées | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · volume anticipé (octets) | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · erreurs | 11 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Audio simulé disponible · total transféré (octets) | 11 / 10 | 518 / 518 | 518 | 518 | 0 | 0 | — | — |
| Audio simulé disponible · JavaScript (octets) | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · requêtes | 11 / 10 | 1 / 1 | 1 | 1 | 0 | 0 | — | — |
| Audio simulé disponible · tâches longues | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · temps bloquant (ms) | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · requêtes anticipées | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · volume anticipé (octets) | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · erreurs | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · total transféré (octets) | 11 / 10 | 11 790 / 1 347 | 13 917 | 1 347 | 12 570 | 90,3 | — | — |
| Paco → Progression · JavaScript (octets) | 11 / 10 | 10 443 / 0 | 10 443 | 0 | 10 443 | 100 | — | — |
| Paco → Progression · requêtes | 11 / 10 | 5 / 2 | 5 | 2 | 3 | 60 | — | — |
| Paco → Progression · tâches longues | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · temps bloquant (ms) | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · requêtes anticipées | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · volume anticipé (octets) | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · erreurs | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · total transféré (octets) | 11 / 10 | 2 617 / 2 298 | 3 334 | 3 321 | 13 | 0,4 | — | — |
| Progression → Accueil · JavaScript (octets) | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · requêtes | 11 / 10 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Progression → Accueil · tâches longues | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · temps bloquant (ms) | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · requêtes anticipées | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · volume anticipé (octets) | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · erreurs | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · total transféré (octets) | 11 / 10 | 1 347 / 1 347 | 1 347 | 1 865 | -518 | -38,5 | — | — |
| Retour arrière · JavaScript (octets) | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · requêtes | 11 / 10 | 2 / 2 | 2 | 3 | -1 | -50 | — | — |
| Retour arrière · tâches longues | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · temps bloquant (ms) | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · requêtes anticipées | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · volume anticipé (octets) | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · erreurs | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · TTFB (ms) | 11 / 10 | 23 / 29,5 | 27 | 48 | -21 | -77,8 | — | — |
| Rechargement de Progression · FCP (ms) | 11 / 10 | 136 / 192 | 200 | 208 | -8 | -4 | — | — |
| Rechargement de Progression · total transféré (octets) | 11 / 10 | 15 503 / 11 288 | 16 699 | 11 666 | 5 033 | 30,1 | — | — |
| Rechargement de Progression · JavaScript (octets) | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · requêtes | 11 / 10 | 30 / 25 | 30 | 25 | 5 | 16,7 | — | — |
| Rechargement de Progression · tâches longues | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · temps bloquant (ms) | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · requêtes anticipées | 11 / 10 | 7 / 2 | 7 | 2 | 5 | 71,4 | — | — |
| Rechargement de Progression · volume anticipé (octets) | 11 / 10 | 5 515 / 1 287 | 6 707 | 1 666 | 5 041 | 75,2 | — | — |
| Rechargement de Progression · erreurs | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Accueil direct · délai (ms) | 1 180 – 1 423 | 1 006 – 1 439 |
| Accueil direct · TTFB (ms) | 64 – 223 | 87 – 154 |
| Accueil direct · FCP (ms) | 488 – 684 | 472 – 684 |
| Accueil direct · LCP (ms) | 1 220 – 1 496 | 856 – 1 048 |
| Accueil direct · CLS | 0,00221 – 0,00221 | 0,00221 – 0,00221 |
| Accueil direct · total transféré (octets) | 555 301 – 558 794 | 553 967 – 553 967 |
| Accueil direct · JavaScript (octets) | 216 823 – 216 823 | 218 094 – 218 094 |
| Accueil direct · requêtes | 33 – 33 | 24 – 24 |
| Accueil direct · tâches longues | 2 – 4 | 2 – 3 |
| Accueil direct · temps bloquant (ms) | 136 – 244 | 163 – 290 |
| Accueil direct · requêtes anticipées | 8 – 8 | 0 – 0 |
| Accueil direct · volume anticipé (octets) | 2 442 – 5 935 | 0 – 0 |
| Accueil direct · erreurs | 0 – 0 | 0 – 0 |
| Accueil → Paco · délai (ms) | 272 – 337 | 273 – 423 |
| Accueil → Paco · total transféré (octets) | 35 894 – 36 623 | 47 245 – 49 029 |
| Accueil → Paco · JavaScript (octets) | 28 484 – 28 484 | 39 325 – 39 325 |
| Accueil → Paco · requêtes | 11 – 11 | 16 – 16 |
| Accueil → Paco · tâches longues | 0 – 0 | 0 – 0 |
| Accueil → Paco · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Accueil → Paco · requêtes anticipées | 0 – 0 | 2 – 2 |
| Accueil → Paco · volume anticipé (octets) | 0 – 0 | 0 – 925 |
| Accueil → Paco · erreurs | 2 – 2 | 0 – 0 |
| Première réponse écrite simulée · délai (ms) | 182 – 214 | 196 – 213 |
| Première réponse écrite simulée · total transféré (octets) | 2 041 – 2 865 | 2 656 – 2 656 |
| Première réponse écrite simulée · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · requêtes | 5 – 5 | 3 – 3 |
| Première réponse écrite simulée · tâches longues | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · requêtes anticipées | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · erreurs | 2 – 2 | 0 – 0 |
| Audio simulé disponible · délai (ms) | 202 – 226 | 178 – 259 |
| Audio simulé disponible · total transféré (octets) | 518 – 518 | 518 – 518 |
| Audio simulé disponible · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes | 1 – 1 | 1 – 1 |
| Audio simulé disponible · tâches longues | 0 – 0 | 0 – 0 |
| Audio simulé disponible · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes anticipées | 0 – 0 | 0 – 0 |
| Audio simulé disponible · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · erreurs | 0 – 0 | 0 – 0 |
| Paco → Progression · délai (ms) | 161 – 179 | 96 – 115 |
| Paco → Progression · total transféré (octets) | 11 790 – 13 917 | 1 347 – 1 347 |
| Paco → Progression · JavaScript (octets) | 10 443 – 10 443 | 0 – 0 |
| Paco → Progression · requêtes | 5 – 5 | 2 – 2 |
| Paco → Progression · tâches longues | 0 – 0 | 0 – 0 |
| Paco → Progression · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Paco → Progression · requêtes anticipées | 0 – 0 | 0 – 0 |
| Paco → Progression · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Paco → Progression · erreurs | 0 – 0 | 0 – 0 |
| Progression → Accueil · délai (ms) | 123 – 144 | 97 – 126 |
| Progression → Accueil · total transféré (octets) | 1 347 – 3 334 | 1 347 – 3 321 |
| Progression → Accueil · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes | 3 – 3 | 3 – 3 |
| Progression → Accueil · tâches longues | 0 – 0 | 0 – 0 |
| Progression → Accueil · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes anticipées | 0 – 0 | 0 – 0 |
| Progression → Accueil · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · erreurs | 0 – 0 | 0 – 0 |
| Retour arrière · délai (ms) | 98 – 125 | 122 – 132 |
| Retour arrière · total transféré (octets) | 1 347 – 1 347 | 1 347 – 1 865 |
| Retour arrière · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes | 2 – 2 | 2 – 3 |
| Retour arrière · tâches longues | 0 – 0 | 0 – 0 |
| Retour arrière · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes anticipées | 0 – 0 | 0 – 0 |
| Retour arrière · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · erreurs | 0 – 0 | 0 – 0 |
| Rechargement de Progression · délai (ms) | 298 – 543 | 308 – 507 |
| Rechargement de Progression · TTFB (ms) | 17 – 27 | 21 – 48 |
| Rechargement de Progression · FCP (ms) | 124 – 200 | 124 – 208 |
| Rechargement de Progression · LCP (ms) | 280 – 520 | 288 – 488 |
| Rechargement de Progression · CLS | 0,00012 – 0,00012 | 0,00012 – 0,00012 |
| Rechargement de Progression · total transféré (octets) | 13 570 – 16 699 | 10 502 – 11 666 |
| Rechargement de Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Rechargement de Progression · requêtes | 30 – 30 | 25 – 25 |
| Rechargement de Progression · tâches longues | 0 – 0 | 0 – 0 |
| Rechargement de Progression · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Rechargement de Progression · requêtes anticipées | 7 – 7 | 2 – 2 |
| Rechargement de Progression · volume anticipé (octets) | 3 582 – 6 707 | 502 – 1 666 |
| Rechargement de Progression · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · ordinateur · cache vide · invité

| Parcours | Échecs / essais avant → après | Erreurs avant → après |
|---|---:|---:|
| Page publique | 1/11 → 1/11 | 0 → 0 |
| Premier média | 1/11 → 1/11 | 0 → 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · délai (ms) | 10 / 10 | 1 448,5 / 1 283,5 | 1 635 | 1 583 | 52 | 3,2 | — | — |
| Page publique · LCP (ms) | 10 / 10 | 994 / 936 | 1 296 | 1 188 | 108 | 8,3 | — | — |
| Page publique · CLS | 10 / 10 | 0,0021 / 0,0021 | 0,0021 | 0,0021 | 0 | 0 | — | — |
| Premier média · délai (ms) | 10 / 10 | 418,5 / 392,5 | 477 | 447 | 30 | 6,3 | — | — |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Page publique · élément LCP | /monmono/paco-conseil.webp × 10 | /monmono/paco-conseil.webp × 10 |
| Page publique · Document (octets, p75) | 7 347 | 7 030 |
| Page publique · Fetch (octets, p75) | 3 400 | 817 |
| Page publique · Font (octets, p75) | 138 922 | 138 922 |
| Page publique · Image (octets, p75) | 719 483 | 307 951 |
| Page publique · Other (octets, p75) | 886 | 1 659 |
| Page publique · Script (octets, p75) | 174 411 | 175 469 |
| Page publique · Stylesheet (octets, p75) | 26 697 | 26 685 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · TTFB (ms) | 10 / 10 | 88 / 30,5 | 106 | 78 | 28 | 26,4 | — | — |
| Page publique · FCP (ms) | 10 / 10 | 896 / 794 | 1 032 | 920 | 112 | 10,9 | — | — |
| Page publique · total transféré (octets) | 10 / 10 | 1 070 787,5 / 658 533 | 1 071 146 | 658 533 | 412 613 | 38,5 | — | — |
| Page publique · JavaScript (octets) | 10 / 10 | 174 411 / 175 469 | 174 411 | 175 469 | -1 058 | -0,6 | — | — |
| Page publique · requêtes | 10 / 10 | 33 / 32 | 33 | 32 | 1 | 3 | — | — |
| Page publique · tâches longues | 10 / 10 | 2 / 2 | 3 | 3 | 0 | 0 | — | — |
| Page publique · temps bloquant (ms) | 10 / 10 | 217 / 240 | 279 | 465 | -186 | -66,7 | — | à répéter |
| Page publique · requêtes anticipées | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Page publique · volume anticipé (octets) | 10 / 10 | 2 224,5 / 0 | 2 583 | 0 | 2 583 | 100 | — | — |
| Page publique · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · total transféré (octets) | 10 / 10 | 2 267 920 / 2 226 316 | 2 567 426 | 2 563 330 | 4 096 | 0,2 | — | — |
| Premier média · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · requêtes | 10 / 10 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Premier média · tâches longues | 10 / 10 | 1 / 0 | 2 | 1 | 1 | 50 | — | — |
| Premier média · temps bloquant (ms) | 10 / 10 | 18,5 / 0 | 45 | 15 | 30 | 66,7 | — | — |
| Premier média · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Page publique · délai (ms) | 1 146 – 1 635 | 1 132 – 1 583 |
| Page publique · TTFB (ms) | 72 – 106 | 22 – 78 |
| Page publique · FCP (ms) | 760 – 1 032 | 728 – 920 |
| Page publique · LCP (ms) | 944 – 1 296 | 804 – 1 188 |
| Page publique · CLS | 0,0021 – 0,0021 | 0,0021 – 0,0021 |
| Page publique · total transféré (octets) | 1 069 476 – 1 071 146 | 658 533 – 658 533 |
| Page publique · JavaScript (octets) | 174 411 – 174 411 | 175 469 – 175 469 |
| Page publique · requêtes | 33 – 33 | 32 – 32 |
| Page publique · tâches longues | 1 – 3 | 1 – 3 |
| Page publique · temps bloquant (ms) | 117 – 279 | 163 – 465 |
| Page publique · requêtes anticipées | 2 – 2 | 0 – 0 |
| Page publique · volume anticipé (octets) | 913 – 2 583 | 0 – 0 |
| Page publique · erreurs | 0 – 0 | 0 – 0 |
| Premier média · délai (ms) | 387 – 477 | 346 – 447 |
| Premier média · total transféré (octets) | 1 989 426 – 2 567 426 | 1 808 426 – 2 563 330 |
| Premier média · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Premier média · requêtes | 3 – 3 | 3 – 3 |
| Premier média · tâches longues | 1 – 2 | 0 – 1 |
| Premier média · temps bloquant (ms) | 12 – 45 | 0 – 15 |
| Premier média · requêtes anticipées | 0 – 0 | 0 – 0 |
| Premier média · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Premier média · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · ordinateur · cache vide · historique volumineux

| Parcours | Échecs / essais avant → après | Erreurs avant → après |
|---|---:|---:|
| Page publique | 0/11 → 0/11 | 0 → 0 |
| Accueil direct | 0/11 → 0/11 | 0 → 0 |
| Accueil → Paco | 0/11 → 0/11 | 22 → 0 |
| Première réponse écrite simulée | 0/11 → 0/11 | 18 → 0 |
| Audio simulé disponible | 0/11 → 0/11 | 2 → 0 |
| Paco → Progression | 0/11 → 0/11 | 0 → 0 |
| Progression → Accueil | 0/11 → 0/11 | 0 → 0 |
| Retour arrière | 0/11 → 0/11 | 0 → 0 |
| Rechargement de Progression | 0/11 → 0/11 | 0 → 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · délai (ms) | 11 / 11 | 1 290 / 1 256 | 1 434 | 1 593 | -159 | -11,1 | — | à répéter |
| Page publique · LCP (ms) | 11 / 11 | 1 024 / 960 | 1 200 | 1 100 | 100 | 8,3 | — | — |
| Page publique · CLS | 11 / 11 | 0,0021 / 0,0021 | 0,0021 | 0,0021 | 0 | 0 | — | à répéter |
| Accueil direct · délai (ms) | 11 / 11 | 1 355 / 1 122 | 1 385 | 1 295 | 90 | 6,5 | — | — |
| Accueil direct · LCP (ms) | 11 / 11 | 1 356 / 980 | 1 456 | 1 104 | 352 | 24,2 | — | — |
| Accueil direct · CLS | 11 / 11 | 0,00143 / 0,00144 | 0,00143 | 0,00144 | -0,00001 | -0,7 | — | à répéter |
| Accueil → Paco · délai (ms) | 11 / 11 | 325 / 354 | 425 | 381 | 44 | 10,4 | — | — |
| Première réponse écrite simulée · délai (ms) | 11 / 11 | 252 / 201 | 296 | 214 | 82 | 27,7 | — | — |
| Audio simulé disponible · délai (ms) | 11 / 11 | 224 / 226 | 264 | 260 | 4 | 1,5 | — | — |
| Paco → Progression · délai (ms) | 11 / 11 | 178 / 111 | 242 | 153 | 89 | 36,8 | — | — |
| Progression → Accueil · délai (ms) | 11 / 11 | 113 / 123 | 146 | 144 | 2 | 1,4 | — | — |
| Retour arrière · délai (ms) | 11 / 11 | 137 / 125 | 160 | 145 | 15 | 9,4 | — | — |
| Rechargement de Progression · délai (ms) | 11 / 11 | 590 / 508 | 716 | 595 | 121 | 16,9 | — | — |
| Rechargement de Progression · LCP (ms) | 11 / 11 | 584 / 496 | 708 | 576 | 132 | 18,6 | — | — |
| Rechargement de Progression · CLS | 11 / 11 | 0,01333 / 0,01333 | 0,01333 | 0,01333 | 0 | 0 | — | — |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Page publique · élément LCP | /monmono/paco-conseil.webp × 11 | /monmono/paco-conseil.webp × 11 |
| Page publique · Document (octets, p75) | 7 928 | 7 030 |
| Page publique · Fetch (octets, p75) | 3 392 | 817 |
| Page publique · Font (octets, p75) | 138 922 | 138 922 |
| Page publique · Image (octets, p75) | 719 483 | 307 951 |
| Page publique · Other (octets, p75) | 886 | 1 658 |
| Page publique · Script (octets, p75) | 174 411 | 175 469 |
| Page publique · Stylesheet (octets, p75) | 26 697 | 26 685 |
| Accueil direct · élément LCP | /monmono/ciel.svg × 11 | /monmono/ciel.svg × 11 |
| Accueil direct · Document (octets, p75) | 33 836 | 8 615 |
| Accueil direct · Fetch (octets, p75) | 6 375 | 0 |
| Accueil direct · Font (octets, p75) | 72 080 | 72 080 |
| Accueil direct · Image (octets, p75) | 236 829 | 236 829 |
| Accueil direct · Other (octets, p75) | 886 | 886 |
| Accueil direct · Script (octets, p75) | 216 823 | 218 094 |
| Accueil direct · Stylesheet (octets, p75) | 19 479 | 19 427 |
| Rechargement de Progression · élément LCP | P × 11 | P × 11 |
| Rechargement de Progression · Document (octets, p75) | 33 943 | 7 552 |
| Rechargement de Progression · Fetch (octets, p75) | 9 076 | 3 878 |
| Rechargement de Progression · Font (octets, p75) | 2 076 | 2 076 |
| Rechargement de Progression · Image (octets, p75) | 519 | 519 |
| Rechargement de Progression · Other (octets, p75) | 518 | 518 |
| Rechargement de Progression · Script (octets, p75) | 0 | 0 |
| Rechargement de Progression · Stylesheet (octets, p75) | 0 | 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · TTFB (ms) | 11 / 11 | 82 / 28 | 93 | 38 | 55 | 59,1 | — | — |
| Page publique · FCP (ms) | 11 / 11 | 480 / 868 | 512 | 960 | -448 | -87,5 | — | à répéter |
| Page publique · total transféré (octets) | 11 / 11 | 1 070 053 / 658 532 | 1 071 719 | 658 532 | 413 187 | 38,6 | — | — |
| Page publique · JavaScript (octets) | 11 / 11 | 174 411 / 175 469 | 174 411 | 175 469 | -1 058 | -0,6 | — | — |
| Page publique · requêtes | 11 / 11 | 33 / 32 | 33 | 32 | 1 | 3 | — | — |
| Page publique · tâches longues | 11 / 11 | 3 / 1 | 5 | 3 | 2 | 40 | — | — |
| Page publique · temps bloquant (ms) | 11 / 11 | 223 / 317 | 311 | 383 | -72 | -23,2 | — | à répéter |
| Page publique · requêtes anticipées | 11 / 11 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Page publique · volume anticipé (octets) | 11 / 11 | 909 / 0 | 2 575 | 0 | 2 575 | 100 | — | — |
| Page publique · erreurs | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil direct · TTFB (ms) | 11 / 11 | 97 / 111 | 164 | 142 | 22 | 13,4 | — | — |
| Accueil direct · FCP (ms) | 11 / 11 | 532 / 584 | 588 | 676 | -88 | -15 | — | à répéter |
| Accueil direct · total transféré (octets) | 11 / 11 | 585 706 / 555 931 | 586 308 | 555 931 | 30 377 | 5,2 | — | — |
| Accueil direct · JavaScript (octets) | 11 / 11 | 216 823 / 218 094 | 216 823 | 218 094 | -1 271 | -0,6 | — | — |
| Accueil direct · requêtes | 11 / 11 | 34 / 24 | 34 | 24 | 10 | 29,4 | — | — |
| Accueil direct · tâches longues | 11 / 11 | 2 / 3 | 3 | 4 | -1 | -33,3 | — | — |
| Accueil direct · temps bloquant (ms) | 11 / 11 | 148 / 202 | 264 | 339 | -75 | -28,4 | — | à répéter |
| Accueil direct · requêtes anticipées | 11 / 11 | 9 / 0 | 9 | 0 | 9 | 100 | — | — |
| Accueil direct · volume anticipé (octets) | 11 / 11 | 4 470 / 0 | 5 072 | 0 | 5 072 | 100 | — | — |
| Accueil direct · erreurs | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · total transféré (octets) | 11 / 11 | 37 788 / 50 770 | 37 788 | 52 095 | -14 307 | -37,9 | — | — |
| Accueil → Paco · JavaScript (octets) | 11 / 11 | 28 484 / 39 325 | 28 484 | 39 325 | -10 841 | -38,1 | — | — |
| Accueil → Paco · requêtes | 11 / 11 | 11 / 16 | 11 | 16 | -5 | -45,5 | — | — |
| Accueil → Paco · tâches longues | 11 / 11 | 0 / 0 | 1 | 1 | 0 | 0 | — | — |
| Accueil → Paco · temps bloquant (ms) | 11 / 11 | 0 / 0 | 30 | 27 | 3 | 10 | — | — |
| Accueil → Paco · requêtes anticipées | 11 / 11 | 0 / 2 | 0 | 2 | -2 | — | — | — |
| Accueil → Paco · volume anticipé (octets) | 11 / 11 | 0 / 925 | 0 | 925 | -925 | — | — | — |
| Accueil → Paco · erreurs | 11 / 11 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Première réponse écrite simulée · total transféré (octets) | 11 / 11 | 4 510 / 3 822 | 4 510 | 3 822 | 688 | 15,3 | — | — |
| Première réponse écrite simulée · JavaScript (octets) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · requêtes | 11 / 11 | 5 / 3 | 5 | 3 | 2 | 40 | — | — |
| Première réponse écrite simulée · tâches longues | 11 / 11 | 0 / 0 | 1 | 0 | 1 | 100 | — | — |
| Première réponse écrite simulée · temps bloquant (ms) | 11 / 11 | 0 / 0 | 14 | 0 | 14 | 100 | — | — |
| Première réponse écrite simulée · requêtes anticipées | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · volume anticipé (octets) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · erreurs | 11 / 11 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Audio simulé disponible · total transféré (octets) | 11 / 11 | 518 / 518 | 518 | 518 | 0 | 0 | — | — |
| Audio simulé disponible · JavaScript (octets) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · requêtes | 11 / 11 | 1 / 1 | 1 | 1 | 0 | 0 | — | — |
| Audio simulé disponible · tâches longues | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · temps bloquant (ms) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · requêtes anticipées | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · volume anticipé (octets) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · erreurs | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · total transféré (octets) | 11 / 11 | 14 931 / 1 821 | 16 096 | 1 821 | 14 275 | 88,7 | — | — |
| Paco → Progression · JavaScript (octets) | 11 / 11 | 10 443 / 0 | 10 443 | 0 | 10 443 | 100 | — | — |
| Paco → Progression · requêtes | 11 / 11 | 6 / 2 | 6 | 2 | 4 | 66,7 | — | — |
| Paco → Progression · tâches longues | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · temps bloquant (ms) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · requêtes anticipées | 11 / 11 | 1 / 0 | 1 | 0 | 1 | 100 | — | — |
| Paco → Progression · volume anticipé (octets) | 11 / 11 | 1 702 / 0 | 1 705 | 0 | 1 705 | 100 | — | — |
| Paco → Progression · erreurs | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · total transféré (octets) | 11 / 11 | 3 806 / 2 623 | 3 808 | 3 796 | 12 | 0,3 | — | — |
| Progression → Accueil · JavaScript (octets) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · requêtes | 11 / 11 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Progression → Accueil · tâches longues | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · temps bloquant (ms) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · requêtes anticipées | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · volume anticipé (octets) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · erreurs | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · total transféré (octets) | 11 / 11 | 1 821 / 1 821 | 2 339 | 1 821 | 518 | 22,1 | — | — |
| Retour arrière · JavaScript (octets) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · requêtes | 11 / 11 | 2 / 2 | 3 | 2 | 1 | 33,3 | — | — |
| Retour arrière · tâches longues | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · temps bloquant (ms) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · requêtes anticipées | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · volume anticipé (octets) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · erreurs | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · TTFB (ms) | 11 / 11 | 19 / 35 | 27 | 50 | -23 | -85,2 | — | — |
| Rechargement de Progression · FCP (ms) | 11 / 11 | 128 / 180 | 176 | 212 | -36 | -20,5 | — | — |
| Rechargement de Progression · total transféré (octets) | 11 / 11 | 43 582 / 14 542 | 46 132 | 14 543 | 31 589 | 68,5 | — | — |
| Rechargement de Progression · JavaScript (octets) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · requêtes | 11 / 11 | 30 / 25 | 30 | 25 | 5 | 16,7 | — | — |
| Rechargement de Progression · tâches longues | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · temps bloquant (ms) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · requêtes anticipées | 11 / 11 | 7 / 2 | 7 | 2 | 5 | 71,4 | — | — |
| Rechargement de Progression · volume anticipé (octets) | 11 / 11 | 5 223 / 2 574 | 7 773 | 2 575 | 5 198 | 66,9 | — | — |
| Rechargement de Progression · erreurs | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Page publique · délai (ms) | 1 055 – 1 434 | 1 144 – 1 593 |
| Page publique · TTFB (ms) | 74 – 93 | 18 – 38 |
| Page publique · FCP (ms) | 388 – 512 | 704 – 960 |
| Page publique · LCP (ms) | 952 – 1 200 | 936 – 1 100 |
| Page publique · CLS | 0,0021 – 0,0021 | 0,0021 – 0,0021 |
| Page publique · total transféré (octets) | 1 069 645 – 1 071 719 | 658 532 – 658 532 |
| Page publique · JavaScript (octets) | 174 411 – 174 411 | 175 469 – 175 469 |
| Page publique · requêtes | 33 – 33 | 32 – 32 |
| Page publique · tâches longues | 3 – 5 | 1 – 3 |
| Page publique · temps bloquant (ms) | 174 – 311 | 221 – 383 |
| Page publique · requêtes anticipées | 2 – 2 | 0 – 0 |
| Page publique · volume anticipé (octets) | 501 – 2 575 | 0 – 0 |
| Page publique · erreurs | 0 – 0 | 0 – 0 |
| Accueil direct · délai (ms) | 1 100 – 1 385 | 985 – 1 295 |
| Accueil direct · TTFB (ms) | 72 – 164 | 107 – 142 |
| Accueil direct · FCP (ms) | 500 – 588 | 472 – 676 |
| Accueil direct · LCP (ms) | 1 176 – 1 456 | 836 – 1 104 |
| Accueil direct · CLS | 0,00143 – 0,00143 | 0,00143 – 0,00144 |
| Accueil direct · total transféré (octets) | 584 872 – 586 308 | 555 432 – 555 931 |
| Accueil direct · JavaScript (octets) | 216 823 – 216 823 | 218 094 – 218 094 |
| Accueil direct · requêtes | 34 – 34 | 24 – 24 |
| Accueil direct · tâches longues | 1 – 3 | 3 – 4 |
| Accueil direct · temps bloquant (ms) | 119 – 264 | 145 – 339 |
| Accueil direct · requêtes anticipées | 9 – 9 | 0 – 0 |
| Accueil direct · volume anticipé (octets) | 3 576 – 5 072 | 0 – 0 |
| Accueil direct · erreurs | 0 – 0 | 0 – 0 |
| Accueil → Paco · délai (ms) | 276 – 425 | 286 – 381 |
| Accueil → Paco · total transféré (octets) | 37 066 – 37 788 | 49 450 – 52 095 |
| Accueil → Paco · JavaScript (octets) | 28 484 – 28 484 | 39 325 – 39 325 |
| Accueil → Paco · requêtes | 11 – 11 | 16 – 16 |
| Accueil → Paco · tâches longues | 0 – 1 | 0 – 1 |
| Accueil → Paco · temps bloquant (ms) | 0 – 30 | 0 – 27 |
| Accueil → Paco · requêtes anticipées | 0 – 0 | 2 – 2 |
| Accueil → Paco · volume anticipé (octets) | 0 – 0 | 925 – 925 |
| Accueil → Paco · erreurs | 2 – 2 | 0 – 0 |
| Première réponse écrite simulée · délai (ms) | 233 – 296 | 193 – 214 |
| Première réponse écrite simulée · total transféré (octets) | 984 – 4 510 | 3 822 – 3 822 |
| Première réponse écrite simulée · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · requêtes | 5 – 5 | 3 – 3 |
| Première réponse écrite simulée · tâches longues | 0 – 1 | 0 – 0 |
| Première réponse écrite simulée · temps bloquant (ms) | 0 – 14 | 0 – 0 |
| Première réponse écrite simulée · requêtes anticipées | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · erreurs | 2 – 2 | 0 – 0 |
| Audio simulé disponible · délai (ms) | 209 – 264 | 194 – 260 |
| Audio simulé disponible · total transféré (octets) | 518 – 518 | 518 – 518 |
| Audio simulé disponible · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes | 1 – 1 | 1 – 1 |
| Audio simulé disponible · tâches longues | 0 – 0 | 0 – 0 |
| Audio simulé disponible · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes anticipées | 0 – 0 | 0 – 0 |
| Audio simulé disponible · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · erreurs | 0 – 0 | 0 – 0 |
| Paco → Progression · délai (ms) | 158 – 242 | 89 – 153 |
| Paco → Progression · total transféré (octets) | 13 969 – 16 096 | 1 821 – 1 821 |
| Paco → Progression · JavaScript (octets) | 10 443 – 10 443 | 0 – 0 |
| Paco → Progression · requêtes | 6 – 6 | 2 – 2 |
| Paco → Progression · tâches longues | 0 – 0 | 0 – 0 |
| Paco → Progression · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Paco → Progression · requêtes anticipées | 1 – 1 | 0 – 0 |
| Paco → Progression · volume anticipé (octets) | 0 – 1 705 | 0 – 0 |
| Paco → Progression · erreurs | 0 – 0 | 0 – 0 |
| Progression → Accueil · délai (ms) | 111 – 146 | 91 – 144 |
| Progression → Accueil · total transféré (octets) | 1 821 – 3 808 | 2 472 – 3 796 |
| Progression → Accueil · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes | 3 – 3 | 3 – 3 |
| Progression → Accueil · tâches longues | 0 – 0 | 0 – 0 |
| Progression → Accueil · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes anticipées | 0 – 0 | 0 – 0 |
| Progression → Accueil · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · erreurs | 0 – 0 | 0 – 0 |
| Retour arrière · délai (ms) | 112 – 160 | 107 – 145 |
| Retour arrière · total transféré (octets) | 1 821 – 2 339 | 1 821 – 1 821 |
| Retour arrière · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes | 2 – 3 | 2 – 2 |
| Retour arrière · tâches longues | 0 – 0 | 0 – 0 |
| Retour arrière · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes anticipées | 0 – 0 | 0 – 0 |
| Retour arrière · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · erreurs | 0 – 0 | 0 – 0 |
| Rechargement de Progression · délai (ms) | 542 – 716 | 311 – 595 |
| Rechargement de Progression · TTFB (ms) | 15 – 27 | 20 – 50 |
| Rechargement de Progression · FCP (ms) | 124 – 176 | 136 – 212 |
| Rechargement de Progression · LCP (ms) | 540 – 708 | 312 – 576 |
| Rechargement de Progression · CLS | 0,01333 – 0,01333 | 0,01333 – 0,01333 |
| Rechargement de Progression · total transféré (octets) | 40 066 – 46 132 | 13 633 – 14 543 |
| Rechargement de Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Rechargement de Progression · requêtes | 30 – 30 | 25 – 25 |
| Rechargement de Progression · tâches longues | 0 – 0 | 0 – 0 |
| Rechargement de Progression · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Rechargement de Progression · requêtes anticipées | 7 – 7 | 2 – 2 |
| Rechargement de Progression · volume anticipé (octets) | 1 707 – 7 773 | 1 665 – 2 575 |
| Rechargement de Progression · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · ordinateur · cache chaud · compte neuf

| Parcours | Échecs / essais avant → après | Erreurs avant → après |
|---|---:|---:|
| Accueil direct | 0/11 → 1/11 | 0 → 0 |
| Accueil → Paco | 0/11 → 1/11 | 22 → 0 |
| Première réponse écrite simulée | 0/11 → 1/11 | 22 → 0 |
| Audio simulé disponible | 0/11 → 1/11 | 0 → 0 |
| Paco → Progression | 0/11 → 1/11 | 0 → 0 |
| Progression → Accueil | 0/11 → 1/11 | 0 → 0 |
| Retour arrière | 0/11 → 1/11 | 0 → 0 |
| Rechargement de Progression | 0/11 → 1/11 | 0 → 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Accueil direct · délai (ms) | 11 / 10 | 514 / 430,5 | 581 | 487 | 94 | 16,2 | — | — |
| Accueil direct · LCP (ms) | 11 / 10 | 524 / 436 | 584 | 480 | 104 | 17,8 | — | — |
| Accueil direct · CLS | 11 / 10 | 0,00221 / 0,00221 | 0,00221 | 0,00221 | 0 | 0 | — | à répéter |
| Accueil → Paco · délai (ms) | 11 / 10 | 165 / 188,5 | 210 | 212 | -2 | -1 | — | — |
| Première réponse écrite simulée · délai (ms) | 11 / 10 | 188 / 186 | 210 | 200 | 10 | 4,8 | — | — |
| Audio simulé disponible · délai (ms) | 11 / 10 | 204 / 192 | 215 | 229 | -14 | -6,5 | — | — |
| Paco → Progression · délai (ms) | 11 / 10 | 155 / 104,5 | 179 | 162 | 17 | 9,5 | — | — |
| Progression → Accueil · délai (ms) | 11 / 10 | 114 / 107,5 | 129 | 125 | 4 | 3,1 | — | — |
| Retour arrière · délai (ms) | 11 / 10 | 134 / 117 | 181 | 128 | 53 | 29,3 | — | — |
| Rechargement de Progression · délai (ms) | 11 / 10 | 476 / 306 | 568 | 349 | 219 | 38,6 | — | — |
| Rechargement de Progression · LCP (ms) | 11 / 10 | 452 / 280 | 544 | 332 | 212 | 39 | — | — |
| Rechargement de Progression · CLS | 11 / 10 | 0,00012 / 0,00012 | 0,00012 | 0,00012 | 0 | 0 | — | — |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Accueil direct · élément LCP | /monmono/ciel.svg × 11 | /monmono/ciel.svg × 10 |
| Accueil direct · Document (octets, p75) | 5 933 | 6 651 |
| Accueil direct · Fetch (octets, p75) | 10 077 | 0 |
| Accueil direct · Font (octets, p75) | 2 076 | 2 076 |
| Accueil direct · Image (octets, p75) | 1 557 | 1 557 |
| Accueil direct · Other (octets, p75) | 518 | 518 |
| Accueil direct · Script (octets, p75) | 0 | 0 |
| Accueil direct · Stylesheet (octets, p75) | 0 | 0 |
| Rechargement de Progression · élément LCP | P × 11 | P × 10 |
| Rechargement de Progression · Document (octets, p75) | 6 046 | 6 058 |
| Rechargement de Progression · Fetch (octets, p75) | 7 537 | 3 402 |
| Rechargement de Progression · Font (octets, p75) | 2 076 | 2 076 |
| Rechargement de Progression · Image (octets, p75) | 519 | 519 |
| Rechargement de Progression · Other (octets, p75) | 518 | 518 |
| Rechargement de Progression · Script (octets, p75) | 0 | 0 |
| Rechargement de Progression · Stylesheet (octets, p75) | 0 | 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Accueil direct · TTFB (ms) | 11 / 10 | 19 / 41 | 35 | 58 | -23 | -65,7 | — | — |
| Accueil direct · FCP (ms) | 11 / 10 | 100 / 162 | 144 | 220 | -76 | -52,8 | — | à répéter |
| Accueil direct · total transféré (octets) | 11 / 10 | 18 554 / 10 802 | 20 161 | 10 802 | 9 359 | 46,4 | — | — |
| Accueil direct · JavaScript (octets) | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil direct · requêtes | 11 / 10 | 33 / 24 | 33 | 24 | 9 | 27,3 | — | — |
| Accueil direct · tâches longues | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil direct · temps bloquant (ms) | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil direct · requêtes anticipées | 11 / 10 | 8 / 0 | 8 | 0 | 8 | 100 | — | — |
| Accueil direct · volume anticipé (octets) | 11 / 10 | 7 641 / 0 | 9 142 | 0 | 9 142 | 100 | — | — |
| Accueil direct · erreurs | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · total transféré (octets) | 11 / 10 | 5 517 / 6 741 | 5 522 | 8 270 | -2 748 | -49,8 | — | — |
| Accueil → Paco · JavaScript (octets) | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · requêtes | 11 / 10 | 11 / 16 | 11 | 16 | -5 | -45,5 | — | — |
| Accueil → Paco · tâches longues | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · temps bloquant (ms) | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · requêtes anticipées | 11 / 10 | 0 / 2 | 0 | 2 | -2 | — | — | — |
| Accueil → Paco · volume anticipé (octets) | 11 / 10 | 0 / 925 | 0 | 925 | -925 | — | — | — |
| Accueil → Paco · erreurs | 11 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Première réponse écrite simulée · total transféré (octets) | 11 / 10 | 2 865 / 2 656 | 2 870 | 2 656 | 214 | 7,5 | — | — |
| Première réponse écrite simulée · JavaScript (octets) | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · requêtes | 11 / 10 | 5 / 3 | 5 | 3 | 2 | 40 | — | — |
| Première réponse écrite simulée · tâches longues | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · temps bloquant (ms) | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · requêtes anticipées | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · volume anticipé (octets) | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · erreurs | 11 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Audio simulé disponible · total transféré (octets) | 11 / 10 | 518 / 518 | 518 | 518 | 0 | 0 | — | — |
| Audio simulé disponible · JavaScript (octets) | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · requêtes | 11 / 10 | 1 / 1 | 1 | 1 | 0 | 0 | — | — |
| Audio simulé disponible · tâches longues | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · temps bloquant (ms) | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · requêtes anticipées | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · volume anticipé (octets) | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · erreurs | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · total transféré (octets) | 11 / 10 | 3 472 / 1 347 | 3 474 | 1 347 | 2 127 | 61,2 | — | — |
| Paco → Progression · JavaScript (octets) | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · requêtes | 11 / 10 | 5 / 2 | 5 | 2 | 3 | 60 | — | — |
| Paco → Progression · tâches longues | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · temps bloquant (ms) | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · requêtes anticipées | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · volume anticipé (octets) | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · erreurs | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · total transféré (octets) | 11 / 10 | 3 332 / 2 602 | 3 335 | 3 322 | 13 | 0,4 | — | — |
| Progression → Accueil · JavaScript (octets) | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · requêtes | 11 / 10 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Progression → Accueil · tâches longues | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · temps bloquant (ms) | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · requêtes anticipées | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · volume anticipé (octets) | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · erreurs | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · total transféré (octets) | 11 / 10 | 1 347 / 1 347 | 1 347 | 1 347 | 0 | 0 | — | — |
| Retour arrière · JavaScript (octets) | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · requêtes | 11 / 10 | 2 / 2 | 2 | 2 | 0 | 0 | — | — |
| Retour arrière · tâches longues | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · temps bloquant (ms) | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · requêtes anticipées | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · volume anticipé (octets) | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · erreurs | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · TTFB (ms) | 11 / 10 | 20 / 15,5 | 30 | 19 | 11 | 36,7 | — | — |
| Rechargement de Progression · FCP (ms) | 11 / 10 | 116 / 182 | 140 | 208 | -68 | -48,6 | — | à répéter |
| Rechargement de Progression · total transféré (octets) | 11 / 10 | 15 196 / 11 758,5 | 16 696 | 12 573 | 4 123 | 24,7 | — | — |
| Rechargement de Progression · JavaScript (octets) | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · requêtes | 11 / 10 | 30 / 25 | 30 | 25 | 5 | 16,7 | — | — |
| Rechargement de Progression · tâches longues | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · temps bloquant (ms) | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · requêtes anticipées | 11 / 10 | 7 / 2 | 7 | 2 | 5 | 71,4 | — | — |
| Rechargement de Progression · volume anticipé (octets) | 11 / 10 | 5 208 / 1 758,5 | 6 708 | 2 573 | 4 135 | 61,6 | — | — |
| Rechargement de Progression · erreurs | 11 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Accueil direct · délai (ms) | 248 – 581 | 308 – 487 |
| Accueil direct · TTFB (ms) | 15 – 35 | 22 – 58 |
| Accueil direct · FCP (ms) | 92 – 144 | 96 – 220 |
| Accueil direct · LCP (ms) | 268 – 584 | 260 – 480 |
| Accueil direct · CLS | 0,00221 – 0,00221 | 0,00221 – 0,00221 |
| Accueil direct · total transféré (octets) | 16 564 – 20 161 | 10 802 – 10 802 |
| Accueil direct · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Accueil direct · requêtes | 33 – 33 | 24 – 24 |
| Accueil direct · tâches longues | 0 – 0 | 0 – 0 |
| Accueil direct · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Accueil direct · requêtes anticipées | 8 – 8 | 0 – 0 |
| Accueil direct · volume anticipé (octets) | 5 651 – 9 142 | 0 – 0 |
| Accueil direct · erreurs | 0 – 0 | 0 – 0 |
| Accueil → Paco · délai (ms) | 161 – 210 | 145 – 212 |
| Accueil → Paco · total transféré (octets) | 3 277 – 5 522 | 6 221 – 8 270 |
| Accueil → Paco · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Accueil → Paco · requêtes | 11 – 11 | 15 – 16 |
| Accueil → Paco · tâches longues | 0 – 0 | 0 – 0 |
| Accueil → Paco · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Accueil → Paco · requêtes anticipées | 0 – 0 | 2 – 2 |
| Accueil → Paco · volume anticipé (octets) | 0 – 0 | 0 – 925 |
| Accueil → Paco · erreurs | 2 – 2 | 0 – 0 |
| Première réponse écrite simulée · délai (ms) | 180 – 210 | 179 – 200 |
| Première réponse écrite simulée · total transféré (octets) | 2 860 – 2 870 | 2 656 – 2 656 |
| Première réponse écrite simulée · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · requêtes | 5 – 5 | 3 – 3 |
| Première réponse écrite simulée · tâches longues | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · requêtes anticipées | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · erreurs | 2 – 2 | 0 – 0 |
| Audio simulé disponible · délai (ms) | 167 – 215 | 174 – 229 |
| Audio simulé disponible · total transféré (octets) | 518 – 518 | 518 – 518 |
| Audio simulé disponible · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes | 1 – 1 | 1 – 1 |
| Audio simulé disponible · tâches longues | 0 – 0 | 0 – 0 |
| Audio simulé disponible · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes anticipées | 0 – 0 | 0 – 0 |
| Audio simulé disponible · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · erreurs | 0 – 0 | 0 – 0 |
| Paco → Progression · délai (ms) | 130 – 179 | 93 – 162 |
| Paco → Progression · total transféré (octets) | 1 347 – 3 474 | 1 347 – 1 347 |
| Paco → Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Paco → Progression · requêtes | 5 – 5 | 2 – 2 |
| Paco → Progression · tâches longues | 0 – 0 | 0 – 0 |
| Paco → Progression · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Paco → Progression · requêtes anticipées | 0 – 0 | 0 – 0 |
| Paco → Progression · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Paco → Progression · erreurs | 0 – 0 | 0 – 0 |
| Progression → Accueil · délai (ms) | 111 – 129 | 96 – 125 |
| Progression → Accueil · total transféré (octets) | 1 347 – 3 335 | 1 999 – 3 322 |
| Progression → Accueil · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes | 3 – 3 | 3 – 3 |
| Progression → Accueil · tâches longues | 0 – 0 | 0 – 0 |
| Progression → Accueil · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes anticipées | 0 – 0 | 0 – 0 |
| Progression → Accueil · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · erreurs | 0 – 0 | 0 – 0 |
| Retour arrière · délai (ms) | 110 – 181 | 110 – 128 |
| Retour arrière · total transféré (octets) | 1 347 – 1 347 | 1 347 – 1 347 |
| Retour arrière · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes | 2 – 2 | 2 – 2 |
| Retour arrière · tâches longues | 0 – 0 | 0 – 0 |
| Retour arrière · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes anticipées | 0 – 0 | 0 – 0 |
| Retour arrière · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · erreurs | 0 – 0 | 0 – 0 |
| Rechargement de Progression · délai (ms) | 273 – 568 | 245 – 349 |
| Rechargement de Progression · TTFB (ms) | 18 – 30 | 15 – 19 |
| Rechargement de Progression · FCP (ms) | 100 – 140 | 136 – 208 |
| Rechargement de Progression · LCP (ms) | 260 – 544 | 220 – 332 |
| Rechargement de Progression · CLS | 0,00012 – 0,00012 | 0,00012 – 0,00012 |
| Rechargement de Progression · total transféré (octets) | 13 055 – 16 696 | 10 909 – 12 573 |
| Rechargement de Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Rechargement de Progression · requêtes | 30 – 30 | 25 – 25 |
| Rechargement de Progression · tâches longues | 0 – 0 | 0 – 0 |
| Rechargement de Progression · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Rechargement de Progression · requêtes anticipées | 7 – 7 | 2 – 2 |
| Rechargement de Progression · volume anticipé (octets) | 3 067 – 6 708 | 909 – 2 573 |
| Rechargement de Progression · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · ordinateur · cache chaud · invité

| Parcours | Échecs / essais avant → après | Erreurs avant → après |
|---|---:|---:|
| Page publique | 1/11 → 1/11 | 0 → 0 |
| Premier média | 1/11 → 1/11 | 0 → 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · délai (ms) | 10 / 10 | 249,5 / 271,5 | 314 | 291 | 23 | 7,3 | — | — |
| Page publique · LCP (ms) | 10 / 10 | 236 / 214 | 296 | 256 | 40 | 13,5 | — | — |
| Page publique · CLS | 10 / 10 | 0,0021 / 0,00064 | 0,0021 | 0,0021 | 0 | 0 | — | — |
| Premier média · délai (ms) | 10 / 10 | 202 / 212 | 242 | 222 | 20 | 8,3 | — | — |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Page publique · élément LCP | /monmono/paco-conseil.webp × 10 | /monmono/paco-conseil.webp × 10 |
| Page publique · Document (octets, p75) | 7 347 | 627 |
| Page publique · Fetch (octets, p75) | 3 400 | 817 |
| Page publique · Font (octets, p75) | 2 596 | 2 596 |
| Page publique · Image (octets, p75) | 4 673 | 3 114 |
| Page publique · Other (octets, p75) | 518 | 1 291 |
| Page publique · Script (octets, p75) | 0 | 0 |
| Page publique · Stylesheet (octets, p75) | 0 | 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · TTFB (ms) | 10 / 10 | 15 / 8,5 | 26 | 9 | 17 | 65,4 | — | — |
| Page publique · FCP (ms) | 10 / 10 | 236 / 214 | 296 | 256 | 40 | 13,5 | — | — |
| Page publique · total transféré (octets) | 10 / 10 | 18 175,5 / 8 445 | 18 534 | 8 445 | 10 089 | 54,4 | — | — |
| Page publique · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Page publique · requêtes | 10 / 10 | 33 / 32 | 33 | 32 | 1 | 3 | — | — |
| Page publique · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Page publique · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Page publique · requêtes anticipées | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Page publique · volume anticipé (octets) | 10 / 10 | 2 224,5 / 0 | 2 583 | 0 | 2 583 | 100 | — | — |
| Page publique · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · total transféré (octets) | 10 / 10 | 1 041 180 / 1 033 166 | 1 188 118 | 1 216 514 | -28 396 | -2,4 | — | — |
| Premier média · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · requêtes | 10 / 10 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Premier média · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Page publique · délai (ms) | 239 – 314 | 227 – 291 |
| Page publique · TTFB (ms) | 12 – 26 | 6 – 9 |
| Page publique · FCP (ms) | 196 – 296 | 200 – 256 |
| Page publique · LCP (ms) | 196 – 296 | 200 – 256 |
| Page publique · CLS | 0,0021 – 0,0021 | 0 – 0,0021 |
| Page publique · total transféré (octets) | 16 864 – 18 534 | 8 445 – 8 445 |
| Page publique · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Page publique · requêtes | 33 – 33 | 32 – 32 |
| Page publique · tâches longues | 0 – 0 | 0 – 0 |
| Page publique · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Page publique · requêtes anticipées | 2 – 2 | 0 – 0 |
| Page publique · volume anticipé (octets) | 913 – 2 583 | 0 – 0 |
| Page publique · erreurs | 0 – 0 | 0 – 0 |
| Premier média · délai (ms) | 195 – 242 | 194 – 222 |
| Premier média · total transféré (octets) | 993 670 – 1 188 118 | 937 670 – 1 216 514 |
| Premier média · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Premier média · requêtes | 3 – 3 | 3 – 3 |
| Premier média · tâches longues | 0 – 0 | 0 – 0 |
| Premier média · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Premier média · requêtes anticipées | 0 – 0 | 0 – 0 |
| Premier média · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Premier média · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · ordinateur · cache chaud · historique volumineux

| Parcours | Échecs / essais avant → après | Erreurs avant → après |
|---|---:|---:|
| Page publique | 0/11 → 0/11 | 0 → 0 |
| Accueil direct | 0/11 → 0/11 | 0 → 0 |
| Accueil → Paco | 0/11 → 0/11 | 22 → 0 |
| Première réponse écrite simulée | 0/11 → 0/11 | 22 → 0 |
| Audio simulé disponible | 0/11 → 0/11 | 0 → 0 |
| Paco → Progression | 0/11 → 0/11 | 0 → 0 |
| Progression → Accueil | 0/11 → 0/11 | 0 → 0 |
| Retour arrière | 0/11 → 0/11 | 0 → 0 |
| Rechargement de Progression | 0/11 → 0/11 | 0 → 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · délai (ms) | 11 / 11 | 372 / 408 | 454 | 516 | -62 | -13,7 | — | à répéter |
| Page publique · LCP (ms) | 11 / 11 | 256 / 260 | 376 | 432 | -56 | -14,9 | — | à répéter |
| Page publique · CLS | 11 / 11 | 0,0021 / 0,0019 | 0,0021 | 0,0021 | 0 | 0 | — | — |
| Accueil direct · délai (ms) | 11 / 11 | 553 / 453 | 585 | 486 | 99 | 16,9 | — | — |
| Accueil direct · LCP (ms) | 11 / 11 | 564 / 460 | 596 | 560 | 36 | 6 | — | — |
| Accueil direct · CLS | 11 / 11 | 0,00143 / 0,00144 | 0,00143 | 0,00144 | -0,00001 | -0,7 | — | à répéter |
| Accueil → Paco · délai (ms) | 11 / 11 | 243 / 190 | 281 | 230 | 51 | 18,1 | — | — |
| Première réponse écrite simulée · délai (ms) | 11 / 11 | 231 / 191 | 256 | 229 | 27 | 10,5 | — | — |
| Audio simulé disponible · délai (ms) | 11 / 11 | 228 / 229 | 247 | 293 | -46 | -18,6 | — | — |
| Paco → Progression · délai (ms) | 11 / 11 | 154 / 111 | 207 | 129 | 78 | 37,7 | — | — |
| Progression → Accueil · délai (ms) | 11 / 11 | 144 / 90 | 163 | 134 | 29 | 17,8 | — | — |
| Retour arrière · délai (ms) | 11 / 11 | 111 / 126 | 125 | 144 | -19 | -15,2 | — | — |
| Rechargement de Progression · délai (ms) | 11 / 11 | 504 / 342 | 540 | 487 | 53 | 9,8 | — | — |
| Rechargement de Progression · LCP (ms) | 11 / 11 | 500 / 336 | 552 | 476 | 76 | 13,8 | — | — |
| Rechargement de Progression · CLS | 11 / 11 | 0,01333 / 0,01333 | 0,01333 | 0,01333 | 0 | 0 | — | — |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Page publique · élément LCP | /monmono/paco-conseil.webp × 11 | /monmono/paco-conseil.webp × 11 |
| Page publique · Document (octets, p75) | 7 928 | 627 |
| Page publique · Fetch (octets, p75) | 3 391 | 817 |
| Page publique · Font (octets, p75) | 2 596 | 2 596 |
| Page publique · Image (octets, p75) | 4 673 | 3 114 |
| Page publique · Other (octets, p75) | 518 | 1 290 |
| Page publique · Script (octets, p75) | 0 | 0 |
| Page publique · Stylesheet (octets, p75) | 0 | 0 |
| Accueil direct · élément LCP | /monmono/ciel.svg × 11 | /monmono/ciel.svg × 11 |
| Accueil direct · Document (octets, p75) | 33 836 | 8 615 |
| Accueil direct · Fetch (octets, p75) | 12 291 | 0 |
| Accueil direct · Font (octets, p75) | 2 076 | 2 076 |
| Accueil direct · Image (octets, p75) | 1 557 | 1 557 |
| Accueil direct · Other (octets, p75) | 518 | 518 |
| Accueil direct · Script (octets, p75) | 0 | 0 |
| Accueil direct · Stylesheet (octets, p75) | 0 | 0 |
| Rechargement de Progression · élément LCP | P × 11 | P × 11 |
| Rechargement de Progression · Document (octets, p75) | 33 943 | 7 552 |
| Rechargement de Progression · Fetch (octets, p75) | 9 869 | 3 878 |
| Rechargement de Progression · Font (octets, p75) | 2 076 | 2 076 |
| Rechargement de Progression · Image (octets, p75) | 519 | 519 |
| Rechargement de Progression · Other (octets, p75) | 518 | 518 |
| Rechargement de Progression · Script (octets, p75) | 0 | 0 |
| Rechargement de Progression · Stylesheet (octets, p75) | 0 | 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · TTFB (ms) | 11 / 11 | 16 / 7 | 28 | 10 | 18 | 64,3 | — | — |
| Page publique · FCP (ms) | 11 / 11 | 248 / 260 | 268 | 432 | -164 | -61,2 | — | à répéter |
| Page publique · total transféré (octets) | 11 / 11 | 17 794 / 8 444 | 19 106 | 8 444 | 10 662 | 55,8 | — | — |
| Page publique · JavaScript (octets) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Page publique · requêtes | 11 / 11 | 33 / 32 | 33 | 32 | 1 | 3 | — | — |
| Page publique · tâches longues | 11 / 11 | 1 / 0 | 1 | 1 | 0 | 0 | — | — |
| Page publique · temps bloquant (ms) | 11 / 11 | 3 / 0 | 42 | 19 | 23 | 54,8 | — | — |
| Page publique · requêtes anticipées | 11 / 11 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Page publique · volume anticipé (octets) | 11 / 11 | 1 262 / 0 | 2 574 | 0 | 2 574 | 100 | — | — |
| Page publique · erreurs | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil direct · TTFB (ms) | 11 / 11 | 19 / 21 | 42 | 44 | -2 | -4,8 | — | — |
| Accueil direct · FCP (ms) | 11 / 11 | 100 / 116 | 148 | 196 | -48 | -32,4 | — | — |
| Accueil direct · total transféré (octets) | 11 / 11 | 46 592 / 12 766 | 50 278 | 12 766 | 37 512 | 74,6 | — | — |
| Accueil direct · JavaScript (octets) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil direct · requêtes | 11 / 11 | 34 / 24 | 34 | 24 | 10 | 29,4 | — | — |
| Accueil direct · tâches longues | 11 / 11 | 0 / 0 | 0 | 1 | -1 | — | — | — |
| Accueil direct · temps bloquant (ms) | 11 / 11 | 0 / 0 | 0 | 2 | -2 | — | — | — |
| Accueil direct · requêtes anticipées | 11 / 11 | 9 / 0 | 9 | 0 | 9 | 100 | — | — |
| Accueil direct · volume anticipé (octets) | 11 / 11 | 7 302 / 0 | 10 988 | 0 | 10 988 | 100 | — | — |
| Accueil direct · erreurs | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · total transféré (octets) | 11 / 11 | 6 688 / 8 312 | 6 689 | 9 640 | -2 951 | -44,1 | — | — |
| Accueil → Paco · JavaScript (octets) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · requêtes | 11 / 11 | 11 / 16 | 11 | 16 | -5 | -45,5 | — | — |
| Accueil → Paco · tâches longues | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · temps bloquant (ms) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · requêtes anticipées | 11 / 11 | 0 / 2 | 0 | 2 | -2 | — | — | — |
| Accueil → Paco · volume anticipé (octets) | 11 / 11 | 0 / 925 | 0 | 925 | -925 | — | — | — |
| Accueil → Paco · erreurs | 11 / 11 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Première réponse écrite simulée · total transféré (octets) | 11 / 11 | 4 505 / 3 822 | 4 510 | 3 822 | 688 | 15,3 | — | — |
| Première réponse écrite simulée · JavaScript (octets) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · requêtes | 11 / 11 | 5 / 3 | 5 | 3 | 2 | 40 | — | — |
| Première réponse écrite simulée · tâches longues | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · temps bloquant (ms) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · requêtes anticipées | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · volume anticipé (octets) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · erreurs | 11 / 11 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Audio simulé disponible · total transféré (octets) | 11 / 11 | 518 / 518 | 518 | 518 | 0 | 0 | — | — |
| Audio simulé disponible · JavaScript (octets) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · requêtes | 11 / 11 | 1 / 1 | 1 | 1 | 0 | 0 | — | — |
| Audio simulé disponible · tâches longues | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · temps bloquant (ms) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · requêtes anticipées | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · volume anticipé (octets) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · erreurs | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · total transféré (octets) | 11 / 11 | 4 334 / 1 821 | 5 650 | 1 821 | 3 829 | 67,8 | — | — |
| Paco → Progression · JavaScript (octets) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · requêtes | 11 / 11 | 6 / 2 | 6 | 2 | 4 | 66,7 | — | — |
| Paco → Progression · tâches longues | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · temps bloquant (ms) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · requêtes anticipées | 11 / 11 | 1 / 0 | 1 | 0 | 1 | 100 | — | — |
| Paco → Progression · volume anticipé (octets) | 11 / 11 | 979 / 0 | 1 702 | 0 | 1 702 | 100 | — | — |
| Paco → Progression · erreurs | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · total transféré (octets) | 11 / 11 | 2 488 / 2 471 | 3 808 | 3 797 | 11 | 0,3 | — | — |
| Progression → Accueil · JavaScript (octets) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · requêtes | 11 / 11 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Progression → Accueil · tâches longues | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · temps bloquant (ms) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · requêtes anticipées | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · volume anticipé (octets) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · erreurs | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · total transféré (octets) | 11 / 11 | 1 821 / 1 821 | 1 821 | 1 821 | 0 | 0 | — | — |
| Retour arrière · JavaScript (octets) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · requêtes | 11 / 11 | 2 / 2 | 2 | 2 | 0 | 0 | — | — |
| Retour arrière · tâches longues | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · temps bloquant (ms) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · requêtes anticipées | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · volume anticipé (octets) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · erreurs | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · TTFB (ms) | 11 / 11 | 17 / 24 | 20 | 36 | -16 | -80 | — | — |
| Rechargement de Progression · FCP (ms) | 11 / 11 | 120 / 156 | 160 | 236 | -76 | -47,5 | — | à répéter |
| Rechargement de Progression · total transféré (octets) | 11 / 11 | 43 137 / 14 542 | 46 925 | 14 543 | 32 382 | 69 | — | — |
| Rechargement de Progression · JavaScript (octets) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · requêtes | 11 / 11 | 30 / 25 | 30 | 25 | 5 | 16,7 | — | — |
| Rechargement de Progression · tâches longues | 11 / 11 | 0 / 0 | 0 | 1 | -1 | — | — | — |
| Rechargement de Progression · temps bloquant (ms) | 11 / 11 | 0 / 0 | 0 | 14 | -14 | — | — | — |
| Rechargement de Progression · requêtes anticipées | 11 / 11 | 7 / 2 | 7 | 2 | 5 | 71,4 | — | — |
| Rechargement de Progression · volume anticipé (octets) | 11 / 11 | 4 778 / 2 574 | 8 564 | 2 575 | 5 989 | 69,9 | — | — |
| Rechargement de Progression · erreurs | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Page publique · délai (ms) | 325 – 454 | 302 – 516 |
| Page publique · TTFB (ms) | 14 – 28 | 6 – 10 |
| Page publique · FCP (ms) | 220 – 268 | 236 – 432 |
| Page publique · LCP (ms) | 228 – 376 | 236 – 432 |
| Page publique · CLS | 0,0021 – 0,0021 | 0 – 0,0021 |
| Page publique · total transféré (octets) | 17 441 – 19 106 | 8 444 – 8 444 |
| Page publique · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Page publique · requêtes | 33 – 33 | 32 – 32 |
| Page publique · tâches longues | 0 – 1 | 0 – 1 |
| Page publique · temps bloquant (ms) | 0 – 42 | 0 – 19 |
| Page publique · requêtes anticipées | 2 – 2 | 0 – 0 |
| Page publique · volume anticipé (octets) | 909 – 2 574 | 0 – 0 |
| Page publique · erreurs | 0 – 0 | 0 – 0 |
| Accueil direct · délai (ms) | 517 – 585 | 231 – 486 |
| Accueil direct · TTFB (ms) | 16 – 42 | 16 – 44 |
| Accueil direct · FCP (ms) | 84 – 148 | 100 – 196 |
| Accueil direct · LCP (ms) | 528 – 596 | 220 – 560 |
| Accueil direct · CLS | 0,00143 – 0,00143 | 0,00144 – 0,00144 |
| Accueil direct · total transféré (octets) | 45 086 – 50 278 | 12 267 – 12 766 |
| Accueil direct · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Accueil direct · requêtes | 34 – 34 | 24 – 24 |
| Accueil direct · tâches longues | 0 – 0 | 0 – 1 |
| Accueil direct · temps bloquant (ms) | 0 – 0 | 0 – 2 |
| Accueil direct · requêtes anticipées | 9 – 9 | 0 – 0 |
| Accueil direct · volume anticipé (octets) | 5 796 – 10 988 | 0 – 0 |
| Accueil direct · erreurs | 0 – 0 | 0 – 0 |
| Accueil → Paco · délai (ms) | 219 – 281 | 169 – 230 |
| Accueil → Paco · total transféré (octets) | 4 443 – 6 689 | 8 028 – 9 640 |
| Accueil → Paco · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Accueil → Paco · requêtes | 11 – 11 | 15 – 16 |
| Accueil → Paco · tâches longues | 0 – 0 | 0 – 0 |
| Accueil → Paco · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Accueil → Paco · requêtes anticipées | 0 – 0 | 2 – 2 |
| Accueil → Paco · volume anticipé (octets) | 0 – 0 | 925 – 925 |
| Accueil → Paco · erreurs | 2 – 2 | 0 – 0 |
| Première réponse écrite simulée · délai (ms) | 212 – 256 | 189 – 229 |
| Première réponse écrite simulée · total transféré (octets) | 4 500 – 4 510 | 3 822 – 3 822 |
| Première réponse écrite simulée · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · requêtes | 5 – 5 | 3 – 3 |
| Première réponse écrite simulée · tâches longues | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · requêtes anticipées | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · erreurs | 2 – 2 | 0 – 0 |
| Audio simulé disponible · délai (ms) | 206 – 247 | 189 – 293 |
| Audio simulé disponible · total transféré (octets) | 518 – 518 | 518 – 518 |
| Audio simulé disponible · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes | 1 – 1 | 1 – 1 |
| Audio simulé disponible · tâches longues | 0 – 0 | 0 – 0 |
| Audio simulé disponible · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes anticipées | 0 – 0 | 0 – 0 |
| Audio simulé disponible · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · erreurs | 0 – 0 | 0 – 0 |
| Paco → Progression · délai (ms) | 126 – 207 | 80 – 129 |
| Paco → Progression · total transféré (octets) | 2 358 – 5 650 | 1 821 – 1 821 |
| Paco → Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Paco → Progression · requêtes | 6 – 6 | 2 – 2 |
| Paco → Progression · tâches longues | 0 – 0 | 0 – 0 |
| Paco → Progression · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Paco → Progression · requêtes anticipées | 1 – 1 | 0 – 0 |
| Paco → Progression · volume anticipé (octets) | 0 – 1 702 | 0 – 0 |
| Paco → Progression · erreurs | 0 – 0 | 0 – 0 |
| Progression → Accueil · délai (ms) | 112 – 163 | 88 – 134 |
| Progression → Accueil · total transféré (octets) | 1 821 – 3 808 | 1 821 – 3 797 |
| Progression → Accueil · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes | 3 – 3 | 3 – 3 |
| Progression → Accueil · tâches longues | 0 – 0 | 0 – 0 |
| Progression → Accueil · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes anticipées | 0 – 0 | 0 – 0 |
| Progression → Accueil · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · erreurs | 0 – 0 | 0 – 0 |
| Retour arrière · délai (ms) | 106 – 125 | 107 – 144 |
| Retour arrière · total transféré (octets) | 1 821 – 1 821 | 1 821 – 1 821 |
| Retour arrière · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes | 2 – 2 | 2 – 2 |
| Retour arrière · tâches longues | 0 – 0 | 0 – 0 |
| Retour arrière · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes anticipées | 0 – 0 | 0 – 0 |
| Retour arrière · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · erreurs | 0 – 0 | 0 – 0 |
| Rechargement de Progression · délai (ms) | 403 – 540 | 284 – 487 |
| Rechargement de Progression · TTFB (ms) | 14 – 20 | 18 – 36 |
| Rechargement de Progression · FCP (ms) | 104 – 160 | 100 – 236 |
| Rechargement de Progression · LCP (ms) | 436 – 552 | 276 – 476 |
| Rechargement de Progression · CLS | 0,01333 – 0,01333 | 0,01333 – 0,01333 |
| Rechargement de Progression · total transféré (octets) | 41 200 – 46 925 | 13 229 – 14 543 |
| Rechargement de Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Rechargement de Progression · requêtes | 30 – 30 | 25 – 25 |
| Rechargement de Progression · tâches longues | 0 – 0 | 0 – 1 |
| Rechargement de Progression · temps bloquant (ms) | 0 – 0 | 0 – 14 |
| Rechargement de Progression · requêtes anticipées | 7 – 7 | 2 – 2 |
| Rechargement de Progression · volume anticipé (octets) | 2 841 – 8 564 | 1 261 – 2 575 |
| Rechargement de Progression · erreurs | 0 – 0 | 0 – 0 |

</details>
