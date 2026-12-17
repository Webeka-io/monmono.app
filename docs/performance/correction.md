# Comparaison détaillée des parcours

Les p75 de chaque ligne sont indépendants. La médiane est la moyenne des deux valeurs centrales pour un effectif pair. Les quartiles utilisent le rang supérieur (8ᵉ sur 10 pour le p75). Les verdicts utilisent les valeurs sans arrondi.

N compte les valeurs valides de chaque métrique. Les échecs restent dans le bilan des essais. Un gain positif correspond à une baisse du p75. Le pourcentage vaut 100 × (avant − après) / avant et reste indéfini si la référence vaut zéro.

Les objectifs concernent le mobile. Pour Paco à chaud, les deux seuils s’appliquent. Une alerte signale une hausse du p75 de plus de 10 % et 50 ms, une hausse de plus de 10 % du volume initial ou du JavaScript initial, une hausse du CLS (p75 ou maximum), du taux d’échec ou du nombre moyen d’erreurs par essai.

## local · mobile · cache vide · compte neuf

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
| Accueil direct · délai (ms) | 10 / 10 | 2 635 / 2 556,5 | 2 770 | 2 936 | -166 | -6 | < 800 ms | manquée |
| Accueil direct · LCP (ms) | 10 / 10 | 2 668 / 2 180 | 2 936 | 2 412 | 524 | 17,8 | — | — |
| Accueil direct · CLS | 10 / 10 | 0,00116 / 0,00119 | 0,00116 | 0,00119 | -0,00003 | -2,6 | ≤ 0,10 | atteinte, à répéter |
| Accueil → Paco · délai (ms) | 10 / 10 | 973,5 / 786,5 | 1 144 | 849 | 295 | 25,8 | < 500 ms | manquée |
| Première réponse écrite simulée · délai (ms) | 10 / 10 | 407 / 360 | 496 | 397 | 99 | 20 | — | — |
| Audio simulé disponible · délai (ms) | 10 / 10 | 415,5 / 440 | 443 | 569 | -126 | -28,4 | — | à répéter |
| Paco → Progression · délai (ms) | 10 / 10 | 544,5 / 182 | 641 | 198 | 443 | 69,1 | — | — |
| Progression → Accueil · délai (ms) | 10 / 10 | 323 / 225 | 356 | 242 | 114 | 32 | — | — |
| Retour arrière · délai (ms) | 10 / 10 | 207 / 231 | 303 | 260 | 43 | 14,2 | — | — |
| Rechargement de Progression · délai (ms) | 10 / 10 | 1 032 / 932,5 | 1 089 | 1 006 | 83 | 7,6 | — | — |
| Rechargement de Progression · LCP (ms) | 10 / 10 | 1 008 / 912 | 1 084 | 976 | 108 | 10 | — | — |
| Rechargement de Progression · CLS | 10 / 10 | 0,00797 / 0,00797 | 0,00797 | 0,0083 | -0,00033 | -4,1 | ≤ 0,10 | atteinte, à répéter |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Accueil direct · élément LCP | /monmono/ciel.svg × 10 | /monmono/ciel.svg × 10 |
| Accueil direct · Document (octets, p75) | 5 934 | 6 654 |
| Accueil direct · Fetch (octets, p75) | 12 011 | 0 |
| Accueil direct · Font (octets, p75) | 72 080 | 72 080 |
| Accueil direct · Image (octets, p75) | 236 829 | 236 829 |
| Accueil direct · Other (octets, p75) | 886 | 886 |
| Accueil direct · Script (octets, p75) | 216 823 | 217 994 |
| Accueil direct · Stylesheet (octets, p75) | 19 479 | 19 427 |
| Rechargement de Progression · élément LCP | P × 10 | P × 10 |
| Rechargement de Progression · Document (octets, p75) | 6 045 | 6 055 |
| Rechargement de Progression · Fetch (octets, p75) | 10 292 | 3 405 |
| Rechargement de Progression · Font (octets, p75) | 2 076 | 2 076 |
| Rechargement de Progression · Image (octets, p75) | 519 | 519 |
| Rechargement de Progression · Other (octets, p75) | 518 | 518 |
| Rechargement de Progression · Script (octets, p75) | 0 | 0 |
| Rechargement de Progression · Stylesheet (octets, p75) | 0 | 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Accueil direct · TTFB (ms) | 10 / 10 | 168,5 / 207 | 243 | 247 | -4 | -1,6 | — | — |
| Accueil direct · FCP (ms) | 10 / 10 | 994 / 1 002 | 1 112 | 1 260 | -148 | -13,3 | — | à répéter |
| Accueil direct · total transféré (octets) | 10 / 10 | 564 039 / 553 870 | 564 042 | 553 870 | 10 172 | 1,8 | — | — |
| Accueil direct · JavaScript (octets) | 10 / 10 | 216 823 / 217 994 | 216 823 | 217 994 | -1 171 | -0,5 | — | — |
| Accueil direct · requêtes | 10 / 10 | 33 / 24 | 33 | 24 | 9 | 27,3 | — | — |
| Accueil direct · tâches longues | 10 / 10 | 4 / 4 | 4 | 4 | 0 | 0 | — | — |
| Accueil direct · temps bloquant (ms) | 10 / 10 | 549,5 / 818 | 724 | 926 | -202 | -27,9 | — | à répéter |
| Accueil direct · requêtes anticipées | 10 / 10 | 8 / 0 | 8 | 0 | 8 | 100 | — | — |
| Accueil direct · volume anticipé (octets) | 10 / 10 | 11 179 / 0 | 11 182 | 0 | 11 182 | 100 | — | — |
| Accueil direct · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · total transféré (octets) | 10 / 10 | 36 623,5 / 40 280,5 | 36 624 | 40 686 | -4 062 | -11,1 | — | — |
| Accueil → Paco · JavaScript (octets) | 10 / 10 | 28 484 / 28 677 | 28 484 | 28 677 | -193 | -0,7 | — | — |
| Accueil → Paco · requêtes | 10 / 10 | 11 / 15 | 11 | 16 | -5 | -45,5 | — | — |
| Accueil → Paco · tâches longues | 10 / 10 | 3 / 3 | 4 | 3 | 1 | 25 | — | — |
| Accueil → Paco · temps bloquant (ms) | 10 / 10 | 168,5 / 123 | 286 | 162 | 124 | 43,4 | — | — |
| Accueil → Paco · requêtes anticipées | 10 / 10 | 0 / 2 | 0 | 2 | -2 | — | — | — |
| Accueil → Paco · volume anticipé (octets) | 10 / 10 | 0 / 1 845 | 0 | 1 845 | -1 845 | — | — | — |
| Accueil → Paco · erreurs | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Première réponse écrite simulée · total transféré (octets) | 10 / 10 | 2 868,5 / 2 657 | 2 871 | 2 657 | 214 | 7,5 | — | — |
| Première réponse écrite simulée · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · requêtes | 10 / 10 | 5 / 3 | 5 | 3 | 2 | 40 | — | — |
| Première réponse écrite simulée · tâches longues | 10 / 10 | 1 / 1 | 1 | 1 | 0 | 0 | — | — |
| Première réponse écrite simulée · temps bloquant (ms) | 10 / 10 | 78,5 / 53,5 | 111 | 99 | 12 | 10,8 | — | — |
| Première réponse écrite simulée · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · erreurs | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Audio simulé disponible · total transféré (octets) | 10 / 10 | 518 / 518 | 518 | 518 | 0 | 0 | — | — |
| Audio simulé disponible · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · requêtes | 10 / 10 | 1 / 1 | 1 | 1 | 0 | 0 | — | — |
| Audio simulé disponible · tâches longues | 10 / 10 | 1 / 1 | 1 | 2 | -1 | -100 | — | — |
| Audio simulé disponible · temps bloquant (ms) | 10 / 10 | 46,5 / 53 | 66 | 68 | -2 | -3 | — | — |
| Audio simulé disponible · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · total transféré (octets) | 10 / 10 | 13 918,5 / 1 347 | 13 919 | 1 347 | 12 572 | 90,3 | — | — |
| Paco → Progression · JavaScript (octets) | 10 / 10 | 10 443 / 0 | 10 443 | 0 | 10 443 | 100 | — | — |
| Paco → Progression · requêtes | 10 / 10 | 5 / 2 | 5 | 2 | 3 | 60 | — | — |
| Paco → Progression · tâches longues | 10 / 10 | 0,5 / 0 | 1 | 0 | 1 | 100 | — | — |
| Paco → Progression · temps bloquant (ms) | 10 / 10 | 7 / 0 | 40 | 0 | 40 | 100 | — | — |
| Paco → Progression · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · total transféré (octets) | 10 / 10 | 3 333,5 / 3 324,5 | 3 336 | 3 326 | 10 | 0,3 | — | — |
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
| Retour arrière · tâches longues | 10 / 10 | 0 / 0 | 1 | 0 | 1 | 100 | — | — |
| Retour arrière · temps bloquant (ms) | 10 / 10 | 0 / 0 | 2 | 0 | 2 | 100 | — | — |
| Retour arrière · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · TTFB (ms) | 10 / 10 | 27 / 33 | 28 | 39 | -11 | -39,3 | — | — |
| Rechargement de Progression · FCP (ms) | 10 / 10 | 280 / 258 | 312 | 360 | -48 | -15,4 | — | — |
| Rechargement de Progression · total transféré (octets) | 10 / 10 | 18 657,5 / 11 739,5 | 19 450 | 12 573 | 6 877 | 35,4 | — | — |
| Rechargement de Progression · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · requêtes | 10 / 10 | 30 / 25 | 31 | 25 | 6 | 19,4 | — | — |
| Rechargement de Progression · tâches longues | 10 / 10 | 1,5 / 1 | 2 | 2 | 0 | 0 | — | — |
| Rechargement de Progression · temps bloquant (ms) | 10 / 10 | 90 / 87 | 113 | 107 | 6 | 5,3 | — | — |
| Rechargement de Progression · requêtes anticipées | 10 / 10 | 7 / 2 | 7 | 2 | 5 | 71,4 | — | — |
| Rechargement de Progression · volume anticipé (octets) | 10 / 10 | 8 618,5 / 1 742,5 | 9 463 | 2 576 | 6 887 | 72,8 | — | — |
| Rechargement de Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Accueil direct · délai (ms) | 2 493 – 2 770 | 2 489 – 2 936 |
| Accueil direct · TTFB (ms) | 87 – 243 | 190 – 247 |
| Accueil direct · FCP (ms) | 792 – 1 112 | 912 – 1 260 |
| Accueil direct · LCP (ms) | 2 508 – 2 936 | 1 964 – 2 412 |
| Accueil direct · CLS | 0,00116 – 0,00116 | 0,00119 – 0,00119 |
| Accueil direct · total transféré (octets) | 564 036 – 564 042 | 553 870 – 553 870 |
| Accueil direct · JavaScript (octets) | 216 823 – 216 823 | 217 994 – 217 994 |
| Accueil direct · requêtes | 33 – 33 | 24 – 24 |
| Accueil direct · tâches longues | 3 – 4 | 3 – 4 |
| Accueil direct · temps bloquant (ms) | 467 – 724 | 529 – 926 |
| Accueil direct · requêtes anticipées | 8 – 8 | 0 – 0 |
| Accueil direct · volume anticipé (octets) | 11 176 – 11 182 | 0 – 0 |
| Accueil direct · erreurs | 0 – 0 | 0 – 0 |
| Accueil → Paco · délai (ms) | 748 – 1 144 | 723 – 849 |
| Accueil → Paco · total transféré (octets) | 36 623 – 36 624 | 39 245 – 40 686 |
| Accueil → Paco · JavaScript (octets) | 28 484 – 28 484 | 28 677 – 28 677 |
| Accueil → Paco · requêtes | 11 – 11 | 15 – 16 |
| Accueil → Paco · tâches longues | 2 – 4 | 3 – 3 |
| Accueil → Paco · temps bloquant (ms) | 88 – 286 | 103 – 162 |
| Accueil → Paco · requêtes anticipées | 0 – 0 | 2 – 2 |
| Accueil → Paco · volume anticipé (octets) | 0 – 0 | 1 122 – 1 845 |
| Accueil → Paco · erreurs | 2 – 2 | 0 – 0 |
| Première réponse écrite simulée · délai (ms) | 379 – 496 | 353 – 397 |
| Première réponse écrite simulée · total transféré (octets) | 2 866 – 2 871 | 2 657 – 2 657 |
| Première réponse écrite simulée · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · requêtes | 5 – 5 | 3 – 3 |
| Première réponse écrite simulée · tâches longues | 1 – 1 | 1 – 1 |
| Première réponse écrite simulée · temps bloquant (ms) | 63 – 111 | 37 – 99 |
| Première réponse écrite simulée · requêtes anticipées | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · erreurs | 2 – 2 | 0 – 0 |
| Audio simulé disponible · délai (ms) | 393 – 443 | 375 – 569 |
| Audio simulé disponible · total transféré (octets) | 518 – 518 | 518 – 518 |
| Audio simulé disponible · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes | 1 – 1 | 1 – 1 |
| Audio simulé disponible · tâches longues | 1 – 1 | 1 – 2 |
| Audio simulé disponible · temps bloquant (ms) | 24 – 66 | 11 – 68 |
| Audio simulé disponible · requêtes anticipées | 0 – 0 | 0 – 0 |
| Audio simulé disponible · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · erreurs | 0 – 0 | 0 – 0 |
| Paco → Progression · délai (ms) | 458 – 641 | 174 – 198 |
| Paco → Progression · total transféré (octets) | 13 917 – 13 919 | 1 347 – 1 347 |
| Paco → Progression · JavaScript (octets) | 10 443 – 10 443 | 0 – 0 |
| Paco → Progression · requêtes | 5 – 5 | 2 – 2 |
| Paco → Progression · tâches longues | 0 – 1 | 0 – 0 |
| Paco → Progression · temps bloquant (ms) | 0 – 40 | 0 – 0 |
| Paco → Progression · requêtes anticipées | 0 – 0 | 0 – 0 |
| Paco → Progression · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Paco → Progression · erreurs | 0 – 0 | 0 – 0 |
| Progression → Accueil · délai (ms) | 302 – 356 | 210 – 242 |
| Progression → Accueil · total transféré (octets) | 3 333 – 3 336 | 3 323 – 3 326 |
| Progression → Accueil · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes | 3 – 3 | 3 – 3 |
| Progression → Accueil · tâches longues | 0 – 0 | 0 – 0 |
| Progression → Accueil · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes anticipées | 0 – 0 | 0 – 0 |
| Progression → Accueil · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · erreurs | 0 – 0 | 0 – 0 |
| Retour arrière · délai (ms) | 202 – 303 | 205 – 260 |
| Retour arrière · total transféré (octets) | 1 347 – 1 865 | 1 865 – 1 865 |
| Retour arrière · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes | 2 – 3 | 3 – 3 |
| Retour arrière · tâches longues | 0 – 1 | 0 – 0 |
| Retour arrière · temps bloquant (ms) | 0 – 2 | 0 – 0 |
| Retour arrière · requêtes anticipées | 0 – 0 | 0 – 0 |
| Retour arrière · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · erreurs | 0 – 0 | 0 – 0 |
| Rechargement de Progression · délai (ms) | 865 – 1 089 | 846 – 1 006 |
| Rechargement de Progression · TTFB (ms) | 21 – 28 | 23 – 39 |
| Rechargement de Progression · FCP (ms) | 224 – 312 | 224 – 360 |
| Rechargement de Progression · LCP (ms) | 852 – 1 084 | 824 – 976 |
| Rechargement de Progression · CLS | 0,00797 – 0,00797 | 0,00797 – 0,0083 |
| Rechargement de Progression · total transféré (octets) | 16 106 – 19 450 | 10 907 – 12 573 |
| Rechargement de Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Rechargement de Progression · requêtes | 30 – 31 | 25 – 25 |
| Rechargement de Progression · tâches longues | 1 – 2 | 1 – 2 |
| Rechargement de Progression · temps bloquant (ms) | 86 – 113 | 41 – 107 |
| Rechargement de Progression · requêtes anticipées | 7 – 7 | 2 – 2 |
| Rechargement de Progression · volume anticipé (octets) | 6 119 – 9 463 | 910 – 2 576 |
| Rechargement de Progression · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · mobile · cache vide · invité

