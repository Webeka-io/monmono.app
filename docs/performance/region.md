## Lot A — Régions et prévisualisations

Contrôle en lecture seule le 17 décembre 2026 vers 20 h 15 UTC. Le connecteur Vercel a renvoyé 404 sur le projet. L’API Vercel avec l’accès cloud du projet a confirmé les éléments suivants.

- Le projet `webeka/monmono.app` (`prj_9tuKqqlpeH1I0bbouWCSYdLs9cPo`, identifié dans `scripts/monmono-release.ts`) pointe vers `Webeka-io/monmono.app`, branche de production `main`. Le déploiement Git `dpl_HguaCsTEJE9yon43podxfgxrpjC4` était READY sur `www.monmono.app`, au SHA `4bc6d014617596015535d524309481c45ca20f14`. Il n’y a aucun écart de code avec la référence. Le domaine `monmono.app` redirige en 308 vers `www.monmono.app`. Le projet a aussi le domaine vérifié `monmonoapp.vercel.app`.
- Fluid Compute est actif. Le projet (`resourceConfig.functionDefaultRegions`) et le déploiement (`regions`) indiquent uniquement **iad1** (Virginie). Aucune surcharge `functions` ou `preferredRegion` trouvée sur la référence. Next 16.5.2 utilise Node.js pour `proxy.ts` et les routes étudiées. Le proxy peut s’exécuter séparément. Voir les guides installés `app/api-reference/file-conventions/proxy.md` et `route-segment-config/preferredRegion.md` sous `node_modules/next/dist/docs`.
- La référence Supabase attendue par le contrôle de publication correspond à MonMono, actif en **eu-west-1** (Irlande). La distance entre régions configurées justifie l’essai. La région de chaque invocation reste **non mesurée**. Vercel a refusé la métrique agrégée par `function_region` (HTTP 402, Observability Plus requis). Aucun service activé. Le point de présence CDN et `request.cf.colo` ne suffisent pas à déterminer la région d’un traitement. Les anciennes médianes de requêtes ne sont pas cumulées.
- **Prévisualisations A/B non mesurées.** La liste des noms de variables Preview ne contient ni `SUPABASE_PREVIEW_PROJECT_REF`, ni l’URL, ni les clés Supabase, ni `PACO_AI_MODE` et `BILLING_SALES_ENABLED` exigés par le contrôle de publication. Aucune autre base Mon Mono de recette identifiée et aucune branche Supabase visible sur ce projet. Aucun déploiement, accès aux données des élèves, déplacement de base ou modification de configuration.

### Refaire les vérifications

Utiliser le connecteur Supabase (`list_projects`, puis `list_branches` pour MonMono). Lire les métadonnées suivantes avec le client Vercel autorisé, sans exporter les réponses brutes ni déchiffrer de variables. Les chemins sont relatifs à `https://api.vercel.com` et `$P` désigne l’identifiant du projet ci-dessus.

```text
GET /v9/projects/$P?slug=webeka
GET /v9/projects/$P/domains?slug=webeka
GET /v13/deployments/www.monmono.app?withGitRepoInfo=true&slug=webeka
GET /v13/deployments/dpl_HguaCsTEJE9yon43podxfgxrpjC4?withGitRepoInfo=true&slug=webeka
GET /v10/projects/$P/env?decrypt=false&slug=webeka
```

La requête agrégée en lecture seule à rejouer si la fonctionnalité est disponible est `POST /v2/observability/query?teamId=<équipe>` avec le corps suivant. Remplacer les identifiants par les valeurs vérifiées pour chaque déploiement.

```json
{
  "metric": "vercel.function_invocation.count",
  "scope": {"type": "project", "ownerId": "<équipe>", "projectIds": ["<projet>"]},
  "aggregation": "sum",
  "groupBy": ["function_region"],
  "filter": "deployment_id eq '<déploiement>'",
  "limit": 10
}
```

### Essai proposé, sans changement actif

1. Préparer deux prévisualisations protégées du même SHA dans le projet confirmé, avec la même base de test isolée en Irlande, des comptes synthétiques et des droits identiques. Suivre `docs/preview-v2.md` pour la séparation des accès et vérifier `scripts/monmono-release.ts`. Régler `PACO_AI_MODE=off`, fermer la facturation, les ventes, la voix réelle, la publication, les envois et tout audit Stripe. Exclure les secrets et les alias de production. La commande `pnpm test:ia:preview` effectue des appels payants et doit rester hors de cet essai. Les jeux de données locaux restent réservés au serveur local.
2. Contrôler **Settings → Functions → Function Region**. Conserver A sur la valeur existante `iad1`. Dans une copie de travail jetable dédiée à B, ajouter uniquement la ligne suivante à la racine de `vercel.json`. Cette [option Vercel](https://vercel.com/docs/functions/configuring-functions/region) à région unique est disponible dès Hobby et s’applique par défaut à toutes les fonctions. Next.js 16.5.2 déprécie `preferredRegion`.

```diff
--- a/vercel.json
+++ b/vercel.json
@@ -1,3 +1,4 @@
 {
   "$schema": "https://openapi.vercel.sh/vercel.json",
+  "regions": ["dub1"],
   "framework": "nextjs",
```

3. Après vérification des prérequis, utiliser `vercel deploy --target=preview --scope webeka` depuis chaque copie liée au bon projet, puis `vercel inspect "$URL" --scope webeka`. Contrôler la région dans le détail des fonctions et, sur les previews uniquement, relever `process.env.VERCEL_REGION` dans une trace de test agrégée séparément pour proxy, serveur élève et API. Vérifier la révision, l’URL immuable et l’absence d’alias public. Alterner les URLs depuis le même client, même profil et même cache, isoler les premières invocations. Comparer les p75 de session, profil, droits, historique, affichage utile, première réponse et disponibilité audio. Simuler les fournisseurs de façon identique sur les deux versions, y compris première trame et fin du flux, interruptions et erreurs. Vérifier également les webhooks simulés et les intégrations désactivées. Toute mesure sur un double exclut la latence du fournisseur réel.
4. Pour annuler le lot A, retirer uniquement la ligne ajoutée dans la copie B, puis reconstruire en Preview et vérifier `regions=["iad1"]`. Si le réglage de projet a ultérieurement été modifié, rétablir d’abord sa valeur initiale `iad1` dans **Settings → Functions**, puis vérifier sur un nouveau déploiement autorisé. Le test proposé ne modifie pas ce réglage. **Aucun gain régional démontré.**
