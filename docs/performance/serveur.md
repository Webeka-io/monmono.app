# Requêtes de l’accueil élève

Les temps côté serveur sont en millisecondes jusqu’aux en-têtes Supabase. L’intervalle couvert va du début du premier appel hors proxy à la fin du dernier, pour la requête document uniquement. Il inclut les chevauchements et les attentes entre appels. Il ne couvre ni le décodage de la dernière réponse ni l’hydratation. Sur la référence, les lectures du journal sont dans une autre requête. Dans le candidat, elles participent à cet intervalle. Les deux colonnes n’ont donc pas le même périmètre de travail. Comparer aussi les temps utilisateur dans [les résultats](comparaison.md).

### Répartition des lectures par visite

Le chevauchement est compté si les trois intervalles profil, droits et historique ont un instant commun. La colonne « Session » indique le nombre d’appels HTTP de validation dans les requêtes document et journal corrélées. Les instantanés initiaux étudient les visites réussies dont le cache est vérifiable.

| Appareil · cache · compte | Version | N corrélé / valide | Chevauchement | Session | GET journal | Document, octets p75 | Intervalle médian | Intervalle p75 |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| Mobile · vide · neuf | Avant | 11 / 11 | 0 | 22 | 11 | 5937 | 295,2 | 365,6 |
| Mobile · vide · neuf | Après | 11 / 11 | 11 | 11 | 0 | 6266 | 232,6 | 305,9 |
| Mobile · vide · Premium | Avant | 10 / 10 | 0 | 20 | 10 | 33885 | 260,9 | 549,6 |
| Mobile · vide · Premium | Après | 11 / 11 | 11 | 11 | 0 | 8048 | 226,2 | 307,2 |
| Mobile · chaud · neuf | Avant | 11 / 11 | 0 | 24 | 13 | 5937 | 41,9 | 70,4 |
| Mobile · chaud · neuf | Après | 11 / 11 | 11 | 11 | 0 | 6266 | 46,6 | 90,0 |
| Mobile · chaud · Premium | Avant | 10 / 10 | 0 | 21 | 11 | 33885 | 55,9 | 74,3 |
| Mobile · chaud · Premium | Après | 11 / 11 | 11 | 11 | 0 | 8048 | 55,0 | 83,9 |
| Ordinateur · vide · neuf | Avant | 10 / 10 | 0 | 21 | 11 | 5937 | 209,0 | 456,8 |
| Ordinateur · vide · neuf | Après | 10 / 10 | 10 | 10 | 0 | 6266 | 225,8 | 361,5 |
| Ordinateur · vide · Premium | Avant | 10 / 10 | 0 | 21 | 11 | 33885 | 233,6 | 384,4 |
| Ordinateur · vide · Premium | Après | 10 / 10 | 10 | 10 | 0 | 8048 | 213,8 | 286,3 |
| Ordinateur · chaud · neuf | Avant | 10 / 10 | 0 | 24 | 14 | 5937 | 63,0 | 75,1 |
| Ordinateur · chaud · neuf | Après | 10 / 10 | 10 | 10 | 0 | 6266 | 86,4 | 127,5 |
| Ordinateur · chaud · Premium | Avant | 10 / 10 | 0 | 21 | 11 | 33885 | 64,1 | 77,1 |
| Ordinateur · chaud · Premium | Après | 10 / 10 | 10 | 10 | 0 | 8048 | 55,7 | 90,3 |

### p75 des appels dans le document

Les colonnes ne sont pas additives. Une case vide de mesure signifie que l’appel ne se trouve pas dans la requête du document. La lecture de facturation dépend des droits. Dans ces visites, le seul appel `other` du document correspond à la recherche de bilan en attente.

