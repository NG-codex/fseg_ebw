# Solution fonctionnelle retenue

Ce chapitre décrit la solution du point de vue des utilisateurs : ce qu'elle fait, comment elle s'organise en modules et comment se déroule une année avec elle. Les choix techniques sont ceux du dossier de conception.

## Perspective du produit

### Positionnement

L'application remplace SYGETU pour la gestion des notes et étend son périmètre à la préinscription, aux paiements, aux parcours, aux statistiques et au pilotage. C'est un système autonome, installé sur le réseau local de la faculté ; il n'échange avec d'autres systèmes que des fichiers (import contrôlé depuis Excel, exports PDF et Excel). Les données de SYGETU sont reprises une fois, à la mise en service.

### Diagramme de contexte

```mermaid
flowchart TB
  subgraph FSEG["Réseau local de la FSEG"]
    APP(["Application de gestion académique"])
  end
  AG["Agents de la faculté<br/>(scolarité, CISI, examens, jury, enseignants, Doyen)"] -- "saisies, validations, consultations" --> APP
  APP -- "PV, relevés, listes, statistiques (PDF, Excel)" --> AG
  CAND["Candidats et étudiants<br/>(sans accès direct)"] -. "dossiers, reçus, copies, requêtes<br/>remis aux guichets" .-> AG
  BANQUE["Banques"] -. "reçus de paiement<br/>présentés par l'étudiant" .-> CAND
  SYG[("SYGETU<br/>(base SQL Server)")] -- "reprise unique<br/>des étudiants et des acquis" --> APP
  XLS["Classeurs Excel<br/>(paramétrage, TD, reprise)"] -- "import contrôlé" --> APP
  APP -- "sauvegardes chiffrées" --> SAV[("Support externe<br/>hors du local")]
```

## Fonctions principales du produit

| Module | Fonctions principales |
| --- | --- |
| M1 Administration, sécurité et journal | Comptes et profils, cycle de vie des comptes, journal infalsifiable, sauvegardes |
| M2 Paramétrage académique et référentiels | Années, maquettes (formations, UE, matières), règles d'évaluation, identité de l'établissement, enseignants et affectations, salles, paramétrage par classeur Excel |
| M3 Préinscription et dossier étudiant | Campagnes, dossiers, contrôle des doublons et des reçus, attribution du matricule, fiche étudiant, corrections d'identité, blocage |
| M4 Inscriptions, paiements et parcours | Inscriptions annuelles, reçus de droits universitaires, autorisation à composer, moratoires et résultats retenus, programmes des redoublants et des étudiants en dette |
| M5 Notes de travaux dirigés | Saisie, import de secours, validation |
| M6 Examens : en-têtes, notes et anonymat | En-têtes de copies, notes par anonymat, double contrôle, levée de l'anonymat |
| M7 Résultats, délibération et requêtes | Calcul, rattrapage, délibération par bornes, publication, requêtes, jury de synthèse |
| M8 Éditions, statistiques et pilotage | PV, relevés, listes, vérification des documents, statistiques, tableau de bord du Doyen |
| M9 Lecture automatique (phase 3) | Lecture automatique des documents ; préinscription hors ligne suspendue |

## Principe fondamental : séparation des saisies et anonymat

### Justification

La crédibilité des résultats repose sur l'anonymat des copies et sur le fait qu'aucune personne ne peut, seule, relier une note à un étudiant et la modifier. L'existant ne le garantit pas : l'écran de saisie des anonymats de SYGETU permet de supprimer des associations sans motif, et des fichiers de correspondance circulent en clair. L'architecture fonctionnelle est donc construite autour de trois saisies séparées et d'un contrôle indépendant :

1. l'**opérateur des en-têtes** (OSE) relie le numéro d'anonymat au matricule, sans jamais voir de note ;
2. l'**opérateur des notes** (OSN) saisit les notes par numéro d'anonymat, sans jamais voir d'identité ;
3. le **responsable des examens** (RE) fait vérifier les deux listes par la commission de contrôle, puis lève l'anonymat ; il ne saisit pas les notes.

### Conséquences fonctionnelles

