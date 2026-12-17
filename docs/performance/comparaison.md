# Comparaison détaillée des parcours

Les p75 de chaque ligne sont indépendants. La médiane est la moyenne des deux valeurs centrales pour un effectif pair. Les quartiles utilisent le rang supérieur (8ᵉ sur 10 pour le p75). Les verdicts utilisent les valeurs sans arrondi.

N compte les valeurs valides de chaque métrique. Les échecs restent dans le bilan des essais. Un gain positif correspond à une baisse du p75. Le pourcentage vaut 100 × (avant − après) / avant et reste indéfini si la référence vaut zéro.

Les objectifs concernent le mobile. Pour Paco à chaud, les deux seuils s’appliquent. Une alerte signale une hausse du p75 de plus de 10 % et 50 ms, une hausse de plus de 10 % du volume initial ou du JavaScript initial, une hausse du CLS (p75 ou maximum), du taux d’échec ou du nombre moyen d’erreurs par essai.

## local · mobile · cache vide · compte neuf

| Parcours | Échecs / essais avant → après | Erreurs avant → après |
|---|---:|---:|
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
| Accueil direct · délai (ms) | 11 / 11 | 3 053 / 2 829 | 3 164 | 2 927 | 237 | 7,5 | < 800 ms | manquée |
| Accueil direct · LCP (ms) | 11 / 11 | 3 104 / 2 404 | 3 204 | 2 496 | 708 | 22,1 | — | — |
| Accueil direct · CLS | 11 / 11 | 0,00116 / 0,00119 | 0,00116 | 0,00119 | -0,00003 | -2,6 | ≤ 0,10 | atteinte, à répéter |
| Accueil → Paco · délai (ms) | 11 / 11 | 997 / 781 | 1 063 | 1 061 | 2 | 0,2 | < 500 ms | manquée |
| Première réponse écrite simulée · délai (ms) | 11 / 11 | 404 / 397 | 417 | 486 | -69 | -16,5 | — | à répéter |
| Audio simulé disponible · délai (ms) | 11 / 11 | 460 / 443 | 594 | 537 | 57 | 9,6 | — | — |
| Paco → Progression · délai (ms) | 11 / 11 | 502 / 208 | 609 | 301 | 308 | 50,6 | — | — |
| Progression → Accueil · délai (ms) | 11 / 11 | 355 / 240 | 453 | 293 | 160 | 35,3 | — | — |
| Retour arrière · délai (ms) | 11 / 11 | 220 / 238 | 238 | 303 | -65 | -27,3 | — | à répéter |
| Rechargement de Progression · délai (ms) | 11 / 11 | 1 143 / 986 | 1 213 | 1 151 | 62 | 5,1 | — | — |
| Rechargement de Progression · LCP (ms) | 11 / 11 | 1 068 / 956 | 1 200 | 1 128 | 72 | 6 | — | — |
| Rechargement de Progression · CLS | 11 / 11 | 0,00797 / 0,00797 | 0,00826 | 0,00797 | 0,00029 | 3,5 | ≤ 0,10 | atteinte |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Accueil direct · élément LCP | /monmono/ciel.svg × 11 | /monmono/ciel.svg × 11 |
| Accueil direct · Document (octets, p75) | 5 937 | 6 266 |
| Accueil direct · Fetch (octets, p75) | 12 008 | 0 |
| Accueil direct · Font (octets, p75) | 72 080 | 72 080 |
| Accueil direct · Image (octets, p75) | 236 829 | 236 829 |
| Accueil direct · Other (octets, p75) | 886 | 886 |
| Accueil direct · Script (octets, p75) | 216 823 | 217 968 |
| Accueil direct · Stylesheet (octets, p75) | 19 479 | 19 427 |
| Rechargement de Progression · élément LCP | P × 11 | P × 11 |
| Rechargement de Progression · Document (octets, p75) | 6 045 | 6 058 |
| Rechargement de Progression · Fetch (octets, p75) | 10 287 | 3 405 |
| Rechargement de Progression · Font (octets, p75) | 2 076 | 2 076 |
| Rechargement de Progression · Image (octets, p75) | 519 | 519 |
| Rechargement de Progression · Other (octets, p75) | 518 | 518 |
| Rechargement de Progression · Script (octets, p75) | 0 | 0 |
| Rechargement de Progression · Stylesheet (octets, p75) | 0 | 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Accueil direct · TTFB (ms) | 11 / 11 | 205 / 193 | 323 | 323 | 0 | 0 | — | — |
| Accueil direct · FCP (ms) | 11 / 11 | 1 084 / 1 008 | 1 240 | 1 076 | 164 | 13,2 | — | — |
| Accueil direct · total transféré (octets) | 11 / 11 | 562 365 / 553 456 | 564 040 | 553 456 | 10 584 | 1,9 | — | — |
| Accueil direct · JavaScript (octets) | 11 / 11 | 216 823 / 217 968 | 216 823 | 217 968 | -1 145 | -0,5 | — | — |
| Accueil direct · requêtes | 11 / 11 | 33 / 24 | 33 | 24 | 9 | 27,3 | — | — |
| Accueil direct · tâches longues | 11 / 11 | 5 / 4 | 7 | 5 | 2 | 28,6 | — | — |
| Accueil direct · temps bloquant (ms) | 11 / 11 | 711 / 974 | 829 | 1 017 | -188 | -22,7 | — | à répéter |
| Accueil direct · requêtes anticipées | 11 / 11 | 8 / 0 | 8 | 0 | 8 | 100 | — | — |
| Accueil direct · volume anticipé (octets) | 11 / 11 | 9 502 / 0 | 11 179 | 0 | 11 179 | 100 | — | — |
| Accueil direct · erreurs | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · total transféré (octets) | 11 / 11 | 36 621 / 40 685 | 36 623 | 41 203 | -4 580 | -12,5 | — | — |
| Accueil → Paco · JavaScript (octets) | 11 / 11 | 28 484 / 28 677 | 28 484 | 28 677 | -193 | -0,7 | — | — |
| Accueil → Paco · requêtes | 11 / 11 | 11 / 16 | 11 | 16 | -5 | -45,5 | — | — |
| Accueil → Paco · tâches longues | 11 / 11 | 4 / 3 | 4 | 4 | 0 | 0 | — | — |
| Accueil → Paco · temps bloquant (ms) | 11 / 11 | 187 / 85 | 209 | 151 | 58 | 27,8 | — | — |
| Accueil → Paco · requêtes anticipées | 11 / 11 | 0 / 2 | 0 | 2 | -2 | — | — | — |
| Accueil → Paco · volume anticipé (octets) | 11 / 11 | 0 / 1 844 | 0 | 1 844 | -1 844 | — | — | — |
| Accueil → Paco · erreurs | 11 / 11 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Première réponse écrite simulée · total transféré (octets) | 11 / 11 | 2 866 / 2 656 | 2 870 | 2 656 | 214 | 7,5 | — | — |
| Première réponse écrite simulée · JavaScript (octets) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · requêtes | 11 / 11 | 5 / 3 | 5 | 3 | 2 | 40 | — | — |
| Première réponse écrite simulée · tâches longues | 11 / 11 | 1 / 1 | 2 | 2 | 0 | 0 | — | — |
| Première réponse écrite simulée · temps bloquant (ms) | 11 / 11 | 63 / 76 | 89 | 148 | -59 | -66,3 | — | à répéter |
| Première réponse écrite simulée · requêtes anticipées | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · volume anticipé (octets) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · erreurs | 11 / 11 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Audio simulé disponible · total transféré (octets) | 11 / 11 | 518 / 518 | 518 | 518 | 0 | 0 | — | — |
| Audio simulé disponible · JavaScript (octets) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · requêtes | 11 / 11 | 1 / 1 | 1 | 1 | 0 | 0 | — | — |
| Audio simulé disponible · tâches longues | 11 / 11 | 1 / 1 | 2 | 2 | 0 | 0 | — | — |
| Audio simulé disponible · temps bloquant (ms) | 11 / 11 | 73 / 45 | 123 | 78 | 45 | 36,6 | — | — |
| Audio simulé disponible · requêtes anticipées | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · volume anticipé (octets) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · erreurs | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · total transféré (octets) | 11 / 11 | 13 918 / 1 347 | 13 919 | 1 347 | 12 572 | 90,3 | — | — |
| Paco → Progression · JavaScript (octets) | 11 / 11 | 10 443 / 0 | 10 443 | 0 | 10 443 | 100 | — | — |
| Paco → Progression · requêtes | 11 / 11 | 5 / 2 | 5 | 2 | 3 | 60 | — | — |
| Paco → Progression · tâches longues | 11 / 11 | 0 / 0 | 0 | 1 | -1 | — | — | — |
| Paco → Progression · temps bloquant (ms) | 11 / 11 | 0 / 0 | 0 | 3 | -3 | — | — | — |
| Paco → Progression · requêtes anticipées | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · volume anticipé (octets) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · erreurs | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · total transféré (octets) | 11 / 11 | 3 334 / 2 012 | 3 335 | 3 335 | 0 | 0 | — | — |
| Progression → Accueil · JavaScript (octets) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · requêtes | 11 / 11 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Progression → Accueil · tâches longues | 11 / 11 | 0 / 0 | 1 | 1 | 0 | 0 | — | — |
| Progression → Accueil · temps bloquant (ms) | 11 / 11 | 0 / 0 | 24 | 3 | 21 | 87,5 | — | — |
| Progression → Accueil · requêtes anticipées | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · volume anticipé (octets) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · erreurs | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · total transféré (octets) | 11 / 11 | 1 865 / 1 865 | 1 865 | 1 865 | 0 | 0 | — | — |
| Retour arrière · JavaScript (octets) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · requêtes | 11 / 11 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Retour arrière · tâches longues | 11 / 11 | 0 / 0 | 0 | 1 | -1 | — | — | — |
| Retour arrière · temps bloquant (ms) | 11 / 11 | 0 / 0 | 0 | 5 | -5 | — | — | — |
| Retour arrière · requêtes anticipées | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · volume anticipé (octets) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · erreurs | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · TTFB (ms) | 11 / 11 | 35 / 32 | 43 | 52 | -9 | -20,9 | — | — |
| Rechargement de Progression · FCP (ms) | 11 / 11 | 332 / 304 | 396 | 396 | 0 | 0 | — | — |
| Rechargement de Progression · total transféré (octets) | 11 / 11 | 17 769 / 12 576 | 19 447 | 12 576 | 6 871 | 35,3 | — | — |
| Rechargement de Progression · JavaScript (octets) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · requêtes | 11 / 11 | 30 / 25 | 30 | 25 | 5 | 16,7 | — | — |
| Rechargement de Progression · tâches longues | 11 / 11 | 2 / 2 | 3 | 2 | 1 | 33,3 | — | — |
| Rechargement de Progression · temps bloquant (ms) | 11 / 11 | 99 / 108 | 167 | 164 | 3 | 1,8 | — | — |
| Rechargement de Progression · requêtes anticipées | 11 / 11 | 7 / 2 | 7 | 2 | 5 | 71,4 | — | — |
| Rechargement de Progression · volume anticipé (octets) | 11 / 11 | 7 782 / 2 576 | 9 458 | 2 576 | 6 882 | 72,8 | — | — |
| Rechargement de Progression · erreurs | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Accueil direct · délai (ms) | 2 666 – 3 164 | 2 702 – 2 927 |
| Accueil direct · TTFB (ms) | 99 – 323 | 150 – 323 |
| Accueil direct · FCP (ms) | 796 – 1 240 | 888 – 1 076 |
| Accueil direct · LCP (ms) | 2 692 – 3 204 | 2 200 – 2 496 |
| Accueil direct · CLS | 0,00116 – 0,00116 | 0,00119 – 0,00119 |
| Accueil direct · total transféré (octets) | 561 872 – 564 040 | 553 456 – 553 456 |
| Accueil direct · JavaScript (octets) | 216 823 – 216 823 | 217 968 – 217 968 |
| Accueil direct · requêtes | 33 – 33 | 24 – 24 |
| Accueil direct · tâches longues | 3 – 7 | 3 – 5 |
| Accueil direct · temps bloquant (ms) | 666 – 829 | 840 – 1 017 |
| Accueil direct · requêtes anticipées | 8 – 8 | 0 – 0 |
| Accueil direct · volume anticipé (octets) | 9 009 – 11 179 | 0 – 0 |
| Accueil direct · erreurs | 0 – 0 | 0 – 0 |
| Accueil → Paco · délai (ms) | 868 – 1 063 | 734 – 1 061 |
| Accueil → Paco · total transféré (octets) | 36 620 – 36 623 | 39 045 – 41 203 |
| Accueil → Paco · JavaScript (octets) | 28 484 – 28 484 | 28 677 – 28 677 |
| Accueil → Paco · requêtes | 11 – 11 | 15 – 16 |
| Accueil → Paco · tâches longues | 3 – 4 | 2 – 4 |
| Accueil → Paco · temps bloquant (ms) | 127 – 209 | 49 – 151 |
| Accueil → Paco · requêtes anticipées | 0 – 0 | 2 – 2 |
| Accueil → Paco · volume anticipé (octets) | 0 – 0 | 925 – 1 844 |
| Accueil → Paco · erreurs | 2 – 2 | 0 – 0 |
| Première réponse écrite simulée · délai (ms) | 347 – 417 | 348 – 486 |
| Première réponse écrite simulée · total transféré (octets) | 2 865 – 2 870 | 2 656 – 2 656 |
| Première réponse écrite simulée · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · requêtes | 5 – 5 | 3 – 3 |
| Première réponse écrite simulée · tâches longues | 1 – 2 | 1 – 2 |
| Première réponse écrite simulée · temps bloquant (ms) | 40 – 89 | 51 – 148 |
| Première réponse écrite simulée · requêtes anticipées | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · erreurs | 2 – 2 | 0 – 0 |
| Audio simulé disponible · délai (ms) | 375 – 594 | 406 – 537 |
| Audio simulé disponible · total transféré (octets) | 518 – 518 | 518 – 518 |
| Audio simulé disponible · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes | 1 – 1 | 1 – 1 |
| Audio simulé disponible · tâches longues | 1 – 2 | 1 – 2 |
| Audio simulé disponible · temps bloquant (ms) | 1 – 123 | 23 – 78 |
| Audio simulé disponible · requêtes anticipées | 0 – 0 | 0 – 0 |
| Audio simulé disponible · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · erreurs | 0 – 0 | 0 – 0 |
| Paco → Progression · délai (ms) | 446 – 609 | 184 – 301 |
| Paco → Progression · total transféré (octets) | 13 917 – 13 919 | 1 347 – 1 347 |
| Paco → Progression · JavaScript (octets) | 10 443 – 10 443 | 0 – 0 |
| Paco → Progression · requêtes | 5 – 5 | 2 – 2 |
| Paco → Progression · tâches longues | 0 – 0 | 0 – 1 |
| Paco → Progression · temps bloquant (ms) | 0 – 0 | 0 – 3 |
| Paco → Progression · requêtes anticipées | 0 – 0 | 0 – 0 |
| Paco → Progression · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Paco → Progression · erreurs | 0 – 0 | 0 – 0 |
| Progression → Accueil · délai (ms) | 326 – 453 | 225 – 293 |
| Progression → Accueil · total transféré (octets) | 3 333 – 3 335 | 1 347 – 3 335 |
| Progression → Accueil · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes | 3 – 3 | 3 – 3 |
| Progression → Accueil · tâches longues | 0 – 1 | 0 – 1 |
| Progression → Accueil · temps bloquant (ms) | 0 – 24 | 0 – 3 |
| Progression → Accueil · requêtes anticipées | 0 – 0 | 0 – 0 |
| Progression → Accueil · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · erreurs | 0 – 0 | 0 – 0 |
| Retour arrière · délai (ms) | 205 – 238 | 209 – 303 |
| Retour arrière · total transféré (octets) | 1 865 – 1 865 | 1 865 – 1 865 |
| Retour arrière · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes | 3 – 3 | 3 – 3 |
| Retour arrière · tâches longues | 0 – 0 | 0 – 1 |
| Retour arrière · temps bloquant (ms) | 0 – 0 | 0 – 5 |
| Retour arrière · requêtes anticipées | 0 – 0 | 0 – 0 |
| Retour arrière · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · erreurs | 0 – 0 | 0 – 0 |
| Rechargement de Progression · délai (ms) | 1 017 – 1 213 | 820 – 1 151 |
| Rechargement de Progression · TTFB (ms) | 26 – 43 | 21 – 52 |
| Rechargement de Progression · FCP (ms) | 240 – 396 | 264 – 396 |
| Rechargement de Progression · LCP (ms) | 992 – 1 200 | 812 – 1 128 |
| Rechargement de Progression · CLS | 0,00797 – 0,00826 | 0,00797 – 0,00797 |
| Rechargement de Progression · total transféré (octets) | 16 092 – 19 447 | 10 912 – 12 576 |
| Rechargement de Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Rechargement de Progression · requêtes | 30 – 30 | 25 – 25 |
| Rechargement de Progression · tâches longues | 1 – 3 | 1 – 2 |
| Rechargement de Progression · temps bloquant (ms) | 86 – 167 | 68 – 164 |
| Rechargement de Progression · requêtes anticipées | 7 – 7 | 2 – 2 |
| Rechargement de Progression · volume anticipé (octets) | 6 105 – 9 458 | 910 – 2 576 |
| Rechargement de Progression · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · mobile · cache vide · invité

