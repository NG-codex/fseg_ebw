# Fiche CC — Cadre commun des écrans

| Rubrique | Valeur |
|---|---|
| Source | Dossier de conception 0.36, Livre 5 « Écrans — cadre commun » (pages 120 à 127), Livre 1 § 3.6 et § 3.7 |
| Maquettes | `maquettes/V00-menu-lateral.png`, `maquettes/V45-selecteur-contexte.png`, `maquettes/V39-V40-confirmation-et-etats.png` |
| Tâches | T010 à T049 (voir `tasks.md`) |
| À lire | Avant toute autre fiche |

## 1. Gabarit général (composant `AppShell` de Mantine)

### 1.1 Menu latéral gauche (`MenuLateral`)

| Élément | Valeur exacte (maquette V00) |
|---|---|
| Largeur | 240 pixels, fixe |
| Fond | `primary` #1A4A2E |
| Texte | `nav-text` #DCE8E0 |
| Rubrique active | fond `nav-active-bg` #25633E, texte #FFFFFF, filet or #C9A227 à gauche |
| Haut | Logo rond de la Faculté sur pastille blanche (64 pixels déplié, 32 pixels replié), « FSEG », « Université d'Ebolowa » (en anglais : « University of Ebolowa ») |
| Bas | « Service des Examens · FSEG » (en anglais : « Examinations Office · FSEG ») |
| Icônes | une icône par rubrique de premier niveau ; aucune icône pour les sous-rubriques |

Ordre exact des rubriques (français / anglais), avec la route et l'écran cible :

| N° | Rubrique | Anglais | Sous-rubrique | Anglais | Route | Écran | Phase 1 |
|---|---|---|---|---|---|---|---|
| 1 | Tableau de bord | Dashboard | — | — | `/` | É-02 | Oui |
| 2 | Préinscription | Pre-registration | — | — | `/preinscription` | É-23 | Non (route « phase ultérieure ») |
| 3 | Étudiants | Students | — | — | `/etudiants` | É-06 | Oui |
| 4 | Inscriptions et paiements | Registration and payments | — | — | `/inscriptions/autorisations` (phase 1), `/inscriptions/moratoires` | É-08, É-25 (É-07 en phase 3) | Oui |
| 5 | Parcours | Academic path | — | — | `/parcours` | É-22 | Non |
| 6 | Évaluations | Assessment | Notes de TD | Tutorial marks | `/evaluations/td` | É-09 | Oui |
| 6 | | | En-têtes de copies | Script headers | `/sessions/:sessionId/epreuves/:epreuveId/anonymats` | É-10 | Oui |
| 6 | | | Saisie des notes | Mark entry | `/sessions/:sessionId/epreuves/:epreuveId/notes` | É-11 | Oui |
| 6 | | | Contrôle et levée d'anonymat | Checks and de-anonymisation | `/sessions/:sessionId/controle` | É-12 | Oui |
| 7 | Sessions et jury | Sessions and board | — | — | `/sessions` puis `/sessions/:sessionId` | É-13 (É-15 en phase 2) | Oui |
| 8 | Résultats | Results | — | — | `/sessions/:sessionId/resultats` | É-14 | Oui |
| 9 | Requêtes | Complaints | — | — | `/requetes` | É-16 | Non |
| 10 | Éditions | Documents | — | — | `/editions` | É-17 | Oui |
| 11 | Statistiques | Statistics | — | — | `/statistiques` | É-18 | Non |
| 12 | Paramétrage | Settings | Établissement | Institution | `/parametrage/etablissement` | É-21 | Oui |
| 12 | | | Années et maquettes | Years and curricula | `/parametrage/maquette` | É-03 | Oui |
| 12 | | | Règles | Rules | `/parametrage/regles` | É-04 | Oui |
| 12 | | | Enseignants et salles | Lecturers and rooms | `/referentiels/enseignants` | É-19 | Oui (salles en phase 3) |
| 12 | | | Paramétrage par fichier Excel | Settings by Excel file | `/parametrage/fichier` | É-27 | Oui |
| 13 | Administration | Administration | Comptes | Accounts | `/administration/comptes` | É-20 | Oui |
| 13 | | | Journal | Audit log | `/administration/journal` | É-20 | Oui |

