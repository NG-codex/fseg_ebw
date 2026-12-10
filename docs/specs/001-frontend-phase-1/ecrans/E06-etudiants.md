# Fiche É-06 — Liste et fiche étudiant

| Rubrique | Valeur |
|---|---|
| Routes | `/etudiants` (liste) ; fiche en fenêtre plein écran `/etudiants?detail=<id>` (l'adresse `/etudiants/:id` redirige vers celle-ci) ; saisie de secours `/etudiants?secours=1` (l'adresse `/etudiants/nouveau-secours` redirige vers celle-ci) |
| Profils et droits | Gestionnaire de scolarité, opérateur de saisie des en-têtes, responsable des examens, secrétaire du jury, responsable de la faculté (Lecture) ; enseignant (Lecture, étudiants de ses matières) ; gestionnaire de scolarité (Écriture : coordonnées, secours) ; responsable des examens (Validation du secours). Opérateur de saisie des notes : aucun accès |
| Fonctions | F-08, F-08 bis, F-09 en phase 1 ; F-65 (corrections d'identité) en phase 2 ; F-69 (blocage) en évolution ultérieure |
| Source | Dossier de conception 0.36, Livre 5, É-06 (pages 142 à 146) |
| Maquettes | `maquettes/E06-V16-liste-etudiants.png`, `maquettes/E06-V17-fiche-etudiant.png`, `maquettes/E06-V49-secours-et-coordonnees.png` |
| Tâches | T235 à T264 |

## 1. Objectif

Retrouver un étudiant et voir son parcours ; saisir exceptionnellement un étudiant manquant.

## 2. Liste — maquette V16

| Ordre | Élément | Détail exact |
|---|---|---|
| 1 | Fil d'Ariane | « Accueil / Étudiants » |
| 2 | Titre | « Étudiants » ; à droite, texte secondaire « 1 482 étudiants inscrits · Cliquer sur une ligne pour ouvrir la fiche » ; bouton « + Saisie de secours » (gestionnaire de scolarité, F-08 bis E ; non dessiné dans V16, placé à droite du compteur) |
| 3 | Carte de filtres, sur une ligne | « Recherche » (icône loupe, « Matricule ou nom ») ; « Année » (« 2026-2027 ») ; « Niveau » (« Tous ») ; « Spécialité » (« Toutes ») ; « Statut » (« Tous ») ; filtres de la fiche non dessinés, en ligne repliable « Plus de filtres » : sexe, nationalité, « Secours non confirmé » |
| 4 | Tableau | colonnes, dans cet ordre : Matricule (vert, gras, chiffres tabulaires), Noms et prénoms (NOM en majuscules puis prénoms), Date de naissance, Sexe (« Féminin », « Masculin »), Formation 2026-2027 (« Licence 1 – SEG »), Statut (badge : « Nouveau » vert, « Passage conditionnel » vert contour, « Redoublant » or), Situation de paiement (badge : « À jour » vert ; « 25 000 / 50 000 » or ; « 0 / 50 000 » rouge) |
| 5 | Pagination | 50 lignes par page (`TableauListe`) |

Colonnes de la fiche absentes de V16 : « Âge » (renvoyé par le serveur) en infobulle de la date de naissance ; badge « Secours non confirmé » (or) à droite du nom.

Visibilité de la colonne « Situation de paiement » : cachée pour l'opérateur de saisie des en-têtes, le secrétaire du jury et l'enseignant (mêmes règles que l'onglet Paiements).

Recherche : envoyée au serveur (`GET /etudiants?q=`) 300 millisecondes après la dernière frappe ; le serveur ignore accents et casse.

## 3. Fiche — maquette V17 (`FenetreDetail` plein écran)

### 3.1 En-tête de la fiche

| Élément | Détail exact |
|---|---|
| Fil d'Ariane | « Accueil / Étudiants / ATANGANA Marie – 26EM0137A » |
| Carte d'en-tête | pastille avec icône personne ; titre « ATANGANA Marie – 26EM0137A » (24 pixels, vert) ; badges « Nouveau » et « Paiement à jour » ; ligne 2 : « Licence 1 – Sciences économiques et gestion (SEG) · Année académique 2026-2027 » ; à droite bouton contour « Dossier de préinscription P26-0412 » (phase 3 : absent tant que le dossier n'existe pas) |

### 3.2 Onglets (ordre de la maquette V17)

| Onglet | Contenu | Visible pour | Phase |
|---|---|---|---|
| Identité | carte « Informations d'identité (lecture seule) », sous-titre « Données issues du dossier de préinscription validé P26-0412. » (ou « Données issues de l'import de reprise du 12/10/2026. ») ; bouton « Demander une correction » à droite (phase 2, caché en phase 1) ; grille de 3 colonnes de champs en lecture (fond gris) : Noms, Prénoms, Matricule (vert) ; Date de naissance, Lieu de naissance, Sexe ; Nationalité, Région d'origine, Département d'origine ; Téléphone, Courriel, Diplôme d'accès (« BAC A4 · 2026 · Bien ») | tous les profils ayant accès | 1 |
| Coordonnées | voir 3.3 (maquette V49) | tous ; modification : gestionnaire de scolarité | 1 |
| Inscriptions | tableau par année : Année, Formation, Statut (Nouveau, Redoublant, Passage conditionnel), Date ; lien « Parcours et programme » (phase 2, caché) | tous | 1 |
| Paiements | tableau : Tranche, Nature (droits universitaires, frais médicaux), Montant, N° de reçu, Banque, Date, Statut ; puis encart : total payé, « Autorisé à composer au semestre 1 : oui », « semestre 2 : non » (texte, avec « par moratoire » le cas échéant) | gestionnaire de scolarité, responsable des examens, responsable de la faculté | 1 |
| Parcours et acquis | — | — | 2 (onglet caché) |
| Notes et résultats | tableau par session et matière : travaux dirigés, examen, note finale, note délibérée, statut | tous sauf opérateur de saisie des en-têtes | 1 |
| Requêtes | — | — | 2 (onglet caché) |
| Historique | journal des opérations sur l'étudiant (date, auteur, action, ancienne et nouvelle valeur) | gestionnaire de scolarité, responsable des examens, responsable de la faculté | 1 |
| Documents | — | — | 3 (onglet caché, présent dans V49) |

