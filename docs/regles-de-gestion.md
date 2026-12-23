# Règles de gestion et moteur de calcul

Source de vérité des calculs. Le moteur (`packages/calcul`) implémente ces règles en fonctions pures, sans accès à la base. Chaque règle a ses tests nommés `RG-xx …`.

Statuts : **CONFIRMÉE** (état de besoin de la FSEG) · **PROVISOIRE** (hypothèse en attente, paramétrable) · **BLOQUÉE** (ne pas implémenter avant réponse).

## 0. Comprendre le calcul avant de lire les règles

Cette section explique, avec des schémas et un exemple suivi du début à la fin, comment une note devient un résultat. Les règles détaillées (section 2) et les exemples de test (section 4) disent la même chose de façon formelle. **Les noms, codes, intitulés et notes ci-dessous sont des exemples.**

### 0.1 Comment est construite une formation

```mermaid
flowchart LR
  F["Formation<br/>Licence 1 · Tronc commun · 2026-2027"] --> S1["Semestre 1<br/>30 crédits"]
  F --> S2["Semestre 2<br/>30 crédits"]
  S1 --> UA["UE A · 6 crédits<br/>(somme des crédits de ses matières)"]
  S1 --> UB["UE B, UE C, UE D, UE E<br/>6 crédits chacune"]
  UA --> A1["Matière A1 · Microéconomie<br/>4 crédits · 70 % examen, 30 % TD"]
  UA --> A2["Matière A2 · Histoire des faits économiques<br/>2 crédits · 100 % examen, pas de TD"]
```

