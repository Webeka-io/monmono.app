# Leçons et progression dans Mon Mono V2

## Parcours élève

Quand un objectif est disponible, **Préparer ma leçon avec Paco** ouvre le fil (`/app/paco?intent=preparer`) sans envoyer de message. Le favori `/app/preparation` y mène aussi. Pour retrouver une réussite déjà renseignée, un point à observer et une question à poser, ouvrir la fiche depuis **Paramètres → Aide** (`/app/preparation?fiche=1`). Si la date est connue, le rappel facultatif apparaît dans l’application la veille et le jour de la leçon. Il est lié à cette date civile à Paris. Une préparation enregistrée le même jour le masque. Cette indication dans l’application est indépendante des [notifications facultatives](pwa-notifications.md).

Le débrief manuel (`/app/debrief`) peut partir du récit libre ou du formulaire guidé. Le tri local reste disponible sans IA. La réponse du modèle ne devient pas un fait avant confirmation. La relecture présente les citations et permet de corriger le texte, de le supprimer ou de le séparer en plusieurs lignes. Dans le suivi personnalisé, chaque ligne peut être reliée à un objectif du programme. Une séance peut ainsi concerner plusieurs objectifs, avec une seule priorité retenue pour préparer la suivante.

Pour reprendre Lucas, choisir « Je prends des leçons » sur un compte pilote de test, puis saisir « J’ai réussi mon créneau, mais au giratoire je vois les voitures et j’hésite. ». Répondre à la question sur la décision. Vérifier le rattachement de la réussite à C2.7 et de la difficulté à C2.6. Confirmer. La séance suivante peut indiquer « On ne l’a pas travaillé » sans abandonner la priorité. Un QCM réussi ne clôt pas cet objectif pratique.

## Trois lectures séparées

Les [32 repères de formation](programme-v2.md) sont accessibles depuis le suivi du journal selon les droits du compte. L’onglet **Objectifs** présente la priorité de la prochaine leçon.

- **Ma conduite** reprend la dernière autoévaluation explicite de la leçon ou le retour lié à l’objectif précédent. Une intervention ou une aide verbale plus récente sur une manœuvre peut indiquer une aide reçue. Un essai seul sur une manœuvre ne prouve pas l’autonomie sur l’ensemble de l’objectif. Un objectif peut être abordé alors que le niveau reste inconnu.
- **Mes révisions** distingue le premier essai par situation et version, les autres essais, les aides, les erreurs encore ouvertes et le dernier rattrapage sans aide. La page affiche les échéances actives des situations encore proposées. Les réponses et l’état des sessions d’oral ne sont pas inclus dans le bilan envoyé au navigateur.
- **Mon ressenti** reprend les dernières valeurs librement renseignées pour le stress et la confiance sur cinq, ainsi que le commentaire associé. Le stress seul ne crée pas de difficulté de conduite.

Les observations restent déclaratives. Aucune notation d’examen, certification de moniteur ni estimation d’heures restantes n’est produite.

## Données, rectification et reprise

Le document versionné de l’élève accepte les anciennes leçons sans modification. Les champs facultatifs de la leçon ajoutent l’objectif prioritaire, la référence de version d’exercice et jusqu’à 32 liens vers les lignes du bilan. Chaque lien contient le type de fait, le texte exact de la ligne confirmée, l’objectif, le niveau de conduite et éventuellement le ressenti. Les remarques rapportées et le ressenti ne permettent pas d’attribuer un niveau pratique. Le récit complet reste dans le brouillon uniquement. Une référence d’exercice retiré reste lisible dans l’historique.

Pour corriger ou retirer une séance, ouvrir la section du journal depuis **Paramètres → Mon suivi**. Le [favori historique](routes-paco.md) ouvre la même section. Modifier une ligne retire son ancienne autoévaluation. Un changement de difficulté invite à choisir de nouveau la priorité. Les retours rattachés à un objectif supprimé ou dont le thème a changé sont détachés. La priorité, les faits proposés à Paco et les compteurs par objectif sont recalculés. L’export du profil inclut les champs supplémentaires. Pour supprimer aussi les révisions séparées du programme et de l’oral, utiliser la commande d’oubli des entraînements.

Les écritures vérifient la révision du profil et l’UUID du compte actif. Une confirmation identique rejouée est idempotente. En cas de conflit, conserver la correction avant de recharger la dernière version de la page. Deux demandes d’analyse du même brouillon utilisent un identifiant dérivé de l’UUID aléatoire de la leçon et de la saisie. Les nouvelles activités doivent correspondre à un exercice admissible du catalogue. Les bilans V2 par objectif et les rappels personnalisés sont réservés aux offres Pilote et Premium.

Pour revenir temporairement à une interface antérieure, conserver la lecture et l’écriture du schéma enrichi. Un client strictement V1 qui remplace tout le document ignore les nouveaux champs et risque de les effacer. Sauvegarder les profils dans un espace protégé avant tout retour de schéma, éviter les écritures concurrentes d’un ancien client et préserver les historiques des révisions V2.

## Tests locaux

Utiliser la procédure Supabase locale du dépôt et un serveur Next de test. Le scénario crée un compte temporaire puis le supprime.

```sh
pnpm exec tsx --test tests/coach.test.ts tests/coaching-v2.test.ts
pnpm exec playwright test e2e/coaching-v2.spec.ts
```
