# Première comparaison · avant corrections de chargement

**17 décembre 2026 · Branche `codex/perf-monmono` · Comparaison locale.** La référence de production est `4bc6d014`. Les mesures utilisent la même instrumentation sur la [référence figée](protocole.md) `63b68b4` et le candidat `3b7c324`. Les chiffres de cette page documentent la première version du candidat. Le [rapport final](README.md) porte sur les corrections ultérieures.

Sur le profil mobile 4G, à cache navigateur vide, l’élève Premium avec 40 leçons et 1 200 tentatives attend **1,68 s de moins au p75** sur les cinq étapes allant de l’accès direct à l’accueil à l’ouverture de Progression, réponse écrite et lecture simulées comprises. Pour le compte neuf, la réduction est de **0,71 s**. La transition de Paco à Progression est la plus nettement améliorée. L’ouverture de Paco à cache vide reste lente, surtout pour un élève neuf dont le p75 change de seulement 2 ms.

| Repère mobile · série principale | p75 avant | p75 après | Lecture |
|---|---:|---:|---|
| LCP public invité, vide | 1 784 ms | 1 556 ms | Gain de 12,8 %, cible manquée |
| LCP public connecté, vide | 2 468 ms | 1 636 ms | Gain de 33,7 %, cible manquée |
| Accueil Premium, vide | 3 367 ms | 2 874 ms | Gain de 14,6 %, cible manquée |
| Accueil Premium, chaud | 1 196 ms | 1 007 ms | Gain de 15,8 %, cible manquée |
| Accueil → Paco, Premium, chaud | 857 ms | 699 ms | Gain de 18,4 %, deux cibles manquées |
| Paco → Progression, neuf, chaud | 508 ms | 198 ms | Gain de 61,0 %, cible atteinte de justesse |
| Paco → Progression, Premium, chaud | 514 ms | 383 ms | Gain de 25,5 %, cible manquée |
| CLS maximal sur mobile | 0,07708 | 0,07708 | Tous les p75 restent ≤ 0,10 |

Le débit et les latences sont simulés côté Chromium sur une machine cloud de quatre CPU avec deux contextes simultanés de la même version. Les appels Supabase sont locaux. Les deux versions alternent. Les durées de l’IA et de l’audio ne permettent aucune estimation de la latence des fournisseurs. Ces résultats ne prédisent ni la région Vercel la plus rapide ni les Web Vitals en production.

**Accès direct aux preuves** · [Protocole, commandes et marqueurs](protocole.md) · [Données avant](avant.jsonl) · [Données après](apres.jsonl) · [Toutes les mesures par parcours](comparaison.md) · [Traces serveur](serveur.md) · [Captures comparées](captures/README.md) · [Régions](region.md)

## Attente cumulée dans l’espace élève

Pour chaque séquence complète, on additionne les cinq temps effectivement observés sur ce passage, de l’accès direct à l’accueil jusqu’à Progression en passant par Paco, la première réponse écrite et la première écoute simulées. On calcule ensuite les quantiles de ces sommes. Le temps de lecture, la saisie et les pauses imposées au banc sont exclus. L’entrée publique et la connexion sont des scénarios séparés. Les p75 individuels et leurs alertes restent déterminants pour décider de livrer chaque lot.

| Parcours et métrique | N avant / après | Médiane avant / après | p75 avant | p75 après | Gain absolu | Gain % | Cible | Verdict |
|---|---:|---:|---:|---:|---:|---:|---|---|
| Mobile · vide · neuf (ms) | 11 / 11 | 5 226 / 4 799 | 5 815 | 5 108 | 707 | 12,2 | — | baisse |
| Mobile · vide · Premium (ms) | 10 / 11 | 6 442 / 5 081 | 6 973 | 5 290 | 1 683 | 24,1 | — | baisse |
| Mobile · chaud · neuf (ms) | 11 / 11 | 2 768 / 2 149 | 2 973 | 2 558 | 415 | 14 | — | baisse |
| Mobile · chaud · Premium (ms) | 10 / 11 | 3 537 / 2 666 | 3 642 | 2 944 | 698 | 19,2 | — | baisse |
| Ordinateur · vide · neuf (ms) | 10 / 10 | 2 232,5 / 2 179,5 | 2 404 | 2 372 | 32 | 1,3 | — | baisse |
| Ordinateur · vide · Premium (ms) | 10 / 10 | 2 457 / 2 119,5 | 2 794 | 2 324 | 470 | 16,8 | — | baisse |
| Ordinateur · chaud · neuf (ms) | 10 / 10 | 1 301,5 / 1 244,5 | 1 440 | 1 299 | 141 | 9,8 | — | baisse |
| Ordinateur · chaud · Premium (ms) | 10 / 10 | 1 443,5 / 1 214 | 1 557 | 1 257 | 300 | 19,3 | — | baisse |