Chaque **matière** appartient à une seule UE ; elle porte ses crédits et sa pondération (part de l'examen, des TD et des travaux personnels, qui totalisent 100 %). Chaque **UE** appartient à un seul semestre ; ses crédits sont la somme de ceux de ses matières. Un semestre de licence vaut 30 crédits, une année 60.

### 0.2 La chaîne de calcul, de la copie au PV

```mermaid
flowchart TB
  TD["Notes de TD (nominatives)<br/>présence et participation /8<br/>+ contrôle continu /12<br/>= note de TD /20 (RG-01)"]
  EX["Note d'examen /20<br/>saisie par numéro d'anonymat (RG-07)"]
  NF["Note finale de la matière<br/>= % examen × examen + % TD × TD (RG-02)<br/>ou (examen + TD) / 2 en mode simple (RG-65)<br/>arrondie à 2 décimales (RG-04)"]
  ST{"Note finale ≥ 10 ?"}
  V["Matière VALIDE (V)"]
  NV["Matière NON VALIDE (NV)<br/>ou ABSENT (pas de note)"]
  UE["Moyenne de l'UE<br/>moyenne des notes finales pondérée par les crédits (RG-05)"]
  UV{"Moyenne de l'UE ≥ 10 ?"}
  UOK["UE validée : tous ses crédits sont acquis,<br/>même ceux d'une matière sous 10 (compensation)"]
  UKO["UE non validée : seules les matières ≥ 10 sont acquises ;<br/>les autres vont au rattrapage (RG-11)"]
  SEM["Semestre : crédits acquis sur 30, pourcentage,<br/>moyenne (PV semestriel)"]
  AN["Année : les deux semestres, décision de fin d'année<br/>(PV annuel ; règle de passage à fixer, Q7)"]
  TD --> NF
  EX --> NF
  NF --> ST
  ST -- oui --> V
  ST -- non --> NV
  V --> UE
  NV --> UE
  UE --> UV
  UV -- oui --> UOK
  UV -- non --> UKO
  UOK --> SEM
  UKO --> SEM
  SEM --> AN
```

### 0.3 Un exemple suivi du début à la fin

L'étudiante fictive ESSOMBA Claire est inscrite en Licence 1. On suit l'UE A du semestre 1 (matières A1 et A2 ci-dessus).

**Étape 1 — Note de TD de A1.** Présence et participation : 6 sur 8 ; contrôle continu : 9 sur 12. Note de TD = 6 + 9 = **15/20**. A2 n'a pas de TD : rien n'est demandé.

**Étape 2 — Notes d'examen.** Les copies sont corrigées sous anonymat. A1 : **7,50** ; A2 : **12,00**.

**Étape 3 — Notes finales.**

| Matière | Calcul | Note finale | Statut |
| --- | --- | --- | --- |
| A1 (70 % examen, 30 % TD) | 0,70 × 7,50 + 0,30 × 15 = 5,25 + 4,50 | **9,75** | NV |
| A2 (100 % examen) | note d'examen | **12,00** | V |

**Étape 4 — Moyenne de l'UE A (6 crédits).** Chaque note pèse ses crédits : (4 × 9,75 + 2 × 12,00) ÷ 6 = (39 + 24) ÷ 6 = **10,50**. L'UE est validée : ses **6 crédits** sont acquis, et A1 devient acquise **par compensation** bien que sa note soit 9,75. A1 ne va pas au rattrapage.

**Variante : l'UE n'est pas validée.** Si A2 avait obtenu 10,00 : (39 + 20) ÷ 6 = 9,833… → **9,83**. L'UE n'est pas validée. A2 (≥ 10) est acquise avec ses 2 crédits ; A1 (9,75) va au **rattrapage**, avec sa note de TD conservée (RG-11).

| Rattrapage de A1 | Calcul | Résultat |
| --- | --- | --- |
| Examen de rattrapage : 11,00 | 0,70 × 11 + 0,30 × 15 = 7,70 + 4,50 | **12,20** V, marquée « (R) » sur le relevé (RG-23b) |
| Nouvelle moyenne de l'UE A | (4 × 12,20 + 2 × 10,00) ÷ 6 = 68,80 ÷ 6 = 11,466… | **11,47** : UE validée, 6 crédits |

**Étape 5 — Le jury après le rattrapage.** Supposons qu'au rattrapage A1 ait obtenu 6,50 à l'examen : note finale 0,70 × 6,50 + 4,50 = 9,05 (NV) et UE A à 9,37. Le jury examine la fiche de délibération de A1 (répartition des notes d'examen par tranches de 2 points, RG-28) et décide, pour **tous** les étudiants de la matière : « note d'examen entre 6 et 8 (8 exclu) → 8 ». Pour Claire, l'examen passe de 6,50 à 8,00 ; la note finale est recalculée : 0,70 × 8 + 4,50 = **10,10** (V) ; l'UE passe à (4 × 10,10 + 20) ÷ 6 = **10,07**, validée. La valeur calculée (9,05) reste conservée à côté de la valeur délibérée (10,10) ; la borne choisie ici est un exemple.

**Étape 6 — Le semestre.** Les cinq UE du semestre valent 6 crédits chacune.

| UE | Moyenne | Validée ? | Crédits acquis |
| --- | --- | --- | --- |
| A | 10,50 | oui | 6 |
| B | 12,10 | oui | 6 |
| C | 9,20 | non (une matière de 2 crédits ≥ 10) | 2 |
| D | 11,05 | oui | 6 |
| E | 10,00 | oui | 6 |
| **Semestre 1** | | | **26 / 30, soit 86,7 %** |

Le **PV semestriel** affiche ces crédits et ce pourcentage, sans décision ; le **PV annuel** réunit les deux semestres et porte la décision de fin d'année ; à la fin du cycle, le **PV récapitulatif** réunit toutes les années.

### 0.4 Arrondi : seulement à la fin

Les calculs intermédiaires gardent toutes leurs décimales ; seuls la note finale de matière et les moyennes d'UE et de semestre sont arrondies à 2 décimales, au plus proche (0,005 et au-dessus arrondi vers le haut, RG-04). Exemple : 0,30 × 13,75 + 0,70 × 9,33 = 4,125 + 6,531 = 10,656 → **10,66**. Arrondir chaque terme d'abord (4,13 + 6,53 = 10,66) donne ici le même résultat, mais pas toujours : c'est pourquoi l'arrondi n'est fait qu'une fois.

### 0.5 Payer pour composer, payer pour voir ses résultats

```mermaid
flowchart LR
  P0["Inscription<br/>0 FCFA payé"] --> P1["25 000 FCFA payés"]
  P1 --> P2["50 000 FCFA payés (cumul)"]
  P0 -. "moratoire validé<br/>par le Doyen" .-> C1
  P1 --> C1["Autorisée à composer<br/>au semestre 1 (RG-08)"]
  P2 --> C2["Autorisée à composer<br/>au semestre 2 (RG-09)"]
  P2 --> R["Résultats publiés<br/>(sinon retenus, RG-30)"]
```

Un étudiant qui compose sous **moratoire** voit ses résultats calculés et délibérés comme les autres, mais ils sont **retenus** : absents des listes affichées et des relevés tant que les droits de l'année ne sont pas payés ; ils apparaissent automatiquement au paiement.

### 0.6 Le redoublant garde ce qu'il a acquis

| Matière de l'UE A | Année 1 | Année 2 (redoublement) |
| --- | --- | --- |
| A1 (4 crédits) | 8,00 NV ; UE A non validée (9,33) | **reprise** : TD refait, nouvel examen (RG-21) |
| A2 (2 crédits) | 12,00 V | **dispensée** : la note 12,00 est reprise telle quelle dans la moyenne de l'UE (RG-20) |

Une matière acquise ne se repasse jamais et sa note ne peut plus être écrasée. Avec 9,50 en A1 l'année 2, l'UE A vaut (4 × 9,50 + 2 × 12) ÷ 6 = 10,33 : elle est validée et A1 est acquise par compensation.

## 1. Jeu de règles

Stocké dans `JeuRegles.parametres`, validé par `JeuReglesSchema` (Zod) dans `packages/contrats`. Valeurs par défaut du seed :

```json
{
  "td": { "presenceMax": 8, "controleContinuMax": 12, "ccSeulMax": 20 },
  "ponderation": "PAR_MATIERE",
  "matiereSansTd": "NOTE_EXAMEN",
  "arrondi": { "decimales": 2, "mode": "HALF_UP" },
  "grilleNotation": [
    { "min": "0", "cote": "F", "points": "0", "mentionFr": "Échec", "mentionEn": "Failed", "abrege": "E / F" },
    { "min": "6", "cote": "E", "points": "0", "mentionFr": "Échec", "mentionEn": "Failed", "abrege": "E / F" },
    { "min": "7", "cote": "D", "points": "1", "mentionFr": "Insuffisant", "mentionEn": "Poor", "abrege": "I / P" },
    { "min": "8", "cote": "D+", "points": "1.3", "mentionFr": "Insuffisant", "mentionEn": "Poor", "abrege": "I / P" },
    { "min": "9", "cote": "C-", "points": "1.7", "mentionFr": "Insuffisant", "mentionEn": "Poor", "abrege": "I / P" },
    { "min": "10", "cote": "C", "points": "2", "mentionFr": "Passable", "mentionEn": "Average", "abrege": "P / A" },
    { "min": "11", "cote": "C+", "points": "2.3", "mentionFr": "Passable", "mentionEn": "Average", "abrege": "P / A" },
    { "min": "12", "cote": "B-", "points": "2.7", "mentionFr": "Assez-bien", "mentionEn": "Fairly good", "abrege": "AB / FG" },
    { "min": "13", "cote": "B", "points": "3", "mentionFr": "Assez-bien", "mentionEn": "Fairly good", "abrege": "AB / FG" },
    { "min": "14", "cote": "B+", "points": "3.3", "mentionFr": "Bien", "mentionEn": "Good", "abrege": "B / G" },
    { "min": "15", "cote": "A-", "points": "3.7", "mentionFr": "Bien", "mentionEn": "Good", "abrege": "B / G" },
    { "min": "16", "cote": "A", "points": "3.8", "mentionFr": "Très bien", "mentionEn": "Very good", "abrege": "TB / VG" },
    { "min": "18", "cote": "A+", "points": "4", "mentionFr": "Excellent", "mentionEn": "Excellent", "abrege": "Ex" }
  ],
  "seuilValidation": { "matiere": "10", "ue": "10" },
  "ponderationUe": "CREDITS",
  "validation": "UE_AVEC_COMPENSATION",
  "statistiques": {
    "tranchesNotes": ["0", "2", "4", "6", "8", "10", "12", "14", "16", "18", "20"],
    "tranchesCredits": ["0", "15", "20", "25", "30", "35", "40", "43", "45", "50", "55", "60"]
  },
  "retenue": { "seuilPublication": "DROITS_ANNUELS", "pvJuryInclutRetenus": true },
  "absenceExamen": "NON_VALIDE_SANS_NOTE",
  "rattrapage": { "eligibles": "MATIERES_NON_VALIDEES", "remplace": "EXAMEN", "conserveTd": true },
  "droitsUniversitaires": { "semestre1Min": 25000, "semestre2Min": 50000, "total": 50000, "cumul": true },
  "fraisPreinscription": { "bordereau": 11000, "dontPreinscription": 6000, "dontFraisMedicaux": 5000 },
  "fraisMedicaux": { "nouveau": 5000, "ancien": 3000 },
  "classement": { "exAequo": "MEME_RANG_ORDRE_ALPHABETIQUE", "ordre": "DECROISSANT" },
  "deliberation": { "sessions": ["RATTRAPAGE"], "individuelles": false },
  "mentionRattrapage": "(R)",
  "arrieres": { "reportes": true, "bloqueInscription": false },
  "saisieTdParEnseignant": false,
  "delaiRequetesJours": 7,
  "capitalisation": null,
  "redoublement": {
    "conserveAcquis": "UE_ET_MATIERE",
    "tdMatiereReprise": "REFAIT",
    "pvMatiereReprise": "ANNEE_EN_COURS",
    "mentionPv": null,
    "droits": "IDENTIQUES",
    "redoublementsMax": null
  },
  "dettes": { "autorisees": null, "maxUe": null, "maxCredits": null }
}
```

Les décimaux (notes, seuils, points, tranches) sont transmis en chaîne pour éviter toute perte de précision ; ils sont convertis en `Decimal` à la lecture. La grille de notation (RG-27) est ordonnée par minimum croissant et commence à 0 ; la tranche d'une note est celle du plus grand minimum inférieur ou égal à la note. Le schéma `JeuReglesSchema` refuse toute clé inconnue.

Un jeu de règles devient `fige = true` dès la première note saisie dans l'année. Le modifier crée une nouvelle version, qui ne s'applique qu'aux calculs lancés ensuite ; chaque `ExecutionCalcul` garde l'id de la version utilisée.

## 2. Règles

| ID | Règle | Statut |
| --- | --- | --- |
| RG-01 | Matière en mode `PRESENCE_ET_CC` : `noteTd = presenceParticipation + controleContinu`, sur 20. Bornes : `0 ≤ presence ≤ td.presenceMax`, `0 ≤ cc ≤ td.controleContinuMax` ; sinon rejet à la saisie. Matière en mode `CC_SEUL` (« TD sans présences » de SYGETU) : `noteTd = controleContinu`, saisi sur `td.ccSeulMax`. | CONFIRMÉE ; mode `CC_SEUL` **CONFIRMÉ** (retour FSEG du 06/12/2026, Q26 : matières sans séances de TD, note de TD notée directement sur 20) |
| RG-02 | **Pondération propre à chaque matière**, lue dans la maquette officielle : `noteFinale = (poidsEe × noteExamen + poidsTd × noteTd + poidsTpe × noteTpe) / 100`, avec `poidsEe + poidsTd + poidsTpe = 100` (contrôle à la maquette). Dans les maquettes 2025-2026, les matières sont à 70/30/0 ou 100/0/0. | **PROVISOIRE** depuis le 23/12/2026 : mode `PONDERE` par défaut d'un choix par session (RG-65, décision de l'utilisateur du 23/12/2026, à confirmer par la FSEG) ; pondération des maquettes **CONFIRMÉE** (maquettes officielles fournies le 01/12/2026) ; **TPE non utilisés** (retour du 06/12/2026, C09 : 70 % examen + 30 % TD) : `poidsTpe = 0`, colonne gardée pour l'avenir |
| RG-03 | Matière sans TD (`poidsTd = 0`, maquette « 100 % EE ») : `noteFinale = noteExamen` ; aucune note de TD n'est demandée. | **CONFIRMÉE** (maquettes ; répond à Q1) |
| RG-04 | Arrondi à `arrondi.decimales` décimales, mode `HALF_UP`, appliqué **uniquement** à la note finale de matière et aux moyennes d'UE et de semestre ; jamais aux étapes intermédiaires. | **CONFIRMÉE** (retour FSEG du 02/12/2026), Q2 |
| RG-05 | **La validation se fait par UE.** Moyenne d'UE = moyenne des notes finales de ses matières pondérée par leurs **crédits** (`ponderationUe = CREDITS` ; `COEFFICIENTS` possible). UE validée si moyenne `≥ seuilValidation.ue` : ses crédits sont acquis et **toutes** ses matières deviennent acquises, y compris celles sous le seuil (compensation intra-UE). UE non validée : seules les matières dont la note finale `≥ seuilValidation.matiere` sont acquises ; les autres sont à reprendre. Le statut de matière (VALIDE / NON_VALIDE) reste calculé pour l'affichage et le rattrapage. Les crédits de l'UE = somme des crédits de ses matières (contrôle à la maquette). | CONFIRMÉE (visite du 27/11/2026) ; seuils 10/20 **CONFIRMÉS** (02/12/2026, Q3) ; pondération PROVISOIRE (Q25) |
| RG-06 | Statut d'une matière : `VALIDE` (V, matière classée), `NON_VALIDE` (NV, matière à rattraper), `ABSENT` (étudiant absent à l'examen : **note vide**, jamais 0 ; matière non validée, à rattraper), `INCOMPLET` (note manquante sans statut : bloque le calcul). | CONFIRMÉE (retour FSEG du 02/12/2026, Q4) ; effet de l'absence en rattrapage PROVISOIRE (Q4-bis) |
| RG-07 | Notes d'examen saisies uniquement par numéro d'anonymat (les notes de TD, elles, sont saisies nominativement, sans anonymat) ; identité révélée seulement après `Epreuve.notesValidees = true` et action « lever l'anonymat » par RE. | CONFIRMÉE |
| RG-08 | **Paiement des droits universitaires.** L'étudiant paie à la banque, en une fois (montant total des droits, 50 000 FCFA) ou en deux tranches ; chaque reçu (banque, numéro, date, montant) est enregistré une seule fois. Autorisé à composer au semestre 1 si **(a)** la somme des paiements VALIDES de nature DROITS_UNIVERSITAIRES de l'inscription `≥ droitsUniversitaires.semestre1Min` (25 000 FCFA) **et (b)** les frais de l'année sont payés : pour un **nouvel étudiant**, le bordereau de préinscription de 11 000 FCFA (`fraisPreinscription.bordereau`, RG-37) ; pour un **ancien**, les frais médicaux de 3 000 FCFA (`fraisMedicaux.ancien`, RG-52) — c'est-à-dire `Inscription.fraisMedicaux ≠ NON_PAYES` ; **ou** si un moratoire ACTIF et validé couvre le semestre 1 (RG-29). La liste des non autorisés donne le motif (droits, préinscription, frais médicaux). Une somme supérieure aux droits annuels (`droitsUniversitaires.total`, 50 000 FCFA) est signalée et ne s'enregistre qu'avec un motif (erreur de saisie probable ou imputation à un arriéré, RG-42). Pour la reprise (POC), le fichier Excel de la faculté porte un seul reçu par étudiant (colonnes D.U, Reçu DU, DATE) : la colonne AUTORISÉ y est calculée par la même règle (colonnes PRÉINSC. / F. MÉD., Reçu PI / FM et MORATOIRE). | **CONFIRMÉE** (chef de projet et FSEG, 06–07/12/2026 ; C31 : paiement possible en une seule tranche) ; moratoire RG-29 |
| RG-09 | Autorisé à composer au semestre 2 si la somme des paiements VALIDES de droits universitaires `≥ droitsUniversitaires.semestre2Min` (50 000 FCFA cumulés, soit la totalité des droits) **et** les frais de l'année payés (condition (b) de RG-08), **ou** moratoire ACTIF et validé couvrant le semestre 2. | **CONFIRMÉE** : 50 000 FCFA cumulés (02/12/2026, Q5 ; confirmé le 06/12/2026, Q24) ; condition (b) étendue au semestre 2 par cohérence avec le semestre 1 (08/12/2026) ; moratoire RG-29 |
| RG-10 | **La délibération n'a lieu qu'après la session de rattrapage d'un semestre** (`deliberation.sessions = [RATTRAPAGE]`). Les sessions normales des deux semestres ne sont pas délibérées : transition `CALCULEE → PUBLIEE` directe. Après le rattrapage, le jury délibère **par matière**, à partir des statistiques par intervalles de notes (RG-28) ; une matière peut ne pas être délibérée. Les critères arrêtés par le jury sont saisis par la cellule informatique (profil SJ), appliqués, puis les résultats sont réimprimés ; les éléments de délibération signés sont archivés (référence et fichier sur la session). | CONFIRMÉE (retour FSEG du 02/12/2026, Q8) |
| RG-11 | Rattrapage : éligibles = inscriptions avec au moins une matière `NON_VALIDE` ou `ABSENT` en SN **dans une UE non validée** (une matière compensée dans une UE validée n'est pas reprise, RG-05) ; pour la matière, la note SR remplace la note d'examen ; la note de TD est conservée ; la note finale est recalculée par RG-02. | **CONFIRMÉE** (retour FSEG du 02/12/2026), Q6 ; note de rattrapage inférieure PROVISOIRE (Q6-bis) |
| RG-12 | Capitalisation des UE, compensation, passage au niveau supérieur. | **BLOQUÉE (Q7)** — renvoyer `null` et l'anomalie `REGLE_NON_DEFINIE` |
| RG-13 | Délibération : décisions appliquées par `ordre` croissant, collectives puis individuelles. Collective : pour chaque résultat de la portée dont `borneInferieure ≤ valeur < borneSuperieure` (borne supérieure exclue, comme sur les fiches « [8 - 10[ »), la valeur délibérée prend la valeur attribuée. Portées : **`NOTE_EXAMEN`** (la note d'examen d'une matière est relevée, puis la note finale est recalculée par RG-02 : « 08 ≤ x < 10 → 10/20 ») ; `MATIERE`, `UE`, `SEMESTRE` (sur la note correspondante) ; **`CREDITS_ANNUELS`** (le total de crédits de l'année est porté à `creditsAttribues` : « [45 - 50[ ramener à 60 » ; les UE manquantes sont alors acquises par décision du jury). Individuelle : même effet pour l'inscription visée. La valeur calculée est toujours conservée ; le statut est recalculé. Décisions `ANNULEE` ignorées. | **CONFIRMÉE** (fiches annotées du 01/12/2026 ; retour du 02/12/2026 : **bornes collectives, au niveau de la matière** — pas de décisions au cas par cas, `deliberation.individuelles = false`) ; bandes de crédits annuels à confirmer (Q8-bis) |
| RG-14 | Après `PUBLIEE` ou `VERROUILLEE`, aucune écriture de note sans réouverture (`VERROUILLEE → DELIBEREE`) motivée par RE. | CONFIRMÉE (conception) |
| RG-15 | Requête fondée : crée une nouvelle version de la note concernée (motif = référence de la requête), relance le calcul de la session. | CONFIRMÉE (conception) |
| RG-16 | PV de synthèse générale = résultats semestre 1 + semestre 2 (après rattrapage et délibération). | CONFIRMÉE |
| RG-17 | Classement par ordre de mérite (moyenne décroissante) ; les ex aequo partagent le même rang et sont listés **par ordre alphabétique** (rangs suivants sautés : 1, 2, 2, 4). À l'édition, l'ordre peut être inversé (mérite croissant, demande A5). | **CONFIRMÉE** : même rang, ordre alphabétique (02/12/2026, Q10) |
| RG-19 | **Programme de l'inscription.** (Principe confirmé le 27/11/2026 : « un étudiant n'ayant pas validé l'UE revient uniquement sur la matière qu'il n'a pas validée ».) À l'inscription, le système génère une `LigneProgramme` par matière de la formation (`COURANTE`). Pour un `REDOUBLANT`, chaque matière couverte par un acquis (RG-20) devient `dispensee = true` ; les autres sont de type `REPRISE`. Pour un `PASSAGE_CONDITIONNEL`, on ajoute une ligne `DETTE` par matière non validée du niveau inférieur. Le programme d'un REDOUBLANT ou PASSAGE_CONDITIONNEL n'est utilisable qu'après validation par RE. Les épreuves, anonymats, autorisations, calculs et PV partent **du programme**, jamais de la seule formation. | PROVISOIRE (Q16, Q17) |
| RG-20 | **Acquis conservés.** `redoublement.conserveAcquis` : `AUCUN` (tout le niveau est repris), `UE` (seules les UE validées sont acquises, avec toutes leurs matières), `UE_ET_MATIERE` (UE validées + matières validées d'une UE non validée). « Une matière validée l'est une fois pour toutes. » **Une matière acquise est verrouillée pour l'étudiant** : toute saisie ultérieure la concernant (note de TD, copie d'examen, rattrapage, décision individuelle ou collective du jury) est refusée (422 `MATIERE_ACQUISE`) ou ignorée par le moteur ; sa note acquise ne peut jamais être écrasée. Correspondance par **code** de matière ou d'UE (stable d'une année à l'autre). Pour une matière dispensée, la note acquise entre telle quelle dans la moyenne de l'UE. | **CONFIRMÉE** (`UE_ET_MATIERE`, visite du 27/11/2026 ; répond à Q16) |
| RG-21 | **TD d'une matière reprise.** `redoublement.tdMatiereReprise` : `CONSERVE` (`noteTdReportee` = TD de l'acquis ou du dernier résultat), `REFAIT` (nouvelle note de TD obligatoire), `MEILLEURE` (la meilleure des deux ; si pas de nouvelle note, la reportée). | **CONFIRMÉE** : TD refait (retour FSEG du 02/12/2026), Q18 |
| RG-22 | **Dettes.** Tant que `dettes.autorisees = null`, le statut `PASSAGE_CONDITIONNEL` et ses lignes `DETTE` ne sont créés **qu'à la main** par GS (motif + référence du PV), validés par RE. Le calcul automatique du passage relève de RG-12. Si `maxUe` ou `maxCredits` est renseigné, un dépassement est refusé avec un message. | Passage avec dettes **CONFIRMÉ** (02/12/2026, Q17 : « un étudiant peut passer au niveau supérieur en ayant des crédits à rattraper (uniquement du niveau 1 pour le niveau 2) et selon les critères de délibération du jury ») : dettes admises **seulement de la L1 vers la L2** ; limite par niveau non fournie : **BLOQUÉE pour l'automatique (Q7, Q17-bis)** ; saisie manuelle autorisée |
| RG-23 | **PV et matières reprises.** `pvMatiereReprise = ANNEE_EN_COURS` : les matières reprises apparaissent dans les résultats de l'année en cours ; les PV de synthèse rappellent les matières validées les années précédentes (acquis, avec leur note et l'année d'obtention). Aucune mention particulière n'est portée sur une matière reprise. Par cohérence avec cette réponse, une ligne `DETTE` (matière d'un niveau inférieur) figure elle aussi sur le PV du **niveau d'inscription**, dans une partie « Matières dues d'un niveau inférieur » ; elle n'entre pas dans les moyennes de ce niveau ; une fois validée, elle crée un acquis et ses crédits s'ajoutent au niveau d'origine. | CONFIRMÉE pour les reprises (02/12/2026, Q19) ; dettes PROVISOIRE (Q19-bis) |
| RG-23b | **Mention « (R) ».** `mentionRattrapage` est portée sur les listes de résultats, les relevés de notes et le profil académique, à côté d'une matière **recomposée en session de rattrapage**. Elle ne désigne ni les redoublants ni les matières reprises. | CONFIRMÉE (02/12/2026, Q9) |
| RG-24 | **Droits des redoublants.** `redoublement.droits = IDENTIQUES` : mêmes seuils RG-08/RG-09 ; sinon objet `{ semestre1Min, semestre2Min }` propre aux redoublants et passages conditionnels. | **CONFIRMÉE** (retour FSEG du 02/12/2026), Q20 |
| RG-25 | **Nombre de redoublements.** Si `redoublement.redoublementsMax` est renseigné et que l'inscription le dépasse (au même niveau), l'inscription est enregistrée mais signalée « à valider par RF » ; elle ne compose pas avant cette validation. `null` = aucun contrôle. | **CONFIRMÉE** : aucun nombre maximal (retour FSEG du 02/12/2026, Q21) |
| RG-26 | **Création des acquis.** Au passage d'une session à `VERROUILLEE`, chaque matière ou UE `VALIDE` (note délibérée si décision) crée un `Acquis` (`origine = CALCUL`). Les acquis antérieurs à l'application sont repris par import ou saisie (`origine = HISTORIQUE`, référence du PV obligatoire) et validés par RE avant d'être utilisés. Un acquis n'est jamais supprimé ; il s'annule avec motif. | CONFIRMÉE (conception) |
| RG-27 | **Grille de notation et d'appréciation.** Toute note ou moyenne sur 20 (matière, UE, semestre, année, cycle) reçoit, selon `grilleNotation`, une **cote** (A+ à F), des **points** (grade points, 0 à 4) et une **mention** bilingue ; la grille est une liste ordonnée `{ min, cote, points, mentionFr, mentionEn, abrege }` couvrant [0 ; 20] sans trou ni chevauchement (validée par Zod), appliquée sur la valeur arrondie (RG-04) : la tranche est celle dont le minimum est le plus grand minimum ≤ la note. **Moyenne pondérée sur 4 (MGP)** d'un semestre, d'une année ou d'un cycle = Σ (crédits de l'UE × points de sa moyenne) / Σ crédits des UE, arrondie à deux décimales. Cotes, points, mentions et MGP sont imprimés sur le relevé de notes, la cote et la mention sur les PV (voir l'encadré ci-dessous). | **CONFIRMÉE** : grille transmise par le chef de projet le 08/12/2026, cohérente avec le relevé de SYGETU (B = 3, B- = 2,7, C = 2) ; borne de la mention entre 7 et 8 à confirmer (Q22-bis) |
| RG-28 | **Statistiques par tranches** (documents de préparation du jury). (1) **Fiche de délibération note d'examen** par matière : tranches de 2 points `statistiques.tranchesNotes`, de [18 - 20[ à [0 - 2[ ; colonnes effectif, % effectif, effectif cumulé, % cumulé (du haut vers le bas). (2) **Statistiques annuelles des crédits** par formation : tranches `statistiques.tranchesCredits`, de [60 - 60] à [00 - 15[ ; mêmes colonnes. Sur la note d'examen avant délibération (fiche 1) ou sur les crédits calculés (fiche 2). | **CONFIRMÉE** (modèles fournis le 01/12/2026 ; répond à Q23) |
| RG-29 | **Moratoire.** Le Doyen accorde un moratoire **par écrit, avec sa signature**, autorisant l'étudiant à composer et fixant une période précise de règlement des droits ; l'application enregistre une **demande** (RG-61) : session couverte, pièces du dossier, échéance et montant à atteindre (25 000 FCFA pour le semestre 1, 50 000 FCFA pour le semestre 2). Saisi par GS, il n'a d'effet qu'après validation par RF. Il autorise à composer (RG-08/RG-09) mais n'autorise pas la publication (RG-30). Il passe à `REGULARISE` quand les paiements atteignent le seuil de publication, à `EXPIRE` après l'échéance. | PROVISOIRE (circuit de la demande modifié le 23/12/2026, à confirmer par la FSEG (décision de l'utilisateur du 23/12/2026) ; voir RG-61) |
| RG-30 | **Rétention des résultats.** À la publication d'une session, toute inscription dont les paiements VALIDES n'atteignent pas `retenue.seuilPublication` (`DROITS_ANNUELS` = `droitsUniversitaires.semestre2Min`), ou sous moratoire non régularisé, reçoit une `RetenueResultats` (motif NON_PAYE ou MORATOIRE). Ses résultats sont calculés et délibérés normalement, figurent sur le PV du jury (`retenue.pvJuryInclutRetenus`), mais **n'apparaissent ni sur les listes publiées, ni sur les relevés, ni sur la liste des admis affichée** ; ils figurent sur la liste interne LISTE_RESULTATS_RETENUS (« étudiants à ne pas afficher »). La retenue est levée automatiquement dès que le seuil est atteint (journal `RETENUE_LEVEE`), ou par RF avec motif. | CONFIRMÉE (visite du 27/11/2026) ; seuil : droits annuels soldés (50 000 FCFA, Q24) |
| RG-31 | **Double contrôle avant levée d'anonymat.** Pour chaque épreuve : (1) impression de la liste « anonymat + matricule + nom » et pointage des associations (`associationsPointees…`) ; (2) impression de la liste « anonymat + note » et pointage contre la fiche de report signée par l'enseignant (`notesPointees…`, référence de la fiche). La levée d'anonymat (RG-07) est refusée tant que les deux pointages ne sont pas faits. Un écart constaté se corrige par une nouvelle version de la note, avec motif. Les listes sont vérifiées sur papier par une **commission de contrôle** (enseignants et moniteurs désignés par le Doyen) ; la cellule informatique corrige les écarts et enregistre chaque pointage avec la référence de la commission. Les anonymats sont tamponnés au composteur sur l'en-tête et le cahier de composition **juste après l'épreuve, à l'insu des candidats** (précision du 08/12/2026), puis saisis (Q14) ; un étudiant a un anonymat différent par matière. Les intervalles d'anonymats sont attribués **par matière** ; pour une matière commune à plusieurs spécialités, **par spécialité** (retour du 06/12/2026, C08 et C40). L'application n'imprime pas d'étiquettes d'anonymat : la FSEG juge l'impression et le collage trop lourds pour de grands effectifs (C46). | CONFIRMÉE (visite du 27/11/2026 et retour du 02/12/2026) ; libellés PROVISOIRES (Q34) La levée se fait **par matière** (épreuve par épreuve, décision du chef de produit du 18/12/2026) dès que l'épreuve est contrôlée et doublement pointée ; la session passe en `ANONYMAT_LEVE` avec la dernière épreuve levée ; le calcul et la publication restent ceux de la session. |
| RG-32 | **Structure des formations.** Cycle → niveau → filière → spécialité (option). Niveau 1 : filière « Tronc commun », sans spécialité ; niveau 2 : filière ; à partir du niveau 3 : filière (Gestion, Économie) et spécialité. Une formation = (année, niveau, filière, spécialité éventuelle). Les codes de SYGETU (cycles LIC/MAS/DOC, niveaux, spécialités, UE, matières) sont repris. Le **Doctorat** est déjà ouvert à la FSEG (4 doctorants en 2025-2026, non gérés dans SYGETU) : le cycle DOC existe dans le paramétrage mais n'est activé qu'après les consignes de l'université (Q28). Spécialité du tronc commun L1-L2 : code **SEG** (et non SEGA). La liste des départements et des spécialités par cycle sera transmise par la FSEG (Q80). | CONFIRMÉE ; codes PROVISOIRES jusqu'à la liste officielle (Q29, Q80) ; Doctorat en attente (Q28) |
| RG-33 | **Dossier de préinscription.** La préinscription se fait **en ligne, sur le site officiel de l'université** (retour du 06/12/2026, Q30), sur une campagne unique par an dont les dates sont fixées par le Recteur (Q37) ; sur les sites d'enrôlement, les agents de la scolarité et des étudiants volontaires aident les candidats, puis les dossiers papier sont acheminés au Décanat (Q35). **La faculté ne reçoit aucune donnée de cette plateforme** : elle reprend aujourd'hui à la main les informations du dossier physique et produit le matricule à la main (précision du chef de projet, 08/12/2026). L'application procède en deux temps : (1) **phase 3, à l'ouverture de la préinscription** : la fiche de préinscription est **téléchargée en fichier numérique depuis le site de préinscription** (aucune numérisation) et conservée comme pièce du dossier (`PieceDossier` de type FICHE_PREINSCRIPTION) ; l'application en extrait les champs **depuis la couche texte du PDF** (fichier généré par la plateforme, texte sélectionnable : lecture déterministe par libellés, sans OCR ; OCR seulement pour un fichier scanné, RG-49), ou **depuis le code QR** de la fiche (contenu en clair « Dossier, Nom, Ne(e), Sexe, Etab, Niveau, Choix 1, Choix 2, Email, Tel », lu dans le fichier ou à la douchette sur la fiche papier) ; le numéro de dossier UEB-AAAA-NNNNNN est enregistré dans `DossierPreinscription.referenceExterne` (unique : une candidature n'est reprise qu'une fois) ; une fiche dont l'établissement n'est pas la FSEG est refusée ; seuls les champs utiles à la gestion académique sont repris (voir 82-B.5) ; l'agent vérifie et confirme ; la reprise se fait **candidature par candidature** (la faculté ne reçoit pas de fichier complet des préinscrits) ; saisie manuelle toujours possible ; reprise ponctuelle du registre Excel en cours ; (2) **dès que l'université en donne l'accès** : réception des préinscrits par l'**API de la plateforme de l'université** (partie 82-C) ; le module de connexion est développé en phase 3 et testé sur un simulateur, pour être activé sans délai (Q84). Statuts : IMPORTE (reçu par l'API), BROUILLON (saisi ou lu) → SOUMIS → (INCOMPLET ⇄ SOUMIS) → VALIDE ou REJETE ; EN_COMMISSION pour les dossiers de Master et de transfert, étudiés par une commission désignée par le Doyen (référence de la décision obligatoire, Q42). Les pièces sont classées **fondamentales** ou **complémentaires** : un dossier sans toutes ses pièces fondamentales reste INCOMPLET (« mis de côté ») ; un dossier complet en pièces fondamentales peut être validé, les pièces complémentaires manquantes restant listées « à compléter » sur la fiche (Q41). Le contrôle de conformité est fait par tout agent de la scolarité (GS) puis par la cellule informatique. Une **réinscription** (ancien étudiant, déjà matriculé) ne passe pas par la préinscription : elle crée directement l'inscription de l'année (Q42). INCOMPLET, EN_COMMISSION et REJETE exigent un motif ; aucun dossier n'est supprimé. | **CONFIRMÉE** dans son principe (retour du 06/12/2026, Q30, Q35, Q37, Q41, Q42) ; API de l'université à obtenir (Q84) |
| RG-34 | **Attribution du matricule.** La validation du dossier par le **chef du bureau des inscriptions, transferts et statistiques** (Q51) déclenche l'attribution, dans une seule transaction : calcul du matricule, création de l'`Etudiant` (origine PREINSCRIPTION), liaison du dossier. Format : `AA` (deux derniers chiffres de l'année académique d'entrée) + `EM` (« Economics Management ») + numéro sur 4 chiffres + **lettre du niveau d'entrée** : L1 → A, L2 → B, L3 → D, M1 → C, M2 → E (Q56 ; exemples observés 26EM0001A, 25EM0006C pour un Master 1). Compteur `CompteurMatricule` par année et par lettre (verrou de ligne, aucun trou réutilisé, aucun doublon). Le matricule n'est jamais modifié ni réattribué ; un étudiant garde le matricule de son niveau d'entrée. | **CONFIRMÉE** (retour du 06/12/2026, Q51, Q56) ; compteur par lettre et lettre du Doctorat à confirmer (Q82) |
| RG-35 | **Correction d'identité.** Avant l'import, une erreur se corrige directement dans le fichier Excel. Après, toute modification d'un champ d'identité d'un étudiant passe par une `CorrectionIdentite` (motif, justificatif légal présenté par l'étudiant : carte nationale d'identité ou acte de naissance) faite sous le contrôle du chef de la cellule informatique et validée par RF ; à la validation, l'`Etudiant` prend la nouvelle valeur, `version + 1`, journal `IDENTITE_CORRIGEE`. Les documents déjà édités ne changent pas ; une réédition porte la valeur corrigée. Le matricule n'est pas un champ corrigeable. | **CONFIRMÉE** (retour du 06/12/2026, Q11, Q49) |
| RG-36 | **Doublons.** À la saisie d'un dossier, recherche d'un étudiant ou d'un dossier de même nom et prénoms (sans accents ni casse) et même date de naissance : le dossier est marqué `doublonPossibleAvecId` ; sa validation exige que GS confirme « personne différente » avec motif, sinon le dossier est rattaché à l'étudiant existant. | CONFIRMÉE (conception) |
| RG-37 | **Reçu bancaire de préinscription.** Le reçu de paiement délivré par la banque est une pièce obligatoire du dossier. Modèle observé : bordereau de versement espèces CCA Bank (versement possible dans toutes les agences CCA Bank du Cameroun, C38), au crédit du compte « Rectorat et services communs », motif « PREINSCRIPTION + nom du candidat », 11 000 FCFA, dont **6 000 FCFA de frais de préinscription et 5 000 FCFA de frais médicaux** (précision de la FSEG du 08/12/2026) ; ce sont donc des frais **distincts des droits universitaires** (le registre de préinscription a des colonnes D.U1 et D.U2 séparées). Sa saisie (banque, n° de reçu, date, montant) est contrôlée : un même couple (banque, n° de reçu) ne peut servir qu'une fois, ni dans un autre dossier ni dans un paiement déjà enregistré. À la préinscription, seuls ces frais sont payés : le bordereau n'est jamais rattaché aux droits universitaires, qui sont payés et enregistrés plus tard, à l'inscription (F-12). | CONFIRMÉE (11 000 FCFA, frais distincts des D.U) ; authenticité : voir RG-37b |
| RG-37b | **Authenticité des reçus bancaires.** Le **service financier de la FSEG vérifie manuellement** le reçu présenté par l'étudiant, puis le certifie (signature du responsable et cachet) ; **la banque transmet ses relevés de versements à la demande de la faculté** (Q47). L'application enregistre pour chaque reçu la certification (date, agent du service financier), refuse un numéro de reçu déjà utilisé (RG-18) et signale les reçus non encore certifiés. Quand la faculté obtient un relevé de la banque (fichier Excel ou CSV), elle peut le charger : l'application rapproche les versements des reçus enregistrés (banque, numéro, montant, date) et liste les reçus absents du relevé et les versements sans reçu enregistré. Si un reçu porte un code QR, son contenu peut être enregistré (champ facultatif `codeQr`, unique). | **CONFIRMÉE** (06/12/2026, Q47) ; rapprochement avec le relevé PROPOSÉ |
| RG-52 | **Frais médicaux.** Dus chaque année. **Nouvel étudiant** : 5 000 FCFA compris dans le bordereau de préinscription de 11 000 FCFA (RG-37) ; à la validation du dossier (RG-34), l'inscription de la première année est marquée « frais médicaux payés avec la préinscription », avec la référence du bordereau. **Ancien étudiant** (redoublant, admis au niveau supérieur, réinscrit) : 3 000 FCFA payés à l'inscription avec le quitus téléchargé depuis son compte sur la plateforme de l'université, enregistrés comme un `Paiement` de nature FRAIS_MEDICAUX (reçu unique, RG-18), distinct des droits universitaires. **Condition pour composer** (08/12/2026) : sans le bordereau de préinscription (nouveau) ou les frais médicaux (ancien), l'étudiant n'est pas autorisé à composer, sauf moratoire (RG-08, RG-09). Paramètres `fraisMedicaux.nouveau` (5 000) et `fraisMedicaux.ancien` (3 000). La situation financière (F-14) affiche pour chaque inscription le statut des frais médicaux : PAYES_PREINSCRIPTION, PAYES (reçu), NON_PAYES ; la liste des étudiants aux frais médicaux non payés est disponible par formation. | **CONFIRMÉE** (08/12/2026 : le nouveau ne paie que les 11 000 FCFA ; le quitus de 3 000 FCFA joint au fichier de préinscription est générique et concerne les anciens, qui le téléchargent depuis leur compte sur la plateforme ; condition pour composer, Q87) |
| RG-38 | **Liste des admis (Licence 3)** : total de crédits cumulés (180 pour la licence), moyenne générale, puis pour chaque année du cycle : moyenne, crédits et année académique d'obtention. Cette présentation est **propre au niveau 3**, qui récapitule les trois années ; les niveaux 1 et 2 ont un autre modèle, à fournir (C22, Q79). | CONFIRMÉE pour le niveau 3 (retour du 06/12/2026) ; modèle L1-L2 à fournir (Q79) ; règle d'admission PROVISOIRE (Q7) |
| RG-39 | **Saisie des en-têtes de copies.** Le numéro d'anonymat est saisi deux fois, sur deux écrans : sur l'en-tête détaché de la feuille de composition (avec le matricule, É-10) et sur le corps de la copie (avec la note, É-11) ; le rapprochement se fait par ce numéro. À la saisie de l'en-tête : le nom correspondant au matricule s'affiche aussitôt pour contrôle visuel. **Refusés** : anonymat déjà saisi pour l'épreuve ; étudiant ayant déjà un anonymat pour l'épreuve. **Acceptés avec signalement** : (1) étudiant **non autorisé à composer** — la copie est enregistrée (`composeSansAutorisation`), la note est saisie et calculée, les résultats sont retenus à la publication (RG-30) et publiés dès la régularisation ; (2) **matricule inconnu** — l'en-tête est enregistré (`MATRICULE_INCONNU`, matricule tel qu'écrit) dans la liste interne « En-têtes non rattachés », consultable par RE et GS lors des requêtes, jamais publiée ; RE peut le rattacher ensuite à un étudiant avec un motif ; (3) anonymat hors de l'intervalle de l'épreuve. Le moteur ignore les copies non rattachées (anomalie non bloquante EN_TETE_NON_RATTACHE). **Séparation** : deux profils distincts et incompatibles — l'opérateur de saisie des en-têtes (OSE, saisie nominative : en-têtes, notes de TD) et l'opérateur de saisie des notes (OSN, saisie anonyme : notes d'examen). Le serveur vérifie en plus, épreuve par épreuve, que l'auteur des en-têtes n'est pas l'auteur des notes. | CONFIRMÉE (chef de projet, 02/12/2026) |
| RG-53 | **Impression de la liste en fin de saisie.** Toute saisie se termine par l'impression de sa liste de contrôle : notes de TD d'une matière → liste des notes de TD (E-04), à faire signer par l'enseignant ; en-têtes d'une épreuve → liste anonymats – matricules – noms (E-05), mention « CONFIDENTIEL », remise sous pli au responsable des examens et à la commission ; notes d'une épreuve → liste anonymats – notes (E-06), pointée contre la fiche de report. L'action « Terminer la saisie » enregistre la clôture et ouvre l'impression ; la saisie n'est close (état `SAISIE_TERMINEE`) qu'après génération du PDF. La liste porte la date et l'heure, l'auteur de la saisie, le nombre de lignes et une référence ; toute réimpression est journalisée et marquée « Réimpression n° k ». Une correction après impression rouvre la saisie avec motif et impose une nouvelle impression. | CONFIRMÉE (demande du chef de projet, 10/12/2026) |
| RG-54 | **Certificat de scolarité.** Délivré par la scolarité (F-42) pour une inscription de l'année **autorisée à composer au semestre 1** (RG-08 : première tranche des droits universitaires et frais de l'année payés, ou moratoire actif). Toujours définitif (référence `SIGLE-CS-AAAA-NNNN`, empreinte, archive) ; texte dans la langue choisie ; signé par la qualité paramétrée pour ce type dans É-21, à défaut « Le Doyen ». Refusé pour un matricule bloqué (RG-43). | PROPOSÉE (Q88) |
| RG-55 | **Relevé de notes délivré après solde des droits.** Le relevé de notes d'une année (maquette G10) n'est délivré qu'à un étudiant dont les **droits universitaires de l'année sont entièrement payés** (paiements valides ≥ `droitsUniversitaires.total`), dont les résultats ne sont pas retenus (RG-30, invariant 14), dont au moins un semestre est calculé et dont le matricule n'est pas bloqué (RG-43). Il se demande pour un étudiant (É-07) ou **en masse pour tout un niveau** (année, niveau, spécialité facultative ; É-17) : un document, une page par étudiant retenu, dans l'ordre alphabétique ; les autres sont écartés sans erreur, et la demande est refusée si aucun n'est retenu. Pour chaque semestre, les notes viennent de la dernière exécution du rattrapage si l'étudiant y figure, sinon de la session normale. Définitif seulement quand les sessions utilisées sont publiées ou verrouillées ; sinon provisoire, avec le filigrane. | PROPOSÉE (Q89) |
| RG-56 | **Nombre de présents (émargés) et nombre de copies.** Pour chaque épreuve, l'opérateur des en-têtes (F-20 E) saisit le **nombre d'émargés** relevé sur la feuille de présence, avec sa référence facultative (`PUT /epreuves/{id}/presents`, mêmes états de la session que la saisie des en-têtes, journalisé avec l'ancienne et la nouvelle valeur), **avant tout en-tête** (RG-59). L'**écart** = copies non annulées − émargés est affiché sur l'épreuve (É-10, É-12) et sur la liste de contrôle E-05. **Écart non bloquant depuis le 23/12/2026** : un écart entre émargés, copies et notes est une **alerte** (`alertes` de l'épreuve : `ECART_PRESENTS_COPIES`, `ECART_NOTES_PRESENTS`, `COPIES_SANS_NOTE`, `EN_TETES_NON_RATTACHES`) ; seul un nombre non saisi refuse « Terminer la saisie » (422 `erreurs.epreuve.presentsNonSaisis`) et le contrôle de l'épreuve (409 `SAISIE_INCOMPLETE`, motif `PRESENTS_NON_SAISIS`). | PROVISOIRE (à confirmer par la FSEG, décision de l'utilisateur du 23/12/2026 ; remplace l'écart bloquant du 18/12/2026) |
| RG-57 | **Demandes de correction.** Une donnée saisie se corrige sur demande motivée, déposée par un compte et traitée par un autre (numéro `DC-AAAA-NNNN`, pièce justificative facultative). **Examens** : en-tête d'une copie (matricule ou numéro d'anonymat), note d'examen (copie désignée par son numéro d'anonymat), note de TD ; déposées par l'opérateur des en-têtes, l'opérateur des notes ou le responsable des examens selon l'objet, appliquées par le responsable des examens : le serveur relève la valeur actuelle au dépôt, refuse une demande identique ou sur une donnée modifiée depuis, puis applique en une transaction (nouvelle version de la note au motif « Demande DC-… », copie rattachée à l'inscription du matricule proposé avec les contrôles de RG-18, RG-19, RG-20, pointage RG-31 annulé si l'épreuve est contrôlée et l'anonymat non levé, saisie rouverte sinon, RG-53). Possibles de l'ouverture de la session à la délibération ; plus après la publication, le verrouillage ou l'édition d'un PV définitif (requêtes des étudiants, F-37, F-38). Appliquée après le calcul : la demande porte « recalcul requis ». **Référence** : le responsable de la faculté signale une erreur de la maquette (formation, UE, matière) ou de l'identité de l'établissement (F-77) ; la scolarité la corrige par les écrans existants (É-03, É-21) et marque la demande traitée. **Contrôles** : droits par objet dans la section `demandes_correction` de `habilitations.yaml` ; séparation RG-39 avant la levée (qui a vu la correspondance d'une épreuve ne dépose, ne lit ni ne traite une demande sur ses notes ; qui en a saisi les notes, une demande sur ses en-têtes) ; une demande de note d'examen ne montre jamais l'identité ; celui qui traite n'est ni le demandeur ni l'auteur de la donnée (quatre yeux) ; seul le demandeur annule sa demande en attente. | PROPOSÉE (décision du chef de produit du 18/12/2026, à confirmer par la FSEG) |
| RG-58 | **Cohérence des effectifs d'une épreuve.** Cinq nombres sont comptés sur la même épreuve : **inscrits** (étudiants attendus à l'épreuve, ceux de la feuille de présence : programme utilisable portant la matière, ligne ni annulée ni dispensée, toutes formations confondues, RG-19 ; en session de rattrapage, admis au rattrapage de la matière), **solvables** (parmi eux, autorisés à composer au semestre : RG-08, RG-09, RG-29, mêmes seuils que la liste d'autorisation, à la date de la consultation), **présents** (nombre relevé en salle, RG-56 ; inconnu tant qu'il n'est pas saisi), **copies** (en-têtes enregistrés, non annulés) et **en-têtes rattachés** (copies dont l'étudiant est connu). Quatre contrôles : solvables ≤ inscrits (`SOLVABLES_INSCRITS`, vrai par construction, gardé comme garde-fou), présents ≤ solvables (`PRESENTS_SOLVABLES`), copies ≤ présents (`COPIES_PRESENTS`), en-têtes rattachés = copies (`EN_TETES_COPIES`). Chacun est `CONFORME`, en `ALERTE` avec son écart, ou `EN_ATTENTE` tant que le nombre de présents manque. **Ces contrôles signalent, ils ne bloquent rien** : les seuls refus restent ceux de RG-56 ; des présents au-delà des solvables s'expliquent par un étudiant qui a composé sans autorisation (RG-39). **Identification par élimination** d'une copie sans étudiant (matricule inconnu) ou d'un en-tête qui reste à saisir (présents − copies) : `PROPOSITION` s'il y a un seul élément à identifier, un seul inscrit attendu sans en-tête rattaché et pas plus de copies que de présents : cet étudiant est proposé ; `ARBITRAGE` dès que deux copies ou plus sont sans étudiant, ou qu'une copie a plusieurs candidats : le responsable des examens tranche, d'après les copies et la feuille de présence ; `SANS_CANDIDAT` quand tous les inscrits attendus ont déjà leur en-tête : il tranche aussi (étudiant non attendu à l'épreuve, ou en-tête saisi deux fois). La proposition n'écrit rien : le rattachement reste fait au droit de contrôle (F-20 V), avec un motif, par un autre compte que l'auteur de l'en-tête (`POST /copies/{id}/rattacher`, contrôles de RG-18, RG-19 et RG-20). Lecture : `GET /epreuves/{id}/coherence` et `GET /sessions/{id}/coherence` (F-28 L), nombres et codes seulement, sans identité ni numéro d'anonymat ; `GET /epreuves/{id}/sans-en-tete` (F-20 L), identité des inscrits attendus sans en-tête, sans numéro d'anonymat, refusée avant la levée d'anonymat à qui a saisi des notes de l'épreuve (403 `SEPARATION_ANONYMAT`, RG-39). Affichée sur É-10 et É-12. | PROVISOIRE (demande du 22/12/2026, à confirmer par le chef de produit : « copies » désigne les en-têtes enregistrés, pas un nombre de copies compté à la main ; voir le journal du 22/12/2026) |
| RG-63 | **Complétude d'un PV des notes d'examen.** Un PV des notes (`RESULTATS_MATIERE`, par matière ou par UE : un PV par matière de l'UE) n'est produit, provisoire comme définitif, que si, pour chaque matière du PV composée dans la session (une épreuve porte son code) : la saisie des en-têtes et des notes est terminée, aucune copie rattachée à un étudiant n'est sans note, l'anonymat est levé ; et si les résultats de la session sont calculés (dernière exécution du moteur, session à l'état `CALCULEE` ou au-delà). Aucun PV d'examen avant la levée de l'anonymat. Sinon : refus 409 `PV_INCOMPLET`, `params.manques` : une ligne par manque (code et intitulé de la matière, motif `SAISIE_NON_TERMINEE`, `NOTES_MANQUANTES` avec le nombre de copies, `ANONYMAT_NON_LEVE` ; `CALCUL_NON_FAIT` pour la session), affichée en liste sur É-17. Une matière sans épreuve dans la session n'attend rien. | PROVISOIRE (décision de l'utilisateur du 23/12/2026, à confirmer par la FSEG) |
| RG-64 | **Complétude du PV des notes de TD.** Le PV des notes de TD (`PV_NOTES_TD` : une matière, une UE, ou une formation et un semestre ; un PV par matière à TD, les matières sans TD étant écartées) n'est produit que lorsque, pour chacune de ses matières, tous les inscrits qui la suivent (programme utilisable, ligne ni annulée ni dispensée, RG-19) ont une note de TD complète (total calculé) et que la saisie des TD est validée par le responsable des examens (F-18). Sinon : refus 409 `PV_INCOMPLET`, `params.manques` listant par matière `NOTES_TD_MANQUANTES` (avec le nombre d'étudiants) et `NOTES_TD_NON_VALIDEES`. | PROVISOIRE (décision de l'utilisateur du 23/12/2026, à confirmer par la FSEG) |
| RG-59 | **La présence fait foi.** Le nombre d'émargés de la feuille de présence est saisi **avant tout en-tête** : un en-tête est refusé tant qu'il manque (422 `erreurs.epreuve.presentsAvantEnTete`, champ `nombrePresents`) et l'écran É-10 désactive la saisie avec la raison. L'opérateur des en-têtes corrige ce nombre jusqu'à la validation de sa saisie ; ensuite, seulement après un renvoi en saisie par le responsable des examens (RG-60) : sinon 409 `ETAT_INVALIDE` (`erreurs.epreuve.presentsValides`). L'opérateur des notes voit le nombre d'émargés (un nombre, aucun nom) et une alerte si le nombre de notes en diffère (É-11). | PROVISOIRE (décision de l'utilisateur du 23/12/2026, à confirmer par la FSEG) |
| RG-60 | **Validation de chaque opérateur, renvoi et levée motivée.** Chaque opérateur valide sa propre saisie (« Terminer la saisie » des en-têtes, RG-53 ; des notes). Le responsable des examens (F-25 V) peut alors **renvoyer en saisie l'opérateur concerné**, avec un motif obligatoire (`POST /epreuves/{id}/renvoyer-saisie`, `cible` = `EN_TETES` ou `NOTES`) : seule la validation de cet opérateur est effacée, avec ses pointages ; l'autre opérateur garde la sienne. Refusé si la saisie visée n'est pas validée (422 `erreurs.epreuve.renvoiSansValidation`) ou si l'anonymat est levé (409). Une session contrôlée revient en saisie (action `RENVOYER_OPERATEUR`). Journal `EPREUVE_EN_TETES_RENVOYES` ou `EPREUVE_NOTES_RENVOYEES`, avec le motif. Ou bien il **lève l'anonymat malgré les alertes** (F-26 E), avec un motif obligatoire : le motif, la date, l'auteur et les alertes du moment sont conservés sur l'épreuve (`motifLevee`, `alertesLevee`, `anonymatLeveLe`, `anonymatLeveParId` ; servis dans `levee` de `GET /epreuves/{id}`) pour la zone « Observations » des PV. | PROVISOIRE (décision de l'utilisateur du 23/12/2026, à confirmer par la FSEG) |
| RG-61 | **Demande de moratoire.** L'étudiant dépose un dossier papier à la scolarité. GS (F-61 E) crée la demande : l'application lui attribue une **référence unique** `<sigle>-MOR-AAAA-NNNN` (sigle de l'établissement en vigueur, année de la demande, rang dans l'année), jamais modifiée ni réattribuée, que GS recopie sur le dossier ; GS coche les **pièces présentes** dans la liste qu'il paramètre (F-80, pièce désactivée et jamais supprimée), fixe le **montant à atteindre** (seuil de publication propre à l'étudiant), l'**échéance** (date à venir) et **une session** parmi les sessions de l'année de l'inscription dont les résultats ne sont pas publiés ; un motif est obligatoire. Une seule demande en attente ou active par inscription et par session. RF (F-61 V) ouvre les demandes en attente, vérifie les pièces sur le dossier papier puis **valide ou refuse, avec un motif dans les deux cas** ; jamais l'auteur de la demande (quatre yeux) ; une demande dont l'échéance est passée ou dont la session est publiée ne peut plus être validée. Validée, elle autorise à composer aux épreuves de sa session (RG-08, RG-09 : semestre de la session). Les retenues de la session sont levées quand les paiements VALIDES atteignent le montant à atteindre de la demande (à défaut, le seuil de RG-30). **Échéance dépassée** sans régularisation : la demande validée est EXPIRÉE (statut calculé à la lecture, DA-64) ; ses résultats restent retenus jusqu'au paiement ou à une levée motivée par RF (F-62 V, RG-30). | PROVISOIRE (décision de l'utilisateur du 23/12/2026, à confirmer par la FSEG) |
| RG-65 | **Mode de calcul de la note finale.** Le responsable des examens choisit, à la création de la session normale et pour toute la session, le calcul de la note finale d'une matière : `PONDERE` (RG-02, pourcentages de la maquette ; valeur par défaut) ou `SIMPLE` : moyenne arithmétique, sans poids, des notes que la maquette demande (poids non nul) : `(noteExamen + noteTd) / 2` ; une matière sans TD (RG-03) garde la note d'examen seule dans les deux modes. Arrondi à la fin seulement (RG-04) ; une note de TD absente vaut 0 comme en RG-02. La moyenne d'UE reste pondérée par les crédits (RG-05) dans les deux modes. La session de rattrapage reprend le mode de la session normale du semestre (non modifiable séparément). Changement : `POST /sessions/{id}/mode-calcul` (F-76 E), motif obligatoire, journalisé, permis jusqu'à la publication (de `OUVERTE` à `DELIBEREE`, sinon 409 `ETAT_SESSION_INVALIDE`) ; une session déjà calculée est recalculée aussitôt (nouvelle exécution). Le mode est affiché, avec une phrase et un exemple chiffré, sur la saisie des notes de TD et d'examen, le contrôle, le suivi de session et les résultats ; jamais sur un PV ni un document édité. Exemple : examen 12, TD 15, maquette 70/30 → pondéré 12,90 ; simple 13,50. | PROVISOIRE (décision de l'utilisateur du 23/12/2026, à confirmer par la FSEG) |
| RG-40 | **Affectation des enseignants aux matières.** Chaque matière d'une maquette (donc d'une année) reçoit une ou plusieurs affectations : un **responsable** (titulaire, un seul en cours à la fois), des co-intervenants et des chargés de TD, éventuellement par groupe de TD. L'affectation est proposée par la scolarité et validée par le responsable de la faculté ; elle n'est jamais supprimée : un remplacement en cours d'année clôture l'affectation (date de fin, motif) et en crée une nouvelle. Une matière commune à plusieurs spécialités peut être affectée en une fois pour toutes ses formations. La duplication de la maquette d'une année propose de reprendre les affectations (à valider). Effets : le périmètre du profil ENS est l'ensemble des matières où il a une affectation validée en cours ; le nom du responsable s'imprime sur la fiche de report, le PV des notes et les résultats par matière ; un enseignant affecté à une matière ne traite ni la requête ni la validation qui la concernent (RG-21, incompatibilité RE + ENS). Une matière sans responsable validé est signalée au contrôle de la maquette, sans bloquer la saisie. | PROPOSÉE (Q62) |
| RG-41 | **Traduction automatique des textes paramétrés.** Les textes que la faculté paramètre (lignes d'en-tête, noms de l'université et de la faculté, qualités des signataires, intitulés de cycles, niveaux, filières, spécialités, UE et matières) se saisissent dans **une seule langue** ; la traduction dans l'autre langue s'affiche aussitôt. Ordre de recherche : (1) glossaire de l'application (expressions institutionnelles livrées, puis toute traduction déjà corrigée) ; (2) moteur de traduction libre installé sur le serveur, sans Internet ; (3) à défaut, le texte d'origine est recopié et signalé « à traduire ». La casse est conservée (« RÉPUBLIQUE DU CAMEROUN » → « REPUBLIC OF CAMEROON »). Chaque traduction est corrigeable ; une correction entre dans le glossaire et sert partout ensuite. Une traduction de l'en-tête est figée dans la version de l'établissement validée : un document déjà édité ne change jamais. | PROPOSÉE (Q63) ; évolution ultérieure (d'ici là : saisie manuelle de l'anglais) |
| RG-42 | **Arriérés de droits universitaires.** Les paiements d'un étudiant sont consultables sur toutes ses années (historique par inscription). Le solde dû d'une année (`droits annuels − paiements valides`) non réglé à la clôture de l'année est reporté comme **arriéré** sur la situation de l'étudiant ; un paiement ultérieur peut être imputé à l'arriéré (choix de l'année au moment de l'enregistrement du reçu) et lève alors la rétention des résultats de cette année-là (RG-30). Effet de l'arriéré sur la nouvelle inscription : signalé, non bloquant (`arrieres.bloqueInscription = false`). | PROPOSÉE (demande A3 du 02/12/2026, Q66) |
| RG-43 | **Blocage d'un matricule.** La cellule informatique peut bloquer un étudiant (motif et référence de la décision obligatoires) et le débloquer (motif) ; chaque opération est journalisée et validée par le responsable de la faculté. Effets proposés tant qu'il est bloqué : pas de nouvelle inscription ni de saisie d'en-tête de copie, aucun document édité à son nom (relevé, attestation), présence signalée dans les listes internes ; ses notes et résultats sont conservés. | PROPOSÉE (demande A2 du 02/12/2026, Q65) |
| RG-44 | **Jury de synthèse et ses listes.** Les admis d'un niveau (jury de passage) et les diplômés d'un cycle (jury de diplomation) sont déclarés par un **jury de synthèse**, qui a sa propre date (distincte de la date de la session d'examen). Ses documents sont des **documents du jury**, pas des PV : en-tête « JURY DE SYNTHÈSE DE … / EN DATE DU … / SESSION D'EXAMEN DU … / nature de la liste ». La liste initiale est établie à partir du PV annuel ou du PV récapitulatif du cycle définitifs ; une fois signée (PDF déposé), elle est figée. Après des requêtes fondées, l'application calcule la **liste additive** : étudiants désormais admis qui ne figurent dans aucune liste précédente du même jury ; elle porte le numéro d'ordre suivant, la mention « LISTE ADDITIVE APRÈS REQUÊTES » et un motif. Un étudiant qui ne remplit plus les conditions ne disparaît pas d'une liste signée : il faut une liste rectificative motivée. Colonnes : rang, noms et prénoms, matricule, % de crédits capitalisés, moyenne sur 20, mention. Pas de moyenne pondérée sur 4 ni de cote (décision du chef de projet, 03/12/2026). | PROPOSÉE (modèle transmis le 03/12/2026 ; Q73, Q74) |
| RG-45 | **Paramétrage par modèle Excel.** L'application génère un classeur de paramétrage (vide ou pré-rempli avec le paramétrage de l'année) et le recharge. (1) Une ligne est identifiée par son **code** métier ; une ligne nouvelle crée l'élément, une ligne modifiée le modifie, « Actif = N » le désactive ; une ligne absente ne supprime rien ; une cellule facultative vide ne change rien. (2) Chaque feuille n'est traitée que si l'utilisateur a le droit E sur la fonction de l'écran qu'elle remplace ; sinon elle est ignorée et signalée. (3) Contrôles identiques à la saisie à l'écran (pondérations = 100, crédits de l'UE = somme des matières, unicités, références, schéma du jeu de règles, incompatibilités de profils, un responsable par matière). (4) Tout ou rien : une seule erreur empêche l'application ; l'application se fait en une transaction, dans l'ordre des dépendances. (5) Ce qui exige une validation à l'écran l'exige aussi après import : jeu de règles (RE), année, en-tête, signataires, affectations, ouverture de campagne, profils RE et SJ (RF). (6) Dès qu'une note est saisie dans un semestre, crédits, pondérations et rattachements des UE et matières de ce semestre ne changent plus par fichier ; un jeu de règles figé n'est jamais modifié : l'import crée une nouvelle version. (7) Aucun mot de passe dans le fichier. (8) Chaque élément créé ou modifié est journalisé avec son ancienne et sa nouvelle valeur ; le fichier chargé et son rapport sont archivés avec leur empreinte. | PROPOSÉE (demande du chef de projet du 04/12/2026) |
| RG-46 | **Cycle de vie d'un compte utilisateur.** Statuts : `ACTIF`, `DESACTIVE`, `SUPPRIME`. (1) **Désactiver** (motif obligatoire) : la personne ne peut plus se connecter, ses sessions ouvertes sont fermées, ses profils et son historique sont conservés ; le compte peut être **réactivé** (motif), il retrouve alors ses profils encore dans leur période de validité. (2) **Supprimer** (motif, confirmation en ressaisissant l'identifiant) : si le compte **n'a jamais servi** (aucune connexion réussie, aucune ligne du journal dont il est l'auteur, aucune donnée qu'il a saisie ou validée), la ligne et ses profils sont **effacés définitivement** ; sinon la suppression est **logique** et **irréversible** : statut `SUPPRIME`, connexion impossible, profils clos à la date du jour, compte masqué des listes (filtre « Comptes supprimés »), courriel et téléphone effacés, nom et identifiant conservés parce qu'ils figurent dans le journal et sur des documents signés (invariant 1), identifiant jamais réattribué. (3) Refus : supprimer ou désactiver **son propre compte** ; supprimer ou désactiver le **dernier administrateur actif** ; supprimer un compte qui détient un profil RE ou SJ sur une session non verrouillée (le désactiver suffit, avec alerte à RF). (4) Chaque changement de statut est journalisé (ancien et nouveau statut, motif, auteur) et signalé au responsable de la faculté sur son tableau de bord. | PROPOSÉE (demande du chef de projet du 04/12/2026) |
| RG-47 | **Redoublants et dettes, niveau par niveau.** Un redoublant appartient au niveau où il est inscrit : il figure sur les listes, les autorisations, les PV, les statistiques et les effectifs de ce seul niveau, avec le badge « Redoublant ». Une matière due (ligne `DETTE`) appartient au niveau de la matière : l'étudiant la compose avec les étudiants de ce niveau et figure sur le PV de la matière et le PV semestriel de ce niveau dans une section séparée « Étudiants en dette inscrits au niveau supérieur », sans entrer dans les moyennes ni les effectifs du niveau de la matière ; ses résultats remontent dans le parcours de son niveau d'inscription. La gestion (génération des programmes, validation par RE, listes) se fait par niveau. | PROPOSÉE (demande du chef de projet du 04/12/2026) |
| RG-48 | **Préinscription hors ligne (suspendue).** Seuls des portables enrôlés par ADM, pour des agents GS désignés et jusqu'à une date de fin, travaillent hors ligne, avec un paquet de campagne valable `horsLigne.validiteJours` jours (proposé : 14). Hors ligne : aucun matricule n'est attribué ; le dossier reçoit un identifiant unique et un numéro de dépôt (« HL-<poste>-<séquence> ») imprimé sur un récépissé provisoire ; seuls les contrôles locaux sont faits (formats, champs obligatoires, pièces, montant, reçu déjà saisi sur ce portable, doublon dans l'index réduit). Au retour sur le réseau local, la synchronisation est idempotente ; le serveur refait tous les contrôles du guichet (RG-33, RG-36, RG-37) ; un dossier en conflit est créé à l'état SOUMIS avec le motif du conflit, jamais supprimé ; la validation et l'attribution du matricule suivent le circuit habituel (RG-34). Le récépissé provisoire fixe un **rendez-vous de retrait** (date et lieu) ; après validation, le serveur génère un **paquet de retour** pour le site (fiches de préinscription avec matricule, liste de remise à faire signer, dossiers non validés et leur motif), que l'agent emporte chiffré sur le portable ou imprimé ; la remise de chaque fiche est enregistrée (date, agent) et synchronisée. Les données du portable sont chiffrées avec une clé dérivée du code de l'agent, effacées après accusé de réception du serveur, ou à distance si le portable est révoqué. | **SUSPENDUE** (préinscription en ligne sur le site de l'université, Q30, 06/12/2026) |
| RG-49 | **Lecture automatique des documents.** **Phase 3** : non implémentée dans le POC ni en phase 2, où en-têtes et notes sont saisis manuellement (08/12/2026). La lecture de la **fiche de préinscription** (texte imprimé) entre dans la **phase 3**, avec la préinscription (RG-33) ; la lecture des en-têtes et des fiches de report aussi ; la lecture des autres pièces est une évolution ultérieure. La lecture est un mode **supplémentaire** des écrans de saisie existants, désactivé par défaut : la saisie manuelle, ses contrôles et le double contrôle de la commission restent inchangés et toujours disponibles. Les valeurs lues (OCR pour l'imprimé, lecture manuscrite pour les matricules et les notes) ne sont que des **propositions** : rien n'est enregistré sans la confirmation de l'agent qui a le droit de faire la saisie correspondante (GS pour les dossiers, OSE pour les en-têtes, OSN pour les fiches de report) ; une valeur sous le seuil de confiance (`lecture.seuil`, proposé : 0,95 pour une note ou un matricule, 0,85 pour un champ d'identité) ou en échec d'un contrôle métier doit être confirmée une à une ; une case vide ou illisible n'est jamais transformée en zéro. Les valeurs confirmées passent par les mêmes contrôles que la saisie manuelle ; elles gardent leur origine (LECTURE_CONFIRMEE ou LECTURE_CORRIGEE), la valeur proposée et la zone de l'image. Les images ne sont montrées qu'au profil autorisé à voir leur contenu (en-têtes : OSE ; fiches de report : OSN). Le pointage par la commission de contrôle (RG-31) reste obligatoire. Chaque usage n'est activé qu'après un pilote validé par la FSEG. | PROPOSÉE (Q78) |
| RG-18 | Unicités : matricule ; (banque, n° de reçu) ; (épreuve, n° d'anonymat) ; (épreuve, inscription). | CONFIRMÉE |
| RG-50 | **Séparation des tâches en équipe réduite.** La FSEG indique que le personnel de la cellule informatique effectue tous les travaux, sans séparation, et que les profils proposés paraissent lourds pour un travail rapide (H4, H7) ; elle souhaite que les accès soient attribués à la création de chaque compte (H1). Paramètre `separation.mode` : `STRICTE` (matrice du chapitre 6, refus des cumuls ✖) ou **`EQUIPE_REDUITE`** (valeur retenue pour la FSEG). En `EQUIPE_REDUITE` : (1) un profil composé **« Agent CISI »** (GS, OSE, OSN, RE, SJ) s'attribue en une fois à la création du compte ; (2) les cumuls ✖ deviennent permis, chacun journalisé et signalé au responsable de la faculté ; (3) **un seul contrôle reste bloquant, épreuve par épreuve** : la personne qui a saisi les en-têtes d'une épreuve (anonymat ↔ matricule) ne saisit pas les notes de cette même épreuve (RG-39) — sans lui, l'anonymat ne protège plus rien ; avec trois agents, il suffit de se répartir les épreuves ; (4) le double pointage par la **commission de contrôle** désignée par le Doyen (RG-31), extérieure à la cellule, reste obligatoire avant la levée d'anonymat : c'est lui qui assure le contrôle indépendant ; (5) chaque PV et chaque fiche de contrôle porte « saisi par / contrôlé par », et le tableau de bord du Doyen liste les épreuves où la même personne a saisi et contrôlé ; (6) **règle des quatre yeux, dans tous les modes** : personne ne valide (ni ne refuse, n'annule ou ne corrige après validation) ce qu'il a lui-même saisi, créé, modifié ou soumis, pour les fonctions de la liste `quatre_yeux` de `habilitations.yaml` (422, `erreurs.validation.memeAuteur` ; décision du 18/12/2026, auteur retenu par route dans la partie 86). Le passage d'un mode à l'autre est validé par RF et journalisé. | PROPOSÉE (réponse aux retours H1, H4, H7 du 06/12/2026 ; Q86) |
| RG-51 | **Fichier de notes de TD.** Les notes de TD sont saisies par la cellule informatique (Q13) ; l'application produit aussi, pour chaque matière, un **fichier Excel pré-rempli** sur le modèle proposé par la FSEG le 06/12/2026 (Q12) : N°, MATRICULE, NOMS ET PRÉNOMS, NIVEAU, SPÉCIALITÉ, INTITULÉ DE LA MATIÈRE, NOTE PP/8 (présence et participation), NOTE CC/12 (contrôle continu), NOTE TD/20, auxquels l'application ajoute le code de la matière, l'année et une colonne CONTRÔLE. L'enseignant ou la cellule le remplit, la cellule l'importe (F-17). Contrôles à l'import : matricule inscrit à la matière (programme, RG-19) ; PP ≤ 8, CC ≤ 12 ; NOTE TD/20 = PP + CC pour une matière `PRESENCE_ET_CC` (recalculée si vide, rejet si différente) ; pour une matière `CC_SEUL`, seule NOTE TD/20 est remplie (RG-01) ; matière acquise refusée (RG-20). Tout ou rien, rapport d'erreurs ligne par ligne, fichier archivé avec son empreinte. | PROPOSÉE (modèle FSEG du 06/12/2026) |


