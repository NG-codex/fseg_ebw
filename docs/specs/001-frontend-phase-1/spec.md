# Spécification fonctionnelle — Frontend de la phase 1

| Rubrique | Valeur |
|---|---|
| Identifiant | 001-frontend-phase-1 |
| Statut | Proposition, à relire par le développeur du frontend |
| Date | 10 décembre 2026 |
| Sources | Dossier de conception détaillée version 0.36 (Livre 5 : fiches d'écrans ; Livre 6 : éditions ; Livre 8 : interface de programmation ; Livre 9 : habilitations ; Livre 14 : plan d'incréments). Cahier d'analyse version 0.27 (§ 6.4.3 : répartition des modules par phase ; chapitre 9 : colonne « Phase » des fonctions ; chapitre 14 : démarche en trois phases) |
| Constitution | `docs/specs/000-constitution.md` |
| Échéances | 18/12/2026 : import et listes des autorisés sur données fictives. 31/12/2026 : circuit complet de bout en bout. 15/01/2027 : recette sur une épreuve réelle |

Cette spécification dit **quoi** construire et **comment on saura que c'est fait**. Le **comment technique** est dans `plan.md`, le découpage dans `tasks.md`.

### Documents de cette spécification

| Document | Contenu |
|---|---|
| `spec.md` (ce fichier) | vue d'ensemble : objectif, profils, périmètre, parcours, résumé des exigences par écran, exigences non fonctionnelles |
| `ecrans/CC-cadre-commun.md` | menu, en-tête, sélecteur de contexte, thème, composants partagés, règles d'interface |
| `ecrans/E01-connexion.md` … `ecrans/E27-parametrage-excel.md` | une fiche détaillée par écran, fidèle aux maquettes : interface zone par zone avec les textes exacts, champs, actions, données, critères d'acceptation, questions |
| `editions/G1-pv-notes-matiere.md` | procès-verbal des notes par matière, élément par élément |
| `editions/listes-phase1.md` | listes imprimées de la phase 1 |
| `maquettes/` | images extraites du dossier de conception 0.36 |
| `contrats-api.md` | routes, clés de cache, invalidations, erreurs, schémas |
| `plan.md` | architecture, arborescence, routes, tests, barrières de qualité, lots |
| `tasks.md` | 400 tâches numérotées avec leur détail à cocher |
| `docs/guide-frontend/` | guide pas à pas |

**En cas d'écart entre ce résumé et une fiche détaillée, la fiche fait foi** : les fiches ont été écrites après ce résumé, maquette en main.

---

## 1. Objectif de la phase 1

Permettre à la Faculté de traiter la **session normale du semestre 1 de l'année 2026-2027** avec la nouvelle application, de l'import des étudiants jusqu'au procès-verbal des notes par matière, pendant que SYGETU reste en service comme référence de contrôle.

Le frontend de la phase 1 est l'interface web qui donne accès à ce circuit pour les huit profils d'utilisateurs.

## 2. Profils d'utilisateurs

Les profils sont des propositions soumises à la Faculté (hypothèse H7) ; leur liste et leurs droits viennent du serveur (`habilitations.yaml`), jamais du code de l'interface.

| Profil | Code technique | Rôle dans la phase 1 |
|---|---|---|
| Administrateur système | `ADM` | Comptes, profils, sauvegarde, journal |
| Gestionnaire de scolarité | `GS` | Paramétrage, import des étudiants et des paiements, autorisations, moratoires |
| Opérateur de saisie des en-têtes | `OSE` | Notes de travaux dirigés, en-têtes de copies |
| Opérateur de saisie des notes | `OSN` | Notes d'examen par numéro d'anonymat |
| Responsable des examens | `RE` | Validation des règles et des notes de travaux dirigés, contrôle, levée d'anonymat, calcul, procès-verbaux |
| Secrétaire du jury | `SJ` | Lecture (le jury relève de la phase 2) |
| Enseignant | `ENS` | Lecture de ses matières |
| Responsable de la faculté | `RF` | Validations (année, en-tête, affectations, moratoires, profils sensibles), lecture du journal |

Incompatibilités à faire respecter par l'interface (et par le serveur) : un même agent ne peut pas être à la fois opérateur de saisie des en-têtes et opérateur de saisie des notes ; le responsable des examens ne peut pas être opérateur de saisie des notes ; d'autres cumuls exigent un motif de dérogation.

## 3. Périmètre

### 3.1 Dans la phase 1

| Écran | Titre | Partie livrée en phase 1 | Fonctions |
|---|---|---|---|
| Cadre commun | Gabarit, menu, en-tête, langue, fenêtres modales, messages | Tout | — |
| É-01 | Connexion | Tout, sauf la double authentification (optionnelle, question Q75) | F-52 |
| É-02 | Tableau de bord | Cartes « À faire » des profils actifs en phase 1, tableau des sessions | — |
| É-03 | Maquette de l'année | Années, formations, unités d'enseignement et matières du semestre 1, validation de la maquette, import d'une maquette | F-01, F-02, F-03, F-06 |
| É-04 | Règles d'évaluation | Tout | F-05 |
| É-05 | Assistant d'import | Types ÉTUDIANTS (avec les paiements), NOTES_TD, MAQUETTE ; historique | F-06, F-07, F-08, F-17 |
| É-06 | Liste et fiche étudiant | Liste, fiche (identité, inscriptions, paiements, notes et résultats, coordonnées), saisie de secours | F-08, F-08 bis, F-09 |
| É-08 | Autorisations à composer | Tout | F-15 |
| É-09 | Grille de saisie des notes de travaux dirigés | Tout | F-16 à F-19 |
| É-10 | Saisie des en-têtes de copies | Tout le mode manuel | F-20, F-22 |
| É-11 | Grille de saisie des notes par anonymat | Tout le mode manuel | F-23, F-24 |
| É-12 | Contrôle et levée d'anonymat | Tout, dont le double pointage | F-25, F-26 |
| É-13 | Suivi de session | Frise des états, complétude, calcul, anomalies, synthèse par matière | F-27, F-28 |
| É-14 | Résultats | Vue « Par matière » et impression | F-29 |
| É-17 | Centre des éditions | Documents de la phase 1 (section 5.14), vérification d'un document | F-41 (procès-verbal des notes par matière), F-43 (listes), F-44 |
| É-19 | Enseignants | Enseignants et affectations aux matières | F-49, F-67 |
| É-20 | Comptes, profils et journal | Tout | F-52, F-53, F-55, F-56 |
| É-21 | Paramètres de l'établissement | Tout, colonne anglaise saisie à la main | F-57 |
| É-25 | Moratoires | Onglet « Moratoires » seulement | F-61 |
| É-27 | Paramétrage par modèle Excel | Tout | F-71 |

