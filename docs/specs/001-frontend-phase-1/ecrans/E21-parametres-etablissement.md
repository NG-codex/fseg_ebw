# Fiche É-21 — Paramètres de l'établissement

| Rubrique | Valeur |
|---|---|
| Route | `/parametrage/etablissement?onglet=identite\|signataires\|pied` ; historique `?historique=1` |
| Profils et droits | Gestionnaire de scolarité (Écriture) ; responsable de la faculté (Validation, libellé « Doyen » dans la maquette) ; responsable des examens (Lecture) |
| Fonctions | F-57 en phase 1 ; F-68 (glossaire de traduction) en évolution ultérieure |
| Règles | RG-41 (en phase 1, la colonne anglaise se saisit à la main) |
| Source | Dossier de conception 0.36, Livre 5, É-21 (pages 181 à 185) |
| Maquettes | `maquettes/E21-V04-etablissement.png` (onglet « Pied de page »), `maquettes/E21-V05-signataires.png` (onglet « Signataires ») |
| Tâches | T565 à T594 |

## 1. Objectif

Définir une fois l'identité qui apparaît sur tous les documents : en-tête, pied de page, logos, signataires. Aucun document ne porte un en-tête écrit dans un gabarit.

## 2. Structure commune (V04 et V05)

| Ordre | Élément | Détail exact |
|---|---|---|
| 1 | Fil d'Ariane | « Accueil / Paramétrage / Paramètres de l'établissement » |
| 2 | Titre | « Paramètres de l'établissement » + badge de statut de la version affichée (« Brouillon », « En attente de validation », « En vigueur ») |
| 3 | Onglets | « Identité et en-tête », « Signataires », « Pied de page » (souligné or) |
| 4 | Disposition | formulaire à gauche (environ 60 %) ; à droite « Aperçu en direct » (environ 40 %) avec badge « Temps réel » |
| 5 | Barre d'actions en bas, pleine largeur | « Enregistrer le brouillon » (gris), « Soumettre pour validation » (plein vert ; gestionnaire de scolarité) ; séparateur ; « Doyen : » + « Valider » (plein vert foncé ; responsable de la faculté) |
| 6 | Historique (fiche) | lien « Historique des versions » sous les onglets : fenêtre lg (version, date d'effet, auteur, validé par, « Voir ») |

L'aperçu est une image renvoyée par le serveur (`POST /etablissement/apercu` avec le brouillon en cours → PNG), rafraîchie 600 millisecondes après la dernière frappe. L'interface ne reproduit pas le gabarit.

## 3. Onglet « Identité et en-tête » (non dessiné ; champs de la fiche)

| Champ | Type | Règle | Message |
|---|---|---|---|
| Langue de saisie | radio : français (par défaut), anglais | — | — |
| Nom de l'université | texte + colonne anglaise | obligatoire dans la langue de saisie ; anglais saisi à la main en phase 1 | « Le nom de l'université est obligatoire. » |
| Nom de la faculté | idem | idem | — |
| Sigle de l'université, sigle de la faculté | texte, majuscules forcées | obligatoires, non traduits | — |
| Lignes d'en-tête | tableau de 1 à 8 lignes : « Texte saisi (français) » / « Traduction anglaise » ; boutons « + Ajouter une ligne », monter, descendre, supprimer ; casse conservée | au moins 1, au plus 8 | « L'en-tête comporte au plus 8 lignes. » |
| Disposition | deux cartes radio : « Français à gauche · logo au centre · anglais à droite » (par défaut), « Logo · texte · logo » | — | — |
| Logo central (ou logos gauche et droit) | dépôt d'image PNG ou JPG, aperçu, recadrage carré proposé | 2 Mo au plus ; 300 × 300 pixels au moins (contrôlé dans le navigateur avant l'envoi) | « Image trop petite : 300 × 300 pixels minimum pour une impression nette. » ; « L'image dépasse 2 Mo. » |
| Second logo central | facultatif ; imprimé à droite du premier, séparé d'un filet | mêmes règles | — |
| Ligne de coordonnées | texte (« BP 118 Ebolowa \| Tél. … \| courriel ») | — | — |
| Date d'effet | date | supérieure ou égale à aujourd'hui | « La date d'effet ne peut pas être passée. » |

