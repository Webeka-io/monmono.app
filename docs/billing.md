# Droits, quotas et facturation de test

## Pilote sans paiement

Le serveur identifie le compte Supabase puis lit ses droits sous RLS. Le visiteur dispose des contenus publics. L’offre gratuite donne accès au premier bilan, au débrief texte, au dernier objectif, au défi du jour et aux questions dans la limite prévue. Le pilote et Premium débloquent le suivi complet, la personnalisation, le vocal et la préparation à l’examen. Les services IA et audio demandent leurs propres accès et l’accord de l’élève.

Le mode pilote exige à la fois `PILOT_ENABLED=true` et un droit individuel en base. Dans l’éditeur SQL privé du projet de test, remplacer le paramètre par l’UUID du compte Auth existant. Ne pas exécuter ces instructions dans le navigateur élève.

```sql
insert into public.entitlements (user_id, pilot)
values ('<UUID_DU_COMPTE>'::uuid, true)
on conflict (user_id) do update set pilot = true;
```

Pour révoquer l’accès de ce compte, utiliser la requête suivante.

```sql
update public.entitlements
set pilot = false
where user_id = '<UUID_DU_COMPTE>'::uuid;
```

Le changement prend effet à la prochaine lecture serveur. Il ne modifie ni les droits d’administration ni les leçons, l’historique, les exports ou les données d’abonnement. Un pilote peut conserver l’accès à son portail si un abonnement de test existe déjà.

## Quotas

La politique de `lib/billing/policy.ts` est appliquée par les routes avant tout appel payant. Chaque compteur est individuel, par fonctionnalité et partagé entre instances via les fonctions SQL de la [migration](database.md). Les limites journalières sont comptées dans le fuseau Europe/Paris. L’unité réservée est un appel. Une panne avant le débit libère le crédit quotidien. Pour le chat, le débit intervient dès que la première phrase est prête à être envoyée. Une annulation ou une panne ultérieure conserve ce débit. Toute tentative compte dans la protection par minute.

| Variable serveur        | Valeur par défaut | Utilisation                                          |
| ----------------------- | ----------------: | ---------------------------------------------------- |
| `PACO_FREE_CHAT_LIMIT`  |                 5 | Questions du compte gratuit par jour                 |
| `PACO_CHAT_LIMIT`       |                50 | Questions Pilote ou Premium par jour                 |
| `PACO_ANALYSIS_LIMIT`   |                12 | Débriefs et corrections IA de l’oral par jour        |
| `PACO_TRANSCRIBE_LIMIT` |                10 | Transcriptions par jour pour Pilote et Premium       |
| `PACO_RATE_PER_MINUTE`  |                 5 | Appels par fonctionnalité sur 60 secondes glissantes |

Utiliser des entiers compris entre 0 et 500, ou de 0 à 60 pour la fréquence. Zéro désactive la capacité correspondante. Une configuration invalide bloque les appels IA. Les tentatives d’exercice ont un plafond technique distinct de 120 par jour et 20 par minute, qui autorise les nouveaux essais du défi quotidien.

La table `quotas` comptabilise les durées, jetons de conversation et d’analyse et secondes de transcription. Pour estimer les coûts agrégés sans exposer de données personnelles, remplacer chaque valeur `null` de la requête par un tarif unitaire confirmé pour la période et le modèle concernés. Utiliser le coût par jeton pour les textes et par seconde pour l’audio, dans la même devise. Sans tarif, l’estimation reste vide. Les jetons d’entrée et de sortie peuvent avoir des prix différents. Le rapprochement avec la facturation du fournisseur reste nécessaire. Les plafonds d’appels, de contexte et de sortie limitent la consommation. Prévoir aussi un plafond de dépense sur le fournisseur de test.

```sql
with tarifs(feature, cout_unitaire) as (
  values ('chat', null::numeric), ('analysis', null::numeric), ('audio', null::numeric)
)
select (created_at at time zone 'Europe/Paris')::date as jour,
       feature, count(*) as appels, sum(duration_ms) as duree_ms,
       sum(units) as volume, sum(units * cout_unitaire) as cout_estime
from public.quotas join tarifs using (feature)
where success is true
group by 1, 2 order by 1, 2;
```

