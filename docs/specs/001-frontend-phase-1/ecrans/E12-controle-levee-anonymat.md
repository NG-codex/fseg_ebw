# Fiche É-12 — Contrôle et levée d'anonymat

| Rubrique | Valeur |
|---|---|
| Route | `/sessions/:sessionId/controle` ; détail d'une épreuve `?epreuve=<id>` |
| Profils et droits | Responsable des examens (Validation et Écriture) ; opérateurs de saisie (Écriture du pointage F-25 sur leur partie) |
| Fonctions | F-25, F-26 |
| Règles | RG-31 (double pointage : associations et notes contre la fiche de report) ; machine à états des sessions (Livre 1 § 7) |
| Source | Dossier de conception 0.36, Livre 5, É-12 (pages 157 à 159) |
| Maquette | `maquettes/E12-V30-controle-levee.png` |
| Tâches | T390 à T414 |

## 1. Objectif

Vérifier les notes de chaque épreuve, faire corriger, puis lever l'anonymat.

## 2. Interface (maquette V30)

| Ordre | Élément | Détail exact |
|---|---|---|
| 1 | Fil d'Ariane | « Accueil / Sessions d'examen / Contrôle et levée d'anonymat » |
| 2 | Titre | « Contrôle et levée d'anonymat – Session normale S1 » ; à droite texte secondaire « 6 épreuves · 3 prêtes · 3 en attente de pointage » |
| 3 | Tableau des épreuves | colonnes, dans cet ordre : Matière (code et intitulé en vert gras, dessous « Licence 1 · SEG » en gris), Copies, Notées, Absentes, Associations pointées (icône coche verte + date « 18/01/2027 » et dessous l'auteur « M. Ndongo » ; ou cercle vide + « À pointer » or et « — »), Notes pointées contre la fiche de report (coche + « Fiche FR-2027-014 » et « Pointée » ; ou cercle vide + « En attente » et « Réf. fiche requise »), État (badge « Prête » vert contour ou « Incomplet » or), Action (bouton contour « Imprimer la liste anonymat + note ») |
| 4 | Pied de carte | à gauche bandeau avertissement « ⚠ 3 épreuves n'ont pas leurs deux pointages. » ; à droite bouton « 🔒 Lever l'anonymat » (vert pâle tant qu'il est désactivé, plein vert quand il est actif) |

Compléments de la fiche (non dessinés dans V30) :

- Colonne « Anomalies » (nombre, rouge si supérieur à 0) entre « Absentes » et « Associations pointées ».
- Statut d'épreuve en plus de l'état de pointage : « En saisie », « Contrôlée », « Anonymat levé », affiché en sous-ligne du badge d'état.
- Clic sur une ligne : `FenetreDetail` lg de l'épreuve (section 3).

## 3. Fenêtre de détail d'une épreuve (`?epreuve=<id>`)

| Bloc | Contenu |
|---|---|
| Anomalies | liste : « Anonymat AN-0006 sans note », « Copie AN-0123 d'un étudiant non autorisé », « Note AN-0045 corrigée 2 fois » (lien vers l'historique) |
| Liste des copies | tableau : N° d'anonymat, Note, Absent, Versions (nombre ; clic → historique : version, note, auteur, date, motif) |
| Double contrôle | case « Associations pointées » (date, auteur) ; bouton « Imprimer la liste anonymat + note » ; champ « Référence de la fiche de report de l'enseignant » (texte, « FR-2027-014 ») ; case « Notes pointées contre la fiche de report » (active seulement si la référence est saisie) |
| Pied | « Marquer contrôlée », « Renvoyer en saisie », « Corriger une note », « Fermer » |

## 4. Actions

| Action | Droit | Condition | Raison si désactivée | Appel | Effet |
|---|---|---|---|---|---|
| Associations pointées | F-25 E | toutes les copies saisies | « Des en-têtes restent à saisir. » | `POST /epreuves/{id}/pointage-associations` | date et auteur |
| Notes pointées | F-25 V | référence de fiche saisie, toutes les copies notées ou absentes | « Saisissez la référence de la fiche de report. » | `POST /epreuves/{id}/pointage-notes` `{ referenceFiche }` | « Fiche FR-… · Pointée » |
| Marquer contrôlée | F-25 V | toutes les copies ont une note ou sont absentes | « 5 copies sans note. » | `POST /sessions/{id}/controler` `{ epreuveId }` | épreuve contrôlée ; si toutes le sont, la session passe à Contrôlée (badge) |
| Renvoyer en saisie | F-25 V | épreuve contrôlée, anonymat non levé | « Anonymat déjà levé. » | fenêtre md `ChampMotif` → `POST /sessions/{id}/renvoyer-saisie` `{ epreuveId, motif }` | épreuve en saisie ; session ramenée à Saisie |
| Corriger une note | F-25 V | épreuve contrôlée, anonymat non levé | idem | fenêtre md : numéro, nouvelle note, `ChampMotif` pré-rempli « Écart fiche de report n° FR-2027-014 » si la référence est saisie → `PUT /copies/{id}/note` | nouvelle version |
| Imprimer la liste anonymat + note | F-24 L | — | — | `POST /editions` `{ type: 'LISTE_NOTES_ANONYMAT', parametres: { epreuveId } }` | PDF |
| Lever l'anonymat | F-26 E | toutes les épreuves contrôlées **et** pointées deux fois | liste des épreuves manquantes en infobulle (« MAT2405, FIN3402, CPT1404 ») | `ConfirmationSensible` : texte « Après cette étape, les notes seront rattachées aux étudiants. Toute correction ultérieure sera tracée comme modification après levée d'anonymat. », mot à taper « LEVER », puis `POST /sessions/{id}/lever-anonymat` | session Anonymat levé ; É-11 passe en lecture seule |

Invalidations après chaque action : `['sessions', sessionId, 'controle']`, `['sessions', sessionId]`, `['epreuves', epreuveId, 'notes']`, `['tableau-de-bord']`.

## 5. Critères d'acceptation et tests

| Identifiant | Critère | Niveau | Titre du test |
|---|---|---|---|
| CA-E12-01 | « Lever l'anonymat » désactivé tant qu'une épreuve n'est pas contrôlée, avec la liste | Unitaire | « É-12 critère 1 — levée bloquée » |
| CA-E12-02 | Après la levée : badge « Anonymat levé », É-11 en lecture seule | Fonctionnel `@phase1` | « É-12 critère 2 — après la levée » |
| CA-E12-03 | Toute correction apparaît au journal (ancienne et nouvelle note, auteur, motif) | Fonctionnel sur le vrai serveur | « É-12 critère 3 — correction journalisée » |
| CA-E12-04 | Levée refusée sans les deux pointages, avec la liste | Unitaire | « É-12 critère 4 — double pointage » |
| CA-E12-05 | Motif pré-rempli « Écart fiche de report n° … » | Unitaire | « É-12 critère 5 — motif d'écart » |
| CA-E12-06 | Conformité à V30 (colonnes, états des pointages, bandeau, bouton) | Fonctionnel (comparaison visuelle) | « É-12 critère 6 — maquette V30 » |
| CA-E12-07 | La confirmation exige de taper « LEVER » | Unitaire | « É-12 critère 7 — confirmation forte » |
