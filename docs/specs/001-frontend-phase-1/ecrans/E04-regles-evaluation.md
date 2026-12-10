# Fiche É-04 — Règles d'évaluation de l'année

| Rubrique | Valeur |
|---|---|
| Route | `/parametrage/regles?annee=` ; historique en fenêtre `?historique=1` ; comparaison `?comparer=<v1>,<v2>` |
| Profils et droits | Gestionnaire de scolarité (Écriture) ; responsable des examens (Validation) ; secrétaire du jury et responsable de la faculté (Lecture) |
| Fonctions | F-05 |
| Règles | RG-01 (bornes des travaux dirigés), RG-03 (arrondi), RG-05 et RG-06 (seuils, compensation), RG-08 et RG-09 (droits), RG-11 (rattrapage), RG-27 (barème des lettres), RG-28 (tranches statistiques) |
| Source | Dossier de conception 0.36, Livre 5, É-04 (pages 137 à 139) |
| Maquette | `maquettes/E04-V09-regles.png` |
| Tâches | T180 à T204 |

## 1. Objectif

Consulter et faire évoluer le jeu de règles de l'année, par versions : brouillon, soumission, validation.

## 2. Interface (maquette V09)

### 2.1 En-tête

| Ordre | Élément | Détail exact |
|---|---|---|
| 1 | Fil d'Ariane | « Accueil / Paramétrage / Règles d'évaluation 2026-2027 » |
| 2 | Titre | « Règles d'évaluation 2026-2027 » + badge de statut à droite du titre : « Brouillon » (`warning`), « En attente de validation » (`warning`), « En vigueur » (`primary-container`), « Figée » (neutre, icône cadenas) |
| 3 | Boutons à droite | « Enregistrer le brouillon » (contour ; gestionnaire de scolarité) ; « Soumettre pour validation » (plein vert ; gestionnaire de scolarité) ; « Valider » (plein vert foncé ; responsable des examens) |

Disposition : colonne gauche (environ 65 %) avec les sections numérotées, colonne droite (environ 35 %) avec « Tester une règle » puis « Historique des versions ».

### 2.2 Sections du formulaire (cartes repliables, chevron à gauche, résumé à droite de l'en-tête)

