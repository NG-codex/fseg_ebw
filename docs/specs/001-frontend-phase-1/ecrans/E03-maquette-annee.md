# Fiche É-03 — Maquette de l'année : formations, unités d'enseignement, matières

| Rubrique | Valeur |
|---|---|
| Route | `/parametrage/maquette` ; vue des années `/parametrage/annees` (sous-rubrique « Années et maquettes ») |
| Profils et droits | Gestionnaire de scolarité (Écriture) ; opérateurs de saisie, responsable des examens, secrétaire du jury, enseignant, responsable de la faculté (Lecture) ; responsable de la faculté (Validation de l'année, F-01 V) |
| Fonctions | F-01, F-02, F-03, F-06 en phase 1 ; F-04 (duplication) en phase 3 |
| Règles | RG-02 (pondérations), RG-05 (crédits), RG-32 (formation = niveau × filière × spécialité), RG-40 (responsable), RG-41 (intitulé anglais, saisi à la main en phase 1) |
| Source | Dossier de conception 0.36, Livre 5, É-03 (pages 133 à 137) |
| Maquettes | `maquettes/E03-V06-annees.png`, `maquettes/E03-V07-V08-maquette-et-matiere.png` |
| Tâches | T140 à T179 |

## 1. Objectif

Définir pour une année les formations, leurs unités d'enseignement par semestre et leurs matières (code, intitulé, crédits, pondérations, mode des travaux dirigés).

## 2. Vue « Années académiques » — `/parametrage/annees` (maquette V06)

| Ordre | Élément | Détail exact |
|---|---|---|
| 1 | Fil d'Ariane | « Accueil › Paramétrage › Années académiques » |
| 2 | Titre et bouton | `h1` « Années académiques » ; à droite bouton plein « + Nouvelle année » (F-01 E) |
| 3 | Carte « Exercices académiques » | en-tête : « Exercices académiques » + compteur gris « 3 années enregistrées » ; à droite « Imprimer » et « Exporter Excel » (contours) |
| 4 | Tableau | colonnes : Année (gras, chiffres tabulaires), Date de début, Date de fin, Statut (badge), Formations (nombre), Inscrits (nombre ou « – »), Actions |
| 5 | Pied de carte | icône bouclier + « Les actions « Valider l'ouverture » et « Clôturer l'année » sont réservées au profil Doyen. » (libellé du profil lu depuis le serveur : « Responsable de la faculté ») |

Statuts et actions par ligne (maquette V06) :

| Statut (badge) | Couleur | Actions visibles |
|---|---|---|
| « En préparation » | `warning` | « Reprendre les maquettes de 2025-2026 » (contour, icône copie ; F-04, **phase 3** : absent en phase 1) ; « Valider l'ouverture » (plein vert, icône coche ; F-01 V, responsable de la faculté) |
| « Ouverte » | `primary-container` | « Clôturer l'année » (contour rouge, icône cadenas ; F-01 V ; actif seulement si toutes les sessions sont verrouillées, sinon `ActionDesactivee` « Toutes les sessions doivent être verrouillées. ») |
| « Clôturée » | neutre | « Consulter » (contour, icône œil) |

Clic sur une ligne ou sur « Consulter » : ouvre `/parametrage/maquette?annee=<id>`.

### 2.1 Fenêtre « Nouvelle année » (`FenetreFormulaire` md, `?nouveau=1`)

| Champ | Type | Obligatoire | Validation | Message |
|---|---|---|---|---|
| Libellé | texte masqué AAAA-AAAA | Oui | deux années consécutives | « Le libellé doit être de la forme 2026-2027, avec deux années consécutives. » |
| Date de début | date | Oui | — | — |
| Date de fin | date | Oui | supérieure à la date de début | « La date de fin doit suivre la date de début. » |
| Début et fin du semestre 1, du semestre 2 | dates | Non | dans l'intervalle de l'année | « Les dates du semestre doivent être comprises dans l'année. » |

Envoi `POST /annees` ; 409 `DOUBLON` → « L'année 2026-2027 existe déjà. » en haut de la fenêtre. Succès : ligne « En préparation » surlignée, notification « Année créée. Elle attend la validation du responsable de la faculté. ».

## 3. Vue « Maquettes pédagogiques » — `/parametrage/maquette?annee=&formation=&semestre=` (maquette V07)

### 3.1 En-tête

| Ordre | Élément | Détail exact |
|---|---|---|
| 1 | Fil d'Ariane | « Accueil / Paramétrage / Maquettes pédagogiques 2026-2027 » |
| 2 | Titre | `h1` « Maquettes pédagogiques 2026-2027 » |
| 3 | Boutons à droite | « Importer une maquette » (contour, icône fichier ; F-06 E ; ouvre l'assistant d'import type MAQUETTE) ; « Imprimer » (contour) ; « Valider la maquette » (plein, icône coche ; F-03 E) |
| 4 | Badge d'année | si l'année est « En préparation » : badge « En attente de validation » à côté du titre |

### 3.2 Colonne gauche « Offre de formation » (300 pixels, carte)

Arbre repliable, dans cet ordre :

- Cycle (« Licence », « Master »)
  - Niveau (« Licence 1 », « Licence 2 », « Licence 3 », « Master 1 », « Master 2 »)
    - Formation : intitulé complet de la spécialité suivi du sigle entre parenthèses, par exemple « Sciences économiques et gestion (SEG) », « Analyse économique et décentralisation (AED) », « Comptabilité contrôle audit (CCA) », « Entrepreneuriat et management de l'innovation (EMI) », « Ingénierie économique et statistique (IES) », « Marketing stratégie organisation (MSO) ». Niveaux 1 et 2 : filière « Tronc commun » sans spécialité.

La formation choisie est surlignée (fond `primary-container`, bordure `primary`). Les libellés viennent du serveur (`GET /formations?annee=`).

Bas de l'arbre (hors maquette, nécessaire pour F-02) : lien « + Ajouter une formation » (F-02 E), qui ouvre une fenêtre lg (niveau, filière, spécialité ; unicité par année ; RG-32).

### 3.3 Partie droite

| Ordre | Élément | Détail exact |
|---|---|---|
| 1 | Carte d'en-tête de la formation | surtitre « MAQUETTE PÉDAGOGIQUE OFFICIELLE · 2026-2027 » (petites capitales, gris) ; titre « Licence 3 – Analyse économique et décentralisation (AED) » ; à droite « + Ajouter une UE » (contour) |
| 2 | Onglets de semestre | « Semestre 5 » et « Semestre 6 » pour la Licence 3 (numérotation du semestre dans le cycle, lue du serveur), « Semestre 1 » et « Semestre 2 » pour la Licence 1. **Phase 1 : seul le premier semestre de chaque niveau est saisi** ; le second onglet reste consultable et modifiable (pas de note), conformément au paramétrage complet de l'année |
| 3 | Une carte par unité d'enseignement | en-tête : « ECO315 – Techniques quantitatives II – 6 crédits – Semestre 5 » ; badge de cohérence ; à droite « + Ajouter une matière » (contour) ; puis le tableau des matières |
| 4 | Pied | carte : « Total annuel de la maquette Licence 3 – AED (Semestres 5 et 6) » à gauche, « 60 crédits » en gras à droite |

Badge de cohérence de l'unité d'enseignement :

| Cas | Rendu |
|---|---|
| Crédits déclarés = somme des crédits des matières | badge vert contour « ✓ Crédits cohérents » |
| Écart | toute la carte a une bordure or et un fond `warning` très pâle ; badge `warning` « ⚠ UE TDV3412 : 5 crédits déclarés, 7 dans les matières » ; le bouton « + Ajouter une matière » passe sous le badge |
| Aucune matière | badge `danger` « Une UE contient au moins une matière. » |

Tableau des matières, colonnes dans cet ordre exact : Code (vert, gras), Libellé, %EE, %TD, %TPE, Crédits (gras), Enseignant (« Dr. Mbarga J. » ; « Sans responsable » en badge or si aucune affectation de responsable validée). Une valeur à 0 s'affiche « – ». Clic sur une ligne : `FenetreDetail` lg de la matière (`?matiere=<id>`).

Ligne de signal au-dessus des cartes quand des matières n'ont pas de responsable : bandeau avertissement « 3 matières sans responsable » avec lien vers É-19 (CA-E19-07), non bloquant.

### 3.4 Fenêtre « Matière » (maquette V08, `FenetreFormulaire` lg, `?matiere=nouveau&ue=<id>` ou `?matiere=<id>&modifier=1`)

| Ordre | Élément | Détail exact |
|---|---|---|
| 1 | Titre | icône livre + « Matière » ; croix |
| 2 | Encart gris « UE de rattachement » (lecture) | « APE1402 – Analyse des politiques économiques » ; dessous trois champs grisés : « Semestre » (« Semestre 2 »), « Niveau » (« Licence 1 »), « Spécialité » (« SEG »), chacun avec l'icône éclair or (valeur déduite) |
| 3 | Ligne | « Code » (« POE1401 »), « Intitulé » (« Analyse économique I »), « Crédits » (« 6 ») |
| 4 | Ligne | « Intitulé anglais » (« Economic Analysis I ») |
| 5 | Ligne | « % EE » (70), « % TD » (30), « % TPE » (0), « Total » (lecture, fond vert pâle « 100 % » si la somme fait 100, fond `danger` pâle et texte rouge sinon) |
| 6 | Groupe « Mode de TD » | deux cartes radio côte à côte : « Présence + contrôle continu » (par défaut), « Contrôle continu seul » |
| 7 | Encart d'information | icône i + « Une matière à 100 % EE n'a pas de note de TD. Les enseignants s'affectent dans **Affectation des enseignements**. » (lien vers É-19) |
| 8 | Pied | « Annuler », « Enregistrer » (plein) |

| Champ | Type | Obligatoire | Validation (schéma Zod `MatiereEntree`) | Message |
|---|---|---|---|---|
| Code | texte, majuscules forcées | Oui | 2 à 12 caractères, lettres et chiffres, unique dans l'unité (contrôle serveur) | « Le code POE1401 existe déjà dans cette UE. » |
| Intitulé | texte | Oui | 1 à 150 caractères | « Saisissez l'intitulé. » |
| Intitulé anglais | texte | Non en phase 1 | 0 à 150 caractères | — |
| Crédits | décimal | Oui | supérieur à 0, 2 décimales au plus | « Les crédits doivent être supérieurs à 0. » |
| % EE, % TD, % TPE | entiers | Oui | entre 0 et 100 ; somme = 100 | « Les pourcentages de MAT1402 totalisent 90 % au lieu de 100 %. » (sous « Total ») |
| Mode de TD | choix | Oui si % TD > 0 | `PRESENCE_ET_CC` ou `CC_SEUL` ; désactivé si % TD = 0 | — |

Matière qui a déjà des notes : les champs « % EE », « % TD », « % TPE », « Mode de TD » et le rattachement sont désactivés (`ActionDesactivee` : « Cette matière a déjà des notes : changer sa pondération exige une nouvelle version des règles et un motif. »). L'intitulé et l'intitulé anglais restent modifiables.

### 3.5 Fenêtre « Unité d'enseignement » (`FenetreFormulaire` lg)

| Champ | Validation | Message |
|---|---|---|
| Code | majuscules, 2 à 12 caractères, unique dans la formation | « Le code UE-ECO101 existe déjà dans cette formation. » |
| Intitulé | obligatoire | — |
| Intitulé anglais | facultatif en phase 1 | — |
| Semestre | 1 ou 2 (affiché dans la numérotation du cycle) | — |
| Crédits | supérieur à 0, 2 décimales | — |

### 3.6 Retirer une unité ou une matière

Bouton « Retirer » dans le pied de la `FenetreDetail`, via `ConfirmationSensible` (« Retirer la matière POE1401 ? ») ; possible seulement si aucune note ni épreuve ; sinon `ActionDesactivee` « Cette matière a déjà des notes : elle ne peut pas être supprimée. ».

### 3.7 Valider la maquette

`POST /formations/{id}/valider-maquette`. Réponse : liste d'écarts. Aucun écart : notification « Maquette cohérente : 60 crédits. ». Écarts : bandeau erreur listant chaque message (« UE ECO110 : 6 crédits déclarés, 5 crédits de matières. ») et, sur chaque carte en cause, le badge `warning`.

## 4. Lecture seule

- Profil sans F-03 E : aucun bouton d'écriture (CA-E03-04) ; les fenêtres s'ouvrent en `FenetreDetail` sans « Modifier ».
- Année clôturée : bandeau « Année clôturée : consultation seulement. » et aucun bouton d'écriture.

## 5. Données et invalidations

| Clé de cache | Route |
|---|---|
| `['annees']` | `GET /annees` |
| `['formations', anneeId]` | `GET /formations?annee=` |
| `['formations', formationId, 'ues']` | `GET /formations/{id}/ues` (unités, matières, responsable, compteur de notes) |

| Écriture | Route | Invalide |
|---|---|---|
| Créer une année | `POST /annees` | `['annees']` |
| Valider l'ouverture | `POST /annees/{id}/valider` | `['annees']`, `['tableau-de-bord']` |
| Clôturer | `POST /annees/{id}/cloturer` | `['annees']` |
| Créer une formation | `POST /formations` | `['formations', anneeId]` |
| Créer, modifier une unité | `POST /formations/{id}/ues`, `PATCH /ues/{id}` | `['formations', formationId, 'ues']` |
| Créer, modifier une matière | `POST /ues/{id}/matieres`, `PATCH /matieres/{id}` | idem |
| Valider la maquette | `POST /formations/{id}/valider-maquette` | aucune |

## 6. Critères d'acceptation et tests

| Identifiant | Critère | Niveau | Titre du test |
|---|---|---|---|
| CA-E03-01 | Licence 1 Tronc commun 2026-2027, 2 unités au semestre 1 et 3 matières chacune : affichage conforme | Fonctionnel `@phase1` | « É-03 critère 1 — saisie d'une maquette de Licence 1 » |
| CA-E03-03 | Code en double refusé avec message | Unitaire | « É-03 critère 3 — code en double » |
| CA-E03-04 | Profil enseignant : lecture seule, aucun bouton d'écriture | Unitaire | « É-03 critère 4 — lecture seule » |
| CA-E03-06 | Écart de crédits : message bloquant à la validation | Unitaire + fonctionnel | « É-03 critère 6 — cohérence des crédits » |
| CA-E03-07 | Unité sans matière refusée | Unitaire | « É-03 critère 7 — unité sans matière » |
| CA-E03-08 | Licence 3 avec deux spécialités : deux formations distinctes dans l'arbre | Unitaire | « É-03 critère 8 — formations par spécialité » |
| CA-E03-09 | Import des 10 maquettes 2025-2026 : 60 crédits par formation ; TDV3412 signalée (5 déclarés, 7 dans les matières) | Fonctionnel | « É-03 critère 9 — import des maquettes » |
| CA-E03-10 | Somme des pourcentages différente de 100 : message sous « Total », pas d'envoi | Unitaire | « É-03 critère 10 — pondérations » |
| CA-E03-12 | Conformité à V06, V07, V08 | Fonctionnel (comparaison visuelle) | « É-03 critère 12 — maquettes V06 V07 V08 » |
| CA-E03-13 | Matière avec notes : pondérations désactivées avec la raison | Unitaire | « É-03 critère 13 — matière avec notes » |
| CA-E03-14 | Statuts d'année et actions selon V06 ; « Valider l'ouverture » seulement pour le responsable de la faculté | Unitaire | « É-03 critère 14 — actions sur les années » |

Le critère 2 (duplication) et le critère 11 (traduction automatique) relèvent des phases ultérieures.
