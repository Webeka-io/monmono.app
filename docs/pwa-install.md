# Installer Mon Mono et contrôler les notifications

L’installation, l’autorisation des notifications et les réglages de Paco sont indépendants. Mon Mono fonctionne dans le navigateur sans installation, sans notification et sans IA. La [procédure serveur](pwa-notifications.md) décrit les variables, le stockage, l’ordonnanceur et les modes de diffusion.

## Origine et mise à jour

Utiliser une seule origine HTTPS. En production, vérifier que `https://monmono.app/` redirige vers `https://www.monmono.app/`, que cette page répond directement et que `APP_URL` correspond à ce dernier domaine. En preview, utiliser uniquement l’origine et les comptes de test de la preview. Sur le poste local, conserver `http://127.0.0.1:3000` pour la connexion et les essais. L’installation et les autorisations sont propres au navigateur, à l’origine et à l’appareil.

Le manifeste `/manifest.webmanifest` démarre sur `/app`. Les raccourcis ouvrent Accueil, Paco et Progression. La session détermine si la connexion ou l’accueil initial sont requis. Le cône de Mon Mono est décliné en PNG 192 et 512, avec une version maskable 512, une icône Apple 180 et un pictogramme de notification 96. Contrôler leur rendu sur un écran d’accueil clair puis sombre.

Le navigateur enregistre `/sw.js` à la racine avec revalidation. Vérifier HTTP 200, le type JavaScript, l’en-tête `Service-Worker-Allowed` de valeur `/` et le cache HTTP désactivé. À chaque changement des ressources publiques hors ligne, incrémenter la version dans ce fichier. Le nouveau worker attend la fermeture des anciennes fenêtres, sans forcer le rechargement d’un débrief, d’une capture micro ou d’une vidéo. Lors de l’activation, seules les anciennes versions du cache `monmono-public-` sont supprimées.

Le cache explicite contient la page hors ligne, une pose de Paco, deux polices et deux icônes. Aucune page élève, vidéo, donnée API ou opération sensible n'y est enregistrée. Les lectures avec Range et les accès Auth, Studio et API passent directement au réseau. La page « Tu es hors connexion » apparaît uniquement quand une navigation échoue sur le réseau. Réessayer après reconnexion. L’application ne confirme jamais un enregistrement hors ligne.

## Recette sur appareils réels

Employer un compte jetable explicitement autorisé en mode `test`, après validation du serveur et autorisation d’un essai externe. La simulation et l’émulation ne prouvent aucune réception réelle.

1. **iPhone ou iPad, version 16.4 ou ultérieure, à vérifier sur appareil réel.** Dans Safari, ouvrir `/defis` et réussir un défi comme invité. Vérifier la correction, le replay et la proposition d’installation. Choisir Partager, puis Sur l’écran d’accueil et Ajouter. Activer « Ouvrir comme app web » si proposé. Ouvrir l’icône et se connecter si nécessaire. Vérifier l’absence de bannière d’installation en mode autonome. Le compte et le résultat invité ne sont pas forcément transférés entre Safari et l’icône. Contrôler les marges, le clavier et la barre de navigation dans les deux orientations.
2. **Android, à vérifier sur appareil réel.** Dans Chrome, réussir un défi. Refuser l’installation, puis vérifier que les paramètres permettent quand même de choisir les rappels. Installer ensuite depuis le menu du navigateur et vérifier le lancement depuis l’icône.
3. **Ordinateur, à vérifier sur appareil réel.** Dans Chrome ou Edge, vérifier l’installation depuis les paramètres. Vérifier le parcours au clavier sans installation, le refus de permission et les indications de déblocage. Sur un navigateur sans API compatible, vérifier que le suivi et le débrief restent disponibles.
4. **Sur chaque appareil.** Dans Paramètres, choisir « Les rappels de Paco ». Vérifier l’heure locale, le fuseau et l’aperçu discret. Désélectionner tous les sujets et constater que l’activation reste impossible. Choisir la leçon et l’examen. Activer explicitement et autoriser. Vérifier le statut d’appareil principal. Demander un test, fermer rapidement l’application et contrôler la réception effective. « Test envoyé » signifie que le service push a accepté le message. L’appareil peut le retarder ou le filtrer.
5. Ouvrir le test et retrouver les réglages. Après expiration d’une session, vérifier la reprise après authentification. Sur un second appareil, vérifier qu’une simple connexion ne change pas l’appareil principal. L’activer explicitement, renseigner l’examen de demain et la leçon d’aujourd’hui puis contrôler, sur une plage autorisée, la priorité de l’examen à 19 h et l’absence d’un second rappel.
6. Retirer la permission dans le système et rouvrir l’application, puis tester la désactivation sur un seul appareil, la désactivation globale et la déconnexion. Contrôler côté serveur les révocations et l’absence de nouveau départ. Un message déjà transmis peut encore s’afficher. Supprimer le compte d’essai selon la procédure autorisée.

## Tests navigateur isolés

Avec Supabase CLI et le serveur local en mode d’envoi désactivé, exécuter les contrôles suivants.

```sh
pnpm exec tsx --test tests/pwa.test.ts
PACO_CAPTURE=true pnpm exec playwright test e2e/pwa.spec.ts e2e/public.spec.ts
```

Les doubles du navigateur remplacent le service Push et la demande de permission. Vérifier sur la page publique le menu au clavier et la démonstration sans chargement de vidéo, puis sur `/defis` la lecture du défi et sa correction. Les captures locales sont écrites dans le dossier des résultats Playwright. Ne pas considérer les tests avec fournisseur intercepté comme une livraison sur appareil.

## Incident et retrait

Couper les départs côté serveur et arrêter la tâche unique selon le [guide serveur](pwa-notifications.md). Pour une régression du client, remettre la version corrigée à la même adresse `/sw.js`, avec un nouveau numéro de cache. Fermer puis rouvrir les fenêtres quand aucune action n’est en cours. Ne supprimer ni les cookies de session ni les données élève.

Pour un retrait durable, retirer l’inscription du worker dans le client et déployer temporairement à la même adresse un script de retrait. Dans son événement d’activation, supprimer uniquement les caches préfixés `monmono-public-`, désabonner le PushManager si présent puis appeler `self.registration.unregister()`. Conserver cette réponse assez longtemps pour les installations inactives. Vérifier la révocation serveur indépendamment du navigateur. Sur l’appareil de recette, vérifier l’absence de worker et de caches applicatifs dans les outils développeur, puis retrouver le compte en ligne. Ne jamais utiliser un effacement global du stockage de l’origine.

## Références

- [Guide PWA de Next.js](https://nextjs.org/docs/app/guides/progressive-web-apps)
- [Web Push sur iPhone et iPad, WebKit](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)
- [Installation PWA, MDN](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable)
- [Push API](https://developer.mozilla.org/en-US/docs/Web/API/Push_API) et [PushManager.subscribe](https://developer.mozilla.org/en-US/docs/Web/API/PushManager/subscribe)
