## Algorithmes du moteur de calcul

Cette partie détaille, règle par règle, ce que fait `packages/calcul`. Le moteur est une fonction pure : mêmes entrées, mêmes sorties, sans accès à la base. Les montants sont en `Decimal` ; l'arrondi n'intervient qu'aux étapes indiquées (RG-04).

### A1. Enchaînement d'une exécution

Implémentation : `calculerSession` (`packages/calcul/src/session.ts`), interface aux règles de gestion § 3.

```text
fonction calculerSession(entree, regles):
    anomalies ← []
    pour chaque inscription i de entree.inscriptions:
        si i.statut ≠ NOUVEAU et non i.programmeValide:
            anomalies.ajouter(PROGRAMME_NON_VALIDE bloquante, i)  # RG-19, E17
            continuer                                             # aucun résultat pour i
        normale ← construire(i, examens de session normale)       # A2, lignes du semestre de la session
        admisRattrapage(i) ← A9(normale)
        etat ← normale si session NORMALE,
               sinon construire(i, note SR pour les matières admises au rattrapage)   # A9
        calcule(i) ← evaluer(etat, sans décision)                 # A3, A4
    pour chaque décision d (A5): appliquer d aux inscriptions visées
    pour chaque inscription: retenu(i) ← evaluer(etat, avec décisions)
    anomalie MOYENNE_NON_CALCULEE (non bloquante) si la moyenne du semestre manque à cause d'une absence
    anomalie REGLE_NON_DEFINIE (non bloquante) en session du semestre 2 (passage, RG-12)
    statistiques ← A6 ; classement ← RG-17 sur la moyenne retenue du semestre
    acquisACreer ← matières et UE acquises (valeurs retenues ; les matières dispensées sont déjà des acquis)
    retourner { resultats, statistiques, classement, admisRattrapage, acquisACreer, anomalies, empreinte }
```