| Parcours | Échecs / essais avant → après | Erreurs avant → après |
|---|---:|---:|
| Page publique | 0/10 → 0/10 | 0 → 0 |
| Premier média | 0/10 → 0/10 | 0 → 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · délai (ms) | 10 / 10 | 2 644 / 2 733 | 2 893 | 2 896 | -3 | -0,1 | — | — |
| Page publique · LCP (ms) | 10 / 10 | 1 650 / 1 322 | 1 912 | 1 524 | 388 | 20,3 | < 1 500 ms | manquée |
| Page publique · CLS | 10 / 10 | 0 / 0 | 0,00109 | 0 | 0,00109 | 100 | ≤ 0,10 | atteinte |
| Premier média · délai (ms) | 10 / 10 | 805 / 767 | 932 | 923 | 9 | 1 | — | — |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Page publique · élément LCP | /monmono/paysage.svg × 10 | /monmono/paysage.svg × 9, /monmono/paco-conseil.webp × 1 |
| Page publique · Document (octets, p75) | 7 347 | 7 027 |
| Page publique · Fetch (octets, p75) | 3 400 | 817 |
| Page publique · Font (octets, p75) | 138 922 | 138 922 |
| Page publique · Image (octets, p75) | 719 483 | 315 919 |
| Page publique · Other (octets, p75) | 886 | 1 659 |
| Page publique · Script (octets, p75) | 174 411 | 175 340 |
| Page publique · Stylesheet (octets, p75) | 26 697 | 26 685 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · TTFB (ms) | 10 / 10 | 119,5 / 41,5 | 180 | 68 | 112 | 62,2 | — | — |
| Page publique · FCP (ms) | 10 / 10 | 1 354 / 1 322 | 1 408 | 1 524 | -116 | -8,2 | — | — |
| Page publique · total transféré (octets) | 10 / 10 | 1 071 145,5 / 666 369 | 1 071 146 | 666 369 | 404 777 | 37,8 | — | — |
| Page publique · JavaScript (octets) | 10 / 10 | 174 411 / 175 340 | 174 411 | 175 340 | -929 | -0,5 | — | — |
| Page publique · requêtes | 10 / 10 | 33 / 32 | 33 | 32 | 1 | 3 | — | — |
| Page publique · tâches longues | 10 / 10 | 4 / 4 | 5 | 4 | 1 | 20 | — | — |
| Page publique · temps bloquant (ms) | 10 / 10 | 579,5 / 435 | 603 | 658 | -55 | -9,1 | — | — |
| Page publique · requêtes anticipées | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Page publique · volume anticipé (octets) | 10 / 10 | 2 582,5 / 0 | 2 583 | 0 | 2 583 | 100 | — | — |
| Page publique · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · total transféré (octets) | 10 / 10 | 741 070 / 697 206 | 851 820 | 763 592 | 88 228 | 10,4 | — | — |
| Premier média · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · requêtes | 10 / 10 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Premier média · tâches longues | 10 / 10 | 2,5 / 2,5 | 3 | 3 | 0 | 0 | — | — |
| Premier média · temps bloquant (ms) | 10 / 10 | 197 / 219,5 | 288 | 280 | 8 | 2,8 | — | — |
| Premier média · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Page publique · délai (ms) | 2 450 – 2 893 | 2 432 – 2 896 |
| Page publique · TTFB (ms) | 94 – 180 | 20 – 68 |
| Page publique · FCP (ms) | 1 280 – 1 408 | 1 248 – 1 524 |
| Page publique · LCP (ms) | 1 572 – 1 912 | 1 248 – 1 524 |
| Page publique · CLS | 0 – 0,00109 | 0 – 0 |
| Page publique · total transféré (octets) | 1 071 145 – 1 071 146 | 666 369 – 666 369 |
| Page publique · JavaScript (octets) | 174 411 – 174 411 | 175 340 – 175 340 |
| Page publique · requêtes | 33 – 33 | 32 – 32 |
| Page publique · tâches longues | 2 – 5 | 2 – 4 |
| Page publique · temps bloquant (ms) | 497 – 603 | 393 – 658 |
| Page publique · requêtes anticipées | 2 – 2 | 0 – 0 |
| Page publique · volume anticipé (octets) | 2 582 – 2 583 | 0 – 0 |
| Page publique · erreurs | 0 – 0 | 0 – 0 |
| Premier média · délai (ms) | 664 – 932 | 637 – 923 |
| Premier média · total transféré (octets) | 676 820 – 851 820 | 589 820 – 763 592 |
| Premier média · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Premier média · requêtes | 3 – 3 | 3 – 3 |
| Premier média · tâches longues | 2 – 3 | 2 – 3 |
| Premier média · temps bloquant (ms) | 135 – 288 | 135 – 280 |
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
| Page publique · délai (ms) | 10 / 10 | 2 585 / 2 731 | 2 886 | 2 963 | -77 | -2,7 | — | — |
| Page publique · LCP (ms) | 10 / 10 | 2 086 / 1 422 | 2 660 | 1 508 | 1 152 | 43,3 | < 1 500 ms | manquée |
| Page publique · CLS | 10 / 10 | 0,00221 / 0 | 0,00221 | 0 | 0,00221 | 100 | ≤ 0,10 | atteinte |
| Accueil direct · délai (ms) | 10 / 10 | 3 182,5 / 2 496 | 3 493 | 3 021 | 472 | 13,5 | < 800 ms | manquée |
| Accueil direct · LCP (ms) | 10 / 10 | 3 222 / 2 260 | 3 504 | 2 536 | 968 | 27,6 | — | — |
| Accueil direct · CLS | 10 / 10 | 0,0016 / 0,00203 | 0,0016 | 0,00203 | -0,00043 | -26,9 | ≤ 0,10 | atteinte, à répéter |
| Accueil → Paco · délai (ms) | 10 / 10 | 1 144,5 / 882,5 | 1 366 | 951 | 415 | 30,4 | < 500 ms | manquée |
| Première réponse écrite simulée · délai (ms) | 10 / 10 | 691 / 411 | 725 | 509 | 216 | 29,8 | — | — |
| Audio simulé disponible · délai (ms) | 10 / 10 | 661 / 504 | 685 | 654 | 31 | 4,5 | — | — |
| Paco → Progression · délai (ms) | 10 / 10 | 652,5 / 335,5 | 772 | 387 | 385 | 49,9 | — | — |
| Progression → Accueil · délai (ms) | 10 / 10 | 348 / 248 | 354 | 280 | 74 | 20,9 | — | — |
| Retour arrière · délai (ms) | 10 / 10 | 322,5 / 268 | 460 | 303 | 157 | 34,1 | — | — |
| Rechargement de Progression · délai (ms) | 10 / 10 | 1 236,5 / 987,5 | 1 345 | 1 033 | 312 | 23,2 | — | — |
| Rechargement de Progression · LCP (ms) | 10 / 10 | 1 208 / 962 | 1 288 | 1 020 | 268 | 20,8 | — | — |
| Rechargement de Progression · CLS | 10 / 10 | 0,07708 / 0,07674 | 0,07708 | 0,07708 | 0 | 0 | ≤ 0,10 | atteinte |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Page publique · élément LCP | /monmono/paysage.svg × 10 | /monmono/paysage.svg × 10 |
| Page publique · Document (octets, p75) | 7 928 | 7 027 |
| Page publique · Fetch (octets, p75) | 3 392 | 817 |
| Page publique · Font (octets, p75) | 138 922 | 138 922 |
| Page publique · Image (octets, p75) | 719 483 | 315 919 |
| Page publique · Other (octets, p75) | 886 | 1 658 |
| Page publique · Script (octets, p75) | 174 411 | 175 340 |
| Page publique · Stylesheet (octets, p75) | 26 697 | 26 685 |
| Accueil direct · élément LCP | /monmono/ciel.svg × 10 | /monmono/ciel.svg × 10 |
| Accueil direct · Document (octets, p75) | 33 919 | 8 623 |
| Accueil direct · Fetch (octets, p75) | 14 176 | 0 |
| Accueil direct · Font (octets, p75) | 72 080 | 72 080 |
| Accueil direct · Image (octets, p75) | 236 829 | 236 829 |
| Accueil direct · Other (octets, p75) | 886 | 886 |
| Accueil direct · Script (octets, p75) | 216 823 | 217 994 |
| Accueil direct · Stylesheet (octets, p75) | 19 479 | 19 427 |
| Rechargement de Progression · élément LCP | P × 10 | P × 10 |
| Rechargement de Progression · Document (octets, p75) | 34 022 | 7 559 |
| Rechargement de Progression · Fetch (octets, p75) | 10 777 | 3 878 |
| Rechargement de Progression · Font (octets, p75) | 2 076 | 2 076 |
| Rechargement de Progression · Image (octets, p75) | 519 | 519 |
| Rechargement de Progression · Other (octets, p75) | 518 | 518 |
| Rechargement de Progression · Script (octets, p75) | 0 | 0 |
| Rechargement de Progression · Stylesheet (octets, p75) | 0 | 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · TTFB (ms) | 10 / 10 | 119 / 41 | 169 | 65 | 104 | 61,5 | — | — |
| Page publique · FCP (ms) | 10 / 10 | 1 046 / 1 282 | 1 124 | 1 456 | -332 | -29,5 | — | à répéter |
| Page publique · total transféré (octets) | 10 / 10 | 1 071 718,5 / 666 368 | 1 071 719 | 666 368 | 405 351 | 37,8 | — | — |
| Page publique · JavaScript (octets) | 10 / 10 | 174 411 / 175 340 | 174 411 | 175 340 | -929 | -0,5 | — | — |
| Page publique · requêtes | 10 / 10 | 33 / 32 | 33 | 32 | 1 | 3 | — | — |
| Page publique · tâches longues | 10 / 10 | 4,5 / 4 | 6 | 4 | 2 | 33,3 | — | — |
| Page publique · temps bloquant (ms) | 10 / 10 | 720,5 / 672,5 | 857 | 854 | 3 | 0,4 | — | — |
| Page publique · requêtes anticipées | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Page publique · volume anticipé (octets) | 10 / 10 | 2 574,5 / 0 | 2 575 | 0 | 2 575 | 100 | — | — |
| Page publique · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil direct · TTFB (ms) | 10 / 10 | 128 / 203 | 197 | 254 | -57 | -28,9 | — | à répéter |
| Accueil direct · FCP (ms) | 10 / 10 | 994 / 958 | 1 112 | 1 268 | -156 | -14 | — | à répéter |
| Accueil direct · total transféré (octets) | 10 / 10 | 593 731 / 555 839 | 594 192 | 555 839 | 38 353 | 6,5 | — | — |
| Accueil direct · JavaScript (octets) | 10 / 10 | 216 823 / 217 994 | 216 823 | 217 994 | -1 171 | -0,5 | — | — |
| Accueil direct · requêtes | 10 / 10 | 34 / 24 | 34 | 24 | 10 | 29,4 | — | — |
| Accueil direct · tâches longues | 10 / 10 | 7,5 / 4 | 9 | 6 | 3 | 33,3 | — | — |
| Accueil direct · temps bloquant (ms) | 10 / 10 | 871,5 / 773,5 | 996 | 839 | 157 | 15,8 | — | — |
| Accueil direct · requêtes anticipées | 10 / 10 | 9 / 0 | 9 | 0 | 9 | 100 | — | — |
| Accueil direct · volume anticipé (octets) | 10 / 10 | 12 414 / 0 | 12 875 | 0 | 12 875 | 100 | — | — |
| Accueil direct · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · total transféré (octets) | 10 / 10 | 37 787 / 42 109,5 | 37 787 | 42 369 | -4 582 | -12,1 | — | — |
| Accueil → Paco · JavaScript (octets) | 10 / 10 | 28 484 / 28 677 | 28 484 | 28 677 | -193 | -0,7 | — | — |
| Accueil → Paco · requêtes | 10 / 10 | 11 / 16 | 11 | 16 | -5 | -45,5 | — | — |
| Accueil → Paco · tâches longues | 10 / 10 | 3,5 / 3,5 | 4 | 4 | 0 | 0 | — | — |
| Accueil → Paco · temps bloquant (ms) | 10 / 10 | 312,5 / 178,5 | 573 | 205 | 368 | 64,2 | — | — |
| Accueil → Paco · requêtes anticipées | 10 / 10 | 0 / 2 | 0 | 2 | -2 | — | — | — |
| Accueil → Paco · volume anticipé (octets) | 10 / 10 | 0 / 1 845 | 0 | 1 845 | -1 845 | — | — | — |
| Accueil → Paco · erreurs | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Première réponse écrite simulée · total transféré (octets) | 10 / 10 | 2 868 / 3 821 | 4 507 | 3 821 | 686 | 15,2 | — | — |
| Première réponse écrite simulée · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · requêtes | 10 / 10 | 5 / 3 | 5 | 3 | 2 | 40 | — | — |
| Première réponse écrite simulée · tâches longues | 10 / 10 | 2 / 1 | 3 | 2 | 1 | 33,3 | — | — |
| Première réponse écrite simulée · temps bloquant (ms) | 10 / 10 | 315 / 90 | 331 | 174 | 157 | 47,4 | — | — |
| Première réponse écrite simulée · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · erreurs | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Audio simulé disponible · total transféré (octets) | 10 / 10 | 518 / 518 | 518 | 518 | 0 | 0 | — | — |
| Audio simulé disponible · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · requêtes | 10 / 10 | 1 / 1 | 1 | 1 | 0 | 0 | — | — |
| Audio simulé disponible · tâches longues | 10 / 10 | 2,5 / 1,5 | 3 | 2 | 1 | 33,3 | — | — |
| Audio simulé disponible · temps bloquant (ms) | 10 / 10 | 174,5 / 97 | 216 | 111 | 105 | 48,6 | — | — |
| Audio simulé disponible · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · total transféré (octets) | 10 / 10 | 15 731 / 1 819 | 16 094 | 1 819 | 14 275 | 88,7 | — | — |
| Paco → Progression · JavaScript (octets) | 10 / 10 | 10 443 / 0 | 10 443 | 0 | 10 443 | 100 | — | — |
| Paco → Progression · requêtes | 10 / 10 | 6 / 2 | 6 | 2 | 4 | 66,7 | — | — |
| Paco → Progression · tâches longues | 10 / 10 | 2 / 2 | 2 | 2 | 0 | 0 | — | — |
| Paco → Progression · temps bloquant (ms) | 10 / 10 | 71 / 20 | 89 | 32 | 57 | 64 | — | — |
| Paco → Progression · requêtes anticipées | 10 / 10 | 1 / 0 | 1 | 0 | 1 | 100 | — | — |
| Paco → Progression · volume anticipé (octets) | 10 / 10 | 1 702,5 / 0 | 1 705 | 0 | 1 705 | 100 | — | — |
| Paco → Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · total transféré (octets) | 10 / 10 | 3 806 / 3 796 | 3 808 | 3 797 | 11 | 0,3 | — | — |
| Progression → Accueil · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · requêtes | 10 / 10 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Progression → Accueil · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · total transféré (octets) | 10 / 10 | 2 337 / 2 337 | 2 337 | 2 337 | 0 | 0 | — | — |
| Retour arrière · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · requêtes | 10 / 10 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Retour arrière · tâches longues | 10 / 10 | 1 / 0 | 2 | 1 | 1 | 50 | — | — |
| Retour arrière · temps bloquant (ms) | 10 / 10 | 26,5 / 0 | 35 | 2 | 33 | 94,3 | — | — |
| Retour arrière · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · TTFB (ms) | 10 / 10 | 29,5 / 29,5 | 33 | 36 | -3 | -9,1 | — | — |
| Rechargement de Progression · FCP (ms) | 10 / 10 | 288 / 264 | 336 | 300 | 36 | 10,7 | — | — |
| Rechargement de Progression · total transféré (octets) | 10 / 10 | 47 738,5 / 14 550 | 47 912 | 14 550 | 33 362 | 69,6 | — | — |
| Rechargement de Progression · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · requêtes | 10 / 10 | 30,5 / 25 | 31 | 25 | 6 | 19,4 | — | — |
| Rechargement de Progression · tâches longues | 10 / 10 | 3 / 2 | 3 | 2 | 1 | 33,3 | — | — |
| Rechargement de Progression · temps bloquant (ms) | 10 / 10 | 117,5 / 69 | 167 | 122 | 45 | 26,9 | — | — |
| Rechargement de Progression · requêtes anticipées | 10 / 10 | 7 / 2 | 7 | 2 | 5 | 71,4 | — | — |
| Rechargement de Progression · volume anticipé (octets) | 10 / 10 | 9 013,5 / 2 577 | 9 476 | 2 577 | 6 899 | 72,8 | — | — |
| Rechargement de Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Page publique · délai (ms) | 2 460 – 2 886 | 2 634 – 2 963 |
| Page publique · TTFB (ms) | 97 – 169 | 18 – 65 |
| Page publique · FCP (ms) | 1 012 – 1 124 | 1 092 – 1 456 |
| Page publique · LCP (ms) | 1 976 – 2 660 | 1 116 – 1 508 |
| Page publique · CLS | 0,00221 – 0,00221 | 0 – 0 |
| Page publique · total transféré (octets) | 1 071 718 – 1 071 719 | 666 368 – 666 368 |
| Page publique · JavaScript (octets) | 174 411 – 174 411 | 175 340 – 175 340 |
| Page publique · requêtes | 33 – 33 | 32 – 32 |
| Page publique · tâches longues | 4 – 6 | 3 – 4 |
| Page publique · temps bloquant (ms) | 507 – 857 | 550 – 854 |
| Page publique · requêtes anticipées | 2 – 2 | 0 – 0 |
| Page publique · volume anticipé (octets) | 2 574 – 2 575 | 0 – 0 |
| Page publique · erreurs | 0 – 0 | 0 – 0 |
| Accueil direct · délai (ms) | 2 822 – 3 493 | 2 467 – 3 021 |
| Accueil direct · TTFB (ms) | 77 – 197 | 150 – 254 |
| Accueil direct · FCP (ms) | 852 – 1 112 | 944 – 1 268 |
| Accueil direct · LCP (ms) | 2 884 – 3 504 | 2 112 – 2 536 |
| Accueil direct · CLS | 0,0016 – 0,0016 | 0,0016 – 0,00203 |
| Accueil direct · total transféré (octets) | 592 500 – 594 192 | 555 839 – 555 839 |
| Accueil direct · JavaScript (octets) | 216 823 – 216 823 | 217 994 – 217 994 |
| Accueil direct · requêtes | 34 – 34 | 24 – 24 |
| Accueil direct · tâches longues | 5 – 9 | 3 – 6 |
| Accueil direct · temps bloquant (ms) | 740 – 996 | 622 – 839 |
| Accueil direct · requêtes anticipées | 9 – 9 | 0 – 0 |
| Accueil direct · volume anticipé (octets) | 11 183 – 12 875 | 0 – 0 |
| Accueil direct · erreurs | 0 – 0 | 0 – 0 |
| Accueil → Paco · délai (ms) | 1 004 – 1 366 | 827 – 951 |
| Accueil → Paco · total transféré (octets) | 37 785 – 37 787 | 40 930 – 42 369 |
| Accueil → Paco · JavaScript (octets) | 28 484 – 28 484 | 28 677 – 28 677 |
| Accueil → Paco · requêtes | 11 – 11 | 16 – 16 |
| Accueil → Paco · tâches longues | 3 – 4 | 3 – 4 |
| Accueil → Paco · temps bloquant (ms) | 245 – 573 | 136 – 205 |
| Accueil → Paco · requêtes anticipées | 0 – 0 | 2 – 2 |
| Accueil → Paco · volume anticipé (octets) | 0 – 0 | 925 – 1 845 |
| Accueil → Paco · erreurs | 2 – 2 | 0 – 0 |
| Première réponse écrite simulée · délai (ms) | 624 – 725 | 377 – 509 |
| Première réponse écrite simulée · total transféré (octets) | 2 863 – 4 507 | 3 821 – 3 821 |
| Première réponse écrite simulée · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · requêtes | 5 – 5 | 3 – 3 |
| Première réponse écrite simulée · tâches longues | 2 – 3 | 1 – 2 |
| Première réponse écrite simulée · temps bloquant (ms) | 268 – 331 | 62 – 174 |
| Première réponse écrite simulée · requêtes anticipées | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · erreurs | 2 – 2 | 0 – 0 |
| Audio simulé disponible · délai (ms) | 616 – 685 | 484 – 654 |
| Audio simulé disponible · total transféré (octets) | 518 – 518 | 518 – 518 |
| Audio simulé disponible · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes | 1 – 1 | 1 – 1 |
| Audio simulé disponible · tâches longues | 2 – 3 | 1 – 2 |
| Audio simulé disponible · temps bloquant (ms) | 148 – 216 | 58 – 111 |
| Audio simulé disponible · requêtes anticipées | 0 – 0 | 0 – 0 |
| Audio simulé disponible · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · erreurs | 0 – 0 | 0 – 0 |
| Paco → Progression · délai (ms) | 607 – 772 | 284 – 387 |
| Paco → Progression · total transféré (octets) | 13 967 – 16 094 | 1 819 – 1 819 |
| Paco → Progression · JavaScript (octets) | 10 443 – 10 443 | 0 – 0 |
| Paco → Progression · requêtes | 6 – 6 | 2 – 2 |
| Paco → Progression · tâches longues | 1 – 2 | 1 – 2 |
| Paco → Progression · temps bloquant (ms) | 44 – 89 | 4 – 32 |
| Paco → Progression · requêtes anticipées | 1 – 1 | 0 – 0 |
| Paco → Progression · volume anticipé (octets) | 1 700 – 1 705 | 0 – 0 |
| Paco → Progression · erreurs | 0 – 0 | 0 – 0 |
| Progression → Accueil · délai (ms) | 314 – 354 | 226 – 280 |
| Progression → Accueil · total transféré (octets) | 3 805 – 3 808 | 3 794 – 3 797 |
| Progression → Accueil · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes | 3 – 3 | 3 – 3 |
| Progression → Accueil · tâches longues | 0 – 0 | 0 – 0 |
| Progression → Accueil · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes anticipées | 0 – 0 | 0 – 0 |
| Progression → Accueil · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · erreurs | 0 – 0 | 0 – 0 |
| Retour arrière · délai (ms) | 288 – 460 | 258 – 303 |
| Retour arrière · total transféré (octets) | 2 337 – 2 337 | 1 819 – 2 337 |
| Retour arrière · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes | 3 – 3 | 2 – 3 |
| Retour arrière · tâches longues | 1 – 2 | 0 – 1 |
| Retour arrière · temps bloquant (ms) | 13 – 35 | 0 – 2 |
| Retour arrière · requêtes anticipées | 0 – 0 | 0 – 0 |
| Retour arrière · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · erreurs | 0 – 0 | 0 – 0 |
| Rechargement de Progression · délai (ms) | 1 150 – 1 345 | 933 – 1 033 |
| Rechargement de Progression · TTFB (ms) | 20 – 33 | 24 – 36 |
| Rechargement de Progression · FCP (ms) | 272 – 336 | 252 – 300 |
| Rechargement de Progression · LCP (ms) | 1 120 – 1 288 | 928 – 1 020 |
| Rechargement de Progression · CLS | 0,07704 – 0,07708 | 0,07674 – 0,07708 |
| Rechargement de Progression · total transféré (octets) | 46 271 – 47 912 | 14 549 – 14 550 |
| Rechargement de Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Rechargement de Progression · requêtes | 30 – 31 | 25 – 25 |
| Rechargement de Progression · tâches longues | 2 – 3 | 1 – 2 |
| Rechargement de Progression · temps bloquant (ms) | 86 – 167 | 57 – 122 |
| Rechargement de Progression · requêtes anticipées | 7 – 7 | 2 – 2 |
| Rechargement de Progression · volume anticipé (octets) | 7 835 – 9 476 | 2 576 – 2 577 |
| Rechargement de Progression · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · mobile · cache chaud · compte neuf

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
| Accueil direct · délai (ms) | 10 / 10 | 833,5 / 723 | 947 | 766 | 181 | 19,1 | < 800 ms | atteinte |
| Accueil direct · LCP (ms) | 10 / 10 | 870 / 654 | 988 | 728 | 260 | 26,3 | — | — |
| Accueil direct · CLS | 10 / 10 | 0,00116 / 0 | 0,00116 | 0 | 0,00116 | 100 | ≤ 0,10 | atteinte |
| Accueil → Paco · délai (ms) | 10 / 10 | 483 / 425 | 564 | 450 | 114 | 20,2 | < 200 et < 500 ms | manquée, Paco atteint |
| Première réponse écrite simulée · délai (ms) | 10 / 10 | 336 / 293 | 367 | 329 | 38 | 10,4 | — | — |
| Audio simulé disponible · délai (ms) | 10 / 10 | 386,5 / 350 | 420 | 476 | -56 | -13,3 | — | à répéter |
| Paco → Progression · délai (ms) | 10 / 10 | 438 / 184,5 | 465 | 242 | 223 | 48 | < 200 ms | manquée |
| Progression → Accueil · délai (ms) | 10 / 10 | 324 / 221,5 | 389 | 233 | 156 | 40,1 | < 200 ms | manquée |
| Retour arrière · délai (ms) | 10 / 10 | 217,5 / 231 | 224 | 260 | -36 | -16,1 | < 200 ms | manquée |
| Rechargement de Progression · délai (ms) | 10 / 10 | 912,5 / 811,5 | 1 553 | 1 039 | 514 | 33,1 | — | — |
| Rechargement de Progression · LCP (ms) | 10 / 10 | 880 / 792 | 1 424 | 1 040 | 384 | 27 | — | — |
| Rechargement de Progression · CLS | 10 / 10 | 0,00797 / 0 | 0,00797 | 0,00797 | 0 | 0 | ≤ 0,10 | atteinte |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Accueil direct · élément LCP | /monmono/ciel.svg × 10 | /monmono/ciel.svg × 10 |
| Accueil direct · Document (octets, p75) | 5 934 | 6 654 |
| Accueil direct · Fetch (octets, p75) | 10 693 | 0 |
| Accueil direct · Font (octets, p75) | 2 076 | 2 076 |
| Accueil direct · Image (octets, p75) | 1 557 | 1 557 |
| Accueil direct · Other (octets, p75) | 518 | 518 |
| Accueil direct · Script (octets, p75) | 0 | 0 |
| Accueil direct · Stylesheet (octets, p75) | 0 | 0 |
| Rechargement de Progression · élément LCP | P × 10 | P × 10 |
| Rechargement de Progression · Document (octets, p75) | 6 045 | 6 055 |
| Rechargement de Progression · Fetch (octets, p75) | 9 573 | 3 406 |
| Rechargement de Progression · Font (octets, p75) | 2 076 | 2 076 |
| Rechargement de Progression · Image (octets, p75) | 519 | 519 |
| Rechargement de Progression · Other (octets, p75) | 518 | 518 |
| Rechargement de Progression · Script (octets, p75) | 0 | 0 |
| Rechargement de Progression · Stylesheet (octets, p75) | 0 | 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Accueil direct · TTFB (ms) | 10 / 10 | 37 / 30,5 | 87 | 31 | 56 | 64,4 | — | — |
| Accueil direct · FCP (ms) | 10 / 10 | 262 / 242 | 384 | 272 | 112 | 29,2 | — | — |
| Accueil direct · total transféré (octets) | 10 / 10 | 19 686 / 10 805 | 20 778 | 10 805 | 9 973 | 48 | — | — |
| Accueil direct · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil direct · requêtes | 10 / 10 | 33,5 / 24 | 34 | 24 | 10 | 29,4 | — | — |
| Accueil direct · tâches longues | 10 / 10 | 1 / 1 | 1 | 1 | 0 | 0 | — | — |
| Accueil direct · temps bloquant (ms) | 10 / 10 | 50 / 55 | 91 | 88 | 3 | 3,3 | — | — |
| Accueil direct · requêtes anticipées | 10 / 10 | 8 / 0 | 8 | 0 | 8 | 100 | — | — |
| Accueil direct · volume anticipé (octets) | 10 / 10 | 8 772 / 0 | 9 864 | 0 | 9 864 | 100 | — | — |
| Accueil direct · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · total transféré (octets) | 10 / 10 | 5 522 / 7 781,5 | 5 523 | 7 783 | -2 260 | -40,9 | — | — |
| Accueil → Paco · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · requêtes | 10 / 10 | 11 / 14 | 11 | 15 | -4 | -36,4 | — | — |
| Accueil → Paco · tâches longues | 10 / 10 | 0 / 0 | 1 | 1 | 0 | 0 | — | — |
| Accueil → Paco · temps bloquant (ms) | 10 / 10 | 0 / 0 | 5 | 42 | -37 | -740 | — | — |
| Accueil → Paco · requêtes anticipées | 10 / 10 | 0 / 2 | 0 | 2 | -2 | — | — | — |
| Accueil → Paco · volume anticipé (octets) | 10 / 10 | 0 / 1 845 | 0 | 1 845 | -1 845 | — | — | — |
| Accueil → Paco · erreurs | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Première réponse écrite simulée · total transféré (octets) | 10 / 10 | 2 863,5 / 2 657 | 2 866 | 2 657 | 209 | 7,3 | — | — |
| Première réponse écrite simulée · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · requêtes | 10 / 10 | 5 / 3 | 5 | 5 | 0 | 0 | — | — |
| Première réponse écrite simulée · tâches longues | 10 / 10 | 1 / 1 | 1 | 1 | 0 | 0 | — | — |
| Première réponse écrite simulée · temps bloquant (ms) | 10 / 10 | 26 / 16,5 | 33 | 28 | 5 | 15,2 | — | — |
| Première réponse écrite simulée · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · erreurs | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Audio simulé disponible · total transféré (octets) | 10 / 10 | 518 / 518 | 518 | 518 | 0 | 0 | — | — |
| Audio simulé disponible · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · requêtes | 10 / 10 | 1 / 1 | 1 | 1 | 0 | 0 | — | — |
| Audio simulé disponible · tâches longues | 10 / 10 | 1 / 0,5 | 1 | 2 | -1 | -100 | — | — |
| Audio simulé disponible · temps bloquant (ms) | 10 / 10 | 15 / 3,5 | 27 | 34 | -7 | -25,9 | — | — |
| Audio simulé disponible · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · total transféré (octets) | 10 / 10 | 3 474,5 / 1 347 | 3 475 | 1 347 | 2 128 | 61,2 | — | — |
| Paco → Progression · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · requêtes | 10 / 10 | 5 / 2 | 5 | 2 | 3 | 60 | — | — |
| Paco → Progression · tâches longues | 10 / 10 | 0 / 0 | 1 | 1 | 0 | 0 | — | — |
| Paco → Progression · temps bloquant (ms) | 10 / 10 | 0 / 0 | 35 | 22 | 13 | 37,1 | — | — |
| Paco → Progression · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · total transféré (octets) | 10 / 10 | 3 334 / 3 323 | 3 335 | 3 324 | 11 | 0,3 | — | — |
| Progression → Accueil · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · requêtes | 10 / 10 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Progression → Accueil · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · total transféré (octets) | 10 / 10 | 1 606 / 1 865 | 1 865 | 1 865 | 0 | 0 | — | — |
| Retour arrière · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · requêtes | 10 / 10 | 2,5 / 3 | 3 | 3 | 0 | 0 | — | — |
| Retour arrière · tâches longues | 10 / 10 | 0 / 0 | 0 | 1 | -1 | — | — | — |
| Retour arrière · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 4 | -4 | — | — | — |
| Retour arrière · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · TTFB (ms) | 10 / 10 | 27 / 30 | 40 | 35 | 5 | 12,5 | — | — |
| Rechargement de Progression · FCP (ms) | 10 / 10 | 298 / 346 | 356 | 428 | -72 | -20,2 | — | à répéter |
| Rechargement de Progression · total transféré (octets) | 10 / 10 | 17 819 / 12 572,5 | 18 731 | 12 574 | 6 157 | 32,9 | — | — |
| Rechargement de Progression · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · requêtes | 10 / 10 | 30,5 / 25 | 31 | 25 | 6 | 19,4 | — | — |
| Rechargement de Progression · tâches longues | 10 / 10 | 1 / 1 | 2 | 2 | 0 | 0 | — | — |
| Rechargement de Progression · temps bloquant (ms) | 10 / 10 | 69,5 / 71 | 97 | 127 | -30 | -30,9 | — | — |
| Rechargement de Progression · requêtes anticipées | 10 / 10 | 7 / 2 | 7 | 2 | 5 | 71,4 | — | — |
| Rechargement de Progression · volume anticipé (octets) | 10 / 10 | 7 776,5 / 2 575,5 | 8 744 | 2 577 | 6 167 | 70,5 | — | — |
| Rechargement de Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Accueil direct · délai (ms) | 762 – 947 | 625 – 766 |
| Accueil direct · TTFB (ms) | 26 – 87 | 22 – 31 |
| Accueil direct · FCP (ms) | 208 – 384 | 212 – 272 |
| Accueil direct · LCP (ms) | 804 – 988 | 624 – 728 |
| Accueil direct · CLS | 0,00116 – 0,00116 | 0 – 0 |
| Accueil direct · total transféré (octets) | 18 826 – 20 778 | 10 805 – 10 805 |
| Accueil direct · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Accueil direct · requêtes | 33 – 34 | 24 – 24 |
| Accueil direct · tâches longues | 1 – 1 | 1 – 1 |
| Accueil direct · temps bloquant (ms) | 28 – 91 | 46 – 88 |
| Accueil direct · requêtes anticipées | 8 – 8 | 0 – 0 |
| Accueil direct · volume anticipé (octets) | 7 801 – 9 864 | 0 – 0 |
| Accueil direct · erreurs | 0 – 0 | 0 – 0 |
| Accueil → Paco · délai (ms) | 453 – 564 | 346 – 450 |
| Accueil → Paco · total transféré (octets) | 3 278 – 5 523 | 7 264 – 7 783 |
| Accueil → Paco · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Accueil → Paco · requêtes | 11 – 11 | 14 – 15 |
| Accueil → Paco · tâches longues | 0 – 1 | 0 – 1 |
| Accueil → Paco · temps bloquant (ms) | 0 – 5 | 0 – 42 |
| Accueil → Paco · requêtes anticipées | 0 – 0 | 2 – 2 |
| Accueil → Paco · volume anticipé (octets) | 0 – 0 | 1 122 – 1 845 |
| Accueil → Paco · erreurs | 2 – 2 | 0 – 0 |
| Première réponse écrite simulée · délai (ms) | 315 – 367 | 279 – 329 |
| Première réponse écrite simulée · total transféré (octets) | 1 211 – 2 866 | 2 657 – 2 657 |
| Première réponse écrite simulée · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · requêtes | 5 – 5 | 3 – 5 |
| Première réponse écrite simulée · tâches longues | 1 – 1 | 1 – 1 |
| Première réponse écrite simulée · temps bloquant (ms) | 15 – 33 | 10 – 28 |
| Première réponse écrite simulée · requêtes anticipées | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · erreurs | 2 – 2 | 0 – 0 |
| Audio simulé disponible · délai (ms) | 340 – 420 | 323 – 476 |
| Audio simulé disponible · total transféré (octets) | 518 – 518 | 518 – 518 |
| Audio simulé disponible · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes | 1 – 1 | 1 – 1 |
| Audio simulé disponible · tâches longues | 1 – 1 | 0 – 2 |
| Audio simulé disponible · temps bloquant (ms) | 2 – 27 | 0 – 34 |
| Audio simulé disponible · requêtes anticipées | 0 – 0 | 0 – 0 |
| Audio simulé disponible · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · erreurs | 0 – 0 | 0 – 0 |
| Paco → Progression · délai (ms) | 358 – 465 | 158 – 242 |
| Paco → Progression · total transféré (octets) | 3 474 – 3 475 | 1 347 – 1 347 |
| Paco → Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Paco → Progression · requêtes | 5 – 5 | 2 – 2 |
| Paco → Progression · tâches longues | 0 – 1 | 0 – 1 |
| Paco → Progression · temps bloquant (ms) | 0 – 35 | 0 – 22 |
| Paco → Progression · requêtes anticipées | 0 – 0 | 0 – 0 |
| Paco → Progression · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Paco → Progression · erreurs | 0 – 0 | 0 – 0 |
| Progression → Accueil · délai (ms) | 317 – 389 | 204 – 233 |
| Progression → Accueil · total transféré (octets) | 3 332 – 3 335 | 3 323 – 3 324 |
| Progression → Accueil · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes | 3 – 3 | 3 – 3 |
| Progression → Accueil · tâches longues | 0 – 0 | 0 – 0 |
| Progression → Accueil · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes anticipées | 0 – 0 | 0 – 0 |
| Progression → Accueil · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · erreurs | 0 – 0 | 0 – 0 |
| Retour arrière · délai (ms) | 207 – 224 | 205 – 260 |
| Retour arrière · total transféré (octets) | 1 347 – 1 865 | 1 347 – 1 865 |
| Retour arrière · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes | 2 – 3 | 2 – 3 |
| Retour arrière · tâches longues | 0 – 0 | 0 – 1 |
| Retour arrière · temps bloquant (ms) | 0 – 0 | 0 – 4 |
| Retour arrière · requêtes anticipées | 0 – 0 | 0 – 0 |
| Retour arrière · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · erreurs | 0 – 0 | 0 – 0 |
| Rechargement de Progression · délai (ms) | 850 – 1 553 | 727 – 1 039 |
| Rechargement de Progression · TTFB (ms) | 21 – 40 | 25 – 35 |
| Rechargement de Progression · FCP (ms) | 240 – 356 | 304 – 428 |
| Rechargement de Progression · LCP (ms) | 828 – 1 424 | 704 – 1 040 |
| Rechargement de Progression · CLS | 0,00797 – 0,00797 | 0 – 0,00797 |
| Rechargement de Progression · total transféré (octets) | 16 108 – 18 731 | 12 571 – 12 574 |
| Rechargement de Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Rechargement de Progression · requêtes | 30 – 31 | 25 – 25 |
| Rechargement de Progression · tâches longues | 1 – 2 | 1 – 2 |
| Rechargement de Progression · temps bloquant (ms) | 37 – 97 | 55 – 127 |
| Rechargement de Progression · requêtes anticipées | 7 – 7 | 2 – 2 |
| Rechargement de Progression · volume anticipé (octets) | 6 121 – 8 744 | 2 574 – 2 577 |
| Rechargement de Progression · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · mobile · cache chaud · invité