| Parcours | Échecs / essais avant → après | Erreurs avant → après |
|---|---:|---:|
| Page publique | 0/10 → 0/10 | 0 → 0 |
| Premier média | 0/10 → 0/10 | 0 → 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · délai (ms) | 10 / 10 | 2 722,5 / 2 484,5 | 2 874 | 3 012 | -138 | -4,8 | — | — |
| Page publique · LCP (ms) | 10 / 10 | 1 686 / 1 314 | 1 784 | 1 556 | 228 | 12,8 | < 1 500 ms | manquée |
| Page publique · CLS | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | ≤ 0,10 | atteinte |
| Premier média · délai (ms) | 10 / 10 | 750,5 / 743,5 | 827 | 798 | 29 | 3,5 | — | — |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Page publique · élément LCP | /monmono/paysage.svg × 10 | /monmono/paysage.svg × 10 |
| Page publique · Document (octets, p75) | 7 347 | 7 015 |
| Page publique · Fetch (octets, p75) | 3 400 | 817 |
| Page publique · Font (octets, p75) | 138 922 | 138 922 |
| Page publique · Image (octets, p75) | 719 483 | 315 919 |
| Page publique · Other (octets, p75) | 886 | 1 659 |
| Page publique · Script (octets, p75) | 174 411 | 175 337 |
| Page publique · Stylesheet (octets, p75) | 26 697 | 26 685 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · TTFB (ms) | 10 / 10 | 157 / 49 | 261 | 90 | 171 | 65,5 | — | — |
| Page publique · FCP (ms) | 10 / 10 | 1 378 / 1 142 | 1 596 | 1 404 | 192 | 12 | — | — |
| Page publique · total transféré (octets) | 10 / 10 | 1 071 144 / 666 354 | 1 071 146 | 666 354 | 404 792 | 37,8 | — | — |
| Page publique · JavaScript (octets) | 10 / 10 | 174 411 / 175 337 | 174 411 | 175 337 | -926 | -0,5 | — | — |
| Page publique · requêtes | 10 / 10 | 33 / 32 | 33 | 32 | 1 | 3 | — | — |
| Page publique · tâches longues | 10 / 10 | 4 / 3,5 | 5 | 4 | 1 | 20 | — | — |
| Page publique · temps bloquant (ms) | 10 / 10 | 486,5 / 493,5 | 640 | 676 | -36 | -5,6 | — | — |
| Page publique · requêtes anticipées | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Page publique · volume anticipé (octets) | 10 / 10 | 2 581 / 0 | 2 583 | 0 | 2 583 | 100 | — | — |
| Page publique · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · total transféré (octets) | 10 / 10 | 607 820 / 683 694 | 643 820 | 713 048 | -69 228 | -10,8 | — | — |
| Premier média · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · requêtes | 10 / 10 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Premier média · tâches longues | 10 / 10 | 2 / 2,5 | 3 | 3 | 0 | 0 | — | — |
| Premier média · temps bloquant (ms) | 10 / 10 | 210,5 / 185,5 | 262 | 205 | 57 | 21,8 | — | — |
| Premier média · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Page publique · délai (ms) | 2 606 – 2 874 | 2 445 – 3 012 |
| Page publique · TTFB (ms) | 80 – 261 | 24 – 90 |
| Page publique · FCP (ms) | 1 296 – 1 596 | 992 – 1 404 |
| Page publique · LCP (ms) | 1 596 – 1 784 | 1 104 – 1 556 |
| Page publique · CLS | 0 – 0 | 0 – 0 |
| Page publique · total transféré (octets) | 1 069 476 – 1 071 146 | 666 354 – 666 354 |
| Page publique · JavaScript (octets) | 174 411 – 174 411 | 175 337 – 175 337 |
| Page publique · requêtes | 33 – 33 | 32 – 32 |
| Page publique · tâches longues | 3 – 5 | 3 – 4 |
| Page publique · temps bloquant (ms) | 406 – 640 | 449 – 676 |
| Page publique · requêtes anticipées | 2 – 2 | 0 – 0 |
| Page publique · volume anticipé (octets) | 913 – 2 583 | 0 – 0 |
| Page publique · erreurs | 0 – 0 | 0 – 0 |
| Premier média · délai (ms) | 695 – 827 | 721 – 798 |
| Premier média · total transféré (octets) | 591 320 – 643 820 | 572 844 – 713 048 |
| Premier média · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Premier média · requêtes | 3 – 3 | 3 – 3 |
| Premier média · tâches longues | 2 – 3 | 2 – 3 |
| Premier média · temps bloquant (ms) | 155 – 262 | 163 – 205 |
| Premier média · requêtes anticipées | 0 – 0 | 0 – 0 |
| Premier média · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Premier média · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · mobile · cache vide · historique volumineux

| Parcours | Échecs / essais avant → après | Erreurs avant → après |
|---|---:|---:|
| Page publique | 0/10 → 0/10 | 0 → 0 |
| Accueil direct | 1/11 → 0/11 | 0 → 0 |
| Accueil → Paco | 1/11 → 0/11 | 18 → 0 |
| Première réponse écrite simulée | 1/11 → 0/11 | 20 → 0 |
| Audio simulé disponible | 1/11 → 0/11 | 0 → 0 |
| Paco → Progression | 1/11 → 0/11 | 0 → 0 |
| Progression → Accueil | 1/11 → 0/11 | 0 → 0 |
| Retour arrière | 1/11 → 0/11 | 0 → 0 |
| Rechargement de Progression | 1/11 → 0/11 | 0 → 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · délai (ms) | 10 / 10 | 2 680 / 2 681 | 2 941 | 3 075 | -134 | -4,6 | — | — |
| Page publique · LCP (ms) | 10 / 10 | 2 296 / 1 594 | 2 468 | 1 636 | 832 | 33,7 | < 1 500 ms | manquée |
| Page publique · CLS | 10 / 10 | 0,00221 / 0 | 0,00221 | 0 | 0,00221 | 100 | ≤ 0,10 | atteinte, à répéter |
| Accueil direct · délai (ms) | 10 / 11 | 3 082 / 2 562 | 3 367 | 2 874 | 493 | 14,6 | < 800 ms | manquée |
| Accueil direct · LCP (ms) | 10 / 11 | 3 128 / 2 136 | 3 384 | 2 508 | 876 | 25,9 | — | — |
| Accueil direct · CLS | 10 / 11 | 0,0016 / 0,00203 | 0,0016 | 0,00203 | -0,00043 | -26,9 | ≤ 0,10 | atteinte, à répéter |
| Accueil → Paco · délai (ms) | 10 / 11 | 1 187,5 / 896 | 1 254 | 1 181 | 73 | 5,8 | < 500 ms | manquée |
| Première réponse écrite simulée · délai (ms) | 10 / 11 | 754,5 / 490 | 869 | 605 | 264 | 30,4 | — | — |
| Audio simulé disponible · délai (ms) | 10 / 11 | 683 / 456 | 793 | 576 | 217 | 27,4 | — | — |
| Paco → Progression · délai (ms) | 10 / 11 | 743 / 300 | 841 | 390 | 451 | 53,6 | — | — |
| Progression → Accueil · délai (ms) | 10 / 11 | 396,5 / 247 | 458 | 275 | 183 | 40 | — | — |
| Retour arrière · délai (ms) | 10 / 11 | 322,5 / 333 | 393 | 426 | -33 | -8,4 | — | — |
| Rechargement de Progression · délai (ms) | 10 / 11 | 1 386,5 / 1 060 | 1 623 | 1 137 | 486 | 29,9 | — | — |
| Rechargement de Progression · LCP (ms) | 10 / 11 | 1 366 / 1 012 | 1 436 | 1 052 | 384 | 26,7 | — | — |
| Rechargement de Progression · CLS | 10 / 11 | 0,07708 / 0,07674 | 0,07708 | 0,07708 | 0 | 0 | ≤ 0,10 | atteinte |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Page publique · élément LCP | /monmono/paysage.svg × 10 | /monmono/paysage.svg × 10 |
| Page publique · Document (octets, p75) | 7 928 | 7 015 |
| Page publique · Fetch (octets, p75) | 3 391 | 817 |
| Page publique · Font (octets, p75) | 138 922 | 138 922 |
| Page publique · Image (octets, p75) | 719 483 | 315 919 |
| Page publique · Other (octets, p75) | 886 | 1 658 |
| Page publique · Script (octets, p75) | 174 411 | 175 337 |
| Page publique · Stylesheet (octets, p75) | 26 697 | 26 685 |
| Accueil direct · élément LCP | /monmono/ciel.svg × 10 | /monmono/ciel.svg × 11 |
| Accueil direct · Document (octets, p75) | 33 885 | 8 048 |
| Accueil direct · Fetch (octets, p75) | 14 175 | 0 |
| Accueil direct · Font (octets, p75) | 72 080 | 72 080 |
| Accueil direct · Image (octets, p75) | 236 829 | 236 829 |
| Accueil direct · Other (octets, p75) | 886 | 886 |
| Accueil direct · Script (octets, p75) | 216 823 | 217 968 |
| Accueil direct · Stylesheet (octets, p75) | 19 479 | 19 427 |
| Rechargement de Progression · élément LCP | P × 10 | P × 11 |
| Rechargement de Progression · Document (octets, p75) | 33 994 | 7 557 |
| Rechargement de Progression · Fetch (octets, p75) | 10 782 | 3 880 |
| Rechargement de Progression · Font (octets, p75) | 2 076 | 2 076 |
| Rechargement de Progression · Image (octets, p75) | 519 | 519 |
| Rechargement de Progression · Other (octets, p75) | 518 | 518 |
| Rechargement de Progression · Script (octets, p75) | 0 | 0 |
| Rechargement de Progression · Stylesheet (octets, p75) | 0 | 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · TTFB (ms) | 10 / 10 | 131 / 35 | 199 | 91 | 108 | 54,3 | — | — |
| Page publique · FCP (ms) | 10 / 10 | 946 / 1 414 | 1 124 | 1 600 | -476 | -42,3 | — | à répéter |
| Page publique · total transféré (octets) | 10 / 10 | 1 071 718 / 666 353 | 1 071 718 | 666 353 | 405 365 | 37,8 | — | — |
| Page publique · JavaScript (octets) | 10 / 10 | 174 411 / 175 337 | 174 411 | 175 337 | -926 | -0,5 | — | — |
| Page publique · requêtes | 10 / 10 | 33 / 32 | 33 | 32 | 1 | 3 | — | — |
| Page publique · tâches longues | 10 / 10 | 4,5 / 4 | 6 | 5 | 1 | 16,7 | — | — |
| Page publique · temps bloquant (ms) | 10 / 10 | 755 / 567 | 803 | 733 | 70 | 8,7 | — | — |
| Page publique · requêtes anticipées | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Page publique · volume anticipé (octets) | 10 / 10 | 2 574 / 0 | 2 574 | 0 | 2 574 | 100 | — | — |
| Page publique · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil direct · TTFB (ms) | 10 / 11 | 166 / 186 | 195 | 301 | -106 | -54,4 | — | à répéter |
| Accueil direct · FCP (ms) | 10 / 11 | 1 060 / 880 | 1 236 | 944 | 292 | 23,6 | — | — |
| Accueil direct · total transféré (octets) | 10 / 11 | 593 218 / 555 238 | 594 157 | 555 238 | 38 919 | 6,6 | — | — |
| Accueil direct · JavaScript (octets) | 10 / 11 | 216 823 / 217 968 | 216 823 | 217 968 | -1 145 | -0,5 | — | — |
| Accueil direct · requêtes | 10 / 11 | 34 / 24 | 34 | 24 | 10 | 29,4 | — | — |
| Accueil direct · tâches longues | 10 / 11 | 6,5 / 4 | 7 | 4 | 3 | 42,9 | — | — |
| Accueil direct · temps bloquant (ms) | 10 / 11 | 816 / 853 | 935 | 1 106 | -171 | -18,3 | — | à répéter |
| Accueil direct · requêtes anticipées | 10 / 11 | 9 / 0 | 9 | 0 | 9 | 100 | — | — |
| Accueil direct · volume anticipé (octets) | 10 / 11 | 11 933 / 0 | 12 872 | 0 | 12 872 | 100 | — | — |
| Accueil direct · erreurs | 10 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · total transféré (octets) | 10 / 11 | 37 783,5 / 41 848 | 37 785 | 42 364 | -4 579 | -12,1 | — | — |
| Accueil → Paco · JavaScript (octets) | 10 / 11 | 28 484 / 28 677 | 28 484 | 28 677 | -193 | -0,7 | — | — |
| Accueil → Paco · requêtes | 10 / 11 | 11 / 16 | 11 | 16 | -5 | -45,5 | — | — |
| Accueil → Paco · tâches longues | 10 / 11 | 4 / 3 | 5 | 4 | 1 | 20 | — | — |
| Accueil → Paco · temps bloquant (ms) | 10 / 11 | 337 / 173 | 449 | 275 | 174 | 38,8 | — | — |
| Accueil → Paco · requêtes anticipées | 10 / 11 | 0 / 2 | 0 | 2 | -2 | — | — | — |
| Accueil → Paco · volume anticipé (octets) | 10 / 11 | 0 / 1 844 | 0 | 1 844 | -1 844 | — | — | — |
| Accueil → Paco · erreurs | 10 / 11 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Première réponse écrite simulée · total transféré (octets) | 10 / 11 | 4 501 / 3 818 | 4 506 | 3 818 | 688 | 15,3 | — | — |
| Première réponse écrite simulée · JavaScript (octets) | 10 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · requêtes | 10 / 11 | 5 / 3 | 5 | 3 | 2 | 40 | — | — |
| Première réponse écrite simulée · tâches longues | 10 / 11 | 3 / 2 | 3 | 3 | 0 | 0 | — | — |
| Première réponse écrite simulée · temps bloquant (ms) | 10 / 11 | 366 / 106 | 450 | 175 | 275 | 61,1 | — | — |
| Première réponse écrite simulée · requêtes anticipées | 10 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · volume anticipé (octets) | 10 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · erreurs | 10 / 11 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Audio simulé disponible · total transféré (octets) | 10 / 11 | 518 / 518 | 518 | 518 | 0 | 0 | — | — |
| Audio simulé disponible · JavaScript (octets) | 10 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · requêtes | 10 / 11 | 1 / 1 | 1 | 1 | 0 | 0 | — | — |
| Audio simulé disponible · tâches longues | 10 / 11 | 2,5 / 1 | 3 | 3 | 0 | 0 | — | — |
| Audio simulé disponible · temps bloquant (ms) | 10 / 11 | 201,5 / 26 | 235 | 107 | 128 | 54,5 | — | — |
| Audio simulé disponible · requêtes anticipées | 10 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · volume anticipé (octets) | 10 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · erreurs | 10 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · total transféré (octets) | 10 / 11 | 16 095 / 1 821 | 16 096 | 1 821 | 14 275 | 88,7 | — | — |
| Paco → Progression · JavaScript (octets) | 10 / 11 | 10 443 / 0 | 10 443 | 0 | 10 443 | 100 | — | — |
| Paco → Progression · requêtes | 10 / 11 | 6 / 2 | 6 | 2 | 4 | 66,7 | — | — |
| Paco → Progression · tâches longues | 10 / 11 | 2 / 1 | 3 | 2 | 1 | 33,3 | — | — |
| Paco → Progression · temps bloquant (ms) | 10 / 11 | 89,5 / 4 | 165 | 34 | 131 | 79,4 | — | — |
| Paco → Progression · requêtes anticipées | 10 / 11 | 1 / 0 | 1 | 0 | 1 | 100 | — | — |
| Paco → Progression · volume anticipé (octets) | 10 / 11 | 1 703 / 0 | 1 703 | 0 | 1 703 | 100 | — | — |
| Paco → Progression · erreurs | 10 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · total transféré (octets) | 10 / 11 | 3 808 / 3 809 | 3 809 | 3 810 | -1 | -0 | — | — |
| Progression → Accueil · JavaScript (octets) | 10 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · requêtes | 10 / 11 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Progression → Accueil · tâches longues | 10 / 11 | 0 / 0 | 0 | 1 | -1 | — | — | — |
| Progression → Accueil · temps bloquant (ms) | 10 / 11 | 0 / 0 | 0 | 3 | -3 | — | — | — |
| Progression → Accueil · requêtes anticipées | 10 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · volume anticipé (octets) | 10 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · erreurs | 10 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · total transféré (octets) | 10 / 11 | 2 339 / 2 339 | 2 339 | 2 339 | 0 | 0 | — | — |
| Retour arrière · JavaScript (octets) | 10 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · requêtes | 10 / 11 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Retour arrière · tâches longues | 10 / 11 | 1 / 1 | 2 | 1 | 1 | 50 | — | — |
| Retour arrière · temps bloquant (ms) | 10 / 11 | 29 / 20 | 32 | 53 | -21 | -65,6 | — | — |
| Retour arrière · requêtes anticipées | 10 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · volume anticipé (octets) | 10 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · erreurs | 10 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · TTFB (ms) | 10 / 11 | 35 / 34 | 47 | 39 | 8 | 17 | — | — |
| Rechargement de Progression · FCP (ms) | 10 / 11 | 336 / 264 | 388 | 320 | 68 | 17,5 | — | — |
| Rechargement de Progression · total transféré (octets) | 10 / 11 | 47 882 / 14 549 | 47 889 | 14 550 | 33 339 | 69,6 | — | — |
| Rechargement de Progression · JavaScript (octets) | 10 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · requêtes | 10 / 11 | 30 / 25 | 31 | 25 | 6 | 19,4 | — | — |
| Rechargement de Progression · tâches longues | 10 / 11 | 4 / 2 | 5 | 3 | 2 | 40 | — | — |
| Rechargement de Progression · temps bloquant (ms) | 10 / 11 | 160 / 117 | 302 | 142 | 160 | 53 | — | — |
| Rechargement de Progression · requêtes anticipées | 10 / 11 | 7 / 2 | 7 | 2 | 5 | 71,4 | — | — |
| Rechargement de Progression · volume anticipé (octets) | 10 / 11 | 9 472 / 2 576 | 9 475 | 2 577 | 6 898 | 72,8 | — | — |
| Rechargement de Progression · erreurs | 10 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Page publique · délai (ms) | 2 578 – 2 941 | 2 557 – 3 075 |
| Page publique · TTFB (ms) | 106 – 199 | 30 – 91 |
| Page publique · FCP (ms) | 868 – 1 124 | 1 248 – 1 600 |
| Page publique · LCP (ms) | 2 076 – 2 468 | 1 280 – 1 636 |
| Page publique · CLS | 0,00221 – 0,00221 | 0 – 0 |
| Page publique · total transféré (octets) | 1 071 608 – 1 071 718 | 666 353 – 666 353 |
| Page publique · JavaScript (octets) | 174 411 – 174 411 | 175 337 – 175 337 |
| Page publique · requêtes | 33 – 33 | 32 – 32 |
| Page publique · tâches longues | 4 – 6 | 3 – 5 |
| Page publique · temps bloquant (ms) | 664 – 803 | 511 – 733 |
| Page publique · requêtes anticipées | 2 – 2 | 0 – 0 |
| Page publique · volume anticipé (octets) | 2 572 – 2 574 | 0 – 0 |
| Page publique · erreurs | 0 – 0 | 0 – 0 |
| Accueil direct · délai (ms) | 2 974 – 3 367 | 2 332 – 2 874 |
| Accueil direct · TTFB (ms) | 128 – 195 | 145 – 301 |
| Accueil direct · FCP (ms) | 816 – 1 236 | 816 – 944 |
| Accueil direct · LCP (ms) | 3 084 – 3 384 | 1 904 – 2 508 |
| Accueil direct · CLS | 0,0016 – 0,0016 | 0,00172 – 0,00203 |
| Accueil direct · total transféré (octets) | 592 472 – 594 157 | 555 238 – 555 238 |
| Accueil direct · JavaScript (octets) | 216 823 – 216 823 | 217 968 – 217 968 |
| Accueil direct · requêtes | 34 – 34 | 24 – 24 |
| Accueil direct · tâches longues | 6 – 7 | 3 – 4 |
| Accueil direct · temps bloquant (ms) | 720 – 935 | 738 – 1 106 |
| Accueil direct · requêtes anticipées | 9 – 9 | 0 – 0 |
| Accueil direct · volume anticipé (octets) | 11 187 – 12 872 | 0 – 0 |
| Accueil direct · erreurs | 0 – 0 | 0 – 0 |
| Accueil → Paco · délai (ms) | 1 008 – 1 254 | 785 – 1 181 |
| Accueil → Paco · total transféré (octets) | 37 782 – 37 785 | 40 129 – 42 364 |
| Accueil → Paco · JavaScript (octets) | 28 484 – 28 484 | 28 677 – 28 677 |
| Accueil → Paco · requêtes | 11 – 11 | 16 – 16 |
| Accueil → Paco · tâches longues | 3 – 5 | 3 – 4 |
| Accueil → Paco · temps bloquant (ms) | 257 – 449 | 125 – 275 |
| Accueil → Paco · requêtes anticipées | 0 – 0 | 2 – 2 |
| Accueil → Paco · volume anticipé (octets) | 0 – 0 | 1 844 – 1 844 |
| Accueil → Paco · erreurs | 2 – 2 | 0 – 0 |
| Première réponse écrite simulée · délai (ms) | 637 – 869 | 429 – 605 |
| Première réponse écrite simulée · total transféré (octets) | 2 868 – 4 506 | 3 818 – 3 818 |
| Première réponse écrite simulée · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · requêtes | 5 – 5 | 3 – 3 |
| Première réponse écrite simulée · tâches longues | 2 – 3 | 1 – 3 |
| Première réponse écrite simulée · temps bloquant (ms) | 276 – 450 | 81 – 175 |
| Première réponse écrite simulée · requêtes anticipées | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · erreurs | 2 – 2 | 0 – 0 |
| Audio simulé disponible · délai (ms) | 597 – 793 | 390 – 576 |
| Audio simulé disponible · total transféré (octets) | 518 – 518 | 518 – 518 |
| Audio simulé disponible · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes | 1 – 1 | 1 – 1 |
| Audio simulé disponible · tâches longues | 2 – 3 | 1 – 3 |
| Audio simulé disponible · temps bloquant (ms) | 150 – 235 | 12 – 107 |
| Audio simulé disponible · requêtes anticipées | 0 – 0 | 0 – 0 |
| Audio simulé disponible · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · erreurs | 0 – 0 | 0 – 0 |
| Paco → Progression · délai (ms) | 616 – 841 | 256 – 390 |
| Paco → Progression · total transféré (octets) | 16 093 – 16 096 | 1 821 – 1 821 |
| Paco → Progression · JavaScript (octets) | 10 443 – 10 443 | 0 – 0 |
| Paco → Progression · requêtes | 6 – 6 | 2 – 2 |
| Paco → Progression · tâches longues | 1 – 3 | 0 – 2 |
| Paco → Progression · temps bloquant (ms) | 30 – 165 | 0 – 34 |
| Paco → Progression · requêtes anticipées | 1 – 1 | 0 – 0 |
| Paco → Progression · volume anticipé (octets) | 1 701 – 1 703 | 0 – 0 |
| Paco → Progression · erreurs | 0 – 0 | 0 – 0 |
| Progression → Accueil · délai (ms) | 323 – 458 | 232 – 275 |
| Progression → Accueil · total transféré (octets) | 3 807 – 3 809 | 3 091 – 3 810 |
| Progression → Accueil · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes | 3 – 3 | 3 – 3 |
| Progression → Accueil · tâches longues | 0 – 0 | 0 – 1 |
| Progression → Accueil · temps bloquant (ms) | 0 – 0 | 0 – 3 |
| Progression → Accueil · requêtes anticipées | 0 – 0 | 0 – 0 |
| Progression → Accueil · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · erreurs | 0 – 0 | 0 – 0 |
| Retour arrière · délai (ms) | 285 – 393 | 303 – 426 |
| Retour arrière · total transféré (octets) | 1 821 – 2 339 | 2 339 – 2 339 |
| Retour arrière · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes | 2 – 3 | 3 – 3 |
| Retour arrière · tâches longues | 1 – 2 | 1 – 1 |
| Retour arrière · temps bloquant (ms) | 2 – 32 | 7 – 53 |
| Retour arrière · requêtes anticipées | 0 – 0 | 0 – 0 |
| Retour arrière · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · erreurs | 0 – 0 | 0 – 0 |
| Rechargement de Progression · délai (ms) | 1 175 – 1 623 | 933 – 1 137 |
| Rechargement de Progression · TTFB (ms) | 24 – 47 | 32 – 39 |
| Rechargement de Progression · FCP (ms) | 276 – 388 | 248 – 320 |
| Rechargement de Progression · LCP (ms) | 1 152 – 1 436 | 888 – 1 052 |
| Rechargement de Progression · CLS | 0,07674 – 0,07708 | 0,07674 – 0,07708 |
| Rechargement de Progression · total transféré (octets) | 46 979 – 47 889 | 14 548 – 14 550 |
| Rechargement de Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Rechargement de Progression · requêtes | 30 – 31 | 25 – 25 |
| Rechargement de Progression · tâches longues | 2 – 5 | 2 – 3 |
| Rechargement de Progression · temps bloquant (ms) | 85 – 302 | 79 – 142 |
| Rechargement de Progression · requêtes anticipées | 7 – 7 | 2 – 2 |
| Rechargement de Progression · volume anticipé (octets) | 8 569 – 9 475 | 2 575 – 2 577 |
| Rechargement de Progression · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · mobile · cache chaud · compte neuf

