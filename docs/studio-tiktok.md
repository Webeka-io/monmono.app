# TikTok avec Studio Paco et Zernio

Cette destination est facultative. Le module 32 du scénario Make **9240027** reste son seul ordre de départ. Le Studio ne crée ni calendrier Zernio, ni compte, ni abonnement. Conserver `PACO_TIKTOK_ENABLED=false`, l’option administrateur désactivée et `tiktok=off` dans le module 1 jusqu’à la fin des vérifications. Aucune connexion TikTok réelle n’a été testée.

## Vérifications préalables

- Lire les [conditions de partage TikTok](https://developers.tiktok.com/doc/content-sharing-guidelines/). TikTok exclut les utilitaires privés des cas d’usage de son API Direct Post et interdit notamment l’ajout de logos, liens et filigranes promotionnels. Faire confirmer à Zernio que le partage via son client autorisé couvre l’usage envisagé. En cas de doute, laisser TikTok coupé.
- Les rendus automatiques comportent la signature Mon Mono et ne sont donc pas proposés à TikTok. Utiliser uniquement un **import original** sans marquage promotionnel ajouté, compatible aussi avec les trois autres réseaux. Vérifier soi-même l’image, la voix, les droits et la musique. L’envoi utilise le même export approuvé et planifié pour le jour de Paris.
- Vérifier le [tarif Zernio](https://docs.zernio.com/pricing/social) et les éventuelles limites du compte avant de le relier. Limiter la clé au profil Mon Mono, à la connexion, à la lecture des comptes et des publications et à l’écriture des publications nécessaires. Garder les journaux du fournisseur, de Make et de l’hébergement exempts de paramètres du retour OAuth, de corps de requête et de liens privés.

## Autoriser un compte et une vidéo

1. Uniquement dans les environnements de production approuvés du serveur et du worker, définir `ZERNIO_PROFILE_ID` et `ZERNIO_API_KEY` pour ce profil. Les contrôles de production du Studio restent obligatoires. L’activation de la diffusion est indépendante de la connexion.
2. En tant qu’admin, dans **Réglages**, saisir le pseudo TikTok attendu et choisir **Connecter TikTok**. Le [parcours OAuth Zernio](https://docs.zernio.com/guides/connecting-accounts) revient sur `https://www.monmono.app/api/studio-paco/tiktok/callback` dans la même session. Le serveur consomme un état à usage unique valable dix minutes, contrôle le profil, l’identifiant social, le pseudo, les permissions et l’état du compte. Une reconnexion retire les accords et désactive la branche.
3. Dans la validation de chaque version déjà planifiée, ouvrir l’aperçu final TikTok. Le lien et sa preuve expirent au bout de 15 minutes. Regarder la vidéo complète, contrôler le destinataire et la date, modifier la légende et choisir la visibilité. Les interactions commencent désactivées. Déclarer les intérêts commerciaux et l’IA, confirmer les droits et donner son accord pour cette vidéo uniquement. Un partenariat exige une visibilité publique ou réservée aux amis réciproques. Une restriction incompatible bloque le départ.
4. Vérifier la branche en simulation locale. Seulement après autorisation de mise en service, activer les drapeaux globaux du Studio et de TikTok sur le serveur et le worker, l’option administrateur, puis `tiktok=on` dans le module 1. Ne modifier aucun autre module ni déclencher de publication manuelle de test.
5. Pour retirer l’accord avant transmission, rouvrir cette version et sélectionner **Retirer cet accord**. Couper la branche empêche de nouveaux envois. Une publication déjà acceptée doit être vérifiée directement chez Zernio et sur TikTok.

## Contrat et incidents

Le module 32 utilise le jeton éphémère TikTok en Bearer et les seuls champs `day`, `run_id`, `delivery_id`, `account_id`, `consent_id`. La réponse **202** confirme la mise en file. Les répétitions identiques ne créent aucun deuxième travail. Le serveur puis le worker relisent l’identité, la version, les droits et les [capacités du créateur](https://docs.zernio.com/platforms/tiktok/posts). Le worker vérifie le SHA-256 de l’export avant l’appel à `POST /v1/posts` avec `publishNow` et les [réglages TikTok v1](https://docs.zernio.com/platforms/tiktok/fields).

L’identifiant Zernio atteste la soumission. Un rapprochement par lecture de `GET /v1/posts/{id}` vérifie la destination, le statut et le lien de profil, toutes les deux minutes environ pendant 24 heures. Le fournisseur peut différer une vidéo au plafond de publication. Après un refus, une réponse ambiguë, une interruption en cours d’envoi ou une absence de preuve, vérifier les journaux privés et le compte cible. Aucun renvoi automatique. Ne réarmer qu’après preuve d’absence et nouvel examen des conditions.

## Simulation

Depuis la racine, exécuter `pnpm exec tsx --test tests/studio-tiktok.test.ts`, puis avec Supabase local `pnpm exec tsx --env-file=.env.local --test tests/studio-tiktok.integration.ts`. Cette seconde suite crée des bases PostgreSQL locales éphémères. Les appels sociaux et les signatures sont remplacés par des doubles explicites, et tout appel à `fetch` échoue. La route HTTP livrée refuse les environnements de test et de preview.