| Parcours | Échecs / essais avant → après | Erreurs avant → après |
|---|---:|---:|
| Page publique | 0/10 → 0/10 | 0 → 0 |
| Premier média | 0/10 → 0/10 | 0 → 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · délai (ms) | 10 / 10 | 855 / 830,5 | 976 | 975 | 1 | 0,1 | — | — |
| Page publique · LCP (ms) | 10 / 10 | 642 / 474 | 804 | 532 | 272 | 33,8 | < 1 500 ms | atteinte |
| Page publique · CLS | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | ≤ 0,10 | atteinte |
| Premier média · délai (ms) | 10 / 10 | 363,5 / 353 | 418 | 432 | -14 | -3,3 | — | — |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Page publique · élément LCP | /monmono/paysage.svg × 10 | /monmono/paysage.svg × 10 |
| Page publique · Document (octets, p75) | 7 347 | 626 |
| Page publique · Fetch (octets, p75) | 3 401 | 817 |
| Page publique · Font (octets, p75) | 2 596 | 2 596 |
| Page publique · Image (octets, p75) | 4 673 | 3 114 |
| Page publique · Other (octets, p75) | 518 | 1 291 |
| Page publique · Script (octets, p75) | 0 | 0 |
| Page publique · Stylesheet (octets, p75) | 0 | 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · TTFB (ms) | 10 / 10 | 21 / 12,5 | 30 | 14 | 16 | 53,3 | — | — |
| Page publique · FCP (ms) | 10 / 10 | 440 / 444 | 528 | 504 | 24 | 4,5 | — | — |
| Page publique · total transféré (octets) | 10 / 10 | 18 535 / 8 444 | 18 535 | 8 444 | 10 091 | 54,4 | — | — |
| Page publique · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Page publique · requêtes | 10 / 10 | 33 / 32 | 33 | 32 | 1 | 3 | — | — |
| Page publique · tâches longues | 10 / 10 | 1 / 1 | 1 | 2 | -1 | -100 | — | — |
| Page publique · temps bloquant (ms) | 10 / 10 | 11,5 / 15 | 43 | 63 | -20 | -46,5 | — | — |
| Page publique · requêtes anticipées | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Page publique · volume anticipé (octets) | 10 / 10 | 2 584 / 0 | 2 584 | 0 | 2 584 | 100 | — | — |
| Page publique · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · total transféré (octets) | 10 / 10 | 170 267,5 / 165 634 | 264 901 | 206 609 | 58 292 | 22 | — | — |
| Premier média · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · requêtes | 10 / 10 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Premier média · tâches longues | 10 / 10 | 1 / 1 | 1 | 2 | -1 | -100 | — | — |
| Premier média · temps bloquant (ms) | 10 / 10 | 52,5 / 34 | 72 | 69 | 3 | 4,2 | — | — |
| Premier média · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Page publique · délai (ms) | 759 – 976 | 791 – 975 |
| Page publique · TTFB (ms) | 18 – 30 | 9 – 14 |
| Page publique · FCP (ms) | 256 – 528 | 296 – 504 |
| Page publique · LCP (ms) | 612 – 804 | 440 – 532 |
| Page publique · CLS | 0 – 0 | 0 – 0 |
| Page publique · total transféré (octets) | 18 534 – 18 535 | 8 444 – 8 444 |
| Page publique · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Page publique · requêtes | 33 – 33 | 32 – 32 |
| Page publique · tâches longues | 0 – 1 | 1 – 2 |
| Page publique · temps bloquant (ms) | 0 – 43 | 0 – 63 |
| Page publique · requêtes anticipées | 2 – 2 | 0 – 0 |
| Page publique · volume anticipé (octets) | 2 583 – 2 584 | 0 – 0 |
| Page publique · erreurs | 0 – 0 | 0 – 0 |
| Premier média · délai (ms) | 329 – 418 | 334 – 432 |
| Premier média · total transféré (octets) | 147 634 – 264 901 | 132 634 – 206 609 |
| Premier média · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Premier média · requêtes | 3 – 3 | 3 – 3 |
| Premier média · tâches longues | 1 – 1 | 1 – 2 |
| Premier média · temps bloquant (ms) | 46 – 72 | 19 – 69 |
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
| Première réponse écrite simulée | 0/10 → 0/10 | 18 → 0 |
| Audio simulé disponible | 0/10 → 0/10 | 1 → 0 |
| Paco → Progression | 0/10 → 0/10 | 0 → 0 |
| Progression → Accueil | 0/10 → 0/10 | 0 → 0 |
| Retour arrière | 0/10 → 0/10 | 0 → 0 |
| Rechargement de Progression | 0/10 → 0/10 | 0 → 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · délai (ms) | 10 / 10 | 962,5 / 1 046,5 | 1 226 | 1 250 | -24 | -2 | — | — |
| Page publique · LCP (ms) | 10 / 10 | 940 / 580 | 1 076 | 660 | 416 | 38,7 | < 1 500 ms | atteinte |
| Page publique · CLS | 10 / 10 | 0,00111 / 0 | 0,00221 | 0 | 0,00221 | 100 | ≤ 0,10 | atteinte |
| Accueil direct · délai (ms) | 10 / 10 | 962 / 772 | 1 036 | 828 | 208 | 20,1 | < 800 ms | manquée |
| Accueil direct · LCP (ms) | 10 / 10 | 1 014 / 728 | 1 092 | 756 | 336 | 30,8 | — | — |
| Accueil direct · CLS | 10 / 10 | 0,0016 / 0 | 0,0016 | 0 | 0,0016 | 100 | ≤ 0,10 | atteinte, à répéter |
| Accueil → Paco · délai (ms) | 10 / 10 | 802 / 572 | 992 | 701 | 291 | 29,3 | < 200 et < 500 ms | manquée, Paco manqué |
| Première réponse écrite simulée · délai (ms) | 10 / 10 | 657,5 / 337,5 | 817 | 405 | 412 | 50,4 | — | — |
| Audio simulé disponible · délai (ms) | 10 / 10 | 548,5 / 514 | 669 | 547 | 122 | 18,2 | — | — |
| Paco → Progression · délai (ms) | 10 / 10 | 444,5 / 272 | 730 | 305 | 425 | 58,2 | < 200 ms | manquée |
| Progression → Accueil · délai (ms) | 10 / 10 | 347 / 241 | 371 | 317 | 54 | 14,6 | < 200 ms | manquée |
| Retour arrière · délai (ms) | 10 / 10 | 354 / 266 | 601 | 322 | 279 | 46,4 | < 200 ms | manquée |
| Rechargement de Progression · délai (ms) | 10 / 10 | 1 142,5 / 1 041 | 1 280 | 1 188 | 92 | 7,2 | — | — |
| Rechargement de Progression · LCP (ms) | 10 / 10 | 1 102 / 1 012 | 1 248 | 1 168 | 80 | 6,4 | — | — |
| Rechargement de Progression · CLS | 10 / 10 | 0,07674 / 0,07674 | 0,07708 | 0,07674 | 0,00034 | 0,4 | ≤ 0,10 | atteinte |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Page publique · élément LCP | /monmono/paysage.svg × 10 | /monmono/paysage.svg × 10 |
| Page publique · Document (octets, p75) | 7 928 | 626 |
| Page publique · Fetch (octets, p75) | 3 391 | 817 |
| Page publique · Font (octets, p75) | 2 596 | 2 596 |
| Page publique · Image (octets, p75) | 4 673 | 3 114 |
| Page publique · Other (octets, p75) | 518 | 1 290 |
| Page publique · Script (octets, p75) | 0 | 0 |
| Page publique · Stylesheet (octets, p75) | 0 | 0 |
| Accueil direct · élément LCP | /monmono/ciel.svg × 10 | /monmono/ciel.svg × 10 |
| Accueil direct · Document (octets, p75) | 33 919 | 8 623 |
| Accueil direct · Fetch (octets, p75) | 14 177 | 0 |
| Accueil direct · Font (octets, p75) | 2 076 | 2 076 |
| Accueil direct · Image (octets, p75) | 1 557 | 1 557 |
| Accueil direct · Other (octets, p75) | 518 | 518 |
| Accueil direct · Script (octets, p75) | 0 | 0 |
| Accueil direct · Stylesheet (octets, p75) | 0 | 0 |
| Rechargement de Progression · élément LCP | P × 10 | P × 10 |
| Rechargement de Progression · Document (octets, p75) | 34 022 | 7 559 |
| Rechargement de Progression · Fetch (octets, p75) | 11 356 | 3 878 |
| Rechargement de Progression · Font (octets, p75) | 2 076 | 2 076 |
| Rechargement de Progression · Image (octets, p75) | 519 | 519 |
| Rechargement de Progression · Other (octets, p75) | 518 | 518 |
| Rechargement de Progression · Script (octets, p75) | 0 | 0 |
| Rechargement de Progression · Stylesheet (octets, p75) | 0 | 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · TTFB (ms) | 10 / 10 | 38,5 / 9,5 | 59 | 11 | 48 | 81,4 | — | — |
| Page publique · FCP (ms) | 10 / 10 | 238 / 478 | 304 | 600 | -296 | -97,4 | — | à répéter |
| Page publique · total transféré (octets) | 10 / 10 | 19 104,5 / 8 443 | 19 106 | 8 443 | 10 663 | 55,8 | — | — |
| Page publique · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Page publique · requêtes | 10 / 10 | 33 / 32 | 33 | 32 | 1 | 3 | — | — |
| Page publique · tâches longues | 10 / 10 | 2 / 1 | 4 | 2 | 2 | 50 | — | — |
| Page publique · temps bloquant (ms) | 10 / 10 | 85 / 20 | 133 | 59 | 74 | 55,6 | — | — |
| Page publique · requêtes anticipées | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Page publique · volume anticipé (octets) | 10 / 10 | 2 572,5 / 0 | 2 574 | 0 | 2 574 | 100 | — | — |
| Page publique · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil direct · TTFB (ms) | 10 / 10 | 25,5 / 32 | 42 | 41 | 1 | 2,4 | — | — |
| Accueil direct · FCP (ms) | 10 / 10 | 240 / 300 | 252 | 348 | -96 | -38,1 | — | à répéter |
| Accueil direct · total transféré (octets) | 10 / 10 | 51 136,5 / 12 774 | 52 247 | 12 774 | 39 473 | 75,6 | — | — |
| Accueil direct · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil direct · requêtes | 10 / 10 | 34,5 / 24 | 35 | 24 | 11 | 31,4 | — | — |
| Accueil direct · tâches longues | 10 / 10 | 1 / 1 | 2 | 1 | 1 | 50 | — | — |
| Accueil direct · temps bloquant (ms) | 10 / 10 | 38,5 / 48,5 | 48 | 64 | -16 | -33,3 | — | — |
| Accueil direct · requêtes anticipées | 10 / 10 | 9 / 0 | 9 | 0 | 9 | 100 | — | — |
| Accueil direct · volume anticipé (octets) | 10 / 10 | 11 182,5 / 0 | 12 873 | 0 | 12 873 | 100 | — | — |
| Accueil direct · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · total transféré (octets) | 10 / 10 | 6 687 / 10 716,5 | 6 688 | 11 075 | -4 387 | -65,6 | — | — |
| Accueil → Paco · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · requêtes | 10 / 10 | 11 / 16 | 11 | 16 | -5 | -45,5 | — | — |
| Accueil → Paco · tâches longues | 10 / 10 | 2 / 1 | 2 | 2 | 0 | 0 | — | — |
| Accueil → Paco · temps bloquant (ms) | 10 / 10 | 185 / 70 | 305 | 110 | 195 | 63,9 | — | — |
| Accueil → Paco · requêtes anticipées | 10 / 10 | 0 / 2 | 0 | 2 | -2 | — | — | — |
| Accueil → Paco · volume anticipé (octets) | 10 / 10 | 0 / 1 845 | 0 | 1 845 | -1 845 | — | — | — |
| Accueil → Paco · erreurs | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Première réponse écrite simulée · total transféré (octets) | 10 / 10 | 4 502 / 3 821 | 4 507 | 3 821 | 686 | 15,2 | — | — |
| Première réponse écrite simulée · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · requêtes | 10 / 10 | 5 / 3 | 5 | 3 | 2 | 40 | — | — |
| Première réponse écrite simulée · tâches longues | 10 / 10 | 3,5 / 1 | 4 | 2 | 2 | 50 | — | — |
| Première réponse écrite simulée · temps bloquant (ms) | 10 / 10 | 319 / 39,5 | 429 | 62 | 367 | 85,5 | — | — |
| Première réponse écrite simulée · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · erreurs | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Audio simulé disponible · total transféré (octets) | 10 / 10 | 518 / 518 | 518 | 518 | 0 | 0 | — | — |
| Audio simulé disponible · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · requêtes | 10 / 10 | 1 / 1 | 1 | 1 | 0 | 0 | — | — |
| Audio simulé disponible · tâches longues | 10 / 10 | 2 / 2 | 2 | 2 | 0 | 0 | — | — |
| Audio simulé disponible · temps bloquant (ms) | 10 / 10 | 84 / 39 | 148 | 97 | 51 | 34,5 | — | — |
| Audio simulé disponible · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · total transféré (octets) | 10 / 10 | 4 797,5 / 1 819 | 5 650 | 1 819 | 3 831 | 67,8 | — | — |
| Paco → Progression · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · requêtes | 10 / 10 | 6 / 2 | 6 | 2 | 4 | 66,7 | — | — |
| Paco → Progression · tâches longues | 10 / 10 | 1 / 0 | 2 | 0 | 2 | 100 | — | — |
| Paco → Progression · temps bloquant (ms) | 10 / 10 | 11,5 / 0 | 68 | 0 | 68 | 100 | — | — |
| Paco → Progression · requêtes anticipées | 10 / 10 | 1 / 0 | 1 | 0 | 1 | 100 | — | — |
| Paco → Progression · volume anticipé (octets) | 10 / 10 | 1 703 / 0 | 1 705 | 0 | 1 705 | 100 | — | — |
| Paco → Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · total transféré (octets) | 10 / 10 | 3 805 / 3 795,5 | 3 806 | 3 796 | 10 | 0,3 | — | — |
| Progression → Accueil · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · requêtes | 10 / 10 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Progression → Accueil · tâches longues | 10 / 10 | 0 / 0 | 0 | 1 | -1 | — | — | — |
| Progression → Accueil · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 3 | -3 | — | — | — |
| Progression → Accueil · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · total transféré (octets) | 10 / 10 | 2 337 / 2 337 | 2 337 | 2 337 | 0 | 0 | — | — |
| Retour arrière · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · requêtes | 10 / 10 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Retour arrière · tâches longues | 10 / 10 | 1,5 / 0 | 4 | 1 | 3 | 75 | — | — |
| Retour arrière · temps bloquant (ms) | 10 / 10 | 30 / 0 | 157 | 41 | 116 | 73,9 | — | — |
| Retour arrière · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · TTFB (ms) | 10 / 10 | 28,5 / 21 | 35 | 29 | 6 | 17,1 | — | — |
| Rechargement de Progression · FCP (ms) | 10 / 10 | 366 / 356 | 420 | 452 | -32 | -7,6 | — | — |
| Rechargement de Progression · total transféré (octets) | 10 / 10 | 47 912 / 14 549 | 48 491 | 14 550 | 33 941 | 70 | — | — |
| Rechargement de Progression · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · requêtes | 10 / 10 | 31 / 25 | 31 | 25 | 6 | 19,4 | — | — |
| Rechargement de Progression · tâches longues | 10 / 10 | 2,5 / 2 | 3 | 2 | 1 | 33,3 | — | — |
| Rechargement de Progression · temps bloquant (ms) | 10 / 10 | 75,5 / 90 | 159 | 114 | 45 | 28,3 | — | — |
| Rechargement de Progression · requêtes anticipées | 10 / 10 | 7 / 2 | 8 | 2 | 6 | 75 | — | — |
| Rechargement de Progression · volume anticipé (octets) | 10 / 10 | 9 472,5 / 2 576 | 9 478 | 2 577 | 6 901 | 72,8 | — | — |
| Rechargement de Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Page publique · délai (ms) | 810 – 1 226 | 862 – 1 250 |
| Page publique · TTFB (ms) | 27 – 59 | 9 – 11 |
| Page publique · FCP (ms) | 224 – 304 | 336 – 600 |
| Page publique · LCP (ms) | 776 – 1 076 | 472 – 660 |
| Page publique · CLS | 0 – 0,00221 | 0 – 0 |
| Page publique · total transféré (octets) | 18 197 – 19 106 | 8 443 – 8 443 |
| Page publique · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Page publique · requêtes | 33 – 33 | 32 – 32 |
| Page publique · tâches longues | 2 – 4 | 1 – 2 |
| Page publique · temps bloquant (ms) | 28 – 133 | 2 – 59 |
| Page publique · requêtes anticipées | 2 – 2 | 0 – 0 |
| Page publique · volume anticipé (octets) | 1 665 – 2 574 | 0 – 0 |
| Page publique · erreurs | 0 – 0 | 0 – 0 |
| Accueil direct · délai (ms) | 883 – 1 036 | 712 – 828 |
| Accueil direct · TTFB (ms) | 21 – 42 | 26 – 41 |
| Accueil direct · FCP (ms) | 224 – 252 | 240 – 348 |
| Accueil direct · LCP (ms) | 924 – 1 092 | 708 – 756 |
| Accueil direct · CLS | 0,0016 – 0,0016 | 0 – 0 |
| Accueil direct · total transféré (octets) | 48 860 – 52 247 | 12 774 – 12 774 |
| Accueil direct · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Accueil direct · requêtes | 34 – 35 | 24 – 24 |
| Accueil direct · tâches longues | 1 – 2 | 1 – 1 |
| Accueil direct · temps bloquant (ms) | 11 – 48 | 35 – 64 |
| Accueil direct · requêtes anticipées | 9 – 9 | 0 – 0 |
| Accueil direct · volume anticipé (octets) | 9 489 – 12 873 | 0 – 0 |
| Accueil direct · erreurs | 0 – 0 | 0 – 0 |
| Accueil → Paco · délai (ms) | 698 – 992 | 492 – 701 |
| Accueil → Paco · total transféré (octets) | 6 685 – 6 688 | 10 155 – 11 075 |
| Accueil → Paco · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Accueil → Paco · requêtes | 11 – 11 | 16 – 16 |
| Accueil → Paco · tâches longues | 2 – 2 | 1 – 2 |
| Accueil → Paco · temps bloquant (ms) | 131 – 305 | 52 – 110 |
| Accueil → Paco · requêtes anticipées | 0 – 0 | 2 – 2 |
| Accueil → Paco · volume anticipé (octets) | 0 – 0 | 1 845 – 1 845 |
| Accueil → Paco · erreurs | 2 – 2 | 0 – 0 |
| Première réponse écrite simulée · délai (ms) | 621 – 817 | 315 – 405 |
| Première réponse écrite simulée · total transféré (octets) | 2 868 – 4 507 | 2 285 – 3 821 |
| Première réponse écrite simulée · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · requêtes | 5 – 5 | 3 – 3 |
| Première réponse écrite simulée · tâches longues | 2 – 4 | 1 – 2 |
| Première réponse écrite simulée · temps bloquant (ms) | 268 – 429 | 30 – 62 |
| Première réponse écrite simulée · requêtes anticipées | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · erreurs | 2 – 2 | 0 – 0 |
| Audio simulé disponible · délai (ms) | 504 – 669 | 419 – 547 |
| Audio simulé disponible · total transféré (octets) | 518 – 518 | 518 – 518 |
| Audio simulé disponible · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes | 1 – 1 | 1 – 1 |
| Audio simulé disponible · tâches longues | 2 – 2 | 1 – 2 |
| Audio simulé disponible · temps bloquant (ms) | 49 – 148 | 32 – 97 |
| Audio simulé disponible · requêtes anticipées | 0 – 0 | 0 – 0 |
| Audio simulé disponible · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · erreurs | 0 – 0 | 0 – 0 |
| Paco → Progression · délai (ms) | 424 – 730 | 226 – 305 |
| Paco → Progression · total transféré (octets) | 3 946 – 5 650 | 1 819 – 1 819 |
| Paco → Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Paco → Progression · requêtes | 6 – 6 | 2 – 2 |
| Paco → Progression · tâches longues | 1 – 2 | 0 – 0 |
| Paco → Progression · temps bloquant (ms) | 1 – 68 | 0 – 0 |
| Paco → Progression · requêtes anticipées | 1 – 1 | 0 – 0 |
| Paco → Progression · volume anticipé (octets) | 0 – 1 705 | 0 – 0 |
| Paco → Progression · erreurs | 0 – 0 | 0 – 0 |
| Progression → Accueil · délai (ms) | 326 – 371 | 226 – 317 |
| Progression → Accueil · total transféré (octets) | 3 804 – 3 806 | 3 794 – 3 796 |
| Progression → Accueil · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes | 3 – 3 | 3 – 3 |
| Progression → Accueil · tâches longues | 0 – 0 | 0 – 1 |
| Progression → Accueil · temps bloquant (ms) | 0 – 0 | 0 – 3 |
| Progression → Accueil · requêtes anticipées | 0 – 0 | 0 – 0 |
| Progression → Accueil · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · erreurs | 0 – 0 | 0 – 0 |
| Retour arrière · délai (ms) | 290 – 601 | 249 – 322 |
| Retour arrière · total transféré (octets) | 2 337 – 2 337 | 1 819 – 2 337 |
| Retour arrière · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes | 3 – 3 | 2 – 3 |
| Retour arrière · tâches longues | 1 – 4 | 0 – 1 |
| Retour arrière · temps bloquant (ms) | 4 – 157 | 0 – 41 |
| Retour arrière · requêtes anticipées | 0 – 0 | 0 – 0 |
| Retour arrière · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · erreurs | 0 – 0 | 0 – 0 |
| Rechargement de Progression · délai (ms) | 1 029 – 1 280 | 890 – 1 188 |
| Rechargement de Progression · TTFB (ms) | 23 – 35 | 19 – 29 |
| Rechargement de Progression · FCP (ms) | 292 – 420 | 260 – 452 |
| Rechargement de Progression · LCP (ms) | 1 000 – 1 248 | 860 – 1 168 |
| Rechargement de Progression · CLS | 0,07674 – 0,07708 | 0 – 0,07674 |
| Rechargement de Progression · total transféré (octets) | 47 908 – 48 491 | 14 548 – 14 550 |
| Rechargement de Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Rechargement de Progression · requêtes | 30 – 31 | 25 – 25 |
| Rechargement de Progression · tâches longues | 2 – 3 | 1 – 2 |
| Rechargement de Progression · temps bloquant (ms) | 44 – 159 | 55 – 114 |
| Rechargement de Progression · requêtes anticipées | 7 – 8 | 2 – 2 |
| Rechargement de Progression · volume anticipé (octets) | 9 472 – 9 478 | 2 575 – 2 577 |
| Rechargement de Progression · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · ordinateur · cache vide · compte neuf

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
| Accueil direct · délai (ms) | 10 / 10 | 1 123,5 / 1 299,5 | 1 293 | 1 454 | -161 | -12,5 | — | à répéter |
| Accueil direct · LCP (ms) | 10 / 10 | 1 184 / 998 | 1 352 | 1 320 | 32 | 2,4 | — | — |
| Accueil direct · CLS | 10 / 10 | 0,00221 / 0,00221 | 0,00221 | 0,00221 | 0 | 0 | — | à répéter |
| Accueil → Paco · délai (ms) | 10 / 10 | 298,5 / 300 | 380 | 362 | 18 | 4,7 | — | — |
| Première réponse écrite simulée · délai (ms) | 10 / 10 | 194,5 / 225 | 196 | 275 | -79 | -40,3 | — | à répéter |
| Audio simulé disponible · délai (ms) | 10 / 10 | 225 / 198 | 249 | 211 | 38 | 15,3 | — | — |
| Paco → Progression · délai (ms) | 10 / 10 | 165 / 110,5 | 174 | 126 | 48 | 27,6 | — | — |
| Progression → Accueil · délai (ms) | 10 / 10 | 123,5 / 127 | 155 | 137 | 18 | 11,6 | — | — |
| Retour arrière · délai (ms) | 10 / 10 | 128,5 / 111,5 | 198 | 126 | 72 | 36,4 | — | — |
| Rechargement de Progression · délai (ms) | 10 / 10 | 411,5 / 428 | 555 | 619 | -64 | -11,5 | — | à répéter |
| Rechargement de Progression · LCP (ms) | 10 / 10 | 386 / 388 | 532 | 592 | -60 | -11,3 | — | à répéter |
| Rechargement de Progression · CLS | 10 / 10 | 0,00012 / 0,00012 | 0,00012 | 0,00012 | 0 | 0 | — | — |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Accueil direct · élément LCP | /monmono/ciel.svg × 10 | /monmono/ciel.svg × 10 |
| Accueil direct · Document (octets, p75) | 5 934 | 6 654 |
| Accueil direct · Fetch (octets, p75) | 5 749 | 0 |
| Accueil direct · Font (octets, p75) | 72 080 | 72 080 |
| Accueil direct · Image (octets, p75) | 236 829 | 236 829 |
| Accueil direct · Other (octets, p75) | 886 | 886 |
| Accueil direct · Script (octets, p75) | 216 823 | 217 994 |
| Accueil direct · Stylesheet (octets, p75) | 19 479 | 19 427 |
| Rechargement de Progression · élément LCP | P × 10 | P × 10 |
| Rechargement de Progression · Document (octets, p75) | 6 045 | 6 055 |
| Rechargement de Progression · Fetch (octets, p75) | 6 817 | 3 404 |
| Rechargement de Progression · Font (octets, p75) | 2 076 | 2 076 |
| Rechargement de Progression · Image (octets, p75) | 519 | 519 |
| Rechargement de Progression · Other (octets, p75) | 518 | 518 |
| Rechargement de Progression · Script (octets, p75) | 0 | 0 |
| Rechargement de Progression · Stylesheet (octets, p75) | 0 | 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Accueil direct · TTFB (ms) | 10 / 10 | 145 / 117,5 | 164 | 158 | 6 | 3,7 | — | — |
| Accueil direct · FCP (ms) | 10 / 10 | 506 / 728 | 588 | 784 | -196 | -33,3 | — | à répéter |
| Accueil direct · total transféré (octets) | 10 / 10 | 556 234,5 / 553 870 | 557 780 | 553 870 | 3 910 | 0,7 | — | — |
| Accueil direct · JavaScript (octets) | 10 / 10 | 216 823 / 217 994 | 216 823 | 217 994 | -1 171 | -0,5 | — | — |
| Accueil direct · requêtes | 10 / 10 | 33 / 24 | 33 | 24 | 9 | 27,3 | — | — |
| Accueil direct · tâches longues | 10 / 10 | 1,5 / 3 | 2 | 3 | -1 | -50 | — | — |
| Accueil direct · temps bloquant (ms) | 10 / 10 | 117 / 264,5 | 242 | 369 | -127 | -52,5 | — | à répéter |
| Accueil direct · requêtes anticipées | 10 / 10 | 8 / 0 | 8 | 0 | 8 | 100 | — | — |
| Accueil direct · volume anticipé (octets) | 10 / 10 | 3 374,5 / 0 | 4 920 | 0 | 4 920 | 100 | — | — |
| Accueil direct · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · total transféré (octets) | 10 / 10 | 36 262,5 / 49 703,5 | 36 622 | 51 796 | -15 174 | -41,4 | — | — |
| Accueil → Paco · JavaScript (octets) | 10 / 10 | 28 484 / 39 268 | 28 484 | 39 268 | -10 784 | -37,9 | — | — |
| Accueil → Paco · requêtes | 10 / 10 | 11 / 16 | 11 | 16 | -5 | -45,5 | — | — |
| Accueil → Paco · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · requêtes anticipées | 10 / 10 | 0 / 2 | 0 | 2 | -2 | — | — | — |
| Accueil → Paco · volume anticipé (octets) | 10 / 10 | 0 / 925 | 0 | 925 | -925 | — | — | — |
| Accueil → Paco · erreurs | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Première réponse écrite simulée · total transféré (octets) | 10 / 10 | 2 866 / 2 657 | 2 871 | 2 657 | 214 | 7,5 | — | — |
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
| Paco → Progression · total transféré (octets) | 10 / 10 | 12 494,5 / 1 347 | 13 917 | 1 347 | 12 570 | 90,3 | — | — |
| Paco → Progression · JavaScript (octets) | 10 / 10 | 10 443 / 0 | 10 443 | 0 | 10 443 | 100 | — | — |
| Paco → Progression · requêtes | 10 / 10 | 5 / 2 | 5 | 2 | 3 | 60 | — | — |
| Paco → Progression · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · total transféré (octets) | 10 / 10 | 3 334 / 2 600 | 3 334 | 3 324 | 10 | 0,3 | — | — |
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
| Rechargement de Progression · TTFB (ms) | 10 / 10 | 16 / 30,5 | 21 | 39 | -18 | -85,7 | — | — |
| Rechargement de Progression · FCP (ms) | 10 / 10 | 164 / 154 | 176 | 204 | -28 | -15,9 | — | — |
| Rechargement de Progression · total transféré (octets) | 10 / 10 | 15 087 / 11 304 | 15 975 | 12 572 | 3 403 | 21,3 | — | — |
| Rechargement de Progression · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · requêtes | 10 / 10 | 30 / 25 | 30 | 25 | 5 | 16,7 | — | — |
| Rechargement de Progression · tâches longues | 10 / 10 | 0 / 0 | 0 | 1 | -1 | — | — | — |
| Rechargement de Progression · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 21 | -21 | — | — | — |
| Rechargement de Progression · requêtes anticipées | 10 / 10 | 7 / 2 | 7 | 2 | 5 | 71,4 | — | — |
| Rechargement de Progression · volume anticipé (octets) | 10 / 10 | 5 100 / 1 307 | 5 988 | 2 575 | 3 413 | 57 | — | — |
| Rechargement de Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Accueil direct · délai (ms) | 1 027 – 1 293 | 1 085 – 1 454 |
| Accueil direct · TTFB (ms) | 95 – 164 | 88 – 158 |
| Accueil direct · FCP (ms) | 456 – 588 | 548 – 784 |
| Accueil direct · LCP (ms) | 1 096 – 1 352 | 868 – 1 320 |
| Accueil direct · CLS | 0,00221 – 0,00221 | 0,00221 – 0,00221 |
| Accueil direct · total transféré (octets) | 555 744 – 557 780 | 553 870 – 553 870 |
| Accueil direct · JavaScript (octets) | 216 823 – 216 823 | 217 994 – 217 994 |
| Accueil direct · requêtes | 33 – 33 | 24 – 24 |
| Accueil direct · tâches longues | 1 – 2 | 2 – 3 |
| Accueil direct · temps bloquant (ms) | 91 – 242 | 211 – 369 |
| Accueil direct · requêtes anticipées | 8 – 8 | 0 – 0 |
| Accueil direct · volume anticipé (octets) | 2 778 – 4 920 | 0 – 0 |
| Accueil direct · erreurs | 0 – 0 | 0 – 0 |
| Accueil → Paco · délai (ms) | 260 – 380 | 239 – 362 |
| Accueil → Paco · total transféré (octets) | 34 378 – 36 622 | 48 983 – 51 796 |
| Accueil → Paco · JavaScript (octets) | 28 484 – 28 484 | 39 268 – 39 268 |
| Accueil → Paco · requêtes | 11 – 11 | 16 – 16 |
| Accueil → Paco · tâches longues | 0 – 0 | 0 – 0 |
| Accueil → Paco · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Accueil → Paco · requêtes anticipées | 0 – 0 | 2 – 2 |
| Accueil → Paco · volume anticipé (octets) | 0 – 0 | 207 – 925 |
| Accueil → Paco · erreurs | 2 – 2 | 0 – 0 |
| Première réponse écrite simulée · délai (ms) | 189 – 196 | 206 – 275 |
| Première réponse écrite simulée · total transféré (octets) | 2 861 – 2 871 | 1 680 – 2 657 |
| Première réponse écrite simulée · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · requêtes | 5 – 5 | 3 – 3 |
| Première réponse écrite simulée · tâches longues | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · requêtes anticipées | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · erreurs | 2 – 2 | 0 – 0 |
| Audio simulé disponible · délai (ms) | 198 – 249 | 191 – 211 |
| Audio simulé disponible · total transféré (octets) | 518 – 518 | 518 – 518 |
| Audio simulé disponible · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes | 1 – 1 | 1 – 1 |
| Audio simulé disponible · tâches longues | 0 – 0 | 0 – 0 |
| Audio simulé disponible · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes anticipées | 0 – 0 | 0 – 0 |
| Audio simulé disponible · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · erreurs | 0 – 0 | 0 – 0 |
| Paco → Progression · délai (ms) | 160 – 174 | 101 – 126 |
| Paco → Progression · total transféré (octets) | 11 790 – 13 917 | 1 347 – 1 347 |
| Paco → Progression · JavaScript (octets) | 10 443 – 10 443 | 0 – 0 |
| Paco → Progression · requêtes | 5 – 5 | 2 – 2 |
| Paco → Progression · tâches longues | 0 – 0 | 0 – 0 |
| Paco → Progression · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Paco → Progression · requêtes anticipées | 0 – 0 | 0 – 0 |
| Paco → Progression · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Paco → Progression · erreurs | 0 – 0 | 0 – 0 |
| Progression → Accueil · délai (ms) | 113 – 155 | 111 – 137 |
| Progression → Accueil · total transféré (octets) | 1 347 – 3 334 | 1 347 – 3 324 |
| Progression → Accueil · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes | 3 – 3 | 3 – 3 |
| Progression → Accueil · tâches longues | 0 – 0 | 0 – 0 |
| Progression → Accueil · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes anticipées | 0 – 0 | 0 – 0 |
| Progression → Accueil · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · erreurs | 0 – 0 | 0 – 0 |
| Retour arrière · délai (ms) | 113 – 198 | 101 – 126 |
| Retour arrière · total transféré (octets) | 1 347 – 1 347 | 1 347 – 1 347 |
| Retour arrière · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes | 2 – 2 | 2 – 2 |
| Retour arrière · tâches longues | 0 – 0 | 0 – 0 |
| Retour arrière · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes anticipées | 0 – 0 | 0 – 0 |
| Retour arrière · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · erreurs | 0 – 0 | 0 – 0 |
| Rechargement de Progression · délai (ms) | 292 – 555 | 285 – 619 |
| Rechargement de Progression · TTFB (ms) | 16 – 21 | 18 – 39 |
| Rechargement de Progression · FCP (ms) | 116 – 176 | 128 – 204 |
| Rechargement de Progression · LCP (ms) | 268 – 532 | 256 – 592 |
| Rechargement de Progression · CLS | 0,00012 – 0,00012 | 0,00012 – 0,00012 |
| Rechargement de Progression · total transféré (octets) | 13 348 – 15 975 | 10 907 – 12 572 |
| Rechargement de Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Rechargement de Progression · requêtes | 30 – 30 | 25 – 25 |
| Rechargement de Progression · tâches longues | 0 – 0 | 0 – 1 |
| Rechargement de Progression · temps bloquant (ms) | 0 – 0 | 0 – 21 |
| Rechargement de Progression · requêtes anticipées | 7 – 7 | 2 – 2 |
| Rechargement de Progression · volume anticipé (octets) | 3 361 – 5 988 | 910 – 2 575 |
| Rechargement de Progression · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · ordinateur · cache vide · invité

