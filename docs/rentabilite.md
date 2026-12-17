# Lire et contrôler la rentabilité de Mon Mono

Ouvrir **Administration → Rentabilité** avec un compte confirmé qui possède le rôle `admin` du [Studio Paco](studio-paco.md). La page `/admin/rentabilite` vérifie ce rôle sur le serveur. Les éditeurs, élèves, pilotes et visiteurs n’y ont pas accès. Le badge **Test** ou **Réel** indique l’environnement déduit de la configuration serveur. Ne jamais associer le Studio de production à une instance de test.

## Préparer l’accès

1. Sur une pile [locale](local.md) ou de test séparée, appliquer les migrations dans l’ordre du dépôt. La migration `20261217000500_rentabilite.sql` crée le journal des charges et les variantes dans le schéma privé `profit_private`. Elle requiert Studio, ses rôles et les tables pédagogiques existantes. Elle ne modifie aucun droit élève.
2. Vérifier `PACO_DATABASE_URL` du serveur avec le rôle `paco_admin`, la session Auth et la concordance du projet Supabase. Garder le schéma privé hors des schémas exposés par PostgREST. Aucune nouvelle fonction RPC publique n’est nécessaire pour le journal.
3. Vérifier le [compte Stripe, les offres et le webhook](billing.md). Dans **Coûts et alertes → Rapprochement des ventes**, simuler la reprise de chaque page et contrôler les écarts. La synchronisation, une fois autorisée explicitement, enregistre les corrections dans Mon Mono. Elle lit Stripe par lots de cinq clients. Voir le [guide de rapprochement](rapprochement.md) pour les curseurs, les erreurs, les remboursements et les frais différés. Ne lancer aucune écriture tant que la production reste en lecture seule.
4. Vérifier les dates des tarifs IA, les plafonds, les charges et les couvertures de forfaits. L’historique de paiement débute au premier règlement conservé après rapprochement complet. Une couverture incomplète doit être résolue avant de conclure sur le seuil.

## Lire les chiffres

Les dates civiles suivent Europe/Paris. Le mois en cours est arrêté à l’heure d’extraction. Le filtre personnalisé accepte deux dates incluses sur une plage d’au plus 24 mois. Le serveur travaille en UTC avec la fin exclue. Les sept ou trente derniers jours comprennent aujourd’hui. La comparaison porte sur les jours civils précédents en nombre égal. Selon l’heure et les changements saisonniers, les durées exactes peuvent différer.

- **Réel** désigne un fait enregistré dans l’environnement indiqué. **Estimé** indique une valorisation ou un calcul de gestion. **Incomplet** signale une couverture ou un prix manquant. Les tirets correspondent aux valeurs indisponibles. **Simulation** utilise uniquement des hypothèses.
- Les lignes **Info** détaillent la trésorerie et les sous-totaux. Éviter de les ajouter aux autres postes. Les dépenses sont montrées en valeur positive et déduites dans la marge ou le résultat. Les lignes dotées d’une flèche donnent le détail. Le tableau mensuel affiche les six derniers mois civils jusqu’à la fin du filtre.
- Un règlement semestriel de 39,99 € accroît les encaissements TTC du jour de 39,99 €. Le revenu de gestion répartit le HT réellement acquis sur le temps de service. Le MRR à la clôture utilise le récurrent HT après remises divisé par six. Les frais Billing distincts et les coûts de paiement sont répartis sur le service. La trésorerie garde leur date réelle.
- La marge déduit frais variables, IA et coûts variables du revenu rattaché. Le résultat déduit ensuite la publicité, le Studio et les autres charges de période. Il s’agit d’une estimation de gestion. Après une journée entière, la projection de fin de mois extrapole la marge au rythme observé et conserve les frais déjà engagés. Vérifier les échéances restantes avant toute décision.
- Le seuil utilise le mélange des trois offres payantes actives. Les dépenses gratuites et pilotes forment une enveloppe fixe dans ce calcul. Les dépenses communes restent sans affectation dans une vue filtrée par offre ou canal, ce qui suspend le résultat global et le seuil du segment. Le sélecteur de canal utilise les attributions vérifiées du registre Stripe.
- Le coût IA est ventilé par fonction. La moyenne et le 95e percentile utilisent les consommations cumulées par compte sur la période. Le taux de comptes au plafond exige des observations renseignées. Les indisponibilités de sources suspendent les totaux et l’export.
- Dans **Acquisition et fidélisation**, les exercices, tentatives de pratique hors réglages, préparations, bilans et opérations de quota réussies servent à compter les élèves actifs. Les inscriptions confirmées doivent avoir 30 jours d’observation pour mesurer la conversion. Un ancien profil supprimé peut manquer dans ce dénominateur. Les règlements historiques restent conservés. Une attribution indisponible ne doit jamais être déduite d’une dépense publicitaire.
- La rétention suit les premiers payants par mois d’acquisition. La marge de cohorte est suspendue si son début précède la fenêtre de coûts disponible. Élargir la plage pour inclure ce début. Voir les [conventions de calcul et scénarios](calculs-rentabilite.md).

## Journal des charges

