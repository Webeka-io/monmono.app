# Budget de Paco et preuves de coût

## Avant ouverture

Conserver `PACO_AI_MODE=off` et les ventes fermées pendant l’installation. Le registre élève requiert le schéma des quotas V2 vérifié et la migration additive `20261217130000_gateway_costs.sql`. Une version historique épinglée à `MONMONO_BILLING_SCHEMA=20261216` bloque les nouvelles générations Gateway. Ne lever ce verrou qu’après contrôle du schéma, de la sauvegarde et des autorisations. Le solde des quotas et le crédit direct historique restent inchangés.

**Administration → Rentabilité → Coûts et alertes → Diagnostic Gateway par service** indique le mode test ou réel, le périmètre, le type d’identité configuré, la validation déclarée de la route, le budget applicatif et la dernière réussite connue. L’affichage ne vérifie ni la facture de l’équipe, ni le solde de crédits Gateway, ni le droit d’un élève précis. Les droits, les accords, la révision du profil et les quotas se vérifient dans le parcours concerné. Consulter ce panneau ne déclenche aucune génération.

## Variables du registre

Toutes les variables ci-dessous sont réservées au serveur de l’application. Les exemples sont fictifs. Laisser à zéro les enveloppes en attente d’approbation. Définir les valeurs par environnement et contrôler le déploiement effectivement servi. Le worker dispose de ses propres budgets Studio.

| Paramètre | Rôle et unité | Exemple inactif ou local | Environnement et effet par défaut |
| --- | --- | --- | --- |
| `PACO_AI_GLOBAL_MONTHLY_CENTS` | Total IA élève, centimes EUR par mois civil de Paris | `0` | Test et réel. Absent ou invalide, tous les envois sont bloqués. |
| `PACO_AI_TEXT_MONTHLY_CENTS` | Questions, débriefs et corrections, centimes EUR par mois | `0` | Test et réel. Sans valeur positive, ces fonctions restent fermées. |
| `PACO_AI_TRANSCRIPTION_MONTHLY_CENTS` | Dictée seule, centimes EUR par mois | `0` | Test et réel. Sans valeur positive, saisie manuelle uniquement. |
| `PACO_VOICE_MONTHLY_BUDGET_CENTS` | Vocaux du fil, transcription, texte éventuel et synthèse des appels, centimes EUR par mois | `0` | Test et réel. Sans valeur positive, nouveaux appels fermés. |
| `PACO_GATEWAY_SCOPE` | Référence technique stable du portefeuille, non secrète, distincte du worker | `monmono-test` | Suffixe `-test` ou `-live` correspondant à la base. Sans périmètre cohérent, envois et rapprochements bloqués. |
| `PACO_GATEWAY_ENV` | Périmètre de facturation | `test` | Aucune valeur implicite. Doit correspondre au mode issu de la base. |
| `SUPABASE_SECRET_KEY` | Secret serveur existant pour la RPC et la dérivation de clés d’aperçu | Gestionnaire de secrets uniquement | Test et réel séparés. En son absence, accès privilégié indisponible. Une rotation invalide les aperçus en cours. |
| `PACO_DATABASE_URL` | Connexion privée du rôle Studio pour les contrôles admin et les tours vocaux | Gestionnaire de secrets uniquement | Test et réel séparés. Requise à distance et pour les tours réels. |
| `PACO_COACH_MAX_USD_CENTS`, `PACO_COACH_CREDITS_UNTIL`, `PACO_VOICE_MAX_CREDITS` | Ancien crédit direct, centimes USD, échéance et crédits voix | Laisser absents dans la nouvelle configuration | Aucun effet sur les enveloppes Gateway. Ancien maximum de 15 USD, échéance au 13 janvier 2027 inclus à Paris. |

Un centime vaut 10 000 micro-euros. Les plafonds valides sont des entiers strictement positifs d’au plus huit chiffres, sans signe ni zéro initial. Le plafond global et le poste sont vérifiés dans la même transaction avant chaque envoi. Les engagements déjà pris sur d’autres clés du même environnement comptent aussi. Les alertes locales sont à 80, 90 et 100 %. Prévoir en plus une enveloppe **à valider** de **30 USD par mois** pour la totalité de Mon Mono avec alertes à 50, 75 et 100 %. Aucune limite Gateway n’est appliquée par ce code. Ne pas configurer 30 USD par clé ou par processus. Vérifier la portée exacte des plafonds OIDC, des clés application et worker, et des éventuels comptes partagés. Conserver les recharges automatiques coupées.

## Initialiser les tarifs