Onglet actif : souligné d'or. Onglet dans l'adresse : `?detail=42&onglet=paiements`.

### 3.3 Onglet « Coordonnées » et fenêtre « Modifier les coordonnées » (maquette V49, partie droite)

Carte « Coordonnées de contact » avec bouton contour « ✎ Modifier les coordonnées » ; grille de 2 colonnes en lecture : Téléphone, Courriel ; Adresse ; Personne à prévenir, Téléphone de la personne à prévenir.

Dessous, carte « 🔒 Identité (lecture seule) » avec bouton « Demander une correction » (phase 2, caché) : Matricule (immuable, icône cadenas), Sexe, Noms, Prénoms, Date et lieu de naissance, Nationalité ; mention « Le matricule n'est jamais modifiable. ».

Fenêtre md « Modifier les coordonnées » (`?detail=42&onglet=coordonnees&modifier=1`) :

| Champ | Validation (schéma `CoordonneesEtudiant`) | Message |
|---|---|---|
| Téléphone | format +237 suivi de 9 chiffres, espaces permis | « Numéro de téléphone invalide (exemple : +237 6 91 22 48 15). » |
| Courriel | adresse valide ou vide | « Adresse de courriel invalide. » |
| Adresse | 0 à 200 caractères | — |
| Personne à prévenir | 0 à 100 caractères | — |
| Son téléphone | même format que le téléphone | idem |

Pied : « Annuler », « Enregistrer » (icône disquette). Appel `PATCH /etudiants/{id}` ; invalide `['etudiants', id]`.

### 3.4 Saisie de secours (maquette V49, partie gauche, `FenetreFormulaire` plein écran)

| Ordre | Élément | Détail exact |
|---|---|---|
| 1 | Titre | « Saisie de secours d'un étudiant » ; badge « Réservée à la scolarité » ; croix |
| 2 | Badge en haut à droite de la fenêtre | « Secours – à confirmer » (or) |
| 3 | Indicateur d'étapes | « ① Identité › ② Origine et diplôme › ③ Formation et motif » |
| 4 | Encart avertissement | « Les nouveaux étudiants sont créés par la préinscription. Utilisez cette saisie seulement pour un étudiant ancien absent de la reprise des données ; elle sera validée par le responsable des examens. » |
| 5 | Champs (deux colonnes) | voir le tableau |
| 6 | Pied | « Annuler » ; à gauche du bouton principal « Badge : Secours – à confirmer » ; bouton « Enregistrer (à valider) » |