| Parcours | Échecs / essais avant → après | Erreurs avant → après |
|---|---:|---:|
| Page publique | 0/10 → 0/10 | 0 → 0 |
| Premier média | 0/10 → 0/10 | 0 → 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · délai (ms) | 10 / 10 | 1 310,5 / 1 253 | 1 928 | 1 455 | 473 | 24,5 | — | — |
| Page publique · LCP (ms) | 10 / 10 | 1 022 / 924 | 1 432 | 972 | 460 | 32,1 | — | — |
| Page publique · CLS | 10 / 10 | 0,0021 / 0,0021 | 0,0021 | 0,0021 | 0 | 0 | — | — |
| Premier média · délai (ms) | 10 / 10 | 379 / 350 | 702 | 435 | 267 | 38 | — | — |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Page publique · élément LCP | /monmono/paco-conseil.webp × 10 | /monmono/paco-conseil.webp × 10 |
| Page publique · Document (octets, p75) | 7 347 | 7 027 |
| Page publique · Fetch (octets, p75) | 3 401 | 817 |
| Page publique · Font (octets, p75) | 138 922 | 138 922 |
| Page publique · Image (octets, p75) | 719 483 | 307 951 |
| Page publique · Other (octets, p75) | 886 | 1 659 |
| Page publique · Script (octets, p75) | 174 411 | 175 340 |
| Page publique · Stylesheet (octets, p75) | 26 697 | 26 685 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · TTFB (ms) | 10 / 10 | 69,5 / 22 | 84 | 50 | 34 | 40,5 | — | — |
| Page publique · FCP (ms) | 10 / 10 | 988 / 760 | 1 120 | 916 | 204 | 18,2 | — | — |
| Page publique · total transféré (octets) | 10 / 10 | 1 071 145 / 658 401 | 1 071 147 | 658 401 | 412 746 | 38,5 | — | — |
| Page publique · JavaScript (octets) | 10 / 10 | 174 411 / 175 340 | 174 411 | 175 340 | -929 | -0,5 | — | — |
| Page publique · requêtes | 10 / 10 | 33 / 32 | 33 | 32 | 1 | 3 | — | — |
| Page publique · tâches longues | 10 / 10 | 2 / 2 | 3 | 3 | 0 | 0 | — | — |
| Page publique · temps bloquant (ms) | 10 / 10 | 236 / 196,5 | 442 | 482 | -40 | -9 | — | — |
| Page publique · requêtes anticipées | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Page publique · volume anticipé (octets) | 10 / 10 | 2 582 / 0 | 2 584 | 0 | 2 584 | 100 | — | — |
| Page publique · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · total transféré (octets) | 10 / 10 | 2 157 176 / 2 029 002 | 3 546 426 | 2 155 926 | 1 390 500 | 39,2 | — | — |
| Premier média · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · requêtes | 10 / 10 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Premier média · tâches longues | 10 / 10 | 0,5 / 0,5 | 1 | 1 | 0 | 0 | — | — |
| Premier média · temps bloquant (ms) | 10 / 10 | 3,5 / 0 | 117 | 7 | 110 | 94 | — | — |
| Premier média · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Page publique · délai (ms) | 1 176 – 1 928 | 980 – 1 455 |
| Page publique · TTFB (ms) | 38 – 84 | 17 – 50 |
| Page publique · FCP (ms) | 800 – 1 120 | 708 – 916 |
| Page publique · LCP (ms) | 800 – 1 432 | 800 – 972 |
| Page publique · CLS | 0,0021 – 0,0021 | 0,0021 – 0,0021 |
| Page publique · total transféré (octets) | 1 070 233 – 1 071 147 | 658 401 – 658 401 |
| Page publique · JavaScript (octets) | 174 411 – 174 411 | 175 340 – 175 340 |
| Page publique · requêtes | 33 – 33 | 32 – 32 |
| Page publique · tâches longues | 2 – 3 | 1 – 3 |
| Page publique · temps bloquant (ms) | 152 – 442 | 150 – 482 |
| Page publique · requêtes anticipées | 2 – 2 | 0 – 0 |
| Page publique · volume anticipé (octets) | 1 670 – 2 584 | 0 – 0 |
| Page publique · erreurs | 0 – 0 | 0 – 0 |
| Premier média · délai (ms) | 330 – 702 | 308 – 435 |
| Premier média · total transféré (octets) | 1 905 201 – 3 546 426 | 1 764 034 – 2 155 926 |
| Premier média · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Premier média · requêtes | 3 – 3 | 3 – 3 |
| Premier média · tâches longues | 0 – 1 | 0 – 1 |
| Premier média · temps bloquant (ms) | 0 – 117 | 0 – 7 |
| Premier média · requêtes anticipées | 0 – 0 | 0 – 0 |
| Premier média · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Premier média · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · ordinateur · cache vide · historique volumineux

