# Configurer Stripe en bac à sable

Pour encaisser sur le site public, suivre le [guide de production directe](stripe-production.md).

La clé API seule ne débloque pas les ventes. Commence dans le [Dashboard Stripe](https://dashboard.stripe.com/) en **bac à sable**, avec des comptes fictifs. Le nouveau compte démarre en Freemium, sans carte. Les droits Premium demandent un paiement vérifié.

## 1. Choisir le bon environnement

Utilise le [serveur local](local.md) avec une base Supabase locale et ses migrations. Le contrôle de déploiement actuel impose en Preview Vercel `BILLING_ENABLED=false`, `BILLING_SALES_ENABLED=false` et l’absence de `STRIPE_SECRET_KEY`. Laisse cette Preview isolée.

- Dans Stripe, ouvre **Développeurs → Clés API** dans le bac à sable. Enregistre exclusivement une clé `sk_test_…` dans `STRIPE_SECRET_KEY` côté serveur, dans le fichier privé `.env.local`. Le serveur refuse `rk_test_…` et les clés publiques. Les clés `rk_live_…` et `sk_live_…` sont réservées au serveur de production.
- Copie l’identifiant du compte du bac à sable dans `STRIPE_ACCOUNT_ID` (préfixe `acct_`). Renseigne `STRIPE_MODE=test`, `BILLING_SALES_ENABLED=false`, `BILLING_LIVE_AUTHORIZED=false`. Si les anciennes variables sont présentes, retire-les de la configuration locale ou utilise `BILLING_MODE=test` et `BILLING_ENABLED=true`. Des valeurs contradictoires bloquent Stripe.
- Utilise `APP_URL=http://127.0.0.1:3000`, `SUPABASE_ENV=local` et les paramètres de la base locale. Ne copie aucun accès de production.

**Ne colle aucune clé dans un message, le dépôt, une variable NEXT_PUBLIC ou une capture.** Les secrets Stripe sont réservés au serveur. Si tu as seulement une clé réelle, récupère une clé de bac à sable pour ce test.

## 2. Créer le produit et les trois tarifs

Dans **Catalogue de produits → Ajouter un produit**, crée **Mon Mono Premium**. Choisis des prix récurrents en euros, montant fixe, taxes comprises et quantité 1. Crée les trois tarifs sur le même produit, sans essai Stripe et sans supplément. Utilise la fréquence personnalisée pour 3 et 6 mois.

| Ce que tu copies dans Stripe | Variable locale |
| --- | --- |
| Identifiant produit `prod_…` | `STRIPE_PRODUCT_ID` |
| Prix `price_…` à 9,99 € chaque mois | `STRIPE_PRICE_PREMIUM_1M` |
| Prix `price_…` à 24,99 € tous les 3 mois | `STRIPE_PRICE_PREMIUM_3M` |
| Prix `price_…` à 39,99 € tous les 6 mois | `STRIPE_PRICE_PREMIUM_6M` |

L’élève paie le total de la période. Si `STRIPE_PRICE_ID` existe déjà, il doit correspondre au tarif mensuel vérifié. Dans un environnement de développement autorisé, la commande `pnpm stripe:catalogue --apply-sandbox` peut aussi préparer ces objets en test avec les accès du bac à sable. La commande simple `pnpm stripe:catalogue` reste hors ligne.

## 3. Faire confirmer chaque paiement par Stripe

1. Utilise Stripe CLI connecté au bac à sable pour transférer les événements complets du compte de test vers `http://127.0.0.1:3000/api/billing/webhook`. Vérifie que la version des événements correspond au SDK, actuellement `2026-11-18.endive`.
2. Sélectionne les événements ci-dessous. Enregistre dans `STRIPE_WEBHOOK_SECRET` le **secret de signature** du transfert local. Il commence par `whsec_` et diffère de la clé API et du secret Webeka de production. Garde la sortie de Stripe CLI privée.

| Groupe                   | Événements pris en charge                                                                                                                                          |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Checkout                 | `checkout.session.completed`, `checkout.session.async_payment_failed`, `checkout.session.async_payment_succeeded`                                                  |
| Abonnements              | `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `customer.subscription.paused`, `customer.subscription.resumed` |
| Factures                 | `invoice.paid`, `invoice.payment_succeeded`, `invoice.payment_failed`, `invoice.payment_action_required`, `invoice.marked_uncollectible`, `invoice.voided`         |
| Client et frais          | `customer.deleted`, `charge.updated`                                                                                                                               |
| Remboursements et avoirs | `charge.refunded`, `refund.created`, `refund.updated`, `refund.failed`, `credit_note.created`, `credit_note.updated`, `credit_note.voided`                         |
| Litiges                  | `charge.dispute.created`, `charge.dispute.updated`, `charge.dispute.closed`, `charge.dispute.funds_withdrawn`, `charge.dispute.funds_reinstated`                   |

3. En bac à sable isolé, laisse `STRIPE_PORTAL_CONFIGURATION_ID` vide pour utiliser le portail par défaut du bac à sable. Pour reproduire la production, indique côté serveur l’identifiant de la [configuration dédiée](stripe-production.md#3-configure-le-portail-dédié-à-mon-mono) créée en test. Active l’historique des factures et la mise à jour de la carte. Désactive le lien de connexion public, les changements d’abonnement, la suspension et la résiliation dans Stripe. L’élève résilie depuis Mon Mono.

## 4. Tester avant d’encaisser

Contrôle le compte, le catalogue et le portail avec `pnpm stripe:catalogue --check` dans l’environnement de test. Cette commande utilise uniquement des GET et ne crée aucune session. Les vérifications du bac à sable ne prouvent pas les droits de la [clé restreinte de production](stripe-production.md#droits-de-la-clé-restreinte).

Pour une recette de paiement en bac à sable, active `BILLING_SALES_ENABLED=true` uniquement en local et redémarre le serveur. Teste les trois durées sur des comptes Freemium distincts, confirmés et hors pilote. Vérifie que le compte reste en Freemium après un abandon ou un paiement refusé. Utilise uniquement les [moyens de paiement de test Stripe](https://docs.stripe.com/testing). Vérifie dans Stripe un seul abonnement et une livraison HTTP 2xx. Dans Mon Mono, vérifie le montant, la date de fin, la facture puis la résiliation. Un simple retour de Checkout ne suffit pas à ouvrir les droits. Referme les ventes locales après la recette.

## 5. Conditions pour un futur lancement

La production reste fermée. Il faudra valider le compte Stripe réel, les documents et courriels, la base et la version de l’application, puis configurer séparément tous les identifiants réels et une destination distincte sur `https://www.monmono.app/api/billing/webhook`. Aucun identifiant de test ne se réutilise en réel.

Le serveur attend `STRIPE_MODE=live`, `BILLING_LIVE_AUTHORIZED=true`, la validation des CGV et des accès d’assistance et de rétractation (`BILLING_CGV_VERSION`, `BILLING_CGV_URL`, `BILLING_SUPPORT_URL`, `BILLING_WITHDRAWAL_URL`, `BILLING_LEGAL_APPROVED`), les confirmations transactionnelles (`BILLING_EMAIL_ENABLED`, `BILLING_RESEND_KEY`, `BILLING_EMAIL_FROM`) et enfin l’ouverture explicite des ventes. Le guide de facturation décrit les autres contrôles et la procédure de reprise.

Pour arrêter les nouvelles ventes tout en conservant la gestion des abonnés, régler seulement `BILLING_SALES_ENABLED=false` puis vérifier les sessions de paiement déjà ouvertes. Garder les webhooks, le portail, la synchronisation et la résiliation actifs.