| N° | Titre | Résumé dans l'en-tête replié | Champs (libellé exact) | Badge « À confirmer » |
|---|---|---|---|---|
| 1 | Notes de TD | « Présence /8 · CC /12 » | « Présence (sur) » (entier, 8) ; « Contrôle continu (sur) » (entier, 12) ; « Total note de TD » (lecture, fond gris, « 20 / 20 ») | Non |
| 2 | Arrondi | « 2 décimales » | « Précision » (liste : « 0 décimale », « 1 décimale (ex. 12,5) », « 2 décimales (ex. 12,45) ») ; « Règle d'arrondi » (liste : « Arrondi mathématique standard », autres valeurs du schéma) | Non |
| 3 | Seuils de validation | — | « Validation matière (/20) » (10) ; « Validation UE (/20) » (10) ; « Compensation » (liste : « Oui (moyenne UE ≥ 10) », « Non ») | Oui, sur la section et sur « Compensation » |
| 4 | Absence | — | « Traitement de l'absence à l'examen » (liste : « Note 00,00 / 20 · Mention « Absent » », autres valeurs) | Oui |
| 5 | Rattrapage | — | « Conservation de la note de TD » (liste : « Conserver le TD si favorable », autres valeurs) | Oui |
| 6 | Droits universitaires | « 25 000 FCFA / 50 000 FCFA » | « 1er semestre (FCFA) » (25 000) ; « 2nd semestre (FCFA) » (50 000) ; « Quitus requis » (liste : « Bloquer la publication », autres) | Oui, sur « Quitus requis » |
| 7 | Barème des lettres | « 6 tranches (A à F) » | Tableau éditable : Lettre, Tranche (/20), Mention ; lignes A 16,00–20,00 Très Bien ; B 14,00–15,99 Bien ; C 12,00–13,99 Assez Bien ; D 10,00–11,99 Passable ; E 07,00–09,99 Rattrapage ; F 00,00–06,99 Ajourné | Non |
| 8 | Tranches statistiques | « [0–5[, [5–8[, [8–10[, [10–12[, [12–14[, [14–16[, [16–20] » | Liste des bornes | Non |
| 9 | Délai des requêtes | « 7 jours ouvrables » | « Délai (jours) » | Oui |

Sections 1 et 2 dépliées par défaut, les autres dépliées aussi dans la maquette jusqu'à la 7 ; 8 et 9 repliées. Le paramètre « Saisie des travaux dirigés par les enseignants » (`saisieTdParEnseignant`, faux) apparaît dans la section 1, sous le total, comme interrupteur.

Le badge « À confirmer » porte l'identifiant de la question entre parenthèses quand le serveur le renvoie (« À confirmer (Q24) ») ; sinon « À confirmer ». La liste des paramètres provisoires vient du serveur (`parametre.provisoire`, `parametre.question`).

Les valeurs permises de chaque liste viennent du schéma du jeu de règles (`GET /jeux-regles/schema`, voir `contrats-api.md`).

### 2.3 Colonne droite — « Tester une règle »

| Ordre | Élément | Détail |
|---|---|---|
| 1 | En-tête | « Tester une règle » + badge contour « Simulateur » |
| 2 | Champ | « Matière » : liste avec recherche, option « ECO3155 – Recherche opérationnelle (70 % EE / 30 % TD) » |
| 3 | Champs | « Note TD (/20) » et « Examen (/20) » ; pour une matière en mode « Présence + contrôle continu », le champ « Note TD » est remplacé par deux champs « Présence (/8) » et « Contrôle continu (/12) » (fiche, critère 2) |
| 4 | Résultat | encart vert pâle : à gauche « Note finale » et « 11,75 / 20 » (24 pixels, gras) ; à droite « Décision » et badge « Validée · D » |

Appel `POST /jeux-regles/tester` (route proposée) avec les valeurs du formulaire en cours (non enregistrées) ; réponse `{ noteFinale, decision, lettre }`. L'interface n'effectue aucun calcul (constitution, article 2). Appel déclenché 400 millisecondes après la dernière frappe.

### 2.4 Colonne droite — « Historique des versions »

Carte : tableau Version (« v2026.1 »), Date (« 02/12/2026 »), Statut (badge). Clic sur une ligne : fenêtre lg avec auteur, validé par, et bouton « Comparer » (choix de deux versions, tableau paramètre / valeur A / valeur B, lignes différentes surlignées or).

## 3. Champs et validations (schéma Zod `JeuReglesEntree`)

| Paramètre | Contrôle | Message |
|---|---|---|
| `presenceMax` + `controleContinuMax` | entiers supérieurs à 0 ; somme = 20 | « La présence et le contrôle continu doivent totaliser 20. » |
| `arrondi.decimales` | 0, 1 ou 2 | — |
| Seuils | décimaux dans [0 ; 20] | « Le seuil doit être compris entre 0 et 20. » |
| Droits semestre 1 et 2 | entiers positifs ou nuls ; semestre 2 supérieur ou égal au semestre 1 si cumul | « Les droits du second semestre ne peuvent pas être inférieurs à ceux du premier. » |
| Barème des lettres | tranches contiguës, sans chevauchement, couvrant 0 à 20 | « Les tranches du barème doivent couvrir 0 à 20 sans chevauchement. » |
| Délai des requêtes | entier de 1 à 60 | « Le délai doit être compris entre 1 et 60 jours. » |

## 4. Actions

| Action | Profil (droit) | Condition d'activation | Raison si désactivée | Appel | Effet | Invalide |
|---|---|---|---|---|---|---|
| Enregistrer le brouillon | F-05 E | formulaire modifié et valide | « Aucune modification. » | `POST /jeux-regles` (nouvelle version brouillon) ou `PATCH /jeux-regles/{id}` | notification « Brouillon enregistré. » | `['jeux-regles', anneeId]` |
| Soumettre pour validation | F-05 E | version brouillon enregistrée | « Enregistrez d'abord le brouillon. » | `POST /jeux-regles/{id}/soumettre` | statut « En attente de validation » | idem |
| Valider | F-05 V | statut « En attente de validation » | « Aucune version en attente de validation. » | `POST /jeux-regles/{id}/valider` ; si le jeu en vigueur est figé, `ConfirmationSensible` : « Les calculs déjà enregistrés gardent l'ancienne version ; les prochains utiliseront la nouvelle. » (case « J'ai compris ») | statut « En vigueur » ; ancienne version dans l'historique | idem, `['tableau-de-bord']` |
| Tester | tous | matière choisie et valeurs saisies | — | `POST /jeux-regles/tester` | résultat affiché | — |

Responsable des examens : tous les champs en lecture (il valide, il ne modifie pas). Gestionnaire de scolarité : pas de bouton « Valider ». Lecture seule pour les autres profils.

## 5. Critères d'acceptation et tests

| Identifiant | Critère | Niveau | Titre du test |
|---|---|---|---|
| CA-E04-01 | Seuil hors de [0 ; 20] : « Le seuil doit être compris entre 0 et 20. » | Unitaire | « É-04 critère 1 — borne des seuils » |
| CA-E04-02 | Tester : travaux dirigés 6/8 et 9/12, examen 10 → « 11,50 » et « Validé » | Unitaire (réponse simulée) + fonctionnel sur le vrai serveur | « É-04 critère 2 — simulateur » |
| CA-E04-03 | Valider une nouvelle version alors que des notes existent : confirmation affichée, ancienne version visible dans l'historique | Unitaire | « É-04 critère 3 — nouvelle version » |
| CA-E04-04 | Le gestionnaire de scolarité ne peut pas valider ; le responsable des examens ne peut pas modifier | Unitaire | « É-04 critère 4 — séparation des rôles » |
| CA-E04-05 | Conformité à V09 : neuf sections numérotées, libellés, badges « À confirmer », colonne droite | Fonctionnel (comparaison visuelle) | « É-04 critère 5 — maquette V09 » |
| CA-E04-06 | Barème des lettres incohérent refusé | Unitaire | « É-04 critère 6 — barème » |
