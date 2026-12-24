## Gabarits des éditions

Les gabarits reproduisent la mise en page des documents réels remis par la FSEG le 1er décembre 2026 (PV des notes, PV semestriel et annuel de synthèse, liste des admis, fiche de délibération, statistiques annuelles des crédits). Chaque gabarit est un fichier HTML de `gabarits/`, rendu en PDF A4 par Chromium. L'en-tête vient de la version en vigueur d'`Etablissement` (É-21) ; aucun texte d'en-tête n'est écrit dans un gabarit.

**Langue des éditions** : les libellés fixes des gabarits (titres, colonnes, mentions, cartouche) viennent des catalogues de traduction ; aucun n'est écrit dans le gabarit. Chaque type de document est édité soit en français, soit en anglais, soit en bilingue (libellé français / libellé anglais), selon un paramètre par type validé par la FSEG (Q59). L'en-tête est déjà bilingue (`lignesEnteteFr` à gauche, `lignesEnteteEn` à droite). Les intitulés d'UE et de matières s'impriment dans la langue du document, ou en français s'il n'existe pas d'intitulé anglais (Q60) ; les noms, motifs et observations ne sont jamais traduits. Les exemples ci-dessous décrivent les modèles français fournis par la FSEG.

**Éléments communs à tous les PV**

| Élément | Contenu | Source |
| --- | --- | --- |
| En-tête | **Modèle des documents de préinscription de la FSEG** (quitus, 08/12/2026), qui remplace celui du 07/12/2026. Trois colonnes : à gauche « RÉPUBLIQUE DU CAMEROUN », « Paix – Travail – Patrie » (italique), un court filet, « UNIVERSITÉ D'EBOLOWA » (plus grand), un court filet, « FACULTÉ DES SCIENCES ÉCONOMIQUES ET DE GESTION » ; au centre, **le logo de l'université en haut et celui de la faculté en dessous** (consigne du 23/12/2026, qui remplace les logos côte à côte) ; à droite « REPUBLIC OF CAMEROON », « Peace – Work – Fatherland », « THE UNIVERSITY OF EBOLOWA », « FACULTY OF ECONOMICS AND MANAGEMENT » (italique). Police à empattements. Sous un filet, une ligne centrée « BP 118 Ebolowa \| Tél. … \| Email : … » (téléphone et adresse électronique de la faculté, paramètres). Plus de ligne du ministère. Noir et blanc sur les documents officiels |
| Titre | Intitulé du document, centré, en capitales | Type de document |
| Cartouche | Cycle, spécialité, niveau, semestre, session, année académique, matière ou UE selon le document | Formation, session |
| Date d'édition | « Edition du : JJ/MM/AAAA », en haut à droite | Date du serveur |
| Pied de page | Lignes communes (adresse, contacts), mention propre au type de document, éléments automatiques (pagination « Page x/y », date d'édition, référence du calcul, version de l'en-tête) selon le paramétrage ; aucun texte de pied écrit dans un gabarit | `Etablissement` (version en vigueur) |
| Signatures | Selon le type de document (`Etablissement.signataires`), décision de la FSEG du 07/12/2026 : le PV des notes d'une matière ne porte **aucune** zone de signature ni de date ; les PV semestriel et annuel portent la seule zone « Les membres du jury », sans Vice-Doyen ni cachet ; le PV récapitulatif du cycle garde « Les membres du jury » et « Le Vice-Doyen chargé de la scolarité », avec le cachet (à confirmer) | `Etablissement.signataires`, affectations (RG-40) |
| Mention de statut | Filigrane « PROVISOIRE » tant que la session n'est pas délibérée | État de la session |

### Famille des PV : un seul gabarit, un cartouche qui s'adapte au contexte

Les documents de résultats sont des **procès-verbaux** qui découlent les uns des autres : les PV des notes des matières alimentent le PV semestriel ; les deux PV semestriels alimentent le PV annuel, qui porte la décision ; les PV annuels alimentent le PV récapitulatif du cycle. Le PV annuel et le PV du cycle alimentent à leur tour les **documents du jury de synthèse** (listes des admis, voir plus bas), qui ne sont pas des PV. Ils partagent donc **un seul gabarit** (`gabarits/pv.html`) :

1. **Bloc institutionnel** identique pour tous (en-tête paramétré, É-21).
2. **Titre** déduit du niveau du PV : « PROCÈS-VERBAL DES NOTES », « … SEMESTRIEL DE SYNTHÈSE DES RÉSULTATS », « … ANNUEL DE SYNTHÈSE DES RÉSULTATS », « … RÉCAPITULATIF DU CYCLE DE LICENCE ».
3. **Cartouche contextuel**, construit à partir des données, jamais saisi : chaque PV affiche les éléments de son niveau et de tous les niveaux au-dessus, et aucun élément d'un niveau inférieur.
4. **Référence hiérarchique** qui montre la filiation : « PV 2026-2027 / L1-SEG / S2 / MAT1402 / SN » pour une matière, « PV 2026-2027 / L1-SEG / S2 / SYNTHÈSE » pour le semestre, « PV 2026-2027 / L1-SEG / ANNUEL », « PV 2024-2027 / LICENCE-AED / CYCLE ».
5. **Ligne « Établi à partir de »** sous le cartouche, sauf pour le PV des notes : par exemple « 6 PV des notes du semestre 2 (session normale et rattrapage) ; délibération du 20/03/2027 ».
6. **Signatures et pied de page** selon le type (paramétrés, É-21).