Règles du menu (encart de la maquette V00) :

1. Largeur fixe de 240 pixels, fond vert forêt institutionnel et logo rond de l'Université d'Ebolowa en haut.
2. La rubrique de l'écran affiché est active avec le fond dédié et un filet or à gauche.
3. Les rubriques « Évaluations », « Paramétrage » et « Administration » regroupent leurs sous-rubriques hiérarchiques (toujours dépliées quand la rubrique est active).
4. Variante « Responsable de la faculté » : la première rubrique s'appelle « Pilotage » et ouvre le tableau de bord de pilotage (É-26). **En phase 1**, É-26 n'existe pas : la première rubrique reste « Tableau de bord » pour ce profil (décision à confirmer, question QW-01).
5. Une entrée n'apparaît que si l'utilisateur a au moins un droit (Lecture, Écriture ou Validation) sur une des fonctions de l'écran (table de correspondance écran → fonctions en annexe A). Une rubrique dont aucune sous-rubrique n'est visible est cachée.
6. Une entrée vers un écran hors de la phase 1 n'apparaît pas tant que la variable de construction `VITE_PHASE_LIVREE` vaut `1`.

### 1.2 En-tête (`EnTete`, 64 pixels, fond blanc, filet `border-hairline` en bas)

De gauche à droite, exactement comme la maquette V00 :

| Ordre | Élément | Détail |
|---|---|---|
| 1 | Nom de l'application | « Gestion académique – FSEG » (anglais : « Academic management – FSEG ») |
| 2 | Sélecteur d'année | Liste « Année 2026-2027 » ; une seule année → texte sans liste déroulante ; change le contexte global et l'adresse (`?annee=`) |
| 3 | Sélecteur de langue | « FR \| EN », la langue active soulignée d'or ; bascule immédiate ; `PATCH /moi/langue` |
| 4 | Séparateur vertical | — |
| 5 | Pastille d'initiales | Deux lettres (« MN »), fond `primary-container` |
| 6 | Nom et profil | « M. Ndongo » sur la première ligne, profil principal en dessous (« Responsable des examens ») ; plusieurs profils : le premier, puis « + 1 » avec infobulle |
| 7 | Bouton « Se déconnecter » | Contour rouge brique, icône de sortie ; `POST /auth/deconnexion` puis `/connexion` |

### 1.3 Zone principale

| Ordre | Élément | Détail |
|---|---|---|
| 1 | Fil d'Ariane | « FSEG › Rubrique › Écran », texte secondaire 12 pixels |
| 2 | Titre | `h1`, 24 pixels, couleur `primary` |
| 3 | Sélecteur de contexte | Seulement sur les écrans de travail (section 2) |
| 4 | Contenu | Cartes blanches, bordure 1 pixel `border-hairline`, rayon 8 pixels, aucune ombre |

Fond de page `surface` #F7F7F7. Largeur minimale prise en charge 1366 × 768 pixels.

## 2. Sélecteur de contexte (`SelecteurContexte`, maquette V45)

Placé sous le titre de chaque écran de travail : É-09, É-10, É-11, É-12, É-13, É-14.

### 2.1 État 1 — vide

Un seul champ de recherche avec icône loupe, curseur actif, texte indicatif « Code UE, code matière ou intitulé… (ex. APE1402) ».

### 2.2 État 2 — rempli

