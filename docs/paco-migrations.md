# Migrations du parcours élève

## Périmètre et prérequis

Ce lot cible la branche `work` issue de `4bae953` et une base **Supabase locale isolée** sous PostgreSQL 17. Les scripts de `main` à `2265504` ont été repris sélectivement. Plusieurs préfixes numériques sont communs aux deux branches avec des contenus différents. Une base déjà migrée depuis `main` demanderait une comparaison du catalogue et des empreintes des RPC avant tout portage.

Suivre [Supabase local](local.md) avec les ports 54321 et 54322, Auth et PostgREST. Garder la clé de service côté serveur. Les trois migrations d’origine créent les profils et le fil, la synchronisation de test puis le schéma privé Studio. Les registres de coût utilisent les rôles et les tables de contrôle déjà existants. Seul le schéma `public` est exposé à PostgREST. Aucune configuration Stripe, aucun tarif et aucun compte de démonstration ne sont créés ici.

Sur une base initialisée avec la branche de travail, utiliser la CLI Supabase locale depuis la racine du dépôt. Appliquer uniquement les versions en attente, en ordre numérique, avant le code qui les consomme.

```sh
supabase migration list --local
supabase migration up --local
```

| Préfixe SQL                        | Effet                                                                                                                                                    |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `20261216000200`, `20261216000300` | Exercices V2, préférences et identifiants des réservations. Le profil et les tentatives V1 restent en place.                                             |
| `20261216000700`                   | Registre privé des appels, accords et arrêt d’urgence.                                                                                                   |
| `20261217000150`, `20261217000200` | Colonnes de lecture des périodes et offres dans `entitlements`, quotas V2 et contrôles de concurrence. Aucun remplacement de `sync_billing`.             |
| `20261217000400`, `20261217000500` | Coûts et table privée du journal financier requise par le contrôle Gateway. Aucune interface de gestion commerciale supplémentaire.                      |
| `20261217130000`, `20261217135634` | Tarifs, provisions et rapprochement Gateway, vérification des privilèges et plafond global en USD. Une empreinte SQL inattendue interrompt la migration. |
| `20261218000100`                   | Préférences du fil, file d’attente, bilans et RPC de publication.                                                                                        |
| `20261218000300`                   | Décision quotidienne et réservation à l’écoute, sous les [plafonds existants](quotas.md).                                                                |
| `20261218000400`                   | Protection des tours oubliés contre les reprises tardives sur tous les appareils.                                                                        |

Le serveur et `quota_v2` conservent les périodes payées vérifiées. En mode test, une ligne historique active sans facture ni période payée garde son échéance `current_period_end` si la facturation de test est configurée. Aucun droit passé n’est déduit d’une facture absente en mode réel. Les droits pilotes existants restent conditionnés par `PILOT_ENABLED`. Sans tarifs, budgets et accès vérifiés, aucune synthèse payante n’est proposée.

## Journal et garanties d’écriture

Les comptes commencent avec `journal=false` et `written_only=false`. L’accord de discussion précède l’activation facultative des bilans. Le déclencheur d’insertion vérifie le rôle élève, le statut accepté, le compte, la révision du profil et la date d’accord avant de mettre un identifiant dans `paco_pending`. Il ne parcourt aucun ancien fil. La table `paco_days` contient des observations et des extraits de provenance, avec une clé primaire par compte et date.

La RPC de service verrouille les préférences et compare la version du journal. Les extraits doivent appartenir au tour signalé, dans la révision active. Pour une précision de date, le récit d’origine doit aussi provenir du même compte, dans les trente minutes précédentes et après la dernière borne de mémoire. Trois échecs isolent le tour concerné. Les autres récits peuvent avancer. Une édition concurrente peut renvoyer un conflit tant qu’un tour attend son traitement. Recharger le bilan avant de réessayer.

Les tables du journal et des offres ont une politique de lecture par propriétaire. Les mutations passent par les routes vérifiant la session et les fonctions réservées au serveur. L’oubli du fil efface aussi les bilans et les tâches en attente dans une transaction. La révocation de l’accord IA purge les bilans même lors d’une mise à jour directe du profil. La suppression du compte se propage par clés étrangères. Les compteurs de décision et justificatifs financiers ont leur propre [durée de conservation](paco-vocal.md).

Lors de l’oubli, `paco_privacy.forgotten_turns` conserve uniquement la clé du compte et une empreinte SHA-256 des deux UUID binaires du compte et du tour. Aucun message, texte haché ou horodatage n’entre dans cette table privée sous RLS. Elle est inaccessible aux clients et à la clé de service. Les déclencheurs vérifient chaque nouvel identifiant sous verrou de conversation, au niveau d’isolation habituel de PostgREST, `READ COMMITTED`. Le code `PT409` signale une tentative de réutiliser un tour effacé. Un autre compte peut utiliser le même identifiant indépendamment. Ces empreintes sont supprimées avec le compte. La protection commence aux oublis réalisés après cette migration.

## Repli et restauration

Suspendre les écritures et les traitements, fermer le budget des réponses vocales et rapprocher les opérations en cours. Sauvegarder la base. Exécuter chaque fichier intégralement avec le rôle propriétaire de la base de test, en s’arrêtant à la première erreur. Les scripts de repli se trouvent dans `supabase/rollback/`.

1. Exécuter `20261218000300_paco_replies.sql` pour restaurer le contrôle Gateway antérieur et mettre les décisions vocales à l’abri dans le schéma privé de la voix.
2. Exécuter `20261218000100_paco_journal.sql`. Ce repli coupe les écritures automatiques et retire les autorisations du journal. Les purges restent opérationnelles, y compris si l’ancien client oublie directement son fil.
3. Pour revenir au code antérieur aux quotas V2, exécuter `20261217135634_coach_prerequisites.sql`. Le script refuse le repli pendant une réservation active. Il conserve les preuves financières, les périodes et les données pédagogiques. Rétablir ensuite le code compatible. Les trois migrations historiques restent installées.

Pour remettre le parcours en service après un repli complet, exécuter successivement `restore_coach_prerequisites.sql`, `restore_paco_journal.sql`, puis le fichier `supabase/migrations/20261218000300_paco_replies.sql`. Cette dernière reprise est explicite car la migration a déjà été enregistrée par la CLI. Les messages saisis pendant le repli ne sont pas analysés rétroactivement. Vérifier les droits et les plafonds avant de rouvrir les traitements.

Conserver la protection des tours oubliés même lors d’un retour à un ancien client. Pour une maintenance SQL nécessitant sa suspension, exécuter `20261218000400_paco_forgotten.sql` du répertoire de repli uniquement après arrêt de toutes les écritures. Lancer `restore_paco_forgotten.sql` avant tout nouvel envoi ou oubli. Les deux opérations conservent les empreintes et leur suppression automatique à l’effacement du compte.

## Recette isolée

Lancer Next sur `http://127.0.0.1:3000` sans clés IA, puis `pnpm integration` dans un second terminal. La suite utilise des comptes fictifs locaux et crée aussi des bases PostgreSQL temporaires pour les tests SQL de concurrence, de provenance, de sécurité et de restauration. Le helper `tests/paco-database.ts` refuse les projets distants et limite le nettoyage à la base aléatoire du test. La simulation des coûts et des droits ne prouve aucun accès fournisseur.