### 3.2 Hors de la phase 1 (routes prévues, écrans non construits)

| Écran ou partie | Phase prévue |
|---|---|
| É-07 Inscription et reçus de paiement à l'unité, situation financière (F-12 au fil de l'eau, F-13, F-14) | Phase 3 ; en phase 1 les paiements arrivent par l'import des étudiants |
| É-13 rattrapage, publication, verrouillage ; É-14 vues « Par unité d'enseignement » et « Semestre » | Phase 2 |
| É-15 Séance du jury, É-16 Requêtes | Phase 2 |
| É-22 Parcours et programme, import des acquis historiques | Phase 2 |
| É-24 Corrections d'identité | Phase 2 (le bouton « Demander une correction » n'apparaît pas en phase 1) |
| É-25 onglet « Résultats retenus » | Phase 2 |
| É-03 duplication d'une maquette (F-04) ; É-19 salles et effectifs (F-50, F-51) | Phase 3 et phase 2 |
| É-18 Statistiques, É-23 Préinscription, É-26 Tableau de bord de pilotage | Phase 2 et phase 3 |
| É-28 Guichet hors ligne, É-29 Lecture automatique, traduction automatique, blocage des matricules | Phase 3 ou évolutions ultérieures |

Les routes de ces écrans existent dans le routeur (squelette de la tâche I0-05) et affichent « Disponible dans une phase ultérieure » si un droit les rend visibles.

## 4. Parcours prioritaires

Chaque parcours est testable seul et livre une valeur visible. L'ordre est celui des points de contrôle du calendrier.

### Parcours 1 — Se connecter et naviguer selon son profil (priorité 1, avant le 18/12)

En tant qu'agent de la Faculté, je me connecte avec mon identifiant, je change mon mot de passe provisoire à la première connexion, et je n'arrive que sur les écrans permis à mes profils, dans la langue de mon compte.

### Parcours 2 — Paramétrer le semestre 1 (priorité 1, avant le 18/12)

En tant que gestionnaire de scolarité, je crée l'année 2026-2027, je charge ou saisis les maquettes (formations, unités d'enseignement, matières avec crédits et pondérations), je propose le jeu de règles, l'en-tête des documents et les affectations des enseignants ; le responsable des examens et le responsable de la faculté valident ce qui leur revient. Je peux aussi tout faire en une fois par le modèle Excel.

### Parcours 3 — Charger les étudiants et produire les autorisés (priorité 1, avant le 18/12)

En tant que gestionnaire de scolarité, j'importe le fichier des étudiants de la Faculté (avec les colonnes de droits universitaires et de reçus), je vois les lignes acceptées et rejetées avant toute écriture, j'enregistre les moratoires accordés par le Doyen, et j'imprime la liste des autorisés à composer avec l'en-tête de l'université.

### Parcours 4 — Saisir et valider les notes de travaux dirigés (priorité 2, avant le 31/12)

En tant qu'opérateur de saisie des en-têtes, je saisis au clavier ou j'importe les notes de travaux dirigés d'une matière ; le responsable des examens les valide.

### Parcours 5 — Saisir les en-têtes puis les notes par anonymat (priorité 2, avant le 31/12)

En tant qu'opérateur de saisie des en-têtes, j'associe chaque numéro d'anonymat à un matricule sans jamais voir la liste cumulée ; en tant qu'opérateur de saisie des notes, je saisis les notes par numéro d'anonymat sans jamais voir d'identité.

### Parcours 6 — Contrôler, lever l'anonymat, calculer et éditer le procès-verbal (priorité 2, avant le 31/12)

En tant que responsable des examens, je pointe les associations et les notes, je marque chaque épreuve contrôlée, je lève l'anonymat, je lance le calcul, je consulte les résultats par matière et j'édite le procès-verbal des notes par matière.

### Parcours 7 — Administrer les comptes et consulter le journal (priorité 1, avant le 18/12)

En tant qu'administrateur système, je crée les comptes des agents, j'attribue les profils en respectant les incompatibilités, je remets un mot de passe provisoire, je consulte le journal et l'état de la sauvegarde.

## 5. Exigences par écran

Chaque exigence porte un identifiant `EF-<écran>-<numéro>` ; chaque critère d'acceptation porte un identifiant `CA-<écran>-<numéro>` repris tel quel dans le titre du test qui le vérifie. Les numéros des critères reprennent ceux du dossier de conception quand ils existent. Les textes français des messages sont ceux du dossier ; leur traduction anglaise va dans `en.json`.

### 5.0 Cadre commun

**Exigences**

