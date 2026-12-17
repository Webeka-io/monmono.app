# Programme, manœuvres, jour J et révisions

Le parcours se teste avec un compte fictif Pilote sur [Supabase local](local.md) et les [migrations V2](database.md). Les révisions fonctionnent sans IA. Un élève en offre gratuite peut consulter l’index des objectifs et poursuivre ses activités habituelles.

## Parcours à essayer

1. Dans `/app/entrainement/programme`, ouvrir la deuxième grille puis C2.6. Répondre aux trois choix proposés en sélectionnant une seule option. La correction arrive après validation. Utiliser « Essayer l’autre situation » pour aborder la même décision sous la pression du klaxon avec une camionnette qui masque la vue.
2. Consulter séparément « Ma conduite », « Mes révisions » et « Mon ressenti ». Un essai sur écran ne modifie pas le niveau de conduite. « Noter ma conduite et mon ressenti » ouvre un bilan de leçon avec cet objectif. Si un brouillon existe, vérifier ses rattachements en relecture.
3. Dans `/app/entrainement/manoeuvres`, préparer le créneau. Après la leçon, choisir le niveau d’aide reçu ou signaler que l’exercice n’a pas été travaillé. L’historique distingue une préparation et un retour. Aucune note d’examen n’en découle.
4. Dans `/app/entrainement/examen`, suivre « Modifier la date » vers les paramètres. Selon la date civile à Paris, une seule activité correspond à la période en cours. De J−14 à J−8, elle porte sur le giratoire. Suivent les manœuvres de J−7 à J−4, les questions de J−3 à J−2, puis le choix d’un itinéraire la veille. Le jour J, ranger le téléphone avant de conduire. Le résultat est facultatif. En cas d’échec, choisir les objectifs par ordre de priorité et confirmer. Modifier le retour permet de changer les points à retravailler. Une nouvelle date laisse les anciens bilans accessibles.
5. Ouvrir `/app/entrainement/erreurs`. Les questions de l’examen et les situations du programme partagent le réglage de rappel. Saisir par exemple `2, 5, 9` pour changer les délais, ou décocher le rappel pour réviser librement. La liste ne propose que des notions encore publiées. Voir le [calcul des échéances](database.md) pour le traitement des tentatives anticipées, tardives ou aidées.

## Contrats de lecture et d’écriture

- Les codes C1.1 à C4.7 sont les repères internes des 32 objectifs. Les liens directs acceptent un identifiant d’exercice distinct, par exemple `/app/entrainement/programme/C2.6?exercice=mm-c2-6-s2`. Le serveur lit le catalogue publié et le type de boîte du profil. Les variantes C1.6 conservent leurs identifiants et leurs indices de réponse. Les adaptations et les pistes de travail en leçon se trouvent dans `lib/v2/programme-cases.ts` et entrent dans le contrôle de l’empreinte éditoriale.
- `POST /api/programme` contrôle la session, l’origine, le compte, les droits et chaque commande. Chaque réponse porte la version affichée et la boîte du profil. Un changement entre l’affichage et la validation provoque un conflit. La correction et l’identifiant d’objectif viennent du serveur. Aucun corrigé ni commentaire de leçon n’est conservé dans les détails de cette tentative.
- La commande utilise un UUID conservé en mémoire lors d’une coupure. Renvoyer le même choix depuis la page retrouve l’essai enregistré. Deux choix différents envoyés avec le même UUID provoquent un conflit. Une nouvelle tentative volontaire reçoit un autre UUID. Un bilan d’examen utilise une révision attendue propre au compte et à la date, ou un bilan sans date. Deux onglets ne peuvent pas écraser le même bilan sans le relire.
- Les retours d’examen et les tentatives sont exportables et effaçables avec les entraînements V2. Les données de leçon restent dans le suivi modifiable. L’oubli des entraînements conserve les données V1.

## Tests ciblés

```sh
pnpm exec tsx --test tests/programme.test.ts
pnpm exec playwright test e2e/programme.spec.ts
```

Le second test utilise le serveur Next local et crée un compte temporaire supprimé en fin de parcours. Il attend les sept manœuvres et les huit repères publiés à la date du test. Il couvre la correction au clavier, la perte d’une réponse après son écriture, la reprise, la modification du bilan, le retrait des droits et l’absence de débordement horizontal aux largeurs testées de 320 à 1 280 pixels.
