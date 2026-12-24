## Workflows des modules

Cette partie décrit, module par module, qui fait quoi, dans quel ordre, sur quel écran, et ce qui bloque le passage à l'étape suivante. Elle sert de référence au développement (ordre des écrans, contrôles côté serveur), à la recette (chaque tableau est une liste de vérifications) et à la formation des utilisateurs.

Lecture des diagrammes : diagrammes d'activité UML en couloirs, une colonne par profil ; les losanges sont des contrôles ; une boucle revient à l'étape de saisie tant que le contrôle ou la validation échoue. Dans les tableaux, « (V) » signale une validation par un second profil. Lecture des tableaux : l'état indiqué est celui de l'objet après l'étape ; la colonne « Bloquant » donne la condition sans laquelle l'application refuse l'étape (erreur 409 ou 422 côté serveur, action grisée avec sa raison côté écran).

Profils : ADM administrateur, GS gestionnaire de scolarité, OSE opérateur des en-têtes, OSN opérateur des notes, RE responsable des examens, SJ secrétaire du jury, ENS enseignant (consultation seule), RF responsable de la faculté.

### W-00 Vue d'ensemble de l'année académique

```mermaid
flowchart TB
  A["W-01 Ouverture de l'année<br/>maquettes, règles, en-tête, affectations"] --> B["W-02 Préinscription<br/>dossier, reçu, matricule"]
  B --> C["W-03 Inscription et paiements<br/>reçus, moratoires, autorisations"]
  C --> D["W-04 Programmes individuels<br/>redoublants, dettes, acquis"]
  D --> E["W-05 Notes de TD du semestre"]
  E --> F["W-06 Session normale<br/>en-têtes, notes, contrôle, calcul"]
  F --> G["W-07 Publication de la session normale"]
  G --> H["W-06 Session de rattrapage"]
  H --> I["W-07 Délibération et publication<br/>retenues pour impayés"]
  I --> J["W-08 Requêtes, puis verrouillage"]
  J --> K{"Semestre 2 fait ?"}
  K -- non --> E
  K -- oui --> L["W-09 Fin d'année<br/>PV annuel, jury de synthèse, listes, PV du cycle"]
  L --> M["W-12 Clôture de l'année<br/>arriérés, passage à l'année suivante"]
  T["Transverses : W-10 identité et blocages · W-11 comptes et profils · W-13 reprise SYGETU · éditions (Livre 6) · pilotage (É-26)"]
```

| Période (indicative) | Workflows | Profils les plus sollicités |
| --- | --- | --- |
| Août – septembre | W-01, W-02, W-13 (première année seulement) | GS, RF, ADM |
| Octobre – novembre | W-03, W-04, W-05 | GS, RE, OSE |
| Fin du semestre 1 | W-06, W-07 | OSE, OSN, RE |
| Rattrapage du semestre 1 | W-06, W-07, W-08 | RE, SJ, RF |
| Semestre 2 | W-05 à W-08 | mêmes profils |
| Fin d'année | W-09, W-12 | RE, SJ, RF, GS |
| Toute l'année | W-10, W-11, pilotage | GS, ADM, RF |

### W-01 Ouverture de l'année et paramétrage

```plantuml
@startuml
skinparam dpi 150
skinparam defaultFontName Arial
skinparam shadowing false
skinparam ArrowColor #333333
skinparam ActivityBackgroundColor #FFFFFF
skinparam ActivityBorderColor #333333
skinparam ActivityDiamondBackgroundColor #F2F2F2
skinparam ActivityDiamondBorderColor #333333
skinparam SwimlaneTitleFontStyle bold
skinparam SwimlaneBorderColor #666666
|ADM|
|GS|
|RE|
|RF|
|ADM|
start
:Créer les comptes, attribuer les profils (É-20);
|RF|
:Valider les profils RE et SJ;
|GS|
:Créer l'année (É-03);
|RF|
:Valider l'année;
|GS|
:Dupliquer la maquette N-1
ou importer l'Excel (É-03, É-05);
:Ajuster UE, matières, crédits,
pondérations, semestre;
repeat
  :Paramétrer le jeu de règles (É-04);
  |RE|
  :Examiner les règles;
repeat while (Règles valides ?) is (non) not (oui)
|GS|
repeat
  :En-tête, pied de page, signataires (É-21);
  |RF|
  :Examiner l'en-tête;
repeat while (En-tête validé ?) is (non) not (oui)
|GS|
repeat
  :Proposer les affectations
  des enseignants (É-19);
  |RF|
  :Examiner les affectations;
repeat while (Affectations validées ?) is (non) not (oui)
|GS|
:Année prête : préinscription
et inscriptions possibles;
stop
@enduml
```