| Parcours | Échecs / essais avant → après | Erreurs avant → après |
|---|---:|---:|
| Accueil direct | 0/11 → 0/11 | 0 → 0 |
| Accueil → Paco | 0/11 → 0/11 | 20 → 0 |
| Première réponse écrite simulée | 0/11 → 0/11 | 20 → 0 |
| Audio simulé disponible | 0/11 → 0/11 | 1 → 0 |
| Paco → Progression | 0/11 → 0/11 | 0 → 0 |
| Progression → Accueil | 0/11 → 0/11 | 0 → 0 |
| Retour arrière | 0/11 → 0/11 | 0 → 0 |
| Rechargement de Progression | 0/11 → 0/11 | 0 → 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Accueil direct · délai (ms) | 11 / 11 | 1 015 / 837 | 1 046 | 920 | 126 | 12 | < 800 ms | manquée |
| Accueil direct · LCP (ms) | 11 / 11 | 1 020 / 744 | 1 112 | 844 | 268 | 24,1 | — | — |
| Accueil direct · CLS | 11 / 11 | 0,00116 / 0 | 0,00116 | 0,00119 | -0,00003 | -2,6 | ≤ 0,10 | atteinte, à répéter |
| Accueil → Paco · délai (ms) | 11 / 11 | 537 / 452 | 619 | 519 | 100 | 16,2 | < 200 et < 500 ms | manquée, Paco manqué |
| Première réponse écrite simulée · délai (ms) | 11 / 11 | 388 / 313 | 455 | 356 | 99 | 21,8 | — | — |
| Audio simulé disponible · délai (ms) | 11 / 11 | 379 / 418 | 422 | 508 | -86 | -20,4 | — | à répéter |
| Paco → Progression · délai (ms) | 11 / 11 | 383 / 183 | 508 | 198 | 310 | 61 | < 200 ms | atteinte |
| Progression → Accueil · délai (ms) | 11 / 11 | 335 / 243 | 374 | 310 | 64 | 17,1 | < 200 ms | manquée |
| Retour arrière · délai (ms) | 11 / 11 | 254 / 227 | 340 | 325 | 15 | 4,4 | < 200 ms | manquée |
| Rechargement de Progression · délai (ms) | 11 / 11 | 968 / 961 | 1 150 | 1 016 | 134 | 11,7 | — | — |
| Rechargement de Progression · LCP (ms) | 11 / 11 | 956 / 936 | 1 140 | 992 | 148 | 13 | — | — |
| Rechargement de Progression · CLS | 11 / 11 | 0,00797 / 0,00797 | 0,00797 | 0,00797 | 0 | 0 | ≤ 0,10 | atteinte |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Accueil direct · élément LCP | /monmono/ciel.svg × 11 | /monmono/ciel.svg × 11 |
| Accueil direct · Document (octets, p75) | 5 937 | 6 266 |
| Accueil direct · Fetch (octets, p75) | 12 009 | 0 |
| Accueil direct · Font (octets, p75) | 2 076 | 2 076 |
| Accueil direct · Image (octets, p75) | 1 557 | 1 557 |
| Accueil direct · Other (octets, p75) | 518 | 518 |
| Accueil direct · Script (octets, p75) | 0 | 0 |
| Accueil direct · Stylesheet (octets, p75) | 0 | 0 |
| Rechargement de Progression · élément LCP | P × 11 | P × 11 |
| Rechargement de Progression · Document (octets, p75) | 6 045 | 6 058 |
| Rechargement de Progression · Fetch (octets, p75) | 10 289 | 3 406 |
| Rechargement de Progression · Font (octets, p75) | 2 076 | 2 076 |
| Rechargement de Progression · Image (octets, p75) | 519 | 519 |
| Rechargement de Progression · Other (octets, p75) | 518 | 518 |
| Rechargement de Progression · Script (octets, p75) | 0 | 0 |
| Rechargement de Progression · Stylesheet (octets, p75) | 0 | 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Accueil direct · TTFB (ms) | 11 / 11 | 26 / 30 | 41 | 58 | -17 | -41,5 | — | — |
| Accueil direct · FCP (ms) | 11 / 11 | 240 / 324 | 284 | 360 | -76 | -26,8 | — | à répéter |
| Accueil direct · total transféré (octets) | 11 / 11 | 21 350 / 10 417 | 22 097 | 10 417 | 11 680 | 52,9 | — | — |
| Accueil direct · JavaScript (octets) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil direct · requêtes | 11 / 11 | 33 / 24 | 34 | 24 | 10 | 29,4 | — | — |
| Accueil direct · tâches longues | 11 / 11 | 1 / 1 | 2 | 2 | 0 | 0 | — | — |
| Accueil direct · temps bloquant (ms) | 11 / 11 | 75 / 76 | 87 | 117 | -30 | -34,5 | — | — |
| Accueil direct · requêtes anticipées | 11 / 11 | 8 / 0 | 8 | 0 | 8 | 100 | — | — |
| Accueil direct · volume anticipé (octets) | 11 / 11 | 10 433 / 0 | 11 178 | 0 | 11 178 | 100 | — | — |
| Accueil direct · erreurs | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · total transféré (octets) | 11 / 11 | 5 521 / 7 783 | 5 522 | 9 512 | -3 990 | -72,3 | — | — |
| Accueil → Paco · JavaScript (octets) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · requêtes | 11 / 11 | 11 / 16 | 11 | 16 | -5 | -45,5 | — | — |
| Accueil → Paco · tâches longues | 11 / 11 | 0 / 1 | 1 | 2 | -1 | -100 | — | — |
| Accueil → Paco · temps bloquant (ms) | 11 / 11 | 0 / 0 | 13 | 30 | -17 | -130,8 | — | — |
| Accueil → Paco · requêtes anticipées | 11 / 11 | 0 / 2 | 0 | 2 | -2 | — | — | — |
| Accueil → Paco · volume anticipé (octets) | 11 / 11 | 0 / 1 844 | 0 | 1 844 | -1 844 | — | — | — |
| Accueil → Paco · erreurs | 11 / 11 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Première réponse écrite simulée · total transféré (octets) | 11 / 11 | 2 870 / 2 656 | 2 870 | 2 656 | 214 | 7,5 | — | — |
| Première réponse écrite simulée · JavaScript (octets) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · requêtes | 11 / 11 | 5 / 3 | 5 | 3 | 2 | 40 | — | — |
| Première réponse écrite simulée · tâches longues | 11 / 11 | 1 / 1 | 2 | 1 | 1 | 50 | — | — |
| Première réponse écrite simulée · temps bloquant (ms) | 11 / 11 | 35 / 25 | 70 | 67 | 3 | 4,3 | — | — |
| Première réponse écrite simulée · requêtes anticipées | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · volume anticipé (octets) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · erreurs | 11 / 11 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Audio simulé disponible · total transféré (octets) | 11 / 11 | 518 / 518 | 518 | 518 | 0 | 0 | — | — |
| Audio simulé disponible · JavaScript (octets) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · requêtes | 11 / 11 | 1 / 1 | 1 | 1 | 0 | 0 | — | — |
| Audio simulé disponible · tâches longues | 11 / 11 | 1 / 1 | 1 | 2 | -1 | -100 | — | — |
| Audio simulé disponible · temps bloquant (ms) | 11 / 11 | 3 / 20 | 49 | 47 | 2 | 4,1 | — | — |
| Audio simulé disponible · requêtes anticipées | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · volume anticipé (octets) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · erreurs | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · total transféré (octets) | 11 / 11 | 3 475 / 1 347 | 3 476 | 1 347 | 2 129 | 61,2 | — | — |
| Paco → Progression · JavaScript (octets) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · requêtes | 11 / 11 | 5 / 2 | 5 | 2 | 3 | 60 | — | — |
| Paco → Progression · tâches longues | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · temps bloquant (ms) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · requêtes anticipées | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · volume anticipé (octets) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · erreurs | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · total transféré (octets) | 11 / 11 | 3 333 / 2 619 | 3 334 | 3 336 | -2 | -0,1 | — | — |
| Progression → Accueil · JavaScript (octets) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · requêtes | 11 / 11 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Progression → Accueil · tâches longues | 11 / 11 | 0 / 0 | 0 | 1 | -1 | — | — | — |
| Progression → Accueil · temps bloquant (ms) | 11 / 11 | 0 / 0 | 0 | 15 | -15 | — | — | — |
| Progression → Accueil · requêtes anticipées | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · volume anticipé (octets) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · erreurs | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · total transféré (octets) | 11 / 11 | 1 865 / 1 865 | 1 865 | 1 865 | 0 | 0 | — | — |
| Retour arrière · JavaScript (octets) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · requêtes | 11 / 11 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Retour arrière · tâches longues | 11 / 11 | 0 / 0 | 1 | 0 | 1 | 100 | — | — |
| Retour arrière · temps bloquant (ms) | 11 / 11 | 0 / 0 | 36 | 0 | 36 | 100 | — | — |
| Retour arrière · requêtes anticipées | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · volume anticipé (octets) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · erreurs | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · TTFB (ms) | 11 / 11 | 32 / 32 | 39 | 43 | -4 | -10,3 | — | — |
| Rechargement de Progression · FCP (ms) | 11 / 11 | 300 / 348 | 372 | 388 | -16 | -4,3 | — | — |
| Rechargement de Progression · total transféré (octets) | 11 / 11 | 17 769 / 12 576 | 19 447 | 12 577 | 6 870 | 35,3 | — | — |
| Rechargement de Progression · JavaScript (octets) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · requêtes | 11 / 11 | 30 / 25 | 30 | 25 | 5 | 16,7 | — | — |
| Rechargement de Progression · tâches longues | 11 / 11 | 1 / 1 | 2 | 2 | 0 | 0 | — | — |
| Rechargement de Progression · temps bloquant (ms) | 11 / 11 | 58 / 82 | 146 | 138 | 8 | 5,5 | — | — |
| Rechargement de Progression · requêtes anticipées | 11 / 11 | 7 / 2 | 7 | 2 | 5 | 71,4 | — | — |
| Rechargement de Progression · volume anticipé (octets) | 11 / 11 | 7 782 / 2 576 | 9 460 | 2 577 | 6 883 | 72,8 | — | — |
| Rechargement de Progression · erreurs | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Accueil direct · délai (ms) | 929 – 1 046 | 734 – 920 |
| Accueil direct · TTFB (ms) | 23 – 41 | 25 – 58 |
| Accueil direct · FCP (ms) | 220 – 284 | 244 – 360 |
| Accueil direct · LCP (ms) | 916 – 1 112 | 660 – 844 |
| Accueil direct · CLS | 0,00116 – 0,00116 | 0 – 0,00119 |
| Accueil direct · total transféré (octets) | 20 933 – 22 097 | 9 898 – 10 417 |
| Accueil direct · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Accueil direct · requêtes | 33 – 34 | 23 – 24 |
| Accueil direct · tâches longues | 1 – 2 | 1 – 2 |
| Accueil direct · temps bloquant (ms) | 40 – 87 | 68 – 117 |
| Accueil direct · requêtes anticipées | 8 – 8 | 0 – 0 |
| Accueil direct · volume anticipé (octets) | 10 016 – 11 178 | 0 – 0 |
| Accueil direct · erreurs | 0 – 0 | 0 – 0 |
| Accueil → Paco · délai (ms) | 498 – 619 | 355 – 519 |
| Accueil → Paco · total transféré (octets) | 5 419 – 5 522 | 7 780 – 9 512 |
| Accueil → Paco · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Accueil → Paco · requêtes | 11 – 11 | 14 – 16 |
| Accueil → Paco · tâches longues | 0 – 1 | 0 – 2 |
| Accueil → Paco · temps bloquant (ms) | 0 – 13 | 0 – 30 |
| Accueil → Paco · requêtes anticipées | 0 – 0 | 2 – 2 |
| Accueil → Paco · volume anticipé (octets) | 0 – 0 | 1 844 – 1 844 |
| Accueil → Paco · erreurs | 2 – 2 | 0 – 0 |
| Première réponse écrite simulée · délai (ms) | 297 – 455 | 272 – 356 |
| Première réponse écrite simulée · total transféré (octets) | 2 865 – 2 870 | 2 656 – 2 656 |
| Première réponse écrite simulée · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · requêtes | 5 – 5 | 3 – 3 |
| Première réponse écrite simulée · tâches longues | 1 – 2 | 1 – 1 |
| Première réponse écrite simulée · temps bloquant (ms) | 24 – 70 | 9 – 67 |
| Première réponse écrite simulée · requêtes anticipées | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · erreurs | 2 – 2 | 0 – 0 |
| Audio simulé disponible · délai (ms) | 359 – 422 | 370 – 508 |
| Audio simulé disponible · total transféré (octets) | 518 – 518 | 518 – 518 |
| Audio simulé disponible · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes | 1 – 1 | 1 – 1 |
| Audio simulé disponible · tâches longues | 0 – 1 | 1 – 2 |
| Audio simulé disponible · temps bloquant (ms) | 0 – 49 | 14 – 47 |
| Audio simulé disponible · requêtes anticipées | 0 – 0 | 0 – 0 |
| Audio simulé disponible · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · erreurs | 0 – 0 | 0 – 0 |
| Paco → Progression · délai (ms) | 359 – 508 | 174 – 198 |
| Paco → Progression · total transféré (octets) | 3 473 – 3 476 | 1 347 – 1 347 |
| Paco → Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Paco → Progression · requêtes | 5 – 5 | 2 – 2 |
| Paco → Progression · tâches longues | 0 – 0 | 0 – 0 |
| Paco → Progression · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Paco → Progression · requêtes anticipées | 0 – 0 | 0 – 0 |
| Paco → Progression · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Paco → Progression · erreurs | 0 – 0 | 0 – 0 |
| Progression → Accueil · délai (ms) | 310 – 374 | 236 – 310 |
| Progression → Accueil · total transféré (octets) | 3 333 – 3 334 | 1 347 – 3 336 |
| Progression → Accueil · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes | 3 – 3 | 3 – 3 |
| Progression → Accueil · tâches longues | 0 – 0 | 0 – 1 |
| Progression → Accueil · temps bloquant (ms) | 0 – 0 | 0 – 15 |
| Progression → Accueil · requêtes anticipées | 0 – 0 | 0 – 0 |
| Progression → Accueil · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · erreurs | 0 – 0 | 0 – 0 |
| Retour arrière · délai (ms) | 239 – 340 | 202 – 325 |
| Retour arrière · total transféré (octets) | 1 347 – 1 865 | 1 347 – 1 865 |
| Retour arrière · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes | 2 – 3 | 2 – 3 |
| Retour arrière · tâches longues | 0 – 1 | 0 – 0 |
| Retour arrière · temps bloquant (ms) | 0 – 36 | 0 – 0 |
| Retour arrière · requêtes anticipées | 0 – 0 | 0 – 0 |
| Retour arrière · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · erreurs | 0 – 0 | 0 – 0 |
| Rechargement de Progression · délai (ms) | 863 – 1 150 | 790 – 1 016 |
| Rechargement de Progression · TTFB (ms) | 28 – 39 | 22 – 43 |
| Rechargement de Progression · FCP (ms) | 292 – 372 | 256 – 388 |
| Rechargement de Progression · LCP (ms) | 856 – 1 140 | 776 – 992 |
| Rechargement de Progression · CLS | 0,00797 – 0,00797 | 0 – 0,00797 |
| Rechargement de Progression · total transféré (octets) | 16 696 – 19 447 | 12 575 – 12 577 |
| Rechargement de Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Rechargement de Progression · requêtes | 30 – 30 | 25 – 25 |
| Rechargement de Progression · tâches longues | 1 – 2 | 1 – 2 |
| Rechargement de Progression · temps bloquant (ms) | 39 – 146 | 70 – 138 |
| Rechargement de Progression · requêtes anticipées | 7 – 7 | 2 – 2 |
| Rechargement de Progression · volume anticipé (octets) | 6 709 – 9 460 | 2 575 – 2 577 |
| Rechargement de Progression · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · mobile · cache chaud · invité

