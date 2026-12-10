# Fiche É-11 — Grille de saisie des notes par anonymat

| Rubrique | Valeur |
|---|---|
| Route | `/sessions/:sessionId/epreuves/:epreuveId/notes?sansNote=0\|1&aller=<numero>` |
| Profils et droits | Opérateur de saisie des notes (Écriture) ; responsable des examens (Lecture, par É-12) ; opérateur de saisie des en-têtes : aucun accès |
| Fonctions | F-23, F-24 |
| Règles | RG-07 (anonymat), RG-31 (pointage) |
| Source | Dossier de conception 0.36, Livre 5, É-11 (pages 155 à 158) |
| Maquettes | `maquettes/E11-V29-notes-anonymat.png` (français), `maquettes/E11-V42-notes-anonymat-anglais.png` (anglais) |
| Document produit | LISTE_NOTES_ANONYMAT |
| Tâches | T360 à T389 |

## 1. Objectif

Saisir vite et sans erreur les notes d'examen, **sans jamais voir l'identité des étudiants**.

## 2. Interface (maquette V29)

| Ordre | Élément | Détail exact |
|---|---|---|
| 1 | En-tête de l'application | nom de l'opérateur (« Mme Kamga », « Opérateur de saisie ») |
| 2 | Fil d'Ariane | « Accueil / Sessions d'examen / Saisie des notes par anonymat » |
| 3 | Titre et boutons | « Saisie des notes d'examen » ; à droite « Imprimer » (contour) et « Exporter Excel » (contour ; export numéro + note + présence seulement) |
| 4 | `BandeauContexte` (carte) | icône + « Microéconomie I – UE ECO101 – Licence 1 Tronc commun – Semestre 1 – Session normale » ; à droite `BadgeEtatSession` « Saisie » |
| 5 | Carte des compteurs | à gauche « 128 copies · 91 notées · 37 sans note » ; à droite interrupteur « Sans note uniquement » puis champ « Aller au n° » (texte indicatif « ex. AN-0108 ») |
| 6 | `GrilleSaisie` (`data-testid="grille-notes-anonymat"`) | trois colonnes : N° d'anonymat (« AN-0001 », lecture, tri croissant), Note /20 (champ), Présence (liste « Présent » / « Absent ») ; ligne en erreur sur fond `danger` pâle et champ encadré rouge ; ligne « Absent » : champ de note grisé « — » non modifiable |
| 7 | Pied fixe en bas de la grille | à gauche, pastille d'erreur rouge « AN-0004 : La note doit être comprise entre 0 et 20 » (dernière erreur, cliquable pour aller à la ligne) ; à droite « Enregistré à 14:32 » (indicateur global) et bouton plein « Imprimer la liste de contrôle » (icône imprimante ; F-24) |

Version anglaise (V42) : mêmes éléments, libellés du catalogue anglais.

**Aucun nom, aucun matricule, nulle part** : ni dans la page, ni dans les infobulles, ni dans les messages, ni dans le cache du navigateur (la réponse du serveur ne les contient pas ; le schéma Zod `CopieAnonyme` les interdit avec `.strict()`).

## 3. Champs et validations

| Champ | Règle | Message |
|---|---|---|
| Note | décimal de 0 à 20, 2 décimales au plus, virgule ou point ; vide = non saisie | « La note doit être comprise entre 0 et 20. » ; « Deux décimales au plus. » |
| Présence | « Présent » par défaut ; « Absent » vide la note et la désactive ; revenir à « Présent » rend la note à saisir | — |
| Double saisie de contrôle | option de l'écran (interrupteur « Double saisie des notes < 10 ou ≥ 18 », coché par défaut, dans le menu « … » de la carte des compteurs) : une note inférieure à 10 ou supérieure ou égale à 18 doit être tapée deux fois ; après la première frappe et Entrée, le champ se vide et affiche « Confirmez la note » ; si la seconde diffère : « Les deux saisies diffèrent. » et la cellule reste en erreur | « Les deux saisies diffèrent. » |

## 4. Actions

| Action | Droit | Condition | Appel | Effet |
|---|---|---|---|---|
| Saisir | F-23 E | session Saisie, pas de note | `PUT /copies/{id}/note` `{ note, absent, version }` | version 1 |
| Corriger | F-23 E | session Saisie, note existante, épreuve non contrôlée | même appel avec `motif` (fenêtre md `ChampMotif`) | nouvelle version |
| Aller au n° | — | — | aucun | défilement et focus sur la ligne |
| Sans note uniquement | — | — | aucun (filtre local) | n'affiche que les copies sans note ni absence |
| Imprimer la liste de contrôle | F-24 E | — | `POST /editions` `{ type: 'LISTE_NOTES_ANONYMAT', parametres: { epreuveId } }` | PDF numéro + note |

Épreuve contrôlée ou session au-delà de Saisie : grille en lecture seule et bandeau « La saisie est close. Les corrections passent par le responsable des examens. ».

## 5. Données

| Clé | Route | Forme |
|---|---|---|
| `['epreuves', epreuveId, 'notes']` | `GET /epreuves/{id}/copies?vue=notes` | `{ contexte: { matiere, ue, niveau, filiere, session, semestre, etatSession, notesValidees }, compteurs: { copies, notees, sansNote }, copies: CopieAnonyme[] }` avec `CopieAnonyme = { id, numeroAnonymat, note: string \| null, absent, version }` |

## 6. Critères d'acceptation et tests

| Identifiant | Critère | Niveau | Titre du test |
|---|---|---|---|
| CA-E11-01 | Aucun champ d'identité dans la réponse (schéma strict) ; aucun matricule du jeu de démonstration dans le rendu | Unitaire (schéma) + fonctionnel (recherche de motifs de matricule dans le DOM) | « É-11 critère 1 — aucune identité » |
| CA-E11-02 | 21 : « La note doit être comprise entre 0 et 20. » | Unitaire | « É-11 critère 2 — borne » |
| CA-E11-03 | « Absent » coché : note vidée et non modifiable ; décoché : note à saisir | Unitaire | « É-11 critère 3 — absence » |
| CA-E11-04 | Double saisie 7,5 puis 7 : « Les deux saisies diffèrent. » | Unitaire | « É-11 critère 4 — double saisie » |
| CA-E11-05 | 100 notes au clavier sans souris ; « Enregistré à hh:mm » visible | Fonctionnel `@fumee @phase1` | « É-11 critère 5 — saisie au clavier » |
| CA-E11-06 | Opérateur de saisie des en-têtes : « Accès refusé », même par l'adresse | Unitaire + fonctionnel | « É-11 critère 6 — accès refusé » |
| CA-E11-07 | Épreuve contrôlée : lecture seule et message | Unitaire | « É-11 critère 7 — saisie close » |
| CA-E11-08 | Conformité à V29 et V42 | Fonctionnel (comparaison visuelle) | « É-11 critère 8 — maquettes V29 et V42 » |
| CA-E11-09 | « Aller au n° » place le focus sur la bonne ligne | Unitaire | « É-11 critère 9 — aller au numéro » |
