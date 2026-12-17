# L’aide de Paco dans l’espace élève

Les échanges IA autorisés passent par Vercel AI Gateway. La [dictée](ai.md) reste indépendante du chat, de la synthèse et de l’analyse. Les sélecteurs serveur bloquent séparément les fonctions non vérifiées. Les fiches locales, la préparation manuelle et la relecture restent accessibles selon les droits.

Quand l’élève a donné son accord, que le service est disponible et que son solde le permet, l’action avec Paco apparaît en premier. Chaque génération exige un geste distinct. Ouvrir un écran, accorder une autorisation, modifier du texte ou consulter les soldes ne lance aucune génération.

## Accord et retrait

- Sur le dernier écran du premier bilan, la case IA est facultative et décochée pour un nouveau compte. Seule la validation finale enregistre le choix. L’élève peut revenir aux étapes précédentes sans donner son accord.
- Depuis la discussion, le débrief ou une réponse écrite à l’oral, l’élève peut ouvrir « Activer l’aide IA de Paco », lire l’information puis cliquer sur « J’autorise l’IA de Paco ». Cette action enregistre la préférence sur le profil existant sans envoyer le texte en cours au fournisseur. La saisie reste à l’écran et l’envoi demande une seconde action.
- Dans **Paramètres → Mes préférences**, la case reflète le dernier accord enregistré. Décocher puis enregistrer retire l’autorisation. Le pilote, les cookies, les rappels et les appels en direct conservent leurs accords distincts. Aucune migration des choix existants.

## Parcours et décompte

| Écran | Action avec IA | Alternative |
| --- | --- | --- |
| Débrief de leçon | « Analyser avec Paco » utilise une analyse pour proposer des éléments à relire. Seule la confirmation crée une leçon. | « Trier sans IA » conserve le tri local. Le formulaire manuel reste accessible. Quand l’IA est inaccessible, « Analyser ma leçon » lance le tri local. |
| Discussion | « Envoyer à Paco » utilise une question si une réponse exploitable commence. | Les réponses sans IA et la préparation restent accessibles. Le texte en attente reste modifiable. |
| Oral | « Faire corriger par Paco » ou « Valider avec Paco » utilise une analyse. | L’autocorrection reste possible. Les vérifications gestuelles ne sollicitent jamais l’IA. |
| Dictée | « Transcrire avec OpenAI » utilise une dictée. L’élève peut écouter, effacer ou modifier le texte avant toute analyse. | Écrire librement. Les minutes d’appel restent séparées. |

Le navigateur lit les soldes et la disponibilité via `/api/quotas`. Le serveur reste l’autorité pour l’accord, le forfait, le budget et la réservation. Si la vérification échoue, l’interface garde les parcours locaux disponibles. Une panne de correction orale conserve la réponse saisie. Dans la discussion, une reprise après incident garde la même référence. Après une interruption confirmée par le serveur, « Préparer un nouvel envoi » récupère le texte et avertit du nouveau décompte avant toute nouvelle question.

## Vérification locale

Avec la base locale et le serveur de test démarrés selon [le guide local](local.md), exécuter `pnpm exec playwright test e2e/ai-priority.spec.ts e2e/ai.spec.ts e2e/oral.spec.ts e2e/lucas.spec.ts e2e/coaching-v2.spec.ts e2e/other.spec.ts`.

Le scénario de priorité IA utilise un compte local éphémère, des soldes fictifs et des réponses HTTP simulées. Il vérifie l’accord, le retrait, la réactivation en conservant le brouillon, l’absence d’envoi automatique, la limite atteinte, la reprise et la panne de correction orale. Il ne valide ni une clé réelle, ni un débit fournisseur.