| Parcours | Échecs / essais avant → après | Erreurs avant → après |
|---|---:|---:|
| Page publique | 0/10 → 0/10 | 0 → 0 |
| Premier média | 0/10 → 0/10 | 0 → 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · délai (ms) | 10 / 10 | 886 / 929 | 948 | 1 074 | -126 | -13,3 | — | à répéter |
| Page publique · LCP (ms) | 10 / 10 | 630 / 602 | 704 | 624 | 80 | 11,4 | < 1 500 ms | atteinte |
| Page publique · CLS | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | ≤ 0,10 | atteinte |
| Premier média · délai (ms) | 10 / 10 | 372 / 354,5 | 515 | 453 | 62 | 12 | — | — |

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
| Page publique · TTFB (ms) | 10 / 10 | 22 / 8,5 | 26 | 11 | 15 | 57,7 | — | — |
| Page publique · FCP (ms) | 10 / 10 | 368 / 510 | 528 | 604 | -76 | -14,4 | — | à répéter |
| Page publique · total transféré (octets) | 10 / 10 | 18 534 / 8 444 | 18 535 | 8 444 | 10 091 | 54,4 | — | — |
| Page publique · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Page publique · requêtes | 10 / 10 | 33 / 32 | 33 | 32 | 1 | 3 | — | — |
| Page publique · tâches longues | 10 / 10 | 1,5 / 1 | 2 | 2 | 0 | 0 | — | — |
| Page publique · temps bloquant (ms) | 10 / 10 | 19 / 43,5 | 56 | 94 | -38 | -67,9 | — | — |
| Page publique · requêtes anticipées | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Page publique · volume anticipé (octets) | 10 / 10 | 2 583 / 0 | 2 584 | 0 | 2 584 | 100 | — | — |
| Page publique · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · total transféré (octets) | 10 / 10 | 182 285 / 167 134 | 309 925 | 267 669 | 42 256 | 13,6 | — | — |
| Premier média · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · requêtes | 10 / 10 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Premier média · tâches longues | 10 / 10 | 1,5 / 1 | 2 | 1 | 1 | 50 | — | — |
| Premier média · temps bloquant (ms) | 10 / 10 | 61,5 / 52 | 76 | 60 | 16 | 21,1 | — | — |
| Premier média · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Page publique · délai (ms) | 825 – 948 | 832 – 1 074 |
| Page publique · TTFB (ms) | 20 – 26 | 6 – 11 |
| Page publique · FCP (ms) | 264 – 528 | 324 – 604 |
| Page publique · LCP (ms) | 560 – 704 | 508 – 624 |
| Page publique · CLS | 0 – 0 | 0 – 0 |
| Page publique · total transféré (octets) | 18 533 – 18 535 | 8 444 – 8 444 |
| Page publique · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Page publique · requêtes | 33 – 33 | 32 – 32 |
| Page publique · tâches longues | 1 – 2 | 1 – 2 |
| Page publique · temps bloquant (ms) | 5 – 56 | 7 – 94 |
| Page publique · requêtes anticipées | 2 – 2 | 0 – 0 |
| Page publique · volume anticipé (octets) | 2 582 – 2 584 | 0 – 0 |
| Page publique · erreurs | 0 – 0 | 0 – 0 |
| Premier média · délai (ms) | 331 – 515 | 342 – 453 |
| Premier média · total transféré (octets) | 162 634 – 309 925 | 162 634 – 267 669 |
| Premier média · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Premier média · requêtes | 3 – 3 | 3 – 3 |
| Premier média · tâches longues | 1 – 2 | 1 – 1 |
| Premier média · temps bloquant (ms) | 35 – 76 | 32 – 60 |
| Premier média · requêtes anticipées | 0 – 0 | 0 – 0 |
| Premier média · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Premier média · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · mobile · cache chaud · historique volumineux