| Parcours | Échecs / essais avant → après | Erreurs avant → après |
|---|---:|---:|
| Page publique | 0/10 → 3/10 | 0 → 0 |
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
| Page publique · délai (ms) | 10 / 7 | 1 398,5 / 1 320 | 1 710 | 1 563 | 147 | 8,6 | — | — |
| Page publique · LCP (ms) | 10 / 7 | 1 200 / 960 | 1 500 | 1 052 | 448 | 29,9 | — | — |
| Page publique · CLS | 10 / 7 | 0,0021 / 0,0021 | 0,0021 | 0,0021 | 0 | 0 | — | — |
| Accueil direct · délai (ms) | 10 / 10 | 1 180,5 / 1 301,5 | 1 422 | 1 444 | -22 | -1,5 | — | — |
| Accueil direct · LCP (ms) | 10 / 10 | 1 262 / 1 152 | 1 428 | 1 308 | 120 | 8,4 | — | — |
| Accueil direct · CLS | 10 / 10 | 0,00143 / 0,00144 | 0,00143 | 0,00144 | -0,00001 | -0,7 | — | à répéter |
| Accueil → Paco · délai (ms) | 10 / 10 | 344,5 / 347 | 449 | 418 | 31 | 6,9 | — | — |
| Première réponse écrite simulée · délai (ms) | 10 / 10 | 230 / 211,5 | 310 | 253 | 57 | 18,4 | — | — |
| Audio simulé disponible · délai (ms) | 10 / 10 | 239 / 217 | 269 | 256 | 13 | 4,8 | — | — |
| Paco → Progression · délai (ms) | 10 / 10 | 177 / 119 | 191 | 133 | 58 | 30,4 | — | — |
| Progression → Accueil · délai (ms) | 10 / 10 | 125,5 / 111,5 | 151 | 126 | 25 | 16,6 | — | — |
| Retour arrière · délai (ms) | 10 / 10 | 126 / 117 | 146 | 141 | 5 | 3,4 | — | — |
| Rechargement de Progression · délai (ms) | 10 / 10 | 578 / 535,5 | 605 | 590 | 15 | 2,5 | — | — |
| Rechargement de Progression · LCP (ms) | 10 / 10 | 570 / 526 | 588 | 592 | -4 | -0,7 | — | — |
| Rechargement de Progression · CLS | 10 / 10 | 0,01333 / 0,01333 | 0,01333 | 0,01333 | 0 | 0 | — | — |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Page publique · élément LCP | /monmono/paco-conseil.webp × 10 | /monmono/paco-conseil.webp × 7 |
| Page publique · Document (octets, p75) | 7 928 | 7 027 |
| Page publique · Fetch (octets, p75) | 3 390 | 817 |
| Page publique · Font (octets, p75) | 138 922 | 138 922 |
| Page publique · Image (octets, p75) | 719 483 | 307 951 |
| Page publique · Other (octets, p75) | 886 | 1 658 |
| Page publique · Script (octets, p75) | 174 411 | 175 340 |
| Page publique · Stylesheet (octets, p75) | 26 697 | 26 685 |
| Accueil direct · élément LCP | /monmono/ciel.svg × 10 | /monmono/ciel.svg × 10 |
| Accueil direct · Document (octets, p75) | 33 919 | 8 623 |
| Accueil direct · Fetch (octets, p75) | 8 355 | 0 |
| Accueil direct · Font (octets, p75) | 72 080 | 72 080 |
| Accueil direct · Image (octets, p75) | 236 829 | 236 829 |
| Accueil direct · Other (octets, p75) | 886 | 886 |
| Accueil direct · Script (octets, p75) | 216 823 | 217 994 |
| Accueil direct · Stylesheet (octets, p75) | 19 479 | 19 427 |
| Rechargement de Progression · élément LCP | P × 10 | P × 10 |
| Rechargement de Progression · Document (octets, p75) | 34 022 | 7 559 |
| Rechargement de Progression · Fetch (octets, p75) | 8 227 | 3 877 |
| Rechargement de Progression · Font (octets, p75) | 2 076 | 2 076 |
| Rechargement de Progression · Image (octets, p75) | 519 | 519 |
| Rechargement de Progression · Other (octets, p75) | 518 | 518 |
| Rechargement de Progression · Script (octets, p75) | 0 | 0 |
| Rechargement de Progression · Stylesheet (octets, p75) | 0 | 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · TTFB (ms) | 10 / 7 | 72 / 33 | 121 | 52 | 69 | 57 | — | — |
| Page publique · FCP (ms) | 10 / 7 | 486 / 768 | 740 | 960 | -220 | -29,7 | — | à répéter |
| Page publique · total transféré (octets) | 10 / 7 | 1 070 543,5 / 658 400 | 1 071 717 | 658 400 | 413 317 | 38,6 | — | — |
| Page publique · JavaScript (octets) | 10 / 7 | 174 411 / 175 340 | 174 411 | 175 340 | -929 | -0,5 | — | — |
| Page publique · requêtes | 10 / 7 | 33 / 32 | 33 | 32 | 1 | 3 | — | — |
| Page publique · tâches longues | 10 / 7 | 4,5 / 3 | 6 | 3 | 3 | 50 | — | — |
| Page publique · temps bloquant (ms) | 10 / 7 | 350,5 / 344 | 463 | 471 | -8 | -1,7 | — | — |
| Page publique · requêtes anticipées | 10 / 7 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Page publique · volume anticipé (octets) | 10 / 7 | 1 399,5 / 0 | 2 573 | 0 | 2 573 | 100 | — | — |
| Page publique · erreurs | 10 / 7 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil direct · TTFB (ms) | 10 / 10 | 141,5 / 115 | 170 | 172 | -2 | -1,2 | — | — |
| Accueil direct · FCP (ms) | 10 / 10 | 534 / 744 | 556 | 840 | -284 | -51,1 | — | à répéter |
| Accueil direct · total transféré (octets) | 10 / 10 | 587 762 / 555 839 | 588 371 | 555 839 | 32 532 | 5,5 | — | — |
| Accueil direct · JavaScript (octets) | 10 / 10 | 216 823 / 217 994 | 216 823 | 217 994 | -1 171 | -0,5 | — | — |
| Accueil direct · requêtes | 10 / 10 | 34 / 24 | 34 | 24 | 10 | 29,4 | — | — |
| Accueil direct · tâches longues | 10 / 10 | 2 / 2,5 | 2 | 3 | -1 | -50 | — | — |
| Accueil direct · temps bloquant (ms) | 10 / 10 | 127 / 209,5 | 154 | 354 | -200 | -129,9 | — | à répéter |
| Accueil direct · requêtes anticipées | 10 / 10 | 9 / 0 | 9 | 0 | 9 | 100 | — | — |
| Accueil direct · volume anticipé (octets) | 10 / 10 | 6 445 / 0 | 7 054 | 0 | 7 054 | 100 | — | — |
| Accueil direct · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · total transféré (octets) | 10 / 10 | 37 786 / 50 508 | 37 787 | 52 040 | -14 253 | -37,7 | — | — |
| Accueil → Paco · JavaScript (octets) | 10 / 10 | 28 484 / 39 268 | 28 484 | 39 268 | -10 784 | -37,9 | — | — |
| Accueil → Paco · requêtes | 10 / 10 | 11 / 16 | 11 | 16 | -5 | -45,5 | — | — |
| Accueil → Paco · tâches longues | 10 / 10 | 0 / 0 | 1 | 0 | 1 | 100 | — | — |
| Accueil → Paco · temps bloquant (ms) | 10 / 10 | 0 / 0 | 3 | 0 | 3 | 100 | — | — |
| Accueil → Paco · requêtes anticipées | 10 / 10 | 0 / 2 | 0 | 2 | -2 | — | — | — |
| Accueil → Paco · volume anticipé (octets) | 10 / 10 | 0 / 925 | 0 | 1 845 | -1 845 | — | — | — |
| Accueil → Paco · erreurs | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Première réponse écrite simulée · total transféré (octets) | 10 / 10 | 4 502 / 3 821 | 4 502 | 3 821 | 681 | 15,1 | — | — |
| Première réponse écrite simulée · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · requêtes | 10 / 10 | 5 / 3 | 5 | 3 | 2 | 40 | — | — |
| Première réponse écrite simulée · tâches longues | 10 / 10 | 0 / 0 | 1 | 0 | 1 | 100 | — | — |
| Première réponse écrite simulée · temps bloquant (ms) | 10 / 10 | 0 / 0 | 16 | 0 | 16 | 100 | — | — |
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
| Paco → Progression · total transféré (octets) | 10 / 10 | 14 178,5 / 1 819 | 15 377 | 1 819 | 13 558 | 88,2 | — | — |
| Paco → Progression · JavaScript (octets) | 10 / 10 | 10 443 / 0 | 10 443 | 0 | 10 443 | 100 | — | — |
| Paco → Progression · requêtes | 10 / 10 | 6 / 2 | 6 | 2 | 4 | 66,7 | — | — |
| Paco → Progression · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · requêtes anticipées | 10 / 10 | 1 / 0 | 1 | 0 | 1 | 100 | — | — |
| Paco → Progression · volume anticipé (octets) | 10 / 10 | 1 702,5 / 0 | 1 706 | 0 | 1 706 | 100 | — | — |
| Paco → Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · total transféré (octets) | 10 / 10 | 3 804 / 2 548,5 | 3 806 | 3 796 | 10 | 0,3 | — | — |
| Progression → Accueil · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · requêtes | 10 / 10 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Progression → Accueil · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · total transféré (octets) | 10 / 10 | 1 819 / 1 819 | 1 819 | 1 819 | 0 | 0 | — | — |
| Retour arrière · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · requêtes | 10 / 10 | 2 / 2 | 2 | 2 | 0 | 0 | — | — |
| Retour arrière · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · TTFB (ms) | 10 / 10 | 16 / 26,5 | 26 | 51 | -25 | -96,2 | — | — |
| Rechargement de Progression · FCP (ms) | 10 / 10 | 100 / 184 | 140 | 248 | -108 | -77,1 | — | à répéter |
| Rechargement de Progression · total transféré (octets) | 10 / 10 | 42 066 / 14 548 | 45 362 | 14 549 | 30 813 | 67,9 | — | — |
| Rechargement de Progression · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · requêtes | 10 / 10 | 30 / 25 | 30 | 25 | 5 | 16,7 | — | — |
| Rechargement de Progression · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · requêtes anticipées | 10 / 10 | 7 / 2 | 7 | 2 | 5 | 71,4 | — | — |
| Rechargement de Progression · volume anticipé (octets) | 10 / 10 | 3 630 / 2 575 | 6 926 | 2 576 | 4 350 | 62,8 | — | — |
| Rechargement de Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Page publique · délai (ms) | 1 198 – 1 710 | 1 162 – 1 563 |
| Page publique · TTFB (ms) | 56 – 121 | 22 – 52 |
| Page publique · FCP (ms) | 412 – 740 | 684 – 960 |
| Page publique · LCP (ms) | 996 – 1 500 | 712 – 1 052 |
| Page publique · CLS | 0,0021 – 0,0021 | 0,0021 – 0,0021 |
| Page publique · total transféré (octets) | 1 070 053 – 1 071 717 | 658 400 – 658 400 |
| Page publique · JavaScript (octets) | 174 411 – 174 411 | 175 340 – 175 340 |
| Page publique · requêtes | 33 – 33 | 32 – 32 |
| Page publique · tâches longues | 3 – 6 | 2 – 3 |
| Page publique · temps bloquant (ms) | 275 – 463 | 293 – 471 |
| Page publique · requêtes anticipées | 2 – 2 | 0 – 0 |
| Page publique · volume anticipé (octets) | 909 – 2 573 | 0 – 0 |
| Page publique · erreurs | 0 – 0 | 0 – 0 |
| Accueil direct · délai (ms) | 1 114 – 1 422 | 1 019 – 1 444 |
| Accueil direct · TTFB (ms) | 129 – 170 | 88 – 172 |
| Accueil direct · FCP (ms) | 468 – 556 | 576 – 840 |
| Accueil direct · LCP (ms) | 1 164 – 1 428 | 776 – 1 308 |
| Accueil direct · CLS | 0,00143 – 0,00143 | 0,00143 – 0,00144 |
| Accueil direct · total transféré (octets) | 584 403 – 588 371 | 555 839 – 555 839 |
| Accueil direct · JavaScript (octets) | 216 823 – 216 823 | 217 994 – 217 994 |
| Accueil direct · requêtes | 34 – 34 | 24 – 24 |
| Accueil direct · tâches longues | 2 – 2 | 2 – 3 |
| Accueil direct · temps bloquant (ms) | 98 – 154 | 145 – 354 |
| Accueil direct · requêtes anticipées | 9 – 9 | 0 – 0 |
| Accueil direct · volume anticipé (octets) | 3 086 – 7 054 | 0 – 0 |
| Accueil direct · erreurs | 0 – 0 | 0 – 0 |
| Accueil → Paco · délai (ms) | 296 – 449 | 290 – 418 |
| Accueil → Paco · total transféré (octets) | 37 784 – 37 787 | 49 798 – 52 040 |
| Accueil → Paco · JavaScript (octets) | 28 484 – 28 484 | 39 268 – 39 268 |
| Accueil → Paco · requêtes | 11 – 11 | 16 – 16 |
| Accueil → Paco · tâches longues | 0 – 1 | 0 – 0 |
| Accueil → Paco · temps bloquant (ms) | 0 – 3 | 0 – 0 |
| Accueil → Paco · requêtes anticipées | 0 – 0 | 2 – 2 |
| Accueil → Paco · volume anticipé (octets) | 0 – 0 | 925 – 1 845 |
| Accueil → Paco · erreurs | 2 – 2 | 0 – 0 |
| Première réponse écrite simulée · délai (ms) | 214 – 310 | 196 – 253 |
| Première réponse écrite simulée · total transféré (octets) | 4 497 – 4 502 | 3 821 – 3 821 |
| Première réponse écrite simulée · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · requêtes | 5 – 5 | 3 – 3 |
| Première réponse écrite simulée · tâches longues | 0 – 1 | 0 – 0 |
| Première réponse écrite simulée · temps bloquant (ms) | 0 – 16 | 0 – 0 |
| Première réponse écrite simulée · requêtes anticipées | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · erreurs | 2 – 2 | 0 – 0 |
| Audio simulé disponible · délai (ms) | 209 – 269 | 198 – 256 |
| Audio simulé disponible · total transféré (octets) | 518 – 518 | 518 – 518 |
| Audio simulé disponible · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes | 1 – 1 | 1 – 1 |
| Audio simulé disponible · tâches longues | 0 – 0 | 0 – 0 |
| Audio simulé disponible · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes anticipées | 0 – 0 | 0 – 0 |
| Audio simulé disponible · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · erreurs | 0 – 0 | 0 – 0 |
| Paco → Progression · délai (ms) | 168 – 191 | 97 – 133 |
| Paco → Progression · total transféré (octets) | 13 968 – 15 377 | 1 819 – 1 819 |
| Paco → Progression · JavaScript (octets) | 10 443 – 10 443 | 0 – 0 |
| Paco → Progression · requêtes | 6 – 6 | 2 – 2 |
| Paco → Progression · tâches longues | 0 – 0 | 0 – 0 |
| Paco → Progression · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Paco → Progression · requêtes anticipées | 1 – 1 | 0 – 0 |
| Paco → Progression · volume anticipé (octets) | 984 – 1 706 | 0 – 0 |
| Paco → Progression · erreurs | 0 – 0 | 0 – 0 |
| Progression → Accueil · délai (ms) | 120 – 151 | 93 – 126 |
| Progression → Accueil · total transféré (octets) | 1 819 – 3 806 | 2 472 – 3 796 |
| Progression → Accueil · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes | 3 – 3 | 3 – 3 |
| Progression → Accueil · tâches longues | 0 – 0 | 0 – 0 |
| Progression → Accueil · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes anticipées | 0 – 0 | 0 – 0 |
| Progression → Accueil · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · erreurs | 0 – 0 | 0 – 0 |
| Retour arrière · délai (ms) | 103 – 146 | 104 – 141 |
| Retour arrière · total transféré (octets) | 1 819 – 1 819 | 1 819 – 1 819 |
| Retour arrière · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes | 2 – 2 | 2 – 2 |
| Retour arrière · tâches longues | 0 – 0 | 0 – 0 |
| Retour arrière · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes anticipées | 0 – 0 | 0 – 0 |
| Retour arrière · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · erreurs | 0 – 0 | 0 – 0 |
| Rechargement de Progression · délai (ms) | 545 – 605 | 341 – 590 |
| Rechargement de Progression · TTFB (ms) | 14 – 26 | 24 – 51 |
| Rechargement de Progression · FCP (ms) | 96 – 140 | 156 – 248 |
| Rechargement de Progression · LCP (ms) | 544 – 588 | 328 – 592 |
| Rechargement de Progression · CLS | 0,01333 – 0,01333 | 0,01333 – 0,01333 |
| Rechargement de Progression · total transféré (octets) | 40 049 – 45 362 | 13 826 – 14 549 |
| Rechargement de Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Rechargement de Progression · requêtes | 30 – 30 | 25 – 25 |
| Rechargement de Progression · tâches longues | 0 – 0 | 0 – 0 |
| Rechargement de Progression · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Rechargement de Progression · requêtes anticipées | 7 – 7 | 2 – 2 |
| Rechargement de Progression · volume anticipé (octets) | 1 613 – 6 926 | 1 853 – 2 576 |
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
| Accueil direct · délai (ms) | 10 / 10 | 410,5 / 415 | 538 | 490 | 48 | 8,9 | — | — |
| Accueil direct · LCP (ms) | 10 / 10 | 436 / 312 | 540 | 500 | 40 | 7,4 | — | — |
| Accueil direct · CLS | 10 / 10 | 0,00221 / 0,00221 | 0,00221 | 0,00221 | 0 | 0 | — | à répéter |
| Accueil → Paco · délai (ms) | 10 / 10 | 146 / 212,5 | 163 | 282 | -119 | -73 | — | à répéter |
| Première réponse écrite simulée · délai (ms) | 10 / 10 | 181 / 180 | 196 | 192 | 4 | 2 | — | — |
| Audio simulé disponible · délai (ms) | 10 / 10 | 192 / 205,5 | 216 | 308 | -92 | -42,6 | — | à répéter |
| Paco → Progression · délai (ms) | 10 / 10 | 129 / 95,5 | 162 | 122 | 40 | 24,7 | — | — |
| Progression → Accueil · délai (ms) | 10 / 10 | 148,5 / 128,5 | 189 | 145 | 44 | 23,3 | — | — |
| Retour arrière · délai (ms) | 10 / 10 | 132,5 / 111 | 171 | 127 | 44 | 25,7 | — | — |
| Rechargement de Progression · délai (ms) | 10 / 10 | 509,5 / 306,5 | 540 | 346 | 194 | 35,9 | — | — |
| Rechargement de Progression · LCP (ms) | 10 / 10 | 492 / 286 | 528 | 336 | 192 | 36,4 | — | — |
| Rechargement de Progression · CLS | 10 / 10 | 0,00012 / 0,00012 | 0,00012 | 0,00012 | 0 | 0 | — | — |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Accueil direct · élément LCP | /monmono/ciel.svg × 10 | /monmono/ciel.svg × 10 |
| Accueil direct · Document (octets, p75) | 5 934 | 6 654 |
| Accueil direct · Fetch (octets, p75) | 10 156 | 0 |
| Accueil direct · Font (octets, p75) | 2 076 | 2 076 |
| Accueil direct · Image (octets, p75) | 1 557 | 1 557 |
| Accueil direct · Other (octets, p75) | 518 | 518 |
| Accueil direct · Script (octets, p75) | 0 | 0 |
| Accueil direct · Stylesheet (octets, p75) | 0 | 0 |
| Rechargement de Progression · élément LCP | P × 10 | P × 10 |
| Rechargement de Progression · Document (octets, p75) | 6 045 | 6 055 |
| Rechargement de Progression · Fetch (octets, p75) | 6 023 | 2 683 |
| Rechargement de Progression · Font (octets, p75) | 2 076 | 2 076 |
| Rechargement de Progression · Image (octets, p75) | 519 | 519 |
| Rechargement de Progression · Other (octets, p75) | 518 | 518 |
| Rechargement de Progression · Script (octets, p75) | 0 | 0 |
| Rechargement de Progression · Stylesheet (octets, p75) | 0 | 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Accueil direct · TTFB (ms) | 10 / 10 | 18,5 / 21 | 46 | 34 | 12 | 26,1 | — | — |
| Accueil direct · FCP (ms) | 10 / 10 | 110 / 164 | 164 | 180 | -16 | -9,8 | — | — |
| Accueil direct · total transféré (octets) | 10 / 10 | 17 630,5 / 10 805 | 20 241 | 10 805 | 9 436 | 46,6 | — | — |
| Accueil direct · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil direct · requêtes | 10 / 10 | 33 / 24 | 33 | 24 | 9 | 27,3 | — | — |
| Accueil direct · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil direct · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil direct · requêtes anticipées | 10 / 10 | 8 / 0 | 8 | 0 | 8 | 100 | — | — |
| Accueil direct · volume anticipé (octets) | 10 / 10 | 6 663,5 / 0 | 9 327 | 0 | 9 327 | 100 | — | — |
| Accueil direct · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · total transféré (octets) | 10 / 10 | 5 523 / 7 249 | 5 524 | 7 548 | -2 024 | -36,6 | — | — |
| Accueil → Paco · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · requêtes | 10 / 10 | 11 / 16 | 11 | 16 | -5 | -45,5 | — | — |
| Accueil → Paco · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · requêtes anticipées | 10 / 10 | 0 / 2 | 0 | 2 | -2 | — | — | — |
| Accueil → Paco · volume anticipé (octets) | 10 / 10 | 0 / 103,5 | 0 | 925 | -925 | — | — | — |
| Accueil → Paco · erreurs | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Première réponse écrite simulée · total transféré (octets) | 10 / 10 | 2 866 / 2 657 | 2 871 | 2 657 | 214 | 7,5 | — | — |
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
| Paco → Progression · total transféré (octets) | 10 / 10 | 3 474 / 1 347 | 3 475 | 1 347 | 2 128 | 61,2 | — | — |
| Paco → Progression · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · requêtes | 10 / 10 | 5 / 2 | 5 | 2 | 3 | 60 | — | — |
| Paco → Progression · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · total transféré (octets) | 10 / 10 | 2 616 / 2 076 | 3 334 | 3 323 | 11 | 0,3 | — | — |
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
| Rechargement de Progression · TTFB (ms) | 10 / 10 | 19 / 24 | 33 | 35 | -2 | -6,1 | — | — |
| Rechargement de Progression · FCP (ms) | 10 / 10 | 126 / 118 | 156 | 156 | 0 | 0 | — | — |
| Rechargement de Progression · total transféré (octets) | 10 / 10 | 13 545,5 / 11 663 | 15 181 | 11 851 | 3 330 | 21,9 | — | — |
| Rechargement de Progression · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · requêtes | 10 / 10 | 30 / 25 | 30 | 25 | 5 | 16,7 | — | — |
| Rechargement de Progression · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · requêtes anticipées | 10 / 10 | 7 / 2 | 7 | 2 | 5 | 71,4 | — | — |
| Rechargement de Progression · volume anticipé (octets) | 10 / 10 | 3 558,5 / 1 666 | 5 194 | 1 854 | 3 340 | 64,3 | — | — |
| Rechargement de Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Accueil direct · délai (ms) | 306 – 538 | 227 – 490 |
| Accueil direct · TTFB (ms) | 17 – 46 | 19 – 34 |
| Accueil direct · FCP (ms) | 88 – 164 | 100 – 180 |
| Accueil direct · LCP (ms) | 316 – 540 | 196 – 500 |
| Accueil direct · CLS | 0,00221 – 0,00221 | 0,00221 – 0,00221 |
| Accueil direct · total transféré (octets) | 13 729 – 20 241 | 10 805 – 10 805 |
| Accueil direct · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Accueil direct · requêtes | 33 – 33 | 24 – 24 |
| Accueil direct · tâches longues | 0 – 0 | 0 – 0 |
| Accueil direct · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Accueil direct · requêtes anticipées | 8 – 8 | 0 – 0 |
| Accueil direct · volume anticipé (octets) | 2 815 – 9 327 | 0 – 0 |
| Accueil direct · erreurs | 0 – 0 | 0 – 0 |
| Accueil → Paco · délai (ms) | 145 – 163 | 145 – 282 |
| Accueil → Paco · total transféré (octets) | 5 522 – 5 524 | 6 030 – 7 548 |
| Accueil → Paco · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Accueil → Paco · requêtes | 11 – 11 | 15 – 16 |
| Accueil → Paco · tâches longues | 0 – 0 | 0 – 0 |
| Accueil → Paco · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Accueil → Paco · requêtes anticipées | 0 – 0 | 2 – 2 |
| Accueil → Paco · volume anticipé (octets) | 0 – 0 | 0 – 925 |
| Accueil → Paco · erreurs | 2 – 2 | 0 – 0 |
| Première réponse écrite simulée · délai (ms) | 179 – 196 | 179 – 192 |
| Première réponse écrite simulée · total transféré (octets) | 2 861 – 2 871 | 2 657 – 2 657 |
| Première réponse écrite simulée · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · requêtes | 5 – 5 | 3 – 3 |
| Première réponse écrite simulée · tâches longues | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · requêtes anticipées | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · erreurs | 2 – 2 | 0 – 0 |
| Audio simulé disponible · délai (ms) | 180 – 216 | 177 – 308 |
| Audio simulé disponible · total transféré (octets) | 518 – 518 | 518 – 518 |
| Audio simulé disponible · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes | 1 – 1 | 1 – 1 |
| Audio simulé disponible · tâches longues | 0 – 0 | 0 – 0 |
| Audio simulé disponible · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes anticipées | 0 – 0 | 0 – 0 |
| Audio simulé disponible · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · erreurs | 0 – 0 | 0 – 0 |
| Paco → Progression · délai (ms) | 114 – 162 | 80 – 122 |
| Paco → Progression · total transféré (octets) | 1 347 – 3 475 | 1 347 – 1 347 |
| Paco → Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Paco → Progression · requêtes | 5 – 5 | 2 – 2 |
| Paco → Progression · tâches longues | 0 – 0 | 0 – 0 |
| Paco → Progression · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Paco → Progression · requêtes anticipées | 0 – 0 | 0 – 0 |
| Paco → Progression · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Paco → Progression · erreurs | 0 – 0 | 0 – 0 |
| Progression → Accueil · délai (ms) | 124 – 189 | 95 – 145 |
| Progression → Accueil · total transféré (octets) | 1 347 – 3 334 | 1 347 – 3 323 |
| Progression → Accueil · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes | 3 – 3 | 3 – 3 |
| Progression → Accueil · tâches longues | 0 – 0 | 0 – 0 |
| Progression → Accueil · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes anticipées | 0 – 0 | 0 – 0 |
| Progression → Accueil · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · erreurs | 0 – 0 | 0 – 0 |
| Retour arrière · délai (ms) | 111 – 171 | 108 – 127 |
| Retour arrière · total transféré (octets) | 1 347 – 1 347 | 1 347 – 1 347 |
| Retour arrière · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes | 2 – 2 | 2 – 2 |
| Retour arrière · tâches longues | 0 – 0 | 0 – 0 |
| Retour arrière · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes anticipées | 0 – 0 | 0 – 0 |
| Retour arrière · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · erreurs | 0 – 0 | 0 – 0 |
| Rechargement de Progression · délai (ms) | 286 – 540 | 284 – 346 |
| Rechargement de Progression · TTFB (ms) | 17 – 33 | 19 – 35 |
| Rechargement de Progression · FCP (ms) | 100 – 156 | 112 – 156 |
| Rechargement de Progression · LCP (ms) | 268 – 528 | 264 – 336 |
| Rechargement de Progression · CLS | 0,00012 – 0,00012 | 0,00012 – 0,00012 |
| Rechargement de Progression · total transféré (octets) | 12 711 – 15 181 | 10 907 – 11 851 |
| Rechargement de Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Rechargement de Progression · requêtes | 30 – 30 | 25 – 25 |
| Rechargement de Progression · tâches longues | 0 – 0 | 0 – 0 |
| Rechargement de Progression · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Rechargement de Progression · requêtes anticipées | 7 – 7 | 2 – 2 |
| Rechargement de Progression · volume anticipé (octets) | 2 618 – 5 194 | 910 – 1 854 |
| Rechargement de Progression · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · ordinateur · cache chaud · invité