- Sur une même épreuve, la personne qui saisit les en-têtes ne saisit pas les notes ; le contrôle des listes est fait par la commission (chapitre 7).
- La levée de l'anonymat est impossible tant que le double contrôle n'est pas enregistré (RG-31).
- Aucune suppression : toute correction crée une nouvelle version motivée, journalisée dans un journal chaîné (ENF-03, ENF-04).
- Les résultats sont calculés, jamais saisis ; la délibération n'agit que par des bornes collectives enregistrées et signées.

## Découpage en modules fonctionnels

### Vue d'ensemble des neuf modules

| Code | Module | Vocation | Profils principaux | Fonctions | Version |
| --- | --- | --- | --- | --- | --- |
| M1 | Administration, sécurité et journal | Comptes, profils, journal, sauvegardes | ADM, RF | F-10, F-52 à F-56 | 1.0 |
| M2 | Paramétrage académique et référentiels | Année, maquettes, règles, identité de l'établissement, enseignants, salles | GS, RF | F-01 à F-06, F-49 à F-51, F-57, F-67, F-68, F-71 | 1.0 |
| M3 | Préinscription et dossier étudiant | Candidats, matricules, fiches, identité | GS, RF | F-07 à F-09, F-63 à F-66, F-69 | 1.0 |
| M4 | Inscriptions, paiements et parcours | Inscriptions, droits universitaires, autorisations, moratoires, programmes | GS, RF | F-11 à F-15, F-58 à F-62 | 1.0 |
| M5 | Notes de travaux dirigés | Notes de TD nominatives | OSE, RE | F-16 à F-19 | 1.0 |
| M6 | Examens : en-têtes, notes et anonymat | Copies, notes anonymes, double contrôle, levée de l'anonymat | OSE, OSN, RE | F-20 à F-26 | 1.0 |
| M7 | Résultats, délibération et requêtes | Calcul, rattrapage, délibération, publication, requêtes, jury de synthèse | RE, SJ, RF | F-27 à F-40 | 1.0 |
| M8 | Éditions, statistiques et pilotage | Documents officiels, statistiques, tableau de bord | GS, RE, RF | F-41 à F-48, F-70 | 1.0 |
| M9 | Extensions proposées | Lecture automatique ; préinscription hors ligne suspendue (sans objet depuis Q30) | GS, OSE, OSN | F-73 à F-75 (F-72 suspendue) | 1.1 |

### Couverture des objectifs de la note de cadrage

| Objectif | M1 | M2 | M3 | M4 | M5 | M6 | M7 | M8 | M9 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| OS1 Préinscription, inscriptions, paiements |  | ● | ● | ● |  |  |  |  | ● |
| OS2 Calcul automatique selon les règles |  | ● |  |  | ● |  | ● |  |  |
| OS3 Anonymat et traçabilité | ● |  |  |  |  | ● | ● |  | ● |
| OS4 Délibérations et PV |  |  |  |  |  |  | ● | ● |  |
| OS5 Documents et statistiques |  |  |  |  |  |  |  | ● |  |
| OS6 Notes de TD et données existantes |  | ● | ● | ● | ● |  |  |  |  |

### Répartition des modules par phase

La solution est réalisée en trois phases (chapitre 14). Le tableau indique, pour chaque module, ce qui est disponible à chaque phase ; le détail figure dans la colonne Phase des exigences (chapitre 9) et des règles (chapitre 10).

| Module | Phase 1 — mise en service (janvier 2027) | Phase 2 — clôture du semestre 1 (mars 2027) | Phase 3 — application complète (juillet 2027) |
| --- | --- | --- | --- |
| M1 Administration, sécurité et journal | Comptes, profils, journal, sauvegarde quotidienne | — | Serveur dédié, sauvegardes en rotation |
| M2 Paramétrage | Année, formations, UE et matières du semestre 1, règles d'évaluation, identité des documents, enseignants et leurs affectations aux matières, modèle Excel | Effectifs par enseignant | Duplication de maquette, salles |
| M3 Préinscription et dossier étudiant | — | Corrections d'identité | Préinscription candidature par candidature, puis par l'API ; matricule |
| M4 Inscriptions, paiements et parcours | Étudiants inscrits et paiements chargés depuis le fichier de la faculté ; autorisation à composer ; moratoires | Programmes des redoublants et dettes, acquis antérieurs, résultats retenus | Inscription annuelle, paiements et frais médicaux au fil de l'eau, situation financière |
| M5 Notes de TD | Saisie, import Excel, validation, impression | — | — |
| M6 Examens | En-têtes et notes saisis manuellement, listes de contrôle, levée de l'anonymat | — | — |
| M7 Résultats | Calcul des notes finales par matière | Résultats par UE, rattrapage, délibération, publication, requêtes | Fin d'année, jury de synthèse |
| M8 Éditions et pilotage | Listes des autorisés et de contrôle, PV des notes par matière | PV semestriels de synthèse (regroupement par UE), relevés, profils, statistiques | PV annuels, listes des admis, tableau de bord |
| M9 Lecture automatique | — | — | Lecture des en-têtes et des fiches de report (OCR et écriture manuscrite), de la fiche de préinscription |

