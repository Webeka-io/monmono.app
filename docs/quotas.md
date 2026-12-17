# Crédits élève de Paco

**Reprise de la production existante.** Les scripts du socle ci-dessous décrivent une installation neuve. Pour une base déjà équipée, comparer le catalogue selon [la procédure Gateway](gateway-monmono.md) et conserver les opérations, les dates de début et les valeurs serveur plus restrictives. Une étape facturée n’est pas un nouveau crédit élève. La lecture du registre ne modifie aucun quota.

## Vérifier la configuration

Exécuter `pnpm quotas:show` depuis la racine. La commande charge les valeurs du processus et les complète avec `.env.local` s’il existe. La sortie indique la version `launch-2`, les capacités par formule et les noms des anciennes variables encore présentes. Elle ne contient aucune clé et n’interroge ni Stripe ni les fournisseurs.

| Fonction | Découverte | Premium 1, 3 ou 6 mois et pilote |
| --- | --- | --- |
| Réponse écrite | 3 par jour et 30 par mois | 30 par jour et 300 par mois |
| Analyse ou correction IA isolée à l’oral | 2 par mois | 30 par mois |
| Dictée d’un récit | 1 par compte à vie | 10 par jour et 30 par mois |
| Conversation vocale si disponible | 120 secondes à vie | 1 200 secondes par mois |
| Défi vidéo publié | Défi du jour | Catalogue publié compatible |

Les plafonds de chaque ligne s’appliquent simultanément. Les protections techniques des exercices restent séparées, avec 120 exercices par jour et 20 par minute. Les contenus publics, les parties invité et l’import conservent leurs propres règles. Le débrief manuel reste possible après épuisement d’un solde.

Les réglages serveur `PACO_V2_*` sont détaillés dans [le modèle d’environnement](../.env.example). Une valeur absente conserve le défaut. Une valeur nulle ou invalide désactive la capacité concernée. Exiger un entier décimal de 0 à 10 000, sans espace ni signe. Seuls 0 et 1 sont admis pour la dictée gratuite. `PACO_RATE_PER_MINUTE` règle la fréquence des tentatives par compte et fonction IA, 5 par défaut et 60 au maximum. Les échecs techniques comptent dans cette fréquence. Le plafond de fichier reste de 90 secondes et 4 000 000 octets au maximum. Le serveur lit le flux audio pour contrôler la taille, le format et la durée. Le budget, les consentements et la disponibilité technique peuvent restreindre le service indépendamment du solde pédagogique.

### Matrice des plafonds du serveur

Ces paramètres s’appliquent à l’application dans chaque environnement, y compris au serveur de test. Chaque exemple est aussi le défaut si la variable est absente. Conserver toute limite effective inférieure au défaut. Le worker ne débite pas ces compteurs.

| Variable | Exemple et défaut | Unité |
| --- | --- | --- |
| `PACO_V2_FREE_CHAT_DAY` | 3 | Réponses gratuites par jour de Paris |
| `PACO_V2_FREE_CHAT_MONTH` | 30 | Réponses gratuites par mois de Paris |
| `PACO_V2_FREE_ANALYSIS_MONTH` | 2 | Analyses gratuites par mois de Paris |
| `PACO_V2_FREE_TRANSCRIBE_LIFETIME` | 1 | Dictée gratuite sur la vie du compte |
| `PACO_V2_PREMIUM_CHAT_DAY` | 30 | Réponses par jour |
| `PACO_V2_PREMIUM_CHAT_MONTH` | 300 | Réponses par mois de droit |
| `PACO_V2_PREMIUM_ANALYSIS_MONTH` | 30 | Analyses et corrections admissibles par mois de droit |
| `PACO_V2_PREMIUM_TRANSCRIBE_DAY` | 10 | Dictées par jour |
| `PACO_V2_PREMIUM_TRANSCRIBE_MONTH` | 30 | Dictées par mois de droit |
| `PACO_RATE_PER_MINUTE` | 5 | Tentatives par compte, fonction et minute |

## Mise à niveau du socle sur une base neuve

1. Vérifier la migration Stripe `20261217000100_stripe_terms.sql`, puis appliquer `20261217000200_quotas.sql` avec les migrations suivantes de la version. Vérifier les droits de service et exécuter `pnpm quotas:show` dans le contexte cible. Conserver les ventes et fournisseurs réels désactivés pendant les essais.
2. Retirer les anciens réglages journaliers `PACO_FREE_CHAT_LIMIT=5`, `PACO_CHAT_LIMIT=50`, `PACO_ANALYSIS_LIMIT=12` et `PACO_TRANSCRIBE_LIMIT=10` après validation. La V2 les ignore, y compris si le compte conserve l’ancienne configuration. Le 12 journalier ne devient jamais un 12 mensuel. Conserver `PACO_RATE_PER_MINUTE` s’il est valide.
3. Vérifier `PILOT_ENABLED=true` et le droit individuel en base pour un pilote de test. `PACO_VOICE_PILOT_SECONDS` vaut 1 200 par défaut. Une ancienne limite plus restrictive reste appliquée si elle est explicitement configurée. Les 120 secondes gratuites déjà consommées restent acquises au registre vocal. Le temps utilisé par un pilote avant migration est conservé dans son mois de transition.
4. Les anciennes lignes de `public.quotas` restent intactes. Elles comptent dans la protection par minute et le contrôle de doublon. En l’absence de formule vérifiable sur ces lignes, la nouvelle grille démarre sans les imputer rétroactivement à un élève. Les opérations suivantes sont rattachées à une formule et une période dans `billing_private.quota_operations`. La suppression du compte efface ces opérations pédagogiques par cascade. Le suivi financier obéit à ses propres règles.
5. Pour suspendre les ventes, fermer `BILLING_SALES_ENABLED` en maintenant le webhook, les trois prix, le portail et la résiliation. Pour suspendre une fonction, utiliser son plafond à zéro puis revérifier la politique. Ne jamais effacer les compteurs ou annuler une migration pour corriger l’interface. Après la première vente multi-mois, garder le serveur compatible avec cette version de la synchronisation, de la résiliation et des quotas pendant tout repli. Un ancien serveur V1 ne sait pas isoler les périodes multi-mois.