## Coût du préchargement

Mobile à cache initial vide. Les valeurs sont des p75 calculés séparément. Les flux encore ouverts peuvent continuer après la fin de leur fenêtre. Les requêtes d’anticipation comptées ici portent les en-têtes de Next ou Purpose. Les octets totaux incluent aussi les modules chargés avant le clic suivant.

| Compte et fenêtre | Requêtes avant → après | Dont anticipées | Octets anticipés identifiés | Octets totaux | Délai utile, ms |
|---|---:|---:|---:|---:|---:|
| neuf · Accueil | 33 → 24 | 8 → 0 | 11 179 → 0 | 564 040 → 553 456 | 3 164 → 2 927 |
| neuf · Paco | 11 → 16 | 0 → 2 | 0 → 1 844 | 36 623 → 41 203 | 1 063 → 1 061 |
| neuf · Progression | 5 → 2 | 0 → 0 | 0 → 0 | 13 919 → 1 347 | 609 → 301 |
| Premium · Accueil | 34 → 24 | 9 → 0 | 12 872 → 0 | 594 157 → 555 238 | 3 367 → 2 874 |
| Premium · Paco | 11 → 16 | 0 → 2 | 0 → 1 844 | 37 785 → 42 364 | 1 254 → 1 181 |
| Premium · Progression | 6 → 2 | 1 → 0 | 1 703 → 0 | 16 096 → 1 821 | 841 → 390 |

Le coût se déplace en partie vers Paco. Sur le compte neuf à froid, l’ouverture du fil passe de 11 à 16 requêtes et ajoute 4 580 octets comptabilisés au p75. La transition suivante passe de cinq à deux requêtes. Le code de Progression peut déjà être en cours de transfert au moment de la mesure de Paco. Le coût total du préchargement ne se déduit donc pas de la seule colonne « octets anticipés ». Sur les 84 accueils privés candidats valides, aucune anticipation Next signalée ni lecture du journal par le navigateur. Les 82 visites de référence comparables ont déclenché 92 lectures du journal, dont dix ouvertures avec une lecture en double.

Sur la page publique invitée à froid, le p75 du transfert mobile passe de 1 071 146 à 666 354 octets (−37,8 %). Le JS passe de 174 411 à 175 337 octets. L’accueil élève passe de 216 823 à 217 968 octets de JS. Aucune hausse du transfert initial ou du JS initial supérieure à 10 % dans la série principale. Les images du premier écran invité sont inchangées. Le relevé par type et les éléments LCP sont disponibles sous chaque tableau.

Les [intervalles des requêtes](serveur.md) montrent un chevauchement effectif entre profil, droits et historique sur 84 des 84 ouvertures directes candidates contre 0 sur 82 auparavant. Sur mobile Premium, le document seul passe de 33 885 à 8 048 octets au p75. Sur un compte neuf, il augmente de 5 937 à 6 266 octets. Le traitement du bilan initial change le travail effectué avant le premier octet. Ce compromis doit être vérifié avec la base de recette distante.

## Qualité des mesures

Les 76 groupes principaux ont chacun 10 ou 11 observations utilisables par version. Les 798 étapes du candidat sont valides. Sur la référence, 780 des 798 lignes alimentent les quantiles. Deux dépassements du délai de 15 secondes à cache vide, sept étapes non atteintes et neuf mesures à chaud dont le cache n’était plus garanti ont été conservés. Les deux dépassements concernent un accès direct Premium sur mobile et la page publique connectée sur ordinateur. Aucune erreur JavaScript ou HTTP n’en explique la cause. Les passages complémentaires n’ont pas effacé les échecs.