| Zone | Contenu |
|---|---|
| Gauche | Le champ de recherche (valeur saisie) et, dessous, les suggestions groupées : groupe « UE » (code en gras – intitulé ; ligne 2 : « Licence 1 SEG · Semestre 2 »), groupe « MATIÈRES » (« POE1401 – Analyse économique I · UE APE1402 ») |
| Droite, ligne 1 | Listes compactes : Cycle, Niveau, Spécialité, Semestre, UE ; chacune avec une petite icône éclair or quand la valeur a été déduite automatiquement de la recherche (jeton `gold-accent`, « valeur déduite automatiquement ») |
| Droite, ligne 2 | Liste « Matière » : chaque option affiche « code – intitulé », puis à droite l'avancement (« 302 copies · 11 sans note ») ou un badge « Saisie terminée » ; liste « Session » (« Normale » ; « Rattrapage » grisée en phase 1) |
| Dessous | Fil d'Ariane du contexte : « Licence › L1 › SEG › Semestre 2 › APE1402 › POE1401 › Session normale » suivi du `BadgeEtatSession` (« Saisie ») |
| Dessous | « Récents : » puis trois pastilles cliquables « POE1401 · SN S2 », « IDR1403 · SN S2 », « ECO3251 · SR S1 » (les trois derniers contextes de l'utilisateur, mémorisés dans `localStorage` sous la clé `fseg.contextesRecents`, sans donnée personnelle) |

Comportement :

- Choisir une suggestion remplit toutes les listes et l'adresse (`?annee=&cycle=&niveau=&specialite=&semestre=&ue=&matiere=&session=`).
- Changer une liste vide les listes situées à sa droite.
- Les valeurs proposées viennent de `GET /formations?annee=`, `GET /formations/{id}/ues`, `GET /sessions?annee=`.
- Sur l'écran É-11, la liste « Matière » n'affiche pas les effectifs nominatifs, seulement les compteurs.

## 3. Identité visuelle (thème Mantine, `apps/web/src/theme.ts`)

| Jeton | Valeur | Usage |
|---|---|---|
| `primary` | #1A4A2E (survol #143B24) | Menu, boutons principaux, titres, état « validé » |
| `primary-container` | #E9F2EC, texte #1A4A2E | Fonds de succès et d'information, ligne sélectionnée |
| `nav-active-bg` | #25633E, texte #FFFFFF | Rubrique active |
| `nav-text` | #DCE8E0 | Texte du menu |
| `gold-accent` | #C9A227 | Filets, onglet actif, icônes clés, valeur déduite ; jamais pour du texte courant |
| `warning` | fond #FBF6E6, texte #6E560B, bordure #C9A227 | Avertissements, « À confirmer » |
| `danger` | #A33A2B, fond #FBECE9, texte #7D281C | Erreurs, actions irréversibles, toujours avec un libellé |
| `surface` | #F7F7F7 ; cartes #FFFFFF | Fonds |
| `on-surface` | #1A1A1A ; secondaire #595959 | Texte |
| `border-hairline` | #E0E2E0 ; lignes de tableau #EDEDEC | Bordures de 1 pixel ; aucune ombre ni dégradé |
| Police | Public Sans, auto-hébergée (aucun appel à Internet) ; tailles 36, 24, 18, 16, 14, 13, 12 pixels ; chiffres tabulaires dans les tableaux | — |
| Formes | rayon 8 pixels (cartes, champs, boutons), 6 pixels (badges) ; grille de 8 pixels | — |

Test : un test unitaire compare chaque jeton du thème à cette table (T012). Une règle ESLint interdit les couleurs hexadécimales hors de `theme.ts` (T013).

## 4. Composants partagés (`apps/web/src/components`)

Pour chaque composant : propriétés, comportements, tests. Chaque comportement est un cas de test unitaire.

### 4.1 `BadgeEtatSession`

| Propriété | Type | Rôle |
|---|---|---|
| `etat` | `EtatSession` (énumération de `packages/contrats`) | État à afficher |

| État | Libellé français | Libellé anglais | Couleur |
|---|---|---|---|
| `OUVERTE` | Ouverte | Open | neutre |
| `SAISIE` | Saisie | Entry | `warning` (maquette V45 : fond or pâle) |
| `CONTROLEE` | Contrôlée | Checked | `primary-container` |
| `ANONYMAT_LEVE` | Anonymat levé | De-anonymised | `primary-container` |
| `CALCULEE` | Calculée | Computed | `primary` |
| `PV_PROVISOIRE`, `DELIBEREE`, `PUBLIEE`, `VERROUILLEE` | PV provisoire, Délibérée, Publiée, Verrouillée | Provisional report, Deliberated, Published, Locked | réservés à la phase 2 |

Tests : le libellé est toujours écrit (jamais la couleur seule) ; un état inconnu affiche le code brut et journalise un avertissement en développement.

### 4.2 `BandeauContexte`

Ligne sous le titre : année, semestre, session, formation, matière selon l'écran, séparés par « · ». Propriétés : `elements: { libelle: string; valeur: string }[]`.

### 4.3 `GrilleSaisie`

| Propriété | Rôle |
|---|---|
| `colonnes` | Définition TanStack Table : clé, libellé, type (`lecture`, `decimal`, `case`), bornes, largeur |
| `lignes` | Données |
| `onEnregistrer(ligne, valeurs)` | Appel d'écriture d'une ligne ; renvoie une promesse |
| `delaiEnregistrement` | 800 millisecondes par défaut |
| `doubleSaisie` | Fonction qui dit si une valeur exige une double saisie (É-11) |
| `lectureSeule` | Booléen et raison affichée |
| `data-testid` | `grille-<ecran>` ; chaque cellule `cellule-<ligne>-<colonne>` |

Comportements, chacun testé :

| N° | Comportement |
|---|---|
| G-01 | Entrée : ligne suivante, même colonne |
| G-02 | Tab : champ suivant ; Maj+Tab : champ précédent |
| G-03 | Validation à la frappe ; cellule en erreur encadrée de `danger` et message sous la grille (« Ligne 12 : Maximum 8. ») |
| G-04 | Enregistrement automatique 800 millisecondes après la dernière frappe dans la ligne ; aucun appel si la cellule est en erreur |
| G-05 | Indicateur par ligne : « Enregistrement… », « Enregistré à hh:mm », « Erreur — réessayer » (cliquable) |
| G-06 | Une ligne en erreur reste éditable ; les autres continuent de s'enregistrer |
| G-07 | Virgule et point acceptés dans les deux langues ; affichage selon la langue |
| G-08 | Cellule vide = non saisie (aucune valeur envoyée), différente de 0 |
| G-09 | Virtualisation : 500 lignes sans ralentissement (rendu initial inférieur à 300 millisecondes dans le test de performance) |
| G-10 | Correction d'une valeur déjà enregistrée : ouverture d'une fenêtre md avec `ChampMotif` avant l'envoi |
| G-11 | Lecture seule : aucune cellule éditable, bandeau avec la raison |

### 4.4 `FenetreDetail`

Fenêtre modale de consultation : valeurs en lecture, onglets si besoin, actions permises dans le pied (« Modifier », « Désactiver », « Supprimer »…). « Modifier » bascule la même fenêtre en mode formulaire, sans en ouvrir une seconde. Adresse `?detail=<id>`.

### 4.5 `FenetreFormulaire`

Titre (« Nouvel enseignant », « Modifier l'enseignant NGONO Paul »), formulaire Mantine Form avec le schéma Zod, erreurs sous chaque champ, erreur du serveur en haut, pied « Annuler » et bouton principal. Tailles `md` 560 pixels (jusqu'à 8 champs), `lg` 800 pixels (au-delà, blocs titrés), `plein-ecran` (formulaires à étapes, détails riches à onglets). Adresse `?nouveau=1` ou `?modifier=<id>`.

### 4.6 `ConfirmationSensible` (maquette V39)

| Élément | Valeur |
|---|---|
| Titre | icône triangle `danger` + question (« Publier les résultats ? ») ; croix de fermeture |
| Encart | fond `warning`, conséquences en gras puis texte (« 302 étudiants. 12 auront leurs résultats retenus pour défaut de paiement. Cette action est enregistrée au journal. ») |
| Motif | « Motif (si requis) », zone de texte, exemple en texte indicatif |
| Confirmation forte | encart `danger` : « Action irréversible — Tapez PUBLIER pour confirmer », champ ; le mot à taper dépend de l'action (« LEVER » pour la levée d'anonymat, l'identifiant du compte pour une suppression) |
| Case | « J'ai compris » quand aucun mot n'est exigé |
| Pied | « Annuler » ; bouton rouge avec icône et libellé de l'action, désactivé tant que le motif, la case ou le mot ne sont pas conformes |

### 4.7 `ChampMotif`

Zone de texte obligatoire, 10 caractères au moins, compteur visible, message « Le motif doit contenir au moins 10 caractères. ».

### 4.8 `ActionDesactivee`

Bouton désactivé, infobulle au survol et au focus clavier avec la raison (état de session, droit manquant, pièce manquante). La raison est aussi lue par les lecteurs d'écran (`aria-describedby`).

### 4.9 `TableauListe`

50 lignes par page, tri par colonne, filtres au-dessus, recherche, bouton « Exporter (Excel) » si le droit F-44 existe, message d'état vide, ligne nouvellement créée ou modifiée surlignée 3 secondes (fond `primary-container`). Tri et page dans l'adresse (`?tri=nom&page=2`).

### 4.10 `AssistantImport`

Assistant en trois étapes (Stepper Mantine) réutilisé par É-03, É-05, É-09 et É-27. Détail dans la fiche É-05.

## 5. Bandeaux et états (maquette V40)

| Composant | Rendu | Usage |
|---|---|---|
| `Bandeau` succès | fond `primary-container`, icône coche, texte, croix | « Reçu enregistré. » |
| `Bandeau` erreur | fond `danger` pâle, icône cercle, texte, croix | « Calcul impossible : 5 notes manquantes. » |
| `Bandeau` avertissement | fond `warning`, icône triangle | « Valeur à confirmer par la FSEG » |
| `AccesRefuse` | carte centrée, icône cadenas rouge, « Accès refusé », « Vous n'avez pas les droits pour cette page. », bouton « ← Retour au tableau de bord » | Garde de route |
| `EtatVide` | carte centrée, icône dossier, titre (« Aucun dossier »), phrase, bouton principal pour remplir | Liste vide |
| `Chargement` | anneau tournant + titre + sous-titre | Chargement de données |
| `Avancement` | titre, pourcentage à droite, barre `primary` | Tâche différée (`GET /taches/{id}` toutes les 2 secondes) |

Notifications (Mantine Notifications) : succès vertes 3 secondes ; erreurs rouges persistantes jusqu'à fermeture, avec la référence de l'erreur interne.

## 6. Règles d'interface (règles 1 à 9 du dossier)

| Règle | Exigence vérifiable | Test |
|---|---|---|
| R1 | Action interdite par l'état : affichée désactivée avec sa raison ; sans aucun droit : cachée | Unitaire sur `useDroit` et `ActionDesactivee` |
| R2 | Messages d'erreur dans la langue de l'utilisateur, phrase complète | Unitaire : `messageErreur(code, params)` |
| R3 | Succès vert 3 secondes, erreur rouge persistante | Unitaire |
| R4 | Nombres : français « 25 000 FCFA », « 11,50 » ; anglais « 25,000 FCFA », « 11.50 » ; saisie avec virgule ou point | Unitaire sur `formaterNombre`, `formaterMontant`, `lireDecimal` |
| R5 | Dates JJ/MM/AAAA | Unitaire sur `formaterDate` |
| R6 | Liste vide : message explicatif et action | Unitaire sur `TableauListe` |
| R7 | 409 `VERSION_PERIMEE` : « Cette donnée a été modifiée par un autre utilisateur. Rechargez pour voir la version actuelle. » + « Recharger » | Unitaire sur `gererErreurApi` |
| R8 | Bilinguisme complet ; intitulés du référentiel dans la langue choisie, français à défaut | `i18n:verifier` et unitaire sur `intituleLocal` |
| R9 | Opérations sur un élément en fenêtre modale, état dans l'adresse ; focus sur le premier champ ; tabulation enfermée ; Échap ferme ; confirmation « Abandonner les modifications ? » si le formulaire a changé ; clic à l'extérieur sans effet ; après enregistrement : fermeture, notification verte, ligne surlignée 3 secondes | Unitaire sur `FenetreFormulaire` et fonctionnel |

## 7. Accès aux données (TanStack Query)

| Règle | Détail |
|---|---|
| Clés | Une clé par ressource : `['moi']`, `['annees']`, `['formations', anneeId]`, `['sessions', sessionId, 'copies']`… liste complète dans `contrats-api.md` |
| Invalidation | Ciblée après chaque écriture (table « Invalide » de chaque action dans les fiches) |
| Données globales | Aucune donnée métier dans un état global ; seul l'état d'interface (langue, contexte) est global |
| Client | `apiClient` : préfixe `/api/v1`, `credentials: 'include'`, en-tête `Accept-Language`, validation Zod de chaque réponse en développement et en test, transformation des erreurs `{ code, message, champ?, params? }` |
| 401 | Redirection vers `/connexion?retour=<adresse>` |
| 403 | Page `AccesRefuse` |
| Erreur réseau | Notification « Le serveur ne répond pas. Vérifiez la connexion au réseau de la faculté. » avec « Réessayer » |

## 8. Critères d'acceptation et tests du cadre commun

| Identifiant | Critère | Niveau de test | Titre du test |
|---|---|---|---|
| CA-CC-01 | Sans droit : pas d'entrée de menu ; adresse tapée → « Accès refusé » | Unitaire + fonctionnel `@fumee` | « Cadre commun critère 1 — menu et garde selon les droits » |
| CA-CC-02 | FR ↔ EN sans rechargement ni perte de saisie | Fonctionnel `@fumee` | « Cadre commun critère 2 — bascule de langue » |
| CA-CC-03 | `?detail=42` ouvre la fenêtre ; « Précédent » la ferme | Fonctionnel | « Cadre commun critère 3 — fenêtre dans l'adresse » |
| CA-CC-04 | 409 `VERSION_PERIMEE` : message et « Recharger », saisie conservée | Unitaire | « Cadre commun critère 4 — conflit de version » |
| CA-CC-05 | Aucune erreur grave axe-core sur gabarit, connexion, tableau de bord | Fonctionnel `@fumee` | « Cadre commun critère 5 — accessibilité » |
| CA-CC-06 | 1366 × 768 sans défilement horizontal | Fonctionnel | « Cadre commun critère 6 — résolution minimale » |
| CA-CC-07 | Menu conforme à V00 : ordre, libellés français et anglais, sous-rubriques | Unitaire (instantané des libellés) | « Cadre commun critère 7 — menu V00 » |
| CA-CC-08 | Sélecteur de contexte : une suggestion remplit toutes les listes et l'adresse ; changer une liste vide celles de droite | Unitaire | « Cadre commun critère 8 — sélecteur V45 » |
| CA-CC-09 | `ConfirmationSensible` : bouton rouge inactif tant que le mot exigé n'est pas tapé | Unitaire | « Cadre commun critère 9 — confirmation V39 » |
| CA-CC-10 | 401 → `/connexion?retour=…` puis retour à la page après reconnexion | Fonctionnel | « Cadre commun critère 10 — session expirée » |

## Annexe A — Écran → fonctions qui rendent l'entrée de menu visible

| Écran | Fonctions (au moins un droit) |
|---|---|
| É-02 | toujours visible pour un utilisateur connecté |
| É-03 | F-01, F-02, F-03, F-06 |
| É-04 | F-05 |
| É-05 | F-06, F-07, F-17 |
| É-06 | F-08, F-08bis, F-09 |
| É-08 | F-15 |
| É-09 | F-16, F-17, F-18, F-19 |
| É-10 | F-20, F-22 |
| É-11 | F-23, F-24 |
| É-12 | F-25, F-26 |
| É-13 | F-27, F-28 |
| É-14 | F-29 |
| É-17 | F-41, F-43, F-44 |
| É-19 | F-49, F-67 |
| É-20 comptes | F-52, F-53 ; journal : F-55 ; système : F-56 |
| É-21 | F-57 |
| É-25 | F-61 |
| É-27 | F-71 |

## Questions ouvertes

| Identifiant | Question |
|---|---|
| QW-01 | En phase 1, le responsable de la faculté arrive-t-il sur le tableau de bord ordinaire (É-26 n'existant pas) ? Hypothèse : oui |