## Flux de données macroscopiques

### Les modules et leurs échanges

```mermaid
flowchart TB
  M2["M2 Paramétrage<br/>année, maquettes, règles, enseignants"] --> M3["M3 Préinscription<br/>dossier, matricule"]
  M2 --> M4
  M3 --> M4["M4 Inscriptions et parcours<br/>inscription, paiements, programme"]
  M4 -- "étudiants autorisés,<br/>programmes" --> M5["M5 Notes de TD"]
  M4 -- "étudiants autorisés,<br/>programmes" --> M6["M6 Examens<br/>en-têtes, notes, anonymat"]
  M5 -- "notes de TD validées" --> M7["M7 Résultats<br/>calcul, délibération, requêtes"]
  M6 -- "notes rattachées<br/>après levée" --> M7
  M7 -- "acquis, dettes,<br/>redoublements" --> M4
  M7 -- "résultats publiés,<br/>retenus" --> M8["M8 Éditions et pilotage"]
  M4 -- "paiements, effectifs" --> M8
  M1["M1 Administration<br/>comptes, journal, sauvegardes"] -. "contrôle d'accès<br/>et journal de tous les modules" .- M7
  M9["M9 Extensions 1.1<br/>hors ligne, lecture"] -. "dossiers synchronisés" .-> M3
  M9 -. "valeurs lues confirmées" .-> M6
```

### Le cycle de l'année académique

Le processus W-00 ci-dessous enchaîne les modules sur une année ; chaque étape est détaillée plus bas, module par module.

<!-- inclure: processus W-00 -->

## Périmètre exclu

| Hors périmètre | Raison | Suite possible |
| --- | --- | --- |
| Portail en ligne des étudiants | Fonctionnement sur le réseau local seulement ; la préinscription en ligne est assurée par la plateforme de l'université (Q30) | Portail de consultation des résultats à étudier |
| Comptabilité de la faculté | L'application enregistre les reçus, elle ne tient pas les comptes | — |
| Emploi du temps, salles, surveillance des examens | Hors besoin exprimé | Évolution chiffrée à part |
| Carrière et paiement des enseignants | Seules les affectations aux matières sont gérées | — |
| Doctorat | Ouvert à la FSEG mais non traité dans le projet, en attente des consignes de l'université (Q28) ; cycle DOC paramétrable | Évolution chiffrée à part |
| Autres établissements de l'université | Application propre à la FSEG | — |

## Déroulement d'une année avec l'application

1. Paramétrer l'année : maquettes (UE, matières, crédits, pondérations), règles, affectation des enseignants, campagne de préinscription.
2. Reprendre le fichier numérique de la fiche de préinscription téléchargé depuis le site de l'université, en lire les informations et les faire vérifier (puis, quand ce sera possible, les recevoir de la plateforme par API), contrôler les dossiers ; l'application calcule les matricules.
3. Inscrire pour l'année, établir le programme de chaque étudiant (matières reprises, matières dues), enregistrer les reçus de DU et les moratoires.
4. Produire la liste des étudiants autorisés à composer au semestre.
5. Saisir les notes de TD.
6. Après l'examen : saisir les en-têtes de copies (anonymat + matricule), faire vérifier la liste anonymats-noms.
7. Saisir les notes par anonymat, faire vérifier la liste anonymats-notes, corriger.
8. Lever l'anonymat, calculer, publier les résultats de la session normale (sans délibération).
9. Organiser la session de rattrapage selon le même déroulé, puis délibérer par matière.
10. Publier les résultats (résultats retenus pour les étudiants non en règle), traiter les requêtes, verrouiller.
11. Reprendre les étapes 4 à 10 pour le second semestre.
12. En fin d'année : PV de synthèse générale, liste des admis, statistiques, clôture.