- EF-CC-01 Gabarit : menu latéral gauche de 240 pixels (vert forêt), en-tête de 64 pixels avec le nom de l'application, l'année académique (sélecteur s'il y en a plusieurs), le sélecteur de langue FR | EN, le nom de l'utilisateur et ses profils, le bouton « Se déconnecter » ; zone principale avec titre, fil d'Ariane et contenu (maquette V00).
- EF-CC-02 Le menu est construit à partir des droits renvoyés par `GET /moi` : une entrée n'apparaît que si l'utilisateur a au moins un droit sur une fonction de l'écran.
- EF-CC-03 Un garde de route refuse un écran sans droit et affiche la page « Accès refusé » (maquette V40), sans appel aux données de l'écran.
- EF-CC-04 Sélecteur de contexte des écrans de travail : année, cycle, niveau, spécialité, semestre, session (maquette V45), reflété dans l'adresse.
- EF-CC-05 Composants partagés : `BadgeEtatSession`, `BandeauContexte`, `GrilleSaisie`, `FenetreDetail`, `FenetreFormulaire`, `ConfirmationSensible`, `ChampMotif` (10 caractères au moins), `ActionDesactivee`, `TableauListe` (50 lignes par page, tri, filtres, export Excel si droit F-44), `AssistantImport`.
- EF-CC-06 Fenêtres modales selon la règle 9 du cadre commun : tailles md (560 pixels), lg (800 pixels) ou plein écran ; état dans l'adresse ; focus sur le premier champ ; tabulation enfermée ; Échap ferme ; confirmation « Abandonner les modifications ? » si des champs ont changé ; clic en dehors sans effet ; après enregistrement, fermeture, notification verte et ligne mise en évidence 3 secondes.
- EF-CC-07 Notifications : succès en vert pendant 3 secondes ; erreur en rouge jusqu'à fermeture, avec la référence de l'erreur interne.
- EF-CC-08 Erreurs du serveur : erreur de champ sous le champ ; erreur d'état ou de concurrence en haut de la fenêtre ; conflit 409 `VERSION_PERIMEE` avec le message « Cette donnée a été modifiée par un autre utilisateur. Rechargez pour voir la version actuelle. » et un bouton « Recharger ».
- EF-CC-09 Session expirée (401) : retour à `/connexion` avec « Votre session a expiré. Reconnectez-vous. », puis retour à la page demandée après reconnexion.
- EF-CC-10 États vides, chargement et accès refusé selon la maquette V40 ; toute liste vide explique pourquoi et propose l'action pour la remplir.
- EF-CC-11 Langue, nombres et dates selon l'article 4 de la constitution ; intitulés du référentiel affichés dans la langue choisie, ou en français à défaut d'intitulé anglais.

**Critères d'acceptation**

- CA-CC-01 Un utilisateur sans aucun droit sur un écran ne voit pas son entrée de menu ; en tapant son adresse, il voit « Accès refusé ».
- CA-CC-02 La bascule FR ↔ EN change tous les textes de la page sans rechargement et sans perdre une saisie en cours.
- CA-CC-03 Ouvrir l'adresse `/administration/comptes?detail=42` ouvre directement la fenêtre de détail du compte 42 ; « Précédent » la ferme.
- CA-CC-04 Une réponse 409 `VERSION_PERIMEE` affiche le message prévu et le bouton « Recharger », sans perdre la saisie.
- CA-CC-05 Aucune erreur grave d'accessibilité (axe-core) sur le gabarit, la connexion et le tableau de bord.
- CA-CC-06 Affichage correct à 1366 × 768 pixels sans barre de défilement horizontale dans le gabarit.

### 5.1 É-01 Connexion — `/connexion`, `/mot-de-passe`

**Exigences**

- EF-E01-01 Écran partagé selon la maquette V01 : panneau vert forêt avec logo, textes et année lus depuis `GET /etablissement/entete-public`, carte de connexion avec identifiant, mot de passe (bouton afficher ou masquer), lien « Mot de passe oublié ? » (affiche « Adressez-vous à l'administrateur de l'application. »), bouton « Se connecter », sélecteur FR | EN.
- EF-E01-02 Changement de mot de passe obligatoire (maquette V02) : au moins 10 caractères, au moins une lettre et un chiffre, confirmation identique ; aucun autre écran n'est accessible avant.
- EF-E01-03 Messages : « Identifiant ou mot de passe incorrect. » ; « Compte temporairement bloqué après plusieurs essais. Réessayez après hh:mm. » ; « Ce compte est désactivé. Contactez l'administrateur. »
- EF-E01-04 Après connexion, l'interface passe dans la langue enregistrée pour le compte.

**Critères d'acceptation**

- CA-E01-01 Identifiants valides : arrivée sur le tableau de bord.
- CA-E01-02 Mauvais mot de passe : message générique, sans dire lequel des deux champs est faux.
- CA-E01-03 Compte bloqué : message avec l'heure de fin du blocage.
- CA-E01-04 Première connexion : toute adresse renvoie vers `/mot-de-passe` tant que le mot de passe n'est pas changé.
- CA-E01-05 Le mot de passe n'apparaît dans aucun journal du navigateur, aucune adresse, aucun stockage local.
- CA-E01-06 FR | EN disponible avant connexion ; après connexion, langue du compte.

### 5.2 É-02 Tableau de bord — `/`

**Exigences**

- EF-E02-01 Bandeau « Bonjour [nom] », année académique, profils.
- EF-E02-02 Cartes « À faire » de la phase 1, chacune cliquable vers l'écran concerné avec les filtres pré-remplis : gestionnaire de scolarité (imports en attente de validation, étudiants de secours non confirmés) ; opérateur de saisie des en-têtes (étudiants sans en-tête par épreuve, notes de travaux dirigés manquantes par matière) ; opérateur de saisie des notes (copies sans note par épreuve) ; responsable des examens (épreuves à contrôler, notes de travaux dirigés à valider) ; responsable de la faculté (validations en attente : règles, en-tête, affectations, profils, moratoires) ; administrateur système (dernière sauvegarde, espace disque).
- EF-E02-03 Tableau « Sessions de l'année » : semestre, type, état (`BadgeEtatSession`), progression.
- EF-E02-04 Pour le gestionnaire de scolarité : indicateurs inscrits et autorisés au semestre 1.

**Critères d'acceptation**

- CA-E02-01 Un utilisateur ne voit que les cartes de ses profils.
- CA-E02-02 Chaque compteur affiché est celui renvoyé par le serveur.
- CA-E02-03 Une carte à 0 n'est pas affichée ; sans carte, « Rien en attente pour vous. ».
- CA-E02-04 Chargement en moins de 2 secondes sur le jeu de démonstration.

### 5.3 É-03 Maquette de l'année — `/parametrage/maquette`

**Exigences**

- EF-E03-01 Haut de page : sélecteur d'année, « Nouvelle année », « Importer depuis Excel » (ouvre l'assistant d'import, type MAQUETTE). « Dupliquer depuis… » est absent en phase 1.
- EF-E03-02 Gauche (300 pixels) : arbre Cycle → Niveau → Filière → Spécialité. Niveau 1 : filière Tronc commun sans spécialité.
- EF-E03-03 Droite : onglets « Semestre 1 » et « Semestre 2 » ; unités d'enseignement en cartes repliables ; matières en tableau « CODE · LIBELLÉ · %EE · %TD · %TPE · CRÉDIT », unité d'enseignement en tête de bloc avec « Nbre crédits » ; responsable de chaque matière et signal « Sans responsable ».
- EF-E03-04 Fenêtres lg pour formation, unité d'enseignement et matière (maquette V08) ; contrôles : code d'unité d'enseignement unique dans la formation, en majuscules, 2 à 12 caractères ; crédits supérieurs à 0 avec 2 décimales ; pourcentages entiers dont la somme fait 100 ; mode des travaux dirigés.
- EF-E03-05 Bouton « Valider la maquette » qui appelle le contrôle du serveur et affiche les écarts (crédits de l'unité d'enseignement, unité sans matière).
- EF-E03-06 Une matière qui a des notes : changement d'unité, de coefficient ou d'option de travaux dirigés affiché désactivé avec la raison.
- EF-E03-07 Année clôturée : tout en lecture seule. Année en attente de validation : badge visible ; le responsable de la faculté voit le bouton « Valider ».

**Critères d'acceptation**

- CA-E03-01 Créer Licence 1 Tronc commun 2026-2027 avec 2 unités d'enseignement au semestre 1 et 3 matières chacune : affichage conforme.
- CA-E03-03 Code en double refusé avec « Le code UE-ECO101 existe déjà dans cette formation. ».
- CA-E03-04 Profil enseignant : écran en lecture seule, aucun bouton d'écriture.
- CA-E03-06 Unité dont les crédits diffèrent de la somme de ses matières : message bloquant à la validation (« UE ECO110 : 6 crédits déclarés, 5 crédits de matières. »).
- CA-E03-07 Unité sans matière refusée (« Une UE contient au moins une matière. »).
- CA-E03-08 Licence 3 Gestion avec deux spécialités : deux formations distinctes dans l'arbre.
- CA-E03-10 Pourcentages dont la somme n'est pas 100 : « Les pourcentages de MAT1402 totalisent 90 % au lieu de 100 %. », sous le champ, avant tout envoi.

### 5.4 É-04 Règles d'évaluation — `/parametrage/regles`

**Exigences**

- EF-E04-01 En-tête : année, version en vigueur, statut (Brouillon, En attente de validation, En vigueur, Figée).
- EF-E04-02 Formulaire en sections : Notes de travaux dirigés ; Arrondi ; Seuils de validation ; Absence ; Rattrapage ; Droits universitaires ; Classement ; Délai des requêtes ; Saisie des travaux dirigés par les enseignants. Chaque paramètre provisoire porte un badge « À confirmer (Qx) ».
- EF-E04-03 Contrôles : présence maximale + contrôle continu maximal = 20 (entiers supérieurs à 0) ; décimales d'arrondi 0, 1 ou 2 ; seuils dans [0 ; 20] ; droits des semestres 1 et 2 entiers positifs ou nuls ; délai des requêtes entre 1 et 60 jours.
- EF-E04-04 Actions : « Enregistrer le brouillon », « Soumettre » (gestionnaire de scolarité) ; « Valider » (responsable des examens, avec `ConfirmationSensible` si le jeu en vigueur est figé).
- EF-E04-05 Fenêtre lg « Historique des versions » avec « Comparer ».
- EF-E04-06 Encart « Tester » : matière, présence, contrôle continu, examen ; affiche la note finale et le statut renvoyés par le serveur, sans enregistrement.

**Critères d'acceptation**

- CA-E04-01 Seuil hors de [0 ; 20] : « Le seuil doit être compris entre 0 et 20. ».
- CA-E04-02 Encart Tester : travaux dirigés 6/8 et 9/12, examen 10 → affiche 11,50 et « Validé » (valeurs du serveur simulé reprises de l'exemple du dossier).
- CA-E04-04 Le gestionnaire de scolarité n'a pas le bouton « Valider » ; le responsable des examens ne peut pas modifier le brouillon.

### 5.5 É-05 Assistant d'import — `/imports/nouveau?type=…`, `/imports`

**Exigences**

- EF-E05-01 Assistant en trois étapes (Stepper Mantine) : dépôt (glisser-déposer, .xlsx et .csv, 10 Mo au plus, lien « Télécharger le modèle ») ; correspondance des colonnes et aperçu ; validation.
- EF-E05-02 Étape 2 : tableau de correspondance pré-rempli et mémorisé ; résumé « 512 lignes · 498 acceptées · 14 rejetées » ; onglets « Acceptées », « Rejetées » (ligne, valeur, motif), « Différences » (champ, ancienne valeur, nouvelle valeur).
- EF-E05-03 Étape 3 : récapitulatif, case « J'ai vérifié l'aperçu », bouton « Importer les N lignes » ; « Abandonner » ; « Télécharger le rapport des rejets ».
- EF-E05-04 Type NOTES_TD : choix de la session et correspondance feuille → matière si le fichier a plusieurs feuilles.
- EF-E05-05 Historique des imports : date, auteur, type, fichier, résultat.
- EF-E05-06 Les contrôles sont faits par le serveur ; l'interface affiche le rapport sans le recalculer.

**Critères d'acceptation**

- CA-E05-01 Fichier de 50 lignes dont 3 invalides : 47 acceptées, 3 rejetées avec motif ; aucun appel d'écriture avant « Importer ».
- CA-E05-02 Échec du serveur pendant l'import : message d'erreur, le lot reste à l'étape de validation, rien n'est annoncé comme importé.
- CA-E05-03 Réimport avec un nom corrigé : la différence apparaît dans l'onglet « Différences ».
- CA-E05-04 La correspondance de colonnes du dernier import du même type est proposée.
- CA-E05-07 Fichier de plus de 10 Mo ou d'un autre format refusé avant l'envoi, avec la raison.

### 5.6 É-06 Liste et fiche étudiant — `/etudiants`

**Exigences**

- EF-E06-01 `TableauListe` : matricule, noms et prénoms, sexe, âge (renvoyé par le serveur), niveau, filière, statut d'inscription, badge « Secours non confirmé ». Recherche plein texte sans accents ni casse ; filtres niveau, filière, sexe, nationalité.
- EF-E06-02 Fiche dans une fenêtre plein écran (`/etudiants?detail=<id>`) : onglets Identité, Coordonnées, Inscriptions, Paiements (masqué pour l'opérateur de saisie des en-têtes, le secrétaire du jury et l'enseignant), Notes et résultats (masqué pour l'opérateur de saisie des en-têtes).
- EF-E06-03 Coordonnées modifiables par le gestionnaire de scolarité dans une fenêtre md ; identité toujours en lecture ; le matricule n'est jamais modifiable.
- EF-E06-04 Saisie de secours (gestionnaire de scolarité) dans une fenêtre plein écran à étapes (Identité › Origine et diplôme › Formation et motif) ; matricule obligatoire au format AAEMNNNNX ; motif obligatoire ; badge « Secours non confirmé » ; validation par le responsable des examens.

**Critères d'acceptation**

- CA-E06-01 Recherche « mbarga » : les étudiants dont le nom ou le prénom contient « Mbarga » ou « MBARGA », accents et casse ignorés (paramètre transmis au serveur).
- CA-E06-02 Opérateur de saisie des en-têtes : ni l'onglet Paiements, ni l'onglet Notes et résultats.
- CA-E06-03 Enseignant : la liste ne contient que les étudiants de ses matières (filtre du serveur, affiché tel quel).
- CA-E06-04 Aucun champ d'identité modifiable ; aucun champ matricule modifiable.
- CA-E06-05 Étudiant de secours confirmé par un import : badge disparu.
- CA-E06-08 Opérateur de saisie des notes : pas d'entrée de menu « Étudiants » ; l'adresse affiche « Accès refusé ».

### 5.7 É-08 Autorisations à composer — `/inscriptions/autorisations`

**Exigences**

- EF-E08-01 Filtres semestre, niveau, filière ; onglets « Autorisés (n) » et « Non autorisés (n) » ; colonnes matricule, noms et prénoms, total payé, seuil, reste à payer, moratoire (référence et échéance).
- EF-E08-02 Boutons « Imprimer (PDF) » (document LISTE_AUTORISES) et « Exporter (Excel) ».

**Critères d'acceptation**

- CA-E08-01 Seuil 25 000 : un étudiant à 25 000 FCFA dans « Autorisés », un étudiant à 24 999 FCFA dans « Non autorisés » (valeurs du serveur affichées telles quelles, montants au format de la langue).
- CA-E08-02 Après la validation d'un import de paiements ou d'un moratoire, la liste se met à jour sans rechargement manuel (invalidation du cache).
- CA-E08-04 Étudiant à 15 000 FCFA avec moratoire validé : « Autorisés », mention « Moratoire n° … jusqu'au … ».
- CA-E08-05 Moratoire saisi mais non validé : reste dans « Non autorisés ».

### 5.8 É-25 Moratoires — `/inscriptions/moratoires`

**Exigences**

- EF-E25-01 `TableauListe` : matricule, nom, formation, référence de la décision, date, échéance, semestres couverts, montant différé, statut (Actif, Régularisé, Expiré, Annulé), validé par.
- EF-E25-02 « Nouveau moratoire » (gestionnaire de scolarité, fenêtre md) : étudiant, référence, date de décision, échéance, semestres, montant différé, motif, pièce jointe facultative.
- EF-E25-03 Responsable de la faculté : « Valider », « Refuser », « Annuler » (motif obligatoire).

**Critères d'acceptation**

- CA-E25-01 Un moratoire enregistré apparaît « en attente de validation » et ne change pas l'autorisation tant qu'il n'est pas validé.
- CA-E25-02 Le gestionnaire de scolarité n'a pas les boutons de validation ; le responsable de la faculté n'a pas « Nouveau moratoire ».

### 5.9 É-09 Notes de travaux dirigés — `/evaluations/td?matiere=:id`

**Exigences**

- EF-E09-01 `BandeauContexte` : année, semestre, formation, unité d'enseignement, matière, responsable et chargés de travaux dirigés ; statut « En saisie » ou « Validée par [nom] le [date] ».
- EF-E09-02 Barre d'actions : « Importer depuis Excel » (assistant, type NOTES_TD pré-filtré), « Imprimer » (document NOTES_TD), « Valider les notes » (responsable des examens).
- EF-E09-03 `GrilleSaisie` : matricule, noms et prénoms, présence et participation (sur 8), contrôle continu (sur 12), total sur 20 (renvoyé par le serveur), état de la ligne. Mode contrôle continu seul : une seule colonne « contrôle continu (sur 20) ».
- EF-E09-04 Pied : « 142 étudiants · 137 saisis · 5 manquants » ; filtre « Afficher seulement les manquants ».
- EF-E09-05 Saisie : virgule ou point, 2 décimales au plus, bornes du jeu de règles ; cellule vide différente de 0 ; Entrée passe à la ligne suivante dans la même colonne, Tab au champ suivant ; enregistrement automatique 800 millisecondes après la dernière frappe avec l'indicateur « Enregistré à hh:mm », « Enregistrement… » ou « Erreur — réessayer » ; une ligne en erreur n'empêche pas les autres.
- EF-E09-06 Correction d'une note existante : `ChampMotif` exigé à partir de la version 2 ; historique de la ligne (versions, auteurs, motifs) dans une fenêtre.
- EF-E09-07 Matière sans travaux dirigés : « Cette matière n'a pas de TD. » (texte du catalogue).

**Critères d'acceptation**

- CA-E09-01 8,5 en présence : cellule en erreur, « Maximum 8. », aucun appel d'écriture.
- CA-E09-02 Entrée passe à la ligne suivante dans la même colonne ; 50 lignes saisies sans souris.
- CA-E09-03 Corriger une note demande un motif et crée la version 2 ; l'historique est consultable.
- CA-E09-04 « Valider les notes » désactivé tant qu'il manque des notes, avec la raison en infobulle.
- CA-E09-05 Enseignant sans droit d'écriture : grille en lecture seule.
- CA-E09-06 Mode contrôle continu seul : pas de colonne présence ; 13,5 saisi → total 13,50 affiché.

### 5.10 É-10 Saisie des en-têtes de copies — `/sessions/:sessionId/epreuves/:epreuveId/anonymats`

**Exigences**

- EF-E10-01 `BandeauContexte` et `BadgeEtatSession` (Ouverte ou Saisie requis).
- EF-E10-02 Mode clavier : numéro d'anonymat → Entrée → matricule → Entrée ; affichage immédiat des noms et prénoms du matricule pour comparaison avec l'en-tête papier, puis passage à l'en-tête suivant.
- EF-E10-03 Signalements : numéro déjà saisi ou étudiant ayant déjà un numéro (refus) ; étudiant non autorisé (badge orange « Composé sans autorisation — résultats retenus jusqu'à régularisation ») ; matricule inconnu (badge rouge « Matricule inconnu — en-tête placé dans la liste des en-têtes non rattachés ») ; numéro hors de la plage.
- EF-E10-04 Recherche par matricule ou nom avec autocomplétion sur les inscrits de la matière (badge « Non autorisé » le cas échéant), champ numéro, bouton « Associer ».
- EF-E10-05 Tableau des associations : visible seulement par le responsable des examens. L'opérateur de saisie des en-têtes voit uniquement « numéro d'anonymat attribué » et le compteur « 142 autorisés · 128 copies associées ».
- EF-E10-06 Plage de numéros : premier et dernier numéro, effectif calculé, option « Générale » ou « Par spécialité ».
- EF-E10-07 Pointage : « Imprimer la liste de contrôle », case « Associations pointées » ; « Imprimer la liste anonymats-noms » portant « CONFIDENTIEL — Responsable des examens ».
- EF-E10-08 Correction d'une association : annulation motivée par le responsable des examens seulement ; aucun bouton « Supprimer ».

**Critères d'acceptation**

- CA-E10-01 Connecté en opérateur de saisie des en-têtes, aucune donnée reçue ni affichée ne relie un numéro à un étudiant hors de l'en-tête en cours (test sur la réponse simulée et sur le rendu).
- CA-E10-02 Numéro en double : « Le numéro 0457 est déjà attribué dans cette épreuve. ».
- CA-E10-03 Étudiant non autorisé : en-tête accepté avec le badge orange.
- CA-E10-04 Matricule inconnu : en-tête accepté, visible dans « En-têtes non rattachés » pour le responsable des examens et le gestionnaire de scolarité.
- CA-E10-05 L'utilisateur qui a saisi les en-têtes d'une épreuve reçoit un message explicite s'il ouvre la saisie des notes de cette épreuve.
- CA-E10-07 La liste imprimée porte « CONFIDENTIEL — Responsable des examens ».
- CA-E10-08 Plage 0401–0542 : effectif 142 affiché.
- CA-E10-09 Aucune action de suppression ; une association annulée reste visible par le responsable des examens avec motif et auteur.
- CA-E10-10 Opérateur de saisie des notes : « Accès refusé », même par l'adresse.

### 5.11 É-11 Notes par anonymat — `/sessions/:sessionId/epreuves/:epreuveId/notes`

**Exigences**

- EF-E11-01 `BandeauContexte` (matière, unité d'enseignement, niveau, filière, session, semestre) et `BadgeEtatSession` (Saisie requis).
- EF-E11-02 Compteurs « 128 copies · 91 notées · 37 sans note » ; filtre « Sans note uniquement » ; champ « Aller au n° ».
- EF-E11-03 `GrilleSaisie` à trois colonnes : numéro d'anonymat (croissant, lecture), note sur 20, présence (Présent par défaut ; « Absent » vide la note et la désactive).
- EF-E11-04 Double saisie de contrôle, cochée par défaut pour les notes inférieures à 10 ou supérieures ou égales à 18 : la note est tapée deux fois ; en cas de différence, la cellule reste en erreur.
- EF-E11-05 Correction d'une note existante avec `ChampMotif`.
- EF-E11-06 « Imprimer la liste de contrôle » (document LISTE_NOTES_ANONYMAT).
- EF-E11-07 Épreuve contrôlée ou session au-delà de Saisie : lecture seule et « La saisie est close. Les corrections passent par le responsable des examens. ».
- EF-E11-08 Aucun nom, aucun matricule nulle part.

**Critères d'acceptation**

- CA-E11-01 Le schéma Zod de la réponse de cet écran n'a aucun champ d'identité ; le test du rendu ne trouve aucun matricule du jeu de démonstration dans la page.
- CA-E11-02 21 → « La note doit être comprise entre 0 et 20. ».
- CA-E11-03 « Absent » coché : note vidée et non modifiable ; décoché : note à saisir.
- CA-E11-04 Double saisie 7,5 puis 7 : « Les deux saisies diffèrent. ».
- CA-E11-05 100 notes saisies au clavier sans souris ; indicateur d'enregistrement visible.
- CA-E11-06 Opérateur de saisie des en-têtes : « Accès refusé », même par l'adresse.

### 5.12 É-12 Contrôle et levée d'anonymat — `/sessions/:sessionId/controle`

**Exigences**

- EF-E12-01 Tableau des épreuves : matière, unité d'enseignement, niveau, copies, notées, absentes, anomalies, statut (« En saisie », « Contrôlée », « Anonymat levé »).
- EF-E12-02 Détail d'une épreuve : anomalies (anonymat sans note, copie d'un étudiant non autorisé, notes corrigées avec historique), liste numéro + note + nombre de versions.
- EF-E12-03 Double contrôle par épreuve : case « Associations pointées » (date, auteur), « Imprimer la liste anonymat + note », champ « Référence de la fiche de report de l'enseignant », case « Notes pointées contre la fiche de report ».
- EF-E12-04 Actions : « Marquer contrôlée », « Renvoyer en saisie » (motif), « Corriger une note » (motif), « Lever l'anonymat » (`ConfirmationSensible` avec le texte du dossier).

**Critères d'acceptation**

- CA-E12-01 « Lever l'anonymat » désactivé tant qu'une épreuve n'est pas contrôlée, avec la liste des épreuves manquantes.
- CA-E12-02 Après la levée, le badge passe à « Anonymat levé » et la grille É-11 est en lecture seule.
- CA-E12-04 « Lever l'anonymat » désactivé tant qu'une épreuve n'a pas ses deux pointages, avec la liste.
- CA-E12-05 Une correction propose le motif pré-rempli « Écart fiche de report n° … » quand la référence de la fiche est saisie.

### 5.13 É-13 Suivi de session — `/sessions/:sessionId`

**Exigences**

- EF-E13-01 Frise horizontale des états : Ouverte → Saisie → Contrôlée → Anonymat levé → Calculée → (états de la phase 2 grisés) ; état courant en surbrillance ; états passés avec date et auteur.
- EF-E13-02 Complétude par épreuve (copies, notées, absentes, travaux dirigés manquants) et total des anomalies.
- EF-E13-03 « Calculer les résultats » ; dernière exécution (date, auteur, version des règles, empreinte) ; anomalies du moteur (NOTE_MANQUANTE, HORS_BAREME, REGLE_NON_DEFINIE) avec lien vers l'écran de correction ; REGLE_NON_DEFINIE affichée en orange, non bloquante.
- EF-E13-04 Synthèse par matière après calcul : validés, non validés, absents, taux de réussite ; lien vers É-14.

**Critères d'acceptation**

- CA-E13-02 Une note manquante : le calcul renvoie l'anomalie ; message « Calcul impossible : 5 notes manquantes. » avec la liste ; rien n'est affiché comme calculé.
- CA-E13-03 Chaque transition affiche sa date et son auteur dans la frise.
- CA-E13-05 Un recalcul en état Calculée demande confirmation et affiche la nouvelle exécution.

### 5.14 É-14 Résultats par matière — `/sessions/:sessionId/resultats` — et É-17 Centre des éditions — `/editions`

**Exigences É-14**

- EF-E14-01 Filtres formation, unité d'enseignement, matière ; vue « Par matière » : matricule, noms et prénoms, travaux dirigés, examen, note finale, statut en texte ; bandeau inscrits, présents, validés, taux de réussite.
- EF-E14-02 Bouton « Imprimer le procès-verbal des notes de la matière ».

**Exigences É-17**

- EF-E17-01 Catalogue filtré par droits, limité en phase 1 à : liste des étudiants (LISTE_ETUDIANTS), liste des paiements (LISTE_PAIEMENTS), autorisés à composer (LISTE_AUTORISES), moratoires (LISTE_MORATOIRES), notes de travaux dirigés (NOTES_TD), liste d'anonymats (LISTE_ANONYMATS, confidentielle), liste de notes par anonymat (LISTE_NOTES_ANONYMAT), procès-verbal des notes par matière (RESULTATS_MATIERE, gabarit G1).
- EF-E17-02 Formulaire des paramètres du document, choix de la langue (français, anglais ou bilingue selon le type), case « Édition définitive » pour le procès-verbal (responsable des examens).
- EF-E17-03 Aperçu de la première page ; « Mes dernières éditions » ; documents longs en tâche de fond avec barre d'avancement (`GET /taches/{id}` toutes les 2 secondes).
- EF-E17-04 « Vérifier un document » : saisie d'une référence, affichage du type, des paramètres, de la date, de l'auteur et de l'empreinte, réouverture du PDF archivé.

**Critères d'acceptation**

- CA-E14-01 Les valeurs affichées sont exactement celles de la réponse du serveur (aucun recalcul dans l'interface).
- CA-E14-03 L'enseignant ne peut choisir que ses matières.
- CA-E17-03 Un profil ne voit dans le catalogue que les documents qu'il peut éditer.
- CA-E17-04 « Édition définitive » refusée (désactivée avec la raison) tant que la session n'est pas dans un état qui la permet.
- CA-E17-08 Le lancement d'une édition propose la langue.
- CA-E17-11 Une référence inconnue affiche « Aucun document édité sous cette référence. ».

### 5.15 É-19 Enseignants et affectations — `/referentiels/enseignants`, `/referentiels/enseignants/affectations`

**Exigences**

- EF-E19-01 Liste des enseignants : nom, prénoms, grade, département, matières de l'année. Fenêtre lg (maquette V48) : identifiant (ENS-0142), nom, prénoms, grade, département, téléphone, courriel, actif, compte utilisateur lié ; alerte de doublon sur nom et prénoms.
- EF-E19-02 Affectations par matière : bandeau année, cycle, niveau, spécialité, unité d'enseignement ; tableau des matières avec responsable, autres intervenants, état (« Proposée », « Validée »), signal « Sans responsable ». Fenêtre md « Affecter un enseignant » : enseignant (recherche sans accents), rôle, groupe de travaux dirigés, volume horaire, date de début, case « Affecter aussi dans les autres spécialités qui ont cette matière ».
- EF-E19-03 Affectations par enseignant : charge de l'année.
- EF-E19-04 Actions : Proposer (gestionnaire de scolarité) ; Valider ou Refuser en lot (responsable de la faculté) ; Remplacer et Annuler (motif) ; aucun bouton de suppression ; un enseignant ayant des affectations se désactive, il ne se supprime pas.

**Critères d'acceptation**

- CA-E19-02 L'enseignant ne voit que sa fiche.
- CA-E19-03 Second responsable refusé avec le message du serveur (« Cette matière a déjà un responsable (M. X, depuis le 01/10/2026). Clôturez son affectation pour le remplacer. »).
- CA-E19-05 Case cochée sur ECO3251 : la confirmation annonce 5 affectations, une par formation.
- CA-E19-07 Le signal « 3 matières sans responsable » apparaît dans É-03 sans bloquer.

### 5.16 É-20 Comptes, profils et journal — `/administration/comptes`, `/administration/journal`, `/administration/systeme`

**Exigences**

- EF-E20-01 Liste des comptes : identifiant, nom, profils (badges), statut (Actif, Désactivé, Bloqué jusqu'à HH:MM, Supprimé), dernière connexion ; filtres statut, profil, « sans connexion depuis 90 jours ».
- EF-E20-02 Fenêtre lg de création et de modification (maquettes V47 et V52) : identifiant, nom complet, courriel, téléphone, langue, actif, enseignant associé ; aucun champ de mot de passe ; le mot de passe provisoire est affiché une seule fois avec une fiche de remise imprimable.
- EF-E20-03 Profils : cases à cocher lues depuis le serveur ; cumul incompatible désactivé avec l'infobulle « Incompatible avec le profil … » ; cumul sous condition avec motif de dérogation obligatoire ; responsable des examens et secrétaire du jury « en attente de validation » par le responsable de la faculté.
- EF-E20-04 Cycle de vie : boutons selon le statut ; désactiver, activer et supprimer avec motif ; suppression avec ressaisie de l'identifiant et annonce de l'effet ; boutons absents sur son propre compte et sur le dernier administrateur actif.
- EF-E20-05 Journal : filtres période, utilisateur, action, objet, identifiant ; colonnes date, utilisateur, action, objet, ancienne valeur, nouvelle valeur, motif, adresse IP ; export Excel ; lecture seule.
- EF-E20-06 Système : dernière sauvegarde (date, taille, statut), espace disque, « Sauvegarde manuelle maintenant », version de l'application.

**Critères d'acceptation**

- CA-E20-01 Cocher « Opérateur de saisie des notes » pour un compte qui a « Opérateur de saisie des en-têtes » est impossible, avec « Un même agent ne peut pas saisir les en-têtes et les notes (séparation anonymat / notes). ».
- CA-E20-02 Cumul gestionnaire de scolarité et responsable des examens sans motif refusé ; avec motif accepté.
- CA-E20-04 Le journal n'offre aucune action de modification ni de suppression.
- CA-E20-05 Un profil fictif ajouté dans la réponse simulée de `GET /habilitations` apparaît dans les cases à cocher sans modification de code.
- CA-E20-08 Pas de bouton désactiver ni supprimer sur son propre compte ni sur le dernier administrateur actif.

### 5.17 É-21 Paramètres de l'établissement — `/parametrage/etablissement`

**Exigences**

- EF-E21-01 Gauche : formulaire (noms et sigles de l'université et de la faculté, 1 à 8 lignes d'en-tête avec leur traduction saisie à la main en phase 1, disposition, logos, ligne de coordonnées, pied de page, mentions par type de document, éléments automatiques du pied, signataires par type de document, date d'effet).
- EF-E21-02 Droite : aperçu en direct de l'en-tête et du cartouche sur une page de procès-verbal fictive.
- EF-E21-03 Bas : historique des versions.
- EF-E21-04 Actions : « Enregistrer le brouillon », « Soumettre » (gestionnaire de scolarité), « Valider » (responsable de la faculté).
- EF-E21-05 Logo : PNG ou JPG, 2 Mo au plus, 300 × 300 pixels au moins, contrôlé dans le navigateur avant l'envoi.

**Critères d'acceptation**

- CA-E21-03 Logo de 150 × 150 pixels refusé avec « Image trop petite : 300 × 300 pixels minimum pour une impression nette. ».
- CA-E21-04 Le texte n'est jamais coupé dans l'aperçu pour 8 lignes d'en-tête de 60 caractères.
- CA-E21-07 Disposition par défaut : colonne française à gauche, logo au centre, colonne anglaise à droite, dans l'aperçu.

### 5.18 É-27 Paramétrage par modèle Excel — `/parametrage/fichier`

**Exigences**

- EF-E27-01 Carte « Générer le modèle » : année, contenu (« Vide » ou « Pré-rempli »), feuilles à inclure, langue des libellés, bouton « Télécharger le modèle (.xlsx) ».
- EF-E27-02 Assistant en trois étapes (réutilise `AssistantImport`) : dépôt ; analyse avec bandeau de synthèse, un onglet par feuille et filtres (Créations, Modifications, Désactivations, Erreurs, Inchangées), anciennes et nouvelles valeurs côte à côte, feuille ignorée en gris, « Télécharger le rapport » ; validation avec liste des validations qui seront demandées, case « J'ai vérifié l'analyse », bouton « Appliquer le paramétrage » actif seulement sans erreur.
- EF-E27-03 Historique : date, auteur, fichier, année, résultat, lignes appliquées, lien vers le rapport.

**Critères d'acceptation**

- CA-E27-03 Une seule erreur dans le rapport : « Appliquer le paramétrage » désactivé avec la raison.
- CA-E27-04 Après application, l'écran annonce les validations demandées (règles au responsable des examens, en-tête et affectations au responsable de la faculté).
- CA-E27-07 Import fait par le gestionnaire de scolarité : la feuille « Comptes » apparaît en gris avec « Feuille Comptes : ignorée, votre profil ne permet pas de gérer les comptes. ».

## 6. Exigences non fonctionnelles

| Identifiant | Exigence | Vérification |
|---|---|---|
| ENF-W-01 | Bilingue français et anglais, sans texte en dur | `pnpm i18n:verifier` |
| ENF-W-02 | Accessibilité : navigation au clavier, focus visible, contrastes de la charte, libellés associés | axe-core dans Playwright |
| ENF-W-03 | Lot JavaScript initial compressé inférieur à 350 Ko ; découpage du code par écran | Script de construction |
| ENF-W-04 | Grilles de plusieurs centaines de lignes sans ralentissement (virtualisation) | Test fonctionnel sur 500 lignes |
| ENF-W-05 | Navigateurs : Chrome, Edge et Firefox des deux dernières versions ; fonctionne sans Internet sur le réseau de la Faculté (aucune police ni image chargée depuis Internet) | Construction et revue |
| ENF-W-06 | Sécurité : cookie de session HttpOnly géré par le serveur ; aucun jeton ni donnée personnelle dans le stockage local ; aucune donnée d'identité sur l'écran É-11 | Tests unitaires et fonctionnels |
| ENF-W-07 | Écran de 1366 × 768 pixels au minimum | Playwright à cette taille |

## 7. Hypothèses et questions ouvertes

| Identifiant | Sujet | Hypothèse retenue en attendant |
|---|---|---|
| H-W-01 | Le serveur (NestJS) est construit en parallèle par une autre personne | Le frontend avance sur le serveur simulé, contre les contrats de `packages/contrats` |
| H-W-02 | Routes absentes du Livre 8 dont l'interface a besoin (liste complète dans `contrats-api.md` § 4 ; `POST /editions` figure bien au Livre 8) | Contrats proposés dans `contrats-api.md`, à confirmer avec le développeur du serveur (tâche T061) |
| H-W-03 | Écran É-07 hors phase 1 (F-12 « 1 (fichier) », F-13 et F-14 en phase 3) | Paiements visibles dans la fiche étudiant et dans É-08 ; à confirmer |
| H-W-04 | Double authentification (Q75) | Non construite en phase 1 sauf décision contraire |
| H-W-05 | Maquettes graphiques | Les images du dossier 0.36 utiles à la phase 1 sont extraites dans `maquettes/` ; elles font foi quand elles divergent du texte (décision de l'utilisateur du 10/12/2026) |

### 7.1 Questions ouvertes des fiches

| Préfixe | Où | Nombre | Sujet |
|---|---|---|---|
| QW-01 à QW-09 | fiches d'écran (cadre commun, É-02, É-17, É-19, É-21) et fiches d'édition | 9 (QW-04 close) | écarts entre maquettes et texte, périmètre de la phase 1 |
| QE-01 à QE-08 | `editions/G1-pv-notes-matiere.md` | 8 | détails du procès-verbal des notes |
| QL-01 à QL-04 | `editions/listes-phase1.md` | 4 | listes imprimées |
| QA-01 à QA-04 | `contrats-api.md` | 4 | interface de programmation |

Points à faire trancher en priorité, parce qu'ils changent ce qui est livré : QW-05 (procès-verbal définitif en phase 1), QW-08 (liste des moratoires), QA-03 (création de la session normale), et la liste des routes proposées (`contrats-api.md` § 4).
