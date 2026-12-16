# Studio Paco · Préparation hebdomadaire et vidéothèque

## Environnement isolé

1. Installer le [Studio](studio-paco.md) et le [service vidéo](studio-worker.md) sur une pile de test sans données réelles. Préparer les variables privées indiquées dans `.env.example`. Conserver `PACO_RENDER_OFFLINE=true`, `PACO_PROVIDER_CHECKS=false`, `PACO_APP_ENABLED=false`, `PACO_PUBLISH_ENABLED=false`, `PACO_TIKTOK_ENABLED=false`, `PACO_EMAIL_ENABLED=false` et `PACO_PUSH_MODE=off`. Ne pas configurer les clés des fournisseurs pour une simulation.
2. Examiner les migrations déjà appliquées. Après Auth, le schéma Studio initial et les migrations V2, appliquer les migrations listées ci-dessous dans l'ordre avec `supabase migration up --local` sur la pile locale. Conserver les anciens fichiers SQL et les données. Ne pas exposer les schémas privés via PostgREST. Aucune migration n'active un envoi ou un droit de connexion.
3. Monter le kit d'origine hors dépôt. Vérifier les empreintes, les licences et les dépendances décrites dans le [guide moteur](studio-engine.md). Le montage `PACO_KIT_V2_DIR` ajoute les poses de la vidéothèque pour la production. Les deux empreintes attendues figurent dans `lib/studio/kit.ts`.
4. Pour une consultation locale, utiliser le rôle admin de test autorisé, la même base et le même stockage privé pour le serveur et le worker. Le navigateur doit être connecté avec ce compte. Les liens ne contiennent aucun jeton. L'écran [Ma semaine](http://127.0.0.1:3000/admin/studio-paco) et la [Vidéothèque élèves](http://127.0.0.1:3000/admin/studio-paco?videotheque=eleves) restent privés.

| Migration du 16 décembre | Effet |
| --- | --- |
| 000400 | Semaines, dates proposées, décisions, preuves, santé, rappels internes et réservations des coûts |
| 000410 | Consommation par production, estimation USD et plafonds partagés |
| 000500 | Catalogue, file de production, versions, relectures, décisions et suspension de l'accès |
| 000550 | Progression, réponse et ressenti élève, séparés du profil |
| 000600, 000610 | Abonnements chiffrés, consentement, livraison et purge des rappels élèves |
| 000620 | Cloisonnement des lots de test et de production, filiation des brouillons sociaux |
| 000630 | Changement de compte, première réponse vidéo et références opaques |

## Essais reproductibles

```sh
pnpm studio:week 2026-12-18
pnpm studio:library estimate
pnpm studio:library demo
pnpm studio:library status
pnpm studio:library verify
```

La commande semaine utilise une base jetable, une horloge contrôlée et une sortie privée avec `semaine.json`. Le moteur produit sept MP4 d'essai et intercepte les appels réseau. Les propositions de démonstration disparaissent avec la base temporaire. Vérifier le nombre de fichiers, la date du lundi, le rappel unique et zéro créneau.

La commande `demo` utilise la base Supabase locale et conserve les versions d'essai. Pour reprendre des rendus locaux déjà calculés, lancer `pnpm studio:library demo /chemin/prive/films-test`. Le dossier contient un sous-dossier par ID avec le résultat JSON, le master, les segments éventuels et l'affiche. La commande relit les fichiers présents. `verify` compare l'empreinte du dossier et les SHA-256 des fichiers stockés et renvoie un code non nul si le lot est incomplet. Les fichiers d'essai utilisent eSpeak NG et portent un marquage. Ils sont exclus des validations et des accès élèves. L'environnement réel doit avoir sa propre base, sans copier les versions de test.

## Préparer une vraie production autorisée

- Vérifier les accès indépendants à la base, le droit de connexion de `paco_worker`, le montage du kit, le cache vocal persistant privé, les buckets privés et le dernier passage horodaté dans **Réglages**. Lancer `pnpm studio:worker` ou le conteneur documenté. Le rôle du service peut préparer, sans approbation humaine ni création de date de diffusion.
- Vérifier la clé de projet et l'organisation bénéficiaire auprès d'OpenAI. Les seuls domaines destinataires des clés de génération sont `api.openai.com` et `api.elevenlabs.io`. Renseigner les variables du [service vidéo](studio-worker.md) et le [modèle exact](studio-editorial.md). Confirmer le droit d'utiliser la voix française de Paco et le tarif par caractère. Autoriser les lectures de diagnostic uniquement dans l'environnement prévu. Fixer `PACO_RENDER_OFFLINE=false` pour les rendus autorisés. Un catalogue de modèles accessible ne prouve aucun droit de recherche ou de synthèse.
- Le plafond du lot est de **60 USD OpenAI et 30 000 crédits ElevenLabs**, toutes versions et tentatives comprises. Les limites quotidiennes, mensuelles et de crédits inclus peuvent suspendre le traitement plus tôt. Les appels du Studio se partagent les plafonds globaux, indépendants du coach. Le premier calcul donne 90 requêtes, 30 recherches et environ 22 800 caractères. La somme théorique des réservations maximales de texte et de recherche atteint 83,12 USD. Les reçus réduisent l'estimation au fur et à mesure. La génération complète sous 60 USD dépend de la consommation mesurée.
- Avec des crédits inclus uniquement, isoler la clé et vérifier le solde de l'organisation, les éventuelles autres consommations, la date limite UTC exclusive et l'absence de bascule facturable. La limite déclarée n'est pas une interrogation du solde OpenAI en temps réel. Laisser les appels suspendus si cette isolation est incertaine. Aucune recharge ni bascule Vercel AI Gateway n'est programmée. Une prise en cache évite une nouvelle dépense. Une réservation à l'issue incertaine reste comptée. Rapprocher le reçu avant toute intervention sur la file. Ne jamais effacer les coûts pour relancer un lot.
- La production du lot, la préparation hebdomadaire et les retouches manuelles ont des autorisations distinctes. Si le budget n'est accordé que pour le lot, laisser la préparation hebdomadaire désactivée et les clés absentes du serveur web.

