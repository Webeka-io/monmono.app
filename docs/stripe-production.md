# Configurer Premium en production

Garde `BILLING_SALES_ENABLED=false` pendant la configuration et les contrôles sur **www.monmono.app**. Tu peux vérifier le catalogue et le portail sans créer de session de paiement. L’ouverture des ventes demande une autorisation distincte.

**Avant d’ouvrir les ventes**

La version à trois formules doit être déployée et ses migrations appliquées à MonMono. La clé API seule ne peut pas activer les achats dans l’ancienne version. Tu peux préparer Stripe dès maintenant.

## 1 Choisis ton compte Stripe réel

Ouvre le [Dashboard Stripe](https://dashboard.stripe.com/). Sors du bac à sable et désactive l’affichage des données de test. Vérifie le nom de l’entreprise, l’identité, le compte bancaire de versement et l’autorisation d’encaisser par carte.

Dans **Paramètres → Informations du compte**, relève l’identifiant `acct_…` de Webeka qui détient le produit Mon Mono. Le nom de l’équipe Webeka dans Vercel ne suffit pas à identifier ce compte Stripe. Dans [Développeurs → Clés API](https://dashboard.stripe.com/apikeys), privilégie une **clé restreinte dédiée à Mon Mono** `rk_live_…`. La clé secrète standard existante `sk_live_…` reste compatible et donne un accès beaucoup plus large. Ne modifie pas une clé partagée avec une autre activité.

Enregistre une seule de ces clés dans `STRIPE_SECRET_KEY`, côté serveur en **Production uniquement**. Aucune clé réelle en Preview, en local ou dans le navigateur. Une clé publique `pk_…` ne convient pas. Le [bac à sable](stripe-demarrage.md) utilise exclusivement `sk_test_…`.

### Droits de la clé restreinte

Pars des droits désactivés et vérifie les opérations suivantes sur le compte lui-même. Les chemins sont relatifs à `/v1`. Stripe peut regrouper plusieurs opérations sous un même droit. Vérifie aussi les lectures des objets inclus par `expand`.

| Parcours | Accès Stripe nécessaire |
| --- | --- |
| Compte et catalogue | Lecture de `GET /account`, des prix par `GET /prices/{id}` et du produit associé. Inclure les anciens prix mensuels conservés. |
| Portail dédié | Lecture de `GET /billing_portal/configurations/{id}` et création de session par `POST /billing_portal/sessions`. |
| Titulaire et droits | Lecture de `GET /customers/{id}`, `GET /subscriptions`, `GET /invoices` et `GET /invoices/{id}`. Inclure les lignes, les prix et les paiements des factures, dont `data.latest_invoice.payments` et `data.payments`. |
| Notifications, paiements et frais | Lecture de `GET /payment_intents/{id}` et `GET /charges/{id}`, y compris la dernière charge et son opération de solde `latest_charge.balance_transaction`. |
| Rapprochement des corrections | Lecture des remboursements `GET /refunds`, des avoirs `GET /credit_notes` et des litiges `GET /disputes`. |
| Suivi de Checkout et suppression du compte élève | Lecture de `GET /checkout/sessions` avec les lignes, expiration des sessions ouvertes par `POST /checkout/sessions/{id}/expire`. Les fiches client réelles sont conservées. |
| Résiliation, réactivation et suppression du compte élève | Écriture sur les abonnements par `POST /subscriptions/{id}` pour le renouvellement et `DELETE /subscriptions/{id}` pour l’arrêt immédiat lors d’une suppression de compte. |
| Nouvelles ventes uniquement | Création d’une fiche client par `POST /customers` et d’une session d’abonnement par `POST /checkout/sessions`. |

Ventes fermées, conserve les droits de gestion des abonnés, y compris les écritures de résiliation, de portail et d’expiration. Le droit d’écriture Checkout peut couvrir à la fois l’expiration et la création. Le serveur bloque les nouveaux achats avec `BILLING_SALES_ENABLED=false`. L’application ne demande aucune écriture directe sur les paiements, remboursements, versements, prix, produits, configurations de portail ou destinations webhook. Elle vérifie les signatures localement avec le secret de la destination.

**Compte partagé Webeka.** Les permissions de la clé portent sur des catégories de ressources et peuvent couvrir les autres activités. Réserve à Mon Mono sa clé, ses fiches client, son portail et sa destination webhook. Les notifications complètes peuvent concerner toute l’activité du compte. Pour identifier le client, le serveur doit parfois lire une charge, une facture ou une intention de paiement avant de vérifier son appartenance à Mon Mono. Il ignore les clients inconnus sans inscrire l’événement au registre. Évite toute journalisation des corps de requête ou de réponse.

**Restriction IP.** Si tu limites la clé par IP, autorise les adresses de sortie publiques fixes de toutes les régions Vercel utilisées et des processus de rapprochement autorisés. Les sorties Vercel peuvent varier sans option d’IP fixe. L’adresse du domaine, celle du navigateur et les IP d’envoi des webhooks ne déterminent pas la sortie du serveur. Vérifie la connectivité depuis chaque environnement autorisé avant la mise en service.

## 2 Crée un seul produit avec trois tarifs

Ouvre le [Catalogue de produits](https://dashboard.stripe.com/products). Réutilise le produit exact s’il existe, sinon clique sur **Ajouter un produit**. Nomme-le exactement **Mon Mono Premium**. Choisis un prix fixe récurrent en EUR, taxes incluses, par unité, sans période d’essai Stripe. Enregistre le premier tarif puis ajoute les deux autres au même produit.

| Variable Vercel           | Total TTC par prélèvement               |
|---------------------------|-----------------------------------------|
| `STRIPE_PRODUCT_ID`       | Identifiant du produit actif · `prod_…` |
| `STRIPE_PRICE_PREMIUM_1M` | 9,99 € tous les mois · `price_…`        |
| `STRIPE_PRICE_PREMIUM_3M` | 24,99 € tous les 3 mois · `price_…`     |
| `STRIPE_PRICE_PREMIUM_6M` | 39,99 € tous les 6 mois · `price_…`     |

Pour le trimestre et le semestre, choisis une fréquence personnalisée en **mois**, avec un intervalle de 3 ou 6. Copie les trois identifiants distincts. L’élève paie le total de sa période en une fois. Le renouvellement est automatique.

**À retenir** Aucun lien de paiement à créer. Le site ouvre Stripe Checkout après la confirmation de l’élève. Le compte démarre en Freemium, sans carte. Seul un paiement vérifié ouvre les droits Premium pour la période réglée.

## Relier les paiements au site

Le webhook permet à Mon Mono de confirmer la facture et d’ouvrir les droits, même si l’élève ferme la page juste après avoir payé.

## 3 Configure le portail dédié à Mon Mono

Crée ou réutilise une [configuration du portail client Stripe](https://docs.stripe.com/api/customer_portal/configurations) réservée à **Mon Mono Premium**. Laisse intacts le portail par défaut et les réglages partagés avec les autres activités.

- Vérifie `active=true`, `is_default=false`, `metadata.app=monmono` et `metadata.product` égal à `STRIPE_PRODUCT_ID`. Le portail doit appartenir directement au compte Stripe de l’application. Désactive la modification du profil client et le lien de connexion public (`login_page.enabled=false`).
- Fixe `default_return_url` à `https://www.monmono.app/app/parametres#mon-abonnement`. En test dédié, remplace le domaine par l’origine de test configurée dans `APP_URL`.
- Active l’historique des factures et la mise à jour de la carte. Désactive les changements de formule ou de quantité, la suspension et la résiliation dans Stripe. L’élève résilie dans **Mon Mono → Paramètres → Mon abonnement**.
- Réserve à chaque élève une fiche Stripe `Customer` propre à Mon Mono. Le portail affiche les factures de cette fiche. Avant l’ouverture, le serveur vérifie le propriétaire, les abonnements et les factures. Une facture indépendante ou liée à un autre produit bloque l’accès. La résiliation reste accessible depuis Mon Mono.

Enregistre l’identifiant `bpc_…` dans `STRIPE_PORTAL_CONFIGURATION_ID` côté serveur. En mode réel, si cet identifiant manque ou si la configuration est invalide, le portail reste indisponible. Le serveur ne bascule jamais sur le portail par défaut.

## 4 Crée une destination pour le site

Sur [Workbench → Webhooks](https://dashboard.stripe.com/webhooks), ouvre la destination existante de Mon Mono si elle convient, sinon choisis **Ajouter une destination**. Sélectionne les événements de **ton compte**, le format complet (snapshot) et la version `2026-11-18.endive` attendue par le SDK de cette version. Évite les événements Connect et le format réduit.

Sélectionne les 28 événements ci-dessous, puis **Endpoint webhook**. Colle cette adresse exacte avec www, sans barre finale.

`https://www.monmono.app/api/billing/webhook`

## Événements à cocher

- `checkout.session.completed`
- `checkout.session.async_payment_failed`
- `checkout.session.async_payment_succeeded`
- `customer.subscription.created`
- `customer.subscription.updated`
- `customer.subscription.deleted`
- `customer.subscription.paused`
- `customer.subscription.resumed`
- `invoice.paid`
- `invoice.payment_succeeded`
- `invoice.payment_failed`
- `invoice.payment_action_required`
- `invoice.marked_uncollectible`
- `invoice.voided`
- `customer.deleted`
- `charge.updated`
- `refund.created`
- `refund.updated`
- `refund.failed`
- `credit_note.created`
- `credit_note.updated`
- `credit_note.voided`
- `charge.dispute.funds_withdrawn`
- `charge.dispute.funds_reinstated`
- `charge.refunded`
- `charge.dispute.created`
- `charge.dispute.updated`
- `charge.dispute.closed`

**5 Copie le secret de signature.** Ouvre la destination enregistrée et révèle le secret commençant par `whsec_…`. Il va dans `STRIPE_WEBHOOK_SECRET`. Il est propre à cette destination et diffère de la clé API.

Si la version d’API indiquée n’est pas proposée, garde les ventes fermées jusqu’à l’alignement du SDK et de la destination. Le serveur refuse les notifications incompatibles. N’ouvre pas la page du webhook dans ton navigateur pour conclure à une panne, Stripe y envoie des requêtes POST signées.

## Renseigner les clés en sécurité

Ouvre [Vercel → projet qui porte www.monmono.app](https://vercel.com/webeka), puis **Settings → Environment Variables → Add Environment Variable**. Choisis **Production** uniquement. Pour une ligne existante, utilise **… → Edit**. Enregistre les valeurs seules, sans guillemets. Marque les clés et le secret de signature comme sensibles.

## 6 Raccorde le site au compte réel

| Variable Vercel           | Valeur à saisir ou à récupérer                             |
|---------------------------|------------------------------------------------------------|
| `APP_URL`                 | `https://www.monmono.app`                                  |
| `SUPABASE_ENV`            | `production`                                               |
| `STRIPE_MODE`             | `live`                                                     |
| `STRIPE_ACCOUNT_ID`       | Compte réel de l’étape 1 · `acct_…`                        |
| `STRIPE_SECRET_KEY`       | Clé dédiée `rk_live_…` ou clé existante `sk_live_…`         |
| `STRIPE_WEBHOOK_SECRET`   | Secret de l’étape 5 · `whsec_…`                            |
| `STRIPE_PORTAL_CONFIGURATION_ID` | Portail dédié de l’étape 3 · `bpc_…`                  |
| `STRIPE_PRODUCT_ID`       | Identifiant `prod_…` de l’étape 2                          |
| `STRIPE_PRICE_PREMIUM_1M` | Identifiant `price_…` du tarif 9,99 €                      |
| `STRIPE_PRICE_PREMIUM_3M` | Identifiant `price_…` du tarif 24,99 €                     |
| `STRIPE_PRICE_PREMIUM_6M` | Identifiant `price_…` du tarif 39,99 €                     |
| `BILLING_LIVE_AUTHORIZED` | `true` au moment d’autoriser la connexion réelle           |
| `BILLING_SALES_ENABLED`   | `false` pendant la configuration et le déploiement initial |

Ne crée aucun secret avec le préfixe NEXT_PUBLIC. Vercel renseigne automatiquement VERCEL et VERCEL_ENV lorsque les variables système sont exposées. Le site attend VERCEL=1 et VERCEL_ENV=production. Conserve NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY et SUPABASE_SECRET_KEY de MonMono. Vérifie que NEXT_PUBLIC_SUPABASE_URL vaut `https://rnlcflixvukjyrkcpqof.supabase.co`, sans préfixe db.

## 7 Évite les conflits avec les anciens réglages

Si les lignes suivantes existent déjà dans Vercel, mets-les en cohérence avec la nouvelle version. Tu peux aussi les omettre sur une installation neuve.

| Variable Vercel             | Valeur à saisir ou à récupérer                                                             |
|-----------------------------|--------------------------------------------------------------------------------------------|
| `BILLING_ENABLED`           | `true` si la variable existe                                                               |
| `BILLING_MODE`              | `live` si la variable existe                                                               |
| `STRIPE_PRICE_ID`           | Le même identifiant que le prix mensuel, ou vide                                           |
| `STRIPE_PREVIOUS_PRICE_IDS` | Vide sans ancien tarif. Sinon, anciens prix mensuels compatibles séparés par des virgules. |

**Garde les secrets privés.** N’envoie aucune clé dans le chat, une capture, un dépôt Git, un fichier partagé ou une commande publique. Les points de suspension indiquent où retrouver la valeur réelle.

## Ouvrir les ventes au bon moment

## 8 Prépare les documents et les confirmations

Les trois pages sont intégrées à Mon Mono. Les valeurs à enregistrer en Production sont les suivantes.

```dotenv
BILLING_CGV_URL=https://www.monmono.app/cgv
BILLING_CGV_VERSION=2026-12-17-v2
BILLING_SUPPORT_URL=https://www.monmono.app/assistance
BILLING_WITHDRAWAL_URL=https://www.monmono.app/retractation
```

Le numéro de version identifie le texte en cours de validation. Garde `BILLING_LEGAL_APPROVED=false` et les ventes fermées jusqu’à validation de cette version. Toute nouvelle rédaction contractuelle demande une révision de `termsRevision` dans `lib/billing/policy.ts`, la mise à jour de la variable et une nouvelle validation. Vérifie le texte complet avec le vendeur et conserve une copie datée de chaque version.

Les neuf champs publics décrits dans `.env.example` renseignent l'identité et la forme du vendeur, son immatriculation, son adresse, la mention fiscale, le courriel et le téléphone du support, puis le nom, l'adresse et le site HTTPS du médiateur compétent. Renseigne exclusivement des coordonnées destinées à la publication. Le formulaire de rétractation reprend les coordonnées du vendeur. Vérifie le parcours en ligne et l'accusé de réception.

Publie les pages HTTPS de ton activité et fais valider leurs contenus, dont le prix TTC, la fréquence, le renouvellement, l’assistance et le droit de rétractation. Dans [Resend → Domains](https://resend.com/domains), vérifie le domaine **monmono.app** puis crée une [clé d’envoi](https://resend.com/api-keys). Ajoute dans Vercel les réglages ci-dessous.

| Variable Vercel          | Valeur à saisir ou à récupérer                                                                                       |
|--------------------------|----------------------------------------------------------------------------------------------------------------------|
| `BILLING_CGV_URL`        | Adresse publique des CGV approuvées                                                                                  |
| `BILLING_CGV_VERSION`    | Version datée, par exemple `2026-12-17-v2` · 64 caractères max. Lettres non accentuées, chiffres, point, tiret ou \_ |
| `BILLING_SUPPORT_URL`    | Lien HTTPS vers ton assistance                                                                                       |
| `BILLING_WITHDRAWAL_URL` | Lien HTTPS vers la procédure de rétractation                                                                         |
| `BILLING_EMAIL_FROM`     | Adresse autorisée terminant par `@monmono.app`, sans nom d’affichage                                                 |
| `BILLING_RESEND_KEY`     | Clé secrète d’envoi Resend · `re_…`                                                                                  |
| `BILLING_EMAIL_ENABLED`  | `true` une fois l’envoi configuré                                                                                    |
| `BILLING_LEGAL_APPROVED` | `true` uniquement après validation juridique réelle                                                                  |

## 9 Mets la bonne version en ligne

Après contrôle des deux migrations Gateway et du [schéma Freemium](lancement.md#version-et-base), sélectionne `MONMONO_BILLING_SCHEMA=20261217130000`. Le script de déploiement distingue trois situations.

- Sans `BILLING_LIVE_AUTHORIZED`, la connexion Stripe réelle reste désactivée.
- Avec `BILLING_LIVE_AUTHORIZED=true` et `BILLING_SALES_ENABLED=false`, la gestion des abonnements et la réception des notifications signées sont disponibles. Les clients Stripe extérieurs au registre de Mon Mono sont ignorés.
- Avec les deux indicateurs à `true`, la compilation exige en plus les trois liens exacts, la version, les mentions publiques, l'approbation réelle des CGV et les paramètres d'envoi. Le contrôle automatique de format ne prouve ni la conformité juridique ni la livraison des messages. Vérifie ces éléments avant l'activation.

Un changement de variable prend effet à la mise en service d'un nouveau déploiement. Contrôle le domaine public après la promotion.

Avant la fusion, rapproche les migrations de MonMono avec le dépôt. Applique uniquement les migrations manquantes dans l’ordre, après sauvegarde. Les cinq nouvelles migrations du 17 décembre couvrent contrats, quotas, factures, coûts et rentabilité. Préserve les données existantes.

Déploie la version à trois formules en gardant les ventes fermées. Vérifie dans **Vercel → Deployments** la bonne révision, le domaine www.monmono.app et les mentions **Ready · Production · Current**. Prévois les relances des confirmations et le suivi des factures. Le calcul automatique de taxes Stripe est désactivé dans ce parcours. Valide le traitement fiscal du TTC avant encaissement.

**10 Vérifie la configuration, ventes fermées.**

Avec la gestion réelle autorisée et les ventes fermées, exécute `pnpm stripe:catalogue --check` dans l’environnement privé de production. La commande utilise uniquement des GET Stripe pour le compte, les trois tarifs, les produits associés, les anciens tarifs éventuels et le portail dédié. Vérifie le mode réel et la fermeture des ventes. Si le contrôle échoue, corrige la configuration dédiée sans modifier les réglages partagés.

Pour une vérification ponctuelle depuis Vercel, limite `MONMONO_STRIPE_AUDIT=readonly` à la construction du candidat Production. La commande `pnpm exec tsx scripts/stripe-permissions.ts` exige la clé restreinte et la gestion réelle avec les ventes fermées. Elle confirme le compte, les tarifs avec leur produit et le portail. Pour les dix autres catégories, seules des lectures de listes avec une date de création strictement antérieure au 1er janvier 1970 à 00 h 00 min 01 s UTC sont émises. Le résultat doit être vide. Toute erreur bloque cette construction. Les journaux n'affichent que des catégories et des résultats sans identifiant. Aucune route publique de diagnostic n'est ajoutée.

Pour contrôler les autres lectures, utilise uniquement des identifiants déjà rattachés à Mon Mono et les filtres par client, abonnement, facture ou charge. Sans données correspondantes, indique les parcours non vérifiés. Évite les listes sans filtre sur le compte partagé. Un GET réussi ne prouve ni les droits d’écriture, ni la livraison du webhook, ni le bon fonctionnement d’un paiement. Vérifie les droits d’écriture dans le Dashboard sans créer de client, ouvrir de session ou modifier d’abonnement.

**Ouverture ultérieure, uniquement après autorisation explicite**

Passe uniquement `BILLING_SALES_ENABLED` à `true`. Enregistre puis ouvre **Deployments → … → Redeploy** sur la bonne version Production. Dès sa mise en ligne, les paiements sont réels. Sur [/premium](https://www.monmono.app/premium), les boutons visent un compte Freemium confirmé, profil terminé et hors pilote. Un tarif absent peut signaler un prix mal configuré.

**Première vente** Surveille la facture payée, les réponses 2xx dans Workbench et le droit Premium avec son échéance dans Mon Mono. Si le paiement est encaissé sans droit, ne fais pas payer une deuxième fois. Rapproche la facture et le webhook.

**Arrêter les nouvelles ventes** Remets `BILLING_SALES_ENABLED=false`, redéploie et contrôle les sessions déjà ouvertes. Laisse les clés, le portail, le webhook, les droits et la résiliation en service.
