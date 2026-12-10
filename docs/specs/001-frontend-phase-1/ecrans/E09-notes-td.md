# Fiche É-09 — Grille de saisie des notes de travaux dirigés

| Rubrique | Valeur |
|---|---|
| Route | `/evaluations/td?annee=&formation=&ue=&matiere=:id&manquantes=0\|1` |
| Profils et droits | Opérateur de saisie des en-têtes (Écriture) ; enseignant (Écriture sur ses matières seulement si `saisieTdParEnseignant` vaut vrai — faux depuis le retour de la Faculté, question Q13 — sinon Lecture) ; responsable des examens (Validation et Lecture). Opérateur de saisie des notes : aucun accès |
| Fonctions | F-16, F-17, F-18, F-19 |
| Règles | RG-01 (bornes et mode des travaux dirigés), RG-07 (les notes de travaux dirigés sont nominatives, hors anonymat), RG-40 (responsable et chargés de travaux dirigés) |
| Source | Dossier de conception 0.36, Livre 5, É-09 (pages 150 à 153) |
| Maquettes | `maquettes/E09-V27-notes-td.png`, `maquettes/E09-V27b-notes-td-controle-continu-seul.png` |
| Document produit | NOTES_TD |
| Tâches | T295 à T324 |

## 1. Objectif

Saisir ou importer les notes de travaux dirigés d'une matière, puis les faire valider.

## 2. Interface — mode « Présence + contrôle continu » (maquette V27)

| Ordre | Élément | Détail exact |
|---|---|---|
| 1 | Fil d'Ariane | « Accueil / Notes de TD / MAE1406 Macroéconomie » |
| 2 | Sélecteur de contexte | composant V45 (fiche CC), au-dessus du titre quand aucune matière n'est choisie ; replié en fil d'Ariane du contexte une fois la matière choisie |
| 3 | Titre | « Notes de TD – MAE1406 Macroéconomie – Licence 1 – Semestre 1 » |
| 4 | `BandeauContexte` (fiche) | « Année 2026-2027 · Semestre 1 · Licence 1 Tronc commun · UE APE1402 · Responsable : Dr. Mbarga J. · Chargés de TD : M. Eyenga L. » ; statut à droite : « En saisie » ou « Validée par M. Ndongo le 20/12/2026 » |
| 5 | Barre d'actions | « Importer depuis Excel » (contour, icône fichier ; F-17) ; « Enregistrer » (contour vert, icône disquette ; force l'enregistrement immédiat des lignes en attente) ; « Valider les notes de TD » (plein, icône coche ; F-18 V) ; « Imprimer » (contour, icône imprimante ; F-19 ; demandé par la fiche, placé après « Enregistrer ») |
| 6 | Bandeau de compteurs (carte) | icône + « 302 étudiants · 287 notés · 15 sans note » (gras) ; à droite, aide grise « Saisie au clavier : Entrée ou Tab pour passer à la cellule suivante · Barème /8 + /12 = /20 » ; case « Afficher seulement les manquants » (fiche) |
| 7 | `GrilleSaisie` (`data-testid="grille-notes-td"`) | colonnes : Matricule (vert, gras), Noms et prénoms, Présence et participation /8 (champ centré), Contrôle continu /12 (champ centré), Total /20 (lecture, aligné à droite, « 16,50 / 20 » ou « — »), État de la ligne (badge) |

États de ligne (badge, colonne « État de la ligne ») :

| État | Badge | Condition |
|---|---|---|
| Enregistrée | vert contour « Enregistrée » | dernière écriture réussie |
| En cours de saisie | vert pâle « En cours de saisie » ; champ actif encadré vert foncé | frappe en cours ou enregistrement en attente |
| Hors barème | rouge « Hors barème » ; ligne sur fond `danger` pâle ; champ encadré rouge ; message rouge sous le champ « Note hors barème (max 12,00) » | valeur hors des bornes |
| Sans note | or « Sans note » ; champs vides grisés « 0,00 » en texte indicatif | aucune valeur |
| Erreur d'enregistrement | rouge « Erreur — réessayer » cliquable | échec de l'appel |
| Validée | vert plein « Validée » | matière validée |

Le total sur 20 vient de la réponse du serveur après enregistrement (champ `total`). Pendant la frappe, il reste à sa dernière valeur connue.

## 3. Interface — mode « Contrôle continu seul » (maquette V27b)

Différences avec V27 :

- Titre suivi du badge vert contour « Contrôle continu seul (/20) ».
- Aide à droite du bandeau : « Matière « contrôle continu seul » : une seule colonne notée sur 20 · Entrée ou Tab pour avancer ».
- Colonnes : Matricule, Noms et prénoms, Contrôle continu /20, État de la ligne. Pas de colonne présence ni total.
- Message d'erreur : « Note hors barème (max 20,00) ».

## 4. Champs et validations

