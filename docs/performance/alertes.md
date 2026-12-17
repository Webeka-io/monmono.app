# Contrôle des alertes

Les deux séries restent séparées. Les durées sont des p75 en millisecondes et les tailles en octets. Le maximum du CLS est entre parenthèses. Les échecs incluent les étapes bloquées ou au cache non vérifiable. Les erreurs sont des signaux par essai. Les lignes du contrôle complet figurent dans [les tableaux de répétition](controle.md).

| Parcours | Mesure | Série principale avant → après | Contrôle avant → après | Dépassement du seuil |
|---|---|---:|---:|---|
| ordinateur · vide · neuf · accueil direct | temps bloquant | 247 → 359 | 208 → 339 | deux séries |
| ordinateur · vide · neuf · accueil direct | CLS | 0,00221 (0,00221) → 0,00221 (0,00222) | 0,00221 (0,00221) → 0,00221 (0,00222) | deux séries |
| ordinateur · vide · Premium · accueil direct | CLS | 0,00143 (0,00143) → 0,00144 (0,00144) | 0,00143 (0,00143) → 0,00144 (0,00144) | deux séries |
| ordinateur · vide · Premium · / | FCP | 672 → 972 | 928 → 1032 | deux séries |
| ordinateur · chaud · Premium · accueil direct | CLS | 0,00143 (0,00143) → 0,00144 (0,00144) | 0,00143 (0,00143) → 0,00144 (0,00144) | deux séries |
| mobile · vide · neuf · accueil direct | CLS | 0,00116 (0,00116) → 0,00119 (0,00119) | 0,00116 (0,00116) → 0,00119 (0,00119) | deux séries |
| mobile · vide · Premium · accueil direct | CLS | 0,0016 (0,0016) → 0,00203 (0,00203) | 0,0016 (0,0016) → 0,00203 (0,00203) | deux séries |
| mobile · vide · Premium · accueil direct | TTFB | 195 → 301 | 236 → 413 | deux séries |
| mobile · vide · Premium · / | CLS | 0,00221 (0,00221) → 0 (0,00285) | 0,00221 (0,00221) → 0 (0,00285) | deux séries |
| mobile · vide · Premium · / | FCP | 1124 → 1600 | 1016 → 1396 | deux séries |
| mobile · chaud · neuf · accueil direct | CLS | 0,00116 (0,00116) → 0,00119 (0,00119) | 0,00116 (0,00116) → 0 (0,00119) | deux séries |
| mobile · chaud · invité · / | FCP | 528 → 604 | 312 → 488 | deux séries |
| mobile · chaud · Premium · accueil direct | CLS | 0,0016 (0,0016) → 0,00203 (0,00203) | 0,0016 (0,0016) → 0 (0,00203) | deux séries |
| ordinateur · vide · neuf · Paco | délai | 349 → 450 | 324 → 364 | première seule |
| ordinateur · vide · invité · / | temps bloquant | 289 → 409 | 383 → 323 | première seule |
| ordinateur · vide · Premium · / | délai | 1467 → 1699 | 1800 → 1654 | première seule |
| ordinateur · chaud · Premium · rechargement | FCP | 128 → 236 | 172 → 172 | première seule |
| mobile · vide · neuf · précédent | délai | 238 → 303 | 257 → 274 | première seule |
| mobile · vide · neuf · accueil direct | temps bloquant | 829 → 1017 | 823 → 814 | première seule |
| mobile · vide · neuf · écrit simulé | temps bloquant | 89 → 148 | 168 → 127 | première seule |
| mobile · vide · neuf · écrit simulé | délai | 417 → 486 | 530 → 492 | première seule |
| mobile · vide · Premium · accueil direct | temps bloquant | 935 → 1106 | 993 → 740 | première seule |
| mobile · chaud · neuf · écoute simulée | délai | 422 → 508 | 451 → 408 | première seule |
| mobile · chaud · neuf · accueil direct | FCP | 284 → 360 | 284 → 292 | première seule |
| mobile · chaud · invité · / | délai | 948 → 1074 | 899 → 893 | première seule |
| mobile · chaud · Premium · accueil direct | FCP | 364 → 468 | 432 → 292 | première seule |
| ordinateur · vide · neuf · écoute simulée | délai | 243 → 220 | 223 → 296 | contrôle seul |
| ordinateur · vide · neuf · accueil direct | FCP | 784 → 764 | 656 → 772 | contrôle seul |
| ordinateur · vide · neuf · rechargement | FCP | 204 → 220 | 180 → 248 | contrôle seul |
| ordinateur · vide · neuf · rechargement | LCP | 732 → 436 | 496 → 548 | contrôle seul |
| ordinateur · vide · neuf · rechargement | délai | 749 → 460 | 519 → 595 | contrôle seul |
| ordinateur · vide · invité · vidéo | échecs | 0/11 → 0/11 | 0/10 → 1/10 | contrôle seul |
| ordinateur · vide · invité · / | CLS | 0,0021 (0,0021) → 0,0021 (0,0021) | 0,0021 (0,0021) → 0,0021 (0,00216) | contrôle seul |
| ordinateur · vide · invité · / | échecs | 0/11 → 0/11 | 0/10 → 1/10 | contrôle seul |
| ordinateur · vide · Premium · accueil direct | FCP | 784 → 692 | 604 → 720 | contrôle seul |
| ordinateur · vide · Premium · / | CLS | 0,0021 (0,00216) → 0,0021 (0,0021) | 0,0021 (0,0021) → 0,0021 (0,00216) | contrôle seul |
| ordinateur · vide · Premium · rechargement | FCP | 192 → 200 | 184 → 256 | contrôle seul |
| ordinateur · chaud · neuf · accueil direct | CLS | 0,00221 (0,00221) → 0,00221 (0,00221) | 0,00221 (0,00221) → 0,00221 (0,00228) | contrôle seul |
| ordinateur · chaud · neuf · accueil direct | FCP | 208 → 196 | 152 → 224 | contrôle seul |
| ordinateur · chaud · invité · vidéo | échecs | 0/11 → 0/11 | 0/10 → 1/10 | contrôle seul |
| ordinateur · chaud · invité · / | échecs | 0/11 → 0/11 | 0/10 → 1/10 | contrôle seul |
| ordinateur · chaud · Premium · accueil direct | FCP | 176 → 180 | 168 → 228 | contrôle seul |
| ordinateur · chaud · Premium · Paco | délai | 277 → 277 | 247 → 301 | contrôle seul |
| mobile · vide · neuf · accueil direct | TTFB | 323 → 323 | 234 → 330 | contrôle seul |
| mobile · vide · neuf · rechargement | CLS | 0,00826 (0,0083) → 0,00797 (0,00826) | 0,00797 (0,0083) → 0,0083 (0,0083) | contrôle seul |
| mobile · vide · neuf · rechargement | FCP | 396 → 396 | 364 → 664 | contrôle seul |
| mobile · vide · Premium · accueil direct | FCP | 1236 → 944 | 960 → 1244 | contrôle seul |
| mobile · chaud · Premium · / | FCP | 656 → 704 | 316 → 432 | contrôle seul |
| mobile · chaud · Premium · rechargement | FCP | 384 → 396 | 336 → 416 | contrôle seul |