**Grille de notation et d'appréciation (RG-27).** Grille transmise le 08/12/2026, exprimée sur 100 et sur 20 ; la note sur 20 vaut la note sur 100 divisée par 5. Elle remplace le barème déduit du relevé et la décision du 03/12/2026 (Q72) de ne pas imprimer les cotes ni la moyenne sur 4.

| Note /100 | Note /20 | Cote | Points | Mention |
| --- | --- | --- | --- | --- |
| 90 – 100 | 18 – 20 | A+ | 4,00 | Excellent / Excellent (Ex) |
| 80 – 89 | 16 – 17,99 | A | 3,80 | Très bien / Very good (TB / VG) |
| 75 – 79 | 15 – 15,99 | A- | 3,70 | Bien / Good (B / G) |
| 70 – 74 | 14 – 14,99 | B+ | 3,30 | Bien / Good (B / G) |
| 65 – 69 | 13 – 13,99 | B | 3,00 | Assez-bien / Fairly good (AB / FG) |
| 60 – 64 | 12 – 12,99 | B- | 2,70 | Assez-bien / Fairly good (AB / FG) |
| 55 – 59 | 11 – 11,99 | C+ | 2,30 | Passable / Average (P / A) |
| 50 – 54 | 10 – 10,99 | C | 2,00 | Passable / Average (P / A) |
| 45 – 49 | 9 – 9,99 | C- | 1,70 | Insuffisant / Poor (I / P) |
| 40 – 44 | 8 – 8,99 | D+ | 1,30 | Insuffisant / Poor (I / P) |
| 35 – 39 | 7 – 7,99 | D | 1,00 | Insuffisant / Poor (I / P) |
| 30 – 34 | 6 – 6,99 | E | 0,00 | Échec / Failed (E / F) |
| 0 – 29 | 0 – 5,99 | F | 0,00 | Échec / Failed (E / F) |