| Parcours | Échecs / essais avant → après | Erreurs avant → après |
|---|---:|---:|
| Page publique | 0/10 → 0/10 | 0 → 0 |
| Accueil direct | 1/11 → 0/11 | 0 → 0 |
| Accueil → Paco | 1/11 → 0/11 | 22 → 0 |
| Première réponse écrite simulée | 1/11 → 0/11 | 22 → 0 |
| Audio simulé disponible | 1/11 → 0/11 | 0 → 0 |
| Paco → Progression | 1/11 → 0/11 | 0 → 0 |
| Progression → Accueil | 1/11 → 0/11 | 0 → 0 |
| Retour arrière | 1/11 → 0/11 | 0 → 0 |
| Rechargement de Progression | 1/11 → 0/11 | 0 → 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · délai (ms) | 10 / 10 | 1 054 / 921 | 1 179 | 1 056 | 123 | 10,4 | — | — |
| Page publique · LCP (ms) | 10 / 10 | 1 010 / 650 | 1 096 | 704 | 392 | 35,8 | < 1 500 ms | atteinte |
| Page publique · CLS | 10 / 10 | 0,00111 / 0 | 0,00221 | 0 | 0,00221 | 100 | ≤ 0,10 | atteinte |
| Accueil direct · délai (ms) | 10 / 11 | 1 074 / 882 | 1 196 | 1 007 | 189 | 15,8 | < 800 ms | manquée |
| Accueil direct · LCP (ms) | 10 / 11 | 1 096 / 812 | 1 244 | 888 | 356 | 28,6 | — | — |
| Accueil direct · CLS | 10 / 11 | 0,0016 / 0 | 0,0016 | 0,00203 | -0,00043 | -26,9 | ≤ 0,10 | atteinte, à répéter |
| Accueil → Paco · délai (ms) | 10 / 11 | 812 / 631 | 857 | 699 | 158 | 18,4 | < 200 et < 500 ms | manquée, Paco manqué |
| Première réponse écrite simulée · délai (ms) | 10 / 11 | 584,5 / 411 | 652 | 443 | 209 | 32,1 | — | — |
| Audio simulé disponible · délai (ms) | 10 / 11 | 539 / 460 | 642 | 489 | 153 | 23,8 | — | — |
| Paco → Progression · délai (ms) | 10 / 11 | 459 / 287 | 514 | 383 | 131 | 25,5 | < 200 ms | manquée |
| Progression → Accueil · délai (ms) | 10 / 11 | 358,5 / 281 | 455 | 301 | 154 | 33,8 | < 200 ms | manquée |
| Retour arrière · délai (ms) | 10 / 11 | 306 / 289 | 398 | 349 | 49 | 12,3 | < 200 ms | manquée |
| Rechargement de Progression · délai (ms) | 10 / 11 | 1 120,5 / 976 | 1 217 | 1 096 | 121 | 9,9 | — | — |
| Rechargement de Progression · LCP (ms) | 10 / 11 | 1 030 / 956 | 1 176 | 1 084 | 92 | 7,8 | — | — |
| Rechargement de Progression · CLS | 10 / 11 | 0,07674 / 0,07674 | 0,07674 | 0,07674 | 0 | 0 | ≤ 0,10 | atteinte |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Page publique · élément LCP | /monmono/paysage.svg × 10 | /monmono/paysage.svg × 9, /monmono/paco-conseil.webp × 1 |
| Page publique · Document (octets, p75) | 7 928 | 626 |
| Page publique · Fetch (octets, p75) | 3 392 | 817 |
| Page publique · Font (octets, p75) | 2 596 | 2 596 |
| Page publique · Image (octets, p75) | 4 673 | 3 114 |
| Page publique · Other (octets, p75) | 518 | 1 290 |
| Page publique · Script (octets, p75) | 0 | 0 |
| Page publique · Stylesheet (octets, p75) | 0 | 0 |
| Accueil direct · élément LCP | /monmono/ciel.svg × 10 | /monmono/ciel.svg × 11 |
| Accueil direct · Document (octets, p75) | 33 885 | 8 048 |
| Accueil direct · Fetch (octets, p75) | 14 178 | 0 |
| Accueil direct · Font (octets, p75) | 2 076 | 2 076 |
| Accueil direct · Image (octets, p75) | 1 557 | 1 557 |
| Accueil direct · Other (octets, p75) | 518 | 518 |
| Accueil direct · Script (octets, p75) | 0 | 0 |
| Accueil direct · Stylesheet (octets, p75) | 0 | 0 |
| Rechargement de Progression · élément LCP | P × 10 | P × 11 |
| Rechargement de Progression · Document (octets, p75) | 33 994 | 7 557 |
| Rechargement de Progression · Fetch (octets, p75) | 11 361 | 3 880 |
| Rechargement de Progression · Font (octets, p75) | 2 076 | 2 076 |
| Rechargement de Progression · Image (octets, p75) | 519 | 519 |
| Rechargement de Progression · Other (octets, p75) | 518 | 518 |
| Rechargement de Progression · Script (octets, p75) | 0 | 0 |
| Rechargement de Progression · Stylesheet (octets, p75) | 0 | 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · TTFB (ms) | 10 / 10 | 33 / 11 | 47 | 16 | 31 | 66 | — | — |
| Page publique · FCP (ms) | 10 / 10 | 352 / 638 | 656 | 704 | -48 | -7,3 | — | — |
| Page publique · total transféré (octets) | 10 / 10 | 19 106 / 8 443 | 19 107 | 8 443 | 10 664 | 55,8 | — | — |
| Page publique · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Page publique · requêtes | 10 / 10 | 33 / 32 | 33 | 32 | 1 | 3 | — | — |
| Page publique · tâches longues | 10 / 10 | 3 / 1 | 3 | 2 | 1 | 33,3 | — | — |
| Page publique · temps bloquant (ms) | 10 / 10 | 109,5 / 10 | 241 | 46 | 195 | 80,9 | — | — |
| Page publique · requêtes anticipées | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Page publique · volume anticipé (octets) | 10 / 10 | 2 574 / 0 | 2 575 | 0 | 2 575 | 100 | — | — |
| Page publique · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil direct · TTFB (ms) | 10 / 11 | 33,5 / 42 | 43 | 59 | -16 | -37,2 | — | — |
| Accueil direct · FCP (ms) | 10 / 11 | 284 / 304 | 364 | 468 | -104 | -28,6 | — | à répéter |
| Accueil direct · total transféré (octets) | 10 / 11 | 52 211 / 12 199 | 52 214 | 12 199 | 40 015 | 76,6 | — | — |
| Accueil direct · JavaScript (octets) | 10 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil direct · requêtes | 10 / 11 | 34 / 24 | 34 | 24 | 10 | 29,4 | — | — |
| Accueil direct · tâches longues | 10 / 11 | 1 / 1 | 2 | 2 | 0 | 0 | — | — |
| Accueil direct · temps bloquant (ms) | 10 / 11 | 46,5 / 57 | 89 | 122 | -33 | -37,1 | — | — |
| Accueil direct · requêtes anticipées | 10 / 11 | 9 / 0 | 9 | 0 | 9 | 100 | — | — |
| Accueil direct · volume anticipé (octets) | 10 / 11 | 12 870,5 / 0 | 12 874 | 0 | 12 874 | 100 | — | — |
| Accueil direct · erreurs | 10 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · total transféré (octets) | 10 / 11 | 6 683 / 10 556 | 6 684 | 11 072 | -4 388 | -65,6 | — | — |
| Accueil → Paco · JavaScript (octets) | 10 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · requêtes | 10 / 11 | 11 / 16 | 11 | 16 | -5 | -45,5 | — | — |
| Accueil → Paco · tâches longues | 10 / 11 | 2 / 2 | 3 | 2 | 1 | 33,3 | — | — |
| Accueil → Paco · temps bloquant (ms) | 10 / 11 | 197,5 / 91 | 248 | 138 | 110 | 44,4 | — | — |
| Accueil → Paco · requêtes anticipées | 10 / 11 | 0 / 2 | 0 | 2 | -2 | — | — | — |
| Accueil → Paco · volume anticipé (octets) | 10 / 11 | 0 / 1 844 | 0 | 1 844 | -1 844 | — | — | — |
| Accueil → Paco · erreurs | 10 / 11 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Première réponse écrite simulée · total transféré (octets) | 10 / 11 | 4 501 / 3 818 | 4 506 | 3 818 | 688 | 15,3 | — | — |
| Première réponse écrite simulée · JavaScript (octets) | 10 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · requêtes | 10 / 11 | 5 / 3 | 5 | 3 | 2 | 40 | — | — |
| Première réponse écrite simulée · tâches longues | 10 / 11 | 3 / 1 | 3 | 2 | 1 | 33,3 | — | — |
| Première réponse écrite simulée · temps bloquant (ms) | 10 / 11 | 264 / 84 | 311 | 96 | 215 | 69,1 | — | — |
| Première réponse écrite simulée · requêtes anticipées | 10 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · volume anticipé (octets) | 10 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Première réponse écrite simulée · erreurs | 10 / 11 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Audio simulé disponible · total transféré (octets) | 10 / 11 | 518 / 518 | 518 | 518 | 0 | 0 | — | — |
| Audio simulé disponible · JavaScript (octets) | 10 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · requêtes | 10 / 11 | 1 / 1 | 1 | 1 | 0 | 0 | — | — |
| Audio simulé disponible · tâches longues | 10 / 11 | 2 / 2 | 3 | 2 | 1 | 33,3 | — | — |
| Audio simulé disponible · temps bloquant (ms) | 10 / 11 | 129 / 29 | 187 | 61 | 126 | 67,4 | — | — |
| Audio simulé disponible · requêtes anticipées | 10 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · volume anticipé (octets) | 10 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Audio simulé disponible · erreurs | 10 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · total transféré (octets) | 10 / 11 | 5 294 / 1 821 | 5 651 | 1 821 | 3 830 | 67,8 | — | — |
| Paco → Progression · JavaScript (octets) | 10 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · requêtes | 10 / 11 | 6 / 2 | 6 | 2 | 4 | 66,7 | — | — |
| Paco → Progression · tâches longues | 10 / 11 | 1 / 0 | 2 | 1 | 1 | 50 | — | — |
| Paco → Progression · temps bloquant (ms) | 10 / 11 | 24,5 / 0 | 49 | 12 | 37 | 75,5 | — | — |
| Paco → Progression · requêtes anticipées | 10 / 11 | 1 / 0 | 1 | 0 | 1 | 100 | — | — |
| Paco → Progression · volume anticipé (octets) | 10 / 11 | 1 702,5 / 0 | 1 705 | 0 | 1 705 | 100 | — | — |
| Paco → Progression · erreurs | 10 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · total transféré (octets) | 10 / 11 | 3 808 / 3 809 | 3 809 | 3 810 | -1 | -0 | — | — |
| Progression → Accueil · JavaScript (octets) | 10 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · requêtes | 10 / 11 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Progression → Accueil · tâches longues | 10 / 11 | 0 / 0 | 1 | 1 | 0 | 0 | — | — |
| Progression → Accueil · temps bloquant (ms) | 10 / 11 | 0 / 0 | 47 | 7 | 40 | 85,1 | — | — |
| Progression → Accueil · requêtes anticipées | 10 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · volume anticipé (octets) | 10 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · erreurs | 10 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · total transféré (octets) | 10 / 11 | 2 339 / 2 339 | 2 339 | 2 339 | 0 | 0 | — | — |
| Retour arrière · JavaScript (octets) | 10 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · requêtes | 10 / 11 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Retour arrière · tâches longues | 10 / 11 | 1 / 0 | 2 | 1 | 1 | 50 | — | — |
| Retour arrière · temps bloquant (ms) | 10 / 11 | 8 / 0 | 46 | 1 | 45 | 97,8 | — | — |
| Retour arrière · requêtes anticipées | 10 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · volume anticipé (octets) | 10 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Retour arrière · erreurs | 10 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · TTFB (ms) | 10 / 11 | 22,5 / 25 | 58 | 45 | 13 | 22,4 | — | — |
| Rechargement de Progression · FCP (ms) | 10 / 11 | 298 / 264 | 384 | 396 | -12 | -3,1 | — | — |
| Rechargement de Progression · total transféré (octets) | 10 / 11 | 47 885,5 / 14 550 | 48 468 | 14 550 | 33 918 | 70 | — | — |
| Rechargement de Progression · JavaScript (octets) | 10 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · requêtes | 10 / 11 | 30,5 / 25 | 31 | 25 | 6 | 19,4 | — | — |
| Rechargement de Progression · tâches longues | 10 / 11 | 2,5 / 2 | 3 | 3 | 0 | 0 | — | — |
| Rechargement de Progression · temps bloquant (ms) | 10 / 11 | 91,5 / 47 | 121 | 97 | 24 | 19,8 | — | — |
| Rechargement de Progression · requêtes anticipées | 10 / 11 | 7 / 2 | 7 | 2 | 5 | 71,4 | — | — |
| Rechargement de Progression · volume anticipé (octets) | 10 / 11 | 9 474 / 2 577 | 9 476 | 2 577 | 6 899 | 72,8 | — | — |
| Rechargement de Progression · erreurs | 10 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Page publique · délai (ms) | 1 026 – 1 179 | 811 – 1 056 |
| Page publique · TTFB (ms) | 28 – 47 | 9 – 16 |
| Page publique · FCP (ms) | 236 – 656 | 328 – 704 |
| Page publique · LCP (ms) | 940 – 1 096 | 636 – 704 |
| Page publique · CLS | 0 – 0,00221 | 0 – 0 |
| Page publique · total transféré (octets) | 18 387 – 19 107 | 8 443 – 8 443 |
| Page publique · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Page publique · requêtes | 33 – 33 | 32 – 32 |
| Page publique · tâches longues | 2 – 3 | 1 – 2 |
| Page publique · temps bloquant (ms) | 61 – 241 | 4 – 46 |
| Page publique · requêtes anticipées | 2 – 2 | 0 – 0 |
| Page publique · volume anticipé (octets) | 1 855 – 2 575 | 0 – 0 |
| Page publique · erreurs | 0 – 0 | 0 – 0 |
| Accueil direct · délai (ms) | 920 – 1 196 | 614 – 1 007 |
| Accueil direct · TTFB (ms) | 24 – 43 | 26 – 59 |
| Accueil direct · FCP (ms) | 220 – 364 | 256 – 468 |
| Accueil direct · LCP (ms) | 936 – 1 244 | 616 – 888 |
| Accueil direct · CLS | 0,0016 – 0,0016 | 0 – 0,00203 |
| Accueil direct · total transféré (octets) | 48 727 – 52 214 | 12 199 – 12 199 |
| Accueil direct · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Accueil direct · requêtes | 34 – 34 | 24 – 24 |
| Accueil direct · tâches longues | 1 – 2 | 1 – 2 |
| Accueil direct · temps bloquant (ms) | 24 – 89 | 50 – 122 |
| Accueil direct · requêtes anticipées | 9 – 9 | 0 – 0 |
| Accueil direct · volume anticipé (octets) | 9 330 – 12 874 | 0 – 0 |
| Accueil direct · erreurs | 0 – 0 | 0 – 0 |
| Accueil → Paco · délai (ms) | 754 – 857 | 554 – 699 |
| Accueil → Paco · total transféré (octets) | 6 682 – 6 684 | 8 827 – 11 072 |
| Accueil → Paco · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Accueil → Paco · requêtes | 11 – 11 | 16 – 16 |
| Accueil → Paco · tâches longues | 2 – 3 | 1 – 2 |
| Accueil → Paco · temps bloquant (ms) | 174 – 248 | 39 – 138 |
| Accueil → Paco · requêtes anticipées | 0 – 0 | 2 – 2 |
| Accueil → Paco · volume anticipé (octets) | 0 – 0 | 1 844 – 1 844 |
| Accueil → Paco · erreurs | 2 – 2 | 0 – 0 |
| Première réponse écrite simulée · délai (ms) | 539 – 652 | 362 – 443 |
| Première réponse écrite simulée · total transféré (octets) | 2 873 – 4 506 | 3 818 – 3 818 |
| Première réponse écrite simulée · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · requêtes | 5 – 5 | 3 – 3 |
| Première réponse écrite simulée · tâches longues | 2 – 3 | 1 – 2 |
| Première réponse écrite simulée · temps bloquant (ms) | 178 – 311 | 56 – 96 |
| Première réponse écrite simulée · requêtes anticipées | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · erreurs | 2 – 2 | 0 – 0 |
| Audio simulé disponible · délai (ms) | 507 – 642 | 445 – 489 |
| Audio simulé disponible · total transféré (octets) | 518 – 518 | 518 – 518 |
| Audio simulé disponible · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes | 1 – 1 | 1 – 1 |
| Audio simulé disponible · tâches longues | 2 – 3 | 1 – 2 |
| Audio simulé disponible · temps bloquant (ms) | 62 – 187 | 22 – 61 |
| Audio simulé disponible · requêtes anticipées | 0 – 0 | 0 – 0 |
| Audio simulé disponible · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · erreurs | 0 – 0 | 0 – 0 |
| Paco → Progression · délai (ms) | 424 – 514 | 199 – 383 |
| Paco → Progression · total transféré (octets) | 3 528 – 5 651 | 1 821 – 1 821 |
| Paco → Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Paco → Progression · requêtes | 6 – 6 | 2 – 2 |
| Paco → Progression · tâches longues | 1 – 2 | 0 – 1 |
| Paco → Progression · temps bloquant (ms) | 14 – 49 | 0 – 12 |
| Paco → Progression · requêtes anticipées | 1 – 1 | 0 – 0 |
| Paco → Progression · volume anticipé (octets) | 1 702 – 1 705 | 0 – 0 |
| Paco → Progression · erreurs | 0 – 0 | 0 – 0 |
| Progression → Accueil · délai (ms) | 322 – 455 | 232 – 301 |
| Progression → Accueil · total transféré (octets) | 3 807 – 3 809 | 1 821 – 3 810 |
| Progression → Accueil · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes | 3 – 3 | 3 – 3 |
| Progression → Accueil · tâches longues | 0 – 1 | 0 – 1 |
| Progression → Accueil · temps bloquant (ms) | 0 – 47 | 0 – 7 |
| Progression → Accueil · requêtes anticipées | 0 – 0 | 0 – 0 |
| Progression → Accueil · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · erreurs | 0 – 0 | 0 – 0 |
| Retour arrière · délai (ms) | 271 – 398 | 240 – 349 |
| Retour arrière · total transféré (octets) | 2 339 – 2 339 | 1 821 – 2 339 |
| Retour arrière · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes | 3 – 3 | 2 – 3 |
| Retour arrière · tâches longues | 0 – 2 | 0 – 1 |
| Retour arrière · temps bloquant (ms) | 0 – 46 | 0 – 1 |
| Retour arrière · requêtes anticipées | 0 – 0 | 0 – 0 |
| Retour arrière · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · erreurs | 0 – 0 | 0 – 0 |
| Rechargement de Progression · délai (ms) | 905 – 1 217 | 776 – 1 096 |
| Rechargement de Progression · TTFB (ms) | 19 – 58 | 24 – 45 |
| Rechargement de Progression · FCP (ms) | 268 – 384 | 236 – 396 |
| Rechargement de Progression · LCP (ms) | 876 – 1 176 | 772 – 1 084 |
| Rechargement de Progression · CLS | 0,07674 – 0,07674 | 0 – 0,07674 |
| Rechargement de Progression · total transféré (octets) | 46 970 – 48 468 | 14 548 – 14 550 |
| Rechargement de Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Rechargement de Progression · requêtes | 30 – 31 | 25 – 25 |
| Rechargement de Progression · tâches longues | 2 – 3 | 1 – 3 |
| Rechargement de Progression · temps bloquant (ms) | 44 – 121 | 29 – 97 |
| Rechargement de Progression · requêtes anticipées | 7 – 7 | 2 – 2 |
| Rechargement de Progression · volume anticipé (octets) | 8 560 – 9 476 | 2 575 – 2 577 |
| Rechargement de Progression · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · ordinateur · cache vide · compte neuf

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
| Accueil direct · délai (ms) | 10 / 10 | 1 313,5 / 1 255,5 | 1 518 | 1 438 | 80 | 5,3 | — | — |
| Accueil direct · LCP (ms) | 10 / 10 | 1 350 / 1 044 | 1 604 | 1 220 | 384 | 23,9 | — | — |
| Accueil direct · CLS | 10 / 10 | 0,00221 / 0,00221 | 0,00221 | 0,00221 | 0 | 0 | — | à répéter |
| Accueil → Paco · délai (ms) | 10 / 10 | 301 / 332,5 | 349 | 450 | -101 | -28,9 | — | à répéter |
| Première réponse écrite simulée · délai (ms) | 10 / 10 | 205 / 209 | 210 | 223 | -13 | -6,2 | — | — |
| Audio simulé disponible · délai (ms) | 10 / 10 | 215 / 202 | 243 | 220 | 23 | 9,5 | — | — |
| Paco → Progression · délai (ms) | 10 / 10 | 175 / 114 | 193 | 124 | 69 | 35,8 | — | — |
| Progression → Accueil · délai (ms) | 10 / 10 | 143 / 120 | 205 | 142 | 63 | 30,7 | — | — |
| Retour arrière · délai (ms) | 10 / 10 | 109,5 / 127 | 117 | 135 | -18 | -15,4 | — | — |
| Rechargement de Progression · délai (ms) | 10 / 10 | 566,5 / 361,5 | 749 | 460 | 289 | 38,6 | — | — |
| Rechargement de Progression · LCP (ms) | 10 / 10 | 542 / 336 | 732 | 436 | 296 | 40,4 | — | — |
| Rechargement de Progression · CLS | 10 / 10 | 0,00012 / 0,00012 | 0,00012 | 0,00012 | 0 | 0 | — | — |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Accueil direct · élément LCP | /monmono/ciel.svg × 10 | /monmono/ciel.svg × 10 |
| Accueil direct · Document (octets, p75) | 5 937 | 6 266 |
| Accueil direct · Fetch (octets, p75) | 6 396 | 0 |
| Accueil direct · Font (octets, p75) | 72 080 | 72 080 |
| Accueil direct · Image (octets, p75) | 236 829 | 236 829 |
| Accueil direct · Other (octets, p75) | 886 | 886 |
| Accueil direct · Script (octets, p75) | 216 823 | 217 968 |
| Accueil direct · Stylesheet (octets, p75) | 19 479 | 19 427 |
| Rechargement de Progression · élément LCP | P × 10 | P × 10 |
| Rechargement de Progression · Document (octets, p75) | 6 045 | 6 058 |
| Rechargement de Progression · Fetch (octets, p75) | 5 830 | 3 404 |
| Rechargement de Progression · Font (octets, p75) | 2 076 | 2 076 |
| Rechargement de Progression · Image (octets, p75) | 519 | 519 |
| Rechargement de Progression · Other (octets, p75) | 518 | 518 |
| Rechargement de Progression · Script (octets, p75) | 0 | 0 |
| Rechargement de Progression · Stylesheet (octets, p75) | 0 | 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Accueil direct · TTFB (ms) | 10 / 10 | 124,5 / 146,5 | 156 | 171 | -15 | -9,6 | — | — |
| Accueil direct · FCP (ms) | 10 / 10 | 650 / 636 | 784 | 764 | 20 | 2,6 | — | — |
| Accueil direct · total transféré (octets) | 10 / 10 | 557 299 / 553 456 | 558 430 | 553 456 | 4 974 | 0,9 | — | — |
| Accueil direct · JavaScript (octets) | 10 / 10 | 216 823 / 217 968 | 216 823 | 217 968 | -1 145 | -0,5 | — | — |
| Accueil direct · requêtes | 10 / 10 | 33 / 24 | 33 | 24 | 9 | 27,3 | — | — |
| Accueil direct · tâches longues | 10 / 10 | 1 / 3 | 2 | 3 | -1 | -50 | — | — |
| Accueil direct · temps bloquant (ms) | 10 / 10 | 222,5 / 269 | 247 | 359 | -112 | -45,3 | — | à répéter |
| Accueil direct · requêtes anticipées | 10 / 10 | 8 / 0 | 8 | 0 | 8 | 100 | — | — |
| Accueil direct · volume anticipé (octets) | 10 / 10 | 4 436 / 0 | 5 500 | 0 | 5 500 | 100 | — | — |
| Accueil direct · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · total transféré (octets) | 10 / 10 | 36 621 / 49 629 | 36 623 | 50 876 | -14 253 | -38,9 | — | — |
| Accueil → Paco · JavaScript (octets) | 10 / 10 | 28 484 / 39 268 | 28 484 | 39 268 | -10 784 | -37,9 | — | — |
| Accueil → Paco · requêtes | 10 / 10 | 11 / 16 | 11 | 16 | -5 | -45,5 | — | — |
| Accueil → Paco · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · requêtes anticipées | 10 / 10 | 0 / 2 | 0 | 2 | -2 | — | — | — |
| Accueil → Paco · volume anticipé (octets) | 10 / 10 | 0 / 925 | 0 | 925 | -925 | — | — | — |
| Accueil → Paco · erreurs | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Première réponse écrite simulée · total transféré (octets) | 10 / 10 | 2 865 / 2 656 | 2 870 | 2 656 | 214 | 7,5 | — | — |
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
| Audio simulé disponible · erreurs | 10 / 10 | 0 / 0 | 1 | 0 | 1 | 100 | — | — |
| Paco → Progression · total transféré (octets) | 10 / 10 | 13 918 / 1 347 | 13 918 | 1 347 | 12 571 | 90,3 | — | — |
| Paco → Progression · JavaScript (octets) | 10 / 10 | 10 443 / 0 | 10 443 | 0 | 10 443 | 100 | — | — |
| Paco → Progression · requêtes | 10 / 10 | 5 / 2 | 5 | 2 | 3 | 60 | — | — |
| Paco → Progression · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · total transféré (octets) | 10 / 10 | 1 347 / 2 973,5 | 3 332 | 3 336 | -4 | -0,1 | — | — |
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
| Rechargement de Progression · TTFB (ms) | 10 / 10 | 23,5 / 26 | 28 | 31 | -3 | -10,7 | — | — |
| Rechargement de Progression · FCP (ms) | 10 / 10 | 174 / 152 | 204 | 220 | -16 | -7,8 | — | — |
| Rechargement de Progression · total transféré (octets) | 10 / 10 | 13 702 / 11 666 | 14 988 | 12 575 | 2 413 | 16,1 | — | — |
| Rechargement de Progression · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · requêtes | 10 / 10 | 30 / 25 | 30 | 25 | 5 | 16,7 | — | — |
| Rechargement de Progression · tâches longues | 10 / 10 | 0 / 0 | 1 | 0 | 1 | 100 | — | — |
| Rechargement de Progression · temps bloquant (ms) | 10 / 10 | 0 / 0 | 19 | 0 | 19 | 100 | — | — |
| Rechargement de Progression · requêtes anticipées | 10 / 10 | 7 / 2 | 7 | 2 | 5 | 71,4 | — | — |
| Rechargement de Progression · volume anticipé (octets) | 10 / 10 | 3 715 / 1 666 | 5 001 | 2 575 | 2 426 | 48,5 | — | — |
| Rechargement de Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Accueil direct · délai (ms) | 1 021 – 1 518 | 1 166 – 1 438 |
| Accueil direct · TTFB (ms) | 80 – 156 | 108 – 171 |
| Accueil direct · FCP (ms) | 488 – 784 | 548 – 764 |
| Accueil direct · LCP (ms) | 1 140 – 1 604 | 892 – 1 220 |
| Accueil direct · CLS | 0,00221 – 0,00221 | 0,00221 – 0,00221 |
| Accueil direct · total transféré (octets) | 555 302 – 558 430 | 553 456 – 553 456 |
| Accueil direct · JavaScript (octets) | 216 823 – 216 823 | 217 968 – 217 968 |
| Accueil direct · requêtes | 33 – 33 | 24 – 24 |
| Accueil direct · tâches longues | 1 – 2 | 2 – 3 |
| Accueil direct · temps bloquant (ms) | 100 – 247 | 212 – 359 |
| Accueil direct · requêtes anticipées | 8 – 8 | 0 – 0 |
| Accueil direct · volume anticipé (octets) | 2 439 – 5 500 | 0 – 0 |
| Accueil direct · erreurs | 0 – 0 | 0 – 0 |
| Accueil → Paco · délai (ms) | 277 – 349 | 247 – 450 |
| Accueil → Paco · total transféré (octets) | 36 620 – 36 623 | 49 548 – 50 876 |
| Accueil → Paco · JavaScript (octets) | 28 484 – 28 484 | 39 268 – 39 268 |
| Accueil → Paco · requêtes | 11 – 11 | 16 – 16 |
| Accueil → Paco · tâches longues | 0 – 0 | 0 – 0 |
| Accueil → Paco · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Accueil → Paco · requêtes anticipées | 0 – 0 | 2 – 2 |
| Accueil → Paco · volume anticipé (octets) | 0 – 0 | 925 – 925 |
| Accueil → Paco · erreurs | 2 – 2 | 0 – 0 |
| Première réponse écrite simulée · délai (ms) | 196 – 210 | 188 – 223 |
| Première réponse écrite simulée · total transféré (octets) | 0 – 2 870 | 2 656 – 2 656 |
| Première réponse écrite simulée · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · requêtes | 5 – 5 | 3 – 3 |
| Première réponse écrite simulée · tâches longues | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · requêtes anticipées | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · erreurs | 0 – 2 | 0 – 0 |
| Audio simulé disponible · délai (ms) | 193 – 243 | 193 – 220 |
| Audio simulé disponible · total transféré (octets) | 518 – 518 | 518 – 518 |
| Audio simulé disponible · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes | 1 – 1 | 1 – 1 |
| Audio simulé disponible · tâches longues | 0 – 0 | 0 – 0 |
| Audio simulé disponible · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes anticipées | 0 – 0 | 0 – 0 |
| Audio simulé disponible · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · erreurs | 0 – 1 | 0 – 0 |
| Paco → Progression · délai (ms) | 168 – 193 | 109 – 124 |
| Paco → Progression · total transféré (octets) | 13 194 – 13 918 | 1 347 – 1 347 |
| Paco → Progression · JavaScript (octets) | 10 443 – 10 443 | 0 – 0 |
| Paco → Progression · requêtes | 5 – 5 | 2 – 2 |
| Paco → Progression · tâches longues | 0 – 0 | 0 – 0 |
| Paco → Progression · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Paco → Progression · requêtes anticipées | 0 – 0 | 0 – 0 |
| Paco → Progression · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Paco → Progression · erreurs | 0 – 0 | 0 – 0 |
| Progression → Accueil · délai (ms) | 129 – 205 | 108 – 142 |
| Progression → Accueil · total transféré (octets) | 1 347 – 3 332 | 2 165 – 3 336 |
| Progression → Accueil · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes | 3 – 3 | 3 – 3 |
| Progression → Accueil · tâches longues | 0 – 0 | 0 – 0 |
| Progression → Accueil · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes anticipées | 0 – 0 | 0 – 0 |
| Progression → Accueil · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · erreurs | 0 – 0 | 0 – 0 |
| Retour arrière · délai (ms) | 104 – 117 | 108 – 135 |
| Retour arrière · total transféré (octets) | 1 347 – 1 347 | 1 347 – 1 347 |
| Retour arrière · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes | 2 – 2 | 2 – 2 |
| Retour arrière · tâches longues | 0 – 0 | 0 – 0 |
| Retour arrière · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes anticipées | 0 – 0 | 0 – 0 |
| Retour arrière · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · erreurs | 0 – 0 | 0 – 0 |
| Rechargement de Progression · délai (ms) | 467 – 749 | 267 – 460 |
| Rechargement de Progression · TTFB (ms) | 19 – 28 | 25 – 31 |
| Rechargement de Progression · FCP (ms) | 136 – 204 | 140 – 220 |
| Rechargement de Progression · LCP (ms) | 408 – 732 | 244 – 436 |
| Rechargement de Progression · CLS | 0,00012 – 0,00012 | 0,00012 – 0,00012 |
| Rechargement de Progression · total transféré (octets) | 13 329 – 14 988 | 10 690 – 12 575 |
| Rechargement de Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Rechargement de Progression · requêtes | 30 – 30 | 25 – 25 |
| Rechargement de Progression · tâches longues | 0 – 1 | 0 – 0 |
| Rechargement de Progression · temps bloquant (ms) | 0 – 19 | 0 – 0 |
| Rechargement de Progression · requêtes anticipées | 7 – 7 | 2 – 2 |
| Rechargement de Progression · volume anticipé (octets) | 3 342 – 5 001 | 690 – 2 575 |
| Rechargement de Progression · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · ordinateur · cache vide · invité