### Vidéothèque élèves

L'administrateur peut choisir **Produire les 30 vidéos** une fois, ou utiliser `pnpm studio:library start` avec l'accès d'administration privé du même environnement. Lancer le service vidéo séparément. Consulter `pnpm studio:library status`, corriger le motif de blocage puis utiliser `pnpm studio:library resume`. Les baux expirés reviennent dans la file seulement quand la reprise est sûre. Les réservations non rapprochées et la limite de trois tentatives bloquent les reprises ordinaires. Aucun build n'initialise le lot.

Les pilotes 10, 13, 14 et 29 passent en priorité. Les 26 autres conservent leurs identifiants. Le dossier, le modèle, le master, l'affiche, les chapitres et les segments du défi sont liés à la version. Vérifier en entier le master, chaque choix, les preuves et les droits. Corriger ou refuser conserve l'historique. Une correction conserve l'ancienne version approuvée disponible jusqu'au remplacement, sauf retrait. Un refus coupe sa mise à disposition. La validation groupée rend un résultat par version.

Pour ouvrir le catalogue, activer explicitement les deux contrôles `PACO_APP_ENABLED=true` côté application et la mise à disposition dans le Studio. Seules les versions approuvées complètes avec des justificatifs en cours de validité sont éligibles. Les [droits individuels](mes-videos.md) sont réévalués côté serveur. Les segments de correction exigent une réponse. Une suspension et le retrait ciblé arrêtent la remise de nouveaux liens. Les liens signés déjà distribués ont une durée de vie limitée.

La déclinaison sociale facultative crée un brouillon distinct sans date. L'enrichissement est arrêté par défaut. `pnpm studio:library enrichment 15` propose des thèmes à instruire, sans démarrer de rendu. L'objectif de 45, 75 puis 105 épisodes suppose 15 nouvelles scènes validées par mois. Le planificateur accepte des signaux agrégés autorisés. La commande locale utilise les lacunes du catalogue et l'historique éditorial sans texte d'élève.

### Ma semaine

Activer la préparation seule dans **Réglages** après autorisation des dépenses hebdomadaires. Vendredi à 9 h de Paris, le service crée au maximum sept propositions pour la semaine suivante. Un démarrage le samedi rattrape cette préparation. Le premier passage ne reprend que les brouillons initiaux intacts du planificateur sans approbation, tâche, export ni créneau. Le dimanche à 10 h, un seul récapitulatif privé recense les fichiers accessibles. L'e-mail requiert son propre accord et sa configuration. Une préparation activée ne vaut aucune autorisation de publier.

Visionner, vérifier les sources et droits et relire les déclarations et les trois légendes. Chaque décision porte sur la version et le fichier précis. Une correction ou un remplacement demande une nouvelle relecture. Un jour sans validation reste vide. La programmation réserve 18 h de Paris. Seul [Make 9240027](studio-make.md) peut déclencher une diffusion pendant la fenêtre prévue. Un reçu incertain exige un contrôle humain.

## Arrêt et retour arrière

Suspendre les accès élèves aux nouveautés, la préparation, les courriels et les départs. Arrêter le processus si un appel payant doit être empêché immédiatement. Conserver les reçus des appels déjà engagés. Suspendre le scénario avant toute intervention sur une opération sociale. Restaurer au besoin une version approuvée encore compatible ou revenir au serveur et au worker précédents, sans supprimer les tables, les prises ou les historiques. Vérifier les baux et les versions avant redémarrage. Pour les notifications et le cache du navigateur, suivre la [procédure dédiée](pwa-notifications.md).

Pour contrôler le lot entier dans le navigateur, lancer le serveur compilé local et exécuter `PACO_CAPTURE=true PACO_DEMO_MEDIA_DIR=/chemin/prive/films-test pnpm e2e e2e/studio.spec.ts`. Cette variante charge les 30 rendus d'essai deux fois dans une base jetable, vérifie les empreintes, teste le refus de validation et ouvre le pilote 10 dans le lecteur admin.