## Paramétrage de l'organisation académique

Aucune structure académique n'est figée dans l'application : cycles, niveaux, filières, spécialités, UE et matières sont des paramètres.

**Éléments paramétrables**

- Année académique (ouverte, clôturée) ; semestres et sessions (normale, rattrapage).
- Pour chaque matière : code, intitulé (français et anglais), UE, **crédits**, **pondération examen / TD / TPE** (70/30/0 ou 100/0/0 en 2025-2026), mode de TD ; 60 crédits par formation et par an.
- Barèmes de TD (présence et participation /8, contrôle continu /12, ou contrôle continu seul /20), arrondi (deux décimales), seuils de validation (10/20).
- Seuils de DU (25 000 FCFA au 1er semestre, 50 000 FCFA cumulés au 2nd), frais de préinscription (11 000 FCFA), pièces exigées, modèle de matricule.
- Tranches des statistiques de délibération ; grille de notation et d'appréciation (cotes, points, mentions).
- Identité de l'établissement : en-tête des documents (français, logo, anglais), signataires.

## Description des modules

### Lecture des descriptions de modules

Chaque module est décrit par sa vocation, ses responsabilités, ses acteurs, ses entrées et sorties, ses interfaces avec les autres modules, puis par ses **processus** (W-xx) : qui fait quoi, dans quel ordre, sur quel écran, et ce qui bloque le passage à l'étape suivante. Les processus servent de référence au développement (ordre des écrans, contrôles côté serveur), à la recette (chaque tableau est une liste de vérifications) et à la formation.

Lecture des diagrammes : diagrammes d'activité UML en couloirs, une colonne par profil ; les losanges sont des contrôles ; une boucle revient à l'étape de saisie tant que le contrôle ou la validation échoue. Dans les tableaux, « (V) » signale une validation par un second profil ; l'état indiqué est celui de l'objet après l'étape ; la colonne « Bloquant » donne la condition sans laquelle l'application refuse l'étape (action grisée avec sa raison à l'écran, refus côté serveur).

Profils : ADM administrateur, GS gestionnaire de scolarité, OSE opérateur des en-têtes, OSN opérateur des notes, RE responsable des examens, SJ secrétaire du jury, ENS enseignant (consultation seule), RF responsable de la faculté.

### Module M1 — Administration, sécurité et journal

#### Vocation et finalités

Garantir que chaque action est faite par une personne identifiée, dans la limite de ses droits, et qu'elle laisse une trace qu'on ne peut pas effacer ; protéger les données contre la perte.

#### Responsabilités fonctionnelles

- Créer, activer, désactiver, réactiver et supprimer les comptes ; réinitialiser les mots de passe ; débloquer.
- Affecter et retirer les profils, avec périmètre et période ; refuser les cumuls incompatibles.
- Journaliser toute opération d'écriture dans un journal chaîné ; le rendre consultable.
- Sauvegarder chaque jour, avant chaque délibération, et permettre la restauration.

#### Acteurs

ADM (exécute) ; RF (valide les profils sensibles, consulte le journal) ; tous les utilisateurs pour l'authentification.

#### Entrées et sorties

| Entrées | Sorties |
| --- | --- |
| Demandes de création ou de retrait d'accès décidées par la hiérarchie | Comptes et profils ; journal consultable ; sauvegardes ; rapport de vérification du journal |

#### Processus

<!-- inclure: processus W-11 -->

Écrans : É-01, É-02, É-20.

### Module M2 — Paramétrage académique et référentiels

#### Vocation et finalités

Décrire, pour chaque année, ce que la faculté enseigne et comment elle évalue, sans rien coder en dur : formations, UE, matières, crédits, pondérations, règles de calcul et de paiement, identité des documents, enseignants et salles.

#### Responsabilités fonctionnelles

- Créer et clôturer les années ; dupliquer et ajuster les maquettes.
- Paramétrer les règles d'évaluation, versionnées et validées par RF.
- Paramétrer l'identité de l'établissement (en-tête bilingue, logo, signataires, pied de page) ; relire les traductions.
- Gérer les enseignants, leurs affectations aux matières, les salles.
- Générer, remplir et recharger un classeur Excel de paramétrage complet.
- Reprendre les données de SYGETU la première année.

#### Acteurs

GS (exécute) ; RF (valide) ; RE, ENS (consultation).

