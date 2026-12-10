# Fiche É-14 — Résultats par matière

| Rubrique | Valeur |
|---|---|
| Route | `/sessions/:sessionId/resultats?formation=&ue=&matiere=&vue=matiere` |
| Profils et droits | Responsable des examens (Écriture de l'impression) ; secrétaire du jury, responsable de la faculté, gestionnaire de scolarité (Lecture) ; enseignant (Lecture, ses matières) |
| Fonctions | F-29 en phase 1 ; F-30 (vues « Par UE » et « Semestre ») en phase 2 |
| Règles | RG-02 (note de matière), RG-27 (cote et mention), RG-28 (tranches) |
| Source | Dossier de conception 0.36, Livre 5, É-14 (pages 161 à 163) |
| Maquette | `maquettes/E14-V32-resultats.png` (vue « Par UE », phase 2, qui fixe la disposition commune) |
| Document produit | Procès-verbal des notes par matière (gabarit G1, type RESULTATS_MATIERE) |
| Tâches | T440 à T459 |

## 1. Objectif

Consulter les résultats calculés et imprimer le procès-verbal des notes par matière.

## 2. Interface (disposition commune de la maquette V32)

| Ordre | Élément | Détail exact |
|---|---|---|
| 1 | Fil d'Ariane | « Accueil / Séance du jury / Résultats » (en phase 1 : « Accueil / Sessions d'examen / Résultats ») |
| 2 | Titre et bouton | « Résultats » ; à droite « Imprimer » (plein, icône imprimante) |
| 3 | Carte de filtres | « Formation » (« Licence 1 – SEG »), « UE » (« ECO1401 – Économie fondamentale (12 cr.) »), « Matière » (« Toutes les matières de l'UE » ou une matière) ; à droite contrôle segmenté « Par matière \| Par UE \| Semestre » (actif plein vert foncé). **Phase 1** : « Par UE » et « Semestre » désactivés avec l'infobulle « Disponible en phase 2 » ; « Par matière » exige une matière choisie |
| 4 | Quatre cartes statistiques | « Inscrits 302 », « Présents 294 », « Validés 228 », « Taux de réussite 77,6 % » (cette dernière sur fond vert pâle) |
| 5 | Carte du tableau | en-tête : titre de la matière (« MAE1406 – Macroéconomie (6 crédits) ») ; à droite légende grise « VA : Validé · NV : Non validé · AB : Absent » |

### 2.1 Tableau « Par matière » (phase 1)

Colonnes, dans cet ordre : Matricule (vert, gras), Noms et prénoms, TD, Examen, Note finale, Note délibérée (seulement si une note diffère ; icône et infobulle « Décision du jury du JJ/MM/AAAA » — phase 2, colonne cachée en phase 1), Cote (lettre, si barème), Décision (badge « VA » vert, « NV » rouge, « AB » gris).

Rendu des valeurs (d'après V32) : notes alignées à droite, chiffres tabulaires, deux décimales au format de la langue ; note inférieure au seuil en rouge (`danger`) **en plus** du badge « NV » (la couleur n'est jamais seule) ; absent : « AB » dans les colonnes de note et « — » dans la cote.

Badge « Résultats retenus – paiement » (or) après le nom pour un étudiant composé sans autorisation (phase 1 : la rétention elle-même est en phase 2 ; le badge apparaît si le serveur renvoie `retenu: true`).

Toutes les valeurs sont celles de `GET /sessions/{id}/resultats?matiere=` ; aucun recalcul (critère 1).

## 3. Actions

| Action | Droit | Condition | Appel | Effet |
|---|---|---|---|---|
| Filtrer | Lecture | — | `GET /sessions/{id}/resultats?formation=&ue=&matiere=` | tableau et cartes |
| Imprimer | F-29 E | matière choisie ; session Calculée ou au-delà | ouvre la fenêtre md « Imprimer le procès-verbal des notes » : langue (français, anglais, bilingue), « Toute l'UE (un PV par matière) » ou « Cette matière » ; puis `POST /editions` `{ type: 'RESULTATS_MATIERE', parametres: { sessionId, matiereId \| ueId }, langue, definitif: false }` | PDF provisoire (filigrane « PROVISOIRE ») ; l'édition définitive se fait dans É-17 |
| Exporter Excel | F-44 E | — | `GET /sessions/{id}/resultats/export.xlsx?matiere=` | fichier |

Enseignant : la liste « Matière » ne contient que ses matières (renvoyées par le serveur) ; une adresse avec une autre matière affiche « Accès refusé ».

## 4. Critères d'acceptation et tests

| Identifiant | Critère | Niveau | Titre du test |
|---|---|---|---|
| CA-E14-01 | TD, examen, note finale exactement égaux à la réponse du serveur | Unitaire | « É-14 critère 1 — aucun recalcul » |
| CA-E14-03 | Enseignant : seulement ses matières | Unitaire + fonctionnel | « É-14 critère 3 — matières de l'enseignant » |
| CA-E14-04 | L'impression demande RESULTATS_MATIERE avec session, matière, langue | Unitaire | « É-14 critère 4 — paramètres d'impression » |
| CA-E14-07 | Conformité à la disposition de V32 (filtres, cartes, légende, badges) | Fonctionnel (comparaison visuelle) | « É-14 critère 7 — maquette V32 » |
| CA-E14-08 | « Par UE » et « Semestre » désactivés avec la raison en phase 1 | Unitaire | « É-14 critère 8 — vues de la phase 2 » |
| CA-E14-09 | Note sous le seuil : rouge et badge « NV » | Unitaire | « É-14 critère 9 — non validé » |

Les critères 2, 5 (tranches sur le PDF, vérifiées par la fiche d'édition G1) et 6 (compensation) relèvent de l'édition ou de la phase 2.
