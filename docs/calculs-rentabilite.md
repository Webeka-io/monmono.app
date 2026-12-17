# Comment vérifier les chiffres de rentabilité

Le [tableau de bord](rentabilite.md) lit les faits du seul environnement sélectionné. Les variantes privées du simulateur ne créent aucune dépense et ne changent aucun prix, droit ou budget.

## Trésorerie et revenu de gestion

Les journées sont celles de Paris. Les calculs comparent des instants UTC, début inclus et fin exclue. Les montants Stripe sont des centimes entiers. Le reste du calcul utilise des fractions exactes et des micro-euros. Le dernier enregistrement d’une même opération remplace une estimation antérieure.

- **Encaissements**. Additionner les paiements capturés à leur date de paiement. Déduire les remboursements et avoirs à leur propre date, tenir compte des régularisations. Les litiges à rapprocher sont affichés séparément. Un virement bancaire est exclu.
- **Revenu HT**. Pour chaque ligne payée, retrancher la taxe connue et les corrections HT liées à cette ligne. Une correction tardive rectifie la période de service d’origine. Pour répartir les centimes entre périodes, calculer le cumul acquis à la clôture et lui soustraire le cumul acquis au début, chacun arrondi au centime. La fraction acquise correspond au temps écoulé sur la durée exacte de la prestation, bornée entre 0 et 1. La somme des périodes contiguës retombe sur la facture corrigée.
- **Frais**. Répartir séparément les frais de paiement et de Billing sur cette même durée. La ligne de trésorerie les indique à la date de transaction. Les lignes marquées « Info » sont exclues de l’addition.
- **MRR HT**. À la clôture, retenir une seule période payée en cours par abonné. Diviser le montant récurrent HT, net des remises récurrentes, par la durée en mois. Un semestre à 39,99 € représente 39,99 € TTC de trésorerie au paiement. Avec une TVA hypothétique de 20 %, le MRR serait voisin de 5,55 € HT. Les fins programmées et les impayés à risque sont suivis séparément. Une formule offerte ne génère ni MRR ni acquisition.
- **Marge contributive**. Retirer du revenu rattaché les frais rattachés, tous les coûts IA élèves, puis les autres coûts variables directs. Le taux de marge n’est calculé que sur un revenu strictement positif. Les tentatives fournisseur facturées comptent même en cas d’échec. Les essais sans paiement sont gratuits et un pilote abonné compte une fois en Premium.
- **Résultat de gestion**. Déduire de cette marge les charges fixes, l’hébergement, Studio Paco et l’acquisition. Une prise couverte par un forfait déclaré est exclue du supplément. Ce solde est un indicateur de gestion avant les éventuels ajustements comptables et fiscaux.

Un tarif, une taxe ou des frais inconnus restent à rapprocher. Le simulateur ne complète aucune case du réel. Les segments par offre et par canal excluent les charges communes non attribuables. Leur seuil global et leur résultat sont donc masqués. Le canal provient du premier paiement et reste stable lors des renouvellements.

## Seuil, cohortes et acquisition

Pour le seuil observé, soustraire du MRR les frais mensuels du stock actif, l’IA Premium et les autres charges variables mensualisées, puis diviser par les abonnés actifs. L’IA Découverte et pilote reste dans l’enveloppe mensuelle à couvrir avec les fixes, le Studio et la publicité. Chaque charge intervient une seule fois. La mensualisation utilise les fractions de mois civils de Paris réellement observées. Sur le mois en cours, les engagements fixes déjà saisis restent à leur montant enregistré.

Le seuil correspond au quotient de l’enveloppe par la contribution unitaire, arrondi à l’entier supérieur. Sans stock, en cas de couverture partielle ou sans donnée de charges, il reste à compléter. Une contribution nulle ou négative ne permet aucun seuil. La projection de fin de mois, quand elle est visible, suppose que le rythme de marge se poursuit et que les engagements restent constants.

