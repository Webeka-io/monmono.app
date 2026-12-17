# Requêtes de l’accueil élève

Les temps côté serveur sont en millisecondes jusqu’aux en-têtes Supabase. L’intervalle couvert va du début du premier appel hors proxy à la fin du dernier, pour la requête document uniquement. Il inclut les chevauchements et les attentes entre appels. Il ne couvre ni le décodage de la dernière réponse ni l’hydratation. Sur la référence, les lectures du journal sont dans une autre requête. Dans le candidat, elles participent à cet intervalle. Les deux colonnes n’ont donc pas le même périmètre de travail. Comparer aussi les temps utilisateur dans [les résultats](final.md).

### Répartition des lectures par visite

Le chevauchement est compté si les trois intervalles profil, droits et historique ont un instant commun. La colonne « Session » indique le nombre d’appels HTTP de validation dans les requêtes document et journal corrélées. Les instantanés initiaux étudient les visites réussies dont le cache est vérifiable.

| Appareil · cache · compte | Version | N corrélé / valide | Chevauchement | Session | GET journal | Document, octets p75 | Intervalle médian | Intervalle p75 |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| Mobile · vide · neuf | Avant | 10 / 10 | 0 | 20 | 10 | 5933 | 255,5 | 342,7 |
| Mobile · vide · neuf | Après | 10 / 10 | 10 | 10 | 0 | 6651 | 305,6 | 352,3 |
| Mobile · vide · Premium | Avant | 10 / 10 | 0 | 20 | 10 | 33836 | 237,8 | 391,0 |
| Mobile · vide · Premium | Après | 10 / 10 | 10 | 10 | 0 | 8615 | 222,0 | 253,0 |
| Mobile · chaud · neuf | Avant | 10 / 10 | 0 | 20 | 10 | 5933 | 45,0 | 53,6 |
| Mobile · chaud · neuf | Après | 10 / 10 | 10 | 10 | 0 | 6651 | 46,8 | 64,5 |
| Mobile · chaud · Premium | Avant | 10 / 10 | 0 | 24 | 14 | 33836 | 73,4 | 93,5 |
| Mobile · chaud · Premium | Après | 10 / 10 | 10 | 10 | 0 | 8615 | 53,2 | 76,3 |
| Ordinateur · vide · neuf | Avant | 11 / 11 | 0 | 23 | 12 | 5933 | 261,2 | 457,9 |
| Ordinateur · vide · neuf | Après | 10 / 10 | 10 | 10 | 0 | 6651 | 224,9 | 333,0 |
| Ordinateur · vide · Premium | Avant | 11 / 11 | 0 | 22 | 11 | 33836 | 355,8 | 403,1 |
| Ordinateur · vide · Premium | Après | 11 / 11 | 11 | 11 | 0 | 8615 | 266,8 | 415,6 |
| Ordinateur · chaud · neuf | Avant | 11 / 11 | 0 | 23 | 12 | 5933 | 31,1 | 94,4 |
| Ordinateur · chaud · neuf | Après | 10 / 10 | 10 | 10 | 0 | 6651 | 60,4 | 91,8 |
| Ordinateur · chaud · Premium | Avant | 11 / 11 | 0 | 22 | 11 | 33836 | 59,1 | 65,1 |
| Ordinateur · chaud · Premium | Après | 11 / 11 | 11 | 11 | 0 | 8615 | 63,9 | 79,7 |

### p75 des appels dans le document

Les colonnes ne sont pas additives. Une case vide de mesure signifie que l’appel ne se trouve pas dans la requête du document. La lecture de facturation dépend des droits. Dans ces visites, le seul appel `other` du document correspond à la recherche de bilan en attente.