1. Vérifier les prix réellement applicables à l’identité, à la devise, au modèle et au service standard. Vérifier les suppléments, le minimum et le pas de facturation de l’audio, ainsi que l’unité de la voix privée. Laisser la capacité fermée si la preuve manque.
2. Dans **Coûts et alertes → Tarifs de calcul et change**, sélectionner la modalité. Saisir une date d’effet actuelle ou future dans le fuseau de l’appareil, la source du tarif, le cours de gestion en **EUR pour 1 USD** et un code de source sans information personnelle. Contrat et fournisseur sont acceptés en réel. La simulation est réservée au test.
3. Saisir les montants en USD à l’unité, jusqu’à 12 décimales. Le texte comporte les prix d’entrée normale, d’entrée en cache et de sortie par jeton. L’audio utilise le prix par seconde, avec minimum et incrément en millisecondes. La synthèse utilise le prix par caractère. Le crédit direct historique ne finance aucune de ces lignes.
4. Fixer la réservation maximale par tentative en USD pour couvrir le coût majoré documenté. La base vérifie que le plafond couvre la requête avant envoi. Elle convertit la provision en micro-euros avec arrondi supérieur. Le simulateur utilise ce maximum prudent et au plus vingt tours par minute pour la voix. Un tarif absent empêche le chiffrage correspondant.
5. Contrôler l’aperçu puis confirmer. La version s’applique au plus tôt lors de l’écriture. Une date passée de plus de deux minutes est refusée. Répéter pour chaque modalité autorisée. Un changement de prix ou de change crée une version supplémentaire, sans conversion rétroactive. La liste montre les versions actives.

## Rapprocher un lot

Ouvrir **Administration → Rentabilité → IA par élève → Rapprocher les coûts IA**. L’action concerne le périmètre de l’application dans cet environnement et ignore les filtres de consultation. Le registre Studio reste indépendant.

1. Prévisualiser le premier lot. Au plus cinq justificatifs sont lus par `GET https://ai-gateway.vercel.sh/v1/generation?id=…` sous l’identité configurée. L’identifiant provient de la tentative liée côté serveur. Les contrôles portent sur le périmètre, le modèle, le fournisseur, l’identifiant et la proximité de la date, ainsi que le projet ou l’équipe si le relevé les fournit. La durée maximale de cette lecture est de 4,5 secondes pour le lot.
2. Vérifier l’écart entre estimation et débit et les motifs d’erreur. Le montant USD provient exclusivement de `data.total_cost`. Les champs `usage`, `gateway_cost` et les suppléments inclus ne sont jamais additionnés. Avec BYOK, le coût de référence amont ne prouve aucun paiement externe. Vérifier le compte autorisé, isoler toute route inattendue et conserver la part fournisseur en attente.
3. Confirmer l’aperçu dans les cinq minutes. Le serveur réautorise l’administrateur et vérifie une copie chiffrée et authentifiée du lot. Le navigateur ne choisit aucun montant ni identifiant de génération. Chaque ligne reçoit un bail SQL de trois minutes. Seules les lignes du lot encore éligibles et inchangées peuvent être soldées. Une écriture interrompue laisse le justificatif et l’engagement durables. Relancer la lecture après expiration du bail.
4. Les erreurs confirmées restent tracées et redeviennent éligibles après temporisation progressive, de 30 secondes à une heure, avec au plus huit prises de bail. Le traitement ne se lance pas en arrière-plan. Revenir volontairement au début pour les reprises ou après expiration du curseur d’une heure. Examiner les vingt dernières interventions dans **Coûts et alertes**. Vérifier les lignes épuisées ou sans identifiant de génération à partir des justificatifs disponibles, sans répartir un écart d’équipe entre les élèves.
5. Actualiser le rapport. Une tentative provisionnée à 0,10 €, estimée à 0,06 €, puis confirmée à 0,04 € retient **0,04 €** à sa date de service. Avant confirmation, l’exposition prudente reste de 0,10 €, dont 0,04 € au-delà de l’estimation. Au cours fictif de 0,920000 EUR par USD, 0,012500 USD donnent exactement 11 500 micro-euros. Sans cours, conserver le montant natif et signaler l’incomplétude en euros.

## Incidents et vérification

Un rejet pédagogique ou une coupure après envoi ne rembourse aucune dépense fournisseur. Seule l’absence d’envoi établie libère la provision. Les écritures de liaison, de mesure et de résultat pédagogique sont attendues et rejouables. Si aucune liaison ni mesure n’a pu être persistée après une panne, la réservation conservée en base reste visible pour contrôle manuel. Ne jamais régénérer pour rechercher un justificatif.

