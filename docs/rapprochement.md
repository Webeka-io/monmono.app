# Rapprocher les ventes Premium

Le registre financier conserve les règlements vérifiés de Mon Mono par compte Stripe et par mode. Les droits élèves suivent leur propre synchronisation. Fermer les nouvelles ventes laisse les deux traitements disponibles. La mesure publicitaire reste facultative.

## Simuler puis reprendre

Appliquer les migrations dans l’ordre, notamment `20261217000100_stripe_terms.sql` avant `20261217000300_invoices.sql`. Vérifier le mode, le projet Supabase, `STRIPE_ACCOUNT_ID`, le produit, les trois prix et les anciens prix mensuels reconnus selon [la configuration Stripe](billing.md). Sans compte Stripe attendu, la reprise reste fermée. Conserver les clés dans les secrets serveur.

Depuis **Administration → Rentabilité → Rapprochement des ventes**, simuler une page puis suivre le curseur proposé. Après contrôle et autorisation d’écriture en base, cocher la confirmation et lancer une synchronisation depuis la première page. La route privée `POST /api/admin/reconcile` exige une session d’administrateur Studio, l’origine de l’application et l’en-tête `x-studio-user` de la session. Elle accepte `action` valant `dry-run` ou `sync` et un éventuel `cursor` de reprise.

Pour un test isolé, voici les commandes équivalentes. La première lit les deux sources. La seconde écrit dans le registre de test. Toutes les requêtes à Stripe sont des lectures, y compris en synchronisation.

```sh
pnpm exec tsx --env-file=.env.local scripts/stripe-finance.ts --pages 5
pnpm exec tsx --env-file=.env.local scripts/stripe-finance.ts --sync --pages 5
```

- Chaque page contient jusqu’à cinq clients associés à Mon Mono. Le script s’arrête après une page par défaut, au maximum 500 par exécution. Si `next` contient une empreinte, passer cette valeur à `--cursor` avec le même mode et la même action. Une valeur nulle termine le parcours.
- Les compteurs par page indiquent les clients, les factures encaissées, les différences de contenu, les écarts non résolus et les alertes. L’empreinte de reprise ne contient ni adresse ni identifiant Stripe en clair.
- Le code de sortie 1 indique une configuration à revoir ou une page interrompue. Vérifier l’accès aux deux sources et la cohérence des données puis recommencer au dernier curseur confirmé. Le code 2 signale des écarts en attente ou des alertes métier. Inspecter le compte Stripe concerné, notamment les litiges et les renouvellements restés actifs après remboursement intégral. Aucune annulation ni aucun remboursement ne sont automatiques.
- Pour une reprise périodique, programmer ce script sur un exécuteur privé, par exemple chaque nuit après autorisation. Conserver le dernier curseur abouti entre les lots du même parcours, relancer depuis le début à chaque nouveau cycle et surveiller les codes de sortie. Aucun planificateur externe n’est activé par le code.
- En mode réel, la commande exige aussi `--allow-live-read` et tous les contrôles de production. L’option `--sync` autorise séparément l’écriture dans la base configurée. Tant que la production est en lecture seule, ne lancer aucune synchronisation réelle.

## Ce que le registre garantit

Le webhook authentifié relit l’historique Stripe du client identifié. Les notifications, les factures et les paiements capturés ont des clés d’unicité distinctes, propres au compte et au mode. Le registre traite les reprises indépendamment de la synchronisation Premium. Un conflit de révision impose une nouvelle lecture. Une interruption après traitement des droits laisse le traitement financier récupérable.

Une notification reçue avant le rattachement du client reste en attente sous empreinte. Dès le rattachement vérifié, le prochain parcours relit l’historique. Une interruption de lecture ou un historique incomplet ne suppriment aucune vente. La couverture affichée démarre au premier règlement conservé lorsque tous les clients connus ont été vérifiés et sans notification en attente. Un ancien compte supprimé avant toute reprise sans trace de rattachement ne peut être reconstitué automatiquement.

Les tables privées conservent les références Stripe nécessaires, une empreinte stable du compte, les centimes EUR, les dates UTC et les périodes de service. Les paiements restent dans le registre lors de la suppression du profil. Aucune conversation, adresse de courriel, transcription ou pièce de cours n’est enregistrée. Définir les délais légaux de conservation avec le responsable de traitement avant ouverture.

- L’encaissement est horodaté au règlement de la facture, avec vérification de la capture. Les virements bancaires et les montants nets de frais ne sont jamais comptés comme ventes.
- Une note de crédit associée à un remboursement ne crée une deuxième déduction que pour son solde distinct. Les remboursements gardent leur date propre. La TVA sur une correction reste inconnue en l’absence de justificatif correspondant. Un litige reste distinct d’un remboursement.
- La TVA provient des montants de facture cohérents avec les justificatifs fiscaux Stripe. Une taxe absente sans indication d’exonération reste inconnue. Une remise qui rend le récurrent ambigu n’est pas assimilée au tarif public.
- Les frais proviennent de la transaction de solde du paiement. Un détail Stripe Billing identifié est retiré des frais de paiement et présenté à part. Sans détail identifiable, sa couverture reste incomplète. Les notifications `charge.updated` et la reprise récupèrent les frais différés. Ne pas saisir une deuxième fois une dépense déjà incluse.
- Seule une première acquisition vérifiée avec clic, consentement actif et contexte de paiement concordant est attribuée à Meta. Le retrait ou l’expiration du consentement supprime cette attribution des calculs et laisse les ventes intactes. Voir [le suivi publicitaire](meta-pixel.md).

## Repli

Couper les nouvelles ventes avec le drapeau prévu dans [le guide de facturation](billing.md). Conserver le traitement multi-prix des droits, la résiliation, le webhook, les migrations et toutes les écritures historiques. Si la reprise échoue, interrompre le planificateur, diagnostiquer en simulation et reprendre au dernier curseur. Éviter de restaurer un worker publicitaire limité à l’ancien montant mensuel.

La recette locale utilise des doubles Stripe sans réseau et une base PostgreSQL éphémère. Elle ne constitue pas un essai d’encaissement externe.

```sh
pnpm exec tsx --env-file=.env.local --test tests/invoices.integration.ts tests/meta*.ts
```
