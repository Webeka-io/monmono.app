# Catalogue pédagogique 2.0.0

## État au 16 décembre 2026

Le contrôle a porté sur les textes, les correspondances et les compléments pédagogiques utilisés dans le parcours. Il s’agit d’une relecture documentaire assistée par IA, sans validation par un enseignant, un soignant ou une administration. Les cas de conduite sont des propositions de travail avec un moniteur, hors conduite. Le contrôle n’atteste aucun geste réel.

| Catégorie                | Importés | Vérifiés | Disponibles dans le code | À corriger | En attente | Périmés |
| ------------------------ | -------: | -------: | -----------------------: | ---------: | ---------: | ------: |
| Situations               |       64 |       64 |                       64 |          0 |          0 |       0 |
| Séries                   |      100 |      100 |                      100 |          0 |          0 |       0 |
| Vérification et sécurité |       63 |       63 |                       63 |          0 |          0 |       0 |
| Secours                  |       33 |       33 |                       33 |          0 |          0 |       0 |
| Manœuvres                |        7 |        7 |                        7 |          0 |          0 |       0 |
| Repères de l’épreuve     |        8 |        8 |                        8 |          0 |          0 |       0 |
| Total                    |      275 |      275 |                      275 |          0 |          0 |       0 |

Une série compte ici comme une relation entre fiches. Les numéros répétés, les variantes de boîte et les reformulations ne constituent pas des questions supplémentaires. La disponibilité désigne l’admission dans les parcours autorisés de cette révision. Elle ne dit rien du déploiement. **Les 275 entrées sont à recontrôler avant le 16 mars 2027**. À cette date UTC, en l’absence de relecture, elles disparaissent des parcours élèves.

## Relecture et diagnostic

Les quatre fichiers originaux de `lib/v2/data` forment le référentiel d’entrée. Le dossier est côté serveur. Les mises à jour éditoriales ciblées figurent dans `lib/v2/editorial.ts`. Les schémas Zod discriminés vérifient les structures et les relations. Les identifiants V1 restent une passerelle interne. Chaque situation a son propre `exerciceId`, un index de réponse de 0 à 2 et un objectif partagé avec sa variante.

Pour accéder à `/relecture`, utiliser un compte de test connecté dont l’UUID figure dans `PACO_REVIEWER_IDS` côté serveur, en local ou sur une Preview isolée. Avec plusieurs comptes, séparer les UUID par des virgules. L’accès est fermé en production. La recherche par numéro mène à la source paginée et aux deux fiches liées. Les fiches permettent de comparer le texte importé, ses corrections, les usages des sources et les contrôles datés.

Les commandes ci-dessous fonctionnent hors ligne après installation des dépendances. Elles ne prolongent jamais une date et ne publient aucun contenu.

```sh
pnpm audit:v2
pnpm audit:v2 --liste
pnpm audit:v2 --id=ve-40
pnpm audit:v2 --date=2027-03-16 --id=09
pnpm exec tsx --test tests/catalogue-v2.test.ts
```

La commande vérifie également les libellés de navigation. Elle se termine avec le code 1 si un élément est bloqué. La simulation du 16 mars doit donc échouer sur cette édition. Le contrôle d’intégrité compare les empreintes des contenus et des sources. Il ne consulte pas Internet et ne juge pas la véracité d’une fiche. Une modification des questions, des critères attendus, des pages, des conseils, des indices ou des adaptations de boîte impose une nouvelle relecture de l’élément concerné. Le retrait d’une fiche orale suspend les séries qui en dépendent. Les autres numéros restent indépendants. Le retrait d’une situation suspend son binôme. Un item suspendu peut rester consultable par un relecteur.

## Démarche et sources

### Programme et examen