Exemple pré-rempli pour une première installation (données de la Faculté) : « RÉPUBLIQUE DU CAMEROUN » / « REPUBLIC OF CAMEROON » ; « Paix – Travail – Patrie » / « Peace – Work – Fatherland » ; « UNIVERSITÉ D'EBOLOWA » / « THE UNIVERSITY OF EBOLOWA » ; « FACULTÉ DES SCIENCES ÉCONOMIQUES ET DE GESTION » / « FACULTY OF ECONOMICS AND MANAGEMENT ».

Phase 1 : pas de pastille d'origine ni de bouton « Corriger » liés à la traduction automatique ; la colonne anglaise est un champ ordinaire.

## 4. Onglet « Pied de page » (maquette V04)

### 4.1 Carte « 1. Lignes communes à tous les documents »

Sous-titre « 3 lignes au plus. Saisissez en français : la traduction anglaise est proposée automatiquement. » (phase 1 : « 3 lignes au plus. Saisissez le texte français et sa traduction anglaise. ») ; bouton « + Ajouter une ligne ». Tableau « Texte saisi (français) » / « Traduction anglaise » (« BP 755 Ebolowa – Tél. : (+237) 222 00 00 00 » / « PO Box 755 Ebolowa – Tel.: (+237) 222 00 00 00 »). Sous la traduction, dans la maquette, badge « Traduction automatique – à relire » et lien « ✎ Corriger » : évolution ultérieure, absents en phase 1.

« Choix de disposition » : deux cartes radio avec vignette : « Français à gauche · anglais à droite » (choisie, bordure verte), « Une ligne centrée ».

### 4.2 Carte « 2. Mention propre à chaque type de document »

Sous-titre « Laissez une ligne vide si aucune mention spécifique n'est requise. ». Tableau : Type de document, Mention (français), Mention (anglais). Lignes : PV des notes (« Document officiel – toute rature… » / « Official document – any erasure… »), PV semestriel de synthèse, PV annuel de synthèse, PV récapitulatif du cycle, Relevé de notes (« Il n'est délivré qu'un seul exemplaire du présent relevé. Toute rature ou surcharge l'annule. » / « Only one copy of this transcript is issued. Any erasure renders it void. »), Attestation, Listes. Champ vide : texte indicatif « Aucune mention » / « No notice ».

### 4.3 Carte « 3. Éléments automatiques »

Une ligne par élément : case à cocher + libellé + liste de position (Gauche, Centre, Droite) : « Pagination « Page x/y » » (Droite), « Date d'édition » (Gauche), « Référence du calcul » (Gauche), « Version de l'en-tête » (Centre, décochée), « Empreinte du document définitif » (Droite, décochée).

### 4.4 Aperçu « Aperçu en direct — Bas de page A4 »

Liste « Aperçu pour : » (types de document, « Relevé de notes ») ; image du bas de page : fin du tableau de résultats, zone de signature « LE DOYEN » avec cachet, lignes de pied français à gauche et anglais à droite, mention du type, « Édité le : 25/03/2027 · Réf. calcul : EXE-2027-0325-014 », « Page 1/2 ».

## 5. Onglet « Signataires » (maquette V05)

