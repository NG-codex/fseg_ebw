## Algorithmes du moteur de calcul

Cette partie détaille, règle par règle, ce que fait `packages/calcul`. Le moteur est une fonction pure : mêmes entrées, mêmes sorties, sans accès à la base. Les montants sont en `Decimal` ; l'arrondi n'intervient qu'aux étapes indiquées (RG-04).

### A1. Enchaînement d'une exécution

```text
fonction calculerSession(entree):
    anomalies ← []
    pour chaque inscription i de entree.inscriptions:
        si i.statut ≠ NOUVEAU et programme de i non validé:
            anomalies.ajouter(PROGRAMME_NON_VALIDE, i)          # RG-19, E17
            continuer
        pour chaque ligne L du programme de i (non annulée):
            si L.dispensee: resultat ← acquis(i, L.matiere)      # RG-20
            sinon:          resultat ← calculerMatiere(i, L)     # A2
        pour chaque UE u de la formation de i:
            calculerUe(i, u)                                     # A3
        calculerSemestre(i)                                      # A4
    appliquerDecisions(entree.decisions)                         # A5 (RG-13)
    statistiques ← calculerStatistiques()                        # A6 (RG-28)
    si anomalies contient une anomalie bloquante: ne rien enregistrer
    retourner { resultats, statistiques, anomalies, acquisACreer, empreinte }
```

L'empreinte est le SHA-256 de la sérialisation canonique des entrées (notes, programme, règles, décisions). Deux exécutions de même empreinte doivent produire des résultats identiques ; un test le vérifie.

### A2. Note finale d'une matière (RG-01 à RG-07, RG-21)

```text
fonction calculerMatiere(i, L):
    m ← L.matiere
    examen ← derniere version valide de la note d'examen (copie de i, épreuve de m)
    si examen absente et copie marquée ABSENT: retourner statut ABSENT          # RG-06
    si examen absente: anomalie NOTE_MANQUANTE (bloquante)
    si m.poidsTd > 0:
        td ← selon m.modeTd:
              PRESENCE_ET_CC : presence + cc                  # RG-01, bornes 8 et 12
              CC_SEUL        : cc (sur 20)                    # Q26
        si L.type = REPRISE: td ← selon redoublement.tdMatiereReprise   # RG-21
              CONSERVE  : L.noteTdReportee
              REFAIT    : td (anomalie NOTE_MANQUANTE si absente)
              MEILLEURE : max(td, L.noteTdReportee)
    sinon td ← 0
    tpe ← note TPE si m.poidsTpe > 0, sinon 0                 # Q53
    finale ← (m.poidsEe × examen + m.poidsTd × td + m.poidsTpe × tpe) / 100   # RG-02, RG-03
    finale ← arrondir(finale, arrondi)                         # RG-04
    statut ← VALIDE si finale ≥ seuilValidation.matiere sinon NON_VALIDE      # RG-05
    retourner { td, examen, finale, statut, credits: m.credits si VALIDE sinon 0 }
```

Bornes de saisie rejetées avant le moteur : note d'examen hors [0 ; 20] (HORS_BAREME), présence > 8, contrôle continu > 12 (ou > 20 en CC_SEUL).

### A3. Moyenne, validation et crédits d'une UE (RG-05, RG-20, RG-27)

```text
fonction calculerUe(i, u):
    lignes ← matières de u présentes au programme ou acquises
    moyenne ← Σ (credits(m) × finale(m)) / Σ credits(m)       # ponderationUe = CREDITS
    moyenne ← arrondir(moyenne)
    si moyenne ≥ seuilValidation.ue:
        statutUe ← VALIDE ; creditsAcquis ← u.credits
        pour chaque matière m de u: acquise (par compensation si finale < seuil)
    sinon:
        statutUe ← NON_VALIDE
        creditsAcquis ← Σ credits(m) pour finale(m) ≥ seuilValidation.matiere   # E23, E24
    (cote, points, mention) ← tranche(grilleNotation, moyenne)   # RG-27
```

Contrôle préalable, à la maquette : `u.credits = Σ credits(m)` (avertissement bloquant à la validation de la maquette ; cas réel TDV3412).

### A3 bis. Cote, points et moyenne pondérée sur 4 (RG-27)