La référence compte 155 réponses HTTP 503 de la sonde de transcription non configurée et 164 erreurs console, dont les échos de ces requêtes. Certaines réponses franchissent la limite d’une fenêtre de mesure. Le candidat ne présente aucune erreur HTTP, console ou de page dans cette série. Les deux versions ont zéro échec de transport hors annulation. Chromium signale respectivement 629 et 196 annulations, comptées séparément des erreurs et des dépassements. Les données ne permettent pas de les attribuer toutes à une même cause. Aucun total agrégé ne remplace le verdict de chaque parcours.

## Ce que la répétition a changé

La [série de contrôle](controle.md) reprend les deux profils, dans le même ordre, avec dix nouvelles paires par cas. Les [alertes](alertes.md) sont examinées individuellement. Les deux séries ne sont pas regroupées. Aucun délai jusqu’à l’utilisation d’une commande ne dépasse le double seuil sur les deux séries. Le temps bloquant sur l’accueil neuf sur ordinateur, le TTFB de l’accueil Premium mobile, le FCP public connecté à cache vide sur les deux formats et le FCP invité mobile à chaud le dépassent deux fois. Aucune augmentation de plus de 10 % du volume ou du JavaScript initial ne se répète. Le candidat a dépassé le délai sur une page invitée à froid sur ordinateur au troisième passage de contrôle. Le média suivant n’a pas été atteint. Les deux étapes à chaud correspondantes sont écartées. Aucune erreur de page, de transport ou HTTP n’en explique la cause. L’échec reste dans les [données du contrôle](controle-apres.jsonl).

Les faibles hausses de CLS sont concentrées sur l’accueil et la page publique. Sur l’accueil mobile Premium à froid, le p75 passe de 0,00160 à 0,00203 dans les deux séries. Les captures finales identiques sur cet écran ne suffisent pas à exclure un décalage transitoire pendant le chargement. Les polices sont locales et s’affichent avec une police de substitution pendant le transfert. L’arrivée du portrait et du bilan a changé de moment. Les contributions individuelles ne sont pas attribuables avec ces seules mesures.

### Pourquoi le FCP connecté est à lire avec le LCP

L’[essai de diagnostic](isole.md) ouvre uniquement la page publique connectée, avec un seul contexte de test à la fois, sans capture. Les dix passages par état de cache et par version ont réussi. L’observateur enregistre la nature de l’écran visible à la notification du FCP. La notification peut suivre légèrement la peinture. Trouver encore le statut d’attente est une indication forte, alors qu’une page déjà présente à la notification peut avoir remplacé entre-temps un état antérieur.

| Profil connecté | « Chargement… » encore visible avant → après | FCP p75, ms | LCP p75, ms | Commandes utiles p75, ms |
|---|---:|---:|---:|---:|
| Mobile, vide | 10/10 → 0/10 | 632 → 920 | 1 748 → 968 | 2 299 → 2 091 |
| Mobile, chaud | 9/10 → 0/10 | 284 → 440 | 928 → 568 | 1 009 → 855 |
| Ordinateur, vide | 8/10 → 0/10 | 280 → 528 | 780 → 640 | 983 → 781 |
| Ordinateur, chaud | 1/10 → 0/10 | 236 → 260 | 260 → 260 | 366 → 349 |

La référence dynamique peut envoyer le texte de `app/loading.tsx` en attendant la session. Le candidat statique affiche l’accueil directement. La hausse du FCP est réelle, mais son contenu a changé. La région Supabase ne peut pas être mise en cause sur cette expérience locale. Le correctif public `35d3a71` abaisse la priorité de la requête privée pour laisser davantage de place aux ressources visuelles, sans remettre un écran d’attente.

### Accueil élève

Le premier candidat attendait le dernier bilan avant de renvoyer le fournisseur d’état de l’espace élève. Sur la réplique mobile, le TTFB Premium à froid passe de 236 à 413 ms. Le temps bloquant du compte neuf à froid sur ordinateur passe de 208 à 339 ms. Les correctifs `d863c27` et `0ef1f8b` laissent la navigation vérifiée partir avant le résultat facultatif du journal. Ils isolent ce travail dans une limite Suspense et conservent le même marqueur utile après réception du contenu. L’authentification, les redirections et les droits restent en amont. Voir [la nouvelle mesure](final.md).
