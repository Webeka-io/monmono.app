# Lancement de Mon Mono Premium

**Version Gateway.** Les cinq lots ci-dessous sont déjà représentés par des versions différentes dans la base historique. Comparer les objets avant de préparer uniquement les [extensions de coûts et du Studio](gateway-monmono.md). Garder les ventes fermées et ne pas activer les anciennes clés.

La validation porte sur le code et sur des données locales fictives. Les opérations sur les comptes réels, la base distante, les fournisseurs et la diffusion ont leurs propres autorisations. L’ouverture des paiements ne démarre ni le coach ni la production de vidéos.

## Version et base

Vérifier la révision effectivement déployée dans Vercel, les migrations **et** les objets déjà présents dans le projet MonMono. Une installation manuelle peut avoir créé des tables sans enregistrer la migration. Suspendre l’application du SQL en cas de divergence, comparer les définitions et préparer une migration de rapprochement. Sauvegarder la base. Sur une installation neuve, respecter tous les fichiers horodatés de `supabase/migrations/`. Sur une installation existante, appliquer uniquement les migrations manquantes.

| Ordre après les 17 migrations précédentes | Changement |
| --- | --- |
| `20261217000100_stripe_terms.sql` | Rythme de règlement, portée du compte Stripe, ancre et preuve d’acceptation |
| `20261217000200_quotas.sql` | Réservations et consommation par formule et par période |
| `20261217000300_invoices.sql` | Historique des règlements et rapprochement, attribution sous condition |
| `20261217000400_paco_costs.sql` | Tarifs, coûts réservés, alertes et demandes de rétractation |
| `20261217000500_rentabilite.sql` | Journal des dépenses et scénarios privés du simulateur |

Les migrations sont additives et remplacent des fonctions existantes. Conserver les schémas privés hors de la Data API. Vérifier les droits des rôles de service, la séparation des clés et l’accès administrateur avant toute ouverture.

## Changements pour les élèves

| Ressource | Ancienne limite par défaut | Découverte | Premium, toutes durées |
| --- | --- | --- | --- |
| Questions | 5 par jour en gratuit, 50 en accès complet | 3 par jour et 30 par mois | 30 par jour et 300 par mois |
| Analyses et corrections IA | 12 par jour | 2 par mois | 30 par mois |
| Dictée | Accès complet uniquement, 10 par jour | 1 au total | 10 par jour et 30 par mois |
| Direct | 2 minutes d’initiation par compte et durée selon droits | 2 minutes à vie | 20 minutes par mois |

Le [détail des périodes](quotas.md) distingue les mois de service des mois civils. Une résiliation en fin de période préserve la période payée. Une rétractation donne lieu à une demande et à un reçu séparés. Le traitement humain et les remboursements restent à organiser. La semaine découverte se règle par une date ISO fixe dans `PACO_TRIAL_START`. Elle accorde aux nouveaux comptes confirmés 168 heures à compter de leur création, sans prélèvement, avec les mêmes 120 secondes à vie pour la voix. Le retour au gratuit ne réinitialise pas ces secondes.

## Décisions avant ouverture

Le statut **validé** vise la recette locale. **À configurer** signale une opération dans l’environnement cible. **Bloquant** signifie que la fonction citée doit rester fermée en l’absence du prérequis.

