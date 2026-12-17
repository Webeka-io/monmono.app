# Mon Mono · préparation des cinq migrations

Ces cinq lots sont historiques. Vérifier la structure et le journal avant tout emploi. Ne jamais les rejouer sur une base déjà mise à niveau. Pour Gateway, consulter la [procédure dédiée](../../docs/gateway-monmono.md).

Les fichiers historiques restent intacts. Comparer les signatures, les autorisations et les contraintes avant de choisir une procédure. Garder les constats et les agrégats réels dans le dossier privé de livraison.

| Fichier dans `up/` | Modification | Garde principale |
| --- | --- | --- |
| 120100 · stripe_terms | Ajouter offre et ancrage, preuve des conditions et rattachement Stripe privé. Adapter les deux fonctions de facturation. | Arrêt si une reprise de client, de période ou de contrat est nécessaire. Aucun prix ou consentement déduit. |
| 120200 · quotas_voix | Remplacer la contrainte de crédits et la fonction vocale. | Arrêt si pilote ou appel en cours. Aucun remplacement du registre ou du moteur texte. |
| 120300 · invoices | Créer quatre tables, la colonne de montant et le registre des factures. Déplacer la fonction marketing et rétablir son interface dans la même transaction. | Arrêt si une session historique nécessite un montant. Un autre compte Stripe ne retrouve pas le client par le registre. |
| 120400 · paco_costs | Ajouter cinq tables privées et les fonctions de coûts et de rétractation. | Aucun tarif initial, aucun appel de fournisseur, aucune reprise de compteur. |
| 120500 · rentabilite | Ajouter les deux tables du journal et des scénarios. | Accès fonctionnel réservé à `paco_admin` avec vérification du membre administrateur. Aucun accès direct aux tables pour les rôles applicatifs. |

**Écart assumé avec les scripts initiaux.** L’export en ligne lit toutes les colonnes de `public.entitlements`. Ajouter le compte marchand à cette table le rendrait lisible par l’élève ou casserait son export en cas de restriction par colonne. La nouvelle table `billing_private.stripe_accounts` conserve le lien sous verrou des droits. Les fonctions de synchronisation et de facturation vérifient le mode, le compte et l’utilisateur. Le type TypeScript public est ajusté en conséquence. Le contrat JSON de synchronisation reste identique. Le bilan est de **13 tables privées nouvelles** avec RLS, quatre colonnes sur tables existantes et trois nouvelles fonctions publiques. Aucune colonne de compte marchand n’est créée dans le schéma public.

## Procédure pour une intervention ultérieure

1. Obtenir l’autorisation explicite d’écrire sur le projet MonMono. Vérifier la cible, la dernière migration et les preuves de sauvegarde restaurable, dont l’heure, la rétention et la méthode de restauration isolée. Les outils MCP disponibles n’ont pas permis de certifier la sauvegarde Supabase ou la restauration à un instant donné. La sauvegarde du test local ne couvre aucune donnée réelle.
2. Choisir une période calme et éviter les modifications concurrentes du schéma. Relire le journal, `check-before.sql`, les réglages réellement servis et la liste des schémas exposés par la Data API. Les schémas privés doivent rester hors de l’API et de Realtime. Conserver les agrégats avant intervention. Tout résultat faux, nul, inconnu ou inattendu suspend la procédure. En cas d’écart, recalculer le lot concerné.
3. Utiliser uniquement les cinq fichiers `up/` dans l’ordre croissant. Leurs numéros sont des références locales. Enregistrer séparément les versions effectivement attribuées par le gestionnaire de migrations. Ne pas lancer `db push`, réécrire l’historique, copier ce répertoire dans les migrations automatiques ou rejouer les scripts initiaux. Ne jamais transmettre les fichiers de test à Supabase.
4. Chaque lot exige une transaction unique assurée par le gestionnaire. Vérifier cette propriété avant l’exécution. Le premier verrou explicite empêche une exécution séquentielle hors transaction. Délai de verrouillage de 2 s et délai de 20 s par instruction. Le paramètre local `row_security = off` exige une erreur si le rôle subit un filtrage RLS. Il ne désactive aucune politique de table. Valider chaque lot seulement après ses contrôles intégrés. En cas d’erreur, annuler la transaction et arrêter la suite.
5. Contrôler après chaque lot le journal, les droits et la conservation des quotas et des crédits, y compris tout changement dû au trafic normal. Après le cinquième, exécuter `check-after.sql` en lecture seule. Exiger sept contrôles vrais et expliquer toute variation des trois agrégats. Vérifier séparément l’export sur un environnement d’essai, l’accès aux droits avec le client historique, l’absence d’exposition des schémas privés et l’état fermé de l’offre.
6. Si un retour s’impose, conserver les versions du journal. Les scripts `down/` sont des corrections à examiner, pour les seuls lots validés, du dernier au premier. Ils exigent une nouvelle transaction chacun et s’arrêtent si des informations seraient perdues. Vérifier les dépendances, les empreintes, les accès et l’absence d’écritures concurrentes avant ces corrections. En présence de nouvelles données, préférer une correction qui les conserve. Si nécessaire, restaurer sur une cible séparée et rapprocher les écritures ultérieures avant toute décision. Ne jamais écraser la production automatiquement.

## Conditions avant toute activation

- Conserver `MONMONO_BILLING_SCHEMA=20261216`, `BILLING_SALES_ENABLED=false`, l’autorisation de facturation réelle désactivée et les paramètres Paco actuels. Aucun changement de portail ou de webhook ne fait partie de cette procédure.
- Conserver les compteurs sans remise à zéro ni cumul supplémentaire. Rapprocher les valeurs des registres avant tout changement de suivi des coûts.
- Le mode historique utilise `paco_text_grant`. Ne pas réactiver son financement. Préserver la date de démarrage de l’essai.
- Demander des accords distincts pour le déploiement et l’ouverture commerciale. Une migration ne déploie pas de code. Aucun test local ne valide l’identité Stripe, les obligations juridiques, l’envoi de courriels ou le traitement réel des paiements.

## Reproduire les essais locaux

Le lanceur nécessite Linux, Node.js 22.16 ou plus récent, le module `pg` 8.23.1 et les binaires PostgreSQL 17 `postgres`, `initdb`, `pg_ctl` dans le PATH ou dans `MONMONO_PG_BIN`. Utiliser un compte sans privilèges système. Depuis ce dossier, avec les dépendances disponibles, exécuter uniquement le lanceur local.

```sh
node tests/rehearse.mjs
```

Le lanceur crée un nouveau répertoire privé temporaire, ouvre un socket Unix sans TCP, vérifie le répertoire du serveur puis supprime uniquement son cluster temporaire. Dans le dépôt, il lit les fichiers historiques voisins. Dans le ZIP, `tests/history.json` fournit les sources de simulation, sans identifiants de connexion. Il reconstitue les 17 scripts de base, les corrections de quotas pertinentes et les rôles avec un substitut à Supabase Auth. Les utilisateurs sont fictifs. Il n’importe aucune ligne de production. Il ne reproduit ni l’intégralité des évolutions Studio, ni les services gérés Supabase, ni PostgREST, Stripe ou Vercel.

Les tests vérifient les transactions interrompues, les verrous, le refus des données inattendues, la conservation de six opérations et de deux compteurs volontairement différents, les accès entre élèves et marchands, la requête SQL de l’export, les doublons, les 168 heures de découverte et le crédit vocal gratuit de 120 secondes à vie. Les retours 5 à 1 sont testés avec refus en présence de données. Le lanceur compare les catalogues, réapplique les cinq lots et répète les tests sur une restauration à froid de la base fictive.
