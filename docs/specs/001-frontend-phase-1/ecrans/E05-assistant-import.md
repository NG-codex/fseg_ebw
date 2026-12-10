# Fiche É-05 — Assistant d'import

| Rubrique | Valeur |
|---|---|
| Routes | `/imports/nouveau?type=ETUDIANTS\|NOTES_TD\|MAQUETTE` ; historique `/imports` ; reprise d'un lot `/imports/:lotId` |
| Profils et droits | Gestionnaire de scolarité (ETUDIANTS, MAQUETTE) ; opérateur de saisie des en-têtes (NOTES_TD) |
| Fonctions | F-06, F-07, F-08, F-17 (F-59, type ACQUIS_HISTORIQUES, en phase 2) |
| Source | Dossier de conception 0.36, Livre 5, É-05 (pages 139 à 142) |
| Maquette | `maquettes/E05-V19-assistant-import.png` |
| Composant | `AssistantImport` (réutilisé par É-03, É-09 et É-27) |
| Tâches | T205 à T234 |

## 1. Objectif

Charger un fichier Excel ou CSV sans jamais écrire de donnée invalide.

## 2. Interface (maquette V19)

La maquette montre les trois étapes **sur une seule page**, chacune dans sa carte numérotée, avec un indicateur d'étapes en haut. C'est cette disposition qui est retenue (et non un assistant qui masque les étapes précédentes).

| Ordre | Élément | Détail exact |
|---|---|---|
| 1 | Fil d'Ariane | « Accueil / Étudiants / Importer un fichier » (la rubrique dépend du type : « Évaluations » pour NOTES_TD, « Paramétrage » pour MAQUETTE) |
| 2 | Titre | « Importer un fichier » |
| 3 | Indicateur d'étapes (carte) | trois étapes sur une ligne : « Étape 1 / Type de fichier et dépôt Excel », « Étape 2 / Correspondance des colonnes et aperçu », « Étape 3 / Résumé et confirmation d'import » ; étape terminée : cercle à coche verte ; étape en cours : cercle plein vert foncé avec le numéro ; à venir : cercle gris |
| 4 | Carte « 1. Type de fichier et dépôt Excel » | rangée de boutons radio en pastilles : « Étudiants – reprise », « Notes de TD », « Maquette », « Acquis historiques » (ce dernier caché en phase 1) ; seuls les types permis au profil sont affichés ; à droite, une fois le fichier déposé : vignette avec icône tableur, nom (« etudiants_reprise_2026.xlsx »), « 512 lignes détectées · 84 Ko », bouton « Changer ». Avant dépôt : zone de glisser-déposer « Déposez un fichier .xlsx ou .csv (10 Mo au plus) ou cliquez pour choisir » et lien « Télécharger le modèle » |
| 5 | Carte « 2. Correspondance des colonnes et aperçu » | ligne de correspondance : pour chaque colonne du fichier, son en-tête en petites capitales grises suivi de « → » (« MATRICULE → », « NOM_COMPLET → », « DATE_NAISS → », « FILIERE → ») et dessous une liste du champ attendu (« Matricule », « Noms et prénoms », « Date de naissance », « Spécialité ») ; puis le tableau d'aperçu |
| 6 | Tableau d'aperçu | colonnes : Ligne, Matricule (vert, gras), Noms et prénoms, Date de naissance, Spécialité, Contrôle (badge « Acceptée » vert ou « Rejetée » rouge), Motif (« — » ou texte rouge : « Matricule déjà utilisé », « Spécialité inconnue ») ; ligne rejetée sur fond `danger` pâle |
| 7 | Carte « 3. Résumé » | à gauche « 3. Résumé : 512 lignes : **498 acceptées**, **14 rejetées** » (acceptées en vert, rejetées en rouge) ; à droite « Télécharger le rapport des rejets » (contour, icône téléchargement) et « Importer les 498 lignes » (plein, icône coche) |

Compléments de la fiche (non dessinés dans V19, à placer dans les mêmes cartes) :

- Étape 2 : onglets au-dessus de l'aperçu « Acceptées (498) », « Rejetées (14) », « Différences (n) » (pour une mise à jour : champ, ancienne valeur, nouvelle valeur). Onglet par défaut : « Rejetées » s'il y en a, sinon « Acceptées ».
- Étape 3 : case « J'ai vérifié l'aperçu » à gauche du bouton « Importer les N lignes » ; le bouton reste désactivé tant que la case n'est pas cochée (`ActionDesactivee` : « Cochez « J'ai vérifié l'aperçu ». ») ; bouton « Abandonner » (lien rouge).
- Type NOTES_TD (étape 1) : liste « Session » obligatoire et, si le fichier a plusieurs feuilles, tableau « Feuille → Matière » (une liste par feuille).

## 3. Champs attendus par type (affichés dans la liste de correspondance)

| Type | Champs (obligatoires en gras) |
|---|---|
| ETUDIANTS | **matricule**, **noms**, **prénoms** (ou **noms et prénoms** dans une seule colonne, séparation par la casse, noms en majuscules), **date de naissance** (JJ/MM/AAAA ou date Excel), **lieu de naissance**, **sexe** (M/F), **nationalité**, région, département, nature du baccalauréat, année du baccalauréat, mention du baccalauréat, **niveau**, **filière** ; colonnes de paiement du modèle de la Faculté : D.U1, REÇU DU1, DATE, D.U2, REÇU DU2, DATE, TOTAL D.U ; SPÉCIALITÉ, OBSERVATIONS |
| NOTES_TD | **matricule**, **presence_participation**, **controle_continu** (par matière) |
| MAQUETTE | **niveau**, **filière**, **semestre**, **code UE**, **intitulé UE**, **crédits**, **code matière**, **intitulé matière**, **coefficient**, avec TD (O/N), enseignant |