**Limite de l'échec (Q22-bis, close le 10/12/2026).** La grille range la cote D (35 – 39 sur 100, soit 7 à 7,99 sur 20) dans la mention « Insuffisant », alors que sa colonne sur 20 indique « moins de 8 » pour l'échec. La faculté ayant validé le modèle de PV avec les cotes, l'application suit les lignes de cote (D = Insuffisant, échec en dessous de 7) ; la borne est un paramètre, modifiable si la faculté la conteste à la recette.

**Exemple (relevé de SYGETU, Master 1).** UE à 13,47 (15 crédits) → B, 3,00 ; 10,13 (15) → C, 2,00 ; 12,83 (15) → B-, 2,70 ; 12,17 (15) → B-, 2,70. MGP = (15 × 3 + 15 × 2 + 15 × 2,7 + 15 × 2,7) / 60 = 2,60 ; moyenne générale 12,15 → B-, « Assez-bien ». Ce sont les valeurs imprimées par SYGETU.

**Grille d'origine.** Le document transmis porte l'en-tête de l'Université panafricaine (Yaoundé) ; c'est la grille LMD en usage dans les universités camerounaises. Elle s'applique telle quelle à l'Université d'Ebolowa : la faculté a validé le modèle de PV qui porte ses cotes (Q22-bis, close).

