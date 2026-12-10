# Édition G1 — Procès-verbal des notes par matière

| Élément | Valeur |
|---|---|
| Type de document | `RESULTATS_MATIERE` |
| Gabarit serveur | `gabarits/pv.html` (famille des procès-verbaux) et `gabarits/_entete.html` (en-tête commun) |
| Titre imprimé | « PROCÈS VERBAL DES NOTES » |
| Format | A4 portrait (décision de la faculté du 07/12/2026) |
| Formats de sortie | PDF, Excel |
| Profil qui édite | Responsable des examens (droit E sur F-34) ; consultation par le Responsable de la faculté et le Gestionnaire de scolarité selon `habilitations.yaml` |
| Écrans d'où on l'édite | É-17 Centre d'éditions (carte « Procès-verbaux », entrée « PV des notes ») ; É-14 Résultats, onglet « Par matière », bouton « Imprimer les résultats de la matière » |
| Paramètres | année académique, session, formation (cycle, niveau, spécialité), unité d'enseignement **ou** matière, langue (français, anglais ou bilingue selon le paramètre du type, question Q59), case « Édition définitive » |
| Règles de gestion | RG-01 (note de travaux dirigés), RG-02 (note finale), RG-04 (arrondi), RG-05 et RG-06 (décision), RG-07 (anonymat, imprimé après levée), RG-13 (note délibérée), RG-27 (cote et mention), RG-28 (répartition par tranches), RG-40 (enseignant responsable), RG-47 (redoublants et dettes) |
| Sources | Dossier de conception détaillée 0.36, Livre 6 (pages 219 à 225 : éléments communs, famille des procès-verbaux, G1, règles de mise en page, bloc d'en-tête commun) ; cahier d'analyse 0.27, édition E-07 et document observé (page 141) |
| Maquettes | `maquettes/G1-pv-notes-matiere-definitif.png`, `maquettes/G1-pv-notes-matiere-provisoire.png`, `maquettes/G1-detail-entete-cartouche.png`, `maquettes/G1-detail-statistiques-pied.png` |
| Tâches | T625 à T644 |

Le document est produit par le serveur (rendu Chromium d'un gabarit HTML). Le frontend ne dessine pas le procès-verbal : il recueille les paramètres, demande l'édition, suit son état, propose le téléchargement et affiche les raisons de refus. Cette fiche décrit néanmoins le document élément par élément, parce que :

1. les tests fonctionnels du frontend vérifient le contenu du PDF reçu (extraction du texte) pour les critères marqués « document » ;
2. le serveur fictif (Mock Service Worker) doit renvoyer un PDF d'exemple fidèle, utilisé dans les captures du guide ;
3. l'aperçu des paramètres dans la fenêtre d'édition doit annoncer exactement ce qui sera imprimé (cartouche).

## 1. Ce qu'est le document

Un procès-verbal par matière. Demandé pour une unité d'enseignement, il produit **un procès-verbal par matière de l'unité**, dans un seul fichier PDF, chacun commençant sur une nouvelle page avec sa propre pagination (« Page 1/2 » puis « Page 1/1 » pour la matière suivante, etc.). Il alimente plus tard le procès-verbal semestriel de synthèse (G2, phase 2).

## 2. Mise en page, de haut en bas (maquette page 224)

### 2.1 Date d'édition

En haut à droite, au-dessus de l'en-tête : « Édition du : 18/02/2027 » (date du serveur, format JJ/MM/AAAA). Elle n'est pas une « date » au sens de la décision du 07/12/2026, qui supprime seulement la date de signature.

### 2.2 En-tête (bloc commun `_entete.html`)

Construit à partir de la version en vigueur de l'établissement (écran É-21) ; aucun texte n'est écrit dans le gabarit.

| Zone | Contenu de la maquette |
|---|---|
| Colonne gauche (française), centrée | « RÉPUBLIQUE DU CAMEROUN » ; « Paix – Travail – Patrie » en italique ; court filet ; « UNIVERSITÉ D'EBOLOWA » en plus grand ; court filet ; « FACULTÉ DES SCIENCES ÉCONOMIQUES ET DE GESTION » |
| Centre | logo de l'université et logo de la faculté côte à côte, séparés d'un filet vertical (logo central et second logo `logoCentreSecondChemin`) |
| Colonne droite (anglaise), centrée | « REPUBLIC OF CAMEROON » ; « Peace – Work – Fatherland » en italique ; « THE UNIVERSITY OF EBOLOWA » ; « FACULTY OF ECONOMICS AND MANAGEMENT » en italique |
| Sous un filet, centré | « BP 118 Ebolowa \| Tél. ……………… \| Email : ……………… » (ligne de coordonnées) |
| Règles | police à empattements dans l'en-tête ; la colonne française est toujours à gauche et l'anglaise à droite, quelle que soit la langue du document ; colonnes de même largeur ; une ligne trop longue passe à la ligne sans être coupée ; la police diminue jusqu'à 7 points au plus pour tenir en 8 lignes |

Un filet épais sépare l'en-tête du titre.

### 2.3 Titre

« PROCÈS VERBAL DES NOTES », centré, en capitales grasses (police sans empattement).

Écart à signaler : le texte du Livre 6 écrit « PROCÈS-VERBAL DES NOTES » (avec trait d'union) pour le titre déduit du niveau, alors que la maquette et l'intitulé de G1 écrivent « PROCÈS VERBAL DES NOTES ». La maquette fait foi ; question QE-01.

### 2.4 Cartouche

Un cadre à coins arrondis, sur deux colonnes, construit à partir des données, jamais saisi.

| Colonne | Ligne | Texte de la maquette (exemple) | Source |
|---|---|---|---|
| Gauche | 1 | « **Cycle :** LICENCE » | formation |
| Gauche | 2 | « **Niveau :** 1 » | formation |
| Gauche | 3 | « **Spécialité :** SCIENCES ÉCONOMIQUES ET GESTION (SEG) » | formation (intitulé complet suivi du sigle entre parenthèses, tel qu'imprimé) |
| Gauche | 4 | « **Semestre :** 2 · **Année académique :** 2026/2027 · » | session, année |
| Gauche | 5 | « **Session :** NORMALE » | session (NORMALE ou RATTRAPAGE) |
| Droite | 1 (gras, plus grand) | « Matière : MAT1402 – MATHÉMATIQUES I · 6 crédits · EE 70 % – TD 30 % » | matière : code, intitulé en capitales, crédits, pondération examen et travaux dirigés |
| Droite | 2 | « UE de rattachement : OAD1402 – OUTILS D'AIDE À LA DÉCISION (11 crédits) — matière 1 sur 2 » | unité d'enseignement (code, intitulé, total des crédits) et rang de la matière dans l'unité |
| Droite | 3 | « **Enseignant responsable :** Dr ESSOMBA Marc » | affectation en cours à la date de la session (RG-40) ; titre, nom en capitales, prénom |

Remarque : « EE » (épreuve écrite), « TD » (travaux dirigés), « UE » (unité d'enseignement) sont les libellés imprimés de la maquette ; ils viennent des catalogues de traduction et ne sont pas réécrits.

La ligne « Établi à partir de » des autres procès-verbaux n'existe pas sur le procès-verbal des notes (Livre 6, famille des procès-verbaux, point 5).

### 2.5 Tableau principal

Ligne d'en-tête en gras, répétée sur chaque page ; cellules encadrées de filets noirs ; aucune ligne d'étudiant coupée entre deux pages ; police sans empattement, 8 à 9 points.

| N° de colonne | En-tête imprimé (maquette) | Contenu | Alignement | Format | Règle |
|---|---|---|---|---|---|
| 1 | « N° » | rang dans la liste, ordre alphabétique des noms | centré | entier | — |
| 2 | « Matricule » | matricule de l'étudiant | gauche | « 26EM0012A » | — |
| 3 | « Noms et prénoms » | nom en capitales, prénoms à la ligne ; badge « R » après le nom pour un redoublant | gauche | « ABANDA Christelle » | RG-47 |
| 4 | « Ano » | numéro d'anonymat de la copie | droite | 4 chiffres, « 0412 » | RG-07 (après levée de l'anonymat) |
| 5 | « EE /20 » | note d'examen ; note délibérée si une décision NOTE_EXAMEN existe | droite | deux décimales, virgule : « 11,50 » ; « 08,00 » (zéro de tête) | RG-13 |
| 6 | « TD /20 » | note de travaux dirigés | droite | « 13,00 » | RG-01 |
| 7 | « Moy /20 » | note finale de la matière, **en gras** | droite | « 11,95 » ; « 09,35 » | RG-02, RG-04 |
| 8 | « Crédit » | crédits acquis dans la matière : crédits de la matière si validée, 0 sinon | droite | « 6 », « 0 » | maquette d'année |
| 9 | « Déc » | décision, **en gras** : « VA » (validée), « NV » (non validée), « AB » (absent) | centré | — | RG-05, RG-06 |
| 10 | « Cote » | cote de la note finale, de « A+ » à « F » | gauche | « C+ », « B- » | RG-27 |
| 11 | « Mention » | mention de la grille, d'« Excellent » à « Échec » (« Passable », « Insuffisant », « Assez-bien », « Bien », « Très bien », « Échec ») | gauche | — | RG-27 |

Écarts à signaler entre le texte et la maquette (la maquette fait foi pour l'apparence, les questions vont à l'équipe serveur) :

- QE-02 : le texte du Livre 6 nomme la colonne 3 « Nom et Prénoms », la maquette « Noms et prénoms ». Retenu : « Noms et prénoms ».
- QE-03 : pour un étudiant absent à l'examen (ligne 3 de la maquette, « ATEBA Sylvie »), la maquette imprime « — » dans « EE /20 », « Moy /20 » et « Cote », « 0 » en crédit, « AB » en décision et une mention vide ; les règles de mise en page disent « cellules vides pour les notes absentes, « AB » pour les absents ». Retenu : la maquette.
- QE-04 : la maquette ne montre ni badge « R » ni section des étudiants en dette, faute de tels étudiants dans l'exemple ; leur rendu ci-dessous suit le texte.

### 2.6 Section « Étudiants en dette inscrits au niveau supérieur »

Présente seulement s'il existe de tels étudiants. Placée après le tableau principal, sous ce titre ; mêmes colonnes, avec le niveau d'inscription indiqué (proposition : entre parenthèses après le nom, par exemple « (inscrit en Licence 2) », question QE-05). Ces étudiants ne comptent pas dans les statistiques de la matière.

### 2.7 Pied de tableau : deux cadres côte à côte

| Cadre | Titre (gras, capitales) | Contenu de la maquette |
|---|---|---|
| Gauche | « STATISTIQUES » | « Inscrits **302** · Présents **296** · Absents **6** · Validés **187** · Taux de réussite **63,18 %** · Moyenne de la matière **10,84** · Note la plus haute **17,25** · Note la plus basse **02,50** » (valeurs en gras) |
| Droite | « RÉPARTITION DES NOTES PAR TRANCHES » | tableau de 10 colonnes : « [0-2[ », « [2-4[ », « [4-6[ », « [6-8[ », « [8-10[ », « [10-12[ », « [12-14[ », « [14-16[ », « [16-18[ », « [18-20] » ; une ligne d'effectifs (« 0 », « 4 », « 14 », « 31 », « 60 », « 82 », « 58 », « 34 », « 13 », « — ») ; un effectif nul de la dernière tranche est imprimé « — » dans la maquette |

Les tranches viennent de `statistiques.tranchesNotes` du jeu de règles (RG-28) ; seules les notes du tableau principal comptent.

### 2.8 Pied de page

Une ligne sous un filet, en petits caractères :

| Position | Texte de la maquette |
|---|---|
| Gauche | « PV des notes · une page par matière · Réf. calcul : EXE-2027-0218-031 » (mention du type et référence de l'exécution du calcul) |
| Centre | « Document officiel · toute rature l'annule » |
| Droite | « Page 1/2 » (pagination propre à chaque matière) |

Les lignes communes du pied (adresse, contacts) et les éléments automatiques viennent du paramétrage de l'établissement (É-21) ; aucun texte de pied n'est écrit dans le gabarit.

### 2.9 Signatures

**Aucune** zone de signature ni de date de signature (décision de la faculté du 07/12/2026, qui remplace la signature de l'enseignant responsable retenue le 03/12/2026). Le nom de l'enseignant responsable reste dans le cartouche. Conséquence sur l'écran É-21 : les signataires configurés pour ce type ne sont pas imprimés (question QW-07 de la fiche É-21).

### 2.10 Statut : provisoire ou définitif

| Statut | Rendu | Condition |
|---|---|---|
| Provisoire | filigrane « PROVISOIRE » en diagonale, gris clair, sur chaque page (maquette page 225) | tant que la session n'est pas délibérée |
| Définitif | sans filigrane ; PDF archivé avec son empreinte SHA-256 et la version d'en-tête utilisée ; référence vérifiable dans « Vérifier un document » (É-17) | session délibérée, publiée ou verrouillée ; en phase 1, voir la question QW-05 |

### 2.11 Règles d'impression

Noir et blanc uniquement, aucun aplat de couleur ni de gris (sauf le filigrane), logos en noir et blanc ; titres et en-têtes de colonnes en gras ; A4 portrait ; notes à deux décimales avec virgule décimale.

### 2.12 Langue

Les libellés fixes (titre, colonnes, cartouche, statistiques, pied) viennent des catalogues de traduction. Les intitulés de matières et d'unités s'impriment dans la langue du document, ou en français à défaut d'intitulé anglais (Q60). Les noms ne sont jamais traduits. En bilingue : « libellé français / libellé anglais ».

### 2.13 Export Excel

Mêmes colonnes et même ordre que le tableau principal, une feuille par matière nommée par le code de la matière, puis une feuille « Dettes » s'il y a lieu ; cartouche en lignes de tête ; notes en nombres (pas en texte) avec deux décimales. Le dossier de conception ne détaille pas cet export : question QE-06.

## 3. Ce que fait le frontend

### 3.1 Depuis le Centre d'éditions (É-17)

| Étape | Comportement | Appel | Message ou état |
|---|---|---|---|
| 1 | Choisir « PV des notes » dans la carte « Procès-verbaux » | — | la fenêtre de paramètres s'ouvre (`?document=RESULTATS_MATIERE`) |
| 2 | Paramètres pré-remplis par le sélecteur de contexte (année, session, formation) ; choisir « Unité d'enseignement » ou « Matière » (bouton segmenté), puis la valeur | `GET /formations/{id}/maquette` (clé `['maquette', formationId]`) | si aucune note n'est calculée pour la matière : avertissement « Aucun résultat calculé pour cette matière : le procès-verbal sera vide. » (question QE-07 : le serveur doit-il refuser ?) |
| 3 | Aperçu du cartouche sous le formulaire (lecture seule) : cycle, niveau, spécialité, semestre, session, année, matière ou unité, nombre de procès-verbaux produits (« 2 procès-verbaux : MAT1402, SIN1401 ») | données déjà en cache | — |
| 4 | Langue : liste « Français », « Anglais », « Bilingue », valeur par défaut = paramètre du type | — | — |
| 5 | Case « Édition définitive » | — | désactivée avec la raison (voir fiche É-17, question QW-05) |
| 6 | Format : « PDF » ou « Excel » | — | — |
| 7 | « Générer » | `POST /editions` `{ type: 'RESULTATS_MATIERE', parametres: {...}, langue, definitive, format }` | bouton en chargement ; à la fin, notification « Procès-verbal généré » et ligne ajoutée dans « Mes dernières éditions » (invalidation de `['editions', 'recentes']`) |
| 8 | Téléchargement | `GET /editions/{id}/fichier` | ouverture du PDF dans un nouvel onglet ; nom de fichier proposé `PV-notes_2026-2027_S2_SN_MAT1402.pdf` (question QE-08) |

Erreurs : 403 `DROIT_INSUFFISANT` → « Vous n'avez pas le droit d'éditer ce document. » ; 409 `ETAT_SESSION_INVALIDE` → message du serveur, case « Édition définitive » décochée ; 422 `REGLE_METIER` → message du serveur dans la fenêtre.

### 3.2 Depuis les Résultats (É-14, onglet « Par matière »)

Le bouton « Imprimer les résultats de la matière » appelle directement `POST /editions` avec la matière affichée, la langue par défaut et `definitive: false`, sans fenêtre ; même retour qu'à l'étape 7.

## 4. Critères d'acceptation

| Identifiant | Critère | Niveau de test | Titre du test |
|---|---|---|---|
| CA-G1-01 | La fenêtre propose « Unité d'enseignement » ou « Matière » ; une unité de deux matières annonce « 2 procès-verbaux » | Unitaire (composant) | « G1 critère 1 — annonce du nombre de procès-verbaux » |
| CA-G1-02 | La requête envoyée contient exactement le type, les paramètres, la langue, le statut et le format choisis | Intégration (Mock Service Worker) | « G1 critère 2 — requête d'édition » |
| CA-G1-03 | Document : le texte du PDF contient « PROCÈS VERBAL DES NOTES », « Cycle : », « Niveau : », « Spécialité : », « Semestre : », « Année académique : », « Session : », « Matière : », « UE de rattachement : », « matière 1 sur 2 », « Enseignant responsable : » | Fonctionnel (`@phase1`) | « G1 critère 3 — cartouche complet » |
| CA-G1-04 | Document : les en-têtes de colonnes sont, dans l'ordre, « N° », « Matricule », « Noms et prénoms », « Ano », « EE /20 », « TD /20 », « Moy /20 », « Crédit », « Déc », « Cote », « Mention » | Fonctionnel | « G1 critère 4 — colonnes » |
| CA-G1-05 | Document : une unité de deux matières produit deux procès-verbaux, le second commence sur une nouvelle page et sa pagination repart à 1 | Fonctionnel | « G1 critère 5 — un procès-verbal par matière » |
| CA-G1-06 | Document : aucun texte « Signature » ni « Fait à » ni zone de date de signature | Fonctionnel | « G1 critère 6 — aucune signature » |
| CA-G1-07 | Document : un procès-verbal provisoire porte « PROVISOIRE » sur chaque page ; un définitif ne le porte pas | Fonctionnel | « G1 critère 7 — filigrane » |
| CA-G1-08 | Document : un redoublant porte « R » après son nom ; un étudiant en dette figure dans la section « Étudiants en dette inscrits au niveau supérieur » et n'est pas compté dans « Inscrits » | Fonctionnel (jeu de données fictif) | « G1 critère 8 — redoublants et dettes » |
| CA-G1-09 | Document : les notes ont deux décimales et une virgule ; un absent a « AB » en décision | Fonctionnel | « G1 critère 9 — format des notes » |
| CA-G1-10 | Document : le cadre « RÉPARTITION DES NOTES PAR TRANCHES » a 10 tranches de « [0-2[ » à « [18-20] » et la somme des effectifs égale « Présents » | Fonctionnel | « G1 critère 10 — tranches » |
| CA-G1-11 | Le bouton d'É-14 génère le procès-verbal de la matière affichée sans fenêtre | Intégration | « G1 critère 11 — impression depuis les résultats » |
| CA-G1-12 | Erreur 403 : message « Vous n'avez pas le droit d'éditer ce document. » | Intégration | « G1 critère 12 — droit insuffisant » |

Les critères « Document » s'appuient sur une extraction du texte du PDF (bibliothèque `pdf-parse` côté tests Playwright) ; ils tournent contre le serveur réel en recette et contre le PDF d'exemple du serveur fictif en intégration continue.

## 5. Données fictives

Le PDF d'exemple du serveur fictif reprend les valeurs de la maquette (matricules « 26EM… », noms d'exemple de la maquette, qui sont fictifs). Aucune donnée réelle d'étudiant ne doit être placée dans le dépôt (le dépôt est public).

## 6. Questions ouvertes

| Identifiant | Question | Hypothèse retenue |
|---|---|---|
| QE-01 | Titre : « PROCÈS VERBAL DES NOTES » (maquette) ou « PROCÈS-VERBAL DES NOTES » (texte) ? | maquette |
| QE-02 | Colonne « Noms et prénoms » (maquette) ou « Nom et Prénoms » (texte) ? | maquette |
| QE-03 | Absent : « — » (maquette) ou cellule vide (règles de mise en page) ? | maquette |
| QE-04 | Rendu du badge « R » non montré par la maquette | « R » en gras après le nom, séparé d'une espace |
| QE-05 | Où indiquer le niveau d'inscription d'un étudiant en dette ? | entre parenthèses après le nom |
| QE-06 | Contenu exact de l'export Excel | une feuille par matière |
| QE-07 | Le serveur refuse-t-il une édition sans résultat calculé ? | non, procès-verbal vide avec avertissement |
| QE-08 | Nom du fichier téléchargé | `PV-notes_<année>_<semestre>_<session>_<code matière>.pdf` |