| Appareil · cache · compte | Version | Session | Profil | Droits | Facturation | Historique | Attente | Préférences | Bilan |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Mobile · vide · neuf | Avant | 127,0 | 71,3 | 52,5 | — | 50,8 | — | — | — |
| Mobile · vide · neuf | Après | 94,0 | 109,5 | 101,2 | — | 111,5 | 85,9 | 77,1 | 43,9 |
| Mobile · vide · Premium | Avant | 68,6 | 112,9 | 41,6 | 42,4 | 53,8 | — | — | — |
| Mobile · vide · Premium | Après | 117,3 | 100,9 | 91,9 | 49,0 | 113,9 | 45,1 | 64,0 | 26,8 |
| Mobile · chaud · neuf | Avant | 20,1 | 7,9 | 10,7 | — | 9,7 | — | — | — |
| Mobile · chaud · neuf | Après | 22,7 | 13,5 | 27,2 | — | 28,8 | 13,3 | 14,2 | 9,7 |
| Mobile · chaud · Premium | Avant | 24,7 | 14,5 | 12,1 | 12,0 | 23,5 | — | — | — |
| Mobile · chaud · Premium | Après | 24,8 | 13,7 | 16,8 | 13,0 | 18,2 | 15,1 | 13,8 | 13,1 |
| Ordinateur · vide · neuf | Avant | 133,8 | 98,5 | 118,7 | — | 100,9 | — | — | — |
| Ordinateur · vide · neuf | Après | 81,9 | 91,9 | 88,1 | — | 100,4 | 65,7 | 65,0 | 67,9 |
| Ordinateur · vide · Premium | Avant | 72,7 | 122,9 | 114,7 | 65,7 | 61,6 | — | — | — |
| Ordinateur · vide · Premium | Après | 74,4 | 94,7 | 92,5 | 52,9 | 132,4 | 75,8 | 78,0 | 63,2 |
| Ordinateur · chaud · neuf | Avant | 28,3 | 32,7 | 20,9 | — | 11,1 | — | — | — |
| Ordinateur · chaud · neuf | Après | 25,5 | 20,0 | 19,3 | — | 20,4 | 12,5 | 17,2 | 14,9 |
| Ordinateur · chaud · Premium | Avant | 14,6 | 13,8 | 8,8 | 10,4 | 18,5 | — | — | — |
| Ordinateur · chaud · Premium | Après | 17,5 | 26,2 | 24,5 | 19,9 | 33,4 | 18,4 | 19,0 | 10,0 |

### Exemple de trace, même itération mobile Premium à cache initial vide

Les temps sont exprimés relativement à la première requête Supabase de chaque document, avec son propre zéro. Les intervalles permettent de vérifier directement la dépendance temporelle.

| Version | Passage | Étape | Début | Fin | Durée | Statut |
|---|---:|---|---:|---:|---:|---:|
| Avant | 2 | session | 0 | 64,3 | 64,3 | 200 |
| Avant | 2 | profile | 66,3 | 356,2 | 289,9 | 200 |
| Avant | 2 | rights | 369,2 | 397,3 | 28,1 | 200 |
| Avant | 2 | billing | 416,4 | 433,2 | 16,8 | 200 |
| Avant | 2 | history | 434,2 | 466,3 | 32,1 | 200 |
| Après | 2 | session | 0 | 53,8 | 53,8 | 200 |
| Après | 2 | profile | 56,4 | 113,2 | 56,8 | 200 |
| Après | 2 | history | 56,5 | 120,8 | 64,2 | 200 |
| Après | 2 | rights | 63,5 | 98,0 | 34,5 | 200 |
| Après | 2 | billing | 99,3 | 148,3 | 49,0 | 200 |
| Après | 2 | other | 119,0 | 162,3 | 43,2 | 200 |
| Après | 2 | preferences | 119,1 | 185,8 | 66,7 | 200 |
| Après | 2 | days | 186,8 | 201,0 | 14,2 | 200 |

### Premières observations

Les serveurs tournent déjà au début du banc. Le champ `firstObserved` isole la première demande avec traces de chaque route dans chaque fichier. Aucune invocation à froid de fonction Vercel n’est mesurable sur ces processus.

| Version | Route | Profil | Cache initial | Appels | Intervalle hors proxy |
|---|---|---|---|---:|---:|
| Avant | / | mobile | vide | 2 | 104,9 |
| Avant | /app | mobile | vide | 4 | 399,3 |
| Avant | /api/journal | mobile | vide | 4 | 51,5 |
| Avant | /api/quotas | mobile | vide | 3 | 92,9 |
| Avant | /api/chat | mobile | vide | 3 | 183,2 |
| Avant | /api/transcribe | mobile | vide | 3 | 31,4 |
| Avant | /app/progression | mobile | vide | 4 | 36,8 |
| Après | /api/session | mobile | vide | 1 | 138,5 |
| Après | /app | mobile | vide | 7 | 352,3 |
| Après | /api/chat | mobile | vide | 3 | 163,3 |
| Après | /api/quotas | mobile | vide | 3 | 160,5 |
| Après | /api/journal | mobile | vide | 4 | 160,6 |
| Après | /app/progression | mobile | vide | 4 | 26,3 |