| PV | Titre | Cartouche | Établi à partir de | Signatures | Format |
| --- | --- | --- | --- | --- | --- |
| Des notes (matière) | PROCÈS-VERBAL DES NOTES | Année, cycle, niveau, spécialité, semestre, session ; UE (rappel) ; matière, crédits, pondération, rang dans l'UE ; enseignant responsable | Notes de TD et d'examen | Aucune | Portrait |
| Semestriel | … SEMESTRIEL DE SYNTHÈSE DES RÉSULTATS | Année, cycle, niveau, spécialité, semestre ; « après rattrapage et délibération » ; légende des UE et matières | PV des notes du semestre ; délibération | Membres du jury | Paysage |
| Annuel | … ANNUEL DE SYNTHÈSE DES RÉSULTATS | Année, cycle, niveau, spécialité ; « semestres 1 et 2 » | Deux PV semestriels | Membres du jury | Paysage |
| Récapitulatif du cycle | … RÉCAPITULATIF DU CYCLE | Cycle, spécialité, promotion sortante, crédits requis | PV annuels de chaque année du cycle (ou reprise) | Membres du jury ; Vice-Doyen | Paysage |

Un PV ne s'édite en définitif que si les PV dont il découle sont définitifs (statut et date rappelés dans la ligne « Établi à partir de ») ; sinon il est provisoire et porte en filigrane le sigle de la faculté (« FSEG », décision du 14/12/2026 qui remplace le filigrane « PROVISOIRE »).

### Documents du jury de synthèse (RG-44)

Les listes des admis ne sont pas des PV : elles émanent du **jury de synthèse**, qui siège à une date propre, après la session d'examen. Modèle transmis le 03/12/2026 (liste de diplomation d'un autre établissement, structure retenue) :

- **En-tête du jury**, sous le bloc institutionnel paramétré, centré, en capitales grasses, sur quatre lignes : « JURY DE SYNTHÈSE DE LICENCE ACADÉMIQUE L3 » ; « EN DATE DU 17 SEPTEMBRE 2026 » ; « SESSION D'EXAMEN DU 31 JUILLET 2026 » ; nature de la liste (rien pour la liste initiale ; « LISTE ADDITIVE APRÈS REQUÊTES » ; « LISTE ADDITIVE APRÈS RÉGULARISATION » ; « LISTE RECTIFICATIVE »).
- **Cartouche**, en petit : filière, spécialité, grade, niveau, semestre (« tous »), année académique.
- **Formule de déclaration**, paramétrable par portée (É-21), par exemple : « Les étudiants dont les noms suivent, classés par ordre de mérite, sont déclarés définitivement admis au terme de leur formation de Licence, session d'examen du 31 juillet 2026. Il s'agit de : ».
- **Tableau** : N°, noms et prénoms, matricule, % CAP (crédits capitalisés / crédits requis), moyenne /20, mention. La moyenne pondérée sur 4 et la cote du modèle ne sont pas reprises (décision du 03/12/2026).
- **Signatures** : « Les membres du jury » (une zone) et « Le Président du jury », avec le cachet.
- **Référence** : « Jury 2026-2027 / LICENCE-L3-AED / liste n° 2 (additive) ».

Les PV de la liste des admis décrits en G4 sont remplacés par ces documents du jury (portée niveau ou cycle), à confirmer avec la FSEG (Q73).

**Réalisation (23/12/2026, DA-75)** : type d'édition `LISTE_JURY` (paramètre `liste`), service `ListeJuryService`, gabarit `gabarits/liste-jury.html` (A4 paysage, mesures de la maquette `docs/maquettes/stitch/liste-jury.html`) ; le document lit le contenu figé de la liste ; filigrane tant que la liste n'est pas signée ; la liste rectificative imprime ses retraits et ses valeurs corrigées et rappelle la liste rectifiée et le motif. La formule de déclaration vient des catalogues de traduction (`editions.jury.formules.NIVEAU`, `CYCLE`, `RECTIFICATIVE`) : son paramétrage par portée dans É-21 reste à faire. Excel : une feuille de la liste et, pour une rectificative, une feuille des retraits.

![Maquette — liste du jury de synthèse, liste additive après requêtes](../images/editions/liste-jury.png)

### G1. PV des notes par matière (« PROCÈS VERBAL DES NOTES »)

Condition (RG-63, 23/12/2026) : refusé (409 `PV_INCOMPLET`, liste de ce qui manque) tant qu'une matière du PV n'a pas toutes ses notes saisies et son anonymat levé, ou que les résultats ne sont pas calculés. Zone « Observations » en bas du PV, imprimée si `observationsPv` renvoie des lignes. Le PV des notes de TD (`PV_NOTES_TD`, RG-64) reprend la même mise en page (en-tête, cartouche sur deux colonnes, tableau n°, matricule, noms, présence et participation, contrôle continu, total TD), un PV par matière à TD.

Document observé : Licence 1, matière IDR1403 « Introduction au droit », semestre 2, session de rattrapage, année 2025/2026, format portrait (photographie du 01/12/2026). **Format retenu : portrait** (décision du 07/12/2026).

