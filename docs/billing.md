# Mon Mono Premium, droits et facturation Stripe

La [migration Gateway](gateway-monmono.md) est indépendante des ventes et du portail dédié. Conserver les réglages Stripe, `BILLING_SALES_ENABLED=false` et la version des quotas. Une réservation IA, un rapprochement et un export de rentabilité ne passent jamais commande. Sur la base historique, contrôler les objets existants avant d’envisager une migration.

[Configurer Stripe en production](stripe-production.md) · [Préparer une branche de test séparée](stripe-demarrage.md) · [Vérifier le lancement](lancement.md)

**Les ventes sont fermées par défaut.** Le propriétaire peut tester le parcours avec une application et des comptes fictifs isolés. La validation locale ne donne aucune autorisation de vente réelle.

Le catalogue partagé de `lib/billing/catalogue.ts` associe trois durées à un seul Premium. Stripe prélève le total TTC en une fois lors de la souscription, puis à chaque échéance de même durée, jusqu’à résiliation. Chaque mois de service donne les mêmes droits, quelle que soit la durée choisie.

| Code autorisé | Variable serveur          |      Montant TTC débité | Équivalent mensuel | Économie sur la durée |
| ------------- | ------------------------- | ----------------------: | -----------------: | --------------------: |
| `premium_1m`  | `STRIPE_PRICE_PREMIUM_1M` |      9,99 € chaque mois |             9,99 € |                     — |
| `premium_3m`  | `STRIPE_PRICE_PREMIUM_3M` | 24,99 € tous les 3 mois |             8,33 € |                4,98 € |
| `premium_6m`  | `STRIPE_PRICE_PREMIUM_6M` | 39,99 € tous les 6 mois |     environ 6,67 € |               19,95 € |