| N° | Étape | Profil | Écran | Fonction | État après | Bloquant |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Créer les comptes et attribuer les profils de l'année | ADM, RF (V) | É-20 | F-52, F-53 | Comptes actifs | Incompatibilités (OSE + OSN, RE + ENS…) refusées |
| 2 | Créer l'année académique | GS, RF (V) | É-03 | F-01 | Année OUVERTE | Une seule année ouverte à la fois pour la saisie |
| 3 | Dupliquer la maquette de l'année précédente, ou l'importer depuis Excel | GS | É-03, É-05 | F-04, F-06 | Maquette en brouillon | Import : fichier conforme au modèle, aperçu avant validation |
| 4 | Ajuster UE et matières : crédits, pondération EE / TD / TPE, semestre | GS | É-03 | F-03 | Maquette contrôlée | Somme des pondérations = 100 % ; chaque UE a au moins une matière ; semestre renseigné |
| 5 | Paramétrer le jeu de règles de l'année | GS, RE (V) | É-04 | F-05 | Jeu de règles validé | Aucune session ne s'ouvre sans jeu de règles validé |
| 6 | Paramétrer l'en-tête, le pied de page et les signataires | GS, RF (V) | É-21 | F-57 | Version en vigueur | Aucun document définitif sans version validée |
| 7 | Affecter les enseignants aux matières | GS, RF (V) | É-19 | F-67 | Affectations VALIDEE | Non bloquant : matière sans responsable signalée (RG-40) |
| 8 | Relire les traductions des libellés | GS, RF (V) | É-21 | F-68 | Glossaire à jour | Non bloquant : à défaut, le libellé d'origine s'affiche |
| 3 à 8 bis | **Variante par fichier** : générer le modèle Excel de paramétrage (vide ou pré-rempli avec l'année précédente), le faire remplir, le recharger, lire l'analyse, appliquer ; puis les mêmes validations RE et RF qu'à l'écran | GS (ADM pour les comptes) | É-27 | F-71 | Éléments créés ou modifiés ; règles, en-tête, affectations « proposés » | Aucune erreur dans l'analyse ; structure du modèle inchangée (RG-45) |

### W-02 Préinscription

Déroulement détaillé : fiche UC-01, diagramme d'activité « préinscription au guichet », séquence correspondante et états du dossier.

| N° | Étape | Profil | Écran | Fonction | État après | Bloquant |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Préparer la campagne (niveaux, dates, montant, pièces, format du matricule) | GS | É-23 | F-66 | Campagne en préparation | Format du matricule validé (Q56, Q70) |
| 2 | Ouvrir la campagne | RF (V) | É-23 | F-66 | Campagne ouverte | Année OUVERTE |
| 3 | Créer le dossier, identité, diplôme, formation demandée ; recherche des doublons | GS | É-23 | F-63 | Dossier BROUILLON | Doublon possible : rattachement ou confirmation motivée |
| 4 | Cocher les pièces, saisir le reçu bancaire, soumettre | GS | É-23 | F-63 | SOUMIS | Reçu jamais utilisé (RG-37), montant de la campagne |
| 5 | Contrôler : pièce manquante → INCOMPLET ; rejet motivé → REJETE | GS | É-23 | F-63 | INCOMPLET ou REJETE | Motif obligatoire |
| 6 | Valider : matricule attribué, fiche étudiant créée | GS | É-23 | F-64 | VALIDE | Pièces obligatoires présentes ; matricule unique (RG-34) |
| 7 | Imprimer la fiche de préinscription ; suivre la liste des préinscrits | GS | É-23 | F-42, F-43 | — | — |
| 8 | Fermer la campagne | RF (V) | É-23 | F-66 | Campagne fermée | Dossiers SOUMIS ou INCOMPLET traités ou reportés |
| 3 bis | **Variante : dossier numérique du candidat** (évolution ultérieure) : déposer ses pièces numérisées, laisser l'application proposer les pièces et l'identité, vérifier et confirmer chaque champ | GS | É-23, É-29 | F-73 | Dossier BROUILLON pré-rempli | Rien n'est enregistré sans confirmation (RG-49) |
| 3 ter | **Variante : site éloigné sans réseau** (suspendue) : avant le départ, portable enrôlé et paquet de campagne chargé ; sur le site, dossiers saisis hors ligne et récépissés provisoires ; au retour, synchronisation | GS ; ADM (portable) | É-28 | F-72 | Dossiers SOUMIS (ou en conflit) dans É-23, puis étapes 5 et 6 ; paquet de retour (fiches avec matricule, liste de remise) remis à l'agent, fiches distribuées au rendez-vous indiqué sur le récépissé | Pas de matricule hors ligne ; paquet valable 14 jours ; contrôles refaits par le serveur (RG-48) |

### W-03 Inscription, paiements, moratoires et retenues

```plantuml
@startuml
skinparam dpi 150
skinparam defaultFontName Arial
skinparam shadowing false
skinparam ArrowColor #333333
skinparam ActivityBackgroundColor #FFFFFF
skinparam ActivityBorderColor #333333
skinparam ActivityDiamondBackgroundColor #F2F2F2
skinparam ActivityDiamondBorderColor #333333
skinparam SwimlaneTitleFontStyle bold
skinparam SwimlaneBorderColor #666666
|GS|
|RF|
|GS|
start
:Inscrire l'étudiant (É-07)
programme proposé;
:Enregistrer les reçus;
if (Droits du semestre payés ?) then (oui)
  :Autorisé à composer;
else (non)
  if (Moratoire accordé par le Doyen ?) then (oui)
    :Enregistrer le moratoire (É-25);
    |RF|
    :Valider le moratoire;
    |GS|
    :Autorisé jusqu'à l'échéance;
  else (non)
    :Non autorisé : signalé à la saisie
    des en-têtes, résultats retenus
    à la publication;
    :Paiement ultérieur;
    :Retenue levée automatiquement,
    liste additive si admis;
  endif
endif
:Listes d'autorisation à composer (É-08);
stop
@enduml
```

| N° | Étape | Profil | Écran | Fonction | État après | Bloquant |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Inscrire l'étudiant pour l'année, dans sa formation | GS | É-07 | F-11 | Inscription créée (NOUVEAU, REDOUBLANT ou PASSAGE_CONDITIONNEL), programme proposé | Une inscription par étudiant et par année (C16) ; matricule non bloqué (RG-43) ; arriéré signalé, non bloquant (RG-42) |
| 2 | Enregistrer chaque reçu (banque, numéro, date, montant, année d'imputation) | GS | É-07 | F-12 | Paiement VALIDE | Reçu unique (banque + numéro) |
| 3 | Calcul de la situation et de l'autorisation par semestre | automatique | É-07, É-08 | — | Autorisé / non autorisé | Seuils du jeu de règles (RG-08, RG-09) |
| 4 | Enregistrer un moratoire accordé par le Doyen | GS, RF (V) | É-25 | F-61 | Moratoire ACTIF | Échéance et motif obligatoires |
| 5 | Corriger ou annuler un reçu | GS, RF (V) | É-07 | F-13 | Paiement ANNULE (visible, barré) | Motif ; validation RF |
| 6 | Éditer les listes d'autorisation à composer | GS | É-08 | F-15 | — | Avant l'ouverture de la session |
| 7 | À la publication : retenue des résultats des non en règle | automatique, RF (V) | É-25 | F-62 | Retenue en cours | — (W-07) |
| 8 | Paiement ultérieur : levée de la retenue ; liste additive si l'étudiant devient admis | GS ; automatique | É-07, É-25 | F-12, F-62 | Retenue levée | — |

### W-04 Programmes individuels : redoublants, dettes et acquis

| N° | Étape | Profil | Écran | Fonction | État après | Bloquant |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | À l'inscription, l'application propose le programme : matières du niveau, plus les matières non acquises des années précédentes (dettes), moins les acquis | automatique | É-22 | F-58 | Programme proposé | Acquis jamais supprimés (RG-19 à RG-22) |
| 2 | Ajuster : dispense, reprise, matière d'un autre niveau | GS | É-22 | F-58 | Programme modifié | Motif pour toute dispense |
| 3 | Valider les programmes **niveau par niveau** : onglet du niveau, programmes complets cochés, validation groupée | RE (V) | É-22 | F-58 | Programmes validés | Aucune épreuve générée pour un programme non validé |
| 4 | Première année d'exploitation : reprendre les acquis antérieurs depuis SYGETU | GS, RE (V) | É-05, É-22 | F-59 | Acquis importés | Rapprochement des matières par code (W-13) |

Les épreuves, anonymats, autorisations, calculs et PV partent des lignes de programme, jamais de la seule maquette : un redoublant suit le même circuit que les autres (invariant 12). Tout se gère **par niveau** (RG-47) : un redoublant est traité dans son niveau d'inscription ; une dette est traitée dans le niveau de la matière due, où l'étudiant apparaît dans une section séparée des listes et des PV.

### W-05 Notes de TD

```plantuml
@startuml
skinparam dpi 150
skinparam defaultFontName Arial
skinparam shadowing false
skinparam ArrowColor #333333
skinparam ActivityBackgroundColor #FFFFFF
skinparam ActivityBorderColor #333333
skinparam ActivityDiamondBackgroundColor #F2F2F2
skinparam ActivityDiamondBorderColor #333333
skinparam SwimlaneTitleFontStyle bold
skinparam SwimlaneBorderColor #666666
|ENS (hors application)|
|OSE|
|RE|
|ENS (hors application)|
start
:Remettre la fiche de notes de TD signée;
|OSE|
repeat
  :Saisir ou importer les notes de TD (É-09);
  :Imprimer la liste et la pointer
  contre la fiche de l'enseignant;
  |RE|
  :Contrôler la liste pointée;
repeat while (Notes conformes et complètes ?) is (non) not (oui)
:Valider les notes de TD de la matière;
stop
@enduml
```

| N° | Étape | Profil | Écran | Fonction | État après | Bloquant |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | L'enseignant remplit à la main la fiche de notation imprimée depuis l'application (par lui ou par l'OSE), la signe et la remet (il ne saisit rien, `saisieTdParEnseignant = false`) | ENS, OSE | É-09 | F-19 | — | — |
| 2 | Saisir les notes, nominatives (pas d'anonymat pour les TD), ou importer le fichier Excel | OSE | É-09 | F-16, F-17 | Saisies | Bornes 0 à 20 ; étudiant inscrit à la matière |
| 3 | Imprimer la liste et la pointer contre la fiche de l'enseignant | OSE | É-09 | F-19 | — | — |
| 4 | Valider les notes de TD de la matière | RE (V) | É-09 | F-18 | Validées | Toutes les lignes saisies ou « absent » ; aucune note finale calculée sans TD validés |

### W-06 Session d'examen : en-têtes, notes, contrôle, calcul

Déroulement détaillé : diagramme d'activité « déroulement d'un semestre d'examens », séquences des en-têtes et des notes, fiches UC-03 à UC-05, états de la session (Livre 1, § 7).

| N° | Étape | Profil | Écran | Fonction | État de la session après | Bloquant |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Ouvrir la session (semestre, type normale ou rattrapage, épreuves générées depuis les programmes) | RE | É-13 | — | OUVERTE | Jeu de règles validé ; programmes validés ; rattrapage : session normale publiée |
| 2 | Passage en saisie après l'examen (proposé : automatique à la première note saisie ; les en-têtes se saisissent dès l'état OUVERTE) | automatique | É-13 | — | SAISIE | — |
| 3 | Saisir les en-têtes (anonymat tamponné + matricule) | OSE | É-10 | F-20 | SAISIE | Anonymat unique par épreuve ; étudiant non autorisé : enregistré et signalé |
| 4 | Imprimer les listes anonymats-noms ; pointage par la commission | OSE ou RE | É-12 | F-22, F-25 | SAISIE | — |
| 5 | Saisir les notes par anonymat, depuis les fiches de report | OSN | É-11 | F-23 | SAISIE | Aucune identité servie ; bornes 0 à 20 |
| 6 | Imprimer les listes anonymats-notes ; pointage par la commission | OSN ou RE | É-12 | F-24, F-25 | SAISIE | — |
| 7 | Corriger les écarts relevés (nouvelle version motivée) | OSE, OSN | É-10, É-11 | F-25 | SAISIE | Motif obligatoire |
| 8 | Contrôler la complétude, marquer la session contrôlée et enregistrer les deux pointages de la commission | RE | É-12, É-13 | F-25, F-28 | CONTROLEE | Toutes les copies : en-tête et note, ou statut « absent » ; un écart renvoie la session en saisie |
| 9 | Lever l'anonymat | RE | É-12 | F-26 | ANONYMAT_LEVE | Deux pointages enregistrés (RG-31) |
| 3 et 5 bis | **Variante : lecture automatique** (phase 3) : l'OSE numérise le lot d'en-têtes, l'OSN numérise les fiches de report pré-imprimées (G11) ; chacun vérifie les valeurs proposées à côté des images et confirme ; les étapes 4, 6 et 8 (pointages par la commission) restent identiques | OSE ; OSN | É-29 | F-74 ; F-75 | SAISIE | Confirmation de chaque valeur douteuse ; images d'en-têtes jamais montrées à l'OSN (RG-49) |
| 10 | Calculer les notes finales et les résultats | RE | É-13, É-14 | F-27 | CALCULEE | Notes de TD validées (W-05) |

La session de rattrapage suit les mêmes étapes, limitée aux étudiants et matières non validés de la session normale (F-31, F-32).

### W-07 Délibération et publication

```plantuml
@startuml
skinparam dpi 150
skinparam defaultFontName Arial
skinparam shadowing false
skinparam ArrowColor #333333
skinparam ActivityBackgroundColor #FFFFFF
skinparam ActivityBorderColor #333333
skinparam ActivityDiamondBackgroundColor #F2F2F2
skinparam ActivityDiamondBorderColor #333333
skinparam SwimlaneTitleFontStyle bold
skinparam SwimlaneBorderColor #666666
|RE|
|SJ|
|RF|
|RE|
start
if (Type de session ?) then (normale)
else (rattrapage)
  :Éditer le PV provisoire et
  les fiches de délibération (É-15);
  |SJ|
  :Saisir les décisions collectives
  (bornes par matière),
  voir leur effet;
  :Déposer les éléments signés,
  marquer la session délibérée;
  |RE|
  :Produire le PV définitif;
endif
:Demander la publication,
résultats à retenir annoncés;
|RF|
if (Publication validée ?) then (oui)
  :Publier : résultats et relevés,
  retenues créées;
  |RE|
  :Délai des requêtes (W-08);
  :Verrouiller la session;
else (non)
  |RE|
  :Session inchangée;
endif
stop
@enduml
```

| N° | Étape | Profil | Écran | Fonction | État de la session après | Bloquant |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Session normale : demander la publication directement | RE | É-13 | F-40 | — | Session CALCULEE |
| 2 | Rattrapage : produire le PV provisoire et les fiches de délibération | RE | É-15, É-17 | F-33 | PV_PROVISOIRE | Session CALCULEE |
| 3 | Saisir les décisions collectives décidées en séance (bornes par matière, crédits annuels) ; voir leur effet | SJ | É-15 | F-34 | PV_PROVISOIRE | Décisions collectives seulement (pas de décision individuelle, Q8) |
| 4 | Marquer la session délibérée, puis déposer les éléments de délibération signés (référence + PDF, une seule fois, figés) | SJ | É-13 (« Délibérer ») ; É-15 (bloc « Éléments de délibération signés ») | F-34 | DELIBEREE | Motif obligatoire ; le dépôt suit la délibération (session délibérée, publiée ou verrouillée) et n'en est pas une condition préalable (DA-75) |
| 5 | Produire le PV définitif | RE | É-15, É-17 | F-36 | DELIBEREE | — |
| 6 | Demander la publication avec un motif ; l'application annonce le nombre de résultats qui seront retenus, par motif | RE | É-13 (suivi et liste des sessions) | F-40 (E) | — (demande en attente) | Une seule demande en attente par session |
| 7 | Valider la publication (saisie de « PUBLIER ») ou refuser la demande avec un motif (la demande est close, jamais supprimée ; la session reste inchangée) | RF (V) | É-13 (liste des sessions et suivi) | F-40 (V) | PUBLIEE (validée) ; inchangé (refusée) | Demande en attente ; confirmation sensible ; retenues créées (RG-30) |
| 8 | Après le délai des requêtes (W-08) : verrouiller (acquis créés) ; une réouverture exige un motif et annule les acquis de la session | RE | É-13 | F-36 | VERROUILLEE ; DELIBEREE (réouverture) | Date limite des requêtes passée et aucune requête à traiter (refus avec le nombre de requêtes ou la date) |

### W-08 Requêtes

| N° | Étape | Profil | Écran | Fonction | État de la requête | Bloquant |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Enregistrer la requête de l'étudiant (matière, motif, pièce jointe) | GS | É-16 | F-37 | RECUE | Session PUBLIEE ; dans le délai fixé par le jeu de règles |
| 2 | Prendre en charge, examiner la copie et la fiche de report | RE | É-16 | F-38 | EN_COURS | RE non affecté à la matière (RG-21) |
| 3a | Requête fondée : saisir la note corrigée ; nouvelle version de la note d'examen et recalcul de la session dans la même transaction ; documents à rééditer signalés | RE (V) | É-16 | F-38 | FONDEE | Session PUBLIEE (verrouillée : rouvrir d'abord) ; copie de l'étudiant pour la matière ; motif = référence de la requête ; l'ancienne version est conservée |
| 3b | Requête non fondée : clôturer avec motif | RE (V) | É-16 | F-38 | NON_FONDEE | Motif obligatoire |
| 4 | Suivre les requêtes (délais, taux de requêtes fondées) | GS, RF | É-16, É-26 | F-39 | — | — |
| 5 | Si l'étudiant devient admis : il figure sur la liste additive après requêtes (W-09) | automatique | É-17 | — | — | Liste initiale déjà signée |

### W-09 Fin d'année : PV annuel, jury de synthèse, listes et PV du cycle

```plantuml
@startuml
skinparam dpi 150
skinparam defaultFontName Arial
skinparam shadowing false
skinparam ArrowColor #333333
skinparam ActivityBackgroundColor #FFFFFF
skinparam ActivityBorderColor #333333
skinparam ActivityDiamondBackgroundColor #F2F2F2
skinparam ActivityDiamondBorderColor #333333
skinparam SwimlaneTitleFontStyle bold
skinparam SwimlaneBorderColor #666666
|RE|
|Jury de synthèse (hors application)|
|GS|
|RE|
start
:PV semestriels S1 et S2 définitifs;
:PV annuel : décision de fin d'année;
if (Dernière année du cycle ?) then (oui)
  :PV récapitulatif du cycle;
  :Liste initiale des diplômés;
else (non)
  :Liste initiale des admis;
endif
|Jury de synthèse (hors application)|
:Séance du jury, à sa propre date,
signature de la liste;
|GS|
:Déposer le PDF signé : liste figée;
|RE|
while (Requêtes fondées ou paiements tardifs ?) is (oui)
  :Calculer la liste additive;
  |Jury de synthèse (hors application)|
  :Signer la liste additive;
  |GS|
  :Déposer le PDF signé;
  |RE|
endwhile (non)
stop
@enduml
```

| N° | Étape | Profil | Écran | Fonction | État après | Bloquant |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Éditer les PV semestriels définitifs des deux semestres (% de crédits, sans décision) | RE | É-17 | F-41 | Documents archivés | Sessions des deux semestres DELIBEREE au moins |
| 2 | Éditer le PV annuel, qui porte la décision de fin d'année | RE | É-17 | F-41 | Archivé | PV semestriels définitifs |
| 3 | Dernière année du cycle : éditer le PV récapitulatif du cycle | RE | É-17 | F-41 | Archivé | PV annuels de toutes les années du cycle (reprise pour les années antérieures) |
| 4 | Créer le jury de synthèse (portée niveau ou cycle, formations d'un même niveau, session d'examen de référence, date du jury, date de la session) | RE | É-17 (Jury de synthèse, `/jurys`) | F-41 | Jury créé | Diplomation : dernier niveau du cycle |
| 5 | Calculer et éditer la liste initiale (admis ou diplômés) | RE | É-17 | F-43 | Liste BROUILLON | Résultats des deux semestres délibérés, publiés ou verrouillés ; résultats retenus écartés (RG-30) ; règle provisoire : 100 % des crédits capitalisés (Q7) |
| 6 | Déposer la liste signée (PDF) | RE ou GS | É-17 | F-43 | Liste SIGNEE, figée | PDF obligatoire |
| 7 | Après requêtes fondées ou paiements tardifs : calculer et éditer la liste additive | RE | É-17 | F-43 | Nouvelle liste BROUILLON puis SIGNEE | Ne contient que des étudiants absents des listes précédentes (RG-44) |
| 8 | Erreur sur une liste signée : liste rectificative motivée (RE), validée par le Doyen (RF, F-43 V, autre compte que l'auteur), puis signée et déposée | RE, RF (V) | É-17 | F-43 | Liste rectificative SIGNEE | Motif ; validation avant dépôt ; aucune liste signée n'est modifiée |

### W-10 Identité et blocage d'un matricule

| N° | Étape | Profil | Écran | Fonction | État après | Bloquant |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Demander la correction d'un champ d'identité (justificatif joint) | GS | É-24 | F-65 | Correction DEMANDEE | Matricule jamais modifiable (RG-34) |
| 2 | Valider ou rejeter la correction | RF (V) | É-24 | F-65 | VALIDEE ou REJETEE | Motif en cas de rejet |
| 3 | Effet : nouvelle identité sur les documents édités ensuite ; documents déjà archivés inchangés, réédition sur demande | automatique | É-17 | F-42 | — | — |
| 4 | Bloquer un matricule (évolution ultérieure) : motif, portée | GS, RF (V) | É-06 | F-69 | Matricule bloqué | Motif obligatoire (RG-43) |
| 5 | Débloquer | GS, RF (V) | É-06 | F-69 | Débloqué | Motif |

### W-11 Comptes, profils et sécurité

| N° | Étape | Profil | Écran | Fonction | État après | Bloquant |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Créer le compte nominatif d'un agent | ADM | É-20 | F-52 | Compte actif, mot de passe à changer | Identifiant unique |
| 2 | Attribuer un profil, avec dates de validité | ADM | É-20 | F-53 | Affectation de profil | Incompatibilités refusées ; RE et SJ soumis à validation |
| 3 | Valider une attribution de RE ou SJ, ou une dérogation (OSE + SJ) | RF (V) | É-02, É-20 | F-53 | Profil actif | — |
| 4 | Première connexion : nouveau mot de passe ; double authentification si le profil l'exige (Q75) | l'agent | É-01 | — | Compte opérationnel | Politique de mot de passe |
| 5 | Absence ou fin de mission : date de fin du profil, ou désactivation du compte (réactivable) | ADM | É-20 | F-52, F-53 | Compte DESACTIVE | Motif ; ni son propre compte ni le dernier administrateur |
| 5 bis | Départ définitif : suppression du compte ; effacement si le compte n'a jamais servi, sinon marquage « supprimé » irréversible, nom conservé dans le journal | ADM | É-20 | F-52 | Compte effacé ou SUPPRIME | Motif et identifiant ressaisi ; refus si profil RE ou SJ sur une session non verrouillée (RG-46) |
| 6 | Vérifier le journal et son chaînage ; sauvegarde et restauration | ADM, RE, RF | É-20 | F-55, F-56 | — | Procédures RB-01 à RB-07 (Livre 12) |

### W-12 Clôture de l'année et passage à l'année suivante

| N° | Étape | Profil | Écran | Fonction | État après | Bloquant |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Vérifier : sessions des deux semestres VERROUILLEE, listes du jury signées, requêtes clôturées | GS | É-03, É-26 | F-01 | — | — |
| 2 | Clôturer l'année | GS, RF (V) | É-03 | F-01 | Année CLOTUREE, en lecture seule | Toutes les sessions VERROUILLEE ; confirmation sensible |
| 3 | Report automatique des soldes impayés en arriérés | automatique | É-07 | — | Arriérés créés | — (RG-42) |
| 4 | Moratoires échus sans paiement | automatique | É-25 | — | EXPIRE | — |
| 5 | Ouvrir l'année suivante (W-01) : duplication de la maquette et des affectations proposées ; les admis s'inscrivent au niveau supérieur, les autres reprennent leurs dettes (W-04) | GS | É-03, É-07 | F-01, F-04, F-11 | — | Année précédente clôturée ou en cours de clôture |

### W-13 Reprise des données de SYGETU (première année seulement)

Déroulement détaillé : partie « Reprise des données » (Livre 11).

| N° | Étape | Profil | Écran | Fonction | État après | Bloquant |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Extraire les données de SYGETU (étudiants, inscriptions, notes, acquis) | équipe CENADI | — | — | Fichiers d'échange | Base SYGETU accessible |
| 2 | Importer les étudiants : aperçu, rapport d'anomalies, validation | GS | É-05 | F-07 | Étudiants créés | Lignes en erreur corrigées ou écartées avec motif |
| 3 | Importer les acquis antérieurs | GS, RE (V) | É-05, É-22 | F-59 | Acquis importés | Correspondance des codes de matières |
| 4 | Contrôle de reprise : comptages et échantillon comparés à SYGETU | RE, équipe CENADI | É-18 | F-45 | Reprise acceptée | Procès-verbal de reprise signé |