| Étape | Champ | Obligatoire | Validation | Message |
|---|---|---|---|---|
| 1 | Matricule | Oui | format AAEMNNNNX (deux chiffres, « EM », quatre chiffres, une lettre) ; sous le champ, aide verte « Format valide · Matricule unique » après contrôle du serveur (`GET /etudiants?matricule=`) | « Le matricule doit avoir la forme 26EM0001A. » ; « Le matricule 24EM0215C existe déjà. » |
| 1 | Sexe | Oui | « F — Féminin » ou « M — Masculin » | — |
| 1 | Noms | Oui | majuscules forcées | — |
| 1 | Prénoms | Oui | — | — |
| 1 | Date de naissance | Oui | antérieure à aujourd'hui, âge entre 15 et 80 ans | « Date de naissance invalide. » |
| 1 | Lieu de naissance | Oui | — | — |
| 2 | Nationalité | Oui | liste | — |
| 2 | Région et département d'origine | Non | listes liées | — |
| 2 | Diplôme d'accès et année | Non | « BAC A4 · 2023 » | — |
| 2 | Téléphone | Non | format +237 | — |
| 3 | Formation de l'année | Oui | formations de l'année courante | — |
| 3 | Motif de la saisie | Oui | `ChampMotif` (10 caractères au moins), exemple « Absent du fichier de reprise du 12/10/2026 » | « Le motif doit contenir au moins 10 caractères. » |

Envoi `POST /etudiants/secours` ; succès : notification « Étudiant enregistré. Il attend la validation du responsable des examens. » ; ligne surlignée avec le badge « Secours non confirmé ». Validation par le responsable des examens : bouton « Valider la saisie de secours » dans le pied de la fiche (F-08 bis V).

## 4. Règles d'affichage

- Aucun champ d'identité modifiable ; le matricule n'est jamais modifiable (CA-E06-04).
- La fiche d'un enseignant hors de ses matières renvoie 404 : l'interface affiche « Étudiant introuvable. ».
- Phase 1 : aucun bouton « Bloquer », aucun bandeau de blocage (évolution ultérieure).

## 5. Données

| Clé | Route |
|---|---|
| `['etudiants', filtres]` | `GET /etudiants?q=&annee=&niveau=&specialite=&statut=&sexe=&nationalite=&secours=&page=&tri=` |
| `['etudiants', id]` | `GET /etudiants/{id}` (identité, coordonnées, inscriptions, paiements selon droits, notes selon droits) |
| `['etudiants', id, 'historique']` | `GET /journal?objet=ETUDIANT&id=` |

## 6. Critères d'acceptation et tests

| Identifiant | Critère | Niveau | Titre du test |
|---|---|---|---|
| CA-E06-01 | « mbarga » trouve « Mbarga » et « MBARGA » sans tenir compte des accents ni de la casse (paramètre envoyé tel quel, résultat du serveur affiché) | Unitaire + fonctionnel | « É-06 critère 1 — recherche » |
| CA-E06-02 | Opérateur de saisie des en-têtes : ni Paiements, ni Notes et résultats, ni colonne de paiement | Unitaire | « É-06 critère 2 — onglets selon le profil » |
| CA-E06-03 | Enseignant : seulement les étudiants de ses matières | Fonctionnel | « É-06 critère 3 — périmètre de l'enseignant » |
| CA-E06-04 | Aucune modification d'identité ; matricule non modifiable | Unitaire | « É-06 critère 4 — identité en lecture » |
| CA-E06-05 | Secours confirmé par import : badge disparu | Fonctionnel | « É-06 critère 5 — secours confirmé » |
| CA-E06-08 | Opérateur de saisie des notes : pas d'entrée de menu, « Accès refusé » par l'adresse | Unitaire + fonctionnel | « É-06 critère 8 — accès refusé » |
| CA-E06-09 | Conformité à V16, V17, V49 | Fonctionnel (comparaison visuelle) | « É-06 critère 9 — maquettes V16 V17 V49 » |
| CA-E06-10 | Saisie de secours : matricule au mauvais format refusé ; motif de moins de 10 caractères refusé | Unitaire | « É-06 critère 10 — contrôles du secours » |
| CA-E06-11 | Modifier les coordonnées : téléphone invalide refusé ; succès → notification et fiche mise à jour | Unitaire | « É-06 critère 11 — coordonnées » |

Les critères 6 et 7 (blocage) relèvent d'une évolution ultérieure.
