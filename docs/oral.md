# Oral du permis B

La page `/app/entrainement/oral` propose un tirage, la saisie du numéro, une question par thème et la reprise des erreurs. Les modèles de véhicule diffèrent. L’élève prépare le geste à l’arrêt avec son moniteur et indique ensuite s’il pense savoir le montrer. L’application n’observe jamais le geste. Un numéro d’entraînement ne permet pas de prédire le choix d’un inspecteur.

## Accès et sécurité

Le serveur vérifie le compte, l’origine des modifications et les droits Pilote ou Premium. L’élève peut suivre tout le parcours au clavier ou de tête sans activer l’IA. Une correction par Paco nécessite un accord enregistré, vérifié de nouveau avant l’appel. Elle consomme une unité d’analyse. La transcription est indépendante, décomptée du quota vocal et soumise à l’accord IA. L’enregistrement et l’analyse du texte sont deux actions séparées. Voir [la configuration de Paco](ai.md).

L’arrêt pour conduite ou urgence fonctionne dans la page, même hors connexion. Le serveur applique aussi ce contrôle avant toute évaluation. L’exercice de secours s’appuie sur des questions, indices et explications relus. Le modèle ne rédige ni reformulation ni conseil médical.

## Sessions

- `GET /api/oral` donne les choix disponibles et les identifiants des sessions à reprendre. `GET /api/oral?id=…` recharge l’étape enregistrée.
- `POST /api/oral` attend du JSON et l’en-tête `x-student` du compte actif. La commande `start` reçoit un UUID de session, un mode `revision` ou `exam`, puis le choix `random`, `series`, `topic` ou `mistakes`. Le serveur normalise 0 en 00 et 1 en 01. Le tirage est enregistré une seule fois.
- Les commandes suivantes portent le même UUID, la révision reçue et l’étape courante. `answer` enregistre une réponse mentale ou écrite sans IA, une absence de réponse ou une évaluation IA. `rate` confirme l’autoévaluation et `next` avance. `hint` et `rephrase` marquent les aides utilisées en révision.
- La vue de révision découvre le corrigé après la réponse. En examen blanc, les trois réponses sont verrouillées avant la première correction. Les tentatives et rappels ne deviennent visibles hors de ce parcours qu’à sa clôture. Les liens source figurent sous chaque corrigé.
- Une commande déjà traitée renvoie l’étape enregistrée ou un conflit si la session a avancé. Le verrou de base est unique par compte, session et révision. Si la correction IA est interrompue, reprendre la session et comparer manuellement évite un nouvel appel pour cette réponse.

Le texte du brouillon reste en mémoire dans la page. Seule la demande explicite de correction transmet le texte au modèle. Le serveur garde la version, les identifiants des questions, les aides utilisées, les évaluations, les critères et les positions des extraits. Il ne conserve ni enregistrement ni texte libre. Les positions permettent d’afficher le passage cité en fin d’examen tant que le texte est encore dans la page. Après rechargement, l’élève retrouve la progression et les résultats enregistrés, sans son brouillon.

## Critères et éditions

Les fiches viennent de `lib/v2/catalogue.ts`. Un changement d’édition, une série retirée ou une relecture échue interrompt la reprise du contenu périmé. Les anciennes tentatives conservent leurs identifiants et leur édition. Les indices et reformulations sont dans `lib/v2/oral-help.ts`. Pour une nouvelle édition, vérifier tous les renvois dans les deux sens et relire chaque aide avec sa question.

Les réponses qui demandent un ou deux exemples ont un minimum explicite dans `lib/v2/oral-grade.ts`. Après toute modification du corrigé, vérifier le découpage des critères et les synonymes attendus. Le modèle ne peut fournir que des identifiants de critères, un verdict et des extraits exacts du texte. Le serveur écarte les rapprochements contradictoires ou douteux et propose une comparaison guidée. Ces contrôles prudents peuvent aussi renvoyer une formulation correcte mais inhabituelle à l’autoévaluation.

## Vérification locale

Avec Supabase local, les migrations appliquées, le mode pilote activé et Next local sans clé IA, exécuter les commandes suivantes.

```sh
pnpm exec tsx --test tests/oral.test.ts
pnpm exec tsx --env-file=.env.local --test tests/oral.integration.ts
pnpm exec playwright test e2e/oral.spec.ts
```

Ces tests couvrent les renvois, l’absence de fuite avant correction, les droits, la protection des tentatives, les variantes de réponse et le parcours mobile. Ils n’attestent pas d’un appel fournisseur. La validation sur la Preview requiert son propre compte fictif et les vérifications décrites dans [le guide IA](ai.md).