#### Entrées et sorties

| Entrées | Sorties |
| --- | --- |
| Maquettes officielles, textes académiques, décisions d'affectation, classeur Excel rempli, données de SYGETU | Maquette et règles validées de l'année ; affectations ; identité des documents |

#### Processus

<!-- inclure: processus W-01, W-12, W-13 -->

Écrans : É-03, É-04, É-05, É-19, É-21, É-27.

### Module M3 — Préinscription et dossier étudiant

#### Vocation et finalités

Accueillir les candidats, contrôler leur dossier et attribuer à chacun un matricule unique, une seule fois ; tenir ensuite la fiche de l'étudiant exacte et à jour.

#### Responsabilités fonctionnelles

- Ouvrir une campagne (dates, niveaux, pièces, frais, modèle de matricule).
- Saisir le dossier au guichet ; contrôler les doublons et les reçus de préinscription.
- Valider le dossier et attribuer le matricule ; imprimer la fiche de préinscription.
- Consulter et mettre à jour la fiche étudiant ; corriger l'identité par une demande validée ; bloquer ou débloquer un matricule.

#### Acteurs

GS (exécute) ; RF (valide les campagnes, les corrections d'identité et les blocages).

#### Entrées et sorties

| Entrées | Sorties |
| --- | --- |
| Dossiers et pièces des candidats ; reçus de préinscription ; décisions du Doyen | Étudiants avec matricule ; fiches de préinscription ; historique des corrections |

#### Processus

<!-- inclure: processus W-02, W-10 -->

<!-- inclure: diagramme 51 -->

Écrans : É-06, É-23, É-24.

### Module M4 — Inscriptions, paiements et parcours

#### Vocation et finalités

Inscrire chaque étudiant pour l'année, établir ce qu'il doit composer (matières de l'année, à reprendre, dues), suivre ses paiements et décider s'il est autorisé à composer.

#### Responsabilités fonctionnelles

- Inscrire l'étudiant dans une formation avec son statut (nouveau, redoublant, passage conditionnel).
- Établir le programme, niveau par niveau ; gérer redoublants et dettes séparément.
- Enregistrer les reçus de droits universitaires ; corriger ou annuler avec motif ; suivre les arriérés.
- Produire les listes d'autorisation à composer ; enregistrer les moratoires ; suivre et lever les résultats retenus.

#### Acteurs

GS (exécute) ; RF (valide moratoires, annulations, levées exceptionnelles) ; RE (consultation).

#### Entrées et sorties

| Entrées | Sorties |
| --- | --- |
| Étudiants (M3), acquis (M7), reçus bancaires, décisions de moratoire | Inscriptions, programmes, listes d'autorisation, situation financière, liste des résultats retenus |

#### Processus

<!-- inclure: processus W-03, W-04 -->

Écrans : É-07, É-08, É-22, É-25.

### Module M5 — Notes de travaux dirigés

#### Vocation et finalités

Saisir dans l'application, nominativement, les notes de TD de chaque matière qui en comporte, et les faire valider avant le calcul.

#### Responsabilités fonctionnelles

- Saisie de la présence et participation (sur 8) et du contrôle continu (sur 12), ou du contrôle continu seul (sur 20).
- Import de secours depuis Excel, avec rapport d'erreurs.
- Impression pour signature de l'enseignant ; validation par RE ; correction motivée après validation.

#### Acteurs

OSE (exécute) ; RE (valide) ; ENS (signe la liste imprimée).

#### Entrées et sorties

| Entrées | Sorties |
| --- | --- |
| Listes de TD des enseignants ; programmes des étudiants (M4) | Notes de TD validées |

#### Processus

<!-- inclure: processus W-05 -->

Écran : É-09.

### Module M6 — Examens : en-têtes, notes et anonymat

#### Vocation et finalités

Conduire la partie anonyme de chaque session : relier les copies aux étudiants sans que les notes soient connues, saisir les notes sans que les identités soient connues, faire contrôler les deux, puis rapprocher.

#### Responsabilités fonctionnelles

- Saisie des en-têtes (numéro d'anonymat composté, matricule) ; contrôle du matricule (inscrit, autorisé, non déjà associé).
- Saisie des notes par numéro d'anonymat depuis les fiches de report.
- Impression des listes anonymats-noms et anonymats-notes pour la commission ; enregistrement du double contrôle ; corrections motivées.
- Levée de l'anonymat par RE, matière par matière.

#### Acteurs

OSE, OSN (exécutent, séparément) ; RE (contrôle et lève l'anonymat) ; commission de contrôle (sur papier).

#### Entrées et sorties

| Entrées | Sorties |
| --- | --- |
| En-têtes détachés, fiches de report des enseignants, plage de numéros de chaque épreuve | Copies rattachées aux inscriptions ; notes d'examen contrôlées ; procès-verbal du contrôle |

#### Processus

<!-- inclure: processus W-06 -->

<!-- inclure: diagramme 50 -->

Écrans : É-10, É-11, É-12, É-13.

### Module M7 — Résultats, délibération et requêtes

#### Vocation et finalités

Calculer les résultats selon les règles de l'année, organiser le rattrapage, appliquer les décisions du jury, publier en retenant les résultats des étudiants non en règle, traiter les réclamations et produire les listes du jury de synthèse.

#### Responsabilités fonctionnelles

- Contrôle de complétude ; calcul des notes finales, des moyennes et de la validation des UE ; lettres.
- Liste des admis au rattrapage ; conduite de la session de rattrapage.
- Délibération par bornes collectives après le rattrapage ; PV provisoire puis définitif ; verrouillage.
- Publication, rétention des résultats ; requêtes et recalcul ; jury de synthèse et ses listes.

#### Acteurs

RE (exécute) ; SJ (saisit les décisions du jury) ; RF (valide la publication) ; ENS (consultation).

#### Entrées et sorties

| Entrées | Sorties |
| --- | --- |
| Notes de TD (M5), notes rattachées (M6), règles (M2), situation de paiement (M4), décisions du jury, requêtes | Résultats, acquis, décisions, résultats publiés et retenus, listes du jury |

#### Processus

<!-- inclure: processus W-07, W-08, W-09 -->

Écrans : É-13, É-14, É-15, É-16, É-25.

### Module M8 — Éditions, statistiques et pilotage

#### Vocation et finalités

Produire tous les documents de la faculté sans dépendre d'un prestataire, les rendre vérifiables, et donner au Doyen une vue d'ensemble chiffrée.

#### Responsabilités fonctionnelles

- PV (par UE, récapitulatif, synthèse semestrielle et annuelle), relevés, profils académiques, listes.
- Référence unique et statut (provisoire ou définitif) imprimés sur chaque document, et vérification d'un document présenté.
- Statistiques (effectifs, résultats, paiements) et exports ; tableau de bord de pilotage.

#### Acteurs

GS, RE (exécutent) ; RF (pilotage) ; ENS (consultation de ses matières).

#### Entrées et sorties

| Entrées | Sorties |
| --- | --- |
| Résultats (M7), inscriptions et paiements (M4), identité des documents (M2) | Documents PDF et Excel, statistiques, tableau de bord |

#### Processus

Les éditions interviennent aux étapes de publication et de fin d'année des processus W-07 et W-09 (module M7). Le catalogue des éditions est au chapitre 9.

Écrans : É-17, É-18, É-26.

### Module M9 — Lecture automatique (phase 3)

#### Vocation et finalités

Deux extensions soumises à la décision de la FSEG (Q77, Q78), qui **s'ajoutent** aux autres modules sans rien en remplacer ; la lecture automatique est réalisée en phase 3, la préinscription hors ligne est suspendue :

- **préinscription hors ligne** (suspendue : la préinscription se fait en ligne sur le site de l'université, Q30) : saisir des dossiers sur un portable de la faculté dans un site éloigné sans réseau, remettre un récépissé avec un rendez-vous, synchroniser au retour, puis remettre les fiches avec matricule au rendez-vous ;
- **lecture automatique** des dossiers numériques, des en-têtes et des fiches de report : un mode supplémentaire des écrans de saisie, désactivé par défaut, dont les valeurs ne sont enregistrées qu'après confirmation par l'agent.

#### Acteurs

GS (hors ligne, dossiers) ; OSE (en-têtes) ; OSN (fiches de report) ; ADM (portables).

#### Processus

Le circuit hors ligne est décrit dans le processus W-02 (module M3), variante « 3 ter » ; la lecture automatique dans les variantes des processus W-02 et W-06. Cas d'utilisation : UC-21 et UC-22.

Écrans : É-28, É-29.