Les équivalents mensuels servent à comparer les prix. Aucun achat annuel, essai payant, recharge vocale ou dépassement automatique. La résiliation se trouve dans [Paramètres → Mon abonnement](/app/parametres#mon-abonnement), avant le profil. Le compte gratuit et les bilans restent accessibles après la fin des droits payés, dans les limites de la formule gratuite.

## Freemium dès l’inscription

Tout compte élève démarre gratuitement, sans carte ni abonnement. Les comptes qui bénéficiaient de l’ancien essai passent en Freemium dès la prochaine vérification des droits. L’âge du compte, la confirmation de l’adresse et le retour de la page de paiement ne donnent aucun droit Premium. Seule une période payée vérifiée par le serveur ouvre Premium. À son échéance, l’élève retrouve son solde gratuit restant.

Les [limites des vocaux de Paco](quotas.md) sont de **5 vocaux et 1 000 caractères au total à vie** en Freemium, puis de **200 vocaux et 30 000 caractères par mois de service payé** en Premium. Le premier plafond atteint bloque la génération. Les réécoutes restent gratuites. Les appels en direct et la dictée ont chacun leur propre compteur.

Pour la mise à jour, retirer `PACO_TRIAL_START` des anciennes instances avant la bascule. Après 00700 et les contrôles historiques de reprise, appliquer [00800](../supabase/migrations/20261218000800_freemium.sql) selon le [guide de lancement](lancement.md). Les opérations des anciens essais restent dans l’historique. La migration ne réinitialise aucun solde et préserve les droits payés et pilotes. En cas de [repli](../supabase/rollback/20261218000800_freemium.sql), laisser l’ancienne variable absente.

Les CGV actualisées portent la version `2026-12-17-v2`. Faire valider cette révision avant d’ouvrir les ventes réelles. Les tests `tests/freemium.test.ts`, `tests/premium-trial.integration.ts` et `e2e/premium-trial.spec.ts` vérifient les droits et la désactivation de l’ancienne configuration.

## Pilote sans paiement

Le serveur identifie le compte Supabase puis lit ses droits sous RLS. Le visiteur dispose des contenus publics. L’offre gratuite donne accès au premier bilan, au débrief texte, au dernier objectif, au défi du jour et aux questions dans la limite prévue. Le pilote interne et Premium débloquent le suivi complet, la personnalisation et la préparation à l’examen. Les quotas vocaux dépendent de la formule. Les services IA et audio demandent leurs propres accès et l’accord de l’élève.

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

Le changement prend effet à la prochaine lecture serveur. Il ne modifie ni les droits d’administration ni les leçons, l’historique, les exports ou les données d’abonnement. Un pilote qui a aussi un abonnement garde séparément la gestion de ses factures et la possibilité de résilier.

## Quotas

Consulter [les règles de quotas et de transition](quotas.md). La commande `pnpm quotas:show` affiche la politique effective sans secret. La durée d’abonnement ne multiplie pas le budget mensuel.

## Préparer un environnement isolé

1. Choisir la branche et le projet Supabase de test. Vérifier [la configuration Auth](auth.md), les URL de retour, l’origine `APP_URL` exacte, sans chemin, et la séparation des projets. Utiliser uniquement des identités et moyens de paiement de test. En local, démarrer [la pile de développement](local.md) et appliquer les migrations manquantes avec `supabase migration up --local`.
2. Respecter l’ordre **de toutes les migrations** du dossier `supabase/migrations`. La base initiale et `20260702000200_billing_sync.sql` précèdent les changements Studio, entraînement, notifications et Paco Vocal. Puis `20261216000800_premium.sql` complète les droits, réservations, périodes, demandes et échecs. `20261216001110_invites.sql` ajoute la mesure facultative. `20261217000100_stripe_terms.sql` reprend les mêmes RPC sans surcharge, ajoute les colonnes d’offre, de compte Stripe et d’ancre de facturation et conserve les confirmations de souscription dans `billing_private.acceptances`. Les abonnements historiques sont rattachés au mois, sans fabrication de facture ou de paiement. La suite des migrations ajoute les périodes mensuelles et le [registre financier](rentabilite.md). Vérifier les noms appliqués et l’isolation avec deux comptes. Laisser `billing_private` hors de la Data API. Les anciens clients Stripe de test ne deviennent jamais clients réels par transfert d’environnement.
3. En prévisualisation Vercel, prendre une origine HTTPS stable et un projet Supabase Preview réservé à cette branche. Déployer les migrations dans l’environnement de test autorisé avant la version qui les lit. Vérifier que Stripe peut envoyer un POST signé directement au webhook sans écran Vercel, redirection, mise en cache ou authentification élève. Garder les autres accès privés.
4. Mettre les secrets uniquement dans le gestionnaire de secrets du contexte visé ou, en développement, dans le fichier local privé ignoré. Ne jamais les exposer dans le client, une capture, un journal ou un échange d’assistance. Checkout et le portail sont hébergés par Stripe. Ils ne nécessitent aucune clé Stripe publique.

| Portée                             | Réglages côté serveur                                                                                                                                                                                                                                                                          |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Désactivé                          | `STRIPE_MODE=off`, `BILLING_SALES_ENABLED=false`. Réservé à un environnement sans abonnés à gérer                                                                                                                                                                                              |
| Local ou Preview isolé             | `SUPABASE_ENV=local` ou `preview`, `STRIPE_MODE=test`. En Preview, renseigner la référence isolée `SUPABASE_PREVIEW_PROJECT_REF`. D’abord garder les ventes fermées                                                                                                                            |
| Objets du même environnement       | `STRIPE_ACCOUNT_ID`, `STRIPE_PRODUCT_ID`, les trois variables Price du tableau, `STRIPE_SECRET_KEY` et `STRIPE_WEBHOOK_SECRET`. La clé API et le secret de signature de la destination sont distincts                                                                                          |
| Anciens tarifs                     | `STRIPE_PREVIOUS_PRICE_IDS` facultatif, liste séparée par des virgules des anciens identifiants mensuels compatibles du même produit à 999 centimes TTC                                                                                                                                        |
| Nouvelles ventes                   | `BILLING_SALES_ENABLED=true` uniquement dans l’environnement de test préparé. Les autres garde-fous s’appliquent en plus                                                                                                                                                                       |
| Production future                  | Domaine Vercel canonique, `SUPABASE_ENV=production`, projet de production vérifié, `STRIPE_MODE=live`, objets réels et autorisation explicite `BILLING_LIVE_AUTHORIZED`. Conserver cette autorisation désactivée pendant la recette                                                            |
| Conditions supplémentaires en réel | `BILLING_CGV_URL`, `BILLING_SUPPORT_URL` et `BILLING_WITHDRAWAL_URL` en HTTPS, identifiant stable de la version des CGV dans `BILLING_CGV_VERSION`, validation `BILLING_LEGAL_APPROVED`, confirmation transactionnelle via `BILLING_EMAIL_ENABLED`, `BILLING_RESEND_KEY`, `BILLING_EMAIL_FROM` |

**Portail client.** En réel, `STRIPE_PORTAL_CONFIGURATION_ID` doit désigner côté serveur le [portail dédié à Mon Mono Premium](stripe-production.md#3-configure-le-portail-dédié-à-mon-mono). Si cette configuration manque ou échoue au contrôle, le serveur refuse l’accès au portail sans utiliser la configuration par défaut du compte. Préserver les réglages des autres activités. Réserver une fiche `Customer` distincte à chaque élève Mon Mono pour isoler ses factures et son moyen de paiement.

**Transition des anciennes variables**. Sans `STRIPE_MODE`, la paire `BILLING_ENABLED=true` et `BILLING_MODE=test` permet de maintenir les anciens tests mensuels. Pour migrer, configurer `STRIPE_MODE` et supprimer les deux anciens réglages ou les rendre concordants. En particulier, `BILLING_ENABLED=false` ou `BILLING_MODE=off` bloquent l’intégration tant qu’ils sont présents. Remplacer `STRIPE_PRICE_ID` par `STRIPE_PRICE_PREMIUM_1M` uniquement après vérification. Si les deux existent, ils doivent être identiques. Une référence historique reste exclusivement mensuelle. Ne pas mélanger clients, clés, signatures ou identifiants d’environnements distincts.

Après toute modification des variables dans Vercel, redéployer **l’environnement concerné**. Redémarrer aussi le processus d’exploitation qui exécute les commandes de suivi. Une autorisation de vente ne remplace ni la vérification des contrats et prestataires, ni le contrôle du produit Stripe.

## Configurer Stripe en test

La commande par défaut fonctionne hors ligne. Elle affiche les trois durées et leurs totaux, sans contacter Stripe. La préparation est réservée à un bac à sable autorisé. Le contrôle final est en lecture seule et vérifie l’appartenance au compte, les trois prix et la configuration active du portail. Il ne valide ni la livraison d’une notification ni un paiement.

```sh
pnpm stripe:catalogue
pnpm stripe:catalogue --apply-sandbox
pnpm stripe:catalogue --check
```

1. Dans le Dashboard, sélectionner le bac à sable de test. Vérifier le compte cible, puis configurer son identifiant et sa clé secrète de test. La préparation explicite `--apply-sandbox` liste les produits et les prix, réutilise les objets conformes et crée uniquement les éléments manquants. Elle s’arrête en cas d’ambiguïté. Reporter les identifiants retournés dans les variables du projet isolé. Le produit actif **Mon Mono Premium** a trois prix récurrents en EUR, intervalles de 1, 3 et 6 mois, montants de 999, 2 499 et 3 999 centimes, quantité 1 et taxe incluse (`inclusive`). Aucun palier, essai, remise, promotion ou conversion automatique. Examiner les abonnements associés avant toute intervention manuelle sur un ancien prix.
2. Contrôler dans Checkout hébergé le nom Mon Mono, l’affichage en français, la mention du paiement récurrent, la date ou règle du prochain prélèvement et le total TTC débité pour chaque durée. Le parcours est prévu pour la carte bancaire, sans autre option payante ni devise locale. La collecte automatique des taxes Stripe est désactivée dans cette intégration. Faire valider le marché réellement desservi, les obligations de TVA, le calcul, les références et mentions des factures. Le marquage `inclusive` ne suffit pas à valider ces obligations.
3. En test isolé uniquement, le portail par défaut du bac à sable reste utilisable si `STRIPE_PORTAL_CONFIGURATION_ID` est vide. Pour tester une configuration dédiée, indiquer son identifiant de test. Activer l’historique des factures et la mise à jour de la carte. Désactiver le lien public, les modifications d’abonnement, la suspension et la résiliation dans Stripe. Vérifier le retour à `/app/parametres#mon-abonnement` et la résiliation depuis Mon Mono.
4. Configurer les coordonnées et documents de facturation validés, les reçus de paiement et la relance des paiements refusés ou nécessitant une authentification. Vérifier les envois réels du prestataire uniquement sur des destinataires fictifs autorisés. Éviter les confirmations de résiliation en double avec la file Mon Mono.
5. Dans **Workbench → Webhooks**, créer une destination pour les événements du compte de cet environnement. Utiliser les événements complets compatibles avec le SDK installé (`stripe` 23.3.0, version `2026-11-18.endive`). Vérifier à nouveau cette version à chaque mise à jour. Pour une Preview, ajouter `/api/billing/webhook` à son origine HTTPS exacte. Le chemin de production prévu par le contrôle d’origine est **`https://www.monmono.app/api/billing/webhook`**. Avant toute ouverture future, confirmer le rattachement du domaine et l’absence de redirection HTTP sur cette URL.
6. Cocher les événements suivants. Copier le secret de signature de cette destination dans le gestionnaire de secrets prévu. En local uniquement, un transfert avec Stripe CLI depuis le bac à sable peut cibler `http://127.0.0.1:3000/api/billing/webhook`. La signature du transfert local a son propre secret. Éviter toute capture de sa sortie.

| Groupe                   | Événements pris en charge                                                                                                                                          |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Checkout                 | `checkout.session.completed`, `checkout.session.async_payment_failed`, `checkout.session.async_payment_succeeded`                                                  |
| Abonnements              | `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `customer.subscription.paused`, `customer.subscription.resumed` |
| Factures                 | `invoice.paid`, `invoice.payment_succeeded`, `invoice.payment_failed`, `invoice.payment_action_required`, `invoice.marked_uncollectible`, `invoice.voided`         |
| Client et frais          | `customer.deleted`, `charge.updated`                                                                                                                               |
| Remboursements et avoirs | `charge.refunded`, `refund.created`, `refund.updated`, `refund.failed`, `credit_note.created`, `credit_note.updated`, `credit_note.voided`                         |
| Litiges                  | `charge.dispute.created`, `charge.dispute.updated`, `charge.dispute.closed`, `charge.dispute.funds_withdrawn`, `charge.dispute.funds_reinstated`                   |

Le serveur vérifie la signature avec le secret de cette destination, la version du SDK, le mode et le compte propriétaire de la clé. Les événements Connect ne sont pas pris en charge. Pour les remboursements et litiges, le serveur relit la charge portant le lien client. Il synchronise séparément les droits et le registre financier avant d’acquitter un événement traité. Une erreur de l’un des traitements déclenche une réponse réessayable, même si l’autre traitement a réussi. Le remboursement partiel ajuste le revenu. Un remboursement intégral constaté sur la facture courante retire le droit associé. Vérifier les alertes dans le [tableau de rentabilité](rentabilite.md), notamment les renouvellements restés actifs après remboursement.

## Suivre le parcours d’un élève

**Souscription.** L’élève consulte l’offre, s’identifie si nécessaire, vérifie le récapitulatif et choisit explicitement de passer à Stripe. Le serveur résout le prix depuis le code choisi, fixe la destination et associe le client au compte vérifié. Chaque confirmation des CGV enregistrée comprend la date, le compte, le mode, la version du texte et la durée. Après identification, l’élève confirme à nouveau le montant affiché. Une seule réservation est permise par compte. Une session ouverte compatible est réutilisée. Une autre durée est refusée pendant la fenêtre de 24 heures suivant la tentative précédente. Reprendre le même parcours ou attendre son expiration. La page de retour lance une vérification bornée. Un retour, une URL de succès ou une session Checkout terminée n’accordent aucun droit. La signature est vérifiée sur le corps brut. Après relecture de Stripe, la synchronisation transactionnelle vérifie le client, l’abonnement, le tarif, la facture et le paiement de la période. Les révisions et références empêchent un événement ancien d’écraser une période plus récente. Un échec de paiement laisse la période déjà réglée aller à son terme. L’élève peut régulariser dans le portail.

**Paco Vocal.** Les 120 secondes gratuites sont attribuées une fois par compte vérifié, sans carte. Lorsqu’une conversation est disponible, chaque période mensuelle payée ouvre 1 200 secondes sans report, même si deux événements confirment la même facture. Le reliquat gratuit est suspendu puis retrouvé au retour à la formule gratuite. La réactivation d’un renouvellement ne recrédite rien. La dictée et les plafonds collectifs restent indépendants. Avant de promouvoir les appels, vérifier séparément [l’état du service](paco-vocal.md), les budgets, le prestataire et les droits. Le mode simulé ne permet aucune promesse de disponibilité réelle.

**Résiliation.** Dans **Paramètres → Mon abonnement**, choisir **Résilier votre contrat**, vérifier le compte et l’échéance puis **Confirmer la résiliation**. Revenir avec **Garder mon abonnement** laisse la formule intacte. La commande enregistre la notification horodatée puis programme `cancel_at_period_end=true`. Contrôler la relecture du même abonnement et la date d’effet. Le justificatif téléchargeable concerne la dernière résiliation confirmée. L’accès payé reste disponible jusqu’à l’échéance. Une facture déjà due reste à traiter. Avant l’échéance, **Réactiver le renouvellement** demande une confirmation distincte du prix et de la prochaine date. Après expiration, toute nouvelle souscription exige un nouveau consentement.

**Suppression du compte.** Proposer d’abord l’export puis avertir de la perte immédiate des droits et du suivi. Après réauthentification, la suppression doit être interrompue si l’arrêt des encaissements ou la propriété du client dédié ne peut être confirmé. La fermeture utilise le même verrou que Checkout, expire les sessions ouvertes et vérifie l’arrêt de la facturation. La suppression du Customer est limitée au mode test. En réel, le Customer et ses factures sont conservés. Vérifier séparément les obligations de conservation des pièces comptables.

## Exploitation et incidents

Suivre aussi la [procédure de rapprochement financier](rapprochement.md) pour les reprises du registre, les frais tardifs et les alertes comptables.

Réserver ces commandes aux opérateurs habilités, dans un environnement privé configuré pour le projet visé. En local et avec des données de test uniquement, utiliser les commandes suivantes.

```sh
pnpm exec tsx --env-file=.env.local scripts/billing-reconcile.ts status
pnpm exec tsx --env-file=.env.local scripts/billing-reconcile.ts sync
pnpm exec tsx --env-file=.env.local scripts/billing-reconcile.ts simulate-mail
```

- `status` affiche le mode et les contrôles de configuration, la dernière synchronisation, les erreurs, les demandes à rapprocher, les urgences et la file de courriels. Le code de sortie 1 indique une commande indisponible, le code 2 une alerte ou une reprise échouée. Surveiller aussi les journaux d’erreur épurés. Ne copier aucun identifiant de client ou corps de webhook dans les alertes.
- `sync` peut appliquer des modifications déjà demandées. Il relit aussi les comptes Stripe pour rattraper une notification manquée. En cas de panne, distinguer la notification reçue de la prise d’effet confirmée. Traiter sans délai une échéance inconnue ou à moins de 72 heures. Si une nouvelle période a commencé entre-temps, examiner la notification d’origine et toute somme prélevée à tort. Ne pas repousser silencieusement l’effet de la résiliation. Pour un litige, un remboursement ou une facture ambiguë, vérifier dans Stripe la période, le paiement et les écritures avant décision. Ne pas modifier à la main les droits pour contourner ce contrôle.
- `simulate-mail` traite les confirmations de test sans envoi externe. Pour une exploitation future autorisée, vérifier le domaine d’envoi Resend et une adresse expéditrice validée en `@monmono.app`. Prévoir une exécution supervisée de `pnpm exec tsx scripts/billing-reconcile.ts mail` avec les variables de production injectées par le gestionnaire de secrets. L’envoi direct en réel est complété par cette file pour les reprises et les changements via le portail. Une acceptation par Resend ne prouve pas la réception. Après cinq tentatives ou 23 heures, contrôler la situation chez le prestataire avant tout renvoi. Un échec de courriel ne réactive pas l’abonnement.
- Raccorder ces commandes au dispositif d’exploitation existant après vérification des tâches déjà planifiées. Contrôler régulièrement `status`, les files et les notifications Stripe. Prévoir une alerte humaine et des reprises avant échéance, avec une fréquence adaptée aux volumes et limites Stripe. Aucune planification supplémentaire n’est installée par ce guide. Les mesures facultatives distinguent vue, clic, démarrage du paiement et activation par contexte, sans coordonnées bancaires ni texte pédagogique.
- **Retour arrière**. Fermer uniquement les nouvelles ventes avec `BILLING_SALES_ENABLED=false` et redéployer. Vérifier les sessions Checkout déjà ouvertes et traiter celles qui doivent être expirées. Garder la configuration de gestion du même mode, les clés, la signature, le portail, le suivi des échéances et les confirmations. Vérifier qu’un abonné conserve ses droits et peut résilier. Conserver les migrations et les données de rapprochement. Après la première vente sur trois ou six mois, revenir uniquement à une version compatible avec les trois rythmes et les RPC de synchronisation. Ne jamais réinstaller l’ancien filtre mono-prix.

## Validations nécessaires avant toute vente réelle

Faire valider l’identité et les coordonnées du vendeur, le support, les CGV datées, les caractéristiques du service, les moyens de paiement, le prix final, le renouvellement, les documents sur support durable, les recours, la médiation, les conditions applicables aux mineurs et les traitements de données. Vérifier la lisibilité de l’obligation de paiement chez Stripe. Confirmer le fonctionnement des vidéos et appels effectivement annoncés.

La **résiliation** arrête les renouvellements à venir. La **rétractation** peut remettre en cause le contrat conclu. Qualifier juridiquement le service, le délai de principe de 14 jours, les exceptions éventuelles, l’exécution immédiate, les remboursements et l’information du consommateur. Aucune renonciation ne doit être présumée. Depuis le 19 juin 2026, lorsque le droit s’applique aux contrats conclus en ligne, vérifier la fonctionnalité gratuite de rétractation pendant toute la durée légale, avec identification du contrat, confirmation explicite et accusé de réception horodaté sur support durable. Le lien **Renoncer au contrat ici** doit pointer sur un parcours réellement utilisable. Sa présence seule ne fournit ni formulaire, ni instruction de la demande, ni remboursement. En cas de doute, garder les ventes fermées.

## Recette et références

```sh
pnpm exec tsx --test tests/access.test.ts tests/stripe-terms.test.ts
pnpm exec tsx --env-file=.env.local --test tests/access.integration.ts tests/stripe-terms.integration.ts
pnpm exec tsx tests/billing-settings.verify.ts "$(mktemp -d)"
```

Le dernier script monte la vraie carte des paramètres dans Chromium avec des réponses simulées et produit quinze captures aux largeurs 320, 390, 768, 1280 et 1440. L’intégration exige Supabase local. Vérifier aussi en bac à sable un achat en double onglet, un abandon, un refus, une authentification bancaire, une clôture d’onglet sans retour, une notification tardive et le retour depuis un navigateur externe en PWA. Avec un compte fictif ayant utilisé son temps gratuit, confirmer une seule période payée, résilier puis faire avancer une horloge Stripe compatible au-delà de l’échéance. Comparer les dates Stripe et l’heure du serveur de test. Vérifier l’absence de nouvelle facture payée, le solde gratuit restant et la conservation des bilans. Refaire le scénario de réactivation avant échéance et contrôler l’absence de débit immédiat. Les tests simulés seuls ne valident aucun de ces échanges externes.

Références consultées pendant l’implémentation, à contrôler de nouveau avant mise en vente.

- Stripe — [Checkout hébergé](https://docs.stripe.com/payments/checkout/build-subscriptions), [cycle des abonnements](https://docs.stripe.com/billing/subscriptions/overview), [événements](https://docs.stripe.com/billing/subscriptions/webhooks), [résiliation et réactivation](https://docs.stripe.com/billing/subscriptions/cancel), [portail](https://docs.stripe.com/customer-management/configure-portal).
- DGCCRF — [Résiliation en ligne pour les professionnels](https://www.economie.gouv.fr/dgccrf/actualites-dgccrf/resiliation-des-contrats-quels-changements-pour-les-professionnels), [délais et rétractation](https://www.economie.gouv.fr/dgccrf/les-fiches-pratiques/delais-de-reflexion-ou-de-retractation-comment-sappliquent-t-ils). Voir aussi [la vente à distance](https://www.economie.gouv.fr/particuliers/mes-droits-conso/bien-consommer/vente-distance-tout-savoir-sur-votre-droit-de-retractation).
