# Fiche É-13 — Suivi de session

| Rubrique | Valeur |
|---|---|
| Routes | liste `/sessions?annee=` (point d'entrée de « Sessions et jury ») ; suivi `/sessions/:sessionId` ; ouverture du calcul `?calculer=1` |
| Profils et droits | Responsable des examens (Écriture) ; opérateurs de saisie (Lecture de la complétude) ; responsable de la faculté (Lecture) |
| Fonctions | F-27, F-28 en phase 1 ; F-31, F-32 (rattrapage), F-40 (publication) en phase 2 |
| Source | Dossier de conception 0.36, Livre 5, É-13 (pages 159 à 161) ; Livre 1 § 7 (cycle de vie des sessions) |
| Maquette | `maquettes/E13-V31-suivi-session.png` |
| Tâches | T415 à T439 |

## 1. Objectif

Piloter une session de bout en bout et lancer le calcul.

## 2. Liste des sessions `/sessions`

Non dessinée ; `TableauListe` reprenant le tableau « Sessions 2026-2027 » du tableau de bord (Semestre, Type, État, Progression, Action). Bouton « + Ouvrir une session » (responsable des examens) : fenêtre md (semestre, type « Session normale » ; « Rattrapage » en phase 2) → `POST /sessions`.

## 3. Interface du suivi (maquette V31)

### 3.1 En-tête

| Élément | Détail exact |
|---|---|
| Fil d'Ariane | « Accueil / Sessions d'examen / Session normale – S1 » |
| Titre | « Session normale – Semestre 1 – 2026-2027 » |
| Boutons à droite | « Éditer le PV provisoire » (plein, icône document), « Publier » (contour, icône globe), « Verrouiller » (contour rouge, icône cadenas). **Phase 1** : ces trois actions appartiennent à la phase 2 ; elles sont affichées désactivées avec la raison « Disponible en phase 2 » (règle 1 : action affichée désactivée plutôt que cachée), pour rester fidèle à la maquette |

### 3.2 Frise des états (carte pleine largeur)

Neuf cases de même largeur, dans l'ordre : « 1. Ouverte », « 2. Saisie », « 3. Contrôlée », « 4. Anonymat levé », « 5. Calculée », « 6. PV provisoire », « 7. Délibérée », « 8. Publiée », « 9. Verrouillée ».

| Type de case | Rendu |
|---|---|
| Passée | fond vert très pâle, bordure fine ; titre ; date (« 10/01/2027 ») ; auteur (« M. Ndongo ») |
| Courante | fond vert forêt plein, texte blanc ; titre ; « État courant » ; date |
| À venir | fond gris clair ; titre ; « À venir » |

Les dates et auteurs viennent de `session.transitions[]`.

### 3.3 Carte « Complétude » (gauche, environ 60 %)

En-tête « Complétude » ; à droite « 5 épreuves affichées · 99,6 % saisies ». Colonnes : Épreuve (code – intitulé en vert, dessous « Licence 1 · SEG »), TD (« 302 / 302 »), Examen (« 294 / 294 » ; en or si incomplet « 284 / 289 »), Anonymat (« Levé », « En cours », « — »), Complétude (badge vert « 100 % » ou badge or « 98 % · 5 manquantes »). Clic sur une ligne : É-12 avec l'épreuve ouverte.

### 3.4 Carte « Calcul » (droite)

| Élément | Détail exact |
|---|---|
| En-tête | « Calcul » ; à droite « Dernière exécution : 20/01/2027 à 14:32 » |
| Encart des anomalies | fond `warning` : « ⚠ Anomalies détectées : 5 notes manquantes » puis le détail « CPT1404 – Comptabilité générale I (5 copies sans note d'examen). » ; chaque anomalie avec un lien vers l'écran de correction (NOTE_MANQUANTE → É-11 ou É-09 ; HORS_BAREME → É-11 ; REGLE_NON_DEFINIE en orange non bloquant : « Capitalisation et passage en attente de la décision de la FSEG (Q7). ») |
| Bouton | « Calculer les résultats » (plein, pleine largeur, icône calculatrice) |
| Détail de la dernière exécution (fiche) | ligne repliable « Détails » : auteur, version des règles, empreinte (12 premiers caractères, copiable) |

### 3.5 Carte « Rattrapage » (droite, sous « Calcul »)

En-tête « Rattrapage » + badge « 87 étudiants, 14 matières » ; texte « Les étudiants ajournés ou ayant des matières non validées à l'issue du calcul sont automatiquement inscrits en session de rattrapage. » ; bouton contour « ⊕ Créer la session de rattrapage ». **Phase 2** : carte affichée, bouton désactivé (« Disponible en phase 2 »).

### 3.6 Synthèse après calcul (fiche, sous la complétude)

Carte « Synthèse par matière » : Matière, Validés, Non validés, Absents, Taux de réussite (« 68 % ») ; lien « Voir les résultats » vers É-14.

## 4. Actions de la phase 1

| Action | Droit | Condition | Raison si désactivée | Appel | Effet |
|---|---|---|---|---|---|
| Calculer les résultats | F-27 E | session Anonymat levé ou Calculée | « Le calcul est possible après la levée d'anonymat. » | session Calculée : `ConfirmationSensible` « Recalculer ? Les résultats actuels seront remplacés ; l'exécution précédente reste consultable. » ; puis `POST /sessions/{id}/calculer` (tâche différée, suivie par `GET /taches/{id}`) | réponse 200 avec anomalies : bloquantes → bandeau erreur « Calcul impossible : 5 notes manquantes. » + liste, rien n'est marqué calculé ; sans anomalie bloquante → session Calculée, synthèse affichée |
| Ouvrir l'épreuve | Lecture | — | — | navigation | — |

Invalidations : `['sessions', id]`, `['sessions', id, 'resultats']`, `['tableau-de-bord']`.

## 5. Critères d'acceptation et tests

| Identifiant | Critère | Niveau | Titre du test |
|---|---|---|---|
| CA-E13-01 | Jeu de recette complet : calcul sans anomalie bloquante ; résultats conformes aux exemples E1 à E9 du cahier | Fonctionnel sur le vrai serveur `@phase1` | « É-13 critère 1 — calcul conforme » |
| CA-E13-02 | Une note manquante : anomalie renvoyée, message et liste, rien de calculé | Unitaire | « É-13 critère 2 — anomalie bloquante » |
| CA-E13-03 | Chaque transition dans la frise avec date et auteur | Unitaire | « É-13 critère 3 — frise » |
| CA-E13-05 | Recalcul : confirmation puis nouvelle exécution affichée | Unitaire | « É-13 critère 5 — recalcul » |
| CA-E13-06 | Conformité à V31 (frise de 9 états, cartes Complétude, Calcul, Rattrapage) | Fonctionnel (comparaison visuelle) | « É-13 critère 6 — maquette V31 » |
| CA-E13-07 | Actions de la phase 2 affichées désactivées avec la raison | Unitaire | « É-13 critère 7 — actions de la phase 2 » |
| CA-E13-08 | REGLE_NON_DEFINIE en orange, non bloquante | Unitaire | « É-13 critère 8 — anomalie non bloquante » |

Le critère 4 (rattrapage) relève de la phase 2.
