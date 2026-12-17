# Recette de Paco sur la Preview Mon Mono

La commande de recette est volontaire et séparée des suites hors ligne. Elle effectue des appels payants seulement si les plafonds et les accès de test le permettent. Ne jamais utiliser un compte élève existant. Ne pas activer de recharge ou d’abonnement pour faire passer un test.

## Préparer le serveur

1. Dans Vercel, vérifier le projet Mon Mono relié à `Webeka-io/monmono.app`. Utiliser une Preview protégée. Ne pas fusionner la branche. Écarter toute configuration de Production, de Stripe, de Studio, de Make ou de publication sociale de l’environnement de test.
2. Choisir un projet Supabase de recette distinct. Pour en créer un, vérifier le forfait Free et la place disponible avant la création. Sur la base de test neuve et isolée, installer la chaîne complète incluant les schémas privés de gestion et les deux extensions Gateway. Ne pas configurer le worker de publication. Le [guide de base de données](database.md) détaille les contrôles de droits et le retour arrière.
3. Dans les variables Vercel du projet, sélectionner **Preview uniquement**. Restreindre les secrets à la branche de confiance ou au déploiement de test. Vérifier les surcharges existantes. Une branche locale sans référence GitHub ne permet pas de choisir ce filtre dans Vercel. Ne jamais exposer une clé sensible à des branches non approuvées.
4. Définir `SUPABASE_ENV=preview` et `SUPABASE_PREVIEW_PROJECT_REF` avec la référence du projet distinct. Depuis **Supabase → Project Settings → API Keys**, reporter sa clé publiable dans `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` et sa clé secrète dans `SUPABASE_SECRET_KEY` (sensible). L’URL publique `NEXT_PUBLIC_SUPABASE_URL` est l’origine HTTPS du projet au format `https://<référence>.supabase.co`. Le serveur refuse une référence incohérente. Un jeton de gestion personnel Supabase n’est requis par aucune route.
5. Pour cette recette, laisser `APP_URL` vide et activer les variables système Vercel. L’application déduit l’origine de `VERCEL_URL` seulement pour les hôtes Mon Mono de Preview attendus. Définir `PILOT_ENABLED=true`, `BILLING_ENABLED=false`, `PACO_PUBLISH_ENABLED=false`. Laisser `PACO_REVIEWER_IDS` vide sauf pour les UUID des relecteurs explicitement autorisés.
6. Suivre la [procédure Gateway](gateway-monmono.md). Choisir une identité de test plafonnée, distincte du réel. Définir `BILLING_SALES_ENABLED=false`, désactiver Stripe, les envois et la publication. Vérifier les migrations de coûts et initialiser les seuls tarifs de test requis. Contrôler la conservation par modalité, le périmètre payé et les indicateurs de vérification avant toute génération.
7. Construire une **nouvelle Preview**. Vérifier dans Deployment Details l’état Ready, l’identifiant du déploiement, la révision, l’URL unique et l’absence d’alias de production. Dans la rubrique **Authentication → URL Configuration** de la base de test, configurer Site URL avec cette origine et autoriser uniquement son chemin `/auth/callback**`. Activer la confirmation des e-mails. Contrôler séparément confirmation et récupération. La recette crée un compte déjà confirmé, indépendamment du service de messagerie.

## Lancer le test depuis un poste privé

Utiliser Node 24, les dépendances du dépôt et un gestionnaire de secrets local. Ces valeurs sont destinées au **processus de test uniquement**. Ne pas les enregistrer dans Git, le site public ou les journaux.

| Variable du processus | Valeur attendue |
| --- | --- |
| `PACO_PREVIEW_URL` | URL HTTPS unique de la Preview Mon Mono, sans chemin ni barre finale |
| `PACO_PREVIEW_DEPLOYMENT_ID` | Identifiant complet `dpl_…` correspondant |
| `SUPABASE_ENV` | `preview` |
| `SUPABASE_PREVIEW_PROJECT_REF` | Référence isolée déjà déclarée dans Vercel |
| `PACO_TEST_SUPABASE_SECRET_KEY` | Clé serveur du seul projet Supabase de recette |
| `PACO_TEST_APPROVED` | `yes` uniquement après accord de dépense spécifique. Absent par défaut. |
| `PACO_TEST_MAX_CENTS` | Plafond maximal du serveur isolé, de 1 à 999 centimes EUR. La recette refuse un budget global nul ou supérieur. |
| `PACO_TEST_MAX_CALLS` | `6` pour autoriser explicitement cette exécution |
| `VERCEL_AUTOMATION_BYPASS_SECRET` | Si nécessaire, accès d’automatisation autorisé de cette Preview. Ne pas désactiver la protection Vercel. |

```sh
pnpm test:ia:preview
```

Pour vérifier uniquement un service, définir `PACO_TEST_FEATURE` à `chat`, `oral`, `analysis` ou `transcribe`. Régler alors `PACO_TEST_MAX_CALLS` à `2` pour le chat ou l’oral et à `1` pour l’analyse ou le vocal. Le contrôle final de retrait reste commun aux quatre routes.

Sans configuration et accord, la commande s’arrête avant tout accès réseau. Le test refuse une cible de production, un alias de branche, les redirections, les hôtes inconnus, une référence principale ou une empreinte de base différente. Il interroge `/api/ai/preview` avant tout accès aux données. Cette route vérifie la portée, l’hôte et le déploiement Vercel, ainsi que l’absence de facturation et de publication actives. Aucun jeton ni clé ne figure dans sa réponse.

Le test crée un pilote temporaire, ouvre une session via `/auth/session`, lit ses droits et enregistre son accord dans `/api/student`. Les plafonds du projet sont inchangés. Le parcours normal demande deux réponses de chat, un débrief, deux corrections et une transcription d’environ huit secondes. Aucune relance automatique. Le chat vérifie la fin du flux, la persistance unique et le rappel du lieu de la question précédente. Le débrief contrôle les extraits exacts du récit de Lucas et l’absence d’écriture pratique prématurée. L’oral vérifie le passage par l’autoévaluation du geste et la différence entre la paraphrase et sa négation. Le test vérifie les quatre refus après retrait ainsi que la stabilité des quotas. Il supprime uniquement son propre compte dans un bloc de nettoyage. Un échec de nettoyage est signalé.

Le fichier `scripts/fixtures/lucas.webm` contient uniquement une voix de synthèse française produite par eSpeak NG puis encodée en Opus avec FFmpeg. Le parcours Chromium de `e2e/ai.spec.ts` vérifie séparément le micro, la correction avant validation et la libération de l’URL audio avec un transport de test. Ce test local ne valide aucun fournisseur. Aucun test ne doit inscrire une question privée, une transcription, une identité réelle ou un secret dans le rapport.

Conserver pour chaque fonctionnalité le délai, la tâche vérifiée, le modèle utilisé ou un code d’erreur nettoyé. Une configuration seule ne prouve pas une réponse. Une vérification dans un build avec base éphémère ne garantit pas la disponibilité permanente de l’espace élève sur l’URL publique.
