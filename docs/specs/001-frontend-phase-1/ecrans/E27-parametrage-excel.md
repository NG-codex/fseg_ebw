# Fiche É-27 — Paramétrage par modèle Excel

| Rubrique | Valeur |
|---|---|
| Routes | `/parametrage/fichier` ; analyse d'un lot `/parametrage/fichier/:lotId` ; historique `/parametrage/fichier/historique` |
| Profils et droits | Gestionnaire de scolarité (Écriture) ; administrateur système (Écriture, feuille « Comptes » seulement) ; responsable des examens et responsable de la faculté (Lecture : télécharger le modèle pré-rempli, consulter l'historique) |
| Fonctions | F-71 ; chaque feuille applique la fonction de l'écran qu'elle remplace (F-01, F-02, F-03, F-05, F-49, F-52, F-53, F-57, F-67) |
| Règles | RG-45 (garde-fous de l'année en cours) ; RG-02, RG-05, RG-32, RG-40, RG-41 |
| Source | Dossier de conception 0.36, Livre 5, É-27 (pages 201 à 208) |
| Maquettes | `maquettes/E27-V50-modele-excel.png` (générer et charger), `maquettes/E27-V51-analyse-classeur.png` (analyse et application) |
| Tâches | T595 à T624 |

## 1. Objectif

Faire tout le paramétrage d'une année dans un seul classeur produit par l'application, le faire remplir hors de l'application, puis le recharger avec le même niveau de contrôle que la saisie écran par écran.

## 2. Page principale (maquette V50)

| Ordre | Élément | Détail exact |
|---|---|---|
| 1 | Fil d'Ariane et titre | « Accueil / Paramétrage / Paramétrage par fichier Excel » ; « Paramétrage par fichier Excel » |
| 2 | Bandeau d'information (vert pâle) | « ⓘ Faites tout le paramétrage de l'année dans un seul classeur : téléchargez le modèle, remplissez-le dans Excel, puis rechargez-le. Rien n'est enregistré avant que vous ayez vérifié l'analyse. » |
| 3 | Carte « Générer le modèle » | à droite « Classeur Excel multi-feuilles (.xlsx) » |
| 3.1 | Champs | « Année » (liste, « 2026-2027 ») ; « Contenu » (radio « Vide », « Pré-rempli avec le paramétrage actuel ») ; « Langue des colonnes » (radio FR, EN) |
| 3.2 | « Feuilles à inclure (16) » | grille de cases cochées (4 colonnes) : Établissement, Signataires, Année, Cycles, Niveaux, Filières, Spécialités, Formations, UE, Matières, Règles, Enseignants, Affectations, Salles, Campagne de préinscription ; ligne à part « Comptes » + badge « Administrateur seulement » (grisée pour un autre profil) |
| 3.3 | « Aperçu du classeur » (encart à droite) | en-tête « Aperçu du classeur » et « Feuille : Matières » ; mini-tableau (Code, UE avec flèche de liste, Crédits, Total h) ; légende : carré jaune « Jaune = obligatoire », vert « Vert = liste déroulante », gris « Gris = calculé » |
| 3.4 | Bouton | « ⤓ Télécharger le modèle (.xlsx) » (plein) |
| 4 | Carte « Charger un modèle rempli » | à droite indicateur d'étapes « ① Dépôt › ② Analyse › ③ Application » ; zone de dépôt en pointillés : icône, « Déposez le classeur rempli (.xlsx, 10 Mo au plus) », « L'analyse vérifie la cohérence des codes, des listes déroulantes et des doublons avant toute écriture. », bouton « Choisir un fichier .xlsx » |
| 5 | Carte « Historique des chargements » | à droite « 3 opérations récentes » ; colonnes Date, Auteur, Fichier, Année, Résultat (badge « Appliqué : 59 éléments » vert, « Abandonné » gris), Rapport (lien « Rapport ») |

## 3. Analyse et application (maquette V51, `/parametrage/fichier/:lotId`)

| Ordre | Élément | Détail exact |
|---|---|---|
| 1 | Titre et étapes | « Paramétrage par fichier Excel » ; à droite « ✓ Dépôt › ② Analyse › ③ Application » |
| 2 | Bandeau de synthèse | icône tableur + « Parametrage_2026-2027.xlsx · 14 feuilles · 312 lignes » ; badges « 41 créations » (vert), « 18 modifications » (or), « 3 désactivations » (gris), « 250 inchangées » (neutre), « 6 erreurs » (rouge) |
| 3 | Onglets par feuille | « Matières (4 erreurs) », « UE (1 erreur) », « Règles (2 modifications) », « Formations (1 erreur) », « Affectations (12 créations) », « Comptes : ignorée – droit manquant » (gris) ; compteur coloré dans chaque onglet |
| 4 | Filtres de l'onglet | pastilles « Toutes », « Créations », « Modifications », « Désactivations », « Erreurs (4) » (rouge), « Inchangées » |
| 5 | Tableau de la feuille (exemple Matières) | Ligne (numéro de ligne du classeur), Code UE, Code, Intitulé, Crédits (pour une modification : « Crédits : 3 → 4 » ; ancienne valeur barrée en rouge, nouvelle en vert), % exam, % TD, % TPE, Résultat (badge « Erreur » + motif rouge « Les pondérations font 90 % (70 + 20 + 0) ; elles doivent faire 100 %. » ; « Modification » or ; « Création » vert ; « Désactivation » gris ; « Inchangée » texte gris) ; lignes en erreur sur fond rouge pâle |
| 6 | Encart « Validations qui seront demandées » (droite) | icône bouclier ; cartes : « Jeu de règles — Responsable des examens », « En-tête et signataires — Responsable de la faculté », « 12 affectations — Responsable de la faculté » |
| 7 | Barre du bas | à gauche « ⤓ Télécharger le rapport (classeur annoté) » (contour) et « Abandonner » (contour rouge) ; à droite case « J'ai vérifié l'analyse » et bouton « Appliquer le paramétrage » (désactivé s'il reste une erreur) ; sous le bouton, en rouge « Corrigez les 6 erreurs dans le fichier, puis rechargez-le. » |

## 4. Actions et appels

| Action | Droit | Condition | Appel | Effet |
|---|---|---|---|---|
| Télécharger le modèle | F-71 E ou L | année choisie | `GET /parametrage/modele?annee=&contenu=VIDE\|ACTUEL&feuilles=&langue=` | fichier .xlsx |
| Déposer un classeur | F-71 E | .xlsx, 10 Mo au plus (contrôle du navigateur) | `POST /imports` (type PARAMETRAGE, multipart) → `{ lotId, tacheId }` | `Avancement` « Analyse du classeur… » puis navigation vers `/parametrage/fichier/:lotId` |
| Télécharger le rapport | F-71 E ou L | — | `GET /imports/{id}/rapport` | classeur d'origine avec une colonne « Résultat de l'analyse » |
| Abandonner | F-71 E | lot à l'état ANALYSE | `ConfirmationSensible` simple → `POST /imports/{id}/abandonner` | retour à la page principale |
| Appliquer le paramétrage | F-71 E | aucune erreur et case cochée | `POST /imports/{id}/executer` | notification « Paramétrage appliqué : 59 éléments. Validations demandées : jeu de règles (responsable des examens), en-tête et affectations (responsable de la faculté). » ; historique mis à jour |

Raisons de désactivation de « Appliquer le paramétrage » : « Corrigez les N erreurs dans le fichier, puis rechargez-le. » ; « Cochez « J'ai vérifié l'analyse ». ».

Invalidations après application : `['annees']`, `['formations']`, `['jeux-regles']`, `['enseignants']`, `['affectations']`, `['etablissement']`, `['utilisateurs']`, `['tableau-de-bord']`, `['parametrage', 'historique']`.

## 5. Messages affichés (renvoyés par le serveur)

« Ce fichier n'a pas la structure du modèle de paramétrage. Téléchargez un modèle neuf depuis cet écran. » ; « Feuille Matières, ligne 14 : les pondérations font 90 % (70 + 20 + 0) ; elles doivent faire 100 %. » ; « Feuille UE, ligne 6 : l'UE APE1402 déclare 6 crédits, ses matières en totalisent 5. » ; « Feuille Affectations, ligne 22 : la matière POE1401 a déjà un responsable en cours (NGONO Paul). » ; « Feuille Matières, ligne 9 : des notes sont déjà saisies au semestre 1 ; les crédits de ECO1101 ne peuvent plus changer. » ; « Feuille Comptes : ignorée, votre profil ne permet pas de gérer les comptes. »

## 6. Critères d'acceptation et tests

| Identifiant | Critère | Niveau | Titre du test |
|---|---|---|---|
| CA-E27-01 | Modèle vide rechargé sans modification : « 0 création, 0 modification », aucune erreur | Fonctionnel sur le vrai serveur | « É-27 critère 1 — aller-retour vide » |
| CA-E27-02 | Modèle pré-rempli rechargé sans modification : 0 modification ; une cellule modifiée : exactement une modification avec ancienne et nouvelle valeur | Fonctionnel sur le vrai serveur | « É-27 critère 2 — aller-retour pré-rempli » |
| CA-E27-03 | Une seule erreur : « Appliquer » désactivé avec la raison | Unitaire | « É-27 critère 3 — erreur bloquante » |
| CA-E27-04 | Après application : validations annoncées | Unitaire | « É-27 critère 4 — validations demandées » |
| CA-E27-05 | Colonne supprimée ou renommée : refus à l'analyse avec le message | Unitaire (affichage) + vrai serveur | « É-27 critère 5 — structure » |
| CA-E27-07 | Gestionnaire de scolarité : feuille « Comptes » grisée et signalée ; administrateur : seule la feuille « Comptes » | Unitaire | « É-27 critère 7 — feuilles selon le profil » |
| CA-E27-11 | Conformité à V50 et V51 | Fonctionnel (comparaison visuelle) | « É-27 critère 11 — maquettes V50 V51 » |
| CA-E27-12 | Fichier non .xlsx ou de plus de 10 Mo refusé avant l'envoi | Unitaire | « É-27 critère 12 — contrôle du fichier » |

Les critères 6, 8, 9 et 10 sont des règles du serveur et du classeur ; ils sont vérifiés par les tests du serveur et par le test fonctionnel de bout en bout sur le vrai serveur.