En cas d’incident, suspendre la capacité concernée ou arrêter l’inférence par `PACO_AI_MODE=off`. Conserver l’identité de consultation et les révisions de tarifs nécessaires au rapprochement, sans réactiver le financement historique. Ne pas rejouer le SQL, modifier les quotas ou ajouter une seconde charge pour une facture de crédits.

`pnpm exec tsx --test tests/ledger-gateway.test.ts` utilise uniquement des doubles HTTP. Les scénarios vérifient notamment les montants décimaux, le rejet des justificatifs incohérents, le BYOK, les indisponibilités et les doubles clics. Ces essais ne prouvent aucun débit réel.

## Chat et transcription du 17 décembre 2026

Le plafond pour le chat et les vocaux est de **15 USD par mois de Paris**, contrôles compris. La migration `20261217135634_paco_gateway_usd_limit.sql` bloque les nouvelles réservations au-delà de 14,95 USD dans la base réelle. Les 0,05 USD restants sont réservés aux essais isolés hors de cette base. Ce garde-fou porte sur le registre élève, tous portefeuilles réels confondus. Il ne couvre ni les requêtes externes au registre ni le Studio. Un essai hors registre doit tenir dans le reliquat des 0,05 USD. Le budget projet Vercel n’a pas pu être installé avec les droits disponibles. Aucun achat ni changement de recharge.

Le contrôle s’exécute sous le verrou des réservations avant l’envoi au fournisseur. Une tentative en attente reste provisionnée à son maximum. Un reçu confirmé sans BYOK la remplace par son coût en USD arrondi au micro-dollar supérieur. Les limites en euros de l’application continuent de s’appliquer en parallèle. Le global et chaque poste ont été initialisés à 1 395 centimes EUR, partagés entre le texte, la dictée et les réponses vocales. L’enveloppe globale s’applique à leur somme. Les appels restent fermés.

Prix initiaux du portefeuille `monmono-live`, source fournisseur au tarif standard, enregistrés par le déploiement avec une référence technique distincte de tout compte. Les changements ultérieurs passent par l’administration.

- GPT-4.1 mini sur OpenAI coûte 0,40 USD par million de jetons en entrée, 0,10 USD pour le cache et 1,60 USD en sortie. Provision de 0,030 USD pour au plus 65 536 jetons en entrée et 450 en sortie.
- GPT Transcribe sur OpenAI coûte 0,000075 USD par seconde. Décompte prudent à la seconde supérieure et provision de 0,008 USD pour au plus 90 secondes. Le WebM de contrôle de 6,44 secondes a été décompté à 7 secondes, soit 0,000525 USD.
- Change de gestion [BCE du 16 décembre 2026](https://www.ecb.europa.eu/stats/eurofxref/eurofxref-hist.xml), 1 EUR pour 1,0704 USD. Les reçus des deux modèles en environnement isolé ont confirmé un fournisseur OpenAI, sans BYOK. L’activation du fil ajoute uniquement le modèle ci-dessous.
- Eleven v4 standard utilise les crédits ElevenLabs de Mon Mono via Gateway. Le [contrôle réel](eleven-vocal.md) donne 0,00008 USD par caractère de référence. La provision reste de 0,024 USD par demande activée, même après un reçu BYOK à zéro frais Gateway. Le rapprochement affiche la référence fournisseur séparément du montant Gateway. Une facture externe demeure à vérifier.

Pour les synthèses réussies, la borne de référence par élève est `min(caractères du forfait, nombre de vocaux × 300) × 0,00008 USD`. Elle vaut 0,08 USD à vie pour Freemium (5 vocaux, 1 000 caractères) et 2,40 USD par période mensuelle Premium (200 vocaux, 30 000 caractères). Les tentatives incertaines restent couvertes par les provisions et les plafonds communs. Les deux enveloppes `PACO_REPLY_MONTHLY_CENTS` et `PACO_VOICE_MONTHLY_BUDGET_CENTS` de 1 395 centimes chacune s’inscrivent dans les 1 395 centimes globaux. Les coûts de dictée et de chat se comptent séparément.

Pour retirer immédiatement l’accès, fermer les enveloppes concernées ou définir `PACO_AI_MODE=off` puis redéployer et vérifier le domaine. Garder les tarifs, le registre et ses garde-fous en place. Tester le contrôle USD sur une base locale migrée avec `supabase/gateway-tests/usd-limit.sql` qui annule ses données d’essai.