| Ordre | Élément | Détail exact |
|---|---|---|
| 1 | Tableau des types de document | colonnes : Type de document, Signataires (ordre d'affichage) (« 1. Président du jury · 2. LE DOYEN »), Action (« Modifier » contour ; badge « En édition » sur la ligne ouverte) |
| 2 | Ligne ouverte (« PV des notes ») | sous la ligne, liste ordonnée des signataires : numéro, qualité en gras (« Le Président du jury »), traduction en dessous (« The President of the Jury »), champ du nom (« Pr. Essono M. ») ; à droite flèches monter et descendre et bouton « Supprimer » (contour rouge, icône corbeille) ; dessous « + Ajouter un signataire » |
| 3 | Lignes fermées | PV semestriel de synthèse (« 1. LE DOYEN »), PV annuel de synthèse (« 1. LE DOYEN »), Liste des admis (« 1. Président du jury · 2. LE DOYEN »), Relevé de notes (« 1. Service des diplômes (visa) · 2. Directeur des affaires académiques (visa) · 3. LE DOYEN ») |
| 4 | Aperçu « Aperçu — Bas de page du PV » + badge du type (« PV des notes ») | fin de tableau d'exemple, « Fait à Ebolowa, le ___ / ___ / 2026 », cadres de signature côte à côte (qualité française, anglaise, nom), « Emplacement du cachet / Official Stamp », ligne de coordonnées |

Fenêtre md « Ajouter un signataire » (`FenetreFormulaire` md) : « Qualité * » (français), « Qualité en anglais * » (saisie à la main en phase 1), « Nom ». Retirer : `ConfirmationSensible` simple.

Remarque de fidélité : le gabarit G1 (procès-verbal des notes par matière) ne porte **aucune** zone de signature depuis la décision du 07/12/2026 (Livre 6). La ligne « PV des notes » de cet onglet sert donc aux autres procès-verbaux ; question QW-07.

## 6. Actions

| Action | Droit | Condition | Appel | Effet |
|---|---|---|---|---|
| Enregistrer le brouillon | F-57 E | formulaire valide | `POST /etablissement/versions` (ou `PATCH` du brouillon) | « Brouillon enregistré. » |
| Déposer un logo | F-57 E | contrôles du navigateur passés | `POST /etablissement/logos` (multipart) | aperçu mis à jour |
| Soumettre pour validation | F-57 E | brouillon enregistré | `POST /etablissement/versions/{id}/soumettre` | « En attente de validation » |
| Valider | F-57 V | version en attente | `ConfirmationSensible` (« Cette version deviendra l'en-tête de tous les documents édités à partir du 15/12/2026. ») → `POST /etablissement/versions/{id}/valider` | « En vigueur » à la date d'effet |

Invalidations : `['etablissement']`, `['etablissement', 'versions']`, `['etablissement', 'entete-public']`, `['tableau-de-bord']`.

## 7. Critères d'acceptation et tests

| Identifiant | Critère | Niveau | Titre du test |
|---|---|---|---|
| CA-E21-01 | Après validation d'une nouvelle version, trois types de document édités portent le nouvel en-tête | Fonctionnel sur le vrai serveur | « É-21 critère 1 — en-tête appliqué » |
| CA-E21-03 | Logo de 150 × 150 refusé avec le message, sans envoi | Unitaire | « É-21 critère 3 — taille du logo » |
| CA-E21-04 | 8 lignes de 60 caractères : aucun texte coupé dans l'aperçu (contrôle visuel sur l'image du serveur) | Fonctionnel | « É-21 critère 4 — en-tête long » |
| CA-E21-07 | Disposition par défaut : français à gauche, logo au centre, anglais à droite | Unitaire (valeur par défaut) | « É-21 critère 7 — disposition par défaut » |
| CA-E21-09 | Pied de page et mentions par type modifiables ; aperçu selon le type choisi | Unitaire | « É-21 critère 9 — pied de page » |
| CA-E21-10 | Signataires : ajout, ordre, suppression ; aperçu mis à jour | Unitaire | « É-21 critère 10 — signataires » |
| CA-E21-11 | Le gestionnaire de scolarité n'a pas « Valider » ; le responsable de la faculté ne modifie pas | Unitaire | « É-21 critère 11 — séparation des rôles » |
| CA-E21-12 | Conformité à V04 et V05 | Fonctionnel (comparaison visuelle) | « É-21 critère 12 — maquettes V04 V05 » |

Les critères 5, 6 et 8 de la fiche (traduction automatique) relèvent d'une évolution ultérieure.

## 8. Question ouverte

| Identifiant | Question |
|---|---|
| QW-07 | La ligne « PV des notes » de l'onglet Signataires (V05) contredit la décision du 07/12/2026 (G1 sans signature). Hypothèse : la ligne est conservée pour les autres procès-verbaux et ignorée par le gabarit G1 |
