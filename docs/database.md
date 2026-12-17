# Données et contrôle d’accès

## Installation et mise à niveau

Le [Studio Paco](studio-paco.md) ajoute une troisième migration, `20261216000100_studio.sql`, dans un schéma privé distinct. Les deux premières migrations créent les comptes et les droits historiques. Le parcours actuel requiert aussi les [migrations de Paco et leur procédure de repli](paco-migrations.md). Le schéma `studio` doit rester exclu de la Data API.

Suivre [Supabase local](local.md) pour démarrer la pile de développement et créer un fichier `.env.local` privé. La migration initiale `supabase/migrations/20260702000100_coach.sql` cible PostgreSQL 17 avec les rôles et le schéma Auth de Supabase. La migration suivante `supabase/migrations/20260702000200_billing_sync.sql` ajoute la synchronisation atomique du paiement, même si Stripe reste désactivé. Ces migrations ne contiennent aucun compte. Le catalogue pédagogique est versionné dans `lib/catalog.ts`. Sur une instance locale déjà initialisée, appliquer uniquement les migrations manquantes, dans l’ordre des préfixes numériques.

```sh
supabase migration up --local
pnpm exec tsx --test tests/db.integration.ts
```

La suite exige les ports locaux par défaut, Auth et PostgREST et refuse les autres cibles. Elle utilise des comptes Auth temporaires, deux sessions indépendantes et une clé publique sans session. Elle vérifie les autorisations de lecture et d’écriture, le périmètre des données exportables, le cloisonnement des messages, la concurrence, les quotas, le dédoublonnage des événements et la suppression en cascade. Le contrôle de la cohorte s’exécute dans une transaction annulée sur le port 54322 avec les paramètres locaux de la CLI. Si le mot de passe PostgreSQL local a changé, fournir `LOCAL_DB_PASSWORD` au processus de test.

Pour régénérer les types, partir d’une base locale migrée. La commande usuelle est `supabase gen types typescript --local --schema public`. Le fichier livré a été généré avec le moteur officiel Postgres Meta 1.1.1. Pour reproduire cette version avec les paramètres par défaut de Supabase local, depuis la racine du dépôt, sur une machine Node 22.16 ou plus récente avec npm et un répertoire d’outils privé, exécuter les commandes suivantes.

```sh
set -eu
tools="$HOME/.local/monmono-meta"
npm install --prefix "$tools" @supabase/postgres-meta@1.1.1
PG_META_DB_HOST=127.0.0.1 PG_META_DB_PORT=54322 \
  PG_META_GENERATE_TYPES=typescript PG_META_GENERATE_TYPES_INCLUDED_SCHEMAS=public \
  PG_META_GENERATE_TYPES_DETECT_ONE_TO_ONE_RELATIONSHIPS=true \
  node "$tools/node_modules/@supabase/postgres-meta/dist/server/server.js" > "$tools/generated.ts"
grep -q 'export type Database' "$tools/generated.ts"
cp "$tools/generated.ts" lib/database.types.ts
pnpm typecheck
```

Pour une prévisualisation autorisée, utiliser exclusivement un projet Supabase de test isolé et vérifier son identifiant au préalable. Sauvegarder la base avec un moyen de restauration éprouvé puis appliquer les migrations en attente dans l’ordre, avant l’application qui les consomme. Ne pas exécuter les scripts de données locales sur un projet distant.

Pour revenir en arrière, suspendre les écritures concernées, rétablir la dernière version de l’application compatible et conserver le schéma et les données. Corriger le schéma par une nouvelle migration additive et testée localement. Pour une première installation, désactiver la prévisualisation en laissant la base intacte. Si une restauration est indispensable, restaurer la sauvegarde dans une instance distincte et réconcilier les écritures postérieures à la sauvegarde avant toute bascule. Ne jamais réinitialiser une base distante.

## Modèle de stockage

