# É-27 Paramétrage par modèle Excel

- **Route** : `/parametrage/fichier` ; historique des imports de paramétrage `/parametrage/fichier/historique`
- **Profils** : GS (E), ADM (E, feuille « Comptes » seulement), RE et RF (L : télécharger le modèle rempli, consulter l'historique ; ils valident ensuite, sur les écrans habituels, ce que l'import a proposé)
- **Fonctions** : F-71 ; chaque feuille applique aussi la fonction de l'écran qu'elle remplace : F-01, F-02, F-03, F-05, F-49, F-50, F-52, F-53, F-57, F-66, F-67
- **Règles** : RG-45 ; et, feuille par feuille, celles des écrans remplacés (RG-02, RG-05, RG-32, RG-40, RG-41)
- **Objectif** : permettre de faire **tout le paramétrage d'une année** dans un seul classeur Excel produit par l'application, de le faire remplir ou relire hors de l'application (par la scolarité, un chef de département), puis de le recharger, avec le même niveau de contrôle que la saisie écran par écran.

## Principe

1. L'application **génère** le classeur : vide (première installation, nouvelle année) ou **pré-rempli** avec le paramétrage actuel de l'année choisie.
2. L'utilisateur le remplit ou le corrige dans Excel ou LibreOffice Calc, sans changer la structure.
3. Il le **recharge** : l'application analyse tout, sans rien écrire, et présente ce qui sera créé, modifié, désactivé ou rejeté, feuille par feuille.
4. Il **valide** : tout est appliqué en une seule transaction, ou rien. Les éléments soumis à validation (règles, en-tête, affectations, année, profils RE et SJ) passent à l'état « proposé », exactement comme s'ils avaient été saisis à l'écran ; ils attendent la validation de RE ou de RF sur leurs écrans habituels.

## Contenu du classeur

