# Fiche É-25 — Moratoires (onglet « Moratoires » seulement en phase 1)

| Rubrique | Valeur |
|---|---|
| Route | `/inscriptions/moratoires?annee=&statut=` ; fenêtre `?nouveau=1`, `?detail=<id>` |
| Profils et droits | Gestionnaire de scolarité (Écriture : saisie) ; responsable de la faculté (Validation, annulation) ; responsable des examens et secrétaire du jury (Lecture) |
| Fonctions | F-61 (phase 1) ; F-62 et l'onglet « Résultats retenus » en phase 2 |
| Règles | RG-08, RG-09, RG-29 |
| Source | Dossier de conception 0.36, Livre 5, É-25 (pages 198 à 200) |
| Maquette | `maquettes/E25-V23-moratoires.png` |
| Document produit | LISTE_MORATOIRES |
| Tâches | T280 à T294 |

## 1. Objectif

Enregistrer les moratoires accordés par le Doyen, qui autorisent un étudiant à composer avant d'avoir payé le seuil.

Valeur provisoire (question Q24) : moratoire validé par le responsable de la faculté.

## 2. Interface (maquette V23)

| Ordre | Élément | Détail exact |
|---|---|---|
| 1 | Fil d'Ariane | « Accueil › Inscriptions et paiements › Moratoires » |
| 2 | Titre et bouton | « Moratoires » ; à droite « + Nouveau moratoire » (plein ; gestionnaire de scolarité) |
| 3 | Carte | en-tête « Décisions de moratoire · Année 2026-2027 » ; à droite « Imprimer » et « Exporter Excel » (contours) |
| 4 | Tableau | colonnes : Matricule, Nom, Formation, Référence de la décision, Date, Échéance, Semestres, Montant (« 25 000 F »), Statut (badge : « Actif » vert contour, « Régularisé » vert, « Expiré » or, « Annulé » rouge), Validé par (« Pr. Mvondo » ou « — »), Doyen (colonne d'action : bouton plein « Valider » pour un moratoire non validé, visible du responsable de la faculté ; « — » sinon) |

Phase 1 : l'onglet « Résultats retenus » n'est pas affiché ; l'écran ne montre que la liste ci-dessus.

Statut non dessiné mais nécessaire : un moratoire saisi non validé porte le badge « En attente de validation » (gris) dans la colonne Statut.

## 3. Fenêtre « Nouveau moratoire » (maquette V23, `FenetreFormulaire` md)

Titre « Nouveau moratoire », sous-titre « Décision de délai exceptionnel accordée par le Doyen. », croix.

| Champ | Type | Obligatoire | Validation | Message |
|---|---|---|---|---|
| Étudiant | recherche (matricule ou nom), affichage « 26EM0137A · ATANGANA Marie (L1 SEG) » | Oui | étudiant inscrit dans l'année | « Choisissez un étudiant inscrit pour 2026-2027. » |
| Référence de la décision du Doyen | texte (« DEC-FSEG-2026-091 ») | Oui | 3 à 40 caractères ; unique (serveur) | « Cette référence est déjà enregistrée. » |
| Date | date | Oui | inférieure ou égale à aujourd'hui | « La date de décision ne peut pas être dans le futur. » |
| Échéance | date | Oui | supérieure à la date | « L'échéance doit suivre la date de décision. » |
| Semestres couverts | liste multiple (« S1 », « S2 », « S1, S2 ») | Oui | au moins un | — |
| Montant différé (FCFA) | entier | Oui | supérieur à 0 | « Le montant doit être supérieur à 0. » |
| Motif | zone de texte | Oui | `ChampMotif` | — |
| Pièce jointe | fichier PDF ou image, 5 Mo au plus | Non | — | « La pièce jointe dépasse 5 Mo. » |

Pied : « Annuler », « Enregistrer ». Appel `POST /inscriptions/{inscriptionId}/moratoires` (multipart si pièce jointe). Succès : notification « Moratoire enregistré. Il prendra effet après validation par le responsable de la faculté. ».

## 4. Actions du responsable de la faculté (fenêtre de détail md, `?detail=<id>`)

| Action | Condition | Appel | Effet | Invalide |
|---|---|---|---|---|
| Valider | statut « En attente de validation » | `POST /moratoires/{id}/valider` | statut « Actif » ; l'étudiant devient autorisé pour les semestres couverts | `['moratoires']`, `['autorisations']`, `['tableau-de-bord']` |
| Refuser | idem | `POST /moratoires/{id}/refuser` avec motif | statut « Refusé » | idem |
| Annuler | statut « Actif » | `POST /moratoires/{id}/annuler` avec `ChampMotif` dans `ConfirmationSensible` | statut « Annulé » | idem |

## 5. Critères d'acceptation et tests

| Identifiant | Critère | Niveau | Titre du test |
|---|---|---|---|
| CA-E25-01 | Un moratoire enregistré apparaît « En attente de validation » et l'étudiant reste « Non autorisé » dans É-08 | Fonctionnel `@phase1` | « É-25 critère 1 — sans effet avant validation » |
| CA-E25-02 | Le gestionnaire de scolarité n'a pas « Valider » ; le responsable de la faculté n'a pas « Nouveau moratoire » | Unitaire | « É-25 critère 2 — séparation des rôles » |
| CA-E25-03 | Après validation, l'étudiant passe dans « Autorisés » avec la mention du moratoire | Fonctionnel | « É-25 critère 3 — effet de la validation » |
| CA-E25-04 | Échéance antérieure à la date refusée | Unitaire | « É-25 critère 4 — dates » |
| CA-E25-05 | Conformité à V23 | Fonctionnel (comparaison visuelle) | « É-25 critère 5 — maquette V23 » |