```text
fonction tranche(grille, note):          # note déjà arrondie à 2 décimales (RG-04)
    t ← la tranche de grille de plus grand min ≤ note
    retourner (t.cote, t.points, t.mentionFr, t.mentionEn)

fonction mgp(ues):                        # semestre, année ou cycle
    retourner arrondir( Σ u.credits × tranche(u.moyenne).points / Σ u.credits )
```

La cote et la mention s'appliquent à toute moyenne (matière, UE, semestre, année, cycle) ; les points ne servent qu'au calcul de la MGP, à partir des UE. Cas limites : 9,995 arrondi à 10,00 → C (et non C-) ; 17,99 → A ; 18,00 → A+ ; une UE sans moyenne (absence) ne compte pas dans la MGP et la rend « non calculée ». Test de référence : relevé de SYGETU, UE 13,47 / 10,13 / 12,83 / 12,17 à 15 crédits chacune → MGP 2,60.

### A4. Semestre et année

```text
fonction calculerSemestre(i):
    moyenneSemestre ← Σ (u.credits × moyenne(u)) / Σ u.credits
    creditsSemestre ← Σ creditsAcquis(u)
    # Année : somme des crédits des deux semestres ; passage selon RG-12 (Q7) ;
    # tant que RG-12 n'est pas définie : anomalie REGLE_NON_DEFINIE non bloquante.
```

### A5. Décisions du jury (RG-13)

```text
fonction appliquerDecisions(decisions):
    pour chaque d de decisions (statut ACTIVE) trié par ordre, collectives avant individuelles:
        cibles ← si d.type = INDIVIDUELLE: { d.inscription } sinon toutes les inscriptions
        selon d.portee:
          NOTE_EXAMEN : pour chaque cible c avec borneInf ≤ examen(c, d.matiere) < borneSup:
                            examenDelibere ← d.noteAttribuee ; recalculer A2 puis A3, A4
          MATIERE / UE / SEMESTRE : valeur concernée dans [borneInf ; borneSup[
                            → noteDeliberee ← d.noteAttribuee ; statut recalculé
          CREDITS_ANNUELS : creditsAnnee(c) dans [borneInf ; borneSup[
                            → creditsAnnee ← d.creditsAttribues ; UE manquantes
                              marquées « acquise par décision du jury »
        enregistrer le lien résultat → décision (traçabilité sur le PV)
```

Les valeurs calculées restent enregistrées à côté des valeurs délibérées ; le PV définitif liste les décisions appliquées.

### A6. Statistiques (RG-28)

```text
fonction tranchesNotes(notes, bornes = [0,2,4,…,20]):
    pour k de dernier à premier: effectif[k] ← #{ n : bornes[k] ≤ n < bornes[k+1] } (dernière tranche fermée)
    pourcentage, cumul et pourcentage cumulé du haut vers le bas, comme sur la fiche de délibération
fonction tranchesCredits(credits, bornes = [0,15,20,25,30,35,40,43,45,50,55,60]):
    même principe ; la tranche [60 - 60] compte les étudiants à 60 crédits
```

### A7. Autorisation à composer et publication (RG-08, RG-09, RG-29, RG-30)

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
fonction admisAuRattrapage(sessionNormale):
    pour chaque inscription i, pour chaque UE u de i avec statut(u) = NON_VALIDE:
        pour chaque matière m de u avec statut(m) ∈ { NON_VALIDE, ABSENT }:
            liste.ajouter(i, m)          # une matière compensée dans une UE validée n'y figure pas (RG-05)
    retourner liste                      # éditée par matière (F-31) ; base de la session de rattrapage

fonction calculerMatiereRattrapage(i, m):
    sr ← dernière version valide de la note de rattrapage (copie de i, épreuve de m en rattrapage)
    si sr absente et copie ABSENT: retourner statut ABSENT
    si sr absente: anomalie NOTE_MANQUANTE (bloquante)
    examen ← sr                          # la note SR remplace la note d'examen (RG-11)
    td ← note de TD de la session normale (conservée)
    finale ← arrondir((poidsEe × examen + poidsTd × td + poidsTpe × tpe) / 100)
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
| L15 | Note hors barème | Examen 21 ou présence 9 | Refusée à la saisie (400 VALIDATION), n'atteint jamais le moteur | RG-01 |
