# Fiche É-08 — Autorisations à composer

| Rubrique | Valeur |
|---|---|
| Route | `/inscriptions/autorisations?annee=&semestre=&niveau=&specialite=&onglet=autorises\|non-autorises` |
| Profils et droits | Gestionnaire de scolarité (Écriture : impression, export) ; opérateur de saisie des en-têtes, responsable des examens, responsable de la faculté (Lecture) |
| Fonctions | F-15 ; impression F-43, export F-44 |
| Règles | RG-08, RG-09 (seuils des semestres), RG-29 (moratoire), RG-52 (frais de préinscription ou frais médicaux) |
| Source | Dossier de conception 0.36, Livre 5, É-08 (pages 148 et 149) |
| Maquette | `maquettes/E08-V22-autorisations.png` |
| Document produit | LISTE_AUTORISES (fiche `editions/LISTE_AUTORISES.md`) |
| Tâches | T265 à T279 |

## 1. Objectif

Produire, par semestre, la liste des étudiants autorisés et non autorisés à composer.

## 2. Interface (maquette V22)

| Ordre | Élément | Détail exact |
|---|---|---|
| 1 | Fil d'Ariane | « Accueil / Inscriptions et paiements / Autorisations à composer » |
| 2 | Titre et boutons | « Autorisations à composer » ; à droite « Exporter Excel » (contour, icône téléchargement ; F-44) et « Imprimer la liste des autorisés » (plein, icône imprimante ; F-43) |
| 3 | Carte de filtres | « Semestre » (liste : « Semestre 1 (seuil 25 000 FCFA) », « Semestre 2 (seuil 50 000 FCFA) » — le seuil vient du jeu de règles en vigueur) ; « Niveau » (« Licence 2 ») ; « Spécialité » (« SEG – Sciences économiques et gestion ») ; à droite, texte secondaire « 302 étudiants inscrits · Seuil S2 : 50 000 FCFA » |
| 4 | Onglets | « Autorisés (284) » (souligné or quand actif), « Non autorisés (18) » |
| 5 | Tableau | colonnes, dans cet ordre : Matricule (vert, gras), Noms et prénoms, Total payé (aligné à droite, « 25 000 FCFA »), Seuil (« 50 000 FCFA »), Reste à payer (or et gras si supérieur à 0, sinon « 0 FCFA » gris), Mention (badge or « Moratoire n° 12 jusqu'au 15/01/2027 » ou badge vert « Seuil atteint ») |

Onglet « Non autorisés » : mêmes colonnes ; la mention est vide ou porte « Moratoire n° 15 en attente de validation » (badge gris) pour un moratoire saisi mais non validé (critère 5).

Tous les nombres sont ceux de la réponse du serveur : l'interface ne compare aucun montant au seuil (constitution, article 2).

## 3. Actions

| Action | Droit | Appel | Effet |
|---|---|---|---|
| Changer un filtre ou d'onglet | Lecture | `GET /autorisations?annee=&semestre=&formation=` | liste et compteurs mis à jour ; filtres dans l'adresse |
| Imprimer la liste des autorisés | F-43 E | `POST /editions` `{ type: 'LISTE_AUTORISES', parametres: { semestre, niveau, specialite }, langue }` | fenêtre de choix de la langue (français, anglais) puis téléchargement ou suivi par `GET /taches/{id}` |
| Exporter Excel | F-44 E | `GET /autorisations/export.xlsx?…` | téléchargement de l'onglet affiché |

## 4. Mise à jour sans rechargement

La clé `['autorisations', anneeId, semestre, formationId]` est invalidée après : la validation d'un import ETUDIANTS (É-05), la validation ou l'annulation d'un moratoire (É-25). Le passage d'un étudiant d'un onglet à l'autre est donc visible au retour sur l'écran sans action manuelle (critère 2).

## 5. États

| État | Rendu |
|---|---|
| Aucun inscrit pour les filtres | `EtatVide` « Aucun étudiant inscrit pour ces critères. » + lien « Importer les étudiants » (gestionnaire de scolarité) |
| Jeu de règles sans seuil en vigueur | bandeau avertissement « Aucun jeu de règles en vigueur : les seuils ne sont pas définis. » + lien vers É-04 |

## 6. Critères d'acceptation et tests

| Identifiant | Critère | Niveau | Titre du test |
|---|---|---|---|
| CA-E08-01 | Seuil 25 000 : 25 000 dans « Autorisés », 24 999 dans « Non autorisés » (affichage de la réponse) | Unitaire + fonctionnel sur le vrai serveur | « É-08 critère 1 — seuil » |
| CA-E08-02 | Après validation d'un import ou d'un moratoire, changement d'onglet sans rechargement manuel | Unitaire (invalidation) | « É-08 critère 2 — mise à jour » |
| CA-E08-03 | Le PDF demandé est LISTE_AUTORISES avec les bons paramètres | Unitaire | « É-08 critère 3 — impression » |
| CA-E08-04 | 15 000 avec moratoire validé : « Autorisés », mention « Moratoire n° … jusqu'au … » | Unitaire | « É-08 critère 4 — moratoire validé » |
| CA-E08-05 | Moratoire non validé : reste « Non autorisés » | Unitaire | « É-08 critère 5 — moratoire non validé » |
| CA-E08-06 | Conformité à V22 | Fonctionnel (comparaison visuelle) | « É-08 critère 6 — maquette V22 » |
| CA-E08-07 | Montants au format de la langue (« 25 000 FCFA », « 25,000 FCFA ») | Unitaire | « É-08 critère 7 — format des montants » |