## Dates et droits

Le serveur identifie le compte depuis la session. PostgreSQL relit les droits, utilise son horloge et prend le verrou du compte et de la ressource pendant la réservation. Une modification de droits détectée entre les deux lectures impose de recharger l’espace élève. Le mode de la base doit correspondre au mode de facturation. Une facture de test n’ouvre aucun droit réel.

Les jours et les mois gratuits ou pilotes suivent l’heure de Paris. Les mois Premium suivent l’ancre UTC initiale de Stripe, à l’intérieur de la période acquittée. Chaque intervalle comprend son début et exclut sa fin. Le 31 janvier à 13 h 15 UTC conduit au 28 ou 29 février à 13 h 15 UTC, puis au 31 mars à 13 h 15 UTC. Un semestre ouvre six enveloppes de 20 minutes, chacune à sa date. Aucune durée inutilisée ne se reporte. Un accès historique payé sans début vérifiable conserve ses droits jusqu’à l’échéance enregistrée, avec des plafonds écrits mensuels civils. Une facture et des bornes vérifiées restent nécessaires pour le direct Premium.

Un abonnement payé a priorité sur le pilote. Une résiliation programmée conserve l’accès acquis. Le retour au gratuit retrouve les compteurs de cette formule, y compris les essais à vie. Une régularisation dans le même mois payé reprend le solde de ce mois. Si la semaine de découverte est activée par `PACO_TRIAL_START`, les nouveaux comptes confirmés disposent des capacités pédagogiques Premium pendant les 168 heures qui suivent leur création. Ils restent sur les 120 secondes de direct du compte gratuit. La semaine de découverte et le pilote ne créent aucun abonnement.

Le défi du jour provient des défis approuvés et publiés pour les deux types de boîte. La sélection dépend de la date à Paris. Les nouvelles publications rejoignent la rotation au prochain minuit. À l’ouverture du catalogue, le premier défi est disponible immédiatement. Un contenu retiré cesse d’être accessible. Revoir la question ou recommencer ne remplace jamais le premier résultat et ne consomme aucun nouveau crédit.

## Comptage des opérations

- `GET /api/quotas` exige la session et l’en-tête `x-student` correspondant. Il renvoie le solde de chaque ressource, les bornes, la disponibilité de configuration et l’avertissement dès 80 %. La consultation est privée et ne réserve rien. L’état vocal reste géré par son registre séparé.
- `quota_v2` et `finish_quota_v2` sont réservées au rôle de service. La dictée utilise la ressource historique `audio`. Les demandes simultanées d’un même compte partagent les mêmes plafonds. Une réservation en attente occupe une unité pendant dix minutes au maximum. La réservation du coût intervient séparément avant transmission au fournisseur. Aucun verrou de quota ne reste ouvert pendant un appel externe.
- Une question est débitée juste avant sa première phrase filtrée. Une coupure après ce point conserve le débit. Une analyse indépendante est décomptée après validation du résultat. Une correction IA de l’oral consomme une analyse. Une transcription consomme une dictée. Demander ensuite une analyse utilise une analyse supplémentaire. Les tours du direct utilisent uniquement le temps de conversation.
- Les demandes sont liées à un compte, une fonction, un UUID et une empreinte SHA-256 du contenu avec l’identifiant du compte et la fonction. Les anciens clients sans UUID reçoivent un identifiant déterministe pour un même contenu. Les empreintes restent privées. Aucun texte de leçon ou fichier audio n’est enregistré dans le registre des quotas.
- Une réponse terminée du chat peut être relue. Un doublon ou un identifiant réutilisé avec un contenu différent est refusé avec HTTP 409. Après une panne ou une réservation orpheline, l’unité pédagogique redevient disponible pour une nouvelle opération explicite. L’ancien identifiant ne déclenche jamais une seconde inférence. Un coût fournisseur déjà engagé reste distinct de l’unité pédagogique.
- HTTP 429 distingue `quota` et `rate_limit`. Le serveur renvoie le solde et `Retry-After` lorsqu’une échéance existe. L’essai unique épuisé n’a aucune date de remise à zéro. HTTP 503 indique une indisponibilité technique ou de configuration. L’absence de session et le défaut d’autorisation restent distingués par HTTP 401 et 403.

## Recette locale

Sur Supabase local, lancer `pnpm exec tsx --test tests/quotas-v2.test.ts tests/voice-policy.test.ts` puis `pnpm exec tsx --env-file=.env.local --test tests/quotas-v2.integration.ts tests/videos.integration.ts tests/voice-ledger.integration.ts`. Ces intégrations créent des bases PostgreSQL jetables sur la boucle locale. Elles vérifient notamment l’historique avant migration, la concurrence, les changements d’heure, la dictée unique et les trois rythmes. Les suites `access.integration.ts`, `stream.integration.ts` et `ai.integration.ts` utilisent le projet Supabase local migré et, pour la dernière, Next local sans clé IA.
