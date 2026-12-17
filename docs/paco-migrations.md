# Migrations du parcours élève

## Objectifs et vocaux par tour

Les trois migrations de cette évolution suivent `20261218000400_paco_forgotten.sql`. Appliquer les fichiers entiers dans l’ordre numérique sur une base isolée sauvegardée. Laisser les budgets et les attestations fermés. Vérifier le schéma de départ décrit plus bas et l’absence de versions locales divergentes. Aucune migration n’installe de tarif, de clé ni de mandat de dépense.

| Version | Effet |
|---|---|
| `20261218000500_paco_goals.sql` | Journal des objectifs et finalisation atomique du tour. Réconciliation des sources et droits de lecture par propriétaire. |
| `20261218000600_paco_reply_turns.sql` | Décision par compte et tour, reprise des consommations connues de Flash, limites et MP3 privés, réécoutes et révocations. |
| `20261218000700_paco_reply_gateway.sql` | Réservation et justificatifs financiers spécifiques à la synthèse v4 du fil. |

Après 00700, la requête d’empreinte ci-dessous doit renvoyer `74d34675d35c4e2c8717885d269750bd`. Les empreintes et procédures historiques de la section suivante s’appliquent uniquement aux étapes antérieures. Ne pas exécuter les anciens replis du journal ou de Flash sur le schéma par tour.

Pour revenir à la version précédente, suspendre les nouvelles synthèses et les écritures concernées, attendre la fin des demandes et rapprocher les provisions. Prendre une sauvegarde et rétablir le code compatible avec le mode écrit. Exécuter dans `supabase/rollback/` les scripts portant ces trois mêmes noms, en ordre **00700 → 00600 → 00500**. Ce repli fonctionnel conserve les fichiers, compteurs, tarifs, objectifs, dépenses et déclencheurs d’effacement. Il laisse les anciens tirages désactivés.

Pour restaurer, exécuter `restore_paco_goals.sql`, `restore_paco_reply_turns.sql`, puis `restore_paco_reply_gateway.sql` dans ce même répertoire. Remettre le code compatible. Contrôler les droits de lecture, la réécoute d’un fichier existant et l’historique avant de rouvrir les écritures. Les budgets et attestations restent à la charge du propriétaire. Ne pas rejouer les migrations d’installation. Le test de repli combiné de `tests/voice-reply.integration.ts` vérifie la conservation des données.

## Freemium dès l’inscription