| Parcours | Échecs / essais avant → après | Erreurs avant → après |
|---|---:|---:|
| Page publique | 0/11 → 0/11 | 0 → 0 |
| Premier média | 0/11 → 0/11 | 0 → 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · délai (ms) | 11 / 11 | 1 462 / 1 362 | 1 585 | 1 587 | -2 | -0,1 | — | — |
| Page publique · LCP (ms) | 11 / 11 | 1 108 / 988 | 1 236 | 1 208 | 28 | 2,3 | — | — |
| Page publique · CLS | 11 / 11 | 0,0021 / 0,0021 | 0,0021 | 0,0021 | 0 | 0 | — | — |
| Premier média · délai (ms) | 11 / 11 | 396 / 393 | 627 | 404 | 223 | 35,6 | — | — |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Page publique · élément LCP | /monmono/paco-conseil.webp × 11 | /monmono/paco-conseil.webp × 11 |
| Page publique · Document (octets, p75) | 7 347 | 7 015 |
| Page publique · Fetch (octets, p75) | 3 400 | 817 |
| Page publique · Font (octets, p75) | 138 922 | 138 922 |
| Page publique · Image (octets, p75) | 719 483 | 307 951 |
| Page publique · Other (octets, p75) | 886 | 1 659 |
| Page publique · Script (octets, p75) | 174 411 | 175 337 |
| Page publique · Stylesheet (octets, p75) | 26 697 | 26 685 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · TTFB (ms) | 11 / 11 | 104 / 30 | 157 | 47 | 110 | 70,1 | — | — |
| Page publique · FCP (ms) | 11 / 11 | 1 000 / 808 | 1 116 | 988 | 128 | 11,5 | — | — |
| Page publique · total transféré (octets) | 11 / 11 | 1 070 233 / 658 386 | 1 071 146 | 658 386 | 412 760 | 38,5 | — | — |
| Page publique · JavaScript (octets) | 11 / 11 | 174 411 / 175 337 | 174 411 | 175 337 | -926 | -0,5 | — | — |
| Page publique · requêtes | 11 / 11 | 33 / 32 | 33 | 32 | 1 | 3 | — | — |
| Page publique · tâches longues | 11 / 11 | 3 / 2 | 3 | 3 | 0 | 0 | — | — |
| Page publique · temps bloquant (ms) | 11 / 11 | 274 / 317 | 289 | 409 | -120 | -41,5 | — | à répéter |
| Page publique · requêtes anticipées | 11 / 11 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Page publique · volume anticipé (octets) | 11 / 11 | 1 670 / 0 | 2 583 | 0 | 2 583 | 100 | — | — |
| Page publique · erreurs | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · total transféré (octets) | 11 / 11 | 2 412 426 / 2 221 066 | 3 072 754 | 2 314 850 | 757 904 | 24,7 | — | — |
| Premier média · JavaScript (octets) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · requêtes | 11 / 11 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Premier média · tâches longues | 11 / 11 | 0 / 0 | 1 | 0 | 1 | 100 | — | — |
| Premier média · temps bloquant (ms) | 11 / 11 | 0 / 0 | 60 | 0 | 60 | 100 | — | — |
| Premier média · requêtes anticipées | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · volume anticipé (octets) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · erreurs | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Page publique · délai (ms) | 1 354 – 1 585 | 1 288 – 1 587 |
| Page publique · TTFB (ms) | 60 – 157 | 20 – 47 |
| Page publique · FCP (ms) | 904 – 1 116 | 772 – 988 |
| Page publique · LCP (ms) | 904 – 1 236 | 784 – 1 208 |
| Page publique · CLS | 0,0021 – 0,0021 | 0,0021 – 0,0021 |
| Page publique · total transféré (octets) | 1 069 476 – 1 071 146 | 658 386 – 658 386 |
| Page publique · JavaScript (octets) | 174 411 – 174 411 | 175 337 – 175 337 |
| Page publique · requêtes | 33 – 33 | 32 – 32 |
| Page publique · tâches longues | 2 – 3 | 2 – 3 |
| Page publique · temps bloquant (ms) | 190 – 289 | 267 – 409 |
| Page publique · requêtes anticipées | 2 – 2 | 0 – 0 |
| Page publique · volume anticipé (octets) | 913 – 2 583 | 0 – 0 |
| Page publique · erreurs | 0 – 0 | 0 – 0 |
| Premier média · délai (ms) | 352 – 627 | 339 – 404 |
| Premier média · total transféré (octets) | 1 995 426 – 3 072 754 | 1 831 396 – 2 314 850 |
| Premier média · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Premier média · requêtes | 3 – 3 | 3 – 3 |
| Premier média · tâches longues | 0 – 1 | 0 – 0 |
| Premier média · temps bloquant (ms) | 0 – 60 | 0 – 0 |
| Premier média · requêtes anticipées | 0 – 0 | 0 – 0 |
| Premier média · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Premier média · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · ordinateur · cache vide · historique volumineux

