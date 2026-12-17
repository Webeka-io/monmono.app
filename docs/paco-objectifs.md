# Objectifs entre les leçons

L’activation des bilans de Paco autorise l’enregistrement des propositions et des retours dans le journal. Sans cet accord, le fil reste utilisable et les objectifs que l’élève avait validés dans son profil restent consultables. Aucun tour antérieur à l’accord n’est réanalysé.

## Publication et lecture

Le serveur analyse la réponse finale et valide les champs facultatifs dans `lib/journal/goals.ts`. Un tour peut proposer un objectif et son critère, enregistrer une issue, ou mémoriser la question déjà posée. Une conclusion peut associer le résultat de l’ancien objectif à une nouvelle proposition. Un remerciement, une consultation ou une écoute n’ajoute aucune donnée pédagogique.

Avec des métadonnées valides, `lib/ai/history.ts` appelle la RPC de service `paco_goal_action`. La réponse finale et sa décision sont publiées dans la même transaction. Une seule décision est permise par compte et tour assistant. Une ancienne révision, un retrait d’accord ou une correction concurrente empêchent l’écriture d’une décision obsolète. Une réponse sûre reste lisible si les métadonnées échouent à la validation ou si la version du journal a changé. Aucun appel de synthèse n’intervient dans cette opération.

Les événements sont lus dans leur ordre d’insertion, sous la politique de sécurité du propriétaire. La fonction `goalHistory` rapproche les objectifs déjà validés du profil, la suggestion héritée du journal et les décisions suivantes. Un seul identifiant peut être actif. Les anciennes leçons détaillées restent soumises au droit `fullHistory`. Les jours suivent le calendrier de Paris. La date de proposition est distincte des dates de pratique attestées par les récits.

Le réglage serveur facultatif `PACO_GOAL_WINDOW_MINUTES` accepte une durée entière de 1 à 1 440 minutes. Sa valeur par défaut est 30. Une nouvelle formulation avant ce délai peut préciser la même proposition ouverte de Paco. Une nouvelle séance rapportée, une relance ou une issue sont traitées séparément. La limite est vérifiée à la réception d’un message. Elle ne lance aucun minuteur, envoi ni traitement externe. Une priorité choisie par l’élève reste protégée jusqu’à son changement ou son retour. « Pas eu l’occasion » garde le statut et la priorité antérieurs.

## Accès, corrections et oubli

`GET /api/journal` renvoie les jours et les objectifs triés par dernière mise à jour. L’accueil, le fil et Progression consultent la même projection. Pour corriger un objectif, `POST /api/journal` accepte `action=editGoal`, `goalId`, `version`, `goal` et `criterion`. Les deux textes sont limités à 200 caractères chacun. Pour « Pas eu l’occasion », il accepte `action=missed`, `goalId` et `version`. L’origine, la session, l’en-tête `x-student`, les droits et la version du journal sont vérifiés. Un conflit HTTP 409 invite à relire le suivi.

Un changement de date conserve les liens de provenance qui restent valides. Une suppression ou une réécriture du récit retire la décision qui en dépend, y compris les corrections qui la ressusciteraient. Le retour sur une séance n’est jamais déduit d’une date prévue. Une rectification explicite d’un récit sans date peut retirer la décision du message élève immédiatement précédent dans le même échange et la même période de consentement. Les autres récits restent intacts.

L’export du compte inclut `paco_goal_events`. L’oubli du fil, la désactivation du journal, la révocation de l’accord IA et la suppression du compte purgent les événements associés. Les leçons et notes validées gardent leur cycle de vie dans le profil.

## Installation et retour arrière

Dans une base isolée après `20261218000400_paco_forgotten.sql`, appliquer `supabase/migrations/20261218000500_paco_goals.sql` avant les migrations vocales suivantes. Le script conserve la dernière suggestion historique liée à un tour complet et à un bilan existant. Les textes sources restent dans le journal. La fonction d’origine de publication du journal est placée dans le schéma privé et la nouvelle fonction publique conserve sa signature.

Pour un repli, suspendre les écritures, sauvegarder la base et rétablir le code antérieur. Appliquer les replis des versions ultérieures en ordre inverse puis `supabase/rollback/20261218000500_paco_goals.sql`. Ce fichier retire les autorisations de lecture et de publication des objectifs. Il préserve les données, la réconciliation des modifications et les protections d’effacement. Pour reprendre, appliquer `supabase/rollback/restore_paco_goals.sql` puis restaurer les versions vocales et le code correspondant. Aucune réanalyse du fil n’est nécessaire.

## Vérification locale

Les tests SQL utilisent le port local 54322 et des bases jetables. La fixture antérieure à la migration contient un bilan et les deux messages d’un tour. Les tests couvrent la reprise, la publication atomique, l’isolation entre comptes, le rejeu, la correction, la suppression ciblée, l’arrivée tardive d’un traitement, le retrait du suivi et le repli sans perte.

```sh
pnpm exec tsx --test tests/paco-goals.test.ts tests/follow-up.test.ts tests/student-navigation.test.ts
pnpm exec tsx --env-file=.env.local --test tests/paco-goals.integration.ts tests/paco-journal-db.integration.ts
```