| Champ | Bornes | Format | Message |
|---|---|---|---|
| Présence et participation | 0 à `presenceMax` du jeu de règles (8) | décimal, virgule ou point, 2 décimales au plus | « Maximum 8. » (message court du critère 1) affiché sous la cellule comme « Note hors barème (max 8,00) » |
| Contrôle continu | 0 à `controleContinuMax` (12), ou 0 à 20 en mode contrôle continu seul | idem | « Note hors barème (max 12,00) » |
| Valeur non numérique | — | — | « Saisissez un nombre (exemple : 7,5). » |
| Plus de 2 décimales | — | — | « Deux décimales au plus. » |

Cellule vide = non saisie (aucune valeur envoyée), différente de 0. Une ligne n'est envoyée que si toutes ses cellules saisies sont valides.

## 5. Clavier

Comportements G-01 à G-11 de `GrilleSaisie` (fiche CC). En particulier : Entrée → même colonne, ligne suivante ; Tab → cellule suivante (présence puis contrôle continu puis ligne suivante) ; 50 lignes saisies sans souris.

## 6. Actions

| Action | Droit | Condition | Raison si désactivée | Appel | Effet | Invalide |
|---|---|---|---|---|---|---|
| Saisir | F-16 E | matière non validée | « Notes validées : les corrections passent par le responsable des examens. » | `PUT /matieres/{id}/notes-td/{inscriptionId}` `{ presence, controleContinu, version }` | version 1 ; badge « Enregistrée » | `['notes-td', matiereId]` |
| Corriger | F-16 E | note existante, matière non validée | idem | même appel avec `motif` ; fenêtre md `ChampMotif` exigée à partir de la version 2 | nouvelle version | idem |
| Historique d'une ligne | Lecture | note existante | — | `GET /matieres/{id}/notes-td/{inscriptionId}/versions` | fenêtre md : version, valeurs, auteur, date, motif ; ouverte au survol long de l'icône d'historique ou par Maj+H sur la ligne | — |
| Importer depuis Excel | F-17 E | matière non validée | idem | assistant É-05 type NOTES_TD pré-filtré | — | `['notes-td', matiereId]` |
| Valider les notes de TD | F-18 V | toutes les notes saisies et aucune ligne en erreur | « 15 notes manquantes. » | `ConfirmationSensible` (« Valider les 302 notes de TD de MAE1406 ? Elles ne pourront plus être modifiées que par le responsable des examens. ») puis `POST /matieres/{id}/notes-td/valider` | statut « Validée par … le … » ; grille en lecture seule sauf pour le responsable des examens | `['notes-td', matiereId]`, `['tableau-de-bord']` |
| Corriger après validation | F-18 V (responsable des examens seul) | session de la matière avant Anonymat levé | « Session au-delà de la levée d'anonymat. » | même appel `PUT` avec `motif` | nouvelle version ; la matière reste validée | idem |
| Imprimer | F-19 E | — | — | `POST /editions` `{ type: 'NOTES_TD', parametres: { matiereId } }` | PDF | — |

Matière sans travaux dirigés (`avecTd` faux) : page `EtatVide` « Cette matière n'a pas de TD. » ; aucune grille.

## 7. Données

| Clé | Route |
|---|---|
| `['notes-td', matiereId]` | `GET /matieres/{id}/notes-td` : contexte (matière, mode, bornes, responsable, chargés, statut de validation), lignes (inscription, matricule, noms et prénoms, presence, controleContinu, total, version, etat) |

## 8. Critères d'acceptation et tests

| Identifiant | Critère | Niveau | Titre du test |
|---|---|---|---|
| CA-E09-01 | 8,5 en présence : cellule en erreur, message, aucun appel d'écriture | Unitaire | « É-09 critère 1 — borne de la présence » |
| CA-E09-02 | Entrée : ligne suivante, même colonne ; 50 lignes sans souris | Fonctionnel `@phase1` | « É-09 critère 2 — saisie au clavier » |
| CA-E09-03 | Corriger crée la version 2 avec motif ; historique consultable | Unitaire + fonctionnel | « É-09 critère 3 — correction et historique » |
| CA-E09-04 | « Valider » désactivé tant qu'il manque des notes, avec la raison | Unitaire | « É-09 critère 4 — validation bloquée » |
| CA-E09-05 | Enseignant sans droit d'écriture : grille en lecture seule | Unitaire | « É-09 critère 5 — lecture seule de l'enseignant » |
| CA-E09-06 | Mode contrôle continu seul : pas de colonne présence ; 13,5 → 13,50 | Unitaire | « É-09 critère 6 — contrôle continu seul » |
| CA-E09-07 | Conformité à V27 et V27b (colonnes, badges d'état, message sous la cellule) | Fonctionnel (comparaison visuelle) | « É-09 critère 7 — maquettes V27 et V27b » |
| CA-E09-08 | Opérateur de saisie des notes : « Accès refusé » | Unitaire | « É-09 critère 8 — accès refusé » |
| CA-E09-09 | Matière sans travaux dirigés : message, pas de grille | Unitaire | « É-09 critère 9 — matière sans TD » |