- `profiles.data` regroupe le profil, l’étape d’accueil, la date prévue, les notes, le brouillon, les leçons et leurs observations et objectifs. Le contrat Zod se trouve dans `lib/model.ts` et `lib/coach.ts`. Le serveur traite le document comme une entrée non fiable. Le plafond de stockage est de 2 Mio par compte pour ce document. Le pilote privilégie une confirmation atomique et une seule version de chaque fait. À plus grande échelle, évaluer la séparation des leçons avec une migration conservant les identifiants.
- La première écriture utilise la révision 1. Chaque modification filtre par propriétaire et révision lue et incrémente cette révision. Si deux clients écrivent simultanément, une seule requête modifie la ligne. Les UUID des leçons assurent la déduplication d’une confirmation rejouée. Les exercices restent séparés dans `exercise_attempts`, avec une clé de tentative unique même pour les imports invités.
- Le couple propriétaire et identifiant du fil relie `messages` à `conversations`. Les deux rôles d’un tour partagent son identifiant. La révision permet de distinguer les échanges antérieurs à une modification du suivi.
- Les politiques RLS filtrent chaque table par le compte authentifié. Seul le document personnel est insérable et modifiable directement. Les corrections, messages, droits, événements et quotas nécessitent des opérations serveur vérifiées. La suppression du compte Auth supprime en cascade les données rattachées. La clé de service contourne la RLS et doit rester côté serveur.
- `reserve_quota` et `finish_quota` ne sont exécutables par aucun client élève. La réservation sérialise les demandes par compte et fonctionnalité, avec une limite par jour civil à Paris et une limite glissante par minute. Dans le chat, le débit précède la première phrase non vide. Si le débit échoue, aucun texte ne sort. Une coupure pendant la confirmation peut donc compter si PostgreSQL valide le débit avant la fermeture du flux. Les statistiques de fin de génération ne changent jamais cette décision. Une réservation laissée en attente expire après dix minutes. Une finalisation répétée ne remplace pas le premier résultat.
- `entitlements` sépare l’accès pilote du statut de paiement. La fonction `sync_billing` est réservée au serveur. Elle vérifie la révision des droits avant la mise à jour et l’insertion du reçu dans `stripe_events`, en une seule transaction. Une requête en conflit impose une nouvelle lecture du fournisseur. Un doublon ne modifie aucun droit. Les événements techniques stockent des références et des mesures sans contenu libre.

Référence consultée pour les politiques et les privilèges [Row Level Security de Supabase](https://supabase.com/docs/guides/database/postgres/row-level-security).

## Mesure du pilote

Exécuter `supabase/cohorte_pilote.sql` uniquement dans une console d’exploitation disposant du rôle PostgreSQL autorisé. Aucune fonction analytique n’est exposée à l’application. La sortie ne contient que les bornes, la durée de suivi et des comptes agrégés.

La cohorte comprend les pilotes toujours actifs, ayant accepté la mesure dans leur profil et dont le dernier accès pilote a débuté entre J−60 inclus et J−30 exclu. Chaque personne est observée pendant les 30 jours suivant cette activation. Les comptes supprimés, révoqués ou sans accord sont exclus. L’accord tardif et la révocation peuvent entraîner un biais de sélection.

Les quatre premiers indicateurs comptent les élèves ayant terminé l’accueil, confirmé un bilan, terminé un exercice recommandé ou préparé une leçon, chacun rapporté à l’effectif total de la cohorte. Les deux derniers répartissent les élèves ayant confirmé au moins un bilan entre ceux ayant confirmé au moins deux leçons distinctes et ceux dont aucune deuxième leçon n’est connue. Un rendez-vous prévu ne prouve ni le déroulement de la leçon ni un abandon. Un identifiant de leçon rejoué ne génère pas une nouvelle séance. Les événements utilisent uniquement un type, une référence UUID, l’identifiant du compte et la date serveur.