- Un élève actif a effectué une action pédagogique significative. Sa part Premium repose sur le droit payé à la date de l’action. La conversion à trente jours concerne seulement les inscrits dont la fenêtre d’observation est entière.
- Le CAC divise les dépenses d’acquisition par les premiers payeurs uniques de la période. Le CAC Meta applique la même règle aux achats attribués à ce canal. Les renouvellements et réactivations ne créent aucune acquisition. Sans acquisition ou charge documentée, aucun CAC n’est affiché. Le délai indicatif en mois divise le CAC par la contribution unitaire positive avant acquisition.
- Les résiliations effectives de la base présente à l’ouverture déterminent son taux de départ. L’ancienneté des abonnés en cours et la durée des abonnements terminés sont mesurées séparément.
- Les cohortes regroupent les comptes par mois du premier paiement dans la sélection. Leur rétention mesure la part encore abonnée à la clôture. La marge cumulée observable retranche des revenus acquis les frais et l’IA identifiables depuis ce paiement. Elle exclut les frais communs et reste vide si l’historique des coûts commence trop tard.
- Par fonction IA, la moyenne et le 95e percentile portent sur les totaux des comptes utilisateurs, en secondes pour le direct. Le percentile correspond au rang supérieur de 95 % de l’effectif trié. La part au plafond requiert un indicateur connu pour tous les comptes.

## Vérifier les coûts par compte

Les deux vues partagent la sélection de factures, la répartition des frais et les corrections. Une tentative est située à sa date de service, même après rapprochement. L’accès et l’offre enregistrés lors de l’appel priment sur un achat ultérieur. La synthèse historique regroupe gratuité et essai. La vue par compte les sépare.

- Retenir le montant confirmé en priorité, sinon l’estimation documentée. Une valeur inconnue reste vide. La provision résiduelle mesure le risque supplémentaire et n’entre pas dans la marge. Un débit Gateway avec BYOK laisse la part externe à vérifier. Le tarif indicatif du fournisseur ne s’ajoute pas au débit.
- Les prix unitaires et montants USD sont conservés en décimales. Appliquer le taux en EUR pour un USD à la date du tarif. Par exemple, 0,012500 USD à 0,920000 donnent 11 500 micro-euros. Sans taux, conserver le montant natif et signaler la conversion manquante. Les frais reçus en USD et leur conversion de gestion restent distincts.
- Au sein du même compte, cumuler toutes les tentatives distinctes du filtre avant de calculer les statistiques. L’effectif exclut les coûts inattribuables, les simples réservations sans envoi et les totaux incomplets. La médiane d’un effectif pair est la moyenne des deux valeurs centrales. Le 95e percentile prend le rang supérieur. Arrondir les indicateurs au micro-euro après agrégation. Un accès peut changer en cours de période, un même compte reste compté une seule fois.
- La couverture réelle provient du registre et tient compte des usages sans preuve d’appel. La date de chargement limite aussi les cohortes consultables, sans constituer une preuve de couverture. Un cumul historique de jetons ne suffit pas pour produire une dépense. Aucune écriture de reprise ne s’effectue lors de la lecture.
- La marge individuelle soustrait au revenu HT rattaché les frais de paiement, Billing, toutes les tentatives IA du compte et les coûts variables dont l’attribution est prouvée côté serveur. Un montant obligatoire manquant suspend cette marge et son taux. Le taux vaut cent fois la marge divisée par le revenu HT strictement positif. Les charges manuelles du journal ne contiennent aucune clé d’attribution et restent communes.
- Au total des marges affichées sur **toutes les pages**, ajouter les marges des comptes exclus par les filtres IA et retirer les coûts IA et variables sans compte. On retrouve la marge du segment. Déduire ensuite seulement les charges communes pour obtenir le résultat global, disponible si les sources sont suffisantes et qu’aucune offre ou canal ne limite la sélection.