| Parcours | Échecs / essais avant → après | Erreurs avant → après |
|---|---:|---:|
| Page publique | 1/11 → 0/11 | 0 → 0 |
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
| Page publique · délai (ms) | 10 / 11 | 1 430,5 / 1 381 | 1 467 | 1 699 | -232 | -15,8 | — | à répéter |
| Page publique · LCP (ms) | 10 / 11 | 1 184 / 1 080 | 1 336 | 1 208 | 128 | 9,6 | — | — |
| Page publique · CLS | 10 / 11 | 0,0021 / 0,0021 | 0,0021 | 0,0021 | 0 | 0 | — | — |
| Accueil direct · délai (ms) | 10 / 10 | 1 421 / 1 239 | 1 473 | 1 352 | 121 | 8,2 | — | — |
| Accueil direct · LCP (ms) | 10 / 10 | 1 496 / 1 106 | 1 540 | 1 248 | 292 | 19 | — | — |
| Accueil direct · CLS | 10 / 10 | 0,00143 / 0,00144 | 0,00143 | 0,00144 | -0,00001 | -0,7 | — | à répéter |
| Accueil → Paco · délai (ms) | 10 / 10 | 317,5 / 363,5 | 417 | 417 | 0 | 0 | — | — |
| Première réponse écrite simulée · délai (ms) | 10 / 10 | 276 / 212 | 303 | 225 | 78 | 25,7 | — | — |
| Audio simulé disponible · délai (ms) | 10 / 10 | 224,5 / 225 | 256 | 285 | -29 | -11,3 | — | — |
| Paco → Progression · délai (ms) | 10 / 10 | 191 / 118 | 360 | 128 | 232 | 64,4 | — | — |
| Progression → Accueil · délai (ms) | 10 / 10 | 126,5 / 109,5 | 138 | 126 | 12 | 8,7 | — | — |
| Retour arrière · délai (ms) | 10 / 10 | 122 / 110 | 133 | 126 | 7 | 5,3 | — | — |
| Rechargement de Progression · délai (ms) | 10 / 10 | 665,5 / 398,5 | 708 | 555 | 153 | 21,6 | — | — |
| Rechargement de Progression · LCP (ms) | 10 / 10 | 662 / 408 | 708 | 536 | 172 | 24,3 | — | — |
| Rechargement de Progression · CLS | 10 / 10 | 0,01333 / 0,01333 | 0,01333 | 0,01333 | 0 | 0 | — | — |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Page publique · élément LCP | /monmono/paco-conseil.webp × 10 | /monmono/paco-conseil.webp × 11 |
| Page publique · Document (octets, p75) | 7 928 | 7 015 |
| Page publique · Fetch (octets, p75) | 3 391 | 817 |
| Page publique · Font (octets, p75) | 138 922 | 138 922 |
| Page publique · Image (octets, p75) | 719 483 | 307 951 |
| Page publique · Other (octets, p75) | 886 | 1 658 |
| Page publique · Script (octets, p75) | 174 411 | 175 337 |
| Page publique · Stylesheet (octets, p75) | 26 697 | 26 685 |
| Accueil direct · élément LCP | /monmono/ciel.svg × 10 | /monmono/ciel.svg × 10 |
| Accueil direct · Document (octets, p75) | 33 885 | 8 048 |
| Accueil direct · Fetch (octets, p75) | 8 654 | 0 |
| Accueil direct · Font (octets, p75) | 72 080 | 72 080 |
| Accueil direct · Image (octets, p75) | 236 829 | 236 829 |
| Accueil direct · Other (octets, p75) | 886 | 886 |
| Accueil direct · Script (octets, p75) | 216 823 | 217 968 |
| Accueil direct · Stylesheet (octets, p75) | 19 479 | 19 427 |
| Rechargement de Progression · élément LCP | P × 10 | P × 10 |
| Rechargement de Progression · Document (octets, p75) | 33 994 | 7 557 |
| Rechargement de Progression · Fetch (octets, p75) | 6 913 | 3 878 |
| Rechargement de Progression · Font (octets, p75) | 2 076 | 2 076 |
| Rechargement de Progression · Image (octets, p75) | 519 | 519 |
| Rechargement de Progression · Other (octets, p75) | 518 | 518 |
| Rechargement de Progression · Script (octets, p75) | 0 | 0 |
| Rechargement de Progression · Stylesheet (octets, p75) | 0 | 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · TTFB (ms) | 10 / 11 | 122 / 26 | 190 | 61 | 129 | 67,9 | — | — |
| Page publique · FCP (ms) | 10 / 11 | 546 / 876 | 672 | 972 | -300 | -44,6 | — | à répéter |
| Page publique · total transféré (octets) | 10 / 11 | 1 071 360 / 658 385 | 1 071 718 | 658 385 | 413 333 | 38,6 | — | — |
| Page publique · JavaScript (octets) | 10 / 11 | 174 411 / 175 337 | 174 411 | 175 337 | -926 | -0,5 | — | — |
| Page publique · requêtes | 10 / 11 | 33 / 32 | 33 | 32 | 1 | 3 | — | — |
| Page publique · tâches longues | 10 / 11 | 3 / 2 | 5 | 3 | 2 | 40 | — | — |
| Page publique · temps bloquant (ms) | 10 / 11 | 264 / 177 | 408 | 379 | 29 | 7,1 | — | — |
| Page publique · requêtes anticipées | 10 / 11 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Page publique · volume anticipé (octets) | 10 / 11 | 2 216 / 0 | 2 574 | 0 | 2 574 | 100 | — | — |
| Page publique · erreurs | 10 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil direct · TTFB (ms) | 10 / 10 | 151 / 122 | 275 | 215 | 60 | 21,8 | — | — |
| Accueil direct · FCP (ms) | 10 / 10 | 658 / 650 | 784 | 692 | 92 | 11,7 | — | — |
| Accueil direct · total transféré (octets) | 10 / 10 | 587 555,5 / 555 238 | 588 636 | 555 238 | 33 398 | 5,7 | — | — |
| Accueil direct · JavaScript (octets) | 10 / 10 | 216 823 / 217 968 | 216 823 | 217 968 | -1 145 | -0,5 | — | — |
| Accueil direct · requêtes | 10 / 10 | 34 / 24 | 34 | 24 | 10 | 29,4 | — | — |
| Accueil direct · tâches longues | 10 / 10 | 2,5 / 2 | 3 | 3 | 0 | 0 | — | — |
| Accueil direct · temps bloquant (ms) | 10 / 10 | 163 / 252,5 | 253 | 300 | -47 | -18,6 | — | — |
| Accueil direct · requêtes anticipées | 10 / 10 | 9 / 0 | 9 | 0 | 9 | 100 | — | — |
| Accueil direct · volume anticipé (octets) | 10 / 10 | 6 270,5 / 0 | 7 351 | 0 | 7 351 | 100 | — | — |
| Accueil direct · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · total transféré (octets) | 10 / 10 | 37 783 / 50 708,5 | 37 785 | 52 036 | -14 251 | -37,7 | — | — |
| Accueil → Paco · JavaScript (octets) | 10 / 10 | 28 484 / 39 268 | 28 484 | 39 268 | -10 784 | -37,9 | — | — |
| Accueil → Paco · requêtes | 10 / 10 | 11 / 16 | 11 | 16 | -5 | -45,5 | — | — |
| Accueil → Paco · tâches longues | 10 / 10 | 0,5 / 0 | 2 | 1 | 1 | 50 | — | — |
| Accueil → Paco · temps bloquant (ms) | 10 / 10 | 1,5 / 0 | 26 | 18 | 8 | 30,8 | — | — |
| Accueil → Paco · requêtes anticipées | 10 / 10 | 0 / 2 | 0 | 2 | -2 | — | — | — |
| Accueil → Paco · volume anticipé (octets) | 10 / 10 | 0 / 925 | 0 | 925 | -925 | — | — | — |
| Accueil → Paco · erreurs | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Première réponse écrite simulée · total transféré (octets) | 10 / 10 | 4 501 / 3 818 | 4 501 | 3 818 | 683 | 15,2 | — | — |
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
| Paco → Progression · total transféré (octets) | 10 / 10 | 14 637 / 1 821 | 16 094 | 1 821 | 14 273 | 88,7 | — | — |
| Paco → Progression · JavaScript (octets) | 10 / 10 | 10 443 / 0 | 10 443 | 0 | 10 443 | 100 | — | — |
| Paco → Progression · requêtes | 10 / 10 | 6 / 2 | 6 | 2 | 4 | 66,7 | — | — |
| Paco → Progression · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · requêtes anticipées | 10 / 10 | 1 / 0 | 1 | 0 | 1 | 100 | — | — |
| Paco → Progression · volume anticipé (octets) | 10 / 10 | 1 701 / 0 | 1 703 | 0 | 1 703 | 100 | — | — |
| Paco → Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · total transféré (octets) | 10 / 10 | 3 808 / 2 487,5 | 3 809 | 3 087 | 722 | 19 | — | — |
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
| Rechargement de Progression · TTFB (ms) | 10 / 10 | 25,5 / 41 | 40 | 53 | -13 | -32,5 | — | — |
| Rechargement de Progression · FCP (ms) | 10 / 10 | 160 / 196 | 192 | 200 | -8 | -4,2 | — | — |
| Rechargement de Progression · total transféré (octets) | 10 / 10 | 41 492,5 / 13 827,5 | 44 020 | 14 548 | 29 472 | 67 | — | — |
| Rechargement de Progression · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · requêtes | 10 / 10 | 30 / 25 | 30 | 25 | 5 | 16,7 | — | — |
| Rechargement de Progression · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · requêtes anticipées | 10 / 10 | 7 / 2 | 7 | 2 | 5 | 71,4 | — | — |
| Rechargement de Progression · volume anticipé (octets) | 10 / 10 | 3 082,5 / 1 854,5 | 5 610 | 2 575 | 3 035 | 54,1 | — | — |
| Rechargement de Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Page publique · délai (ms) | 1 371 – 1 467 | 1 289 – 1 699 |
| Page publique · TTFB (ms) | 80 – 190 | 17 – 61 |
| Page publique · FCP (ms) | 444 – 672 | 812 – 972 |
| Page publique · LCP (ms) | 1 088 – 1 336 | 840 – 1 208 |
| Page publique · CLS | 0,0021 – 0,0021 | 0,0021 – 0,0021 |
| Page publique · total transféré (octets) | 1 070 555 – 1 071 718 | 658 385 – 658 385 |
| Page publique · JavaScript (octets) | 174 411 – 174 411 | 175 337 – 175 337 |
| Page publique · requêtes | 33 – 33 | 32 – 32 |
| Page publique · tâches longues | 3 – 5 | 1 – 3 |
| Page publique · temps bloquant (ms) | 227 – 408 | 132 – 379 |
| Page publique · requêtes anticipées | 2 – 2 | 0 – 0 |
| Page publique · volume anticipé (octets) | 1 411 – 2 574 | 0 – 0 |
| Page publique · erreurs | 0 – 0 | 0 – 0 |
| Accueil direct · délai (ms) | 1 261 – 1 473 | 1 066 – 1 352 |
| Accueil direct · TTFB (ms) | 95 – 275 | 87 – 215 |
| Accueil direct · FCP (ms) | 536 – 784 | 568 – 692 |
| Accueil direct · LCP (ms) | 1 296 – 1 540 | 940 – 1 248 |
| Accueil direct · CLS | 0,00143 – 0,00143 | 0,00144 – 0,00144 |
| Accueil direct · total transféré (octets) | 586 319 – 588 636 | 555 238 – 555 238 |
| Accueil direct · JavaScript (octets) | 216 823 – 216 823 | 217 968 – 217 968 |
| Accueil direct · requêtes | 34 – 34 | 24 – 24 |
| Accueil direct · tâches longues | 2 – 3 | 2 – 3 |
| Accueil direct · temps bloquant (ms) | 145 – 253 | 141 – 300 |
| Accueil direct · requêtes anticipées | 9 – 9 | 0 – 0 |
| Accueil direct · volume anticipé (octets) | 5 034 – 7 351 | 0 – 0 |
| Accueil direct · erreurs | 0 – 0 | 0 – 0 |
| Accueil → Paco · délai (ms) | 297 – 417 | 299 – 417 |
| Accueil → Paco · total transféré (octets) | 37 778 – 37 785 | 49 906 – 52 036 |
| Accueil → Paco · JavaScript (octets) | 28 484 – 28 484 | 39 268 – 39 268 |
| Accueil → Paco · requêtes | 11 – 11 | 16 – 16 |
| Accueil → Paco · tâches longues | 0 – 2 | 0 – 1 |
| Accueil → Paco · temps bloquant (ms) | 0 – 26 | 0 – 18 |
| Accueil → Paco · requêtes anticipées | 0 – 0 | 2 – 2 |
| Accueil → Paco · volume anticipé (octets) | 0 – 0 | 925 – 925 |
| Accueil → Paco · erreurs | 2 – 2 | 0 – 0 |
| Première réponse écrite simulée · délai (ms) | 228 – 303 | 199 – 225 |
| Première réponse écrite simulée · total transféré (octets) | 4 496 – 4 501 | 3 818 – 3 818 |
| Première réponse écrite simulée · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · requêtes | 5 – 5 | 3 – 3 |
| Première réponse écrite simulée · tâches longues | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · requêtes anticipées | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · erreurs | 2 – 2 | 0 – 0 |
| Audio simulé disponible · délai (ms) | 211 – 256 | 207 – 285 |
| Audio simulé disponible · total transféré (octets) | 518 – 518 | 518 – 518 |
| Audio simulé disponible · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes | 1 – 1 | 1 – 1 |
| Audio simulé disponible · tâches longues | 0 – 0 | 0 – 0 |
| Audio simulé disponible · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes anticipées | 0 – 0 | 0 – 0 |
| Audio simulé disponible · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · erreurs | 0 – 0 | 0 – 0 |
| Paco → Progression · délai (ms) | 172 – 360 | 101 – 128 |
| Paco → Progression · total transféré (octets) | 13 970 – 16 094 | 1 821 – 1 821 |
| Paco → Progression · JavaScript (octets) | 10 443 – 10 443 | 0 – 0 |
| Paco → Progression · requêtes | 6 – 6 | 2 – 2 |
| Paco → Progression · tâches longues | 0 – 0 | 0 – 0 |
| Paco → Progression · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Paco → Progression · requêtes anticipées | 1 – 1 | 0 – 0 |
| Paco → Progression · volume anticipé (octets) | 391 – 1 703 | 0 – 0 |
| Paco → Progression · erreurs | 0 – 0 | 0 – 0 |
| Progression → Accueil · délai (ms) | 121 – 138 | 95 – 126 |
| Progression → Accueil · total transféré (octets) | 1 821 – 3 809 | 1 821 – 3 087 |
| Progression → Accueil · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes | 3 – 3 | 3 – 3 |
| Progression → Accueil · tâches longues | 0 – 0 | 0 – 0 |
| Progression → Accueil · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes anticipées | 0 – 0 | 0 – 0 |
| Progression → Accueil · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · erreurs | 0 – 0 | 0 – 0 |
| Retour arrière · délai (ms) | 113 – 133 | 96 – 126 |
| Retour arrière · total transféré (octets) | 1 821 – 1 821 | 1 821 – 1 821 |
| Retour arrière · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes | 2 – 2 | 2 – 2 |
| Retour arrière · tâches longues | 0 – 0 | 0 – 0 |
| Retour arrière · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes anticipées | 0 – 0 | 0 – 0 |
| Retour arrière · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · erreurs | 0 – 0 | 0 – 0 |
| Rechargement de Progression · délai (ms) | 618 – 708 | 363 – 555 |
| Rechargement de Progression · TTFB (ms) | 23 – 40 | 24 – 53 |
| Rechargement de Progression · FCP (ms) | 116 – 192 | 160 – 200 |
| Rechargement de Progression · LCP (ms) | 612 – 708 | 364 – 536 |
| Rechargement de Progression · CLS | 0,01333 – 0,01333 | 0,01333 – 0,01333 |
| Rechargement de Progression · total transféré (octets) | 40 825 – 44 020 | 12 476 – 14 548 |
| Rechargement de Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Rechargement de Progression · requêtes | 30 – 30 | 25 – 25 |
| Rechargement de Progression · tâches longues | 0 – 0 | 0 – 0 |
| Rechargement de Progression · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Rechargement de Progression · requêtes anticipées | 7 – 7 | 2 – 2 |
| Rechargement de Progression · volume anticipé (octets) | 2 415 – 5 610 | 503 – 2 575 |
| Rechargement de Progression · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · ordinateur · cache chaud · compte neuf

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
| Accueil direct · délai (ms) | 10 / 10 | 541 / 473 | 570 | 529 | 41 | 7,2 | — | — |
| Accueil direct · LCP (ms) | 10 / 10 | 562 / 476 | 584 | 540 | 44 | 7,5 | — | — |
| Accueil direct · CLS | 10 / 10 | 0,00221 / 0,00221 | 0,00221 | 0,00221 | 0 | 0 | — | — |
| Accueil → Paco · délai (ms) | 10 / 10 | 208 / 174 | 272 | 311 | -39 | -14,3 | — | — |
| Première réponse écrite simulée · délai (ms) | 10 / 10 | 184 / 191,5 | 194 | 203 | -9 | -4,6 | — | — |
| Audio simulé disponible · délai (ms) | 10 / 10 | 201,5 / 189 | 212 | 245 | -33 | -15,6 | — | — |
| Paco → Progression · délai (ms) | 10 / 10 | 142,5 / 97 | 146 | 112 | 34 | 23,3 | — | — |
| Progression → Accueil · délai (ms) | 10 / 10 | 144 / 113 | 156 | 120 | 36 | 23,1 | — | — |
| Retour arrière · délai (ms) | 10 / 10 | 124,5 / 134,5 | 129 | 155 | -26 | -20,2 | — | — |
| Rechargement de Progression · délai (ms) | 10 / 10 | 316,5 / 333 | 605 | 434 | 171 | 28,3 | — | — |
| Rechargement de Progression · LCP (ms) | 10 / 10 | 296 / 314 | 556 | 416 | 140 | 25,2 | — | — |
| Rechargement de Progression · CLS | 10 / 10 | 0,00012 / 0,00012 | 0,00012 | 0,00012 | 0 | 0 | — | — |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Accueil direct · élément LCP | /monmono/ciel.svg × 10 | /monmono/ciel.svg × 10 |
| Accueil direct · Document (octets, p75) | 5 937 | 6 266 |
| Accueil direct · Fetch (octets, p75) | 8 080 | 0 |
| Accueil direct · Font (octets, p75) | 2 076 | 2 076 |
| Accueil direct · Image (octets, p75) | 1 557 | 1 557 |
| Accueil direct · Other (octets, p75) | 518 | 518 |
| Accueil direct · Script (octets, p75) | 0 | 0 |
| Accueil direct · Stylesheet (octets, p75) | 0 | 0 |
| Rechargement de Progression · élément LCP | P × 10 | P × 10 |
| Rechargement de Progression · Document (octets, p75) | 6 045 | 6 058 |
| Rechargement de Progression · Fetch (octets, p75) | 6 777 | 3 405 |
| Rechargement de Progression · Font (octets, p75) | 2 076 | 2 076 |
| Rechargement de Progression · Image (octets, p75) | 519 | 519 |
| Rechargement de Progression · Other (octets, p75) | 518 | 518 |
| Rechargement de Progression · Script (octets, p75) | 0 | 0 |
| Rechargement de Progression · Stylesheet (octets, p75) | 0 | 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Accueil direct · TTFB (ms) | 10 / 10 | 35 / 27,5 | 56 | 50 | 6 | 10,7 | — | — |
| Accueil direct · FCP (ms) | 10 / 10 | 156 / 162 | 208 | 196 | 12 | 5,8 | — | — |
| Accueil direct · total transféré (octets) | 10 / 10 | 16 414,5 / 10 417 | 18 168 | 10 417 | 7 751 | 42,7 | — | — |
| Accueil direct · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil direct · requêtes | 10 / 10 | 33 / 24 | 34 | 24 | 10 | 29,4 | — | — |
| Accueil direct · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil direct · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil direct · requêtes anticipées | 10 / 10 | 8 / 0 | 8 | 0 | 8 | 100 | — | — |
| Accueil direct · volume anticipé (octets) | 10 / 10 | 5 497,5 / 0 | 7 251 | 0 | 7 251 | 100 | — | — |
| Accueil direct · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · total transféré (octets) | 10 / 10 | 5 521 / 8 083 | 5 522 | 8 472 | -2 950 | -53,4 | — | — |
| Accueil → Paco · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · requêtes | 10 / 10 | 11 / 16 | 11 | 16 | -5 | -45,5 | — | — |
| Accueil → Paco · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · requêtes anticipées | 10 / 10 | 0 / 2 | 0 | 2 | -2 | — | — | — |
| Accueil → Paco · volume anticipé (octets) | 10 / 10 | 0 / 925 | 0 | 1 121 | -1 121 | — | — | — |
| Accueil → Paco · erreurs | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Première réponse écrite simulée · total transféré (octets) | 10 / 10 | 2 860 / 2 656 | 2 865 | 2 656 | 209 | 7,3 | — | — |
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
| Audio simulé disponible · erreurs | 10 / 10 | 0 / 0 | 1 | 0 | 1 | 100 | — | — |
| Paco → Progression · total transféré (octets) | 10 / 10 | 1 617,5 / 1 347 | 3 473 | 1 347 | 2 126 | 61,2 | — | — |
| Paco → Progression · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · requêtes | 10 / 10 | 5 / 2 | 5 | 2 | 3 | 60 | — | — |
| Paco → Progression · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · requêtes anticipées | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · volume anticipé (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · total transféré (octets) | 10 / 10 | 2 616,5 / 2 389,5 | 3 335 | 2 619 | 716 | 21,5 | — | — |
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
| Rechargement de Progression · TTFB (ms) | 10 / 10 | 23 / 28,5 | 26 | 31 | -5 | -19,2 | — | — |
| Rechargement de Progression · FCP (ms) | 10 / 10 | 112 / 152 | 132 | 164 | -32 | -24,2 | — | — |
| Rechargement de Progression · total transféré (octets) | 10 / 10 | 13 229 / 11 667 | 15 935 | 12 576 | 3 359 | 21,1 | — | — |
| Rechargement de Progression · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · requêtes | 10 / 10 | 30 / 25 | 30 | 25 | 5 | 16,7 | — | — |
| Rechargement de Progression · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · requêtes anticipées | 10 / 10 | 7 / 2 | 7 | 2 | 5 | 71,4 | — | — |
| Rechargement de Progression · volume anticipé (octets) | 10 / 10 | 3 242 / 1 667 | 5 948 | 2 576 | 3 372 | 56,7 | — | — |
| Rechargement de Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Accueil direct · délai (ms) | 359 – 570 | 434 – 529 |
| Accueil direct · TTFB (ms) | 20 – 56 | 18 – 50 |
| Accueil direct · FCP (ms) | 120 – 208 | 120 – 196 |
| Accueil direct · LCP (ms) | 376 – 584 | 428 – 540 |
| Accueil direct · CLS | 0,00221 – 0,00221 | 0,00221 – 0,00221 |
| Accueil direct · total transféré (octets) | 14 546 – 18 168 | 10 417 – 10 417 |
| Accueil direct · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Accueil direct · requêtes | 33 – 34 | 24 – 24 |
| Accueil direct · tâches longues | 0 – 0 | 0 – 0 |
| Accueil direct · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Accueil direct · requêtes anticipées | 8 – 8 | 0 – 0 |
| Accueil direct · volume anticipé (octets) | 3 523 – 7 251 | 0 – 0 |
| Accueil direct · erreurs | 0 – 0 | 0 – 0 |
| Accueil → Paco · délai (ms) | 194 – 272 | 161 – 311 |
| Accueil → Paco · total transféré (octets) | 5 518 – 5 522 | 6 943 – 8 472 |
| Accueil → Paco · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Accueil → Paco · requêtes | 11 – 11 | 16 – 16 |
| Accueil → Paco · tâches longues | 0 – 0 | 0 – 0 |
| Accueil → Paco · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Accueil → Paco · requêtes anticipées | 0 – 0 | 2 – 2 |
| Accueil → Paco · volume anticipé (octets) | 0 – 0 | 919 – 1 121 |
| Accueil → Paco · erreurs | 2 – 2 | 0 – 0 |
| Première réponse écrite simulée · délai (ms) | 180 – 194 | 179 – 203 |
| Première réponse écrite simulée · total transféré (octets) | 2 762 – 2 865 | 2 656 – 2 656 |
| Première réponse écrite simulée · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · requêtes | 5 – 5 | 3 – 3 |
| Première réponse écrite simulée · tâches longues | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · requêtes anticipées | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · erreurs | 0 – 2 | 0 – 0 |
| Audio simulé disponible · délai (ms) | 196 – 212 | 178 – 245 |
| Audio simulé disponible · total transféré (octets) | 518 – 518 | 518 – 518 |
| Audio simulé disponible · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes | 1 – 1 | 1 – 1 |
| Audio simulé disponible · tâches longues | 0 – 0 | 0 – 0 |
| Audio simulé disponible · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes anticipées | 0 – 0 | 0 – 0 |
| Audio simulé disponible · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · erreurs | 0 – 1 | 0 – 0 |
| Paco → Progression · délai (ms) | 125 – 146 | 92 – 112 |
| Paco → Progression · total transféré (octets) | 1 347 – 3 473 | 1 347 – 1 347 |
| Paco → Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Paco → Progression · requêtes | 5 – 5 | 2 – 2 |
| Paco → Progression · tâches longues | 0 – 0 | 0 – 0 |
| Paco → Progression · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Paco → Progression · requêtes anticipées | 0 – 0 | 0 – 0 |
| Paco → Progression · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Paco → Progression · erreurs | 0 – 0 | 0 – 0 |
| Progression → Accueil · délai (ms) | 126 – 156 | 110 – 120 |
| Progression → Accueil · total transféré (octets) | 1 347 – 3 335 | 1 347 – 2 619 |
| Progression → Accueil · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes | 3 – 3 | 3 – 3 |
| Progression → Accueil · tâches longues | 0 – 0 | 0 – 0 |
| Progression → Accueil · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes anticipées | 0 – 0 | 0 – 0 |
| Progression → Accueil · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · erreurs | 0 – 0 | 0 – 0 |
| Retour arrière · délai (ms) | 109 – 129 | 109 – 155 |
| Retour arrière · total transféré (octets) | 1 347 – 1 347 | 1 347 – 1 347 |
| Retour arrière · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes | 2 – 2 | 2 – 2 |
| Retour arrière · tâches longues | 0 – 0 | 0 – 0 |
| Retour arrière · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes anticipées | 0 – 0 | 0 – 0 |
| Retour arrière · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · erreurs | 0 – 0 | 0 – 0 |
| Rechargement de Progression · délai (ms) | 293 – 605 | 270 – 434 |
| Rechargement de Progression · TTFB (ms) | 19 – 26 | 23 – 31 |
| Rechargement de Progression · FCP (ms) | 108 – 132 | 140 – 164 |
| Rechargement de Progression · LCP (ms) | 280 – 556 | 248 – 416 |
| Rechargement de Progression · CLS | 0,00012 – 0,00012 | 0,00012 – 0,00012 |
| Rechargement de Progression · total transféré (octets) | 12 749 – 15 935 | 11 262 – 12 576 |
| Rechargement de Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Rechargement de Progression · requêtes | 30 – 30 | 25 – 25 |
| Rechargement de Progression · tâches longues | 0 – 0 | 0 – 0 |
| Rechargement de Progression · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Rechargement de Progression · requêtes anticipées | 7 – 7 | 2 – 2 |
| Rechargement de Progression · volume anticipé (octets) | 2 762 – 5 948 | 1 262 – 2 576 |
| Rechargement de Progression · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · ordinateur · cache chaud · invité

| Parcours | Échecs / essais avant → après | Erreurs avant → après |
|---|---:|---:|
| Page publique | 0/11 → 0/11 | 0 → 0 |
| Premier média | 0/11 → 0/11 | 0 → 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · délai (ms) | 11 / 11 | 342 / 301 | 443 | 312 | 131 | 29,6 | — | — |
| Page publique · LCP (ms) | 11 / 11 | 260 / 216 | 288 | 244 | 44 | 15,3 | — | — |
| Page publique · CLS | 11 / 11 | 0,0021 / 0,0021 | 0,0021 | 0,0021 | 0 | 0 | — | — |
| Premier média · délai (ms) | 11 / 11 | 242 / 211 | 307 | 212 | 95 | 30,9 | — | — |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Page publique · élément LCP | /monmono/paco-conseil.webp × 11 | /monmono/paco-conseil.webp × 11 |
| Page publique · Document (octets, p75) | 7 347 | 626 |
| Page publique · Fetch (octets, p75) | 3 400 | 817 |
| Page publique · Font (octets, p75) | 2 596 | 2 596 |
| Page publique · Image (octets, p75) | 4 673 | 3 114 |
| Page publique · Other (octets, p75) | 518 | 1 291 |
| Page publique · Script (octets, p75) | 0 | 0 |
| Page publique · Stylesheet (octets, p75) | 0 | 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · TTFB (ms) | 11 / 11 | 23 / 7 | 39 | 12 | 27 | 69,2 | — | — |
| Page publique · FCP (ms) | 11 / 11 | 260 / 216 | 288 | 244 | 44 | 15,3 | — | — |
| Page publique · total transféré (octets) | 11 / 11 | 17 810 / 8 444 | 18 534 | 8 444 | 10 090 | 54,4 | — | — |
| Page publique · JavaScript (octets) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Page publique · requêtes | 11 / 11 | 33 / 32 | 33 | 32 | 1 | 3 | — | — |
| Page publique · tâches longues | 11 / 11 | 0 / 0 | 1 | 1 | 0 | 0 | — | — |
| Page publique · temps bloquant (ms) | 11 / 11 | 0 / 0 | 19 | 7 | 12 | 63,2 | — | — |
| Page publique · requêtes anticipées | 11 / 11 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Page publique · volume anticipé (octets) | 11 / 11 | 1 859 / 0 | 2 583 | 0 | 2 583 | 100 | — | — |
| Page publique · erreurs | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · total transféré (octets) | 11 / 11 | 1 062 670 / 1 231 670 | 1 415 170 | 1 297 670 | 117 500 | 8,3 | — | — |
| Premier média · JavaScript (octets) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · requêtes | 11 / 11 | 3 / 3 | 3 | 3 | 0 | 0 | — | — |
| Premier média · tâches longues | 11 / 11 | 0 / 0 | 1 | 0 | 1 | 100 | — | — |
| Premier média · temps bloquant (ms) | 11 / 11 | 0 / 0 | 15 | 0 | 15 | 100 | — | — |
| Premier média · requêtes anticipées | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · volume anticipé (octets) | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Premier média · erreurs | 11 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Page publique · délai (ms) | 304 – 443 | 248 – 312 |
| Page publique · TTFB (ms) | 20 – 39 | 7 – 12 |
| Page publique · FCP (ms) | 228 – 288 | 208 – 244 |
| Page publique · LCP (ms) | 228 – 288 | 208 – 244 |
| Page publique · CLS | 0,0021 – 0,0021 | 0 – 0,0021 |
| Page publique · total transféré (octets) | 16 864 – 18 534 | 8 444 – 8 444 |
| Page publique · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Page publique · requêtes | 33 – 33 | 32 – 32 |
| Page publique · tâches longues | 0 – 1 | 0 – 1 |
| Page publique · temps bloquant (ms) | 0 – 19 | 0 – 7 |
| Page publique · requêtes anticipées | 2 – 2 | 0 – 0 |
| Page publique · volume anticipé (octets) | 913 – 2 583 | 0 – 0 |
| Page publique · erreurs | 0 – 0 | 0 – 0 |
| Premier média · délai (ms) | 211 – 307 | 205 – 212 |
| Premier média · total transféré (octets) | 758 454 – 1 415 170 | 1 045 550 – 1 297 670 |
| Premier média · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Premier média · requêtes | 3 – 3 | 3 – 3 |
| Premier média · tâches longues | 0 – 1 | 0 – 0 |
| Premier média · temps bloquant (ms) | 0 – 15 | 0 – 0 |
| Premier média · requêtes anticipées | 0 – 0 | 0 – 0 |
| Premier média · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Premier média · erreurs | 0 – 0 | 0 – 0 |

</details>

## local · ordinateur · cache chaud · historique volumineux

| Parcours | Échecs / essais avant → après | Erreurs avant → après |
|---|---:|---:|
| Page publique | 1/11 → 0/11 | 0 → 0 |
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
| Page publique · délai (ms) | 10 / 11 | 546,5 / 436 | 665 | 457 | 208 | 31,3 | — | — |
| Page publique · LCP (ms) | 10 / 11 | 374 / 284 | 588 | 328 | 260 | 44,2 | — | — |
| Page publique · CLS | 10 / 11 | 0,0021 / 0,00136 | 0,0021 | 0,0021 | 0 | 0 | — | — |
| Accueil direct · délai (ms) | 10 / 10 | 546 / 454 | 619 | 495 | 124 | 20 | — | — |
| Accueil direct · LCP (ms) | 10 / 10 | 586 / 456 | 612 | 484 | 128 | 20,9 | — | — |
| Accueil direct · CLS | 10 / 10 | 0,00143 / 0,00144 | 0,00143 | 0,00144 | -0,00001 | -0,7 | — | à répéter |
| Accueil → Paco · délai (ms) | 10 / 10 | 254,5 / 231,5 | 277 | 277 | 0 | 0 | — | — |
| Première réponse écrite simulée · délai (ms) | 10 / 10 | 212,5 / 195 | 245 | 198 | 47 | 19,2 | — | — |
| Audio simulé disponible · délai (ms) | 10 / 10 | 228 / 203,5 | 272 | 227 | 45 | 16,5 | — | — |
| Paco → Progression · délai (ms) | 10 / 10 | 171,5 / 113 | 181 | 129 | 52 | 28,7 | — | — |
| Progression → Accueil · délai (ms) | 10 / 10 | 123,5 / 107 | 162 | 129 | 33 | 20,4 | — | — |
| Retour arrière · délai (ms) | 10 / 10 | 143,5 / 127,5 | 210 | 144 | 66 | 31,4 | — | — |
| Rechargement de Progression · délai (ms) | 10 / 10 | 552,5 / 316,5 | 574 | 388 | 186 | 32,4 | — | — |
| Rechargement de Progression · LCP (ms) | 10 / 10 | 552 / 312 | 568 | 364 | 204 | 35,9 | — | — |
| Rechargement de Progression · CLS | 10 / 10 | 0,01333 / 0,01333 | 0,01333 | 0,01333 | 0 | 0 | — | — |

<details><summary>Autres métriques et dispersion</summary>

| Chargement | Avant | Après |
|---|---:|---:|
| Page publique · élément LCP | /monmono/paco-conseil.webp × 10 | /monmono/paco-conseil.webp × 11 |
| Page publique · Document (octets, p75) | 7 928 | 626 |
| Page publique · Fetch (octets, p75) | 3 391 | 817 |
| Page publique · Font (octets, p75) | 2 596 | 2 596 |
| Page publique · Image (octets, p75) | 4 673 | 3 114 |
| Page publique · Other (octets, p75) | 518 | 1 290 |
| Page publique · Script (octets, p75) | 0 | 0 |
| Page publique · Stylesheet (octets, p75) | 0 | 0 |
| Accueil direct · élément LCP | /monmono/ciel.svg × 10 | /monmono/ciel.svg × 10 |
| Accueil direct · Document (octets, p75) | 33 885 | 8 048 |
| Accueil direct · Fetch (octets, p75) | 7 306 | 0 |
| Accueil direct · Font (octets, p75) | 2 076 | 2 076 |
| Accueil direct · Image (octets, p75) | 1 557 | 1 557 |
| Accueil direct · Other (octets, p75) | 518 | 518 |
| Accueil direct · Script (octets, p75) | 0 | 0 |
| Accueil direct · Stylesheet (octets, p75) | 0 | 0 |
| Rechargement de Progression · élément LCP | P × 10 | P × 10 |
| Rechargement de Progression · Document (octets, p75) | 33 994 | 7 557 |
| Rechargement de Progression · Fetch (octets, p75) | 8 026 | 3 879 |
| Rechargement de Progression · Font (octets, p75) | 2 076 | 2 076 |
| Rechargement de Progression · Image (octets, p75) | 519 | 519 |
| Rechargement de Progression · Other (octets, p75) | 518 | 518 |
| Rechargement de Progression · Script (octets, p75) | 0 | 0 |
| Rechargement de Progression · Stylesheet (octets, p75) | 0 | 0 |

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Page publique · TTFB (ms) | 10 / 11 | 23,5 / 9 | 31 | 13 | 18 | 58,1 | — | — |
| Page publique · FCP (ms) | 10 / 11 | 332 / 284 | 360 | 328 | 32 | 8,9 | — | — |
| Page publique · total transféré (octets) | 10 / 11 | 18 386 / 8 443 | 19 106 | 8 443 | 10 663 | 55,8 | — | — |
| Page publique · JavaScript (octets) | 10 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Page publique · requêtes | 10 / 11 | 33 / 32 | 33 | 32 | 1 | 3 | — | — |
| Page publique · tâches longues | 10 / 11 | 1 / 0 | 2 | 1 | 1 | 50 | — | — |
| Page publique · temps bloquant (ms) | 10 / 11 | 26,5 / 0 | 46 | 11 | 35 | 76,1 | — | — |
| Page publique · requêtes anticipées | 10 / 11 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Page publique · volume anticipé (octets) | 10 / 11 | 1 854 / 0 | 2 574 | 0 | 2 574 | 100 | — | — |
| Page publique · erreurs | 10 / 11 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil direct · TTFB (ms) | 10 / 10 | 26,5 / 23 | 35 | 33 | 2 | 5,7 | — | — |
| Accueil direct · FCP (ms) | 10 / 10 | 110 / 126 | 176 | 180 | -4 | -2,3 | — | — |
| Accueil direct · total transféré (octets) | 10 / 10 | 44 411,5 / 12 199 | 45 342 | 12 199 | 33 143 | 73,1 | — | — |
| Accueil direct · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil direct · requêtes | 10 / 10 | 34 / 24 | 34 | 24 | 10 | 29,4 | — | — |
| Accueil direct · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil direct · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil direct · requêtes anticipées | 10 / 10 | 9 / 0 | 9 | 0 | 9 | 100 | — | — |
| Accueil direct · volume anticipé (octets) | 10 / 10 | 5 072,5 / 0 | 6 003 | 0 | 6 003 | 100 | — | — |
| Accueil direct · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · total transféré (octets) | 10 / 10 | 5 659 / 8 567 | 6 683 | 9 835 | -3 152 | -47,2 | — | — |
| Accueil → Paco · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · requêtes | 10 / 10 | 11 / 16 | 11 | 16 | -5 | -45,5 | — | — |
| Accueil → Paco · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Accueil → Paco · requêtes anticipées | 10 / 10 | 0 / 2 | 0 | 2 | -2 | — | — | — |
| Accueil → Paco · volume anticipé (octets) | 10 / 10 | 0 / 925 | 0 | 1 844 | -1 844 | — | — | — |
| Accueil → Paco · erreurs | 10 / 10 | 2 / 0 | 2 | 0 | 2 | 100 | — | — |
| Première réponse écrite simulée · total transféré (octets) | 10 / 10 | 4 501 / 3 818 | 4 501 | 3 818 | 683 | 15,2 | — | — |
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
| Paco → Progression · total transféré (octets) | 10 / 10 | 3 755 / 1 821 | 3 949 | 1 821 | 2 128 | 53,9 | — | — |
| Paco → Progression · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · requêtes | 10 / 10 | 6 / 2 | 6 | 2 | 4 | 66,7 | — | — |
| Paco → Progression · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Paco → Progression · requêtes anticipées | 10 / 10 | 1 / 0 | 1 | 0 | 1 | 100 | — | — |
| Paco → Progression · volume anticipé (octets) | 10 / 10 | 0 / 0 | 1 700 | 0 | 1 700 | 100 | — | — |
| Paco → Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Progression → Accueil · total transféré (octets) | 10 / 10 | 3 807,5 / 2 488 | 3 808 | 3 808 | 0 | 0 | — | — |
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
| Rechargement de Progression · TTFB (ms) | 10 / 10 | 27 / 28,5 | 31 | 43 | -12 | -38,7 | — | — |
| Rechargement de Progression · FCP (ms) | 10 / 10 | 126 / 126 | 128 | 236 | -108 | -84,4 | — | à répéter |
| Rechargement de Progression · total transféré (octets) | 10 / 10 | 43 245,5 / 13 512,5 | 45 133 | 14 549 | 30 584 | 67,8 | — | — |
| Rechargement de Progression · JavaScript (octets) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · requêtes | 10 / 10 | 30 / 25 | 30 | 25 | 5 | 16,7 | — | — |
| Rechargement de Progression · tâches longues | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · temps bloquant (ms) | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |
| Rechargement de Progression · requêtes anticipées | 10 / 10 | 7 / 2 | 7 | 2 | 5 | 71,4 | — | — |
| Rechargement de Progression · volume anticipé (octets) | 10 / 10 | 4 835,5 / 1 539,5 | 6 723 | 2 576 | 4 147 | 61,7 | — | — |
| Rechargement de Progression · erreurs | 10 / 10 | 0 / 0 | 0 | 0 | 0 | — | — | — |

| Parcours et métrique | p25 – p75 avant | p25 – p75 après |
|---|---:|---:|
| Page publique · délai (ms) | 392 – 665 | 365 – 457 |
| Page publique · TTFB (ms) | 22 – 31 | 7 – 13 |
| Page publique · FCP (ms) | 276 – 360 | 256 – 328 |
| Page publique · LCP (ms) | 328 – 588 | 256 – 328 |
| Page publique · CLS | 0,0021 – 0,0021 | 0 – 0,0021 |
| Page publique · total transféré (octets) | 17 943 – 19 106 | 8 443 – 8 443 |
| Page publique · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Page publique · requêtes | 33 – 33 | 32 – 32 |
| Page publique · tâches longues | 0 – 2 | 0 – 1 |
| Page publique · temps bloquant (ms) | 0 – 46 | 0 – 11 |
| Page publique · requêtes anticipées | 2 – 2 | 0 – 0 |
| Page publique · volume anticipé (octets) | 1 411 – 2 574 | 0 – 0 |
| Page publique · erreurs | 0 – 0 | 0 – 0 |
| Accueil direct · délai (ms) | 510 – 619 | 325 – 495 |
| Accueil direct · TTFB (ms) | 17 – 35 | 19 – 33 |
| Accueil direct · FCP (ms) | 96 – 176 | 104 – 180 |
| Accueil direct · LCP (ms) | 540 – 612 | 304 – 484 |
| Accueil direct · CLS | 0,00143 – 0,00143 | 0,00144 – 0,00144 |
| Accueil direct · total transféré (octets) | 43 565 – 45 342 | 12 199 – 12 199 |
| Accueil direct · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Accueil direct · requêtes | 34 – 34 | 24 – 24 |
| Accueil direct · tâches longues | 0 – 0 | 0 – 0 |
| Accueil direct · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Accueil direct · requêtes anticipées | 9 – 9 | 0 – 0 |
| Accueil direct · volume anticipé (octets) | 3 669 – 6 003 | 0 – 0 |
| Accueil direct · erreurs | 0 – 0 | 0 – 0 |
| Accueil → Paco · délai (ms) | 228 – 277 | 187 – 277 |
| Accueil → Paco · total transféré (octets) | 4 439 – 6 683 | 7 301 – 9 835 |
| Accueil → Paco · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Accueil → Paco · requêtes | 11 – 11 | 15 – 16 |
| Accueil → Paco · tâches longues | 0 – 0 | 0 – 0 |
| Accueil → Paco · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Accueil → Paco · requêtes anticipées | 0 – 0 | 2 – 2 |
| Accueil → Paco · volume anticipé (octets) | 0 – 0 | 925 – 1 844 |
| Accueil → Paco · erreurs | 2 – 2 | 0 – 0 |
| Première réponse écrite simulée · délai (ms) | 202 – 245 | 192 – 198 |
| Première réponse écrite simulée · total transféré (octets) | 4 496 – 4 501 | 3 818 – 3 818 |
| Première réponse écrite simulée · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · requêtes | 5 – 5 | 3 – 3 |
| Première réponse écrite simulée · tâches longues | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · requêtes anticipées | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Première réponse écrite simulée · erreurs | 2 – 2 | 0 – 0 |
| Audio simulé disponible · délai (ms) | 207 – 272 | 191 – 227 |
| Audio simulé disponible · total transféré (octets) | 518 – 518 | 518 – 518 |
| Audio simulé disponible · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes | 1 – 1 | 1 – 1 |
| Audio simulé disponible · tâches longues | 0 – 0 | 0 – 0 |
| Audio simulé disponible · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · requêtes anticipées | 0 – 0 | 0 – 0 |
| Audio simulé disponible · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Audio simulé disponible · erreurs | 0 – 0 | 0 – 0 |
| Paco → Progression · délai (ms) | 153 – 181 | 107 – 129 |
| Paco → Progression · total transféré (octets) | 1 821 – 3 949 | 1 821 – 1 821 |
| Paco → Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Paco → Progression · requêtes | 6 – 6 | 2 – 2 |
| Paco → Progression · tâches longues | 0 – 0 | 0 – 0 |
| Paco → Progression · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Paco → Progression · requêtes anticipées | 1 – 1 | 0 – 0 |
| Paco → Progression · volume anticipé (octets) | 0 – 1 700 | 0 – 0 |
| Paco → Progression · erreurs | 0 – 0 | 0 – 0 |
| Progression → Accueil · délai (ms) | 113 – 162 | 95 – 129 |
| Progression → Accueil · total transféré (octets) | 1 821 – 3 808 | 1 821 – 3 808 |
| Progression → Accueil · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes | 3 – 3 | 3 – 3 |
| Progression → Accueil · tâches longues | 0 – 0 | 0 – 0 |
| Progression → Accueil · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Progression → Accueil · requêtes anticipées | 0 – 0 | 0 – 0 |
| Progression → Accueil · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Progression → Accueil · erreurs | 0 – 0 | 0 – 0 |
| Retour arrière · délai (ms) | 112 – 210 | 110 – 144 |
| Retour arrière · total transféré (octets) | 1 821 – 1 821 | 1 821 – 1 821 |
| Retour arrière · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes | 2 – 2 | 2 – 2 |
| Retour arrière · tâches longues | 0 – 0 | 0 – 0 |
| Retour arrière · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Retour arrière · requêtes anticipées | 0 – 0 | 0 – 0 |
| Retour arrière · volume anticipé (octets) | 0 – 0 | 0 – 0 |
| Retour arrière · erreurs | 0 – 0 | 0 – 0 |
| Rechargement de Progression · délai (ms) | 528 – 574 | 274 – 388 |
| Rechargement de Progression · TTFB (ms) | 23 – 31 | 24 – 43 |
| Rechargement de Progression · FCP (ms) | 116 – 128 | 120 – 236 |
| Rechargement de Progression · LCP (ms) | 536 – 568 | 256 – 364 |
| Rechargement de Progression · CLS | 0,01333 – 0,01333 | 0,01333 – 0,01333 |
| Rechargement de Progression · total transféré (octets) | 41 487 – 45 133 | 12 883 – 14 549 |
| Rechargement de Progression · JavaScript (octets) | 0 – 0 | 0 – 0 |
| Rechargement de Progression · requêtes | 30 – 30 | 25 – 25 |
| Rechargement de Progression · tâches longues | 0 – 0 | 0 – 0 |
| Rechargement de Progression · temps bloquant (ms) | 0 – 0 | 0 – 0 |
| Rechargement de Progression · requêtes anticipées | 7 – 7 | 2 – 2 |
| Rechargement de Progression · volume anticipé (octets) | 3 077 – 6 723 | 910 – 2 576 |
| Rechargement de Progression · erreurs | 0 – 0 | 0 – 0 |

</details>