## 3. Interface du moteur

Types complets dans `packages/calcul/src/types.ts` ; exports dans `packages/calcul/src/index.ts`. Notes, moyennes, crédits et pondérations sont des `Decimal`.

```ts
// packages/calcul/src/session.ts
export function calculerSession(entree: EntreeCalcul, regles: ReglesCalcul): SortieCalcul;
// ReglesCalcul = partie du jeu de règles lue par le moteur (td, arrondi, grilleNotation, seuilValidation,
// ponderationUe, statistiques, classement.ordre, mentionRattrapage, redoublement.conserveAcquis et
// tdMatiereReprise) ; un JeuRegles (@fseg/contrats) s'y affecte directement.

interface EntreeCalcul {
  session: { id: string; semestre: 1 | 2; type: 'NORMALE' | 'RATTRAPAGE' };
  matieres: {
    id: string; code: string; ueId: string; credits: Decimal;
    coefficient: Decimal | null;                       // si ponderationUe = COEFFICIENTS (à défaut : crédits)
    poidsEe: Decimal; poidsTd: Decimal; poidsTpe: Decimal; // RG-02, somme 100 ; poidsTd = 0 : sans TD (RG-03)
    modeTd: 'PRESENCE_ET_CC' | 'CC_SEUL';
  }[];
  ues: { id: string; code: string; credits: Decimal; semestre: 1 | 2 }[];
  inscriptions: {
    id: string;
    nom: string;                                       // ordre alphabétique des ex aequo (RG-17)
    statut: 'NOUVEAU' | 'REDOUBLANT' | 'PASSAGE_CONDITIONNEL';
    programmeValide: boolean;                          // exigé hors NOUVEAU (RG-19, E17)
    // Programme (RG-19) : seules ces matières sont calculées, et seulement celles du semestre de la session.
    programme: { matiereId: string; type: 'COURANTE' | 'REPRISE' | 'DETTE'; dispensee: boolean; noteTdReportee: Decimal | null }[];
    notesTd: Record<string /* matiereId */, { presence: Decimal | null; cc: Decimal | null } | undefined>;
    notesTpe?: Record<string /* matiereId */, Decimal | undefined>;           // seulement si poidsTpe > 0
    examens: Record<string /* matiereId */, { presence: 'PRESENT' | 'ABSENT'; note: Decimal | null } | undefined>; // session normale
    examensRattrapage?: Record<string /* matiereId */, { presence: 'PRESENT' | 'ABSENT'; note: Decimal | null } | undefined>;
    // Acquis des matières dispensées (RG-20), indexés par matiereId de l'année en cours.
    acquis: Record<string, { noteFinale: Decimal; creditsAcquis: Decimal | null } | undefined>;
    creditsAutresSemestres?: Decimal;                  // crédits acquis à l'autre semestre (bilan de l'année, semestre 2)
  }[];
  decisions: {
    id: string; type: 'COLLECTIVE' | 'INDIVIDUELLE'; statut: 'ACTIVE' | 'ANNULEE'; ordre: number;
    portee: 'NOTE_EXAMEN' | 'MATIERE' | 'UE' | 'SEMESTRE' | 'CREDITS_ANNUELS';
    referenceId: string;                               // matière, UE, « S1 » / « S2 » ; ignoré pour CREDITS_ANNUELS
    inscriptionId: string | null;                      // décision individuelle
    borneInferieure: Decimal | null;                   // incluse (null : sans borne)
    borneSuperieure: Decimal | null;                   // exclue (null : sans borne)
    noteAttribuee: Decimal | null; creditsAttribues: Decimal | null;
  }[];
}

interface SortieCalcul {
  // Par inscription : MATIERE (lignes du programme, dettes comprises), UE, SEMESTRE, puis ANNEE en semestre 2.
  // Commun à MATIERE, UE, SEMESTRE : noteCalculee, noteDeliberee (null sans effet du jury), decisionId, statut
  // (VALIDE | NON_VALIDE | ABSENT | INCOMPLET), credits, creditsAcquis, appreciation (cote, points, mentions, RG-27).
  // MATIERE : ueId, type, dispensee, noteTd, noteTpe, noteExamen, noteExamenDeliberee, acquise,
  //   acquisition (NOTE | COMPENSATION | DISPENSE | DECISION_JURY | null), recomposeRattrapage et
  //   mentionRattrapage (« (R) », RG-23b), exclueDesMoyennes (ligne DETTE).
  // UE : parDecisionJury. SEMESTRE : mgp (RG-27). ANNEE : creditsCalcules, creditsAcquis, decisionId, passage: null (RG-12).
  resultats: ResultatCalcule[];
  // RG-28 : MATIERE (note d'examen avant délibération), UE (moyenne), CREDITS_ANNUELS (semestre 2) ;
  // tranches du haut vers le bas : min, max, maxInclus, effectif, pourcentage, effectifCumule, pourcentageCumule.
  statistiques: { niveau: 'MATIERE' | 'UE' | 'CREDITS_ANNUELS'; referenceId: string; inscrits: number; presents: number; valides: number; tranches: TrancheStatistique[] }[];
  classement: { inscriptionId: string; nom: string; moyenne: Decimal; rang: number }[]; // RG-17, moyenne du semestre
  admisRattrapage: { inscriptionId: string; matiereIds: string[] }[];                    // A9, d'après la session normale
  acquisACreer: { inscriptionId: string; niveau: 'MATIERE' | 'UE'; reference: string; code: string; noteFinale: Decimal | null; noteTd: Decimal | null; creditsAcquis: Decimal }[]; // RG-26
  anomalies: {
    code: 'NOTE_MANQUANTE' | 'HORS_BAREME' | 'PROGRAMME_NON_VALIDE' | 'REGLE_NON_DEFINIE' | 'MOYENNE_NON_CALCULEE';
    bloquante: boolean; inscriptionId?: string; matiereId?: string; detail: string;
  }[];
  empreinteEntrees: string;                            // SHA-256 de la sérialisation canonique { entree, regles }
}
```