**Redoublants et dettes (RG-47)** : les redoublants du niveau figurent dans le tableau principal, avec le badge « R » après le nom ; les étudiants inscrits au niveau supérieur qui doivent cette matière figurent après le tableau principal, dans une section « Étudiants en dette inscrits au niveau supérieur » (même colonnes, niveau d'inscription indiqué) ; ils ne comptent pas dans les statistiques de la matière en pied de PV.

| Colonne | Contenu | Règle |
| --- | --- | --- |
| N° | Rang dans la liste (ordre alphabétique) | — |
| Matricule | Matricule de l'étudiant | — |
| Nom et Prénoms | Identité | — |
| Ano | Numéro d'anonymat de la copie | RG-07 (après levée) |
| EE /20 | Note d'examen (délibérée si décision NOTE_EXAMEN) | RG-13 |
| TD /20 | Note de TD | RG-01 |
| Moy /20 | Note finale de la matière | RG-02 |
| Crédit | Crédits de la matière | Maquette |
| Déc | Décision : VA (validée), NV (non validée), AB (absent) | RG-05, RG-06 |
| Cote | Cote de la moyenne de la matière (A+ à F) | RG-27 |
| Mention | Mention de la grille (Excellent à Échec) | RG-27 |

Cartouche : cycle, spécialité, niveau, semestre, session, année académique, UE de rattachement (code et intitulé), code et intitulé de la matière, crédit, rang de la matière dans l'UE (« matière 2 sur 2 »), enseignant responsable (RG-40). **Un PV par matière** : chaque UE contenant au moins une matière, l'édition demandée pour une UE produit un PV par matière de l'UE, chacun commençant sur une nouvelle page avec sa propre pagination. **Aucune zone de signature ni de date** (décision du 07/12/2026, qui remplace la signature de l'enseignant responsable retenue le 03/12/2026) ; le nom de l'enseignant responsable reste dans le cartouche (affectation en cours à la date de la session, RG-40).