| Statut | Domaine | Contrôle |
| --- | --- | --- |
| Validé | Application et droits | Compilation, isolation de comptes, essais, échéances, contrôles concurrents, reçus, suppression et parcours de résiliation locaux. |
| Bloquant | Version hébergée | Déployer la version multi-durée et ses migrations vérifiées avant d’exposer les paiements. Identifier la branche de production et le domaine canonique. |
| À configurer | Environnements | En Preview, base dédiée hors production, `SUPABASE_PREVIEW_PROJECT_REF` et prix de test seulement. En production, choisir les mêmes noms de variables avec uniquement les objets réels du bon compte. Aucun transfert de clé entre environnements. |
| Bloquant | Stripe | Suivre le [guide direct](stripe-production.md). Vérifier `STRIPE_MODE`, `STRIPE_SECRET_KEY`, `STRIPE_ACCOUNT_ID`, `STRIPE_PRODUCT_ID` et les trois identifiants `STRIPE_PRICE_PREMIUM_1M`, `STRIPE_PRICE_PREMIUM_3M`, `STRIPE_PRICE_PREMIUM_6M`. Montants TTC de 9,99 €, 24,99 € et 39,99 € débités par période. |
| Bloquant | Webhook | Vérifier les [28 événements](stripe-production.md#événements-à-cocher), la version du SDK, le POST signé sans redirection vers `/api/billing/webhook` et `STRIPE_WEBHOOK_SECRET`. |
| Bloquant | Portail client | Vérifier que `STRIPE_PORTAL_CONFIGURATION_ID` désigne le [portail dédié](stripe-production.md#3-configure-le-portail-dédié-à-mon-mono) en production. Conserver une fiche client distincte par élève pour Mon Mono. Exécuter `pnpm stripe:catalogue --check` en lecture seule avec `BILLING_SALES_ENABLED=false`. |
| Bloquant | Cadre de vente | Valider TVA, règles de rétractation, renouvellement, prix, support et versions des CGV. Renseigner `BILLING_CGV_VERSION`, les trois URL, `BILLING_LEGAL_APPROVED` et, après accord, `BILLING_LIVE_AUTHORIZED`. Préserver le consentement spécifique de chaque achat. |
| Bloquant | Notifications transactionnelles | Vérifier le domaine expéditeur et la livraison, `BILLING_EMAIL_FROM`, `BILLING_RESEND_KEY`, `BILLING_EMAIL_ENABLED`. Organiser la [reprise des confirmations](billing.md). Les rappels Studio et élève sont distincts et facultatifs. |
| À configurer | Gestion | Vérifier le rôle Studio `admin`, la session confirmée, les accès à `/admin/rentabilite` et aux remboursements, et l’absence d’accès des éditeurs et des élèves. Saisir charges, taxes et frais justifiés. Contrôler les périodes sans données. |
| Validé | Consentements | Refus et retrait publicitaires, absence d’appel IA avant accord et geste d’envoi, alternative manuelle et vérification des droits côté serveur. Les choix publicitaires et l’accord de traitement du récit restent distincts. |
| Bloquant | Coach et voix | Vérifier le périmètre et les crédits Vercel, les tarifs, le change, les plafonds, la confidentialité et les droits sur la voix. [Procédure Gateway](gateway-monmono.md). |
| À configurer | Première vente | Ouvrir `BILLING_SALES_ENABLED` en dernier. Surveiller facture, règlement, retour webhook, échéance, confirmation et registre. Rapprocher les écarts depuis [Administration → Rentabilité](rapprochement.md). Ne jamais réclamer un second règlement avant vérification. |
| Validé | Suspension locale | Fermer uniquement les nouvelles ventes avec `BILLING_SALES_ENABLED=false`, redéployer et traiter les sessions déjà ouvertes. Conserver webhooks, clés, échéances et résiliations. Garder une version compatible multi-durée. Ne supprimer ni migration ni compteur. |

## Services facultatifs

- **Coach**. Vérifier séparément les limites OpenAI et ElevenLabs. Les plafonds cumulés sont de 15 USD inclus, 3 000 crédits de synthèse et 10 € pour la voix, avec coupure au plus tard à la fin du 13 janvier 2027, heure de Paris. Les plafonds mensuels peuvent couper avant. Toute indisponibilité laisse le [parcours manuel](parcours-ia.md) accessible.
- **Studio**. Démarrer le [service privé](studio-worker.md) hors du serveur web. Vérifier la connexion de `paco_worker`, les kits et leurs empreintes, le stockage, la voix et l’accès au modèle. Autoriser chaque budget séparément. Le lot initial et la préparation hebdomadaire ont des enveloppes distinctes. Activer ensuite la [préparation](studio-automatisation.md), contrôler la semaine générée, puis le rappel privé. Chaque version à programmer exige une relecture humaine. Les [mémos privés](couverture-videos.md) sont exclus de ce circuit.
- **Diffusion**. Conserver la diffusion coupée durant la préparation. Vérifier le [scénario Make existant](studio-make.md), le domaine direct avec www, la connexion du module 3 et les comptes de destination. Effectuer un précontrôle avant toute activation autorisée. En cas d’incident, suspendre séparément la diffusion dans le Studio, le serveur et Make. Ne pas rejouer un résultat incertain. TikTok exige une décision distincte.
