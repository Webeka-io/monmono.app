# Accès à l’espace élève

Mon Mono utilise les mots de passe et la confirmation d’adresse de Supabase Auth. Activer le fournisseur **Email**, la confirmation et les modèles par défaut de Supabase qui envoient le lien `{{ .ConfirmationURL }}`. Conserver huit caractères au minimum et régler les limites d’envoi pour chaque projet.

## Configuration séparée

| Contexte            | Variables et redirections                                                                                                                                                                                                                                        |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Développement local | `SUPABASE_ENV=local`, `APP_URL=http://127.0.0.1:3000`. L’API Supabase et le site doivent être sur la machine locale. Les URL de retour sont définies dans `supabase/config.toml`.                                                                                |
| Vercel Preview      | `SUPABASE_ENV=preview` et `APP_URL` avec l’origine HTTPS stable de cette preview. Définir aussi `SUPABASE_PREVIEW_PROJECT_REF` avec la référence du projet Supabase de test isolé. L’hôte de l’API doit correspondre à cette référence suivie de `.supabase.co`. |
| Production          | `SUPABASE_ENV=production`, origine HTTPS du site et projet Supabase distinct. Réserver ces réglages au contexte Production de Vercel.                                                                                                                            |

Dans Supabase, régler **Authentication → URL Configuration → Site URL** sur l’origine `APP_URL`, puis autoriser uniquement l’URL de retour `<APP_URL>/auth/callback**` de cet environnement. Les paramètres de requête servent au flux PKCE et à la destination interne. Ne jamais autoriser globalement tous les domaines de preview. L’origine n’inclut aucun chemin.

Utiliser les variables du projet correspondant, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` et `SUPABASE_SECRET_KEY` (serveur uniquement). Après un changement des valeurs publiques, reconstruire l’application. Un réglage manquant ou incohérent désactive l’espace élève. La démonstration sur `/#exemple` et le défi invité sur `/defis` restent utilisables. Le contexte Vercel Preview ou Production doit correspondre à `SUPABASE_ENV`.

## Mise en service sur www.monmono.app

1. Dans Vercel, réserver à **Production** les trois variables Supabase du projet de production, `SUPABASE_ENV=production` et `APP_URL=https://www.monmono.app`. Vérifier que les élèves arrivent sur le domaine avec `www`. Une autre origine est refusée lors de l’inscription. Redéployer après modification.
2. Vérifier les [migrations](database.md) sur ce projet Supabase. Dans **Authentication**, autoriser les inscriptions par e-mail avec confirmation. Définir **Site URL** sur `https://www.monmono.app` et autoriser `https://www.monmono.app/auth/callback**` pour le retour.
3. Le service d’envoi par défaut de Supabase limite les destinataires aux membres de l’équipe. Avant d’ouvrir les inscriptions aux élèves, [configurer un SMTP personnalisé](https://supabase.com/docs/guides/auth/auth-smtp) avec un expéditeur vérifié. Désactiver le suivi des clics et vérifier les limites d’envoi.
4. Avec une boîte de test autorisée extérieure à l’équipe, vérifier la réception de la confirmation, l’ouverture du lien dans le même navigateur, puis la déconnexion et la réinitialisation du mot de passe.

## Session et récupération

- Le serveur utilise un client par requête avec les cookies HttpOnly de Supabase SSR. Le proxy Next.js renouvelle les cookies et exclut le cache partagé. Les lectures privées vérifient ensuite le compte avec `auth.getUser()`. Le client navigateur public dispose de son propre espace de cookies et n’accède jamais à la session privée.
- La confirmation se termine sur `/auth/callback`. Le code à usage unique s’échange dans le navigateur qui a commencé la demande. Sur un autre appareil, se connecter avec son mot de passe après confirmation. Le résultat invité ne voyage pas avec le lien.
- Pour réinitialiser le mot de passe, aller sur `/auth/oubli`. Ouvrir le lien de l’e-mail sur le même navigateur et choisir le nouveau mot de passe dans les dix minutes suivant le retour. Le serveur vérifie la session et une autorisation temporaire signée pour ce compte.
- Les demandes de connexion et de déconnexion sont des POST de même origine. Le retour après connexion est limité aux [destinations internes autorisées](routes-paco.md) et à leurs paramètres validés. Le bouton public **Commencer avec Paco** demande le retour vers `/app/paco` après confirmation et accueil initial. La déconnexion ferme la session de ce navigateur.
- Exclure les URL complètes de confirmation, paramètres, cookies et corps des requêtes de tous les journaux d’hébergement et d’observabilité. Garder les modèles de confirmation sans suivi de clic.

## Vérification

Démarrer Supabase et Next en local, puis utiliser `pnpm exec playwright test e2e/auth.spec.ts`. Cette suite utilise Mailpit, un vrai compte éphémère local et les formulaires de l’application. Elle couvre confirmation, déconnexion, réinitialisation, rejet de l’ancien mot de passe, contrôle des redirections, refus inter-origine et accès après suppression. Les tests de configuration sont dans `tests/auth.test.ts`.

Documentation de référence · [Next.js](https://nextjs.org/docs/app/guides/authentication) · [Supabase SSR](https://supabase.com/docs/guides/auth/server-side/creating-a-client) · [PKCE](https://supabase.com/docs/guides/auth/sessions/pkce-flow).