## Stripe facultatif

`BILLING_ENABLED=false` par défaut. Aucun paiement ne sert au scénario pilote. Le code refuse les clés réelles et désactive la facturation lorsque Vercel ou Supabase cible la production. Utiliser uniquement un compte Stripe de test isolé et un projet Supabase de test.

1. Si un prix de **test** de 9,99 € par mois existe, définir côté serveur `STRIPE_PRICE_ID`, `STRIPE_SECRET_KEY` de test et `STRIPE_WEBHOOK_SECRET`. Ne pas placer ces valeurs dans le code ou les variables publiques. Ne pas créer de produit réel.
2. Configurer le portail client de test pour la gestion des moyens de paiement et l’annulation de l’abonnement. Ne pas autoriser les changements vers des prix hors de ce catalogue.
3. Enregistrer `/api/billing/webhook` sur l’origine de test accessible à Stripe ou, en développement sur une machine autorisée, transférer les événements avec la CLI Stripe en mode test. S’abonner à `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `customer.subscription.paused`, `customer.subscription.resumed`, `invoice.paid`, `invoice.payment_succeeded`, `invoice.payment_failed` et `invoice.payment_action_required`.
4. Activer `BILLING_ENABLED=true` et redémarrer. Les routes POST `/api/billing/checkout` et `/api/billing/portal` exigent une session et une origine autorisée. Le serveur lit le prix, vérifie le montant et la périodicité et choisit le client dédié à ce compte. La page de retour ne modifie aucun droit.

`lib/billing/stripe.ts` isole le SDK. Le webhook vérifie la signature sur le corps brut. Pour un événement reconnu, le serveur relit les abonnements auprès de Stripe puis synchronise les droits via `sync_billing`. Une livraison tardive ne remplace pas un renouvellement plus récent. La clé de l’événement permet de rejouer une notification. Une erreur de synchronisation renvoie HTTP 503 afin que Stripe réessaie.

Premium exige un abonnement actif au bon prix, une dernière facture payée et une période encore valide. Une annulation planifiée laisse le droit ouvert jusqu’au terme réglé. Un incident de paiement suspend Premium. Un renouvellement payé l’ouvre pour la nouvelle période. Après réauthentification, la suppression d’un compte lié supprime d’abord son client Stripe de test dédié, ce qui arrête immédiatement les abonnements. Conserver la clé de test pendant cette opération, même si les nouvelles souscriptions sont désactivées. En cas d’échec, le compte est conservé pour permettre une nouvelle tentative.

## Vérification

```sh
pnpm exec tsx --test tests/access.test.ts
pnpm exec tsx --test tests/access.integration.ts
```

La deuxième commande exige Supabase en local. Les signatures sont produites avec le mécanisme de test du SDK Stripe. Les événements, Checkout, le portail, l’arrêt du client et l’état renvoyé par Stripe sont simulés au niveau du SDK. La route HTTP reçoit deux fois le même corps signé et rejette un corps modifié. Le stockage, les conflits de révision, le dédoublonnage et les réservations de quotas sont exercés sur le vrai PostgreSQL local. Aucun appel de facturation externe n’est requis.

Avant d’activer l’intégration sur une prévisualisation, vérifier Checkout, le portail, l’arrêt après suppression, une carte refusée, un renouvellement et la fin de période avec des données et horloges de test Stripe. Actualiser le compte de test après réception des webhooks et vérifier que le retour de Checkout à lui seul ne suffit pas.

Le guide du SDK installé (`stripe` 23.3.0, `README.md`, rubriques TypeScript et webhook signing) et ses déclarations d’API ont servi de référence locale. Lors des essais externes, consulter les guides officiels sur les [abonnements et webhooks](https://docs.stripe.com/billing/subscriptions/webhooks), [vérification de signature](https://docs.stripe.com/webhooks/signature) et [suppression de client](https://docs.stripe.com/api/customers/delete).
