# Alertes après correction

Même protocole, séries indépendantes. Les deux premières séries utilisent le premier candidat. Les deux suivantes incluent le chargement du bilan sous Suspense et la priorité basse de la session publique. La dernière inclut aussi le rattrapage de session lors de l’hydratation et le redémarrage d’une scène figée après un replay. Chaque case donne référence → candidat, en millisecondes pour les durées, en octets pour les volumes ou en fractions pour le CLS. Les valeurs sont des p75, sauf le maximum du CLS entre parenthèses, les étapes écartées sur le nombre de tentatives et les signaux d’erreur par essai. Les hausses de plus de 10 % et de 50 ms, les hausses initiales de volume ou de JS au-delà de 10 %, tout accroissement du CLS ou du taux d’erreur déclenchent un examen. Le seuil est appliqué sur les valeurs non arrondies. Les écarts sous le seuil restent dans les [tableaux complets](final.md).

| Parcours | Mesure | Première série | Répétition | Correction | Finale | Alerte finale |
|---|---|---:|---:|---:|---:|---|
| ordinateur · vide · neuf · Paco | délai | 349 → 450 | 324 → 364 | 380 → 362 | 337 → 423 | oui, 2/4 séries |
| ordinateur · vide · invité · / | temps bloquant | 289 → 409 | 383 → 323 | 442 → 482 | 279 → 465 | oui, 2/4 séries |
| ordinateur · vide · Premium · accueil direct | temps bloquant | 253 → 300 | 324 → 283 | 154 → 354 | 264 → 339 | oui, 2/4 séries |
| ordinateur · vide · Premium · accueil direct | CLS | 0,00143 (0,00143) → 0,00144 (0,00144) | 0,00143 (0,00143) → 0,00144 (0,00144) | 0,00143 (0,00143) → 0,00144 (0,00144) | 0,00143 (0,00143) → 0,00144 (0,00144) | oui, 4/4 séries |
| ordinateur · vide · Premium · accueil direct | FCP | 784 → 692 | 604 → 720 | 556 → 840 | 588 → 676 | oui, 3/4 séries |
| ordinateur · vide · Premium · / | CLS | 0,0021 (0,00216) → 0,0021 (0,0021) | 0,0021 (0,0021) → 0,0021 (0,00216) | 0,0021 (0,00216) → 0,0021 (0,0021) | 0,0021 (0,0021) → 0,0021 (0,00216) | oui, 2/4 séries |
| ordinateur · vide · Premium · / | FCP | 672 → 972 | 928 → 1032 | 740 → 960 | 512 → 960 | oui, 4/4 séries |
| ordinateur · vide · Premium · / | délai | 1467 → 1699 | 1800 → 1654 | 1710 → 1563 | 1434 → 1593 | oui, 2/4 séries |
| ordinateur · chaud · neuf · accueil direct | CLS | 0,00221 (0,00221) → 0,00221 (0,00221) | 0,00221 (0,00221) → 0,00221 (0,00228) | 0,00221 (0,00221) → 0,00221 (0,00222) | 0,00221 (0,00221) → 0,00221 (0,00222) | oui, 3/4 séries |
| ordinateur · chaud · neuf · accueil direct | FCP | 208 → 196 | 152 → 224 | 164 → 180 | 144 → 220 | oui, 2/4 séries |
| ordinateur · chaud · Premium · accueil direct | CLS | 0,00143 (0,00143) → 0,00144 (0,00144) | 0,00143 (0,00143) → 0,00144 (0,00144) | 0,00143 (0,00143) → 0,00144 (0,00144) | 0,00143 (0,00143) → 0,00144 (0,00144) | oui, 4/4 séries |
| ordinateur · chaud · Premium · rechargement | FCP | 128 → 236 | 172 → 172 | 132 → 172 | 160 → 236 | oui, 2/4 séries |
| mobile · vide · neuf · écoute simulée | délai | 594 → 537 | 527 → 465 | 443 → 569 | 557 → 705 | oui, 2/4 séries |
| mobile · vide · neuf · précédent | délai | 238 → 303 | 257 → 274 | 303 → 260 | 232 → 308 | oui, 2/4 séries |
| mobile · vide · neuf · accueil direct | temps bloquant | 829 → 1017 | 823 → 814 | 724 → 926 | 847 → 992 | oui, 3/4 séries |
| mobile · vide · neuf · accueil direct | CLS | 0,00116 (0,00116) → 0,00119 (0,00119) | 0,00116 (0,00116) → 0,00119 (0,00119) | 0,00116 (0,00116) → 0,00119 (0,00119) | 0,00116 (0,00116) → 0,00119 (0,00119) | oui, 4/4 séries |
| mobile · vide · neuf · accueil direct | FCP | 1240 → 1076 | 1060 → 1132 | 1112 → 1260 | 1020 → 1180 | oui, 2/4 séries |
| mobile · vide · neuf · accueil direct | TTFB | 323 → 323 | 234 → 330 | 243 → 247 | 173 → 317 | oui, 2/4 séries |
| mobile · vide · neuf · rechargement | FCP | 396 → 396 | 364 → 664 | 312 → 360 | 312 → 444 | oui, 2/4 séries |
| mobile · vide · Premium · accueil direct | CLS | 0,0016 (0,0016) → 0,00203 (0,00203) | 0,0016 (0,0016) → 0,00203 (0,00203) | 0,0016 (0,0016) → 0,00203 (0,00203) | 0,0016 (0,0016) → 0,00203 (0,00203) | oui, 4/4 séries |
| mobile · vide · Premium · accueil direct | TTFB | 195 → 301 | 236 → 413 | 197 → 254 | 157 → 240 | oui, 4/4 séries |
| mobile · vide · Premium · / | CLS | 0,00221 (0,00221) → 0 (0,00285) | 0,00221 (0,00221) → 0 (0,00285) | 0,00221 (0,00221) → 0 (0) | 0,00221 (0,00221) → 0,00223 (0,00285) | oui, 3/4 séries |
| mobile · vide · Premium · / | FCP | 1124 → 1600 | 1016 → 1396 | 1124 → 1456 | 984 → 1336 | oui, 4/4 séries |
| mobile · chaud · neuf · accueil direct | CLS | 0,00116 (0,00116) → 0,00119 (0,00119) | 0,00116 (0,00116) → 0 (0,00119) | 0,00116 (0,00116) → 0 (0) | 0,00116 (0,00116) → 0 (0,00119) | oui, 3/4 séries |
| mobile · chaud · invité · / | FCP | 528 → 604 | 312 → 488 | 528 → 504 | 368 → 512 | oui, 3/4 séries |
| mobile · chaud · Premium · / | FCP | 656 → 704 | 316 → 432 | 304 → 600 | 456 → 656 | oui, 3/4 séries |
| mobile · chaud · Premium · rechargement | FCP | 384 → 396 | 336 → 416 | 420 → 452 | 320 → 424 | oui, 2/4 séries |
| ordinateur · vide · neuf · écoute simulée | échecs | 0/10 → 0/10 | 0/10 → 0/10 | 0/10 → 0/10 | 0/11 → 1/11 | oui, 1/4 séries |
| ordinateur · vide · neuf · précédent | échecs | 0/10 → 0/10 | 0/10 → 0/10 | 0/10 → 0/10 | 0/11 → 1/11 | oui, 1/4 séries |
| ordinateur · vide · neuf · accueil direct | échecs | 0/10 → 0/10 | 0/10 → 0/10 | 0/10 → 0/10 | 0/11 → 1/11 | oui, 1/4 séries |
| ordinateur · vide · neuf · Paco | échecs | 0/10 → 0/10 | 0/10 → 0/10 | 0/10 → 0/10 | 0/11 → 1/11 | oui, 1/4 séries |
| ordinateur · vide · neuf · Progression | échecs | 0/10 → 0/10 | 0/10 → 0/10 | 0/10 → 0/10 | 0/11 → 1/11 | oui, 1/4 séries |
| ordinateur · vide · neuf · rechargement | échecs | 0/10 → 0/10 | 0/10 → 0/10 | 0/10 → 0/10 | 0/11 → 1/11 | oui, 1/4 séries |
| ordinateur · vide · neuf · retour accueil | échecs | 0/10 → 0/10 | 0/10 → 0/10 | 0/10 → 0/10 | 0/11 → 1/11 | oui, 1/4 séries |
| ordinateur · vide · neuf · écrit simulé | échecs | 0/10 → 0/10 | 0/10 → 0/10 | 0/10 → 0/10 | 0/11 → 1/11 | oui, 1/4 séries |
| ordinateur · vide · Premium · / | temps bloquant | 408 → 379 | 483 → 399 | 463 → 471 | 311 → 383 | oui, 1/4 séries |
| ordinateur · chaud · neuf · écoute simulée | échecs | 0/10 → 0/10 | 0/10 → 0/10 | 0/10 → 0/10 | 0/11 → 1/11 | oui, 1/4 séries |
| ordinateur · chaud · neuf · précédent | échecs | 0/10 → 0/10 | 0/10 → 0/10 | 0/10 → 0/10 | 0/11 → 1/11 | oui, 1/4 séries |
| ordinateur · chaud · neuf · accueil direct | échecs | 0/10 → 0/10 | 0/10 → 0/10 | 0/10 → 0/10 | 0/11 → 1/11 | oui, 1/4 séries |
| ordinateur · chaud · neuf · Paco | échecs | 0/10 → 0/10 | 0/10 → 0/10 | 0/10 → 0/10 | 0/11 → 1/11 | oui, 1/4 séries |
| ordinateur · chaud · neuf · Progression | échecs | 0/10 → 0/10 | 0/10 → 0/10 | 0/10 → 0/10 | 0/11 → 1/11 | oui, 1/4 séries |
| ordinateur · chaud · neuf · rechargement | échecs | 0/10 → 0/10 | 0/10 → 0/10 | 0/10 → 0/10 | 0/11 → 1/11 | oui, 1/4 séries |
| ordinateur · chaud · neuf · rechargement | FCP | 132 → 164 | 176 → 184 | 156 → 156 | 140 → 208 | oui, 1/4 séries |
| ordinateur · chaud · neuf · retour accueil | échecs | 0/10 → 0/10 | 0/10 → 0/10 | 0/10 → 0/10 | 0/11 → 1/11 | oui, 1/4 séries |
| ordinateur · chaud · neuf · écrit simulé | échecs | 0/10 → 0/10 | 0/10 → 0/10 | 0/10 → 0/10 | 0/11 → 1/11 | oui, 1/4 séries |
| ordinateur · chaud · Premium · / | FCP | 360 → 328 | 416 → 436 | 324 → 292 | 268 → 432 | oui, 1/4 séries |
| ordinateur · chaud · Premium · / | LCP | 588 → 328 | 560 → 436 | 632 → 292 | 376 → 432 | oui, 1/4 séries |
| ordinateur · chaud · Premium · / | délai | 665 → 457 | 638 → 638 | 682 → 425 | 454 → 516 | oui, 1/4 séries |
| mobile · vide · neuf · rechargement | LCP | 1200 → 1128 | 1132 → 1128 | 1084 → 976 | 1036 → 1156 | oui, 1/4 séries |
| mobile · vide · neuf · rechargement | délai | 1213 → 1151 | 1157 → 1139 | 1089 → 1006 | 1063 → 1172 | oui, 1/4 séries |
| mobile · vide · invité · / | temps bloquant | 640 → 676 | 623 → 536 | 603 → 658 | 537 → 716 | oui, 1/4 séries |
| mobile · vide · invité · / | CLS | 0 (0) → 0 (0) | 0 (0,00285) → 0 (0,00179) | 0,00109 (0,00285) → 0 (0,00285) | 0 (0) → 0 (0,00285) | oui, 1/4 séries |
| mobile · vide · Premium · retour accueil | délai | 458 → 275 | 355 → 391 | 354 → 280 | 438 → 543 | oui, 1/4 séries |
| mobile · chaud · neuf · précédent | délai | 340 → 325 | 281 → 227 | 224 → 260 | 233 → 325 | oui, 1/4 séries |
| mobile · chaud · neuf · rechargement | CLS | 0,00797 (0,0083) → 0,00797 (0,00815) | 0,00797 (0,0083) → 0,00797 (0,00797) | 0,00797 (0,0083) → 0,00797 (0,00797) | 0,00797 (0,00797) → 0,00797 (0,0083) | oui, 1/4 séries |
| ordinateur · vide · neuf · écoute simulée | délai | 243 → 220 | 223 → 296 | 249 → 211 | 226 → 259 | non |
| ordinateur · vide · neuf · accueil direct | temps bloquant | 247 → 359 | 208 → 339 | 242 → 369 | 244 → 290 | non |
| ordinateur · vide · neuf · accueil direct | CLS | 0,00221 (0,00221) → 0,00221 (0,00222) | 0,00221 (0,00221) → 0,00221 (0,00222) | 0,00221 (0,00221) → 0,00221 (0,00222) | 0,00221 (0,00221) → 0,00221 (0,00221) | non |
| ordinateur · vide · neuf · accueil direct | FCP | 784 → 764 | 656 → 772 | 588 → 784 | 684 → 684 | non |
| ordinateur · vide · neuf · accueil direct | délai | 1518 → 1438 | 1548 → 1439 | 1293 → 1454 | 1423 → 1439 | non |
| ordinateur · vide · neuf · rechargement | FCP | 204 → 220 | 180 → 248 | 176 → 204 | 200 → 208 | non |
| ordinateur · vide · neuf · rechargement | LCP | 732 → 436 | 496 → 548 | 532 → 592 | 520 → 488 | non |
| ordinateur · vide · neuf · rechargement | délai | 749 → 460 | 519 → 595 | 555 → 619 | 543 → 507 | non |
| ordinateur · vide · neuf · écrit simulé | délai | 210 → 223 | 200 → 219 | 196 → 275 | 214 → 213 | non |
| ordinateur · vide · invité · vidéo | échecs | 0/11 → 0/11 | 0/10 → 1/10 | 0/10 → 0/10 | 1/11 → 1/11 | non |
| ordinateur · vide · invité · / | CLS | 0,0021 (0,0021) → 0,0021 (0,0021) | 0,0021 (0,0021) → 0,0021 (0,00216) | 0,0021 (0,0021) → 0,0021 (0,0021) | 0,0021 (0,00216) → 0,0021 (0,00216) | non |
| ordinateur · vide · invité · / | échecs | 0/11 → 0/11 | 0/10 → 1/10 | 0/10 → 0/10 | 1/11 → 1/11 | non |
| ordinateur · vide · Premium · / | échecs | 1/11 → 0/11 | 0/10 → 0/10 | 0/10 → 3/10 | 0/11 → 0/11 | non |
| ordinateur · vide · Premium · rechargement | FCP | 192 → 200 | 184 → 256 | 140 → 248 | 176 → 212 | non |
| ordinateur · chaud · neuf · écoute simulée | délai | 212 → 245 | 232 → 223 | 216 → 308 | 215 → 229 | non |
| ordinateur · chaud · neuf · Paco | délai | 272 → 311 | 230 → 263 | 163 → 282 | 210 → 212 | non |
| ordinateur · chaud · invité · vidéo | échecs | 0/11 → 0/11 | 0/10 → 1/10 | 0/10 → 0/10 | 1/11 → 1/11 | non |
| ordinateur · chaud · invité · / | échecs | 0/11 → 0/11 | 0/10 → 1/10 | 0/10 → 0/10 | 1/11 → 1/11 | non |
| ordinateur · chaud · Premium · accueil direct | FCP | 176 → 180 | 168 → 228 | 112 → 140 | 148 → 196 | non |
| ordinateur · chaud · Premium · Paco | délai | 277 → 277 | 247 → 301 | 326 → 294 | 281 → 230 | non |
| ordinateur · chaud · Premium · / | échecs | 1/11 → 0/11 | 0/10 → 0/10 | 0/10 → 3/10 | 0/11 → 0/11 | non |
| mobile · vide · neuf · rechargement | CLS | 0,00826 (0,0083) → 0,00797 (0,00826) | 0,00797 (0,0083) → 0,0083 (0,0083) | 0,00797 (0,0083) → 0,0083 (0,0083) | 0,0083 (0,0083) → 0,00797 (0,0083) | non |
| mobile · vide · neuf · écrit simulé | temps bloquant | 89 → 148 | 168 → 127 | 111 → 99 | 75 → 74 | non |
| mobile · vide · neuf · écrit simulé | délai | 417 → 486 | 530 → 492 | 496 → 397 | 419 → 410 | non |
| mobile · vide · Premium · accueil direct | temps bloquant | 935 → 1106 | 993 → 740 | 996 → 839 | 872 → 949 | non |
| mobile · vide · Premium · accueil direct | FCP | 1236 → 944 | 960 → 1244 | 1112 → 1268 | 1044 → 1052 | non |
| mobile · chaud · neuf · écoute simulée | délai | 422 → 508 | 451 → 408 | 420 → 476 | 434 → 481 | non |
| mobile · chaud · neuf · accueil direct | FCP | 284 → 360 | 284 → 292 | 384 → 272 | 448 → 368 | non |
| mobile · chaud · neuf · rechargement | FCP | 372 → 388 | 444 → 340 | 356 → 428 | 480 → 408 | non |
| mobile · chaud · invité · / | délai | 948 → 1074 | 899 → 893 | 976 → 975 | 901 → 841 | non |
| mobile · chaud · Premium · accueil direct | CLS | 0,0016 (0,0016) → 0,00203 (0,00203) | 0,0016 (0,0016) → 0 (0,00203) | 0,0016 (0,0016) → 0 (0,00187) | 0,0016 (0,0016) → 0 (0,0016) | non |
| mobile · chaud · Premium · accueil direct | FCP | 364 → 468 | 432 → 292 | 252 → 348 | 428 → 420 | non |
