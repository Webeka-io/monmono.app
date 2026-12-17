# Données et contrôle d’accès

Le [journal, les offres audio et le contrôle des rejeux](paco-migrations.md) utilisent trois migrations complémentaires après le socle existant.

**Gateway et coûts par élève.** Pour la structure Mon Mono de décembre 2026, suivre [la procédure de comparaison, sauvegarde et reprise](gateway-monmono.md). Le [contrôle de catalogue](../supabase/gateway-tests/compare.sql) se limite aux métadonnées. Les scripts de test voisins nécessitent un cluster jetable isolé. Ne jamais les exécuter sur un projet distant.

## Installation et mise à niveau

Le [Studio Paco](studio-paco.md) ajoute une troisième migration, `20261216000100_studio.sql`, dans un schéma privé distinct. Le schéma `studio` doit rester exclu de la Data API. La quatrième migration, `20261216000200_practice.sql`, apporte l'entraînement V2 aux comptes élèves. Elle dépend des deux migrations de 2026-07, sans dépendance au Studio.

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

Pour la V2, appliquer d'abord `20261216000200_practice.sql` puis `20261216000300_usage_requests.sql` avant la nouvelle application. Ces deux migrations laissent les documents V1 intacts. Pour vérifier l'installation en lecture seule, contrôler les permissions puis lancer la suite sur des comptes locaux.

```sql
select to_regclass('public.practice_sessions') is not null as sessions_presentes,
       has_function_privilege('service_role','public.write_practice(uuid,jsonb,boolean)','EXECUTE') as serveur,
       not has_function_privilege('authenticated','public.write_practice(uuid,jsonb,boolean)','EXECUTE') as eleve_bloque,
       not has_table_privilege('anon','public.practice_attempts','SELECT') as visiteur_bloque,
       has_function_privilege('service_role','public.reserve_identified_quota(uuid,text,int,int,uuid)','EXECUTE') as quota_serveur;
```

Le résultat attendu est cinq booléens vrais. Si le déploiement doit être annulé, conserver aussi le déclencheur de retrait du consentement et suspendre les modifications de suivi par un ancien client V1. Un client qui ne connaît pas les champs optionnels ajoutés aux leçons pourrait les effacer en réenregistrant le document. Vérifier la réouverture d'un ancien profil et d'une leçon avec observations avant de rétablir les écritures.

## Modèle de stockage

- `profiles.data` regroupe le profil, l’étape d’accueil, la date prévue, les notes, le brouillon, les leçons et leurs observations et objectifs. Le contrat Zod se trouve dans `lib/model.ts` et `lib/coach.ts`. Le serveur traite le document comme une entrée non fiable. Le plafond de stockage est de 2 Mio par compte pour ce document. Le pilote privilégie une confirmation atomique et une seule version de chaque fait. À plus grande échelle, évaluer la séparation des leçons avec une migration conservant les identifiants.
- La première écriture utilise la révision 1. Chaque modification filtre par propriétaire et révision lue et incrémente cette révision. Si deux clients écrivent simultanément, une seule requête modifie la ligne. Les UUID des leçons assurent la déduplication d’une confirmation rejouée. Les exercices restent séparés dans `exercise_attempts`, avec une clé de tentative unique même pour les imports invités.
- Le couple propriétaire et identifiant du fil relie `messages` à `conversations`. Les deux rôles d’un tour partagent son identifiant. La révision permet de distinguer les échanges antérieurs à une modification du suivi.
- Les politiques RLS filtrent chaque table par le compte authentifié. Seul le document personnel est insérable et modifiable directement. Les corrections, messages, droits, événements et quotas nécessitent des opérations serveur vérifiées. La suppression du compte Auth supprime en cascade les données rattachées. La clé de service contourne la RLS et doit rester côté serveur.
- Les RPC historiques `reserve_quota` et `finish_quota` restent utilisées pour les exercices. Les fonctions IA utilisent désormais `quota_v2` et `finish_quota_v2`. Aucune de ces fonctions n’est exécutable par un client élève. La réservation sérialise les demandes par compte et fonctionnalité, avec une limite par jour civil à Paris et une limite glissante par minute. Dans le chat, le débit précède la première phrase non vide. Si le débit échoue, aucun texte ne sort. Une coupure pendant la confirmation peut donc compter si PostgreSQL valide le débit avant la fermeture du flux. Les statistiques de fin de génération ne changent jamais cette décision. Une réservation laissée en attente expire après dix minutes. Une finalisation répétée ne remplace pas le premier résultat.
- `entitlements` sépare l’accès pilote du statut de paiement. La fonction `sync_billing` est réservée au serveur. Elle vérifie la révision des droits avant la mise à jour et l’insertion du reçu dans `stripe_events`, en une seule transaction. Une requête en conflit impose une nouvelle lecture du fournisseur. Un doublon ne modifie aucun droit. Les événements techniques stockent des références et des mesures sans contenu libre.
- Les [quotas V2](quotas.md) couvrent les clients avec ou sans UUID. Les opérations du compte sont liées à une empreinte privée et à une période. Une panne libère le crédit pédagogique sans réactiver l’identifiant de demande. La RPC historique `reserve_identified_quota` reste présente pour la compatibilité des migrations.

