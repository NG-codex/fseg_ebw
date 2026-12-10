# Éditions de la phase 1 — Listes

| Élément | Valeur |
|---|---|
| Documents couverts | liste des étudiants, liste des étudiants autorisés à composer, notes de travaux dirigés par matière, liste de contrôle des associations (anonymats et noms, confidentielle), liste de contrôle des notes (anonymats et notes), liste des matières, en-têtes non rattachés (interne), liste des moratoires (sous réserve) |
| Gabarits serveur | un gabarit HTML par type dans `gabarits/`, avec l'en-tête commun `gabarits/_entete.html` |
| Format | A4 **portrait** pour toutes les listes (Livre 6, règles de mise en page) |
| Sources | Dossier de conception détaillée 0.36 : Livre 6 (éléments communs, G8 « Listes de travail », règles de mise en page, bloc d'en-tête commun), catalogue d'É-17 (pages 167 et 168), écrans É-06, É-08, É-09, É-10, É-11, É-25 ; cahier d'analyse 0.27, tableau des éditions (pages 141 à 143, éditions E-01, E-03 à E-06, E-18, E-26) |
| Maquettes | le dossier de conception ne contient **aucune maquette dédiée** aux listes ; les éléments communs (en-tête, date d'édition, titre, cartouche, pied) sont ceux de la maquette du procès-verbal des notes (`maquettes/G1-detail-entete-cartouche.png`, `maquettes/G1-detail-statistiques-pied.png`). Pour les deux listes de contrôle, le « modèle actuel de la faculté est conservé ; seul l'en-tête change » (décision du 07/12/2026) : le modèle papier actuel n'est pas dans les fichiers du projet (question QL-01) |
| Tâches | T645 à T674 |

## 1. Phase de chaque liste

| Édition du cahier d'analyse | Type de document | Phase (cahier) | Livrée en phase 1 |
|---|---|---|---|
| E-01 Liste des étudiants | `LISTE_ETUDIANTS` | 1 | oui |
| E-02 Liste des paiements | `LISTE_PAIEMENTS` | 3 | **non** (le gabarit est préparé par la tâche I1-10 du dossier de conception, mais l'édition n'est pas proposée) |
| E-03 Liste des étudiants autorisés à composer | `LISTE_AUTORISES` | 1 | oui |
| E-04 Notes de travaux dirigés par matière | `NOTES_TD` | 1 | oui |
| E-05 Liste anonymats et noms | `LISTE_ANONYMATS` | 1 | oui |
| E-06 Liste anonymats et notes | `LISTE_NOTES_ANONYMAT` | 1 | oui |
| E-18 Liste des matières | `LISTE_MATIERES` | 1 | oui |
| E-26 En-têtes non rattachés (interne) | aucun type dans l'énumération `TypeDocument` | 1 | oui, depuis l'écran É-10 (question QW-09) |
| — Moratoires | `LISTE_MORATOIRES` | absente du tableau du cahier | oui par hypothèse (question QW-08) |

## 2. Éléments communs à toutes les listes

| Élément | Contenu | Source |
|---|---|---|
| Date d'édition | en haut à droite : « Édition du : JJ/MM/AAAA » ; pour la liste des autorisés, **avec l'heure** : « Édition du : 18/02/2027 à 14:18 » (la liste évolue avec les paiements, É-08) | date du serveur |
| En-tête | bloc commun identique à celui du procès-verbal des notes (voir `G1-pv-notes-matiere.md` § 2.2) | établissement, version en vigueur (É-21) |
| Titre | centré, capitales grasses (titres en § 3) | catalogues de traduction |
| Cartouche | cadre sous le titre ; éléments propres à chaque liste (§ 3) ; jamais saisi | données |
| Tableau | en-têtes de colonnes en gras, répétés sur chaque page ; filets noirs ; police sans empattement 8 à 9 points ; aucune ligne coupée entre deux pages | — |
| Pied | à gauche, le libellé du type de document ; au centre, la mention propre au type (par exemple « CONFIDENTIEL — Responsable des examens ») ; à droite « Page x/y » | établissement (É-21) et type |
| Couleur | noir et blanc uniquement | règles de mise en page |
| Notes | deux décimales, virgule décimale | règles de mise en page |
| Langue | libellés fixes depuis les catalogues de traduction ; noms jamais traduits | Q59, Q60 |
| Excel | mêmes colonnes dans le même ordre, cartouche en lignes de tête, nombres en nombres | catalogue d'É-17 |

Proposition de titres imprimés (le dossier de conception ne les écrit pas ; question QL-02) : ils reprennent le libellé du catalogue en capitales.

## 3. Fiche de chaque liste

### 3.1 Liste des étudiants (`LISTE_ETUDIANTS`, E-01)

| Élément | Valeur |
|---|---|
| Profil qui édite | Gestionnaire de scolarité |
| Écrans d'où on l'édite | É-17 (carte « Listes ») seulement : la maquette V16 de l'écran É-06 n'a pas de bouton d'impression |
| Paramètres | année académique, niveau, filière |
| Titre proposé | « LISTE DES ÉTUDIANTS » |
| Cartouche | Cycle, Niveau, Spécialité, Année académique |
| Colonnes (cahier E-01) | N°, Matricule, Noms et prénoms, Sexe, Date de naissance, Filière |
| Tri | ordre alphabétique des noms |
| Pied de tableau | « Effectif : n » |
| Formats | PDF, Excel |

### 3.2 Liste des étudiants autorisés à composer (`LISTE_AUTORISES`, E-03)

| Élément | Valeur |
|---|---|
| Profil qui édite | Gestionnaire de scolarité ; lecture : Opérateur de saisie des en-têtes, Responsable des examens, Responsable de la faculté |
| Écrans d'où on l'édite | É-08 Autorisations à composer, boutons « Imprimer (PDF) » et « Exporter (Excel) » ; É-17 |
| Paramètres | semestre (1 ou 2), niveau, filière |
| Titre proposé | « LISTE DES ÉTUDIANTS AUTORISÉS À COMPOSER » |
| Cartouche | Cycle, Niveau, Spécialité, Semestre, Année académique |
| Colonnes (É-08) | N°, Matricule, Noms et prénoms, Total payé, Seuil, Reste à payer, Moratoire (« Moratoire n° … jusqu'au … » si l'étudiant est autorisé par moratoire, RG-29) |
| Deuxième partie | « Liste complémentaire des étudiants non autorisés » (cahier E-03), mêmes colonnes, sur une nouvelle page |
| Montants | en francs CFA, séparateur de milliers espace : « 25 000 » |
| Règle | calcul à la volée sur les paiements validés et le seuil du jeu de règles en vigueur (RG-08, RG-09) |
| Critère du dossier | « PDF conforme au gabarit LISTE_AUTORISES avec en-tête et pagination » (É-08 critère 3) |

### 3.3 Notes de travaux dirigés par matière (`NOTES_TD`, E-04)

| Élément | Valeur |
|---|---|
| Profil qui édite | Opérateur de saisie des en-têtes ; lecture : Responsable des examens |
| Écrans d'où on l'édite | É-09 Notes de travaux dirigés, bouton « Imprimer » (F-19) ; É-17 |
| Paramètres | matière (et session, déduite du contexte) |
| Titre proposé | « NOTES DE TRAVAUX DIRIGÉS » |
| Cartouche (cahier E-04 et É-09) | Année académique, Semestre, Formation, Unité d'enseignement, Matière (code et intitulé), Enseignant responsable, Chargé(s) de travaux dirigés ; statut de la matière (« En saisie » ou « Validée par … le … ») |
| Colonnes, variante habituelle (V27) | N°, Matricule, Noms et prénoms, Présence et participation (/8), Contrôle continu (/12), Total (/20) |
| Colonnes, variante « contrôle continu seul » (V27b) | N°, Matricule, Noms et prénoms, Contrôle continu (/20) |
| Cellule non saisie | vide (différente de 0) |
| Bas de page | zone « Signature de l'enseignant » (cahier E-04) |
| Statut | filigrane « PROVISOIRE » tant que les notes ne sont pas validées par le responsable des examens (proposition, question QL-03) |

### 3.4 Liste de contrôle des associations (`LISTE_ANONYMATS`, E-05, G8)

| Élément | Valeur |
|---|---|
| Profil qui édite | Responsable des examens **seulement** |
| Écrans d'où on l'édite | É-10 En-têtes de copies, carte « Liste de contrôle » (badge « 🔒 CONFIDENTIEL »), bouton plein « Imprimer la liste de contrôle anonymat + matricule + nom » ; É-17 |
| Paramètres | épreuve |
| Titre proposé | « LISTE DE CONTRÔLE DES ASSOCIATIONS » |
| Cartouche | Année académique, Session, Semestre, Formation, Matière (code et intitulé), Épreuve |
| Colonnes (G8) | Ano, Matricule, Noms et prénoms |
| Tri | numéro d'anonymat croissant |
| Mention obligatoire | « CONFIDENTIEL — Responsable des examens » (en tête et en pied de chaque page ; É-10 critère 7) |
| Usage | pointée contre les en-têtes de copies (RG-31) |
| Protection | le bouton n'est jamais rendu pour un autre profil ; le serveur refuse avec 403 ; le fichier n'est pas mis en cache par le navigateur (en-tête `Cache-Control: no-store` attendu du serveur) |

### 3.5 Liste de contrôle des notes (`LISTE_NOTES_ANONYMAT`, E-06, G8)

| Élément | Valeur |
|---|---|
| Profil qui édite | Opérateur de saisie des notes ; lecture : Responsable des examens |
| Écrans d'où on l'édite | É-11 Notes par anonymat, bouton « Imprimer la liste de contrôle » ; É-17 |
| Paramètres | épreuve |
| Titre proposé | « LISTE DE CONTRÔLE DES NOTES » |
| Cartouche | Année académique, Session, Semestre, Matière (code et intitulé), Épreuve — **sans** formation nominative ni aucun nom d'étudiant |
| Colonnes (G8) | Ano, Note |
| Tri | numéro d'anonymat croissant |
| Usage | pointée contre la fiche de report de l'enseignant (RG-31) |
| Règle d'anonymat | aucun matricule ni nom ; le test vérifie l'absence de tout motif de matricule dans le texte du PDF |

### 3.6 Liste des matières (`LISTE_MATIERES`, E-18)

| Élément | Valeur |
|---|---|
| Profil qui édite | Gestionnaire de scolarité |
| Écrans d'où on l'édite | É-17 ; É-03, vue de la maquette d'une formation (V07), bouton contour « Imprimer » |
| Paramètres | année, formation, semestre |
| Titre proposé | « LISTE DES MATIÈRES » |
| Cartouche | Cycle, Niveau, Spécialité, Semestre, Année académique |
| Colonnes (cahier E-18) | Code, Intitulé, Unité d'enseignement, Crédits, Enseignant |
| Regroupement | par unité d'enseignement (proposition, question QL-04) |
| Enseignant manquant | « Sans responsable » |

### 3.7 En-têtes non rattachés (E-26, interne)

| Élément | Valeur |
|---|---|
| Profil qui édite | Responsable des examens, Gestionnaire de scolarité |
| Écran d'où on l'édite | É-10, panneau « En-têtes non rattachés » (bouton « Imprimer », proposition) |
| Paramètres | épreuve |
| Titre proposé | « EN-TÊTES NON RATTACHÉS » |
| Colonnes (cahier E-26 et É-10) | Ano, Matricule tel qu'écrit |
| Mention obligatoire | « USAGE INTERNE » ; jamais sur un document publié |

### 3.8 Liste des moratoires (`LISTE_MORATOIRES`, sous réserve de QW-08)

| Élément | Valeur |
|---|---|
| Profil qui édite | Gestionnaire de scolarité |
| Écrans d'où on l'édite | É-25 onglet « Moratoires », carte « Décisions de moratoire », boutons contour « Imprimer » et « Exporter Excel » ; É-17 |
| Paramètres | année, statut |
| Titre proposé | « LISTE DES MORATOIRES » |
| Colonnes (reprises du tableau de l'écran É-25) | N°, Matricule, Noms et prénoms, Formation, Référence de la décision, Date, Échéance, Semestres, Montant, Statut, Validé par |
| Mention | « USAGE INTERNE » (proposition) |

## 4. Ce que fait le frontend

Le parcours est celui du procès-verbal (fiche G1 § 3.1) : fenêtre de paramètres pré-remplie depuis le sélecteur de contexte, `POST /editions` avec `{ type, parametres, langue, format }` (pas de case « Édition définitive » pour les listes), notification, ligne dans « Mes dernières éditions », téléchargement. Depuis un écran métier (É-08, É-09, É-10, É-11, É-25), le bouton d'impression appelle `POST /editions` directement avec les paramètres de l'écran, sans fenêtre.

## 5. Critères d'acceptation

| Identifiant | Critère | Niveau de test | Titre du test |
|---|---|---|---|
| CA-LST-01 | Le catalogue de la phase 1 ne propose pas la liste des paiements | Intégration | « Listes critère 1 — catalogue de la phase 1 » |
| CA-LST-02 | Document : chaque liste porte l'en-tête de l'établissement, la date d'édition et « Page x/y » | Fonctionnel (`@phase1`) | « Listes critère 2 — éléments communs » |
| CA-LST-03 | Document : la liste des autorisés porte l'heure d'édition et une partie « non autorisés » sur une nouvelle page ; un étudiant autorisé par moratoire porte « Moratoire n° … jusqu'au … » | Fonctionnel | « Listes critère 3 — autorisés à composer » |
| CA-LST-04 | Document : la liste de contrôle des associations porte « CONFIDENTIEL — Responsable des examens » sur chaque page | Fonctionnel | « Listes critère 4 — mention confidentielle » |
| CA-LST-05 | Le bouton de la liste de contrôle des associations n'existe pas pour l'opérateur de saisie des en-têtes ni pour l'opérateur de saisie des notes | Intégration | « Listes critère 5 — liste confidentielle réservée » |
| CA-LST-06 | Document : la liste de contrôle des notes ne contient aucun matricule ni nom | Fonctionnel | « Listes critère 6 — anonymat de la liste des notes » |
| CA-LST-07 | Document : les notes de travaux dirigés d'une matière en contrôle continu seul n'ont qu'une colonne de note « Contrôle continu (/20) » | Fonctionnel | « Listes critère 7 — variante contrôle continu seul » |
| CA-LST-08 | Document : la liste des notes de travaux dirigés porte une zone « Signature de l'enseignant » | Fonctionnel | « Listes critère 8 — signature de l'enseignant » |
| CA-LST-09 | Chaque bouton d'impression d'un écran métier envoie le bon type et les paramètres de l'écran | Intégration | « Listes critère 9 — impression depuis les écrans » |
| CA-LST-10 | Excel : mêmes colonnes et même ordre que le PDF | Fonctionnel | « Listes critère 10 — export Excel » |

## 6. Questions ouvertes

| Identifiant | Question | Hypothèse retenue |
|---|---|---|
| QL-01 | Peut-on obtenir le modèle papier actuel des deux listes de contrôle (« modèle actuel conservé ») ? | colonnes de G8 et éléments communs |
| QL-02 | Titres imprimés des listes | libellé du catalogue en capitales |
| QL-03 | Les notes de travaux dirigés non validées portent-elles le filigrane « PROVISOIRE » ? | oui |
| QL-04 | La liste des matières est-elle regroupée par unité d'enseignement ? | oui |
| QW-08 | La liste des moratoires est-elle livrée en phase 1 ? | oui |
| QW-09 | Quel type de document pour les en-têtes non rattachés (absent de l'énumération `TypeDocument`) ? | ajouter `LISTE_EN_TETES_NON_RATTACHES`, à confirmer par l'équipe serveur |
