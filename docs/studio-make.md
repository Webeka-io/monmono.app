# Studio Paco et Make

Le seul déclencheur de publication est le [scénario Studio Paco 9240027](https://eu1.make.com/1026124/scenarios/9240027). Le relevé du kit le montre arrêté en mode `diagnostic`. Le serveur ne connaît pas son état actuel. Ne pas importer le relevé comme blueprint et ne créer aucune tâche de publication supplémentaire.

## Préparer et vérifier

1. Installer les migrations Studio en local, lancer le worker et garder les deux commutateurs de publication désactivés. Vérifier la prévisualisation admin, l’import, l’export privé, les contrôles du fichier, les versions et les approbations. Les routes serveur Make utilisent la connexion PostgreSQL dédiée au rôle `paco_make`. Ne communiquer aucun accès PostgreSQL à Make.
2. Exécuter les contrôles du kit depuis sa racine privée avec `python3 kit/verifier.py --decoder` et `node --test integration/verifier-contrat.mjs`. Puis, dans le dépôt et avec la pile Supabase locale, lancer les suites suivantes.

   ```sh
   pnpm exec tsx --test tests/studio-make.test.ts
   pnpm exec tsx --env-file=.env.local --test tests/studio-make.integration.ts
   ```

   Chaque intégration crée une base PostgreSQL éphémère locale, y applique la migration et la supprime à la fin. Les branches de diffusion sont simulées par injection d’une horloge et d’un stockage dans les tests. Les formulaires, la réservation, les verrous et les reçus passent par le code serveur. Les tests échouent si un service HTTP externe est appelé.

3. Le 16 décembre 2026, trois POST vides sans clé sur le domaine sans www ont renvoyé 308 vers www. Sur les adresses directes ci-dessous, le serveur a renvoyé respectivement 503 (clé indisponible), 401 et 401. Ces sondes ne confirment ni le démarrage du scénario ni une livraison. Aucun accès Make n’a permis d’inspecter le scénario actif. Le code accepte le domaine historique et le domaine canonique, sous les mêmes contrôles. Après autorisation et déploiement, régler les modules existants sur les URL directes et couper le suivi des redirections. Conserver le JSON racine, la confidentialité des données, les jetons distincts et les trois destinations existantes. Refaire les sondes sans clé, puis le précontrôle authentifié. Toute redirection ou réponse 503 empêche le démarrage.

   - Module 3, `https://www.monmono.app/api/studio-paco/make/v1/claim`
   - Modules 6, 8 et 11 et branches d’erreur 20, 23, 26 et 29, `https://www.monmono.app/api/studio-paco/make/v1/result`
   - Branche 32 laissée arrêtée, `https://www.monmono.app/api/studio-paco/make/v1/tiktok`

4. Générer dans le gestionnaire de secrets une valeur aléatoire dédiée d’au moins 32 octets, encodée en base64url sans remplissage. Configurer `PACO_MAKE_KEY` côté serveur et **uniquement le module 3** avec une connexion HTTP de type API key, emplacement en-tête, nom `X-Paco-Key`, domaine autorisé limité à `www.monmono.app`. Ne jamais copier une clé Supabase, ElevenLabs ou Zernio dans cette connexion. Pour une rotation, suspendre Make et la diffusion, renouveler la valeur aux deux extrémités puis refaire le précontrôle.
5. Le relevé hors ligne du scénario indique uniquement l’en-tête `Accept` sur le module 3. Sans `X-Paco-Key`, aucune réservation ni contrôle authentifié ne peut aboutir. Conserver le module 1 sur `diagnostic` tant que la connexion est incomplète. Seuls la date et le contrôle de chaîne YouTube du module 2 doivent s’exécuter. Vérifier la programmation quotidienne à 18 h, fuseau `Europe/Paris`. Passer en `preflight`, TikTok sur `off`, serveur et Studio arrêtés. Effectuer un contrôle autorisé à l’heure prévue et vérifier sous `3.data` le contrat `paco.make.v1`, l’action `preflight`, la date et le même identifiant d’exécution. Les contrôles d’identité, de schéma, d’heure et de stockage doivent réussir. Les indicateurs d’activation et `write_performed` doivent être faux. Hors de la fenêtre, `schedule` vaut faux. Aucune réservation, URL signée ni branche sociale ne doit apparaître. Un contrôle est inscrit dans le journal séparé des précontrôles. En cas d’écart, corriger ensemble les correspondances et les tests avant tout essai réel.

## Exécution

Après validation du premier véritable fichier et des comptes, et seulement sur autorisation explicite, activer le serveur de production et le réglage administrateur, lever la suspension, passer le module 1 sur `live` et activer le scénario existant. Ne pas utiliser « Run once » pour publier. Surveiller la prochaine exécution et chaque retour.

Les appels utilisent POST `application/x-www-form-urlencoded`, 4 096 octets au maximum. Aucun paramètre en double ni champ supplémentaire.

Les limites s’appliquent après authentification. La réservation admet 120 demandes par minute avec la clé Make. Chaque tentative a ensuite son propre compteur par minute, avec 180 appels pour les reçus des trois réseaux principaux ou 120 pour l’ordre TikTok. Un jeton inconnu, expiré ou associé à un autre lot ne consomme aucun de ces crédits. Les répétitions identiques sont comptées sans répéter l’opération. En cas de réponse 429, attendre la minute suivante et vérifier la validité du jeton avant de renouveler uniquement la demande concernée.

- **Claim** — Fournir `mode`, `day`, `run_id`, `instagram_id`, `facebook_id`, `youtube_id` et `tiktok`. Les identifiants sont des chaînes vérifiées contre `lib/studio/types.ts`. Un champ YouTube vide autorise les deux branches Meta et signale l’échec avant envoi pour YouTube. Une valeur divergente bloque le lot. La fenêtre normale va de 18 h à 18 h 29 incluses, heure de Paris. Les créneaux antérieurs ne sont jamais rattrapés.
- **Distribution** — Seule l’action `publish` avec `approval=approved` et une branche `send` autorise le départ. Les modules 5 et 7 utilisent leurs comptes épinglés. Le module 9 télécharge le MP4 signé avant le module 10. Vérifier la catégorie 27, la visibilité publique, les notifications, le public enfant et le contenu synthétique. Chaque autorisation est délivrée une seule fois. L’URL signée et les jetons de reçu durent deux heures et restent confidentiels.
- **Résultats** — Les modules 6, 8 et 11, ainsi que les branches d’erreur, postent `day`, `run_id`, `delivery_id`, `platform`, `outcome` et `external_id` si disponible avec `Authorization: Bearer` suivi du jeton propre à cette tentative. Un reçu strictement identique reste accepté pendant la validité de ce jeton. L’identifiant fourni par le réseau confirme la soumission. Vérifier ensuite la visibilité et le lien chez le diffuseur avant de marquer la publication visible.
- **TikTok** — Garder la branche 32 arrêtée tant que la connexion Zernio, les autorisations, les options du compte et le consentement propre à la vidéo ne sont pas validés. Tester d’abord la branche avec les doubles locaux. Activer ensuite, sur autorisation, le réglage serveur, le réglage Studio et le commutateur du module 1 sans modifier les autres branches.

## Incident et reprise

Suspendre la diffusion dans le Studio, couper le drapeau serveur et mettre Make en pause. Un envoi déjà accepté ne peut pas être annulé par la suspension. Le serveur peut toujours recevoir les reçus des envois engagés. Vérifier les journaux techniques et les comptes concernés avant toute action. Le worker signale les reçus expirés et les journées sans appel au-delà de 18 h 30. Il ne republie rien.

Un reçu `unknown`, une soumission sans identifiant ou un accusé perdu imposent une vérification manuelle. Seul un échec certain avant envoi, notamment `download_failed` pour YouTube, ou une absence attestée par l’opérateur permet le réarmement de cette destination. Une reprise doit utiliser le même lot et une nouvelle exécution le même jour entre 18 h et 18 h 29. Les autres réseaux restent bloqués. En cas de retour à la version précédente, conserver la base, les fichiers et les preuves. Toute suppression d’une publication requiert une décision distincte.