Les valeurs calculées et les valeurs retenues sont produites par la même fonction `evaluer` : une décision du jury ne modifie jamais une valeur calculée, elle pose une valeur forcée (note d'examen, note de matière, moyenne d'UE ou de semestre, crédits de l'année) que l'évaluation « avec décisions » utilise. Le moteur ne lit ni ne refuse rien lui-même : le service refuse d'enregistrer s'il existe une anomalie bloquante (`NOTE_MANQUANTE`, `HORS_BAREME`, `PROGRAMME_NON_VALIDE`).

L'empreinte est le SHA-256 de la sérialisation canonique de `{ entree, regles }` (clés triées, valeurs `undefined` omises, `Decimal` sous forme normalisée : « 12.50 » et « 12.5 » donnent la même empreinte). Deux exécutions de même empreinte produisent des résultats identiques ; un test le vérifie (L14).

### A2. Note finale d'une matière (RG-01 à RG-07, RG-21)

```text
fonction construireMatiere(i, L, copie):
    m ← L.matiere
    si L.dispensee:                                          # RG-20 : jamais recalculée
        si acquis(i, m) absent: anomalie NOTE_MANQUANTE ; statut INCOMPLET
        sinon finale ← acquis.noteFinale ; crédits ← acquis.creditsAcquis ou m.credits
        retourner
    si m.poidsTd > 0:
        td ← selon m.modeTd:
              PRESENCE_ET_CC : presence + cc              # RG-01, bornes td.presenceMax et td.controleContinuMax
              CC_SEUL        : cc                          # borne td.ccSeulMax
        si L.type = REPRISE: td ← selon redoublement.tdMatiereReprise   # RG-21
              CONSERVE  : L.noteTdReportee (NOTE_MANQUANTE si absente)
              REFAIT    : td (NOTE_MANQUANTE si absente, L09)
              MEILLEURE : max(td, L.noteTdReportee) ; une seule des deux : celle-là
    tpe ← note TPE si m.poidsTpe > 0                          # Q53
    si copie ABSENT: statut ABSENT, note vide (jamais 0) ; TD et TPE affichés sans anomalie   # RG-06
    examen ← copie.note ; absente → NOTE_MANQUANTE ; hors [0 ; 20] → HORS_BAREME
    toute anomalie (examen, TD, TPE, toutes signalées) → statut INCOMPLET, pas de note finale
    finale ← arrondir((m.poidsEe × examen + m.poidsTd × td + m.poidsTpe × tpe) / 100)   # RG-02 à RG-04
    statut ← VALIDE si finale ≥ seuilValidation.matiere sinon NON_VALIDE
```

Les bornes de saisie sont aussi contrôlées par le moteur : une valeur hors barème qui lui parviendrait (L15) devient une anomalie `HORS_BAREME` bloquante, jamais une note.

### A3. Moyenne, validation et crédits d'une UE (RG-05, RG-20, RG-27)

```text
fonction evaluerUe(i, u, avecDecisions):
    lignes ← lignes du programme de i dans u, hors DETTE (dispensées comprises)
    si une matière est sans note (ABSENT ou INCOMPLET): moyenne ← vide
    sinon moyenne ← arrondir(Σ poids(m) × note(m) / Σ poids(m))   # poids = crédits (CREDITS) ou coefficient
    si avecDecisions et décision UE: moyenne ← moyenne forcée
    si moyenne ≥ seuilValidation.ue: statut VALIDE ; creditsAcquis ← u.credits
        matières < seuil : acquises par COMPENSATION
    sinon si décision CREDITS_ANNUELS: statut VALIDE « par décision du jury » ; matières < seuil : DECISION_JURY
    sinon: statut NON_VALIDE (INCOMPLET si une matière l'est)
        creditsAcquis ← Σ crédits des matières acquises (note ≥ seuil ou dispensées)   # E19, E23, E24
    appréciation ← apprecier(moyenne retenue)                      # RG-27
```

Une UE dont une matière est ABSENT n'a pas de moyenne : elle est NON_VALIDE et ne garde que les crédits de ses matières acquises (E29). Contrôle préalable, à la maquette : `u.credits = Σ credits(m)` (avertissement bloquant à la validation de la maquette ; cas réel TDV3412).

### A3 bis. Cote, points et moyenne pondérée sur 4 (RG-27)

```text
fonction apprecier(note, grille):        # note déjà arrondie à 2 décimales (RG-04)
    t ← la tranche de grille de plus grand min ≤ note
    retourner (t.cote, t.points, t.mentionFr, t.mentionEn, t.abrege)

fonction calculerMgp(ues):                # semestre, année ou cycle
    si une UE est sans moyenne: retourner vide (« non calculée »)
    retourner arrondir( Σ u.credits × apprecier(u.moyenne).points / Σ u.credits )
```

La cote et la mention s'appliquent à toute moyenne (matière, UE, semestre, année, cycle) ; les points ne servent qu'au calcul de la MGP, à partir des UE. Cas limites : 9,995 arrondi à 10,00 → C (et non C-) ; 17,99 → A ; 18,00 → A+ ; une UE sans moyenne (absence) rend la MGP « non calculée ». Test de référence : relevé de SYGETU, UE 13,47 / 10,13 / 12,83 / 12,17 à 15 crédits chacune → MGP 2,60.

### A4. Semestre et année

```text
fonction evaluerSemestre(i):
    si une UE est INCOMPLET: statut INCOMPLET
    si une UE est sans moyenne: moyenne ← vide, anomalie MOYENNE_NON_CALCULEE (non bloquante)
    sinon moyenneSemestre ← arrondir(Σ (u.credits × moyenne(u)) / Σ u.credits)
    creditsSemestre ← Σ creditsAcquis(u) ; statut VALIDE si tous les crédits du semestre sont acquis
    mgp ← calculerMgp(UE du semestre)
fonction evaluerAnnee(i):                 # session du semestre 2 seulement
    creditsAnnee ← creditsSemestre + i.creditsAutresSemestres
    passage ← vide ; anomalie REGLE_NON_DEFINIE non bloquante (RG-12, Q7)
```

Les lignes DETTE (matières d'un niveau inférieur) sont calculées et figurent dans les résultats (`exclueDesMoyennes`), mais n'entrent ni dans les UE, ni dans le semestre, ni dans les statistiques du niveau (RG-23, RG-47, L11).

### A5. Décisions du jury (RG-13)

```text
fonction appliquerDecisions(decisions):
    pour chaque d de decisions (statut ACTIVE, valeur attribuée renseignée),
            collectives d'abord, puis individuelles ; dans chaque groupe par ordre croissant:
        cibles ← si d.type = INDIVIDUELLE: { d.inscription } sinon toutes les inscriptions calculées
        pour chaque cible c (valeurs retenues, après les décisions précédentes):
          NOTE_EXAMEN : matière d.referenceId au programme de c, non dispensée, avec une note finale,
                        borneInf ≤ examen retenu < borneSup → examen délibéré ← d.noteAttribuee ;
                        la note finale est recalculée par RG-02, puis l'UE et le semestre
          MATIERE     : mêmes cibles ; note de matière retenue dans [borneInf ; borneSup[ → note forcée
          UE          : moyenne retenue de l'UE d.referenceId dans la bande → moyenne forcée
          SEMESTRE    : d.referenceId = formation de c (ou « S » + semestre de la session : toutes les
                        formations) ; moyenne retenue dans la bande
          CREDITS_ANNUELS : session du semestre 2 seulement ; d.referenceId = formation de c (ou
                        identifiant de la session, décisions antérieures au 23/12/2026 : toutes les
                        formations) ; crédits de l'année dans la bande →
                        crédits de l'année ← d.creditsAttribues ; UE non validées du semestre
                        marquées VALIDE « par décision du jury » (leurs matières : DECISION_JURY)
        enregistrer d.id sur le résultat visé (decisionId)
```

Une borne absente vaut « sans borne » (décision individuelle sans bande). Une décision ne vise jamais une matière dispensée (RG-20) ni une inscription qui n'a pas la matière ou l'UE. Le résultat porte toujours la valeur calculée et, si une décision l'a touché directement ou par recalcul, la valeur délibérée ; `decisionId` désigne la dernière décision appliquée directement. Les décisions individuelles restent permises par le moteur : c'est la saisie (`deliberation.individuelles`) qui les refuse. Le PV définitif liste les décisions appliquées.

### A6. Statistiques (RG-28)

```text
fonction repartirParTranches(valeurs, bornes, mode):
    tranches [bornes[k] ; bornes[k+1][ ; mode NOTES : la dernière est fermée ([18 - 20])
    mode CREDITS : tranche supplémentaire [60 - 60] (valeurs ≥ dernière borne)
    du haut vers le bas : effectif, pourcentage (2 décimales), effectif cumulé, pourcentage cumulé
statistiques de la session:
    MATIERE : note d'examen avant délibération des inscrits non dispensés, hors DETTE
              (en rattrapage : seules les copies de rattrapage) ; inscrits, présents, VALIDE (calculés)
    UE      : moyenne calculée de l'UE
    CREDITS_ANNUELS (semestre 2) : une fiche par formation (referenceId = formation ; « ANNEE » pour une
              inscription transmise sans formation) ; crédits calculés de l'année ; « valides » = dernière
              borne atteinte
```

### A7. Autorisation à composer et publication (RG-08, RG-09, RG-29, RG-30)

> Note (12/12/2026) : ce pseudo-code est antérieur à RG-52. L'autorisation à composer est implémentée dans `packages/calcul/src/autorisation.ts` (`autorisationComposer`) selon RG-08, RG-09, RG-24, RG-29 et RG-52 : droits universitaires au seuil du semestre **et** frais de l'année payés, ou moratoire actif, validé, non échu. Elle fait foi ; la publication et les retenues (RG-30) relèvent du service de publication.

```text
fonction autorise(i, semestre):
    paye ← Σ paiements VALIDES de i
    seuil ← semestre = 1 ? semestre1Min : semestre2Min    (ou seuils redoublant, RG-24)
    retourner paye ≥ seuil OU moratoire ACTIF, validé, couvrant semestre

fonction publier(session):
    pour chaque inscription i de la session:
        si paye(i) < seuilPublication OU moratoire non régularisé:
            créer RetenueResultats(i, session, motif)            # même transaction
    état ← PUBLIEE

sur enregistrement d'un paiement p de l'inscription i:
    si paye(i) ≥ seuilPublication: lever les retenues actives de i (journal RETENUE_LEVEE)
```

### A8. Attribution du matricule (RG-34)

```text
transaction validerDossier(d):
    verrouiller la ligne CompteurMatricule(cle = prefixe(formatMatricule, annee))
    n ← compteur.dernier + 1 ; compteur.dernier ← n
    matricule ← appliquer(formatMatricule, annee, n)   # ex. {AA}EM{NNNN}{X} → 26EM0137A
    vérifier unicité (contrainte unique Etudiant.matricule)
    créer Etudiant(origine = PREINSCRIPTION) ; d.statut ← VALIDE ; journal DOSSIER_VALIDE
```

Un numéro consommé n'est jamais réutilisé, même si la transaction suivante échoue après l'incrément (le compteur fait partie de la même transaction : un échec annule aussi l'incrément).

### A9. Session de rattrapage (RG-11)

```text
fonction admisAuRattrapage(i):           # sur la session normale, recalculée sans décision
    pour chaque matière m de i (hors dispensées) non acquise et de statut NON_VALIDE ou ABSENT:
        liste.ajouter(i, m)              # une matière compensée dans une UE validée est acquise : absente (RG-05)
                                         # une ligne DETTE non validée y figure
    retourner liste                      # éditée par matière (F-31) ; base de la session de rattrapage

fonction calculerMatiereRattrapage(i, m):   # m admise au rattrapage ; les autres gardent leur note de SN
    copie ← i.examensRattrapage[m]
    si copie ABSENT: statut ABSENT, sans note (A CONFIRMER, Q4-bis)
    si note absente: anomalie NOTE_MANQUANTE (bloquante)
    examen ← note SR                     # la note SR remplace la note d'examen (RG-11)
    td ← note de TD de la session normale (conservée)
    finale ← arrondir((poidsEe × examen + poidsTd × td + poidsTpe × tpe) / 100)
    recomposeRattrapage ← vrai ; mentionRattrapage ← regles.mentionRattrapage (« (R) », RG-23b)
    # Note SR inférieure à la note SN : la SR remplace (règle PROVISOIRE, Q6-bis) ;
    # si la FSEG retient « la meilleure des deux », ce sera un paramètre du jeu de règles, sans autre changement
    puis A3 et A4 avec les matières non reprises de la session normale
```

### A10. Comparaison de deux exécutions

```text
fonction comparer(avant, apres):
    pour chaque clé k = (inscription, niveau, référence) de avant ∪ apres:
        a ← avant[k] ; b ← apres[k]
        si a = absent ou b = absent ou a.noteCalculee ≠ b.noteCalculee
           ou a.noteDeliberee ≠ b.noteDeliberee ou a.statut ≠ b.statut
           ou a.creditsAcquis ≠ b.creditsAcquis:
            differences.ajouter(k, a, b)
    retourner differences trié par inscription puis niveau (SEMESTRE, UE, MATIERE)
```

La comparaison sert au traitement des requêtes (§ 7.3), à la vérification d'un rejeu (même empreinte → aucune différence) et au rejeu d'un semestre réel en recette (différences avec le PV officiel = 0).

### A11. Cas limites et jeux d'essai

Valeurs par défaut du jeu de règles utilisées : seuil de validation 10, deux décimales, arrondi `HALF_UP`, pondération examen 70 / TD 30. Chaque ligne est un test automatique du moteur, nommé par sa référence.

| Réf. | Situation | Entrées | Résultat attendu | Règle |
| --- | --- | --- | --- | --- |
| L01 | Arrondi au seuil | Examen 8,75, TD 12,90 → 0,7 × 8,75 + 0,3 × 12,90 = 9,995 (calcul décimal exact) | Note finale 10,00, matière validée ; en nombres à virgule flottante on obtiendrait 9,995000000000001 ou 9,99499… selon l'ordre des opérations, d'où `decimal.js` | RG-04 |
| L02 | Pas d'arrondi intermédiaire | Présence 5,25 + contrôle continu 7,40 = TD 12,65, non arrondi avant la note finale | Note finale calculée avec 12,65 | RG-01, RG-04 |
| L03 | Absent à l'examen | Copie marquée ABSENT | Note vide (jamais 0), statut ABSENT, matière non validée, admis au rattrapage si l'UE n'est pas validée | RG-06, RG-11 |
| L04 | Note manquante sans statut | Aucune note ni statut pour une copie | Anomalie NOTE_MANQUANTE bloquante : aucun résultat enregistré | RG-06 |
| L05 | Compensation dans l'UE | Matière A 8,50 (4 crédits), matière B 12,00 (2 crédits) → UE 9,67 | UE non validée ; crédits acquis 2 (matière B) ; A au rattrapage | RG-05 |
| L06 | Compensation réussie | Matière A 9,00 (2 crédits), matière B 11,50 (4 crédits) → UE 10,67 | UE validée, 6 crédits ; A acquise par compensation, pas de rattrapage | RG-05, RG-11 |
| L07 | Rattrapage | SN : examen 6,00, TD 13,00 → 8,10 ; SR 11,00 | Note finale SR 0,7 × 11 + 0,3 × 13 = 11,60 ; TD conservé | RG-11 |
| L08 | Borne de délibération | Bande [8 ; 10[ → 10 sur la note d'examen ; examens 8,00 et 10,00 | 8,00 relevé à 10 puis note finale recalculée ; 10,00 inchangé (borne exclue) | RG-13 |
| L09 | Redoublant, TD refait sans nouvelle note | Ligne REPRISE, `tdMatiereReprise = REFAIT`, pas de note de TD | Anomalie NOTE_MANQUANTE | RG-21 |
| L10 | Matière acquise | Ligne dispensée par un acquis | Résultat repris de l'acquis, aucune saisie possible | RG-20 |
| L11 | Étudiant en dette | Ligne DETTE d'un niveau inférieur | Résultat calculé ; exclu des moyennes, des statistiques et des effectifs du niveau de la matière ; remonté dans son niveau d'inscription | RG-47 |
| L12 | Règle non définie | Passage au niveau supérieur (RG-12 bloquée) | Résultats de matière, d'UE et de semestre calculés ; passage `null` avec l'anomalie REGLE_NON_DEFINIE non bloquante | RG-12 |
| L13 | Résultats retenus | Inscription sous RetenueResultats active | Résultats calculés et visibles de RE ; absents de tout document publié | RG-30 |
| L14 | Rejeu | Deux exécutions sur les mêmes entrées | Même empreinte, aucune différence (A10) | A1 |
| L15 | Note hors barème | Examen 21 ou présence 9 | Refusée à la saisie (400 VALIDATION) ; si elle atteignait le moteur : anomalie HORS_BAREME bloquante, aucune note calculée | RG-01 |
