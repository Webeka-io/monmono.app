# Proposition de PR · Mesure facultative de la première souscription Premium

Branche de travail `codex/meta-pixel-v2`. Le changement de mesure se relit séparément avec `git diff codex/premium-stripe...codex/meta-pixel-v2`. La base de production vérifiée est `main` à la révision `087d447`. La branche par défaut distante est `work`. Ne pas sélectionner cette dernière pour la revue.

## Parcours à vérifier

- Sur l’accueil et Premium, la fenêtre apparaît en bas de l’écran lorsque la mesure est disponible. La croix, le refus et l’absence de choix laissent les parcours utilisables, sans publicité. Le lien « En savoir plus » mène à la notice. Le refus est blanc et l’acceptation cyan. Le réglage reste accessible dans le pied de page, les paramètres et la notice.
- Après consentement, seul le navigateur peut compter les pages publiques. Le serveur prend en charge l’inscription confirmée, la création de la session de paiement et la première acquisition à 9,99 € TTC. Les retours Stripe, les renouvellements et les réactivations sont exclus. Le traitement privé fonctionne à partir des écritures du webhook existant.
- L’activation des campagnes, les réglages du compte publicitaire et l’autorisation des ventes restent hors de cette PR. Le [guide de mesure](meta-pixel.md) décrit le rapprochement avec le rapport de campagnes, les limites et les conditions d’arrêt.

## Ordre de revue et compatibilité

La branche contient les contributions locales antérieures. Ne pas envoyer l’ensemble directement sur la branche de production. Examiner chaque étape et ses tests, y compris les migrations respectives.

| Étape                             | Branche                            | Vérifications                                                                                              |
| --------------------------------- | ---------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Programme, oral et accompagnement | `codex/mon-mono-v2-pedagogie-paco` | [Contenus](catalogue-v2.md), identifiants, corrections et import invité                                    |
| Studio, vidéothèque et PWA        | `codex/studio-paco-semaine`        | [Préparation privée](studio-automatisation.md), [vidéos](mes-videos.md) et [rappels](pwa-notifications.md) |
| Appels avec Paco                  | `codex/paco-vocal-isole`           | [Accords, temps et budget vocal](paco-vocal.md)                                                            |
| Abonnement et résiliation         | `codex/premium-stripe`             | [Droits et première facture](billing.md)                                                                   |
| Mesure facultative                | `codex/meta-pixel-v2`              | [Consentement, envois et coût d’acquisition](meta-pixel.md)                                                |

Les migrations du dépôt ont été appliquées sur Supabase local dans l’ordre. Les tables de mesure sont isolées dans `marketing_private`. La migration additive `20261216001200_meta.sql` lit les périodes Premium de `20261216000800_premium.sql`. Aucun déclencheur publicitaire sur les tables métier. Le service worker ne met pas en cache les transmissions. Les minutes vocales, le paiement, les droits pilote, les notifications et le consentement publicitaire restent indépendants.

## Reproduire la recette

1. Récupérer `main` et vérifier sa nouvelle révision, les branches et les PR ouvertes avant toute fusion. Comparer les modifications des routes Auth, de l’offre, des liens de navigation, des migrations et des règles du service worker. Refaire la recette en cas de changement.
2. Utiliser le [guide local](local.md) avec une base sans données réelles. Vérifier la liste des migrations. Pour une [Preview](preview-v2.md), garder la protection Vercel et une base de test distincte. Ne reprendre aucune variable de production.
3. Exécuter le formatage ciblé, `pnpm lint`, `pnpm typecheck`, `pnpm audit:v2`, `pnpm test`, puis `pnpm build`. Lancer `pnpm start --hostname 127.0.0.1`, puis `pnpm integration` et `pnpm e2e` dans un autre terminal. Les essais de rendu du Studio utilisent les dépendances et le kit privés. Pour les captures du bandeau, utiliser `PACO_CAPTURE=true pnpm e2e e2e/meta.spec.ts`.
4. Les tests Playwright interceptent les requêtes du pixel avant la première navigation. Le serveur utilise un transport simulé pour les conversions. La Preview n’active ni le pixel ni les conversions. Les captures de recette illustrent le rendu avec le dispositif simulé.
5. L’activation reste conditionnée aux contrôles de confidentialité, au paramétrage des prestataires et aux autorisations du propriétaire. Aucune attribution réelle n’est déduite des simulations.

## Repli

Mettre `META_PIXEL_ENABLED` et `META_CAPI_ENABLED` à `false`, arrêter l’expédition, maintenir la purge et les retraits. Conserver la migration additive et les périodes payées. Pour le reste de l’application, suivre les procédures de repli des guides par module. Ne pas réinitialiser les données, les abonnements ni les choix des élèves.