Référence consultée pour les politiques et les privilèges [Row Level Security de Supabase](https://supabase.com/docs/guides/database/postgres/row-level-security).

## Entraînement V2

Les leçons et leurs observations rectifiables restent dans le profil versionné. Une édition corrige les faits confirmés. Le catalogue et les réponses orales restent hors du document de 2 Mio. Les routes serveur vérifient l'identité Supabase, l'offre et les entrées avant d'appeler `lib/v2/store.ts`. Un visiteur n'a aucun accès aux tables V2. La session élève peut consulter ses propres données sous RLS. Les écritures et les fonctions de mutation sont réservées au serveur.

- `practice_sessions` conserve le numéro de série sous forme de chaîne, le mode, la version, l'étape et les éléments de correction nécessaires à la reprise. Le retour après examen est une autre session modifiable. La première écriture attend la révision 0 et renvoie la révision 1. Une révision dépassée produit un conflit HTTP 409. Une série orale terminée est figée.
- `practice_attempts` conserve chaque résultat séparément avec l'identifiant de la notion, sa version, le cas échéant la série, l'étape, l'aide et les critères. Les clés étrangères composées imposent le même propriétaire et la même catégorie que la session. Le serveur ne peut pas modifier la note d'un essai. Les réponses libres, les extraits cités par le modèle, le corrigé éditorial et le son ne font pas partie de cette ligne.
- `write_practice` applique en une transaction la vérification de révision, la session, l'essai, la mesure éventuelle et la mise à jour des rappels. `practice_requests` conserve par compte l'UUID de commande, l'empreinte du contenu structuré et la révision obtenue. Une commande identique rejouée retourne ce reçu, une commande différente sous le même UUID est rejetée. `practice_oral_locks` réserve l'appel au modèle une seule fois par session et révision. Si la réponse du service est perdue, l'élève peut reprendre la comparaison manuelle après libération du verrou ou expiration du bail de trois minutes.
- Les oraux en cours ne divulguent pas les résultats par la Data API. Les rappels issus de l'oral sont calculés à sa clôture pour que leur présence ne révèle pas une erreur pendant l'examen blanc. L'export paginé contient les données du compte, les sessions, les essais, les échéances, les préférences et les mesures. Pour un oral en cours, il contient uniquement les métadonnées de session. Terminer la série puis refaire l'export pour recevoir ses résultats. Les verrous et empreintes d'idempotence sont internes.
- `practice_reminders` ne garde qu'une échéance par compte et notion, même lorsque plusieurs numéros de série la partagent. Les dates suivent le calendrier de Paris. Après une erreur, les paliers par défaut sont J+1, J+3, J+7 et J+14. Une révision autonome correcte à l'échéance ouvre le palier suivant après 2, 4 puis 7 jours. En cas de retard, le délai repart du jour de la réponse. Une réussite anticipée, aidée ou un résultat indéterminé ne fait pas avancer le palier. Une nouvelle erreur ramène au premier délai. `practice_preferences` accepte de un à quatre jours strictement croissants entre 1 et 365. Une liste vide désactive l'affichage des rappels et préserve les erreurs consultables.
- L'action `forget-practice` sur `/api/account` exige la confirmation `EFFACER`. Elle purge en une transaction les entraînements V2 du compte, dont les retours après examen, les échéances, les préférences, les mesures et les verrous. Elle conserve les leçons, les essais V1, le fil de discussion et les quotas. L'action `forget` efface séparément le fil. La suppression du compte Auth supprime toutes les lignes V2 par cascade.

## Mesure du pilote

Exécuter `supabase/cohorte_pilote.sql` uniquement dans une console d’exploitation disposant du rôle PostgreSQL autorisé. Aucune fonction analytique n’est exposée à l’application. La sortie ne contient que les bornes, la durée de suivi et des comptes agrégés.

La cohorte comprend les pilotes toujours actifs, ayant accepté la mesure dans leur profil et dont le dernier accès pilote a débuté entre J−60 inclus et J−30 exclu. Chaque personne est observée pendant les 30 jours suivant cette activation. Les comptes supprimés, révoqués ou sans accord sont exclus. L’accord tardif et la révocation peuvent entraîner un biais de sélection.

Les quatre premiers indicateurs comptent les élèves ayant terminé l’accueil, confirmé un bilan, terminé au moins un exercice recommandé V1 ou V2 ou préparé une leçon, chacun rapporté à l’effectif total de la cohorte. Les deux suivants répartissent les élèves ayant confirmé au moins un bilan entre ceux ayant confirmé au moins deux leçons distinctes et ceux dont aucune deuxième leçon n’est connue. Un rendez-vous prévu ne prouve ni le déroulement de la leçon ni un abandon. Un identifiant de leçon rejoué ne génère pas une nouvelle séance.

Les deux derniers indicateurs comptent des réponses, avec des dénominateurs propres. Ils portent sur les situations du programme et les questions orales évaluées des séries terminées, y compris les réponses autoévaluées. Ils excluent les gestes, les résultats indéterminés et les manœuvres. Ils ne mesurent ni la conduite réelle ni les chances d'obtenir le permis.

| Indicateur | Numérateur | Dénominateur |
| --- | --- | --- |
| Erreurs V2 revues | Erreurs suivies d'au moins une autre tentative évaluée sur la même notion dans la fenêtre. Une même erreur revue plusieurs fois ne compte qu'une fois. | Réponses erronées dans la fenêtre |
| Réponses V2 sans aide | Réponses données sans indice ni reformulation dans l'application, quelle que soit leur exactitude | Réponses évaluées dans la fenêtre |

Une entrée de `practice_quality` est attachée à un seul essai. Elle indique si l'exercice était recommandé et, éventuellement, l'identifiant d'une erreur revue. Elle est créée seulement si la mesure est active, le compte pilote et l'accord présent lors de la réponse. Un retrait purge ces entrées dans la transaction de modification du profil, y compris lors d'une mise à jour directe sous RLS. Un nouvel accord ne reconstitue pas les mesures passées.