![Maquette — PV des notes d'une matière, édition définitive](../images/editions/PV-notes-matiere.png)

![Maquette — PV des notes d'une matière, édition provisoire (filigrane)](../images/editions/PV-notes-matiere-provisoire.png)

### G2. PV semestriel de synthèse des résultats

Document observé : Master, spécialité Ingénierie économique et financière internationale, niveau 2, semestre 3, 2025/2026, paysage, deux pages.

Le PV semestriel d'un niveau ne contient que les étudiants inscrits à ce niveau (redoublants compris) ; les résultats de dettes obtenus par des étudiants du niveau supérieur apparaissent sur le PV semestriel de leur niveau d'inscription, dans une colonne « Dettes du niveau inférieur » (RG-47).

- **Légende en tête** : pour chaque UE, code, intitulé et crédits, puis la liste de ses matières (code, intitulé, crédits).
- **Tableau** : N°, Matricule, Nom et Prénoms ; puis, pour chaque UE, une colonne par matière (note finale) et une colonne « Cred » (crédits acquis dans l'UE, RG-05) ; enfin **« Moy » (moyenne du semestre, pondérée par les crédits : Σ crédits de l'UE × moyenne de l'UE / Σ crédits, algorithme A3 ; ajoutée le 07/12/2026)**, **« Cote » (cote de la moyenne du semestre, RG-27, 08/12/2026)**, « T.C » (total des crédits du semestre) et « % » (pourcentage des crédits du semestre validés : T.C / crédits du semestre × 100). **Pas de décision** sur ce PV : la décision se prend sur le PV annuel (G3).
- **Statistiques** sous le tableau : effectif, répartition par pourcentage de crédits validés (100 %, de 80 à 99 %, de 50 à 79 %, moins de 50 %).
- Les UE sont regroupées sous un bandeau portant leur code.
- Signatures : la seule zone « Les membres du jury » (sans ligne par membre), ni Vice-Doyen ni cachet (décision du 07/12/2026).

![Maquette — PV semestriel de synthèse des résultats](../images/editions/PV-semestriel.png)

### G2 bis. PV par formation (« PROCÈS VERBAL RÉCAPITULATIF DES RÉSULTATS », 23/12/2026)

Type `PV_RECAPITULATIF` (valeur déjà présente dans `TypeDocument`, sans migration), service `PvFormationService` (`apps/api/src/editions/pv-formation.service.ts`), gabarit `pv.html`, A4 portrait comme le PV des notes, PDF et Excel, français ou anglais. Paramètres : `session` et `formation` (de l'année de la session, sinon 404) ; `annee` ne sert qu'au formulaire. Droits : F-41 E (RE, GS, SJ, RF) et F-44 E, comme les autres PV ; aucune lecture par l'enseignant. Condition (RG-63) : refusé (409 `PV_INCOMPLET`) tant qu'une matière des UE du semestre de la formation, composée dans la session, n'a pas ses notes saisies et son anonymat levé, ou que les résultats ne sont pas calculés ; définitif après délibération ou publication seulement.

- **Cartouche** sur deux colonnes, comme le PV des notes : cycle, niveau, spécialité (à défaut, filière), semestre, année, session ; à droite, la formation et le semestre, le statut (provisoire ou définitif), la référence « PV année / niveau-parcours / Sn / session ». L'export Excel reprend le cartouche en liste, avec la référence du calcul et la date du jury.
- **Tableau** : une ligne par étudiant de la formation classé au semestre par la dernière exécution du calcul, triée par noms (redoublants avec le badge « R ») : N°, matricule, noms et prénoms, moyenne de chaque UE du semestre (« code /20 »), moyenne du semestre, crédits acquis du semestre, décision (VA, NV, AB, IN) et mention. Toutes les valeurs viennent des résultats du moteur (note délibérée, à défaut calculée) ; rien n'est recalculé.
- **Sous le tableau** : légende des UE (code, intitulé, crédits), effectif, nombre de semestres validés ; zone « Observations » des levées d'anonymat faites malgré une alerte (`observationsPv`).
- **Résultats retenus** (RG-30, invariant 14) : même règle que le PV des notes (`retenue.pvJuryInclutRetenus`) ; les exclus sont comptés (« n résultats non publiés »).
- Écart avec G2 : pas de colonne par matière ni de crédits par UE, pas de statistiques par pourcentage de crédits validés ; les étudiants en dette d'un niveau inférieur n'y figurent pas (ils sont classés dans leur formation d'inscription).

### G2 ter. PV de synthèse réalisés : semestriel, annuel, cycle (23/12/2026, I3-05)

Types `PV_SYNTHESE_SEMESTRIELLE` (G2), `PV_SYNTHESE_GENERALE` (G3) et `PV_RECAPITULATIF_CYCLE` (G9), valeurs déjà présentes dans `TypeDocument` (sans migration) ; service `PvSyntheseService` (`apps/api/src/editions/pv-synthese.service.ts`) ; gabarit `pv-synthese.html`, **A4 paysage** (`@page` et option d'impression), PDF et Excel, français ou anglais ; F-41 E et F-44 E ; provisoire (filigrane du sigle) ou définitif (référence « PV », empreinte, archive).

- **Mesures** : celles des maquettes `PV-semestriel`, `PV-annuel`, `PV-cycle` en pixels CSS (classe `pv-synthese` de `_style.css`) : date d'édition 9,5 px ; titre 16 px ; cartouche sur une ligne encadrée 9,5 px (cycle, niveau, spécialité et code, semestre, année, « Après rattrapage et délibération ») ; légende des UE en encadrés côte à côte 8,5 px ; tableau 8 pt, en-tête sur deux niveaux (colonnes d'un même groupe réunies : UE, « Semestre 1 », « Année », « Licence 1 », « Cycle ») ; tableaux du bilan 8,5 px ; signature « Les membres du jury » sur 3 cm. L'en-tête est le bloc commun (logos de l'université et de la faculté l'un au-dessus de l'autre).
- **Résultat d'un semestre** : dernière exécution du rattrapage si l'étudiant y figure, sinon celle de la session normale. Moyenne de l'année : moyennes des deux semestres pondérées par leurs crédits ; moyenne du cycle : moyennes annuelles pondérées par les crédits de chaque année (`moyennePonderee`, `@fseg/calcul`, RG-16, RG-38) ; cote et mention par la grille du jeu de règles (RG-27). Crédits de l'année : bilan ANNEE du moteur (décision CREDITS_ANNUELS du jury comprise), à défaut la somme des semestres.
- **PV semestriel** : N°, matricule, noms et prénoms ; pour chaque UE, la note finale de chaque matière (« (R) » recomposée au rattrapage, « * » après délibération du jury, « AB » absent) et les crédits acquis de l'UE ; puis moyenne /20, cote, total des crédits et pourcentage. Bilan : effectif, 100 %, de 80 à 99 %, de 50 à 79 %, moins de 50 % des crédits, taux moyen de validation ; ligne de légende.
- **PV annuel** : pour chaque semestre, moyenne, crédits et pourcentage ; pour l'année, moyenne, cote, crédits et pourcentage ; mention ; décision. Bilan : décisions (à confirmer, total), mentions, taux moyen de validation des crédits de l'année.
- **PV du cycle** : formation de la dernière année du cycle seulement (sinon 422) ; pour chaque niveau du cycle, l'inscription la plus récente de l'étudiant à ce niveau et la synthèse de sa formation (moyenne, crédits, année académique) ; total des crédits sur les crédits requis du cycle (formations de chaque niveau dans l'année de la formation, même filière, de préférence même spécialité), pourcentage, moyenne et cote du cycle, mention, décision.
- **Décision** : « À CONFIRMER » pour chaque étudiant tant que la règle de passage (RG-12) et de diplomation n'est pas fixée (Q7) ; aucune règle n'est inventée.
- **Conditions** : 409 `PV_INCOMPLET` (motifs `SESSION_ABSENTE`, `SESSION_NON_DELIBEREE`, code « S1 » ou « S2 ») tant que la session normale de chaque semestre n'existe pas ou qu'une session du semestre n'est pas délibérée (DELIBEREE, PUBLIEE, VERROUILLEE) et calculée.
- **Observations** : motif d'une levée d'anonymat faite malgré une alerte (RG-60) sur une épreuve des sessions du PV (semestriel, annuel).
- **Résultats retenus** : même règle que les autres PV (`retenue.pvJuryInclutRetenus`).
- **Fonction réutilisable** : `PvSyntheseService.syntheseAnnuelle(formationId, { publie? })` (exportée par le module des éditions) : formation, crédits de chaque semestre, étudiants triés par noms avec leurs deux semestres, moyenne, cote, mention, crédits requis et capitalisés, pourcentage, décision (null, Q7), nombre de résultats retenus exclus, dernière exécution et jeu de règles. Les listes du jury de synthèse (RG-44) s'en servent.
- **Écarts** : ligne `DETTE` sans partie propre « Matières dues d'un niveau inférieur » (RG-23) ; acquis des années antérieures non rappelés ; année antérieure sans résultat dans l'application (reprise) imprimée avec le tiret des valeurs absentes, moyenne du cycle alors non calculée.

### G3. PV annuel de synthèse des résultats

Document observé : Licence, Sciences économiques et gestion, niveau LIC2, 2025/2026. PV des **deux semestres**, établi après le rattrapage et la délibération du second semestre ; **c'est sur ce PV que figure la décision de fin d'année**. Colonnes : N°, Matricule, Noms et prénoms ; pour chaque semestre, moyenne, crédits validés et pourcentage ; puis moyenne annuelle, **cote** (RG-27), crédits annuels (sur 60), pourcentage annuel, mention de la grille, **décision** (admis, admis avec matières dues, redouble ; libellés et règle à confirmer, Q7 et Q17-bis). Statistiques : effectif par décision. Signatures : la seule zone « Les membres du jury », ni Vice-Doyen ni cachet (décision du 07/12/2026).

![Maquette — PV annuel de synthèse des résultats, avec la décision](../images/editions/PV-annuel.png)

### G4. PV de la liste des admis : par niveau et par cycle

Deux portées, mêmes règles d'exclusion des résultats retenus :

- **Par niveau** (fin d'année) : N°, Matricule, Noms et prénoms, moyenne annuelle, crédits annuels, mention ; tri par ordre de mérite ou alphabétique ; totaux par mention.
- **Par cycle** (diplômés, modèle observé ci-dessous) : colonnes du modèle, plus la **mention du cycle** et la mention de chaque année.

Cote et mention attribuées selon la **grille de notation et d'appréciation** (RG-27) : Excellent [18 ; 20], Très bien [16 ; 18[, Bien [14 ; 16[, Assez-bien [12 ; 14[, Passable [10 ; 12[, Insuffisant [7 ; 10[, Échec [0 ; 7[.

Document observé (portée cycle) : spécialité Analyse économique et décentralisation, niveau 3, 2025/2026.

| Colonne | Contenu |
| --- | --- |
| N°, Matricule, Noms et Prénoms | Identité |
| Date de naissance, Lieu de naissance | Identité |
| Total crédit | Crédits cumulés du cycle (180 pour la licence) |
| Moyenne générale | Moyenne du cycle |
| Moy LIC1, Crédit LIC1, Année Aca LIC1 | Résultat de la 1re année |
| Moy LIC2, Crédit LIC2, Année Aca LIC2 | Résultat de la 2e année |
| Moy LIC3, Crédit LIC3, Année Aca LIC3 | Résultat de la 3e année |

Règle RG-38. Les années d'obtention viennent des acquis (RG-26) ; pour les années antérieures à l'application, de la reprise des données (Partie « Reprise »). Les étudiants dont les résultats sont retenus (RG-30) n'y figurent pas.

### G9. PV récapitulatif du cycle

Établi en fin de cycle (Licence 3, Master 2) pour tous les étudiants de la dernière année. Colonnes : N°, Matricule, Noms et prénoms ; pour chaque année du cycle (L1, L2, L3 ou M1, M2), moyenne, crédits validés et année académique d'obtention ; puis total des crédits du cycle (sur 180 ou 120), pourcentage, moyenne du cycle (moyenne des moyennes annuelles pondérée par les crédits), **cote** et mention du cycle (RG-27), décision (diplômé ou non). Les années antérieures à l'application viennent de la reprise des données. Signatures : « Les membres du jury » (une seule zone) et « Le Vice-Doyen chargé de la scolarité », avec le cachet.

![Maquette — PV récapitulatif du cycle](../images/editions/PV-cycle.png)

### G10. Relevé de notes

Document individuel, portrait ; **modèle validé par la FSEG le 07/12/2026**. En-tête paramétré, numéro de relevé, identité de l'étudiant (matricule, nom, date et lieu de naissance, cycle, niveau, spécialité), puis pour chaque semestre le tableau des UE et de leurs matières (crédits, note /20, **session : « N » si la note a été obtenue en session normale, « R » en session de rattrapage**, **date : mois et année de cette session**, au format MM/AAAA, résultat, crédits acquis) ; pour une matière acquise une année antérieure, la session et la date sont celles de l'acquis (RG-26) ; la moyenne de chaque UE, la moyenne et les crédits du semestre ; enfin la moyenne annuelle, les crédits acquis et la décision du jury reprise du PV annuel (G3). **Grille de notation (08/12/2026, RG-27)** : sous chaque UE, sa moyenne, sa **cote** et ses **points** ; sous chaque semestre, la moyenne, les crédits et la **moyenne pondérée sur 4** ; dans le bilan de l'année, la moyenne annuelle, sa cote, la moyenne pondérée sur 4, la **mention bilingue** (par exemple « PASSABLE / AVERAGE »), les crédits et la décision. La grille (note, cote, points, mentions) est rappelée en bas du relevé. Visas et signature (demande de la FSEG du 08/12/2026, qui remplace celle du 07/12/2026) : **en haut**, de part et d'autre du titre, deux cadres pour les **griffes** — à gauche celle du **chef du service des diplômes**, à droite celle du **directeur des affaires académiques** ; **en bas**, la **seule signature du Doyen** (« Ebolowa, le … », « Le Doyen / The Dean »), avec le cachet ; plus aucun visa en bas. Pied de page paramétré. Le relevé de SYGETU fourni le 06/12/2026 imprimait déjà la cote et les points de chaque UE et une moyenne sur 4 : ils sont repris, selon la grille officielle.

![Maquette — relevé de notes](../images/editions/releve-notes.png)

**Réalisation (16/12/2026, RG-55, DA-54)** : type `RELEVE_NOTES`, gabarit `document-etudiant.html` (une page par relevé) et service `DocumentsEtudiantService`. Libellés bilingues (langue du document, puis « / traduction » en italique, Q59). Pour chaque semestre, la dernière exécution du rattrapage si l'étudiant y figure, sinon de la session normale ; une ligne par matière groupée par UE (code et intitulé fusionnés), note délibérée sinon calculée, session N ou R, date au format MM/AAAA, résultat (V, C pour une matière validée par compensation, NV, AB, D), crédits acquis ; sous les matières, la moyenne, la cote et les crédits de l'UE ; sous le tableau, la moyenne du semestre, ses crédits et la moyenne pondérée sur 4. Semestre non calculé : « Résultats du semestre pas encore calculés ». Grille de notation et mentions tirées du jeu de règles de l'exécution (RG-27). Écarts à la maquette : (1) ni moyenne annuelle, ni mention annuelle, ni décision du jury, que le moteur ne produit pas encore (Q7, invariant 6) ; seuls les crédits acquis sur l'année sont imprimés ; (2) la date d'une matière est celle du calcul de la session qui a donné la note, pas encore celle de l'acquis antérieur ; (3) relevé en masse : un document par demande, une page par étudiant, numéroté `<référence>-<rang>` ; (4) lieu « Ebolowa » écrit dans le catalogue des textes.

### G12. Reçu de paiement

Reçu de la faculté pour un reçu bancaire enregistré (É-07), demandé par F-42 E et toujours définitif (référence `SIGLE-RC-AAAA-NNNN`). Gabarit des listes : cartouche (matricule, noms, formation, année), une ligne (nature, tranche, banque, n° du reçu, date, montant), puis les droits payés sur l'année, le total dû et le reste à payer, l'enregistrement (date, agent) et la certification par le service financier (RG-37b) ou son absence ; signature « Le service de la scolarité » à défaut d'un signataire paramétré pour ce type (É-21). Refusé pour un paiement annulé ou un matricule bloqué.

### G13. Certificat de scolarité

Document individuel, portrait, toujours définitif (référence `SIGLE-CS-AAAA-NNNN` en tête de page) ; RG-54 : inscription de l'année autorisée à composer au semestre 1. Texte dans la langue du document : « Je soussigné(e), <qualité>, certifie que l'étudiant(e) : » puis l'encadré d'identité (noms et prénoms, date et lieu de naissance, matricule), « est régulièrement inscrit(e) en <niveau> (<cycle>), <spécialité ou filière>, à la <faculté> de l'<université>, pour l'année académique <année> », la formule « En foi de quoi… », le lieu et la date, la qualité du signataire (É-21, à défaut « Le Doyen ») et la place du cachet.

### G10 bis. Profil académique

Document individuel, portrait, qui récapitule tout le parcours de l'étudiant (E-17). Modèle de SYGETU fourni le 06/12/2026 : identité (matricule, noms et prénoms, date et lieu de naissance), puis une ligne par matière, classée par code : code, intitulé, moyenne, spécialité, niveau, session (N ou R), année académique. **Demande de la FSEG (A1)** : regrouper les matières **par UE (module)**, pour que l'étudiant lise facilement son profil. Présentation retenue : par niveau, puis par UE (code, intitulé, moyenne de l'UE, crédits acquis), avec dessous les matières de l'UE (code, intitulé, moyenne, crédits, session N ou R, année) ; une matière reprise apparaît à chaque année où elle a été composée, la dernière note faisant foi ; les matières d'un ancien code (changement de maquette) restent sous leur UE d'origine. Pied : total des crédits acquis par niveau et sur le cycle. Signatures : comme le relevé de notes (à confirmer).

### G11. Fiche de report des notes pré-imprimée (phase 3)

Document de travail remis à l'enseignant avec ses copies corrigées (RG-49, DA-23) ; portrait, noir sur blanc. En-tête paramétré ; titre « FICHE DE REPORT DES NOTES » ; code et intitulé de la matière, niveau, semestre, session, date de l'épreuve ; **code QR** qui identifie l'épreuve et la page ; tableau de deux colonnes répétées : numéro d'anonymat **imprimé** (tous les numéros de la plage de l'épreuve saisie dans É-10, dans l'ordre ; la fiche est une feuille A4 imprimée sur l'imprimante du service, pas une copie) et une rangée de cases pour la note (« _ _ , _ _ ») ; consigne en tête : « Écrire un chiffre par case, à l'encre noire ; laisser la ligne vide pour une copie absente » ; pied : nombre de copies, zone « Nom et signature de l'enseignant », date. Aucun nom d'étudiant. La fiche remplie est numérisée et lue (É-29), puis archivée avec les notes qu'elle a servi à saisir.

### G5. Fiche de délibération note d'examen

Document observé : Licence 2, matière CGE2402 « Comptabilité générale II », 43 étudiants.

| Colonne | Contenu |
| --- | --- |
| Tranche | De [18 - 20[ à [0 - 2[, pas de 2 points |
| Effectif | Nombre de notes d'examen dans la tranche |
| % effectif | Effectif / total |
| Effectif cumulé | Cumul depuis la tranche la plus haute |
| % effectif cumulé | Cumul en pourcentage |

Pied : « Effectif : n ». Une zone libre est laissée sous le tableau : le jury y inscrit sa décision (« 08 ≤ x < 10 ⇒ ramener à 10/20 »), qui est ensuite saisie dans l'écran É-15 (décision NOTE_EXAMEN).

### G6. Statistiques annuelles des crédits

Document observé : Licence 1, Sciences économiques et gestion, 2025/2026, 302 étudiants.

Tranches de crédits : [60 - 60], [55 - 60[, [50 - 55[, [45 - 50[, [43 - 45[, [40 - 43[, [35 - 40[, [30 - 35[, [25 - 30[, [20 - 25[, [15 - 20[, [00 - 15[ ; mêmes colonnes que G5. La décision annuelle du jury (« [45 - 50[ ramener à 60 ») est saisie en décision CREDITS_ANNUELS.

### G7. Fiche de préinscription

Contenu : en-tête, photo, numéro de dossier, matricule attribué, identité, diplôme d'accès (diplôme, année), téléphone, niveau et spécialité demandés, liste des pièces reçues avec leur conformité, référence du reçu bancaire (banque, numéro de bordereau, date, montant), date et visa de l'agent. Une copie pour le candidat, une pour le dossier.

### G8. Listes de travail

| Liste | Colonnes |
| --- | --- |
| Liste des préinscrits (format du registre actuel) | N°, Matricule, Noms et prénoms, Date et lieu de naissance, Âge, Sexe, Nationalité, Région et département d'origine, Diplôme, Année, Téléphone, D.U1 et reçu, D.U2 et reçu, Total D.U, Spécialité, Observations |
| Liste de contrôle des associations (confidentielle) | Ano, Matricule, Noms et prénoms ; mention « CONFIDENTIEL — Responsable des examens » ; pointée contre les en-têtes (RG-31). Modèle actuel de la faculté conservé ; seul l'en-tête change (07/12/2026) |
| Liste de contrôle des notes | Ano, Note ; pointée contre la fiche de report (RG-31). Modèle actuel de la faculté conservé ; seul l'en-tête change (07/12/2026) |
| Résultats retenus | Matricule, Noms et prénoms, Formation, Motif, Montant dû ; « USAGE INTERNE » |
| Feuille de présence d'une épreuve (`FEUILLE_PRESENCE`, décisions du 18/12/2026 et du 23/12/2026) | N°, Matricule, Noms et prénoms, Formation, Signature à la remise (vide), Observations (« Non autorisé à composer ») ; cartouche : année, semestre, session, formation(s), UE, matière, date de l'épreuve, salle ; bas : nombre d'inscrits, « Nombre de présents : ____ », signatures des surveillants ; aucun numéro d'anonymat |

### Règles de mise en page

- **Noir sur blanc** : texte, filets et tableaux en noir sur blanc ; aucun aplat de couleur ni de gris ; titres et en-têtes de colonnes en gras, encadrés de filets noirs. Les logos s'impriment tels qu'ils sont déposés (en couleur sur les maquettes des éditions, 14/12/2026) ; le filigrane d'un document provisoire, gris clair, porte le sigle de la faculté (« FSEG », tiré de la version de l'établissement du document) au lieu du mot « PROVISOIRE » des maquettes (décision du 14/12/2026).
- **Mesures des maquettes** (14/12/2026) : les maquettes des éditions (`docs/maquettes/stitch/PV-*.html`, `releve-notes.html`) sont dessinées sur une page de 794 px de large, la largeur d'une page A4 en pixels CSS ; la feuille `gabarits/_style.css` reprend leurs mesures en pixels (tailles de police, marges intérieures, largeurs de colonnes, encadrés), la marge de page est de 40 px et la police est **Public Sans** (licence OFL), incluse dans chaque PDF depuis `gabarits/polices/` (DA-52). Une page de maquette est plus haute qu'une page A4 : un tableau de 18 lignes suivi du bilan passe sur une seconde page, avec la ligne d'en-tête du tableau répétée.
- A4 ; paysage pour les PV de synthèse à colonnes multiples (G2, G3, G9), portrait pour le PV des notes d'une matière (G1), le relevé et les listes.
- Police sans empattement (Public Sans), 8 à 9 points dans les tableaux des listes, 11 px dans le tableau d'un PV (maquette) ; ligne d'en-tête du tableau répétée sur chaque page.
- Notes à deux décimales, virgule décimale ; dans un PV, deux chiffres avant la virgule (« 08,00 ») et « — » pour une note, une moyenne ou une cote absente (maquette) ; ailleurs, cellules vides pour les notes absentes ; « AB » pour les absents.
- Aucune coupure de ligne d'étudiant entre deux pages.
- Chaque PDF définitif est archivé avec son empreinte SHA-256 et la version d'en-tête utilisée.

### G-ENS. Répartition des enseignements

Document interne produit depuis les affectations (RG-40), par niveau ou par département : pour chaque matière, code, intitulé, crédits, responsable, co-intervenants, chargés de TD (groupe), volume horaire, effectif ; total par enseignant. Mention « PROVISOIRE » tant qu'une affectation n'est pas validée. Export Excel.

### Moteur d'édition (I1-10)

Droits de lecture des documents édités (18/12/2026) : consulter, télécharger et lister exigent F-44 L, puis être l'auteur ou détenir en lecture la fonction de lecture du type (celle d'édition, sauf la liste des paiements : F-14, situation financière ; elle s'édite au droit F-47 E), dans le périmètre de `habilitations.yaml`. Périmètre `matieres` de l'enseignant (F-29, F-43, F-19 ; affectation VALIDEE en cours, RG-40) : PV des notes de sa matière, ou d'une UE dont il a toutes les matières ; notes de TD de sa matière ; liste d'étudiants dont chaque formation retenue par les filtres contient une de ses matières (sans année : toutes les années) ; tout autre document, ou des paramètres qui ne prouvent pas l'appartenance, est refusé (403, `perimetre: 'matieres'`) et absent de `GET /editions`. Un type d'une phase au-delà de `PHASE_LIVREE` n'est ni au catalogue ni demandable (422 « type indisponible »).

PV des notes par matière réalisé (RESULTATS_MATIERE, I2-08, DA-46) : `gabarits/pv.html`, paramètres `session` et `matiere` ou `ue` (un PV par matière de l'UE, chacun sur une nouvelle page, pagination continue du document) ; droit F-29 E et F-44 E ; PDF et Excel ; définitif seulement en DELIBEREE, PUBLIEE ou VERROUILLEE ; colonnes de G1 (EE délibérée si décision NOTE_EXAMEN, Moy avec « (R) », crédit acquis, décision VA/NV/AB/IN) ; redoublants marqués « · R » ; étudiants en dette dans une section à part ; matières dispensées absentes du PV ; sous le tableau, deux encadrés côte à côte (maquette, 14/12/2026) : « Statistiques » (inscrits, présents, absents, validés et taux de réussite tirés des statistiques du moteur ; moyenne de la matière, note la plus haute et la plus basse calculées en décimal sur les moyennes des étudiants du niveau notés, hors dettes) et « Répartition des notes par tranches » (une colonne par tranche de RG-28, effectifs) ; l'export Excel garde en plus une feuille des tranches avec pourcentages et cumuls ; résultats retenus exclus si `retenue.pvJuryInclutRetenus` est faux. Cartouche imprimé sur deux colonnes comme la maquette : à gauche cycle, niveau, spécialité (à défaut filière) en capitales avec son sigle, puis « Semestre · Année académique · Session » ; à droite la matière en gras (code, intitulé en capitales, crédits, pondération), l'UE de rattachement (code, intitulé, crédits, rang de la matière) et l'enseignant responsable ; le statut, la référence descriptive, la référence du calcul et la date du jury restent dans le cartouche de l'export Excel. La référence du calcul est imprimée en pied de page, provisoire comme définitif (« PV des notes · une page par matière · Réf. calcul : … », maquette), suivie pour un définitif de la référence du document ; jusqu'au 14/12/2026 elle figurait dans le cartouche et, pour un document provisoire seulement, en pied de page ; `document_edite.execution_id` est renseigné.

Statut et référence (24/12/2026, DA-82) : chaque PDF porte « DOCUMENT PROVISOIRE » ou « DOCUMENT DÉFINITIF » en gras en haut à droite, devant la date d'édition ou le numéro, et au pied de chaque page devant la référence ; chaque feuille Excel les porte sous le titre et dans le pied de page d'impression. Textes `editions.statuts` des catalogues, dans la langue du document.

Gabarits réalisés : `gabarits/liste.html` (LISTE_ETUDIANTS, LISTE_PAIEMENTS, LISTE_AUTORISES), `_entete.html`, `_pied.html` et `_style.css`. Les colonnes, le titre et le cartouche de chaque liste sont déclarés dans `apps/api/src/editions/` et tirés des catalogues ; un gabarit ne contient aucun texte (test automatique). Le pied de page est celui de Chromium, sous un filet (maquettes des éditions) : lignes communes (français à gauche, anglais à droite), puis trois colonnes : la mention du type dans la langue du document au centre, à gauche le libellé du type et, à la position choisie dans É-21, la référence du document définitif, la version de l'en-tête, la date d'édition et « Page x sur y ». L'élément « empreinte » ne peut pas figurer dans le document qu'il identifie : l'empreinte se lit par la vérification de la référence (É-17). Listes de contrôle de la session (I2-09, DA-47) : NOTES_TD (E-04), LISTE_ANONYMATS (E-05, « CONFIDENTIEL — Responsable des examens ») et LISTE_NOTES_ANONYMAT (E-06, sans identité) sur le même gabarit, toujours définitives (référence `SIGLE-CTL-AAAA-NNNN`) ; cartouche : année, semestre, session, cycle, niveau, spécialité, UE et matière (code, intitulé, crédits), enseignant responsable (et chargés de TD), date de l'épreuve, saisi par, fin de saisie, contrôlé par ; date et heure d'édition, nombre de lignes ; « Réimpression n° k » sous le titre à partir de la deuxième édition depuis la fin de saisie ; zones de signature tirées de `Etablissement.signataires` du type (notes de TD : « L'enseignant responsable » à défaut). Liste des autorisés : heure d'édition, autorisés puis « liste complémentaire des étudiants non autorisés » sur une nouvelle page, moratoire « Moratoire n° … jusqu'au … ». Excel : mêmes colonnes, une feuille par partie, nombres et dates typés.

Feuille de présence d'une épreuve (`FEUILLE_PRESENCE`, décision du chef de produit du 18/12/2026) : même gabarit `liste.html`, éditée par GS et RE (F-43 E, F-44 E), paramètres `session`, `epreuve` (de la session, donc la matière), `formation` (facultative, 404 si inconnue : seuls les inscrits de cette formation ; à défaut, toutes les formations de la matière) et `salle` (texte imprimé seulement, à défaut la salle de l'épreuve) ; PDF et Excel, français ou anglais, définitive permise (référence LST). Nouveau format (décision de l'utilisateur du 23/12/2026) : colonnes N°, matricule, noms et prénoms, formation, signature à la remise, observations (les colonnes « N° de table / copie » et « Signature » disparaissent). Inscrits : session normale, programme utilisable portant la matière (par son code, toutes formations), les non-autorisés gardés avec « Non autorisé à composer » en observation (RG-08, RG-09, RG-29) ; rattrapage, admis au rattrapage de la matière par le dernier calcul de la session normale, **autorisés seulement** ; tri par nom ; aucun numéro d'anonymat. Accessible depuis le centre des éditions et depuis chaque épreuve (É-10, détail d'une épreuve d'É-12). Lecture par l'enseignant : seulement si toutes les matières de ce code au semestre de la session sont les siennes. Les présences ne sont pas saisies dans l'application (à venir).

### Bloc d'en-tête commun

Un seul composant de gabarit (`gabarits/_entete.html`) dessine l'en-tête de tous les documents à partir de la version en vigueur d'`Etablissement` : disposition (texte · logo · texte par défaut), lignes françaises et anglaises, logo central et, s'il est renseigné, second logo **en dessous** (`logoCentreSecondChemin` : logo de l'université en haut, de la faculté en dessous, consigne du 23/12/2026), ligne de coordonnées sous l'en-tête (adresse, téléphone, courriel), sigles. La colonne française est toujours à gauche et l'anglaise à droite, quelle que soit la langue de saisie et la langue du document. Les colonnes ont la même largeur ; une ligne trop longue passe à la ligne sans être coupée ; la police (9 px jusqu'à 4 lignes, comme les maquettes) diminue jusqu'à 7 px au plus pour tenir dans 8 lignes. L'aperçu d'É-21 (`POST /etablissement/apercu/rendu`, PNG de la première page ou PDF) applique le brouillon à une page d'exemple par le même moteur : en-tête, cartouche, tableau, signataires et pied du type de document choisi, filigrane « APERÇU » ; la version de l'en-tête s'y lit « brouillon ». Pied « centré » : les seules lignes de la langue du document, centrées.