Après 00700 et les contrôles de reprise, appliquer séparément [00800](../supabase/migrations/20261218000800_freemium.sql) au moteur de quotas. Cette migration ne modifie ni le registre vocal ni la réservation Gateway. Voir [les règles de bascule et de repli](billing.md#freemium-dès-linscription).

## Base historique du journal avant 00500

Le parcours élève ajoute trois migrations après les 25 migrations historiques de `main` à `2265504`. La dernière version antérieure attendue est `20261217135634_paco_gateway_usd_limit.sql`. Les schémas de facturation, les quotas, le registre vocal et le contrôle de dépenses Gateway doivent déjà être présents. Aucun tarif ni compte de démonstration n’est créé par ces trois scripts.

Utiliser PostgreSQL 17 avec Supabase Auth et PostgREST. Garder la clé de service côté serveur et les schémas privés hors de la Data API. Pour la [recette locale](local.md), réserver les ports 54321 et 54322 à un projet isolé. L’ancien environnement de travail partiel doit rester séparé, car certains préfixes y désignent des scripts différents.

Vérifier le catalogue et la version de la fonction de réservation avant la migration vocale. Après une installation complète de `main`, la requête suivante renvoie `82c05ea54e2fc1123158032340f039c2`. Une empreinte différente bloque l’installation du vocal et nécessite de comparer la RPC avec celle du dépôt. Voir les [contrôles Gateway](gateway-monmono.md).

```sql
select md5(prosrc) as empreinte
from pg_proc
where oid = to_regprocedure('public.paco_gateway_action(text,text,jsonb)');
```

Appliquer les versions en attente dans l’ordre numérique avant le code qui les consomme. En local, exécuter les commandes suivantes à la racine du dépôt.

```sh
supabase migration list --local
supabase migration up --local
```

| Fichier dans `supabase/migrations/` | Effet                                                                                                  |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `20261218000100_paco_journal.sql`   | Ajoute les préférences du fil, les tours à traiter, les bilans et la RPC de publication.               |
| `20261218000300_paco_replies.sql`   | Ajoute la décision quotidienne et la réservation à l’écoute, sous les [plafonds existants](quotas.md). |
| `20261218000400_paco_forgotten.sql` | Empêche un ancien appareil de réinsérer un tour oublié.                                                |

Après migration, l’empreinte attendue de la même RPC est `2e02056ee59fec0c06858a21ce23335a`. Le serveur et `quota_v2` conservent les périodes payées vérifiées et les droits historiques déjà repris par les migrations de facturation. Les droits pilotes restent conditionnés par `PILOT_ENABLED`. Sans tarifs, budgets et accès vérifiés, aucune synthèse payante n’est proposée.

## Journal et garanties d’écriture

Les comptes commencent avec `journal=false` et `written_only=false`. L’accord de discussion précède l’activation facultative des bilans. Le déclencheur d’insertion vérifie le rôle élève, le statut accepté, le compte, la révision du profil et la date d’accord avant de mettre un identifiant dans `paco_pending`. Il ne parcourt aucun ancien fil. La table `paco_days` contient des observations et des extraits de provenance, avec une clé primaire par compte et date.

La RPC de service verrouille les préférences et compare la version du journal. Les extraits doivent appartenir au tour signalé, dans la révision active. Pour une précision de date, le récit d’origine doit aussi provenir du même compte, dans les trente minutes précédentes et après la dernière borne de mémoire. Trois échecs isolent le tour concerné. Les autres récits peuvent avancer. Une édition concurrente peut renvoyer un conflit tant qu’un tour attend son traitement. Recharger le bilan avant de réessayer.

Les tables du journal et des offres ont une politique de lecture par propriétaire. Les mutations passent par les routes vérifiant la session et les fonctions réservées au serveur. L’oubli du fil efface aussi les bilans et les tâches en attente dans une transaction. La révocation de l’accord IA purge les bilans même lors d’une mise à jour directe du profil. La suppression du compte se propage par clés étrangères. Les compteurs de décision et justificatifs financiers ont leur propre [durée de conservation](paco-vocal.md).

Lors de l’oubli, `paco_privacy.forgotten_turns` conserve uniquement la clé du compte et une empreinte SHA-256 des deux UUID binaires du compte et du tour. Aucun message, texte haché ou horodatage n’entre dans cette table privée sous RLS. Elle est inaccessible aux clients et à la clé de service. Les déclencheurs vérifient chaque nouvel identifiant sous verrou de conversation, au niveau d’isolation habituel de PostgREST, `READ COMMITTED`. Le code `PT409` signale une tentative de réutiliser un tour effacé. Un autre compte peut utiliser le même identifiant indépendamment. Ces empreintes sont supprimées avec le compte. La protection commence aux oublis réalisés après cette migration.

## Repli historique du journal avant 00500

Suspendre les écritures et les traitements, fermer le budget des réponses vocales et rapprocher les opérations en cours. Sauvegarder la base. Exécuter chaque fichier intégralement avec le rôle propriétaire de la base de test, en s’arrêtant à la première erreur. Les scripts de repli se trouvent dans `supabase/rollback/`.

1. Exécuter `20261218000300_paco_replies.sql` pour restaurer le contrôle Gateway antérieur et mettre les décisions vocales à l’abri dans le schéma privé de la voix.
2. Exécuter `20261218000100_paco_journal.sql`. Ce repli coupe les écritures automatiques et retire les autorisations du journal. Les purges restent opérationnelles, y compris si l’ancien client oublie directement son fil.
3. Rétablir le code compatible. Les droits historiques, les quotas et les registres financiers restent en place.

Pour remettre le parcours en service après un repli complet, exécuter `restore_paco_journal.sql` puis le fichier `supabase/migrations/20261218000300_paco_replies.sql`. Cette dernière reprise est explicite car la migration a déjà été enregistrée par la CLI. Les messages saisis pendant le repli ne sont pas analysés rétroactivement. Vérifier les droits et les plafonds avant de rouvrir les traitements.

Conserver la protection des tours oubliés même lors d’un retour à un ancien client. Pour une maintenance SQL nécessitant sa suspension, exécuter `20261218000400_paco_forgotten.sql` du répertoire de repli uniquement après arrêt de toutes les écritures. Lancer `restore_paco_forgotten.sql` avant tout nouvel envoi ou oubli. Les deux opérations conservent les empreintes et leur suppression automatique à l’effacement du compte.

## Recette isolée

Lancer Next sur `http://127.0.0.1:3000` sans clés IA, puis `pnpm integration` dans un second terminal. La suite utilise des comptes fictifs locaux et crée aussi des bases PostgreSQL temporaires pour les tests SQL de concurrence, de provenance, de sécurité et de restauration. Le helper `tests/paco-database.ts` refuse les projets distants et limite le nettoyage à la base aléatoire du test. La simulation des coûts et des droits ne prouve aucun accès fournisseur.