## 4. Déroulement et appels

| Étape | Action de l'utilisateur | Contrôle dans le navigateur | Appel | Affichage |
|---|---|---|---|---|
| 1 | Choisir le type | type permis au profil | — | lien du modèle mis à jour (`GET /imports/modeles/{type}`) |
| 1 | Déposer le fichier | extension `.xlsx` ou `.csv` ; taille inférieure ou égale à 10 Mo | `POST /imports` (multipart : type, fichier, session pour NOTES_TD) | carte 1 : vignette ; carte 2 : correspondance pré-remplie par le serveur, mémorisée pour le prochain import du même type |
| 2 | Modifier une correspondance | chaque champ obligatoire associé une fois | `POST /imports/{id}/correspondance` | aperçu et résumé recalculés par le serveur |
| 3 | Cocher et importer | case cochée ; au moins une ligne acceptée | `POST /imports/{id}/executer` | notification « 498 lignes importées. » ; lien vers la liste concernée ; lot à l'état VALIDE |
| — | Abandonner | `ConfirmationSensible` simple (« Abandonner cet import ? Rien n'a été écrit. ») | `POST /imports/{id}/abandonner` | retour à l'historique |
| — | Télécharger le rapport des rejets | — | `GET /imports/{id}/rejets.xlsx` | téléchargement |

Pendant l'analyse ou l'import d'un gros fichier : indicateur `Avancement` (« Analyse du fichier… 42 % ») alimenté par `GET /taches/{id}` toutes les 2 secondes.

Échec du serveur pendant l'import : bandeau erreur « L'import a échoué : aucune ligne n'a été écrite. » avec la référence ; le lot reste à l'étape 3.

## 5. Messages (affichés dans la colonne Motif, tels que renvoyés par le serveur)

« Ligne 37 : le matricule 26EM0412A apparaît deux fois dans le fichier (lignes 12 et 37). » ; « Ligne 58 : contrôle continu 13 supérieur au maximum de 12. » ; « Ligne 90 : le niveau "L4" n'existe pas dans la maquette 2026-2027. »

Messages du navigateur : « Le fichier dépasse 10 Mo. » ; « Seuls les fichiers .xlsx et .csv sont acceptés. » ; « Le champ obligatoire « Matricule » n'est associé à aucune colonne. »

## 6. Historique `/imports`

`TableauListe` : Date, Auteur, Type, Fichier, Lignes, Acceptées, Rejetées, Statut (ANALYSE « En attente de validation », VALIDE « Importé », ABANDONNE « Abandonné »), action « Reprendre » pour un lot en attente (ouvre `/imports/:lotId`). Filtres : type, statut, « Mes imports ».

## 7. Données

| Clé | Route |
|---|---|
| `['imports', filtres]` | `GET /imports` |
| `['imports', lotId]` | `GET /imports/{id}` (rapport : lignes, statut, compteurs, correspondance) |

Après « Importer » : invalide `['imports']`, `['etudiants']`, `['autorisations']`, `['tableau-de-bord']` (ETUDIANTS) ; `['notes-td', matiereId]` (NOTES_TD) ; `['formations']` (MAQUETTE).

## 8. Critères d'acceptation et tests

| Identifiant | Critère | Niveau | Titre du test |
|---|---|---|---|
| CA-E05-01 | 50 lignes dont 3 invalides : 47 acceptées, 3 rejetées avec motif ; aucun appel `executer` avant « Importer » | Unitaire + fonctionnel `@phase1` | « É-05 critère 1 — aperçu sans écriture » |
| CA-E05-02 | Échec pendant l'import : message, rien d'annoncé comme importé | Unitaire | « É-05 critère 2 — échec transactionnel » |
| CA-E05-03 | Réimport avec un nom corrigé : onglet « Différences » | Unitaire | « É-05 critère 3 — différences » |
| CA-E05-04 | Correspondance mémorisée proposée au prochain import | Unitaire | « É-05 critère 4 — correspondance mémorisée » |
| CA-E05-05 | Étudiant de secours présent dans l'import : badge disparu dans É-06 après import | Fonctionnel | « É-05 critère 5 — confirmation du secours » |
| CA-E05-06 | Conformité à V19 (trois cartes sur une page, indicateur d'étapes, colonnes de l'aperçu) | Fonctionnel (comparaison visuelle) | « É-05 critère 6 — maquette V19 » |
| CA-E05-07 | Fichier trop gros ou d'un autre format refusé avant l'envoi | Unitaire | « É-05 critère 7 — contrôle du fichier » |
| CA-E05-08 | « Importer » désactivé tant que « J'ai vérifié l'aperçu » n'est pas coché | Unitaire | « É-05 critère 8 — case de vérification » |
| CA-E05-09 | L'opérateur de saisie des en-têtes ne voit que le type « Notes de TD » | Unitaire | « É-05 critère 9 — types selon le profil » |