Chaque feuille a une ligne de titre protégée, des colonnes obligatoires sur fond jaune pâle, des listes déroulantes (fond vert pâle) alimentées par une feuille cachée « Listes », des colonnes calculées en lecture seule (fond gris) et une colonne « Contrôle » qui affiche « OK » ou le problème détecté par une formule (somme des pondérations, crédits de l'UE…). Les lignes sont identifiées par leur **code**, jamais par un identifiant technique. Une colonne « Actif » (O/N) permet de désactiver un élément : **aucune suppression** n'est possible par fichier.

| Feuille | Contenu (une ligne par…) | Clé | Écran remplacé | Validation ensuite |
| --- | --- | --- | --- | --- |
| Lisez-moi | Mode d'emploi, légende des couleurs, année, version du modèle, date de génération, empreinte | — | — | — |
| Établissement | Paramètre (nom de l'université, de la faculté, sigle, lignes d'en-tête dans la langue de saisie, adresse, boîte postale, téléphone, courriel, mentions de pied de page par type de document) ; la traduction est proposée par l'application (RG-41) | Nom du paramètre | É-21 (V04) | RF |
| Signataires | Type de document, zone de signature, qualité, nom | Type + zone | É-21 (V05) | RF |
| Année | Libellé, dates de début et de fin, dates des semestres | Libellé | É-03 | RF |
| Cycles, Niveaux, Filières, Spécialités | Code, libellé, rattachement (cycle, filière), ordre, niveau d'ouverture de la spécialité, actif | Code | É-03 | — |
| Formations | Niveau, filière, spécialité | Niveau + filière + spécialité | É-03 | — |
| UE | Formation, code, intitulé, intitulé anglais, semestre ; crédits calculés (somme des matières) | Formation + code | É-03 | — |
| Matières | Code de l'UE, code, intitulé, intitulé anglais, crédits, % examen, % TD, % TPE, mode des TD ; contrôle « somme = 100 » | UE + code | É-03 | — |
| Règles | Un paramètre du jeu de règles par ligne : libellé clair, valeur, unité, valeurs permises, valeur par défaut, règle concernée (seuils de validation, arrondi, droits des semestres 1 et 2, délai des requêtes, tranches statistiques, mention du rattrapage…) | Nom du paramètre | É-04 | RE |
| Enseignants | Identifiant, nom, prénoms, grade, département, téléphone, courriel, actif, compte de connexion relié (facultatif, compte existant) | Identifiant | É-19 (V10) | — |
| Affectations | Code de la matière, identifiant de l'enseignant, rôle (responsable, co-intervenant, chargé de TD), groupe de TD, date de début | Matière + enseignant + rôle + groupe | É-19 (V43) | RF |
| Salles | Code, nom, capacité | Code | É-19 | — |
| Campagne | Niveaux ouverts, dates, montant des frais, pièces exigées, format du matricule | Année | É-23 (V12) | RF (ouverture) |
| Comptes | Identifiant, nom, prénoms, courriel, téléphone, profils (codes séparés par des virgules), dates de validité ; **jamais de mot de passe** | Identifiant | É-20 (V37) | RF (profils RE, SJ) |

## Disposition

1. **Générer le modèle** (carte en haut) : année académique ; contenu « Vide » ou « Pré-rempli avec le paramétrage actuel » ; cases à cocher des feuilles à inclure (toutes par défaut) ; langue des libellés de colonnes (FR ou EN) ; bouton « Télécharger le modèle (.xlsx) ».
2. **Charger un modèle rempli** (assistant en trois étapes, comme É-05) :
   1. **Dépôt** : glisser-déposer du fichier (.xlsx, 10 Mo au plus).
   2. **Analyse** : bandeau de synthèse « 14 feuilles · 312 lignes · 41 créations · 18 modifications · 3 désactivations · 250 inchangées · 6 erreurs » ; un onglet par feuille avec des filtres (Créations, Modifications, Désactivations, Erreurs, Inchangées) ; pour une modification, l'ancienne et la nouvelle valeur côte à côte ; pour une erreur, la feuille, la ligne, la colonne et le motif ; une feuille ignorée faute de droit est signalée en gris. Bouton « Télécharger le rapport » (le classeur d'origine avec une colonne « Résultat de l'analyse » ajoutée sur chaque feuille).
   3. **Validation** : récapitulatif ; liste des validations qui seront demandées (« Jeu de règles : validation par le responsable des examens », « En-tête : validation par le responsable de la faculté ») ; case « J'ai vérifié l'analyse » ; bouton « Appliquer le paramétrage » (actif seulement s'il n'y a aucune erreur).
3. **Historique** : date, auteur, fichier, année, résultat, nombre de lignes appliquées, lien vers le rapport.

## Contrôles (à l'analyse, aucune écriture)

- Le fichier vient bien de l'application : feuille « Lisez-moi » présente, version du modèle reconnue, structure des feuilles et des colonnes inchangée ; sinon : « Ce fichier n'a pas la structure du modèle de paramétrage. Téléchargez un modèle neuf depuis cet écran. »
- L'année du fichier existe et n'est pas clôturée.
- Chaque code est unique dans sa feuille ; chaque référence (cycle d'un niveau, UE d'une matière, enseignant d'une affectation, profil d'un compte) existe dans le fichier ou dans la base.
- Matières : % examen + % TD + % TPE = 100 (RG-02) ; crédits > 0 ; une UE a au moins une matière ; crédits de l'UE = somme des crédits de ses matières (RG-05).
- Règles : chaque valeur est contrôlée par le schéma du jeu de règles (types, bornes, valeurs permises) ; une valeur hors liste est refusée avec la liste des valeurs permises.
- Affectations : un seul responsable en cours par matière (RG-40).
- Comptes : profils incompatibles refusés (OSE + OSN, etc.) ; profils sous condition signalés.
- **Garde-fous de l'année en cours (RG-45)** : dès qu'une note est saisie dans un semestre, les crédits, les pondérations et le rattachement des UE et matières de ce semestre ne peuvent plus changer par fichier (seuls les intitulés et la traduction anglaise restent modifiables) ; un jeu de règles déjà figé ne se modifie pas : les nouvelles valeurs créent une nouvelle version du jeu de règles, soumise à validation, qui ne s'applique qu'aux calculs suivants.
- Une cellule vide dans une colonne facultative signifie « pas de changement », jamais « effacer ».

## Actions

| Action | Effet |
| --- | --- |
| Télécharger le modèle | `GET /api/v1/parametrage/modele?annee=&contenu=VIDE|ACTUEL&feuilles=&langue=` → classeur .xlsx généré (ExcelJS) ; journal `MODELE_PARAMETRAGE_GENERE` |
| Analyser | `POST /api/v1/imports` (type `PARAMETRAGE`) → `LotImport` ANALYSE avec le rapport par feuille |
| Télécharger le rapport | `GET /api/v1/imports/{id}/rapport` → le classeur avec la colonne « Résultat de l'analyse » |
| Appliquer | `POST /api/v1/imports/{id}/executer` → une transaction, dans l'ordre des dépendances (établissement, année, cycles, niveaux, filières, spécialités, formations, UE, matières, règles, enseignants, salles, affectations, campagne, comptes) ; journal `PARAMETRAGE_IMPORTE` avec, pour chaque élément, l'ancienne et la nouvelle valeur ; validations demandées créées ; en cas d'erreur, rien n'est écrit |
| Abandonner | Lot ABANDONNE |

## Messages

- « Feuille Matières, ligne 14 : les pondérations font 90 % (70 + 20 + 0) ; elles doivent faire 100 %. »
- « Feuille UE, ligne 6 : l'UE APE1402 déclare 6 crédits, ses matières en totalisent 5. »
- « Feuille Affectations, ligne 22 : la matière POE1401 a déjà un responsable en cours (NGONO Paul). »
- « Feuille Matières, ligne 9 : des notes sont déjà saisies au semestre 1 ; les crédits de ECO1101 ne peuvent plus changer. »
- « Feuille Comptes : ignorée, votre profil ne permet pas de gérer les comptes. »

Les codes et intitulés de ces messages sont des exemples.

## Critères d'acceptation

1. Un modèle généré « vide » puis rechargé sans modification produit « 0 création, 0 modification » et aucune erreur.
2. Un modèle « pré-rempli » rechargé sans modification produit « 0 modification » ; une seule cellule modifiée produit exactement une modification, avec l'ancienne et la nouvelle valeur. Exception : dans une année sans jeu de règles, la feuille Règles propose les valeurs par défaut, comptées comme des créations.
3. Un fichier contenant une seule erreur ne permet pas d'appliquer ; rien n'est écrit en base.
4. Après application, le jeu de règles importé est à l'état « proposé » et ne sert à aucun calcul avant la validation de RE ; l'en-tête et les affectations attendent la validation de RF.
5. Un fichier dont on a supprimé ou renommé une colonne est refusé à l'analyse.
6. Une ligne supprimée du fichier ne supprime rien en base ; « Actif = N » désactive l'élément.
7. Un import fait par GS ignore la feuille « Comptes » et le signale ; un import fait par ADM n'applique que la feuille « Comptes ».
8. Les comptes créés par fichier n'ont pas de mot de passe utilisable : ADM génère un mot de passe provisoire depuis É-20, changé à la première connexion.
9. Les crédits et pondérations d'une matière d'un semestre où des notes existent sont refusés à la modification par fichier.
10. Le classeur s'ouvre sans alerte dans Excel 2016 et suivants et dans LibreOffice Calc 7 et suivants ; les listes déroulantes y fonctionnent.

## Réalisation (I1-13)
- Colonne « Compte de connexion » de la feuille Enseignants (24/12/2026) : l'enseignant relié voit ses affectations dès leur validation. Un classeur téléchargé avant cet ajout reste accepté sans cette colonne.
- Classeur préparé sur une autre installation (24/12/2026) : l'identifiant de l'année y est inconnu ; l'année est retrouvée par son libellé (feuille Lisez-moi). Libellé inconnu aussi : refus, avec l'année à créer.
- Première installation : créer l'année (É-03), télécharger le modèle pré-rempli de cette année (référentiel vide, règles par défaut), le remplir, le recharger, puis faire valider l'en-tête, les règles et l'année.
- Feuilles livrées : Lisez-moi, Listes (cachée), Établissement, Signataires, Année, Cycles, Niveaux, Filières, Spécialités, Formations, UE, Matières, Règles, Enseignants, Salles, Affectations, Comptes (les huit feuilles de l'identité, de l'année, du référentiel et des salles depuis le 23/12/2026). Non livrée : Campagne (la préinscription est mise de côté : elle passera par le site de l'université).
- Clés : Établissement « paramètre » (liste : `nomUniversiteFr`, `nomUniversiteEn`, `nomFaculteFr`, `nomFaculteEn`, `sigleUniversite`, `sigleFaculte`, `coordonneesEntete`, `enteteFr.1` à `enteteFr.8`, `enteteEn.1` à `enteteEn.8`, `piedFr.1` à `piedFr.3`, `piedEn.1` à `piedEn.3`, `mention.<TYPE>.fr` et `mention.<TYPE>.en` par type de document, `dateEffet`) ; Signataires « type de document + rang » (rang 1 à 6 : ordre d'impression, la zone de signature) ; Année « libellé » ; Cycles, Niveaux, Filières, Spécialités « code » ; Formations « niveau + filière + spécialité » (libellé « L3 CCA ») ; UE « formation + code » ; Matières « formation + UE + code » ; Règles « chemin du paramètre » (ex. `droitsUniversitaires.semestre1Min`, valeur en texte, en nombre ou en JSON pour un tableau) ; Enseignants « identifiant » ; Salles « nom » ; Affectations « formation + matière + enseignant + rôle + groupe » ; Comptes « identifiant ».
- Droits par feuille : F-57 (Établissement, Signataires), F-01 (Année), F-02 (Cycles, Niveaux, Filières, Spécialités, Formations), F-03 (UE, Matières), F-05 (Règles), F-49 (Enseignants), F-50 (Salles), F-67 (Affectations), F-52 (Comptes) au niveau E ; sinon la feuille est « ignorée ».
- Validations après application : nouvelle version de l'identité SOUMISE (RF, jamais par son auteur ; jamais validée par le fichier), année EN_PREPARATION (ouverture par RF), jeu de règles EN_ATTENTE (RE), affectations PROPOSEE (RF), profils RE et SJ (RF).
- Identité : la nouvelle version part de la version en vigueur (à défaut la plus récente) et en reprend les logos, la disposition et les éléments automatiques du pied, qui restent sur É-21 ; une première version exige les noms, les sigles et la première ligne d'en-tête dans les deux langues ; les colonnes française et anglaise sont saisies à la main (RG-41 : traduction proposée en version 1.1) ; la date d'effet vaut le jour même si la ligne `dateEffet` est vide, jamais une date passée.
- Référentiel : un code ne change jamais (10 caractères au plus, majuscules, chiffres, tirets) ; le cycle d'un niveau et la filière d'une spécialité ne changent plus dès qu'ils ont des formations ; « Actif = N » ferme un cycle (ni formation ni inscription) ou une spécialité ; un niveau, une filière ou une spécialité créés dans le classeur servent aussitôt à la feuille Formations.
- Écarts : un cumul de profils « sous condition » est refusé par fichier (motif de dérogation à saisir à l'écran É-20) ; la date de début d'une affectation existante ne se modifie pas par fichier ; les dates d'une année existante ne se modifient pas par fichier (aucun écran ne le permet) ; pas de « dates des semestres » ni de « niveau d'ouverture de la spécialité » (absents du modèle de données) ; les salles n'ont ni code ni colonne Actif (modèle : nom et capacité) ; pas de colonne « libellé du paramètre » sur la feuille Établissement (les noms des paramètres sont proposés par la liste déroulante).

## Réalisation de l'interface (12/12/2026)

Style v3 (15/12/2026, DA-53) : en-tête de page avec phrase-résumé, cartes, titres en serif, badges en pastilles, champs arrondis ; le bandeau d'information devient la phrase sous le titre ; analyse : « Classeur X, chargé le … par … », filtres de lignes en barre segmentée, onglet actif à trait doré, clés de ligne en chasse fixe ; historique sans titre en double.

Écran construit sur `GET /parametrage/modele` (F-71 L) et sur les routes des imports (`POST /imports` type PARAMETRAGE, `GET /imports/{id}`, `GET /imports?type=PARAMETRAGE`, `GET /imports/{id}/rapport`, `POST /imports/{id}/executer`, `POST /imports/{id}/abandonner`). Maquettes V50 et V51. Le chargement en cours d'analyse est désigné dans l'adresse (`?lot=`) ; `/parametrage/fichier/historique` liste tous les chargements, la vue principale les cinq derniers.

Écarts avec la maquette V50 :

- **Feuilles proposées** : les 15 feuilles livrées par le serveur (toutes celles de la maquette sauf Campagne, depuis le 23/12/2026). Une feuille dont le compte n'a pas le droit E de la fonction remplacée est marquée « Sans droit : ignorée au chargement » (le serveur décide).
- **Aperçu du classeur** (rétabli le 16/12/2026) : sous les options, un onglet par feuille choisie avec les titres de colonnes et les cases colorées comme dans Excel (jaune obligatoire, vert liste, gris calculé, blanc facultatif) et les cinq premières lignes réelles du paramétrage (`GET /parametrage/modele/apercu`, F-71 L) ; feuille vide pour un modèle vierge ; aucune donnée d'exemple.
- **Zone de dépôt** : visible avec le droit F-71 E seulement ; contrôle du format (.xlsx) et de la taille (10 Mo) avant l'envoi, puis analyse du serveur.

Écarts avec la maquette V51 :

- **Tableau d'analyse** : colonnes génériques (ligne, élément, changements « champ ancienne → nouvelle », résultat et erreurs par colonne), le rapport du serveur ne donnant pas les colonnes de chaque feuille.
- **Validations demandées** : libellés « Responsable des examens » et « Responsable de la faculté » écrits dans les catalogues de textes d'après RG-45 § 5 ; à revoir si la FSEG change les profils.
- « Appliquer le paramétrage » n'est actif que si le rapport est applicable (aucune erreur) et la case « J'ai vérifié l'analyse » cochée ; « Abandonner » passe le chargement à « Abandonné ».

## Langage simple et aperçu (16/12/2026)

Retour des utilisateurs : la page était difficile à comprendre pour un non-informaticien et n'avait pas d'aperçu. Les deux cartes sont numérotées (« 1 Télécharger le modèle Excel », « 2 Recharger le fichier rempli ») et la phrase sous le titre explique les trois temps (télécharger, remplir dans Excel, recharger). Les options sont formulées en questions : « Que doit contenir le fichier ? » (« Le paramétrage déjà enregistré : pour le corriger ou le compléter » ; « Rien : un modèle vierge »), « Langue des titres de colonnes » (Français, Anglais) ; chaque feuille porte une phrase qui dit ce qu'elle contient ; la légende devient « Jaune : à remplir obligatoirement », « Vert : choisir dans la liste proposée », « Gris : rempli tout seul par Excel, ne pas toucher ». L'aperçu du fichier suit les options sans rien télécharger ni journaliser.