| Appareil · cache · compte | Version | Session | Profil | Droits | Facturation | Historique | Attente | Préférences | Bilan |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Mobile · vide · neuf | Avant | 148,4 | 114,2 | 56,6 | — | 76,3 | — | — | — |
| Mobile · vide · neuf | Après | 104,2 | 86,9 | 97,0 | — | 116,3 | 58,6 | 58,0 | 41,7 |
| Mobile · vide · Premium | Avant | 82,6 | 82,0 | 64,0 | 66,8 | 53,8 | — | — | — |
| Mobile · vide · Premium | Après | 110,7 | 74,9 | 113,4 | 49,2 | 114,3 | 51,8 | 69,0 | 25,6 |
| Mobile · chaud · neuf | Avant | 19,4 | 10,6 | 13,8 | — | 13,9 | — | — | — |
| Mobile · chaud · neuf | Après | 26,9 | 14,3 | 21 | — | 16,5 | 14,6 | 11,6 | 12,5 |
| Mobile · chaud · Premium | Avant | 15,9 | 14,8 | 12,1 | 8,6 | 14,9 | — | — | — |
| Mobile · chaud · Premium | Après | 26,8 | 23,6 | 20,3 | 17,6 | 18,1 | 15,9 | 18,9 | 13,4 |
| Ordinateur · vide · neuf | Avant | 64,3 | 104,0 | 56,2 | — | 42,9 | — | — | — |
| Ordinateur · vide · neuf | Après | 90,4 | 106,7 | 101,5 | — | 113,3 | 51,6 | 73,8 | 49,1 |
| Ordinateur · vide · Premium | Avant | 83,9 | 65,2 | 34,5 | 60,0 | 92,0 | — | — | — |
| Ordinateur · vide · Premium | Après | 97,5 | 91,3 | 118,2 | 55,7 | 135,7 | 63,1 | 73,6 | 28,4 |
| Ordinateur · chaud · neuf | Avant | 25,2 | 14,4 | 17 | — | 18,9 | — | — | — |
| Ordinateur · chaud · neuf | Après | 22,5 | 24,4 | 34,0 | — | 35,1 | 46,6 | 40,2 | 10,6 |
| Ordinateur · chaud · Premium | Avant | 17,7 | 11,5 | 12,4 | 12,4 | 24,1 | — | — | — |
| Ordinateur · chaud · Premium | Après | 14,6 | 30,6 | 19,1 | 18,2 | 23,3 | 18,1 | 19,3 | 9,8 |

### Exemple de trace, même itération mobile Premium à cache initial vide

Les temps sont exprimés relativement à la première requête Supabase de chaque document, avec son propre zéro. Les intervalles permettent de vérifier directement la dépendance temporelle.

| Version | Passage | Étape | Début | Fin | Durée | Statut |
|---|---:|---|---:|---:|---:|---:|
| Avant | 2 | session | 0 | 56,0 | 56,0 | 200 |
| Avant | 2 | profile | 57,4 | 94,2 | 36,8 | 200 |
| Avant | 2 | rights | 107,0 | 227,4 | 120,4 | 200 |
| Avant | 2 | billing | 244,1 | 310,9 | 66,8 | 200 |
| Avant | 2 | history | 312,5 | 366,3 | 53,8 | 200 |
| Après | 2 | session | 0 | 62,9 | 62,9 | 200 |
| Après | 2 | profile | 64,7 | 83,3 | 18,6 | 200 |
| Après | 2 | history | 64,8 | 95,9 | 31,1 | 200 |
| Après | 2 | rights | 65,2 | 96,7 | 31,5 | 200 |
| Après | 2 | other | 92,8 | 135,5 | 42,7 | 200 |
| Après | 2 | preferences | 93,0 | 138,4 | 45,4 | 200 |
| Après | 2 | billing | 99,8 | 151,4 | 51,6 | 200 |
| Après | 2 | days | 139,2 | 158,1 | 18,9 | 200 |

### Premières observations

Les serveurs tournent déjà au début du banc. Le champ `firstObserved` isole la première demande avec traces de chaque route dans chaque fichier. Aucune invocation à froid de fonction Vercel n’est mesurable sur ces processus.

| Version | Route | Profil | Cache initial | Appels | Intervalle hors proxy |
|---|---|---|---|---:|---:|
| Avant | / | mobile | vide | 1 | 41,5 |
| Avant | /app | mobile | vide | 4 | 412,1 |
| Avant | /api/journal | mobile | vide | 4 | 47,7 |
| Avant | /api/quotas | mobile | vide | 3 | 84,2 |
| Avant | /api/chat | mobile | vide | 3 | 88,2 |
| Avant | /api/transcribe | mobile | vide | 3 | 85,7 |
| Avant | /app/progression | mobile | vide | 4 | 39,7 |
| Après | /api/session | mobile | vide | 1 | 68,0 |
| Après | /app | mobile | vide | 8 | 376,5 |
| Après | /api/chat | mobile | vide | 3 | 94,9 |
| Après | /api/quotas | mobile | vide | 3 | 91,4 |
| Après | /api/journal | mobile | vide | 4 | 91,7 |
| Après | /app/progression | mobile | vide | 5 | 51,6 |