### Cas fictifs de rapprochement

| Élève | HT | Frais de paiement et Billing | IA | Autres coûts directs | Marge | Taux |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| A | 10,00 € | 0,50 € | 2,00 € | 0,30 € | 7,20 € | 72 % |
| B gratuit | 0,00 € | 0,00 € | 0,40 € | 0,00 € | −0,40 € | — |
| Ensemble | 10,00 € | 0,50 € | 2,40 € | 0,30 € | 6,80 € | 68 % |

Avec une production Studio de 1 € comme seule charge commune, le résultat vaut 5,80 €. Une réservation de 0,10 € estimée à 0,06 €, puis confirmée à 0,04 €, laisse un coût final de 0,04 € et un écart de −0,02 €. Relire la confirmation ne change plus cette somme. Un tour vocal de 8 s avec transcription à 0,001 €, texte à 0,002 € et synthèse à 0,003 € représente 0,006 €, trois étapes, un seul tour et 8 s de session.

## Reproduire les références du simulateur

Avec 1 000 actifs dont 5 % d’abonnés, chaque Premium finance 19 gratuits. Pour un prélèvement TTC P de n mois, la contribution mensuelle de référence vaut `(P / 1,20 − P × 0,022 − 0,25) / n − 0,20 − 19 × 0,02`. Les frais de carte de 1,5 % et Billing de 0,7 % portent sur le TTC. La part fixe de 0,25 € s’applique une fois par paiement. La moyenne est pondérée par les abonnés de chaque durée. Retirer ensuite 100 € de charges fixes et 200 € de publicité.

| Répartition | Contribution par abonné | Seuil Premium | Actifs au seuil | Résultat pour 50 Premium |
| --- | ---: | ---: | ---: | ---: |
| 100 % mensuel | 7,28 € | 42 | 840 | +63,76 € |
| 100 % trimestriel | 6,10 € | 50 | 1 000 | +4,75 € |
| 100 % semestriel | 4,79 € | 63 | 1 260 | −60,71 € |
| 20 % / 60 % / 20 % | 6,07 € | 50 | 1 000 | +3,46 € |

Les calculs conservent notamment les 7,27522 € de contribution mensuelle. La part gratuite par Premium vaut `(1 − p) / p`. Les effectifs sont entiers. À 0 % de Premium, seules les charges restent. Avec deux effectifs indépendants, le coût des gratuits s’ajoute à l’enveloppe à couvrir. Le simulateur projette aussi la contribution sur les durées retenues, au moins égales à chaque durée prépayée. À 7 € de CAC cible, les 200 € de publicité exigent 29 premières acquisitions attribuées.

**Hors Paco Vocal en direct**, les références peuvent sous-estimer le coût. Si le direct est ajouté, la dépense de chaque groupe correspond à son effectif, multiplié par la part qui appelle, les minutes consommées et leur coût complet. Un surcoût de 0,10 € par Premium fait passer le résultat mixte à −1,54 €. Choisir « Déjà inclus » si le coût de l’IA couvre déjà ces appels.

L’épuisement des quotas utilise la politique serveur et les tarifs maximaux configurés. L’hypothèse est un mois de 31 jours, avec les essais uniques encore disponibles pour les nouveaux comptes seulement. Quand l’essai Premium est ouvert, une inscription à midi permet de toucher huit dates civiles en sept jours, puis le compte repasse en Découverte. Le direct reste limité à deux minutes en tout. Le calcul inclut la transcription du direct une seule fois. Les plafonds réduisent le montant théorique exposé et signalent un risque de coupure. Une recharge Gateway ou une facture qui reprend les mêmes tentatives ne doit pas être ressaisie en charge fixe. Ils ne créent aucune dépense. Un tarif absent empêche le chiffrage.

Relancer les vérifications avec `pnpm exec tsx --test tests/profit.test.ts tests/profit-learners.test.ts`.