| Parcours | Échecs / essais avant → après | Erreurs avant → après |
|---|---:|---:|
| Page publique | 0/10 → 0/10 | 0 → 0 |
| Premier média | 0/10 → 0/10 | 0 → 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · délai (ms) | 10 / 10 | 393,5 / 251 | 474 | 311 | 163 | 34,4 | — | — |
| Page publique · LCP (ms) | 10 / 10 | 270 / 222 | 304 | 240 | 64 | 21,1 | — | — |
| Page publique · CLS | 10 / 10 | 0,0021 / 0 | 0,0021 | 0,0021 | 0 | 0 | — | — |
| Premier média · délai (ms) | 10 / 10 | 202,5 / 228 | 243 | 245 | -2 | -0,8 | — | — |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Page publique · élément LCP | /monmono/paco-conseil.webp × 10 | /monmono/paco-conseil.webp × 10 |
| Page publique · Document (octets, p75) | 7 347 | 626 |
| Page publique · Fetch (octets, p75) | 3 400 | 817 |
| Page publique · Font (octets, p75) | 2 596 | 2 596 |
| Page publique · Image (octets, p75) | 4 673 | 3 114 |
| Page publique · Other (octets, p75) | 518 | 1 291 |
| Page publique · Script (octets, p75) | 0 | 0 |
| Page publique · Stylesheet (octets, p75) | 0 | 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · TTFB (ms) | 10 / 10 | 16 / 8 | 22 | 12 | 10 | 45,5 | — | — |
| Page publique · FCP (ms) | 10 / 10 | 270 / 222 | 304 | 240 | 64 | 21,1 | — | — |
| Page publique · total transféré (octets) | 10 / 10 | 18 533,5 / 8 444 | 18 534 | 8 444 | 10 090 | 54,4 | — | — |
| Page publique · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Page publique · requêtes | 10 / 10 | 33 / 32 | 33 | 32 | 1 | 3 | — | — |
| Page publique · tâches longues | 10 / 10 | 1 / 0 | 1 | 0 | 1 | 100 | — | — |
| Page publique · temps bloquant (ms) | 10 / 10 | 11 / 0 | 37 | 0 | 37 | 100 | — | — |
| Page publique · requêtes anticipées | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Page publique · volume anticipé (octets) | 10 / 10 | 2 582,5 / 0 | 2 583 | 0 | 2 583 | 100 | — | — |
| Page publique · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · total transféré (octets) | 10 / 10 | 1 140 892 / 1 240 880 | 1 194 810 | 1 328 174 | -133 364 | -11,2 | — | — |
| Premier média · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · requêtes | 10 / 10 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Premier média · tâches longues | 10 / 10 | 0 / 0 | 0 | 1 | -1 | — | — | — |
| Premier média · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 3 | -3 | — | — | — |
| Premier média · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Page publique · délai (ms) | 343 – 474 | 225 – 311 |
| Page publique · TTFB (ms) | 14 – 22 | 7 – 12 |
| Page publique · FCP (ms) | 228 – 304 | 204 – 240 |
| Page publique · LCP (ms) | 228 – 304 | 204 – 240 |
| Page publique · CLS | 0,0021 – 0,0021 | 0 – 0,0021 |
| Page publique · total transféré (octets) | 17 814 – 18 534 | 8 444 – 8 444 |
| Page publique · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Page publique · requêtes | 33 – 33 | 32 – 32 |
| Page publique · tâches longues | 0 – 1 | 0 – 0 |
| Page publique · temps bloquant (ms) | 0 – 37 | 0 – 0 |
| Page publique · requêtes anticipées | 2 – 2 | 0 – 0 |
| Page publique · volume anticipé (octets) | 1 863 – 2 583 | 0 – 0 |
| Page publique · erreurs | 0 – 0 | 0 – 0 |
| Premier média · délai (ms) | 189 – 243 | 209 – 245 |
| Premier média · total transféré (octets) | 1 038 – 1 194 810 | 1 095 782 – 1 328 174 |
| Premier média · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Premier média · requêtes | 3 – 3 | 3 – 3 |
| Premier média · tâches longues | 0 – 0 | 0 – 1 |
| Premier média · temps bloquant (ms) | 0 – 0 | 0 – 3 |
| Premier média · requêtes anticipées | 0 – 0 | 0 – 0 |
| Premier média · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Premier média · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · ordinateur · cache chaud · historique volumineux