Fonctions exportées pour les autres modules : `arrondir`, `verifierNote`, `calculerNoteTd`, `noteTdReprise`, `calculerNoteFinale`, `statutMatiere` (RG-01 à RG-06, RG-21) ; `apprecier`, `calculerMgp` (RG-27) ; `classer` (RG-17) ; `repartirParTranches` (RG-28) ; `genererProgramme` (RG-19, RG-20, RG-22) ; `serialiserCanonique`, `empreinte` ; `autorisationComposer` (RG-08, RG-09).

S'il existe au moins une anomalie bloquante (`NOTE_MANQUANTE`, `HORS_BAREME`, `PROGRAMME_NON_VALIDE`), le service refuse d'enregistrer les résultats (F-28) et renvoie la liste. `REGLE_NON_DEFINIE` (passage, RG-12) et `MOYENNE_NON_CALCULEE` (moyenne de semestre impossible à cause d'une absence) ne bloquent pas.

## 4. Exemples chiffrés (tests obligatoires)

> Les codes et intitulés de matières, d'UE et de formations utilisés dans ce document (ECO101, APE1402, POE1401, « UE de 6 crédits »…) sont **des exemples**, choisis pour illustrer les règles. Le référentiel réel de la FSEG (cycles, niveaux, spécialités, UE, matières, crédits, pondérations) n'est jamais écrit dans le code : il est chargé chaque année depuis la maquette officielle, par l'import de la maquette (É-05) ou par le modèle Excel de paramétrage (É-27).

| Cas | Entrées | Attendu |
| --- | --- | --- |
| E1 | TD 6/8 + 9/12 ; examen 10 | TD 15 ; finale 0,30×15 + 0,70×10 = **11,50** ; VALIDE |
| E2 | TD 4/8 + 5/12 ; examen 9 | TD 9 ; finale 2,70 + 6,30 = **9,00** ; NON_VALIDE |
| E3 | Sans TD ; examen 12,25 | finale **12,25** ; VALIDE |
| E4 | TD 7/8 + 11/12 ; ABSENT | pas de finale ; ABSENT ; éligible rattrapage |
| E5 | TD 5,5/8 + 8,25/12 ; examen 9,33 | TD 13,75 ; finale 4,125 + 6,531 = 10,656 → **10,66** (HALF_UP) ; VALIDE |
| E6 | TD 8,5/8 | rejet HORS_BAREME à la saisie |
| E7 | Finale 9,60 ; décision collective [9,50 ; 10[ → 10 (borne supérieure exclue, RG-13) | noteCalculee 9,60 ; noteDeliberee **10,00** ; VALIDE ; decisionId renseigné |
| E8 | Finale 9,40 ; même décision | inchangé : 9,40 ; NON_VALIDE |
| E9 | SN : examen 7, TD 12 → finale 8,50 NON_VALIDE ; SR : 11 | finale SR 0,30×12 + 0,70×11 = **11,30** ; VALIDE |
| E10 | Paiements 15 000 + 10 000 (VALIDES) | autorisé S1 (25 000) ; non autorisé S2 |
| E11 | Paiements 25 000 + 25 000 dont un ANNULE | non autorisé S2 (25 000) |
| E12 | Moyennes 14 ; 12 ; 12 ; 11 | rangs 1 ; 2 ; 2 ; 4 |
| E13 | Redoublant L1, `UE_ET_MATIERE` ; UE1 (non validée l'an passé) = A (2 crédits, acquise à 12,00) + B (2 crédits, non acquise) ; B cette année : TD 10, examen 9 | programme : A dispensée, B REPRISE ; B = 3,00 + 6,30 = **9,30** NON_VALIDE ; UE1 = (2×12 + 2×9,30) / 4 = **10,65** VALIDE → B acquise par compensation (RG-05), 4 crédits acquis |
| E14 | Même cas, `conserveAcquis = UE` | A non dispensée (l'UE n'était pas validée) → A et B toutes deux REPRISE |
| E15 | Matière reprise ; TD ancien 14 ; nouveau TD 10 ; examen 11 | `REFAIT` → **10,70** ; `CONSERVE` → 4,20 + 7,70 = **11,90** ; `MEILLEURE` → **11,90** ; `REFAIT` sans nouveau TD → NOTE_MANQUANTE |
| E16 | Étudiant L2 en passage conditionnel, dette « ECO101 » (L1) ; examen ECO101 : 12, TD 10 | 11,40 VALIDE, sur le PV de L2 (partie « Matières dues »), sans mention « (R) » (réservée au rattrapage, RG-23b) ; **absente** des moyennes de L2 ; acquis créé au verrouillage |
| E17 | Programme d'un REDOUBLANT non validé par RE | calcul refusé pour cet étudiant : anomalie PROGRAMME_NON_VALIDE (bloquante) |
| E18 | UE de 6 crédits : M1 (4 crédits) 8,50 ; M2 (2 crédits) 13,00 | UE = (4×8,50 + 2×13) / 6 = **10,00** VALIDE ; M1 NON_VALIDE en statut mais acquise ; 6 crédits acquis |
| E19 | Même UE : M1 8,50 ; M2 11,00 | UE = (34 + 22) / 6 = 9,333… → **9,33** NON_VALIDE ; M2 acquise (≥ 10) ; M1 à reprendre ; 0 crédit d'UE |
| E20 | Matière `CC_SEUL` ; CC 13,5/20 ; examen 10 | TD 13,50 ; finale 4,05 + 7,00 = **11,05** |
| E21 | Paiements 25 000 ; moratoire validé S2 ; publication S2 | autorisé à composer S2 ; résultats calculés ; `RetenueResultats` MORATOIRE ; absent de la liste publiée ; paiement de 25 000 → retenue levée, journal RETENUE_LEVEE |
| E23 | Réel (PV semestriel M2 S3, anonymisé) : UE de 12 crédits, 4 matières de 3 crédits : 6,80 ; 12,50 ; 8,40 ; 11,80 | moyenne 9,875 → **9,88** NON_VALIDE ; crédits acquis = 3 + 3 = **6** (matières ≥ 10) |
| E24 | Réel : UE de 6 crédits, 3 matières de 2 crédits : 8,10 ; 4,15 ; 11,73 | moyenne 7,99 NON_VALIDE ; crédits acquis **2** |
| E25 | Matière 70/30 ; TD 12 ; examen 8,50 ; décision NOTE_EXAMEN [8 ; 10[ → 10 | avant : 5,95 + 3,60 = 9,55 NV ; après : 7,00 + 3,60 = **10,60** VALIDE |
| E26 | Matière 100/0/0 ; examen 9,00 ; même décision | examen 10 → finale **10,00** VALIDE |
| E27 | L1, 47 crédits calculés ; décision CREDITS_ANNUELS [45 ; 50[ → 60 | **60** crédits ; UE manquantes acquises « par décision du jury » ; passage (RG-12) |
| E28 | Matière 70/30 ; TD 11 ; SN : examen 6 (NV, 7,50) ; SR : examen 11 | Note finale 11,00 VALIDE ; le relevé et la liste des résultats portent « (R) » à côté de la matière |
| E29 | Absent à l'examen de SN ; TD 12 | Note d'examen vide (pas 0), statut ABSENT, matière à rattraper ; aucune moyenne d'UE produite tant que la matière n'a pas de note |
| E30 | Classement : moyennes 14,20 (MBALLA), 13,00 (ABENA), 13,00 (ZOA), 12,10 | Rangs 1, 2 (ABENA), 2 (ZOA), 4 ; en ordre croissant à la demande : 12,10 en tête |
| E22 | Grille de test `[{min 0, F}, {min 10, D}, {min 12, C}, {min 14, B}, {min 16, A}]` (exemple de test, pas la grille officielle) ; UE 13,25 | cote **C** (tranche du plus grand minimum ≤ 13,25) ; 10,00 → D ; 9,99 → F |

## 5. États de session

```text
OUVERTE → SAISIE → CONTROLEE ⇄ SAISIE (correction)
CONTROLEE → ANONYMAT_LEVE → CALCULEE → PV_PROVISOIRE → DELIBEREE → PUBLIEE → VERROUILLEE
CALCULEE → PUBLIEE            (sessions normales : sans délibération, RG-10)
PUBLIEE → PUBLIEE             (requête fondée : recalcul)
VERROUILLEE → DELIBEREE       (réouverture motivée, RE)
```

| Action (route) | États autorisés | Profil |
| --- | --- | --- |
| Saisir les en-têtes de copies (le premier fait passer la session de OUVERTE à SAISIE) ; fixer la plage de numéros ; terminer la saisie des en-têtes | OUVERTE, SAISIE | OSE |
| Annuler un en-tête (avant toute note) | OUVERTE, SAISIE | RE |
| Rattacher un en-tête au matricule inconnu | OUVERTE à ANONYMAT_LEVE | RE, motif obligatoire |
| Saisir / corriger note d'examen | SAISIE | OSN |
| Marquer contrôlée | SAISIE | RE |
| Renvoyer en saisie une épreuve contrôlée (la session revient en SAISIE) | SAISIE, CONTROLEE | RE, motif obligatoire |
| Pointer les associations (RG-31) | SAISIE, CONTROLEE | OSE ou OSN (F-25 E), sur la vérification de la commission de contrôle |
| Pointer les notes contre la fiche de report (RG-31) | SAISIE, CONTROLEE | RE (F-25 V), sur la vérification de la commission de contrôle |
| Lever l'anonymat | CONTROLEE, après les deux pointages (RG-31) | RE |
| Calculer | ANONYMAT_LEVE, CALCULEE | RE |
| Éditer PV provisoire | CALCULEE | RE |
| Saisir décisions du jury | PV_PROVISOIRE, DELIBEREE | SJ |
| Marquer délibérée | PV_PROVISOIRE | SJ |
| Publier (crée les retenues de RG-30 dans la même transaction) | DELIBEREE (rattrapage) ; CALCULEE (sessions normales) | RF (F-40 V), motif obligatoire ; en une seule étape : la préparation par RE (F-40 E) n'est pas encore servie |
| Traiter une requête fondée | PUBLIEE | RE |
| Verrouiller | PUBLIEE (délai de requêtes écoulé) | RE |
| Rouvrir | VERROUILLEE | RE, motif obligatoire |

« Marquer contrôlée » porte sur une épreuve ou sur toutes : la session passe en CONTROLEE quand toutes ses épreuves le sont (É-12). Cette table est appliquée par un seul fichier, `apps/api/src/sessions/sessions.etats.ts`, qui déclare aussi le droit de chaque action ; toute action hors état renvoie 409 `ETAT_SESSION_INVALIDE`.

Les épreuves et la liste d'anonymats d'une session sont construites à partir des lignes de programme non dispensées et non annulées (RG-19), toutes formations confondues pour une même matière.

Les notes de TD se saisissent tant que la session de la matière n'est pas au moins `ANONYMAT_LEVE` ; au-delà, correction motivée par RE seulement.