Dans **Coûts et alertes**, saisir une date d’effet, une référence de justificatif unique par jour, le montant de chaque échéance et sa catégorie. Éviter les renseignements personnels et les données de carte. Choisir une échéance pour une charge ponctuelle ou jusqu’à 120 pour une récurrence mensuelle. Une échéance du 31 tombe le dernier jour d’un mois court puis revient au 31 dès que possible. Seules les échéances passées dans la période entrent dans le calcul.

- Pour une facture TTC, renseigner le HT du justificatif. Sans ce montant, la dépense reste incomplète. Aucun taux de TVA simulé ne remplace la taxe effective.
- Pour les USD, saisir le taux en euros pour un dollar, sa date et sa source. Le registre retient le dernier cours prenant effet à la date de chaque dépense ou avant. Six décimales au maximum sont acceptées. Un cours futur laisse les échéances passées inchangées.
- Les coûts automatiques de production proviennent de `studio.paco_costs`, une seule fois par fournisseur et tentative. La voix utilise le coût EUR du Studio. Le texte et la recherche utilisent l’estimation USD et le cours daté. Un prix absent ou une réservation non soldée restent à rapprocher. Une vue de vidéo ne crée aucune dépense. Le montant des travaux de rendu qui reprend le coût vocal est exclu.
- Pour un forfait Studio couvrant **toute** la voix sur une période, sélectionner la case correspondante. Le journal conserve les traces détaillées et exclut le cumul des synthèses du Studio avec le forfait jusqu’à la fin de la dernière mensualité. Les appels élèves relèvent du registre IA séparé. Pour du rendu externe, du stockage ou de la diffusion, ajouter uniquement le coût distinct réellement facturé, avec une référence dédiée. Leur mesure automatique nécessiterait un relevé fournisseur distinct.
- Une écriture validée est conservée. Le journal rejette une même référence à la même date avec des valeurs différentes. Vérifier avant confirmation, notamment le nombre d’échéances, les montants HT et les forfaits déjà enregistrés. Pour corriger une pièce erronée, conserver le justificatif et faire contrôler la correction en base par l’administrateur habilité.

### Importer des dépenses d’acquisition

Choisir **Import CSV acquisition**. Coller le texte UTF-8 avec cette première ligne exacte. Le séparateur est le point-virgule. Utiliser une ligne par dépense et sept champs sans guillemets. Le dernier champ est vide pour une base HT. Les données suivantes sont fictives.

```csv
date;canal;source;devise;base;montant;montant_ht
2026-12-03;meta;PUB-123;EUR;HT;35,00;
2026-12-04;partenaire;PUB-124;USD;TTC;24.00;20.00
```

La limite est de 200 lignes de données par lot. Un canal utilise des lettres minuscules, des chiffres, des tirets ou des traits de soulignement. Chaque import est transactionnel. Rejouer une ligne identique ne crée aucune écriture. Un conflit de référence annule le lot. Pour éviter un doublon avec une saisie manuelle, réutiliser sa date et sa référence. La dépense seule ne prouve aucune acquisition. Le [consentement publicitaire](meta-pixel.md) et le premier paiement confirmé conditionnent l’attribution.

## Simulateur et export

Le **Simulateur** utilise des valeurs modifiables sans effet sur les paiements, droits, budgets ou charges. Une variante enregistrée reste privée au compte administrateur et à l’environnement. Réutiliser le même nom remplace cette variante. Le scénario de consommation maximale utilise les quotas serveur et les tarifs disponibles. Vérifier les coûts absents et les risques de coupure avant ouverture.

**Export CSV** génère côté serveur un relevé agrégé au moment de la demande avec les filtres appliqués, le mode et un horodatage. L’export exclut les identifiants de clients, le journal détaillé et les scénarios. Les textes pouvant être interprétés comme des formules sont neutralisés. Garder le fichier dans un espace privé.

## Sécurité, recette et repli

Chaque lecture, export et mutation contrôle le rôle Studio. Les formulaires vérifient l’origine et le compte de la session. Les fonctions SQL privées contrôlent le membre et limitent les variantes à leur auteur. Les tables utilisent RLS et refusent les accès directs des rôles applicatifs. Les routes et la PWA excluent la mise en cache publique et le stockage hors ligne de ces données.

Exécuter sur [Supabase local](local.md), puis lancer la recette navigateur après `pnpm build`.

```sh
pnpm exec tsx --test tests/rentabilite.test.ts tests/profit.test.ts
pnpm exec tsx --env-file=.env.local --test tests/rentabilite.integration.ts
PACO_CAPTURE=true pnpm exec playwright test e2e/rentabilite.spec.ts
```

Le navigateur vérifie la session, les rôles et les imports dans une base Studio locale jetable. Les captures utilisent ensuite des agrégats synthétiques injectés par Playwright, sans route de démonstration ni accès à Stripe. Elles ne valident aucun paiement externe.

Pour le repli, retirer les écrans et arrêter les reprises administratives si nécessaire. Conserver les migrations et écritures, les synchronisations multi-prix, la résiliation et les compteurs. Suivre la [procédure de repli des ventes](rapprochement.md#repli).