Les quatre grilles de l’[annexe III du livret](https://www.legifrance.gouv.fr/loda/article_lc/LEGIARTI000031911477) ont été rapprochées des 9, 7, 9 et 7 objectifs, dans l’ordre du texte. Les 64 scénarios, leurs choix, explications, questions de leçon et autoévaluations sont des formulations Mon Mono. Les situations d’observation et les conseils de pratique sont des pistes à essayer sous surveillance. Les cas comportant une règle ont été rapprochés des articles ou fiches institutionnelles indiqués dans la relecture. Le cas du virage à gauche renvoie à R415-4 et R412-9. Le feu rouge temporaire renvoie à la version en vigueur de R412-30.

Le contrôle de l’[arrêté du 19 février 2010](https://www.legifrance.gouv.fr/loda/id/LEGITEXT000029209290/) et de [Service Public F2828](https://www.service-public.gouv.fr/particuliers/vosdroits/F2828) dissocie les observations de conduite du barème de l’épreuve.

| Objet                                                                                    | Référence vérifiée                                                                                                  |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Durée, installation, conduite effective                                                  | Article 4, LEGIARTI000035825917                                                                                     |
| Environ cinq minutes d’autonomie, fractionnables                                         | Article 20, LEGIARTI000021901067                                                                                    |
| Vérification et deux questions à l’arrêt                                                 | Article 24, LEGIARTI000044404590                                                                                    |
| Freinage et une des six marches arrière choisie par l’expert                             | Article 25, LEGIARTI000029209267. Le préambule ancien du livret mentionne encore une initiative du candidat.        |
| Seuil, faute éliminatoire, appréciation du contexte                                      | Article 26, LEGIARTI000021901121                                                                                    |
| Un point par composante, indépendance de la qualité d’expression, reformulation possible | Article 28, LEGIARTI000045902421. La dérogation accordant trois points automatiques a pris fin le 31 décembre 2022. |

Les pages Légifrance directes renvoyaient une erreur 403 pendant le contrôle. Les versions ont été consultées dans les [exports LEGI de la DILA](https://echanges.dila.gouv.fr/OPENDATA/LEGI/), notamment `Freemium_legi_global_20261108-140000.tar.gz` et les 42 mises à jour disponibles jusqu’au 16 décembre. Les 46 identifiants LEGIARTI distincts des fiches actives étaient en vigueur à cette date. Les 35 articles des codes de la route et des assurances correspondent aussi au texte de la [copie utilisée en V1](https://github.com/kledghq/law/tree/d6877b438126ac01e963a6da265750c0f8322b58/codes), après normalisation des lettres et chiffres. Les sept identifiants du Code de la route réémis le 24 novembre conservent leur texte. La formation PSC a été vérifiée dans la mise à jour du 17 novembre. Les liens de lecture identifient les versions des textes par leur identifiant LEGIARTI. Les liens des constructeurs illustrent uniquement des véhicules particuliers. Vérifier la notice de la voiture de leçon, notamment en cas d’équipement différent ou d’automatisation.

### Banque et renvois

Les 100 numéros ont été comparés à la [copie du document DSR/BRPCE d’avril 2024](https://www.auto-ecole-cpermis.fr/app/download/30549117/banque-verifications-10_04_2024%2B%281%29.pdf), SHA-256 `61d73aa891845a28be49b1f5d7d8970fea3570765de67b39c3e1e784eecfa2fc`. Elle est hébergée par un tiers. Les recherches dans les publications de la Sécurité routière et le catalogue data.gouv.fr n’ont pas permis d’établir l’existence d’une banque institutionnelle plus récente. Cette date décrit la copie utilisée et ne garantit pas la version employée lors d’un futur examen.

Le [courriel DSR diffusé par le SANEER le 11 avril 2024](https://saneer-sr.org/actualites/11-avril-2024-dsr-mise-a-jour-de-la-banque-de-verifications/) explique les sept neutralisations. La [méthode CoinMoniteur](https://coinmoniteur.com/methode), datée du 15 décembre 2026, a servi de recoupement éditorial. Les pages sont comptées depuis la couverture. Vingt et une lignes se poursuivent sur la page suivante. La relecture indique séparément la page du numéro, celle de la vérification, celle de la sécurité et celle des secours. Chaque cible est lue directement, sans renvoi en cascade.

| Numéro et page d’origine | Vérification | Sécurité | Secours  |
| ------------------------ | ------------ | -------- | -------- |
| 09 p. 5                  | 11 p. 5      | 11 p. 6  | 09 p. 5  |
| 11 p. 5                  | 11 p. 5      | 11 p. 6  | 12 p. 6  |
| 18 p. 8                  | 18 p. 8      | 18 p. 8  | 19 p. 9  |
| 41 p. 17                 | 43 p. 18     | 43 p. 18 | 41 p. 17 |
| 59 p. 24                 | 59 p. 24     | 59 p. 24 | 60 p. 24 |
| 76 p. 30                 | 76 p. 30     | 76 p. 30 | 77 p. 30 |
| 97 p. 38                 | 97 p. 38     | 97 p. 38 | 98 p. 38 |

### Écarts sensibles

| Fiches             | Décision et preuve                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 09, 11, 34         | L’[annexe I de l’arrêté du 15 avril 2010](https://www.legifrance.gouv.fr/loda/article_lc/LEGIARTI000035650394) précise l’extinction du téléphone à la pompe, en plus de l’arrêt du moteur et de l’interdiction de fumer.                                                                                                                                                                                                                                                                                  |
| 17, 77             | [F19459](https://www.service-public.gouv.fr/particuliers/vosdroits/F19459) confirme le caractère facultatif de l’éthylotest personnel. [F36485](https://www.service-public.gouv.fr/particuliers/vosdroits/F36485/0) confirme le seuil inclus de 0,2 g/l de sang en période probatoire.                                                                                                                                                                                                                    |
| 22, 58, 80, 97, 98 | L’ancienne application SAIP mentionnée par la banque est obsolète. Les [sirènes SAIP](https://www.securite-civile.interieur.gouv.fr/reagir/comment-se-preparer-face-aux-risques/systeme-dalerte-des) subsistent. FR-Alert fonctionne sans application, selon le PSC, pages 8 et 9.                                                                                                                                                                                                                        |
| 40                 | Le PDF généralise la contre-visite. [Annexe I de l’arrêté du 18 juin 1991](https://www.legifrance.gouv.fr/loda/article_lc/LEGIARTI000053003556), version du 1er janvier 2026, points 4.7.1 b.1 et b.2. Une source lumineuse partiellement défectueuse est classée mineure. Une panne totale relève d’une défaillance majeure et impose une contre-visite en application de l’[article 7](https://www.legifrance.gouv.fr/loda/article_lc/LEGIARTI000034159611). Le fichier UTAC du kit était inaccessible. |
| 53                 | [Code des assurances L113-2, 4°](https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000035731302) et [F2149](https://www.service-public.gouv.fr/particuliers/vosdroits/F2149). Déclarer l’accident dès qu’il est connu dans le délai contractuel. Cinq jours ouvrés est le minimum prévu pour cette situation.                                                                                                                                                                                       |
| ps-23              | [Arrêté du 15 juin 2024](https://www.legifrance.gouv.fr/loda/article_lc/LEGIARTI000054606901), texte applicable depuis le 1er octobre 2026, public de l’organisme habilité et âge minimum de dix ans pour le PSC.                                                                                                                                                                                                                                                                                         |
| ps-30 et ps-35     | Risques d’obstruction des voies aériennes. Écarter toute consigne automatique de déplacement ou de mise sur le côté après un traumatisme, selon le PSC, pages 36 et 37.                                                                                                                                                                                                                                                                                                                                   |

Les repères de secours se rattachent aux [références techniques nationales](https://www.securite-civile.interieur.gouv.fr/documentation/secourisme-et-associations/secourisme-references-techniques-nationales.html) de la Sécurité civile. Le document principal est le [PSC de juillet 2026](https://www.securite-civile.interieur.gouv.fr/sites/securitecivile/files/medias/documents/2026-07/References-techniques-nationales-PSC_juillet-2026.pdf), SHA-256 `7f071f2ac460232335c5b5f503318dd18930250be5c0ff6ebe180664c9e0509d`. Les pages pertinentes sont liées à chaque fiche. Les [logigrammes PSC](https://www.securite-civile.interieur.gouv.fr/sites/securitecivile/files/medias/documents/2026-09/Logigrammes%20PSC.pdf), la Croix-Rouge et l’Assurance Maladie ont servi de recoupements. Le gilet et le triangle s’appuient sur les règles d’équipement des véhicules. Aucun lien du kit n’est automatiquement autorisé pour les réponses réglementaires de Paco.

## Nouvelle relecture ou édition

1. Suspendre immédiatement un élément douteux en ajoutant son identifiant à `held` dans `lib/v2/editorial-manifest.json`. Indiquer un `status` égal à `pending` ou `correction` et le motif dans `reason`. Contrôler les retraits associés avec `pnpm audit:v2 --liste`.
2. Pour une nouvelle banque ou une modification du sens du corrigé, conserver l’édition précédente dans l’historique Git, relever l’empreinte du PDF, comparer chaque ligne et changer la version pédagogique dans le catalogue, la provenance et le manifeste. Conserver les identifiants des notions inchangées. Créer de nouveaux identifiants si une notion change. Préserver les versions des anciennes tentatives et les règles de reprise.
3. Vérifier les sources institutionnelles en vigueur, les modèles cités, toutes les réponses et leurs variantes. Corriger les pages et renvois par composante, les schémas, les compléments, les libellés et les tests. Après modification des libellés, lancer `node scripts/objectives-v2.mjs`. Inscrire les divergences au niveau des fiches. Ne jamais déposer une copie tierce du corrigé dans les actifs publics.
4. Après le contrôle du fond, relever l’empreinte de chaque élément revu sur sa page ou avec `pnpm audit:v2 --id=...`. Ajouter à la fin de `reviews` un groupe contenant la date réelle `checkedAt` et le dictionnaire `approved` des seuls identifiants contrôlés avec leur empreinte SHA-256. Retirer ces identifiants de `held` si le doute est levé. Préserver les dates antérieures. Le dernier contrôle d’un élément vaut 90 jours, sans renouveler ses voisins.
5. Relancer l’audit et les tests. Vérifier qu’une fiche retirée ne revient via aucun mode de révision, rappel, ancien brouillon ou conseil de Paco. Une validation documentaire et un déploiement sont deux opérations distinctes.