| Parcours | Échecs / essais avant → après | Erreurs avant → après |
|---|---:|---:|
| Page publique | 0/10 → 3/10 | 0 → 0 |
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
| Page publique · délai (ms) | 10 / 7 | 573 / 366 | 682 | 425 | 257 | 37,7 | — | — |
| Page publique · LCP (ms) | 10 / 7 | 362 / 284 | 632 | 292 | 340 | 53,8 | — | — |
| Page publique · CLS | 10 / 7 | 0,0021 / 0,0021 | 0,0021 | 0,0021 | 0 | 0 | — | — |
| Accueil direct · délai (ms) | 10 / 10 | 514,5 / 467,5 | 556 | 513 | 43 | 7,7 | — | — |
| Accueil direct · LCP (ms) | 10 / 10 | 530 / 472 | 568 | 504 | 64 | 11,3 | — | — |
| Accueil direct · CLS | 10 / 10 | 0,00143 / 0,00144 | 0,00143 | 0,00144 | -0,00001 | -0,7 | — | à répéter |
| Accueil → Paco · délai (ms) | 10 / 10 | 254 / 222 | 326 | 294 | 32 | 9,8 | — | — |
| Première réponse écrite simulée · délai (ms) | 10 / 10 | 226,5 / 195 | 242 | 250 | -8 | -3,3 | — | — |
| Audio simulé disponible · délai (ms) | 10 / 10 | 241,5 / 203 | 274 | 226 | 48 | 17,5 | — | — |
| Paco → Progression · délai (ms) | 10 / 10 | 150 / 109,5 | 181 | 113 | 68 | 37,6 | — | — |
| Progression → Accueil · délai (ms) | 10 / 10 | 142,5 / 120,5 | 148 | 147 | 1 | 0,7 | — | — |
| Retour arrière · délai (ms) | 10 / 10 | 107,5 / 106 | 111 | 153 | -42 | -37,8 | — | — |
| Rechargement de Progression · délai (ms) | 10 / 10 | 533 / 387,5 | 570 | 545 | 25 | 4,4 | — | — |
| Rechargement de Progression · LCP (ms) | 10 / 10 | 532 / 386 | 560 | 536 | 24 | 4,3 | — | — |
| Rechargement de Progression · CLS | 10 / 10 | 0,01333 / 0,01333 | 0,01333 | 0,01333 | 0 | 0 | — | — |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Page publique · élément LCP | /monmono/paco-conseil.webp × 10 | /monmono/paco-conseil.webp × 7 |
| Page publique · Document (octets, p75) | 7 928 | 626 |
| Page publique · Fetch (octets, p75) | 3 392 | 817 |
| Page publique · Font (octets, p75) | 2 596 | 2 596 |
| Page publique · Image (octets, p75) | 4 673 | 3 114 |
| Page publique · Other (octets, p75) | 518 | 1 290 |
| Page publique · Script (octets, p75) | 0 | 0 |
| Page publique · Stylesheet (octets, p75) | 0 | 0 |
| Accueil direct · élément LCP | /monmono/ciel.svg × 10 | /monmono/ciel.svg × 10 |
| Accueil direct · Document (octets, p75) | 33 919 | 8 623 |
| Accueil direct · Fetch (octets, p75) | 9 119 | 0 |
| Accueil direct · Font (octets, p75) | 2 076 | 2 076 |
| Accueil direct · Image (octets, p75) | 1 557 | 1 557 |
| Accueil direct · Other (octets, p75) | 518 | 518 |
| Accueil direct · Script (octets, p75) | 0 | 0 |
| Accueil direct · Stylesheet (octets, p75) | 0 | 0 |
| Rechargement de Progression · élément LCP | P × 10 | P × 10 |
| Rechargement de Progression · Document (octets, p75) | 34 022 | 7 559 |
| Rechargement de Progression · Fetch (octets, p75) | 9 854 | 3 877 |
| Rechargement de Progression · Font (octets, p75) | 2 076 | 2 076 |
| Rechargement de Progression · Image (octets, p75) | 519 | 519 |
| Rechargement de Progression · Other (octets, p75) | 518 | 518 |
| Rechargement de Progression · Script (octets, p75) | 0 | 0 |
| Rechargement de Progression · Stylesheet (octets, p75) | 0 | 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · TTFB (ms) | 10 / 7 | 27 / 8 | 37 | 9 | 28 | 75,7 | — | — |
| Page publique · FCP (ms) | 10 / 7 | 270 / 284 | 324 | 292 | 32 | 9,9 | — | — |
| Page publique · total transféré (octets) | 10 / 7 | 18 449 / 8 443 | 19 107 | 8 443 | 10 664 | 55,8 | — | — |
| Page publique · JavaScript (octets) | 10 / 7 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Page publique · requêtes | 10 / 7 | 33 / 32 | 33 | 32 | 1 | 3 | — | — |
| Page publique · tâches longues | 10 / 7 | 1 / 0 | 1 | 1 | 0 | 0 | — | — |
| Page publique · temps bloquant (ms) | 10 / 7 | 6 / 0 | 58 | 17 | 41 | 70,7 | — | — |
| Page publique · requêtes anticipées | 10 / 7 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Page publique · volume anticipé (octets) | 10 / 7 | 1 917 / 0 | 2 575 | 0 | 2 575 | 100 | — | — |
| Page publique · erreurs | 10 / 7 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil direct · TTFB (ms) | 10 / 10 | 18,5 / 24,5 | 28 | 36 | -8 | -28,6 | — | — |
| Accueil direct · FCP (ms) | 10 / 10 | 96 / 112 | 112 | 140 | -28 | -25 | — | — |
| Accueil direct · total transféré (octets) | 10 / 10 | 47 046,5 / 12 774 | 47 189 | 12 774 | 34 415 | 72,9 | — | — |
| Accueil direct · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil direct · requêtes | 10 / 10 | 34 / 24 | 34 | 24 | 10 | 29,4 | — | — |
| Accueil direct · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil direct · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil direct · requêtes anticipées | 10 / 10 | 9 / 0 | 9 | 0 | 9 | 100 | — | — |
| Accueil direct · volume anticipé (octets) | 10 / 10 | 7 675,5 / 0 | 7 818 | 0 | 7 818 | 100 | — | — |
| Accueil direct · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · total transféré (octets) | 10 / 10 | 6 098 / 9 187,5 | 6 687 | 9 639 | -2 952 | -44,1 | — | — |
| Accueil → Paco · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · requêtes | 10 / 10 | 11 / 16 | 11 | 16 | -5 | -45,5 | — | — |
| Accueil → Paco · tâches longues | 10 / 10 | 0 / 0 | 1 | 0 | 1 | 100 | — | — |
| Accueil → Paco · temps bloquant (ms) | 10 / 10 | 0 / 0 | 1 | 0 | 1 | 100 | — | — |
| Accueil → Paco · requêtes anticipées | 10 / 10 | 0 / 2 | 0 | 2 | -2 | — | — | — |
| Accueil → Paco · volume anticipé (octets) | 10 / 10 | 0 / 925 | 0 | 1 845 | -1 845 | — | — | — |
| Accueil → Paco · erreurs | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Première réponse écrite simulée · total transféré (octets) | 10 / 10 | 4 502 / 3 821 | 4 502 | 3 821 | 681 | 15,1 | — | — |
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
| Paco → Progression · total transféré (octets) | 10 / 10 | 4 140,5 / 1 819 | 4 935 | 1 819 | 3 116 | 63,1 | — | — |
| Paco → Progression · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · requêtes | 10 / 10 | 6 / 2 | 6 | 2 | 4 | 66,7 | — | — |
| Paco → Progression · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · requêtes anticipées | 10 / 10 | 1 / 0 | 1 | 0 | 1 | 100 | — | — |
| Paco → Progression · volume anticipé (octets) | 10 / 10 | 686,5 / 0 | 1 701 | 0 | 1 701 | 100 | — | — |
| Paco → Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · total transféré (octets) | 10 / 10 | 2 633,5 / 3 794,5 | 3 806 | 3 797 | 9 | 0,2 | — | — |
| Progression → Accueil · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · requêtes | 10 / 10 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Progression → Accueil · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · total transféré (octets) | 10 / 10 | 1 819 / 1 819 | 1 819 | 1 819 | 0 | 0 | — | — |
| Retour arrière · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · requêtes | 10 / 10 | 2 / 2 | 2 | 2 | 0 | 0 | — | — |
| Retour arrière · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · TTFB (ms) | 10 / 10 | 19,5 / 22 | 24 | 47 | -23 | -95,8 | — | — |
| Rechargement de Progression · FCP (ms) | 10 / 10 | 114 / 154 | 132 | 172 | -40 | -30,3 | — | — |
| Rechargement de Progression · total transféré (octets) | 10 / 10 | 44 472,5 / 14 094 | 46 989 | 14 549 | 32 440 | 69 | — | — |
| Rechargement de Progression · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · requêtes | 10 / 10 | 30 / 25 | 30 | 25 | 5 | 16,7 | — | — |
| Rechargement de Progression · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · requêtes anticipées | 10 / 10 | 7 / 2 | 7 | 2 | 5 | 71,4 | — | — |
| Rechargement de Progression · volume anticipé (octets) | 10 / 10 | 6 036,5 / 2 121 | 8 553 | 2 576 | 5 977 | 69,9 | — | — |
| Rechargement de Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Page publique · délai (ms) | 482 – 682 | 325 – 425 |
| Page publique · TTFB (ms) | 20 – 37 | 7 – 9 |
| Page publique · FCP (ms) | 164 – 324 | 236 – 292 |
| Page publique · LCP (ms) | 324 – 632 | 236 – 292 |
| Page publique · CLS | 0,0021 – 0,0021 | 0 – 0,0021 |
| Page publique · total transféré (octets) | 17 475 – 19 107 | 8 443 – 8 443 |
| Page publique · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Page publique · requêtes | 33 – 33 | 32 – 32 |
| Page publique · tâches longues | 1 – 1 | 0 – 1 |
| Page publique · temps bloquant (ms) | 2 – 58 | 0 – 17 |
| Page publique · requêtes anticipées | 2 – 2 | 0 – 0 |
| Page publique · volume anticipé (octets) | 943 – 2 575 | 0 – 0 |
| Page publique · erreurs | 0 – 0 | 0 – 0 |
| Accueil direct · délai (ms) | 490 – 556 | 176 – 513 |
| Accueil direct · TTFB (ms) | 16 – 28 | 18 – 36 |
| Accueil direct · FCP (ms) | 84 – 112 | 100 – 140 |
| Accueil direct · LCP (ms) | 512 – 568 | 156 – 504 |
| Accueil direct · CLS | 0,00143 – 0,00143 | 0,00143 – 0,00144 |
| Accueil direct · total transféré (octets) | 42 898 – 47 189 | 12 774 – 12 774 |
| Accueil direct · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Accueil direct · requêtes | 34 – 34 | 24 – 24 |
| Accueil direct · tâches longues | 0 – 0 | 0 – 0 |
| Accueil direct · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Accueil direct · requêtes anticipées | 9 – 9 | 0 – 0 |
| Accueil direct · volume anticipé (octets) | 3 527 – 7 818 | 0 – 0 |
| Accueil direct · erreurs | 0 – 0 | 0 – 0 |
| Accueil → Paco · délai (ms) | 223 – 326 | 175 – 294 |
| Accueil → Paco · total transféré (octets) | 4 442 – 6 687 | 8 314 – 9 639 |
| Accueil → Paco · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Accueil → Paco · requêtes | 11 – 11 | 15 – 16 |
| Accueil → Paco · tâches longues | 0 – 1 | 0 – 0 |
| Accueil → Paco · temps bloquant (ms) | 0 – 1 | 0 – 0 |
| Accueil → Paco · requêtes anticipées | 0 – 0 | 2 – 2 |
| Accueil → Paco · volume anticipé (octets) | 0 – 0 | 920 – 1 845 |
| Accueil → Paco · erreurs | 2 – 2 | 0 – 0 |
| Première réponse écrite simulée · délai (ms) | 211 – 242 | 184 – 250 |
| Première réponse écrite simulée · total transféré (octets) | 4 497 – 4 502 | 3 821 – 3 821 |
| Première réponse écrite simulée · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · requêtes | 5 – 5 | 3 – 3 |
| Première réponse écrite simulée · tâches longues | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · requêtes anticipées | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · erreurs | 2 – 2 | 0 – 0 |
| Audio simulé disponible · délai (ms) | 207 – 274 | 187 – 226 |
| Audio simulé disponible · total transféré (octets) | 518 – 518 | 518 – 518 |
| Audio simulé disponible · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes | 1 – 1 | 1 – 1 |
| Audio simulé disponible · tâches longues | 0 – 0 | 0 – 0 |
| Audio simulé disponible · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes anticipées | 0 – 0 | 0 – 0 |
| Audio simulé disponible · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · erreurs | 0 – 0 | 0 – 0 |
| Paco → Progression · délai (ms) | 146 – 181 | 96 – 113 |
| Paco → Progression · total transféré (octets) | 3 945 – 4 935 | 1 819 – 1 819 |
| Paco → Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Paco → Progression · requêtes | 6 – 6 | 2 – 2 |
| Paco → Progression · tâches longues | 0 – 0 | 0 – 0 |
| Paco → Progression · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Paco → Progression · requêtes anticipées | 1 – 1 | 0 – 0 |
| Paco → Progression · volume anticipé (octets) | 0 – 1 701 | 0 – 0 |
| Paco → Progression · erreurs | 0 – 0 | 0 – 0 |
| Progression → Accueil · délai (ms) | 127 – 148 | 97 – 147 |
| Progression → Accueil · total transféré (octets) | 1 819 – 3 806 | 1 819 – 3 797 |
| Progression → Accueil · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes | 3 – 3 | 3 – 3 |
| Progression → Accueil · tâches longues | 0 – 0 | 0 – 0 |
| Progression → Accueil · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes anticipées | 0 – 0 | 0 – 0 |
| Progression → Accueil · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · erreurs | 0 – 0 | 0 – 0 |
| Retour arrière · délai (ms) | 94 – 111 | 97 – 153 |
| Retour arrière · total transféré (octets) | 1 819 – 1 819 | 1 819 – 1 819 |
| Retour arrière · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes | 2 – 2 | 2 – 2 |
| Retour arrière · tâches longues | 0 – 0 | 0 – 0 |
| Retour arrière · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes anticipées | 0 – 0 | 0 – 0 |
| Retour arrière · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · erreurs | 0 – 0 | 0 – 0 |
| Rechargement de Progression · délai (ms) | 525 – 570 | 258 – 545 |
| Rechargement de Progression · TTFB (ms) | 16 – 24 | 19 – 47 |
| Rechargement de Progression · FCP (ms) | 96 – 132 | 124 – 172 |
| Rechargement de Progression · LCP (ms) | 516 – 560 | 256 – 536 |
| Rechargement de Progression · CLS | 0,01333 – 0,01333 | 0,01333 – 0,01333 |
| Rechargement de Progression · total transféré (octets) | 42 479 – 46 989 | 12 883 – 14 549 |
| Rechargement de Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Rechargement de Progression · requêtes | 30 – 30 | 25 – 25 |
| Rechargement de Progression · tâches longues | 0 – 0 | 0 – 0 |
| Rechargement de Progression · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Rechargement de Progression · requêtes anticipées | 7 – 7 | 2 – 2 |
| Rechargement de Progression · volume anticipé (octets) | 4 043 – 8 553 | 910 – 2 576 |
| Rechargement de Progression · erreurs | 0 – 0 | 0 – 0 |

</details>
