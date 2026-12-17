# Mon Mono Premium, droits et facturation Stripe

**Les ventes sont fermées par défaut.** Le propriétaire peut tester le parcours avec une application et des comptes fictifs isolés. La validation locale ne donne aucune autorisation de vente réelle.

Le catalogue partagé de `lib/billing/offer.ts` fixe le prix à **9,99 € TTC par mois**, avec renouvellement automatique. Aucun achat annuel, essai payant, recharge vocale ou dépassement automatique. La résiliation se trouve dans [Paramètres → Mon abonnement](/app/parametres#mon-abonnement), avant le profil. Le compte gratuit et les bilans restent accessibles après la fin des droits payés, dans les limites de la formule gratuite.

## Sept jours de découverte

Définir `PACO_TRIAL_START` côté serveur à l’instant de lancement de l’offre, en UTC au format ISO 8601 terminé par `Z`. Conserver cette date lors des redéploiements. Une valeur vide ou invalide désactive l’essai, y compris pour les comptes en cours de découverte.

L’essai s’applique aux comptes créés à partir de cette date, après confirmation de l’adresse e-mail. Les 168 heures commencent à la création du compte Supabase Auth. Une reconnexion, une confirmation tardive ou un changement du profil ne décale jamais la fin de l’essai. À l’échéance, le compte retrouve automatiquement ses droits gratuits. Les accès Pilote et les périodes payées gardent leurs propres règles.

L’élève peut utiliser les fonctions pédagogiques Premium disponibles et les quotas correspondants. Les appels à Paco consomment les **deux minutes gratuites à vie**, tous modes confondus. Le reliquat reste identique après l’essai. Seule une période payée vérifiée donne accès aux vingt minutes mensuelles. La dictée utilise son propre quota.

Le serveur vérifie les droits à chaque demande. Il n’inscrit aucun abonnement, ne demande aucune carte et ne déclenche aucun prélèvement. Les essais ne produisent aucune conversion d’achat. Les tests `tests/premium-trial.test.ts`, `tests/premium-trial.integration.ts` et `e2e/premium-trial.spec.ts` couvrent les bornes temporelles, l’identité et le retour à l’offre gratuite.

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

Le changement prend effet à la prochaine lecture serveur. Il ne modifie ni les droits d’administration ni les leçons, l’historique, les exports ou les données d’abonnement. Un pilote qui a aussi un abonnement garde séparément la gestion de ses factures et la possibilité de résilier.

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

## Préparer un environnement isolé

1. Choisir la branche et le projet Supabase de test. Vérifier [la configuration Auth](auth.md), les URL de retour, l’origine `APP_URL` exacte, sans chemin, et la séparation des projets. Utiliser uniquement des identités et moyens de paiement de test. En local, démarrer [la pile de développement](local.md) et appliquer les migrations manquantes avec `supabase migration up --local`.
2. Respecter l’ordre **de toutes les migrations** du dossier `supabase/migrations`. La base initiale et `20260702000200_billing_sync.sql` précèdent les changements Studio, entraînement, notifications et Paco Vocal. Puis `20261216000800_premium.sql` complète les droits, réservations, périodes, demandes et échecs. `20261216001110_invites.sql` ajoute la mesure facultative. Vérifier les noms appliqués et l’isolation avec deux comptes. Laisser `billing_private` hors de la Data API. Les anciens clients Stripe de test ne deviennent jamais clients réels par transfert d’environnement.
3. En prévisualisation Vercel, prendre une origine HTTPS stable et un projet Supabase Preview réservé à cette branche. Déployer les migrations dans l’environnement de test autorisé avant la version qui les lit. Vérifier que Stripe peut envoyer un POST signé directement au webhook sans écran Vercel, redirection, mise en cache ou authentification élève. Garder les autres accès privés.
4. Mettre les secrets uniquement dans le gestionnaire de secrets du contexte visé ou, en développement, dans le fichier local privé ignoré. Ne jamais les exposer dans le client, une capture, un journal ou un échange d’assistance. Checkout et le portail sont hébergés par Stripe. Ils ne nécessitent aucune clé Stripe publique.

| Portée                             | Réglages côté serveur                                                                                                                                                                                                                |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Désactivé                          | `BILLING_ENABLED=false`, `BILLING_MODE=off`, `BILLING_SALES_ENABLED=false`                                                                                                                                                           |
| Local ou Preview isolé             | `SUPABASE_ENV=local` ou `preview`, `BILLING_MODE=test`, `BILLING_ENABLED=true`. D’abord garder les ventes fermées                                                                                                                    |
| Objets du même environnement       | `STRIPE_PRODUCT_ID`, `STRIPE_PRICE_ID`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`. La clé API et le secret de signature de la destination sont distincts                                                                          |
| Anciens tarifs                     | `STRIPE_PREVIOUS_PRICE_IDS` facultatif, liste séparée par des virgules des anciens identifiants compatibles du même produit et au même prix                                                                                          |
| Autorisation de nouvelles ventes   | `BILLING_SALES_ENABLED=true` uniquement dans l’environnement de test préparé. Les autres garde-fous s’appliquent en plus                                                                                                             |
| Production future                  | Domaine Vercel canonique, `SUPABASE_ENV=production`, projet de production vérifié, mode `live`, objets réels et autorisation explicite `BILLING_LIVE_AUTHORIZED`. Conserver cette autorisation désactivée pendant la recette         |
| Conditions supplémentaires en réel | `BILLING_CGV_URL`, `BILLING_SUPPORT_URL` et `BILLING_WITHDRAWAL_URL` en HTTPS, validation `BILLING_LEGAL_APPROVED`, confirmation transactionnelle configurée via `BILLING_EMAIL_ENABLED`, `BILLING_RESEND_KEY`, `BILLING_EMAIL_FROM` |

Après toute modification des variables dans Vercel, redéployer **l’environnement concerné**. Redémarrer aussi le processus d’exploitation qui exécute les commandes de suivi. Une autorisation de vente ne remplace ni la vérification des contrats et prestataires, ni le contrôle du produit Stripe.

## Configurer Stripe en test

1. Dans le Dashboard, sélectionner le bac à sable de test. Dans **Catalogue de produits**, rechercher Mon Mono Premium et vérifier ses prix avant toute création. S’il manque, créer une seule fois le produit et un seul prix récurrent fixe par unité, **999 centimes EUR**, chaque mois, intervalle 1, quantité 1, taxe comprise explicitement (`inclusive`). Aucun palier, essai, remise, promotion ou conversion automatique. Garder le produit et le prix actifs. Enregistrer leurs identifiants côté serveur. Un prix erroné impose un nouveau prix conforme. Examiner les abonnements associés avant d’archiver l’ancien.
2. Contrôler dans Checkout hébergé le nom Mon Mono, l’affichage en français, la mention du paiement récurrent, la date ou règle du prochain prélèvement et le total TTC de 9,99 €. Le parcours est prévu pour la carte bancaire, sans autre option payante ni devise locale. La collecte automatique des taxes Stripe est désactivée dans cette intégration. Faire valider le marché réellement desservi, les obligations de TVA, le calcul, les références et mentions des factures. Le marquage `inclusive` ne suffit pas à valider ces obligations.
3. Dans les réglages de facturation, activer la configuration par défaut du **Portail client** pour l’historique des factures et la modification du moyen de paiement. Interdire changement de formule, quantité, remises et options supplémentaires. Si la résiliation est aussi proposée dans Stripe, choisir exclusivement **en fin de période**, sans questionnaire obligatoire ni offre de rétention. Conserver les domaines hébergés Stripe attendus par l’application. Tester le retour à `/app/parametres#mon-abonnement`.
4. Configurer les coordonnées et documents de facturation validés, les reçus de paiement et la relance des paiements refusés ou nécessitant une authentification. Vérifier les envois réels du prestataire uniquement sur des destinataires fictifs autorisés. Éviter les confirmations de résiliation en double avec la file Mon Mono.
5. Dans **Workbench → Webhooks**, créer une destination pour les événements du compte de cet environnement. Utiliser les événements complets compatibles avec le SDK installé (`stripe` 23.3.0, version `2026-11-18.endive`). Vérifier à nouveau cette version à chaque mise à jour. Pour une Preview, ajouter `/api/billing/webhook` à son origine HTTPS exacte. Le chemin de production prévu par le contrôle d’origine est **`https://www.monmono.app/api/billing/webhook`**. Avant toute ouverture future, confirmer le rattachement du domaine et l’absence de redirection HTTP sur cette URL.
6. Cocher les événements suivants. Copier le secret de signature de cette destination dans le gestionnaire de secrets prévu. En local uniquement, un transfert avec Stripe CLI depuis le bac à sable peut cibler `http://127.0.0.1:3000/api/billing/webhook`. La signature du transfert local a son propre secret. Éviter toute capture de sa sortie.

| Groupe                             | Événements pris en charge                                                                                                                                          |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Checkout                           | `checkout.session.completed`, `checkout.session.async_payment_failed`, `checkout.session.async_payment_succeeded`                                                  |
| Abonnements                        | `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `customer.subscription.paused`, `customer.subscription.resumed` |
| Factures                           | `invoice.paid`, `invoice.payment_succeeded`, `invoice.payment_failed`, `invoice.payment_action_required`, `invoice.marked_uncollectible`, `invoice.voided`         |
| Annulations de paiement et litiges | `charge.refunded`, `charge.dispute.created`, `charge.dispute.updated`, `charge.dispute.closed`                                                                     |

## Suivre le parcours d’un élève

**Souscription.** L’élève consulte l’offre, s’identifie si nécessaire, vérifie le récapitulatif et choisit explicitement de passer à Stripe. Le serveur fixe le prix et la destination, associe le client au compte vérifié et protège les demandes concurrentes. La page de retour lance une vérification bornée. Un retour, une URL de succès ou une session Checkout terminée n’accordent aucun droit. La signature est vérifiée sur le corps brut. Après relecture de Stripe, la synchronisation transactionnelle vérifie le client, l’abonnement, le tarif, la facture et le paiement de la période. Les révisions et références empêchent un événement ancien d’écraser une période plus récente. Un échec de paiement laisse la période déjà réglée aller à son terme. L’élève peut régulariser dans le portail.

**Paco Vocal.** Les 120 secondes gratuites sont attribuées une fois par compte vérifié, sans carte. Lorsqu’une conversation est disponible, chaque période mensuelle payée ouvre 1 200 secondes sans report, même si deux événements confirment la même facture. Le reliquat gratuit est suspendu puis retrouvé au retour à la formule gratuite. La réactivation d’un renouvellement ne recrédite rien. La dictée et les plafonds collectifs restent indépendants. Avant de promouvoir les appels, vérifier séparément [l’état du service](paco-vocal.md), les budgets, le prestataire et les droits. Le mode simulé ne permet aucune promesse de disponibilité réelle.

**Résiliation.** Dans **Paramètres → Mon abonnement**, choisir **Résilier mon abonnement**, vérifier le compte et l’échéance puis **Confirmer la résiliation**. Revenir avec **Garder mon abonnement** laisse la formule intacte. La commande enregistre la notification horodatée puis programme `cancel_at_period_end=true`. Contrôler la relecture du même abonnement et la date d’effet. Le justificatif téléchargeable concerne la dernière résiliation confirmée. L’accès payé reste disponible jusqu’à l’échéance. Une facture déjà due reste à traiter. Avant l’échéance, **Réactiver le renouvellement** demande une confirmation distincte du prix et de la prochaine date. Après expiration, toute nouvelle souscription exige un nouveau consentement.

**Suppression du compte.** Proposer d’abord l’export puis avertir de la perte immédiate des droits et du suivi. Après réauthentification, la suppression doit être interrompue si l’arrêt des encaissements ou la propriété du client dédié ne peut être confirmé. Vérifier séparément les obligations de conservation des pièces comptables.

## Exploitation et incidents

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
- **Retour arrière**. Fermer uniquement les nouvelles ventes avec `BILLING_SALES_ENABLED=false` et redéployer. Vérifier les sessions Checkout déjà ouvertes et traiter celles qui doivent être expirées. Garder la configuration de gestion du même mode, les clés, la signature, le portail, le suivi des échéances et les confirmations. Vérifier qu’un abonné conserve ses droits et peut résilier. Conserver les migrations et les données de rapprochement.

## Validations nécessaires avant toute vente réelle

Faire valider l’identité et les coordonnées du vendeur, le support, les CGV datées, les caractéristiques du service, les moyens de paiement, le prix final, le renouvellement, les documents sur support durable, les recours, la médiation, les conditions applicables aux mineurs et les traitements de données. Vérifier la lisibilité de l’obligation de paiement chez Stripe. Confirmer le fonctionnement des vidéos et appels effectivement annoncés.

La **résiliation** arrête les renouvellements à venir. La **rétractation** peut remettre en cause le contrat conclu. Qualifier juridiquement le service, le délai de principe de 14 jours, les exceptions éventuelles, l’exécution immédiate, les remboursements et l’information du consommateur. Aucune renonciation ne doit être présumée. Depuis le 19 juin 2026, lorsque le droit s’applique aux contrats conclus en ligne, vérifier la fonctionnalité gratuite de rétractation pendant toute la durée légale, avec identification du contrat, confirmation explicite et accusé de réception horodaté sur support durable. Le lien **Renoncer au contrat ici** doit pointer sur un parcours réellement utilisable. Sa présence seule ne fournit ni formulaire, ni instruction de la demande, ni remboursement. En cas de doute, garder les ventes fermées.

## Recette et références

```sh
pnpm exec tsx --test tests/access.test.ts
pnpm exec tsx --env-file=.env.local --test tests/access.integration.ts
pnpm exec tsx tests/billing-settings.verify.ts "$(mktemp -d)"
```

Le dernier script monte la vraie carte des paramètres dans Chromium avec des réponses simulées et produit quinze captures aux largeurs 320, 390, 768, 1280 et 1440. L’intégration exige Supabase local. Vérifier aussi en bac à sable un achat en double onglet, un abandon, un refus, une authentification bancaire, une clôture d’onglet sans retour, une notification tardive et le retour depuis un navigateur externe en PWA. Avec un compte fictif ayant utilisé son temps gratuit, confirmer une seule période payée, résilier puis faire avancer une horloge Stripe compatible au-delà de l’échéance. Comparer les dates Stripe et l’heure du serveur de test. Vérifier l’absence de nouvelle facture payée, le solde gratuit restant et la conservation des bilans. Refaire le scénario de réactivation avant échéance et contrôler l’absence de débit immédiat. Les tests simulés seuls ne valident aucun de ces échanges externes.

Références consultées pendant l’implémentation, à contrôler de nouveau avant mise en vente.

- Stripe — [Checkout hébergé](https://docs.stripe.com/payments/checkout/build-subscriptions), [cycle des abonnements](https://docs.stripe.com/billing/subscriptions/overview), [événements](https://docs.stripe.com/billing/subscriptions/webhooks), [résiliation et réactivation](https://docs.stripe.com/billing/subscriptions/cancel), [portail](https://docs.stripe.com/customer-management/configure-portal).
- DGCCRF — [Résiliation en ligne pour les professionnels](https://www.economie.gouv.fr/dgccrf/actualites-dgccrf/resiliation-des-contrats-quels-changements-pour-les-professionnels), [délais et rétractation](https://www.economie.gouv.fr/dgccrf/les-fiches-pratiques/delais-de-reflexion-ou-de-retractation-comment-sappliquent-t-ils). Voir aussi [la vente à distance](https://www.economie.gouv.fr/particuliers/mes-droits-conso/bien-consommer/vente-distance-tout-savoir-sur-votre-droit-de-retractation).
