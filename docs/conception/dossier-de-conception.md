# Dossier de conception — Application de gestion académique de la FSEG

> **Document vivant.** Ce fichier est la version de référence du dossier de conception. Il est mis à jour dans le même commit que le code qu'il décrit (voir `GUIDE-DEVELOPPEMENT.md`, « Documentation vivante »). Chaque modification est tracée dans `journal-des-modifications.md`. Les parties générées depuis le code se trouvent dans `generes/` (`pnpm docs:generer`). La version Word et PDF se produit avec `pnpm docs:dossier`, qui assemble le **dossier de conception détaillée en 14 livres** : ce document (livre 1), la modélisation UML et les fiches de cas d'utilisation et les workflows des modules (`uml/`, `parties/20-cas-utilisation.md`, `parties/25-workflows.md`, livre 2), le référentiel académique (`docs/referentiel/`), les règles et algorithmes (`regles-de-gestion.md`, `parties/30-algorithmes.md`), les 29 fiches d'écran avec leurs maquettes (`images/ecrans/`), les éditions (`parties/50-editions.md`), les données (`parties/60-integrite.md` et dictionnaire généré), l'API (`parties/70-api.md` et routes générées), les habilitations et la sécurité (`parties/85-securite.md`), le plan de tests, la reprise (`parties/90-reprise.md`), l'exploitation (`parties/95-exploitation.md`), le plan de développement et les annexes. Chaque partie se met à jour à la source.

## 0. Fiche du document

Ce dossier traduit le cahier d'analyse en une solution technique : architecture, technologies, modèle de données, règles de calcul, sécurité, interfaces et exploitation. Il sert de référence pour le développement (lot 3) et sera mis à jour au fil des décisions.

| Rubrique | Valeur |
| --- | --- |
| Projet | Application web de gestion académique de la FSEG – Université d'Ebolowa |
| Document | Dossier de conception (architecture et conception détaillée) |
| Référence | CENADI/DEL/FSEG/DC/2026-01 |
| Version | 0.102 – document vivant (dépôt GitHub) |
| Rédacteur | M. BOKENGUE Jeannot Constant – CENADI / DEL |

**Documents de référence**

| Réf. | Document |
| --- | --- |
| DR1 | Note de cadrage CENADI/DEL/FSEG/NC/2026-01, version 0.4 (périmètre, versions 1.0 et 1.1, planning) |
| DR2 | Cahier d'analyse CENADI/DEL/FSEG/CA/2026-01, version 0.23 (modules M1 à M9, fonctions F-01 à F-75, cas d'utilisation UC-01 à UC-22, règles RG-01 à RG-49, exigences ENF-01 à ENF-14, habilitations) ; il remplace le cahier des charges fonctionnel CDCF/2026-01 et la matrice des rôles MRH/2026-01 |
| DR3 | Liste des écrans et descriptions pour le maquettage CENADI/DEL/FSEG/ECR/2026-01 |
| DR4 | Plan d'audit technique CENADI/DEL/FSEG/PAT/2026-01 |
| DR5 | Rapport d'audit technique et de visite CENADI/DEL/FSEG/RAT/2026-01 (visite du 27/11/2026) |
| DR6 | Questionnaire consolidé CENADI/DEL/FSEG/QC/2026-01 (questions ouvertes) et registre des livrables CENADI/DEL/FSEG/REG/2026-01 |

**Analyse préalable** : toute l'analyse (exigences fonctionnelles et non fonctionnelles, acteurs et habilitations, modules, cas d'utilisation UC-01 à UC-22, processus W-00 à W-13, modèle du domaine, règles, risques, critères d'acceptation) est réunie dans le **cahier d'analyse** (CENADI/DEL/FSEG/CA/2026-01, norme ISO/IEC/IEEE 29148), produit par `pnpm docs:analyse` depuis `docs/analyse/`. Il remplace le cahier des charges fonctionnel et la matrice des rôles. Le présent dossier décrit la solution et y renvoie, comme un dossier de conception IEEE 1016 renvoie à sa spécification des exigences.

**Conformité à la norme IEEE 1016-2009** (description de la conception d'un logiciel) : le dossier couvre les points de vue de la norme comme suit.

| Point de vue IEEE 1016 | Où il est traité |
| --- | --- |
| Contexte | Livre 1, § 1 et § 3 ; cahier d'analyse (chapitres 2 à 6 et 8) |
| Composition | Livre 1, § 3 (modules) et § 4 (déploiement) |
| Logique | Livre 2, diagrammes de classes |
| Dépendances | Livre 1, § 3 ; Livre 8 (API) |
| Information | Livre 1, § 5 ; Livre 7 (contraintes et dictionnaire) |
| Patrons | Livre 1, § 1 (principes) et § 14 (décisions) |
| Interfaces | Livre 5 (écrans) ; Livre 8 (API) ; Livre 6 (éditions) |
| Structure | Livre 1, § 12 (organisation du code) |
| Interactions | Livre 2, diagrammes de séquence |
| Dynamique d'états | Cahier d'analyse, chapitre 12 (cycles de vie) ; Livre 1, § 7 |
| Algorithmes | Livre 4 (règles et algorithmes du moteur) |
| Ressources | Livre 1, § 4 (dimensionnement) ; Livre 12 (exploitation) |

La traçabilité des exigences vers la conception et les tests est donnée en annexe (Livre 15, matrice générée).

| Version | Date | Auteur | Objet |
| --- | --- | --- | --- |
| 0.93 | 24/12/2026 | Équipe de développement | Intégration continue renforcée : dépendances entre modules contrôlées, plancher de couverture de l'interface, travail sauté en échec, tests de l'API en parallèle (§ 12, DA-80) |
| 0.94 | 24/12/2026 | Équipe de développement | Parcours de bout en bout dans un vrai navigateur, choisis selon les écrans modifiés (§ 12, DA-81) |
| 0.95 | 24/12/2026 | Équipe de développement | Reçus au montant exact d'une tranche, de la totalité ou des frais médicaux (§ 6, RG-08, RG-52) ; changement de mot de passe réparé (É-01) |
| 0.101 | 24/12/2026 | Équipe de développement | Années antérieures reprises après l'année en cours : validation des acquis par PV, programmes d'un niveau (§ 8, § 10, DA-84) |
| 0.102 | 24/12/2026 | Équipe de développement | Verrouillage : un seul acquis actif par étudiant, année, matière ou UE (session normale et rattrapage) ; inscription refusée avant l'écriture sans règles en vigueur (§ 8) |
| 0.100 | 24/12/2026 | Équipe de développement | Reprise du passé par import : dettes d'un PV et arriérés d'années antérieures (§ 8, § 10, DA-83) |
| 0.99 | 24/12/2026 | Équipe de développement | Identité de l'établissement : une demande de correction du Doyen renvoie la version soumise en brouillon, que la scolarité corrige et soumet de nouveau (§ 5, § 11, RG-57, É-21) |
| 0.98 | 24/12/2026 | Équipe de développement | Entrée « Demandes de correction » du menu rendue à la scolarité, qui traite les demandes sur la maquette et l'établissement (§ 11, É-30) |
| 0.97 | 24/12/2026 | Équipe de développement | Import des étudiants : statut de l'inscription (nouveau, redoublant, passage conditionnel) et refus d'une année sans règles (§ 10) |
| 0.96 | 24/12/2026 | Équipe de développement | Statut et numéro imprimés sur chaque document édité, PDF et Excel (§ 9, § 10, DA-82) |
| 0.92 | 23/12/2026 | Équipe de développement | Menu latéral allégé : les écrans en lecture seule ne s'affichent que pour les rôles qui en ont l'usage (`menu_lecture` de `habilitations.yaml`, DA-79) |
| 0.91 | 23/12/2026 | Équipe de développement | Requête fondée qui corrige la note et relance le calcul, date limite des requêtes avant verrouillage ; PV semestriel, PV annuel et PV récapitulatif du cycle, zone Observations ; jury de synthèse et listes signées (initiale, additive, rectificative), éléments de délibération signés (DA-75) ; portées semestre et crédits annuels par formation, statistiques des crédits (DA-76) ; feuilles Excel du paramétrage restantes ; acquis historiques, liste des parcours (DA-78), pièce jointe du moratoire, contrôle des textes en dur |
| 0.90 | 23/12/2026 | Équipe de développement | En-tête des documents : logos empilés au centre, université en haut et faculté en dessous (§ 10, partie 50, É-21) |
| 0.89 | 23/12/2026 | Équipe de développement | Écrans de fin de session sur É-13 (verrouiller, rouvrir, délibérer, publication en deux étapes, DA-69), séance du jury É-15 (DA-70), requêtes É-16, « à qui le tour » du circuit des examens sur É-02 (DA-72) |
| 0.88 | 23/12/2026 | Équipe de développement | Publication en deux étapes : demande motivée du responsable des examens (F-40 E), publication ou refus motivé du responsable de la faculté (F-40 V), aperçu des retenues (DA-63) |
| 0.87 | 23/12/2026 | Équipe de développement | PV par formation (`PV_RECAPITULATIF`) : moyennes des UE et du semestre, crédits et décision du moteur ; refusé s'il est incomplet (RG-63) ; droits F-41 |
| 0.86 | 23/12/2026 | Équipe de développement | Feuille de présence au nouveau format : par matière et, au choix, par formation ; signature à la remise et observations ; rattrapage : admis autorisés seulement |
| 0.85 | 23/12/2026 | Équipe de développement | Notifications dans l'application pour le circuit OSE / OSN / RE (validation des en-têtes ou des notes, renvoi en saisie, levée d'anonymat), destinataire par compte ou par droit F-xx, cloche dans l'en-tête (DA-66) |
| 0.84 | 23/12/2026 | Équipe de développement | Fiche étudiant : onglet « Notes et résultats » servi par `GET /etudiants/{id}/resultats` (dernière exécution du calcul, notes de TD et d'examen après levée d'anonymat, résultats retenus signalés et servis avec F-62) ; historique des blocages (F-69) et des corrections d'identité (F-65) (DA-68) |
| 0.83 | 23/12/2026 | Équipe de développement | Requêtes des étudiants (É-16) : enregistrement sur session publiée avant la date limite (F-37), suivi (F-39), traitement motivé « Fondée » ou « Non fondée » avec version et journal (F-38) ; numéro `REQ-AAAA-NNNN` ; écriture de la note et recalcul d'une requête fondée non encore branchés |
| 0.82 | 23/12/2026 | Équipe de développement | Rôles choisis de l'Agent CISI ; en équipe réduite, un cumul incompatible reste sans effet jusqu'à la validation expresse du Doyen, avec motif obligatoire, ou son refus motivé (RG-50, DA-64) ; colonne `affectation_role.motif_validation`, route `…/refuser`. |
| 0.81 | 23/12/2026 | Équipe de développement | Publication d'une session calculée (F-40 V) avec création des retenues dans la même transaction (RG-30, RG-29, RG-61) ; circuit en une seule étape, au droit qui valide (DA-63) ; verrouillage non livré (RG-26) |
| 0.80 | 23/12/2026 | Équipe de développement | Mode de calcul de la note finale choisi par session (RG-65) : pondéré (maquette) ou moyenne simple, changement motivé avec recalcul jusqu'à la publication, affichage sur les écrans de traitement des notes (DA-62) |
| 0.79 | 23/12/2026 | Équipe de développement | PV des notes : refus motivé tant que les notes, la levée de l'anonymat ou le calcul manquent (RG-63, 409 `PV_INCOMPLET`) ; PV des notes de TD par matière, UE ou formation (RG-64) ; PV tirés par RE, GS, SJ et RF (F-41) ; zone « Observations » |
| 0.78 | 23/12/2026 | Équipe de développement | Demande de moratoire (RG-61, provisoire) : référence automatique `<sigle>-MOR-AAAA-NNNN`, pièces cochées dans une liste paramétrée par la scolarité (F-80), montant à atteindre, échéance et session couverte ; validation ou refus motivés par le responsable de la faculté, jamais par l'auteur ; seuil de levée des retenues tiré du montant de la demande |
| 0.77 | 23/12/2026 | Équipe de développement | Circuit de validation des saisies d'examen : émargés avant les en-têtes (RG-59), écarts en alertes (RG-56), renvoi par opérateur et levée d'anonymat motivée conservée sur l'épreuve (RG-60, DA-56) |
| 0.76 | 23/12/2026 | Équipe de développement | Fiche étudiant en grande fenêtre (DA-55) : onglets Moratoires, Requêtes, Documents édités et Autorisations à composer, « Précédent » et « Suivant », ouverture depuis É-07, É-14 et É-25 ; routes `GET /etudiants/{id}/requetes`, `GET /moratoires?etudiant=`, `GET /editions?etudiant=` |
| 0.75 | 22/12/2026 | Équipe de développement | Interface des retours du 18/12/2026 : nombre de présents et feuille de présence (É-10), colonne « Anonymat » et levée par matière depuis le tableau (É-12), écran des demandes de correction et dépôt depuis les écrans de saisie (É-30) |
| 0.74 | 22/12/2026 | PapsonBoyRaphael | Cohérence des effectifs d'une épreuve (RG-58, provisoire) : inscrits, solvables, présents, copies et en-têtes rattachés comparés sur É-10 et É-12 ; alertes sans nouveau blocage ; étudiant proposé pour une copie sans en-tête, arbitrage du responsable des examens à partir de deux ; saisie du nombre de présents à l'écran |
| 0.73 | 22/12/2026 | PapsonBoyRaphael | Image de l'API : l'outil de migration installé par npm reprend toutes les versions imposées de `pnpm-workspace.yaml` (mysql2 vulnérable relevé par l'analyse Trivy sur main) |
| 0.72 | 22/12/2026 | PapsonBoyRaphael | Périmètre de l'enseignant sur les étudiants tiré du programme de l'inscription (ses matières, dettes comprises, dispensés exclus) et non plus de la formation (É-06 critère 3) |
| 0.71 | 18/12/2026 | L. JOEL | Demandes de correction des en-têtes, des notes d'examen et de TD, de la maquette et de l'identité de l'établissement, décision du chef de produit du 18/12/2026 (RG-57, É-30, F-77) |
| 0.70 | 18/12/2026 | L. JOEL | Feuille de présence d’une épreuve au centre des éditions (décision du chef de produit du 18/12/2026) |
| 0.69 | 18/12/2026 | L. JOEL | Nombre de présents comparé aux copies, écart bloquant à la fin de saisie des en-têtes et au contrôle (RG-56) ; libellés des profils OSE et OSN |
| 0.68 | 18/12/2026 | L. JOEL | Levée d’anonymat par matière (décision du chef de produit) |
| 0.67 | 18/12/2026 | L. JOEL | Routes rattachées à leur fonction (F-76 sessions), vérification du journal restreinte, pointages en quatre yeux (audit des accès) |
| 0.66 | 18/12/2026 | L. JOEL | Erreurs de l'API normalisées : catégorie et « réessayable », erreurs techniques de la base (409 `CONFLIT_CONCURRENT`, `REFERENCE_INVALIDE`, 503 `SERVICE_INDISPONIBLE`), champ public des doublons (§ 3.5, § 12, partie 70) |
| 0.65 | 18/12/2026 | L. JOEL | Éditions : périmètre de l’enseignant, liste des paiements lue au droit F-14, types d’une phase non livrée refusés |
| 0.64 | 18/12/2026 | L. JOEL | Règle des quatre yeux pour toute validation : liste quatre_yeux de habilitations.yaml, auteur refusé par route (partie 86), GS + RF sous condition |
| 0.63 | 18/12/2026 | L. JOEL | Attribution des profils : ni à soi-même, cumul avec ADM soumis à la validation de RF, périmètre par affectation refusé (audit des accès) |
| 0.62 | 12/12/2026 | L. JOEL | Image de l'API : mises à jour de sécurité, sans npm à l'exécution (analyse Trivy) |
| 0.61 | 12/12/2026 | L. JOEL | Suites de la revue de la demande #3 : adresse réelle derrière Nginx, journal de l'import, compteur d'échecs, version obligatoire (moratoires, secours) |
| 0.60 | 12/12/2026 | L. JOEL | Image Docker de l'API et Compose de l'application (R-03 en partie) |
| 0.59 | 12/12/2026 | L. JOEL | Reprises, dettes et acquis historiques (I1-12) |
| 0.58 | 12/12/2026 | L. JOEL | Paramétrage par modèle Excel (I1-13) |
| 0.57 | 12/12/2026 | L. JOEL | Listes du référentiel (cycles, niveaux, filières, spécialités) |
| 0.56 | 12/12/2026 | L. JOEL | Droit de l'export des autorisations (F-15 L) et attente du verrou du journal d'audit |
| 0.55 | 12/12/2026 | L. JOEL | Cartes du tableau de bord (I1-11, I2-10) |
| 0.54 | 12/12/2026 | L. JOEL | Éditions de la session (NOTES_TD, LISTE_ANONYMATS, LISTE_NOTES_ANONYMAT) et aperçu rendu de l'en-tête (I2-09, I1-05) |
| 0.53 | 12/12/2026 | L. JOEL | Calcul de la session, résultats et PV de notes par matière (I2-07, I2-08) |
| 0.52 | 12/12/2026 | L. JOEL | Notes de TD et import NOTES_TD (I2-03) |
| 0.51 | 12/12/2026 | L. JOEL | Moteur d'édition PDF, file des tâches différées et listes (I1-10) ; pied de page selon les éléments positionnés de l'établissement |
| 0.50 | 12/12/2026 | L. JOEL | Sessions, en-têtes de copies, saisie par anonymat et levée d'anonymat (I2-02, I2-04 à I2-06) |
| 0.49 | 12/12/2026 | L. JOEL | Inscription annuelle, reçus et situation financière (I1-09) |
| 0.48 | 12/12/2026 | L. JOEL | Comptes, profils et identité de l'établissement (I1-04, I1-05) |
| 0.47 | 12/12/2026 | L. JOEL | Paramétrage de l'année (I1-06, I1-06b) : années (validation, clôture, duplication), formations, UE et matières avec contraintes C4, C5, C7, validation de la maquette, jeux de règles en circuit brouillon, soumission, validation, simulateur, enseignants et affectations aux matières avec un seul responsable validé par matière (C18) (§ 5, § 8, § 14 DA-33 ; partie 60) |
| 0.1 | 18/11/2026 | J. C. BOKENGUE | Création du document |
| 0.2 | 23/11/2026 | J. C. BOKENGUE | Redoublants, acquis et dettes (Q16 à Q21) ; profils présentés comme propositions (H7) ; passage en document vivant dans le dépôt |
| 0.3 | 01/12/2026 | J. C. BOKENGUE | Pièces fournies par la FSEG (maquettes 2025-2026, PV, fiches de délibération, registre et reçu de préinscription) : pondération par matière, délibération par bandes, tranches statistiques. Reçu bancaire parmi les pièces de préinscription (RG-37) ; questionnaire complémentaire QV/2026-02 (Q35 à Q52). Suites de la visite du 27/11/2026 (rapport CENADI/DEL/FSEG/RAT/2026-01) : préinscription dans le périmètre, spécialités, crédits par matière et validation par UE, codification littérale, statistiques par tranches, moratoire et rétention des résultats, double contrôle des anonymats ; constats sur le serveur |
| 0.4 | 01/12/2026 | J. C. BOKENGUE | Dossier de conception détaillée en 13 livres, assemblé depuis les sources du dépôt (référentiel, règles, écrans, éditions, données, API, habilitations, tests, reprise, exploitation) |
| 0.5 | 02/12/2026 | J. C. BOKENGUE | Saisie des en-têtes de copies (RG-39 : non-autorisés et matricules inconnus enregistrés) ; charte graphique tirée du logo de l'université ; application bilingue français / anglais (DA-16, Q59 à Q61) ; affectation des enseignants aux matières (RG-40, DA-17) ; en-tête « français · logo · anglais » saisi dans une langue et traduit automatiquement (RG-41, DA-18) |
| 0.6 | 02/12/2026 | J. C. BOKENGUE | Prise en compte du retour de la FSEG au questionnaire de validation (02/12/2026) : statuts V / NV / absent, délibération après rattrapage seulement, mention « (R) » = rattrapage, matières reprises dans l'année en cours, ex aequo par ordre alphabétique, anonymats au composteur, commission de contrôle ; demandes nouvelles : blocage des matricules (RG-43), arriérés (RG-42), paiements par niveau, classement croissant |
| 0.7 | 02/12/2026 | J. C. BOKENGUE | Livre 2 « Modélisation UML » (17 diagrammes : cas d'utilisation, classes, séquences, états, activités) tenu en sources texte ; insertion automatique des maquettes d'écrans et des images déposées dans `images/` |
| 0.8 | 02/12/2026 | J. C. BOKENGUE | Revue d'ensemble : documents de référence alignés (cahier des charges v0.2, note de cadrage v0.4, matrice v0.2) ; contradictions corrigées (É-10, É-15, matières dues) ; versions 1.0 et 1.1 ; deux opérateurs de saisie (DA-19) ; export unique par `pnpm docs:dossier` ; liste des étudiants préinscrits (É-23) |
| 0.9 | 03/12/2026 | J. C. BOKENGUE | Éditions : un PV des notes par matière signé par l'enseignant responsable, PV semestriel avec pourcentage de crédits, PV annuel portant la décision, PV récapitulatif du cycle, documents du jury de synthèse et listes additives (RG-44), noir sur blanc, pied de page paramétré ; maquettes Stitch intégrées (45 vues) ; tableau de bord de pilotage du Doyen (É-26, F-70) ; matrice de traçabilité générée ; journal d'audit chaîné (DA-20) ; analyse des menaces et protection des données personnelles (loi n° 2024/017) ; fiches de cas d'utilisation ; procédures d'incident ; fiches détaillées des décisions ; correspondance avec IEEE 1016 |
| 0.10 | 04/12/2026 | J. C. BOKENGUE | Workflows des modules (Livre 2) : vue d'ensemble de l'année et treize workflows (paramétrage, préinscription, inscription et paiements, programmes, notes de TD, session d'examen, délibération et publication, requêtes, fin d'année et jury de synthèse, identité et blocages, comptes, clôture de l'année, reprise), chacun avec son diagramme en couloirs ou ses renvois, et le tableau étape, profil, écran, fonction, état, condition bloquante ; diagrammes de cas d'utilisation refaits : connexion et session, puis un diagramme par profil (douze diagrammes) |
| 0.11 | 04/12/2026 | J. C. BOKENGUE | Base de données PostgreSQL installée sur le serveur, hors conteneur (DA-21) ; légende des droits E, V, L ; référentiel du Livre 3 présenté comme exemple ; charte du système de design Stitch ; paramétrage par modèle Excel (É-27, F-71, RG-45) ; vues Stitch manquantes (comptes, enseignants, saisie de secours, paramétrage, menu latéral) ; dictionnaire des données en tables, colonnes, clés primaires et étrangères, avec un diagramme entité-association par domaine ; introduction illustrée aux règles de calcul (Livre 4, section 0) |
| 0.46 | 12/12/2026 | L. JOEL | Moteur de calcul (I2-01) : session normale et rattrapage, notes finales, validation par UE avec compensation, décisions du jury, grille de notation et moyenne pondérée sur 4, classement, statistiques par tranches, programme, empreinte des entrées (§ 6 ; règles de gestion § 3 ; partie 30) |
| 0.45 | 11/12/2026 | L. JOEL | Référentiel étudiants (É-06, I1-08) : recherche sans accents (extension `unaccent`), fiche selon les droits, coordonnées, saisie de secours et sa validation (§ 5) ; exigences de l'intégration continue (§ 12) |
| 0.44 | 11/12/2026 | L. JOEL | Import des étudiants de reprise (É-05, I1-07) : lecture .xlsx et .csv, reconnaissance des en-têtes (registre de préinscription et modèle d'inscription v1.3), correspondance mémorisée, exécution en une transaction après une nouvelle analyse, identité jamais modifiée par un import (§ 10) ; stockage des fichiers (`CHEMIN_STOCKAGE`) |
| 0.43 | 11/12/2026 | L. JOEL | Autorisations à composer (É-08, RG-08, RG-09, RG-24, RG-29, RG-52 dans le moteur de calcul) et moratoires (É-25) : saisie, validation, refus, annulation ; `moratoire` : statut REFUSE, motif, auteur et date du changement de statut, version, une décision par étudiant (§ 5) ; `GET /annees` |
| 0.42 | 11/12/2026 | L. JOEL | Accès (I1-01 à I1-03) : connexion, sessions en base et cookie strict, blocage, changement de mot de passe, garde global des habilitations, contrôle de l'origine des écritures (§ 9, DA-29) ; `utilisateur.nom` et `prenoms`, table `session_connexion` (§ 5) ; service du journal d'audit chaîné et consultation (partie 60, C17) ; libellés anglais des profils |
| 0.41 | 11/12/2026 | L. JOEL | Socle de l'API : configuration validée au démarrage, contexte de requête et corrélation, format uniforme des erreurs traduites, validation par les schémas Zod partagés, journaux techniques détaillés avec masquage selon l'environnement (§ 9, partie 96, DA-27), en-têtes de sécurité, point de santé, décorateurs d'accès des routes (§ 12, DA-28) |
| 0.40 | 11/12/2026 | L. JOEL | Socle du serveur (I0-01 côté serveur, I0-02, I0-03) : API NestJS 12 en modules ES (DA-30), moteur de calcul et contrats partagés, Prisma 7 et noms physiques des tables (§ 5, DA-25), première migration avec les contraintes C1, C9 et C10 (partie 60), `Cycle.actif`, jeu de données de développement `pnpm db:seed` (§ 12), jeu de règles par défaut validé par `JeuReglesSchema` (§ 6), hachage argon2id (§ 14, DA-26), tranches statistiques confirmées ; scripts et seuils de couverture conformes au contrat de l'intégration continue (§ 12) |
| 0.39 | 11/12/2026 | Équipe de développement | Intégration continue et livraison en place (tâches I0-04 et I0-06) : dépôt GitHub et GitHub Actions, chaîne compatible Gitea Actions sans modification (DA-24) ; base PostgreSQL jetable configurée par le même SQL que les postes ; paquet de livraison sur étiquette ; § 2, § 4, § 12 (12.1 à 12.4) et procédure P4 mis à jour |
| 0.38 | 10/12/2026 | J. C. BOKENGUE | Enseignants et affectations en phase 1 (tâche I1-06b élargie à la fiche enseignant, I3-07 réduite aux salles et effectifs) ; enseignant responsable dans le cartouche du PV des notes par matière et dans l'en-tête de la liste des notes de TD |
| 0.37 | 10/12/2026 | J. C. BOKENGUE | RG-53 : impression de la liste en fin de saisie (état `SAISIE_TERMINEE` après génération du PDF, réimpressions journalisées) ; critères ajoutés à É-09, É-10, É-11 ; livrable de la phase 1 : PV des notes par matière |
| 0.36 | 10/12/2026 | J. C. BOKENGUE | Maquettes des écrans mises à jour (nouvel export du 10/12/2026 : 60 écrans, menu latéral commun refait) ; 21 écrans illustrés pour la première fois (années, matière, salles, enseignant, comptes, moratoires, parcours par niveau, préinscrits, pilotage, paramétrage Excel, lecture automatique, guichet mobile) ; composants communs V00 et V45 ajoutés ; maquettes des éditions inchangées |
| 0.35 | 10/12/2026 | J. C. BOKENGUE | Alignement sur la note de présentation des phases (validée) : versions 1.0 et 1.1 remplacées par les phases 1 à 3 et les évolutions ultérieures (parties 15, 50, 70, 82 ; écrans É-03, É-10, É-11, É-21, É-23 ; habilitations ; RG-33, RG-41, RG-48, RG-49) ; production sur un PC de la faculté pendant les phases 1 et 2, serveur dédié proposé après la mise en production ; Q22-bis close (grille appliquée telle quelle) |
| 0.34 | 08/12/2026 | J. C. BOKENGUE | Lecture automatique (OCR et écriture manuscrite) des en-têtes de copies et des fiches de report reportée en phase 3 : saisie manuelle dans le POC et en phase 2 (82-B, É-10, É-11, É-29, RG-49) |
| 0.33 | 08/12/2026 | J. C. BOKENGUE | Maquette É-29 V58 « Lecture des fiches de report » (épreuve ECO1101, image de la fiche et valeurs lues avec vignette, confiance et contrôle) |
| 0.32 | 08/12/2026 | J. C. BOKENGUE | Reprise candidature par candidature ; connecteur de l'API de l'université préparé sur simulateur (82-C.3 : interface `SourceCandidatures`, correspondance des champs paramétrable, activation par paramètre) ; R-06 ; É-23 |
| 0.31 | 08/12/2026 | J. C. BOKENGUE | RG-08, RG-09, RG-52 : frais de préinscription (nouveau) ou frais médicaux (ancien) exigés pour composer, en plus des droits universitaires, sauf moratoire ; modèle Excel d'inscription v1.3 (colonnes PRÉINSC. / F. MÉD., Reçu PI / FM, MORATOIRE) |
| 0.30 | 08/12/2026 | J. C. BOKENGUE | En-tête des documents selon le modèle des documents de préinscription de la FSEG : logos de l'université et de la faculté côte à côte, ligne de coordonnées, sans ligne du ministère (`Etablissement.coordonneesEntete`, É-21) ; maquettes des éditions régénérées ; RG-52 précisée |
| 0.29 | 08/12/2026 | J. C. BOKENGUE | Lecture de la fiche de préinscription de l'université (82-B.5) : couche texte du PDF et code QR, sans OCR, numéro de dossier UEB-AAAA-NNNNNN en `referenceExterne`, contrôles, champs repris et non repris ; RG-33, RG-52 (montants à clarifier) ; É-23 |
| 0.28 | 08/12/2026 | J. C. BOKENGUE | G1 : format du document observé corrigé (portrait) ; renvoi au cahier d'analyse v0.19 |
| 0.27 | 08/12/2026 | J. C. BOKENGUE | Relevé de notes (G10) : griffes en haut (service des diplômes à gauche, affaires académiques à droite), seule signature du Doyen en bas ; maquette régénérée |
| 0.26 | 08/12/2026 | J. C. BOKENGUE | Grille de notation (RG-27, algorithme A3 bis, paramètre `grilleNotation`, `Resultat.points`, `mention`, `mgp`) ; éditions : cote et mention sur le PV des notes, cote sur les PV semestriel, annuel et du cycle, cotes, points, moyenne pondérée sur 4, mention bilingue et rappel de la grille sur le relevé ; maquettes régénérées |
| 0.25 | 08/12/2026 | J. C. BOKENGUE | Frais médicaux (RG-52 ; `Paiement.nature`, `Inscription.fraisMedicaux`, paramètres `fraisPreinscription` et `fraisMedicaux` ; É-07) ; RG-37b : relevés de la banque sur demande et rapprochement ; canal FICHE_NUMERIQUE (fichier téléchargé depuis le site, sans numérisation) ; RG-31 : anonymat tamponné juste après l'épreuve |
| 0.24 | 08/12/2026 | J. C. BOKENGUE | Préinscription : fiche numérisée et lue (canal FICHE_NUMERISEE, version 1.0), réception par l'API de l'université (canal API_UNIVERSITE, partie 82-C, `DossierPreinscription.referenceExterne`) ; RG-33, RG-37b (vérification manuelle, aucune transmission de la banque), RG-49 ; incrément R-06 |
| 0.23 | 07/12/2026 | J. C. BOKENGUE | Reçoit du cahier d'analyse restructuré la matrice de compatibilité des profils et le mode « équipe réduite » (§ 9, partie 86) ; renvois au cahier mis à jour |
| 0.22 | 07/12/2026 | J. C. BOKENGUE | Réponses de la FSEG du 06/12/2026 : règles RG-08, RG-09, RG-29, RG-31, RG-33 à RG-35, RG-37b, RG-38 mises à jour, RG-50 (équipe réduite) et RG-51 (fichier de notes de TD) ajoutées, barème des lettres proposé ; schéma : dossier IMPORTE et EN_COMMISSION, pièces fondamentales, certification et code QR des reçus ; habilitations : mode de séparation et profil « Agent CISI » ; éditions : relevé (visas et signature du Doyen), profil académique par UE (G10 bis) ; spécialité SEG et matricules des maquettes ; préinscription hors ligne suspendue |
| 0.21 | 07/12/2026 | J. C. BOKENGUE | Éditions (décisions de la FSEG du 07/12/2026) : nouvel en-tête (ministère, BP, deux logos superposés possibles : `Etablissement.logoCentreSecondChemin`) ; G1 en portrait sans signature ni date ; G2 avec la moyenne du semestre ; G2 et G3 signés par les membres du jury seuls ; G10 avec la session (N ou R) et la date de chaque note ; listes de contrôle inchangées hors en-tête ; maquettes des éditions régénérées |
| 0.20 | 05/12/2026 | J. C. BOKENGUE | Approfondissements : architecture applicative (§ 3.1 à 3.10 : composants UML, anatomie des modules et dépendances, traitement d'une écriture, transactions et verrous, catalogue des erreurs, interface web, langues, éditions PDF, tâches différées, fichiers et configuration) ; cycle de vie des sessions (§ 7.1 à 7.4 : gardes et effets de chaque transition, normale et rattrapage, recalcul après requête, données modifiables par état) ; moteur de calcul (A9 rattrapage, A10 comparaison d'exécutions, A11 quinze cas limites) ; huit diagrammes de séquence et deux d'états supplémentaires ; qualité et intégration continue (§ 12.1 à 12.5 : normes, seuils de tests, chaîne d'intégration, livraison, définition de terminé) ; exploitation (P9 surveillance, P10 performances, P11 reprise après sinistre) ; schéma : `TacheDifferee`, `DocumentEdite.remplaceParId` ; API : `/taches/{id}`, `/sante`, `/sessions/{id}/renvoyer-saisie` |
| 0.19 | 05/12/2026 | J. C. BOKENGUE | § 4 : diagramme de déploiement UML (nœuds, environnements d'exécution, artefacts, protocoles, éléments de la version 1.1) et schéma des environnements et du chemin de livraison |
| 0.18 | 05/12/2026 | J. C. BOKENGUE | Références alignées sur le cahier d'analyse CA/2026-01 (DR2), qui remplace le cahier des charges et la matrice des rôles |
| 0.17 | 04/12/2026 | J. C. BOKENGUE | Analyse sortie du dossier vers le cahier d'analyse (CA/2026-01), qui remplace le cahier des charges et la matrice des rôles : cas d'utilisation, fiches UC, processus W-00 à W-13, états et activités déplacés dans `docs/analyse/` ; Livre 2 recentré sur la modélisation de conception (classes, séquences) ; plan de recette appuyé sur les 22 fiches UC |
| 0.16 | 04/12/2026 | J. C. BOKENGUE | Nouveau logo de la FSEG : page de garde, identité visuelle (usage, pastille blanche, tailles minimales), écran de connexion, descriptions Stitch |
| 0.15 | 04/12/2026 | J. C. BOKENGUE | Toutes les opérations CRUD (créer, consulter, modifier, supprimer) en fenêtres modales, avec le tableau des fenêtres par écran (gabarit, règle 9 ; É-04, É-06, É-16, É-20, É-23, É-24) ; lecture automatique réaffirmée comme mode supplémentaire, désactivé par défaut, la saisie manuelle restant inchangée (Livre 13 B, RG-49, É-10, É-11, É-29, DA-23) |
| 0.14 | 04/12/2026 | J. C. BOKENGUE | Lecture des en-têtes de copies adaptée aux cahiers achetés et au composteur : plus d'en-tête à cases ; matricule lu par liste fermée des inscrits de l'épreuve, nom comme second indice, trois candidats proposés en cas de doute, gabarit du modèle de cahier ; fiche de report pré-imprimée à partir de la plage de numéros de l'épreuve (Livre 13 B.4, É-29, G11, Q78) |
| 0.13 | 04/12/2026 | J. C. BOKENGUE | Création, modification et suppression dans des fenêtres modales (gabarit, règle 9 ; É-06, É-19, É-20) ; préinscription hors ligne : rendez-vous de retrait sur le récépissé, paquet de retour des fiches avec matricule et liste de remise, remise enregistrée (RG-48, É-28, Livre 13) |
| 0.12 | 04/12/2026 | J. C. BOKENGUE | Cycle de vie des comptes : activer, désactiver, supprimer (RG-46) ; redoublants et dettes gérés niveau par niveau (RG-47, É-22) ; nouveau Livre 13 : préinscription hors ligne par application web progressive (DA-22, RG-48, É-28) et lecture automatique OCR et manuscrite des dossiers, en-têtes et fiches de report (DA-23, RG-49, É-29, édition G11) ; Livres 14 et 15 renumérotés |

## 1. Principes d'architecture

La conception repose sur sept principes, chacun dérivé d'une exigence du cahier d'analyse ou d'une contrainte du terrain.

| N° | Principe | Pourquoi | Exigence liée |
| --- | --- | --- | --- |
| P1 | **Monolithe modulaire** : une seule application, découpée en modules métier aux frontières nettes | Une petite équipe, un seul serveur : des microservices ajouteraient de la complexité sans bénéfice | ENF-11 |
| P2 | **Règles en données, pas en code** : barèmes, pondérations, seuils, arrondis et règles de passage sont des paramètres versionnés par année | Les réponses de la FSEG changent un réglage, pas le programme ; c'est ce qui manque à l'outil actuel | F-05, ENF-11 |
| P3 | **Calcul pur et rejouable** : les résultats sont recalculés à partir des notes et des règles, jamais saisis à la main | Un même semestre recalculé donne toujours le même PV ; la recette compare avec des résultats réels | RG-01 à RG-17, CA-01 |
| P4 | **Rien ne s'efface** : notes, paiements et décisions sont historisés ; une correction crée une nouvelle version motivée | Traçabilité et défense en cas de requête ou de contestation | ENF-03, ENF-04, F-54 |
| P5 | **Sécurité par rôle côté serveur** : chaque appel est vérifié contre la matrice des habilitations, y compris les incompatibilités | L'interface peut masquer un bouton, seul le serveur protège réellement | ENF-01, ENF-02, DR3 |
| P6 | **Local d'abord** : tout fonctionne sur le réseau local, sans dépendance à Internet ni à un service en ligne | Connexion Starlink, coupures possibles | ENF-05 |
| P7 | **Indépendance** : technologies libres et répandues, code et documentation remis à l'administration | Mettre fin à la dépendance envers un prestataire | ENF-10 |
| P8 | **Bilingue par construction** : aucun texte d'interface, de message ou d'édition n'est écrit dans le code ; tout passe par des catalogues français et anglais, et chaque utilisateur choisit sa langue | Le Cameroun est officiellement bilingue ; l'université accueille des étudiants et des enseignants anglophones ; l'en-tête des documents est déjà bilingue. Ajouter l'anglais après coup obligerait à reprendre chaque écran | ENF-08, DA-16 |

## 2. Choix technologiques

La pile proposée est entièrement libre, en TypeScript de bout en bout, et tient sur un seul serveur Linux. Ces choix sont des propositions de la DEL ; chacun est consigné dans le registre des décisions (section 14).

| Couche | Choix proposé | Justification | Alternative écartée |
| --- | --- | --- | --- |
| Système du serveur | Ubuntu Server 24.04 LTS | Support long, documentation abondante, pilotes larges | Rocky Linux 9, si la DEL standardise sur la famille Red Hat |
| Base de données | PostgreSQL 16 ou plus récent | Transactions fiables, contraintes d'intégrité, déclencheurs pour le journal, sauvegarde simple | MySQL : contraintes et déclencheurs moins riches |
| Serveur d'application | Node.js LTS + NestJS (TypeScript) | Structure en modules imposée par le cadre, injection de dépendances, validation des entrées ; même langage que l'interface | Django (Python) : excellent, mais deux langages à maintenir |
| Accès aux données | Prisma (schéma, migrations, requêtes typées) | Schéma lisible, migrations versionnées, erreurs détectées à la compilation | TypeORM : moins strict |
| Interface | React + TypeScript, construit avec Vite | Très répandu, nombreux développeurs disponibles au Cameroun | Angular : plus lourd pour une petite équipe |
| Composants d'interface | Mantine (formulaires, tableaux, notifications) + TanStack Table et TanStack Query | Grilles de saisie rapides, filtres, pagination, cache des données | Material UI : esthétique plus imposée |
| Calcul décimal | decimal.js côté serveur, type NUMERIC en base | Évite les erreurs d'arrondi des nombres à virgule flottante sur les moyennes | Calcul en flottants : risque d'écart de 0,01 sur un PV |
| Éditions PDF | Gabarits HTML + Chromium sans interface (Playwright) | Reproduit fidèlement les modèles officiels, en-têtes et tableaux ; gabarits modifiables sans développeur spécialisé | pdfmake : mise en page plus difficile à ajuster |
| Import et export Excel | ExcelJS | Lecture et écriture des fichiers .xlsx, sans Microsoft Office | Conversion CSV seule : perd la mise en forme |
| Serveur web | Nginx en frontal (HTTPS, fichiers statiques, limites de taille) | Éprouvé, léger | Apache |
| Base de données | PostgreSQL 16 **installé directement sur le système du serveur** (paquets officiels PGDG, service systemd), hors de tout conteneur (DA-21) | Données sur les disques en miroir du serveur, sans dépendre du moteur de conteneurs ; réglages, sauvegardes (pg_dump, archivage des journaux de transactions) et montées de version (pg_upgrade) avec les outils standard de PostgreSQL, connus des administrateurs | Base dans un conteneur : volume Docker à protéger, arrêt de la base si le moteur Docker s'arrête ou se met à jour |
| Déploiement de l'application | Docker Compose pour l'application seule : API (avec Chromium pour les PDF), interface web derrière Nginx, traduction locale | Installation reproductible, mise à jour et retour arrière en une commande, sans toucher à la base | Services systemd installés à la main |
| Code source et intégration continue | GitHub (dépôt de l'équipe) + GitHub Actions ; chaîne écrite pour tourner aussi sous Gitea Actions (act_runner) sans modification (DA-24) | Disponible dès le démarrage, sans serveur à installer ; tests automatiques à chaque demande de fusion ; bascule vers une forge de l'administration possible à tout moment | Gitea + act_runner hébergés par la DEL dès le départ : serveur et runner à installer avant le premier commit ; reste la cible si l'administration l'exige (ENF-10) |

**Technologies examinées et non retenues pour la version 1.0** : cache Redis (inutile à l'échelle d'une faculté : le cache en mémoire de l'API suffit pour le tableau de bord) ; file de tâches BullMQ (les éditions longues passent par une file en base) ; serveur d'identité Keycloak (comptes locaux suffisants, sans annuaire de l'université à raccorder) ; application hors ligne (le réseau local est la condition d'usage) ; déploiements progressifs sans interruption (les mises à jour se font hors des périodes sensibles, P4). Chacune pourra être réexaminée si l'application est étendue à d'autres facultés.

## 3. Architecture logique

L'application est un monolithe modulaire en quatre couches ; chaque requête traverse le contrôle d'habilitation avant d'atteindre un module métier, et seul le moteur de calcul produit des résultats.

```mermaid
flowchart TB
  UI["Interface web React<br/>navigateur des postes"]
  subgraph API["Serveur d'application NestJS"]
    direction TB
    GATE["Authentification + contrôle d'habilitation<br/>matrice des rôles et incompatibilités"]
    subgraph MOD["Modules métier"]
      PAR["Paramétrage académique"]
      ETU["Référentiel étudiants"]
      INS["Inscriptions et paiements"]
      EVA["Évaluations : TD, anonymats, examens"]
      DEL["Délibérations et requêtes"]
      EDI["Éditions et statistiques"]
      IMP["Imports et exports"]
      ADM["Comptes et rôles"]
    end
    CALC["Moteur de calcul<br/>fonctions pures, règles versionnées"]
    AUDIT["Journal d'audit"]
  end
  DB[("PostgreSQL")]
  PDF["Chromium sans interface<br/>génération PDF"]
  FS[("Stockage fichiers<br/>imports, PDF archivés")]
  UI -->|HTTPS, API REST| GATE
  GATE --> MOD
  EVA --> CALC
  DEL --> CALC
  EDI --> CALC
  MOD --> AUDIT
  MOD --> DB
  AUDIT --> DB
  EDI --> PDF
  IMP --> FS
  EDI --> FS
```

**Rôle des modules**

| Module | Responsabilité | Fonctions |
| --- | --- | --- |
| Paramétrage académique | Identité de l'établissement (en-tête, logos, signataires), années, cycles, niveaux, filières, UE, matières, jeux de règles | F-01 à F-06, F-57 |
| Référentiel étudiants | Import, mise à jour, saisie de secours, consultation | F-07 à F-10 |
| Inscriptions et paiements | Inscription annuelle, reçus, situation financière, autorisations à composer | F-11 à F-15 |
| Évaluations | Notes de TD, anonymats, notes d'examen, contrôles, levée d'anonymat | F-16 à F-26, F-32 |
| Moteur de calcul | Notes finales, résultats d'UE et de semestre, admis au rattrapage, application des décisions du jury | F-27 à F-31 |
| Délibérations et requêtes | PV provisoire, décisions du jury, verrouillage, requêtes, publication | F-33 à F-40 |
| Éditions et statistiques | PV, relevés, listes, tableaux statistiques | F-41 à F-48 |
| Imports et exports | Lecture et contrôle des fichiers Excel, exports | F-06, F-07, F-17, F-44 |
| Comptes et rôles | Utilisateurs, profils, périmètres, incompatibilités | F-52, F-53 |
| Journal d'audit | Trace de toute opération sensible | F-54, F-55 |

Règle de dépendance : un module n'appelle un autre module que par ses services publics, jamais par ses tables. Le moteur de calcul ne lit ni n'écrit la base : il reçoit des données et des règles, il rend des résultats, ce qui le rend testable isolément.

<!-- inclure: parties/15-architecture-applicative.md -->

## 4. Architecture physique et déploiement

Toute l'application tient sur un serveur Linux du réseau local de la faculté ; les postes y accèdent par un navigateur, et Internet ne sert qu'aux mises à jour et à l'envoi des sauvegardes hors site.

**Diagramme de déploiement (UML)** : nœuds matériels (« device »), environnements d'exécution (« executionEnvironment »), artefacts déployés et protocoles de communication. Les éléments en pointillés appartiennent à la version 1.1 proposée.

```plantuml
@startuml
skinparam shadowing false
skinparam defaultFontName Arial
skinparam defaultFontSize 11
skinparam nodeBackgroundColor #F7F7F7
skinparam nodeBorderColor #1A4A2E
skinparam artifactBackgroundColor #FFFFFF
skinparam databaseBackgroundColor #FBF6E6
top to bottom direction

node "Poste de travail\n<<device>>\nPC de la faculté, 1366 × 768 min." as POSTE {
  node "Navigateur\n<<executionEnvironment>>\nChrome, Firefox ou Edge récents" as NAV {
    artifact "Interface React\n(fichiers statiques)" as UI
  }
}
node "Imprimante\n<<device>>" as IMP

node "Serveur de la FSEG\n<<device>>\n6 cœurs, 16 à 32 Go, 2 SSD en miroir\nIP fixe, notes.fseg.local" as SRV {
  node "Ubuntu Server 24.04 LTS\n<<executionEnvironment>>" as OS {
    node "Docker Compose\n<<executionEnvironment>>" as DOCKER {
      artifact "nginx\n(HTTPS, fichiers statiques)" as NGINX
      artifact "api\n(NestJS + Chromium pour les PDF)" as API
      artifact "traduction\n(LibreTranslate, FR-EN)" as TRAD
      artifact "lecture (1.1)\n(OCR et lecture manuscrite)" as LECT #line.dashed
    }
    database "PostgreSQL 16\n<<executionEnvironment>>\nservice systemd, hors conteneur" as PG
    artifact "Sauvegarde\n(pg_dump quotidien,\narchivage WAL, cron)" as BK
  }
}
node "Onduleur\n<<device>>\n15 min au moins" as UPS
node "Disque externe ou NAS\n<<device>>\n2 To, chiffré" as USB
node "Copie hors du local\n<<device>>\nsupport rangé ailleurs, hebdomadaire" as HORS

node "Portable enrôlé (1.1)\n<<device>>" as PORT #line.dashed {
  node "Navigateur (PWA hors ligne)\n<<executionEnvironment>>" as PWA #line.dashed {
    artifact "Application de préinscription\n+ base locale chiffrée" as APWA #line.dashed
  }
}
node "Scanner (1.1)\n<<device>>" as SCAN #line.dashed

NAV --> NGINX : HTTPS 443\n(réseau local)
POSTE --> IMP : impression des PDF
NGINX --> API : HTTP interne
API --> PG : TCP 5432\n(pont Docker, rôle fseg_app)
API --> TRAD : HTTP interne
API ..> LECT : HTTP interne
BK --> PG : pg_dump
BK --> USB : USB 3, chiffré
USB ..> HORS : rotation hebdomadaire
UPS --> SRV : alimentation secourue
PWA ..> NGINX : HTTPS 443\nsynchronisation au retour
SCAN ..> POSTE : PDF numérisés
@enduml
```

**Vue réseau simplifiée**

```mermaid
flowchart LR
  subgraph LAN["Réseau local de la FSEG"]
    P1["Postes de saisie<br/>navigateur"]
    P2["Poste du responsable<br/>des examens"]
    PR["Imprimante"]
    subgraph SRV["Serveur Linux Ubuntu 24.04 - disques en miroir"]
      subgraph DC["Conteneurs Docker Compose : application seule"]
        NG["Nginx<br/>HTTPS, fichiers statiques"]
        APP["Application NestJS<br/>+ Chromium pour les PDF"]
        TR["Traduction locale<br/>LibreTranslate"]
      end
      PG[("PostgreSQL 16<br/>installé sur le système<br/>service systemd")]
      BK["Sauvegarde quotidienne<br/>pg_dump + archivage WAL<br/>(cron du système)"]
    end
    USB[("Disque externe<br/>de sauvegarde")]
    UPS["Onduleur"]
  end
  NET["Internet - Starlink"]
  P1 --> NG
  P2 --> NG
  P2 --> PR
  NG --> APP
  APP --> PG
  APP --> TR
  BK --> PG
  BK --> USB
  UPS -.alimente.-> SRV
  SRV -.mises à jour, copie hors site.-> NET
```

**Base de données hors conteneur (DA-21)** : PostgreSQL est installé sur le système du serveur, ses données sur les disques en miroir (`/var/lib/postgresql`). Les conteneurs de l'application s'y connectent par le pont réseau Docker ; PostgreSQL n'écoute que sur `localhost` et sur l'adresse de ce pont, et `pg_hba.conf` n'accepte que les deux rôles de l'application (`fseg_admin` pour les migrations, `fseg_app` pour l'exploitation, sans UPDATE ni DELETE sur le journal). Arrêter, mettre à jour ou reconstruire les conteneurs ne touche jamais aux données. Les rôles, les bases et leurs droits sont décrits une seule fois dans `scripts/sql/`, joués par `envsetting.sh` sur les postes de développement (bases `fseg` et `fseg_test`) et par l'intégration continue ; l'installation du serveur de recette et de production, et son durcissement du serveur (`pg_hba.conf`, écoute sur le pont Docker, archivage des journaux de transactions) s'y ajoute avec la tâche R-03.

**Traduction locale** : un conteneur LibreTranslate (logiciel libre, modèles français et anglais installés une fois, environ 1 Go de mémoire) traduit les textes paramétrés sans aucun appel à Internet (RG-41). Il n'est consulté qu'après le glossaire de l'application ; s'il est arrêté, l'application continue de fonctionner et signale les textes « À traduire ».

**Environnements et chemin de livraison**

```mermaid
flowchart LR
  GIT[("Dépôt GitHub<br/>+ intégration continue<br/>(compatible Gitea, DA-24)")]
  subgraph CEN["CENADI"]
    DEV["Développement<br/>postes des développeurs<br/>jeu de données fictif"]
    REC["Recette<br/>serveur ou VM du CENADI<br/>semestre réel anonymisé"]
  end
  subgraph FSEG["FSEG – réseau local"]
    PROD["Production<br/>serveur de la faculté<br/>données réelles"]
  end
  DEV -- "commit, revue" --> GIT
  GIT -- "images construites,<br/>tests et contrôles passés" --> REC
  REC -- "version validée par la FSEG<br/>(PV de recette)" --> PROD
```

**Environnements**

| Environnement | Lieu | Usage | Données |
| --- | --- | --- | --- |
| Développement | Postes des développeurs, CENADI | Programmation et tests unitaires | Jeu fictif |
| Recette | Serveur ou machine virtuelle du CENADI | Démonstrations à la FSEG, tests sur un semestre réel anonymisé | Copie anonymisée |
| Production | PC de la faculté distinct du poste de SYGETU (phases 1 et 2), puis serveur dédié (phase 3) | Exploitation réelle | Données réelles |

**Dimensionnement du serveur dédié, proposé après la mise en production** (audit du 27/11/2026, DR5 ; à confirmer sur les mesures des phases 1 et 2) : processeur 64 bits de 6 cœurs ou plus, 16 Go de mémoire (32 Go recommandés), deux SSD de 500 Go en miroir, carte réseau 1 Gbit/s, onduleur dédié d'au moins 15 minutes d'autonomie, disque externe ou NAS de 2 To pour les sauvegardes.

**Constat de l'audit** : le serveur actuel (poste de bureau HP 290 G4, 4 Go de mémoire, disque unique, Windows Server 2012 R2 sans correctifs depuis octobre 2026) héberge SYGETU et n'accueillera pas la nouvelle application. Il reste dédié à SYGETU jusqu'à la reprise des données, puis pourra servir de serveur de recette ou de sauvegarde après ajout de mémoire et passage sous Linux.

**Préinscription en ligne** (phase 3) : elle se fait sur la plateforme de l'université (Q30). La faculté reprend le fichier numérique de la fiche de préinscription, téléchargé depuis le site de l'université, et le fait lire (canal FICHE_NUMERIQUE) ; plus tard, le serveur de la faculté interrogera l'API de la plateforme (canal API_UNIVERSITE, partie 82-C). Le cœur de l'application reste sur le réseau local et n'est pas exposé à Internet : c'est lui qui appelle l'université, jamais l'inverse.

**Réseau** : adresse IP fixe pour le serveur, nom local (par exemple `notes.fseg.local`), certificat HTTPS délivré par une autorité interne et installé sur les postes. Aucun port du serveur n'est ouvert depuis Internet.

## 5. Modèle de données

Le modèle sépare trois familles : la structure académique d'une année (maquette et règles), le parcours de l'étudiant (inscription, paiements, copies, notes) et les résultats calculés. Les notes et décisions sont conservées en versions successives, jamais écrasées.

**Notifications** (`Notification`, `NotificationLecture`, DA-66) : message du circuit OSE / OSN / RE (clé i18n et paramètres, lien), adressé à un compte ou à un droit F-xx ; la lecture est enregistrée par compte, rien n'est supprimé.

**Demandes de correction** (`DemandeCorrection`, RG-57) : objet (en-tête, note d'examen, note de TD, maquette, établissement), références (session, épreuve, copie, matière, inscription pour une note de TD seulement, ou cible en texte), valeur actuelle relevée par le serveur, valeur proposée, motif, statut (en attente, appliquée, traitée, refusée, annulée), demandeur et personne qui l'a traitée ; numéro `DC-AAAA-NNNN` ; jamais supprimée. Une demande sur l'établissement renvoie en brouillon la version soumise, qui garde sa référence (`Etablissement.renvoiDemandeId`, montrée sur É-21).

```mermaid
erDiagram
  ANNEE_ACADEMIQUE ||--o{ FORMATION : propose
  ANNEE_ACADEMIQUE ||--o{ JEU_REGLES : applique
  ANNEE_ACADEMIQUE ||--o{ SESSION : organise
  NIVEAU ||--o{ FORMATION : decline
  FILIERE ||--o{ FORMATION : decline
  FORMATION ||--o{ UE : comprend
  UE ||--o{ MATIERE : regroupe
  ETUDIANT ||--o{ INSCRIPTION : prend
  FORMATION ||--o{ INSCRIPTION : accueille
  INSCRIPTION ||--o{ PAIEMENT : regle
  INSCRIPTION ||--o{ NOTE_TD : obtient
  MATIERE ||--o{ NOTE_TD : evalue
  MATIERE ||--o{ EPREUVE : donne_lieu
  SESSION ||--o{ EPREUVE : planifie
  EPREUVE ||--o{ COPIE : recoit
  INSCRIPTION ||--o{ COPIE : depose
  COPIE ||--o{ NOTE_EXAMEN : porte
  INSCRIPTION ||--o{ RESULTAT : obtient
  SESSION ||--o{ RESULTAT : produit
  SESSION ||--o{ DECISION_JURY : arrete
  RESULTAT }o--o| DECISION_JURY : modifie_par
  INSCRIPTION ||--o{ REQUETE : depose
  INSCRIPTION ||--o{ LIGNE_PROGRAMME : compose
  MATIERE ||--o{ LIGNE_PROGRAMME : figure_dans
  ETUDIANT ||--o{ ACQUIS : capitalise
  FILIERE ||--o{ SPECIALITE : propose
  SPECIALITE |o--o{ FORMATION : precise
  CAMPAGNE_PREINSCRIPTION ||--o{ DOSSIER_PREINSCRIPTION : recoit
  DOSSIER_PREINSCRIPTION ||--o{ PIECE_DOSSIER : contient
  DOSSIER_PREINSCRIPTION |o--o| ETUDIANT : cree
  ETUDIANT ||--o{ CORRECTION_IDENTITE : corrige
  INSCRIPTION ||--o{ MORATOIRE : beneficie
  SESSION |o--o{ MORATOIRE : couvre
  INSCRIPTION ||--o{ RETENUE_RESULTATS : retient
  ACQUIS |o--o{ LIGNE_PROGRAMME : dispense
  UTILISATEUR ||--o{ AFFECTATION_ROLE : detient
  UTILISATEUR ||--o{ JOURNAL_AUDIT : genere
```

**Demandes de moratoire** (`Moratoire`, RG-29, RG-61) : la demande porte une référence unique `<sigle>-MOR-AAAA-NNNN` attribuée par le serveur (jamais réattribuée), la session couverte (`sessionId`, ses semestres en découlent), les pièces cochées (copie des libellés au moment de la demande, `pieces`), le montant à atteindre (`montantAAtteindre`) et le motif de la validation (`motifValidation`) ; la référence et la date de la décision du Doyen (`referenceDecision`, `dateDecision`) ne servent plus qu'aux moratoires saisis avant le 23/12/2026. Une seule demande en attente ou active par inscription et par session (index unique partiel). La liste des pièces (`PieceMoratoire` : libellé, libellé anglais, ordre, active, version) est paramétrée par la scolarité (F-80) ; une pièce n'est jamais supprimée, elle est désactivée. **Pièces jointes** (`PieceJointeMoratoire`, 23/12/2026) : PDF ou images du dossier papier déposés par la scolarité (F-61 E) tant que la demande est en attente ou active, consultés par le Doyen avant sa décision (F-61 L) ; type reconnu au contenu du fichier (PDF, PNG, JPEG), fichier rangé sous `CHEMIN_STOCKAGE/moratoires/` sous un nom aléatoire avec son empreinte SHA-256 ; jamais supprimées (C10). Une demande validée dont l'échéance est passée sans régularisation est servie au statut `EXPIRE` (calculé à la lecture, la base garde `ACTIF`, DA-65) ; ses retenues restent. **Résultats retenus** (`RetenueResultats`, RG-30) : jamais supprimés ; une retenue active (`leveeLe` nul) est levée une seule fois, automatiquement au paiement (`leveeParId` nul, DA-37) ou à la main par RF avec un motif (`leveeParId`, `motifLevee`, F-62 V, DA-65).

**Noms physiques** (DA-25) : les tables, colonnes et types énumérés portent en base des noms en minuscules avec soulignés (`journal_audit`, `numero_recu`, `statut_paiement`), déclarés dans `prisma/schema.prisma` par `@@map` et `@map` ; le code garde les noms Prisma (`JournalAudit`, `numeroRecu`). Les contraintes que Prisma ne sait pas exprimer (partie 60) sont écrites en SQL dans les migrations de `prisma/migrations/`.

**Dictionnaire des tables principales**

| Table | Colonnes principales | Contraintes et remarques |
| --- | --- | --- |
| annee_academique | libellé, date de début, date de fin, statut (en préparation, ouverte, clôturée), validée par et le, clôturée par, le et motif, version | Créée en préparation par la scolarité, ouverte par le responsable de la faculté : une seule année ouverte à la fois ; clôturée (motif) quand toutes ses sessions sont verrouillées, puis en lecture seule |
| jeu_regles | année, version (numéro dans l'année), paramètres (barèmes, pondérations, seuils, arrondi, règles de passage) au format JSON validé, date d'effet, statut (brouillon, en attente, validé), soumis par et le, validé par et le, figé, révision (concurrence) | Unique (année, version) ; une seule version en préparation ; la plus récente validée est en vigueur, figée dès la première note de l'année ; une version validée n'est jamais modifiée : toute évolution crée une nouvelle version (P2, DA-33) |
| cycle, niveau, filiere, specialite | code, libellé, rattachements ; la spécialité (option) appartient à une filière ; le cycle porte un indicateur actif | Codes uniques, repris de SYGETU (RG-32) ; un cycle inactif (Doctorat, Q28) reste paramétré mais ne reçoit ni formation ni inscription |
| formation | année, niveau, filière, spécialité éventuelle, date et auteur de la dernière validation de la maquette, version | Unique (année, niveau, filière, spécialité), index partiel sans spécialité (C7) : la maquette d'une année ; pas de spécialité aux niveaux 1 et 2, une spécialité à partir du niveau 3 (RG-32) ; validation remise à zéro par toute modification de structure |
| ue, matiere | UE : code, intitulé (et intitulé anglais), semestre, crédits, version ; matière : code, intitulé (et intitulé anglais), **crédits**, coefficient (reprise), %EE / %TD / %TPE, avec TD, mode de TD (présence + CC ou CC seul), version | Code de l'UE unique par formation, de la matière par UE ; pondération = 100 (C4) ; crédits > 0 (C5) ; crédits de l'UE = somme des crédits de ses matières (RG-05, contrôlé à la validation de la maquette) ; crédits, pondérations et rattachements figés dès qu'une note existe dans le semestre (RG-45 § 6) |
| enseignant, affectation_enseignement | Enseignant : identifiant (ENS-NNNN), nom, prénoms, grade, département, téléphone, courriel, compte ENS, actif, version ; affectation : matière, enseignant, rôle (responsable, co-intervenant, chargé de TD), groupe de TD, volume horaire, dates de début et de fin, statut (proposée, validée, clôturée, annulée), motif | Un seul responsable validé en cours par matière (C18) ; jamais supprimée (clôture ou annulation motivée) ; enseignant jamais supprimé, désactivé une fois ses affectations closes ; fixe le périmètre du profil enseignant et le nom imprimé sur les PV (RG-40) |
| etablissement, traduction | Établissement : versions de l'identité, langue de saisie, lignes d'en-tête françaises et anglaises avec leur origine, disposition, logos, signataires ; traduction : texte source, langue, traduction, origine (glossaire, moteur, saisie), relue | Une seule version en vigueur ; glossaire unique par (langue, texte normalisé, langue cible) (RG-41) |
| etudiant | matricule, noms et prénoms, date et lieu de naissance, sexe, nationalité, région, département, téléphone, courriel, photo, BAC (nature, année, mention), origine (préinscription, import, secours), version | Matricule unique, jamais modifié ; identité modifiable seulement par correction validée (RG-35) ; coordonnées modifiables par la scolarité (téléphone, courriel, adresse, personne à prévenir et son téléphone) ; saisie de secours : motif, validation par le responsable des examens (date, auteur) |
| campagne_preinscription | année, dates, niveaux ouverts, pièces exigées, gabarit du matricule | Une par année ; ouverture validée par le responsable de la faculté |
| dossier_preinscription, piece_dossier | n° de dossier, canal (guichet, en ligne), identité saisie, diplôme d'accès, choix (niveau, filière, spécialité), statut, motif, doublon possible, étudiant créé ; pièces : type, fichier, empreinte, conformité ; pour le reçu bancaire : banque, n° de bordereau, date, montant (frais de préinscription, jamais rattachés aux droits universitaires) | Jamais supprimé ; validé seulement si les pièces obligatoires sont conformes (RG-33) |
| compteur_matricule | clé (préfixe), dernier numéro | Incrémenté sous verrou dans la transaction de validation (RG-34) |
| correction_identite | étudiant, champ, ancienne et nouvelle valeur, motif, justificatif, statut, demandeur, valideur | La validation met à jour l'étudiant ; l'historique reste ici |
| moratoire | inscription, référence de la décision du Doyen, date, échéance, semestres couverts, montant différé, motif, statut (actif, régularisé, expiré, annulé, refusé), validé par et le, motif, auteur et date du dernier changement de statut, version | Autorise à composer, pas à publier (RG-29) ; sans effet avant la validation, ni une fois échu ; unique par (inscription, référence de la décision) |
| piece_jointe_moratoire | moratoire, nom d'origine (affiché seulement), type reconnu au contenu (PDF, PNG, JPEG), taille, chemin de stockage, empreinte SHA-256, déposée par et le | Jamais supprimée (C10 : DELETE refusé au rôle applicatif) ; dépôt sur une demande en attente ou active |
| retenue_resultats | inscription, session, motif (non payé, moratoire), montant dû, levée (date, auteur, motif) | Créée à la publication ; levée au paiement ou par le responsable de la faculté (RG-30) |
| demande_publication | session, statut (en attente, validée, refusée), motif, demandée par et le, décision par et le, motif de la décision | Une seule en attente par session ; close à la publication ou au refus, jamais supprimée (W-07, DA-63) |
| demande_reouverture | mêmes colonnes et statuts que `demande_publication` | Réouverture d'une session verrouillée en deux étapes (RG-14, F-78) ; une seule en attente par session ; close à la réouverture ou au refus, jamais supprimée (DA-67) |
| inscription | étudiant, formation, statut (nouveau, redoublant, passage conditionnel), date, validation du programme | Unique (étudiant, année) |
| ligne_programme | inscription, matière, type (courante, reprise, dette), dispensée, acquis justificatif, note de TD reportée, motif, référence du PV (dette) | Unique (inscription, matière) ; les épreuves, anonymats, calculs et PV partent du programme (RG-19) ; jamais supprimée, annulée avec motif |
| acquis | étudiant, niveau (matière, UE), code, année d'acquisition, note retenue, note de TD, crédits, origine (calcul, historique), référence du PV, validé par | Relié à l'année en cours par le **code** de la matière ou de l'UE, stable d'une année à l'autre ; créé au verrouillage (RG-26) ou repris de l'historique et validé par le responsable des examens |
| paiement | inscription, nature (droits universitaires, frais médicaux), tranche, montant (FCFA entiers), date, n° de reçu, banque, code QR, statut (valide, annulé), certification (date, nom de l'agent du service financier, auteur de la saisie), motif d'un dépassement des droits annuels, annulation (demande : motif, auteur, date ; validation : auteur, date ; refus : motif, auteur, date), version | Unique (banque, n° de reçu) et code QR unique ; montant strictement positif ; jamais supprimé ; une annulation demandée ne prend effet qu'à sa validation par une autre personne (DA-37) |
| session | année, semestre (1 ou 2), type (normale, rattrapage), statut (voir section 7) | Unique (année, semestre, type) |
| session | année, semestre (1 ou 2), type (normale, rattrapage), statut (voir section 7), version | Unique (année, semestre, type) |
| historique_etat_session | session, état avant, état, action, motif, auteur, date | Ajout seul (ni UPDATE ni DELETE pour le rôle applicatif) ; source de la frise d'É-13 |
| note_td | inscription, matière, présence et participation, contrôle continu, note de TD calculée, version, auteur, motif, validée (auteur), lot d'import | Une ligne par version, la plus haute fait foi ; cellule vide = non saisie (note de TD nulle tant que la ligne est incomplète) ; bornes du jeu de règles (8, 12, ou 20 en CC_SEUL) contrôlées par l'application, 0 à 20 en base (C6) ; motif exigé pour modifier une valeur saisie ; ajout seul, hors l'indicateur de validation |
| saisie_td | matière, fin de saisie (auteur, date), validation (auteur, date), version | Une par matière, jamais supprimée ; la fin de saisie (RG-53) n'est acceptée que si toutes les notes de TD sont complètes (29/12/2026) et s'efface à toute écriture ultérieure ; la version n'est vérifiée que par la fin de saisie et la validation, une écriture de note l'incrémente seulement (la concurrence d'une ligne passe par la version de sa note) ; après validation, seul le responsable des examens corrige (motif) |
| epreuve | code de matière (et matière représentative), session, date, salle, plages de numéros (générale ou par formation), fins de saisie des en-têtes et des notes (RG-53), contrôle (auteur, date), pointage des associations (référence de la commission) et des notes (référence de la fiche de report), anonymat levé, version | Unique (session, code de matière) : toutes les formations qui partagent la matière composent ensemble ; levée d'anonymat impossible sans les deux pointages (RG-31) ; un pointage s'efface quand la donnée pointée change |
| copie | épreuve, inscription (nulle si matricule inconnu), numéro d'anonymat, matricule saisi, rattachement, composé sans autorisation, annulation et rattachement motivés (auteur, date), version | Unique (épreuve, numéro) et (épreuve, inscription) parmi les copies **non annulées** (index uniques partiels) ; correspondance servie au seul droit F-20 V |
| note_examen | copie, note ou statut (absent…), version, auteur, motif | Note de 0 à 20 ; rattachée à la copie, jamais directement à l'étudiant ; ajout seul (ni UPDATE ni DELETE pour le rôle applicatif) |
| resultat | inscription, session, exécution de calcul, niveau d'agrégation (matière, UE, semestre, année), référence, UE et ligne du programme (matière), dispense, notes de TD, de TPE et d'examen (et examen délibéré), note calculée, note délibérée, décision, statut, origine de l'acquisition (note, compensation, dispense, jury), crédits, crédits calculés et acquis, cote, points, mention (fr, en), « (R) », MGP | Produit uniquement par le moteur ; ajout seul : un recalcul crée une nouvelle exécution, les résultats en vigueur sont ceux de l'exécution de plus haut numéro |
| decision_jury | session, type (collective, individuelle), portée, borne inférieure, borne supérieure, note attribuée, inscription (si individuelle), motif, date du jury, saisie par | Jamais modifiée après verrouillage ; annulée par une nouvelle décision tracée |
| requete | numéro `REQ-AAAA-NNNN`, inscription, matière, session, motif, statut, décision, nouvelle note, version de la note d'examen créée (`noteExamenId`), exécution du recalcul (`executionId`), dates, version | Une requête fondée avec une note crée, dans la même transaction, une nouvelle version de la note d'examen et une nouvelle exécution du calcul (RG-15) |
| jury, liste_jury | Jury de synthèse (RG-44, DA-75) : année, portée (niveau : passage ; cycle : diplomation), formations d'un même niveau, session d'examen de référence, date du jury, date de la session, intitulé, président ; listes numérotées dans le jury : nature (initiale, additive après requêtes, rectificative), statut (brouillon, signée), contenu figé (lignes : rang, noms, matricule, % de crédits capitalisés, moyenne /20, mention ; retraits), motif, liste rectifiée, validation (auteur, date, motif), dépôt du signé (document édité, auteur, date) | Aucune suppression (droits retirés à `fseg_app`) ; une liste signée ne se modifie plus (déclencheur `liste_jury_figee`) ; une rectification crée une nouvelle liste |
| execution_calcul | session, numéro, référence imprimable, version du jeu de règles, date, auteur, empreintes SHA-256 des entrées et des sorties du moteur, anomalies non bloquantes, statistiques, classement, admis au rattrapage, acquis à créer | Ajout seul (ni UPDATE ni DELETE pour le rôle applicatif) ; unique (session, numéro) ; permet de prouver qu'un PV correspond à des données et à des règles précises (référence imprimée sur les documents) |
| session_connexion | utilisateur, empreinte SHA-256 du jeton, création, dernière activité, fermeture (date, motif), adresse IP | Le jeton lui-même n'est jamais en base ; expiration après 30 minutes d'inactivité ; fermée à la déconnexion, au changement de mot de passe (autres sessions) et à la désactivation du compte (DA-29) |
| utilisateur, affectation_role | identifiant, nom, prénoms, courriel, téléphone, mot de passe haché, statut (actif, désactivé, supprimé) avec motif, date et auteur du dernier changement, blocage, version ; profil (code texte défini dans `habilitations.yaml`), périmètre, dates de validité, motif de dérogation, validation (auteur, date), actif | Identifiant unique, jamais réattribué (un compte qui a servi n'est supprimé que logiquement, RG-46) ; incompatibilités et conditions vérifiées à l'affectation selon le mode de séparation (RG-50) ; un profil de `validation_affectation` (RE, SJ) est sans effet tant que le responsable de la faculté ne l'a pas validé ; un profil retiré est désactivé, jamais supprimé ; les profils sont des propositions à valider par la FSEG, qui peut en ajouter sans migration (H7) Affectation : `validation_requise` (cumul incompatible en attente du Doyen, DA-68) et `motif_validation` (motif du Doyen à la validation, migration `20261223500000_derogation_doyen`) ; un refus du Doyen passe `actif` à faux. |
| journal_audit | date, utilisateur, action, objet, identifiant, ancienne valeur, nouvelle valeur, adresse IP | Ajout seul : aucune mise à jour ni suppression, même par l'administrateur |
| lot_import | type, fichier, auteur, date, année, matière (notes de TD), empreinte, lignes acceptées, lignes rejetées, rapport | Chaque import est rejouable et justifiable |
| etablissement | numéro de version, statut (brouillon, soumise, validée), nom de l'université, nom de la faculté, sigles, lignes d'en-tête français et anglais, disposition, logos (nom du fichier déposé sous `CHEMIN_STOCKAGE/etablissement/`), ligne de coordonnées, pied de page (lignes communes, disposition, mention par type de document, éléments automatiques et leur position), signataires par type de document (qualité en deux langues, nom), date d'effet, en vigueur, auteur, soumission, validation (auteur, date), version (concurrence) | Une seule version en vigueur (C8) ; seul un brouillon se modifie ; une version validée entre en vigueur à sa date d'effet ; un PV archivé référence la version d'en-tête utilisée à son édition (F-57) |

## 6. Moteur de calcul et règles paramétrables

Le moteur est une bibliothèque de fonctions pures : à données et règles identiques, résultat identique. C'est la pièce la plus critique du projet ; elle est développée et testée en premier, indépendamment des écrans.

**Enchaînement d'un calcul de session**

1. Charger le jeu de règles de l'année dans sa version en vigueur.
2. Charger, pour chaque inscription, son **programme validé** (matières courantes, reprises, dettes, dispenses), ses acquis et les dernières versions valides des notes de TD et d'examen (RG-19 à RG-21).
3. Calculer la note finale par matière (RG-01 à RG-04) dans le **mode de calcul de la session** (RG-65 : `PONDERE`, pourcentages de la maquette, ou `SIMPLE`, (examen + TD) / 2 ; le rattrapage reprend le mode de la session normale), puis le statut de la matière (RG-05, RG-06).
4. Agréger par UE (moyenne pondérée par les crédits des matières, validation par UE avec compensation entre ses matières, RG-05), attribuer la cote et les points de l’UE (RG-27), puis agréger par semestre avec la moyenne pondérée sur 4 (RG-12, RG-27).
5. Appliquer, s'il y en a, les décisions du jury dans l'ordre de leur saisie : décisions collectives, puis individuelles (RG-13).
6. Déterminer les admis au rattrapage ou en fin d'année (RG-11, RG-16).
7. Produire les statistiques par tranches de notes (RG-28).
8. Enregistrer les résultats avec la référence de l'exécution : version des règles, date, empreinte des données d'entrée.

La publication est une étape distincte du calcul : elle crée les retenues des étudiants qui n'ont pas payé ou sont sous moratoire (RG-30). Le moteur calcule tout le monde ; c'est le service de publication et d'édition qui filtre.

**Jeu de règles** : les paramètres (seuils, arrondi, grille de notation, tranches statistiques, droits, frais, rattrapage, délibération, redoublement, dettes) et leurs valeurs par défaut sont décrits dans `docs/regles-de-gestion.md`, § 1, qui fait foi ; chaque règle (RG-xx) y a une seule ligne, qui porte son texte complet. Ils sont stockés en JSON dans `jeu_regles.parametres` et validés par le schéma `JeuReglesSchema` de `packages/contrats` : clés inconnues refusées, notes, seuils et points transmis en chaînes décimales (jamais en nombre à virgule flottante), grille de notation commençant à 0 et strictement croissante (RG-27), tranches statistiques croissantes (RG-28), seuils de droits cohérents (RG-08, RG-09), bordereau de préinscription égal à la somme de ses parts (RG-37). Les messages d'erreur du schéma sont des clés des catalogues `fr.json` et `en.json` (`erreurs.jeuRegles.*`). Les valeurs par défaut ne sont écrites qu'à un seul endroit du code, le jeu de données de développement (`apps/api/src/seed/jeu-regles-defaut.ts`, invariant 7).

**Montants des reçus (RG-08, RG-52 ; 24/12/2026)** : `montantsRecuDroits` (`packages/calcul`) donne les montants permis pour le prochain reçu de droits d'une année, à partir du jeu de règles et de ce qui est déjà payé. Le serveur (sous verrou de l'inscription), l'import des étudiants et l'écran É-07 s'appuient tous sur cette fonction ; la situation financière renvoie les montants permis. `motif_depassement` ne concerne plus que des reçus antérieurs.

**Règles d'implémentation**

- Tous les calculs utilisent l'arithmétique décimale exacte (decimal.js) ; l'arrondi n'intervient qu'aux étapes prévues par le jeu de règles.
- Le moteur n'accède ni à la base ni au réseau : il reçoit un objet de données et un jeu de règles, il rend des résultats et la liste des anomalies (note manquante, valeur hors barème).
- Un calcul est refusé tant qu'il reste une note manquante sans statut justificatif (F-28).
- Chaque règle de gestion a ses tests automatisés ; un semestre réel déjà délibéré, fourni par la FSEG, sert de test de non-régression : zéro écart exigé (CA-01).
- Une règle nouvelle se traduit d'abord par un paramètre ; on n'écrit du code que si aucun paramètre ne peut l'exprimer.

**Réalisation** (`packages/calcul`, I2-01) : `calculerSession(entree, regles)` reçoit les maquettes (matières avec leur pondération, UE), les inscriptions avec leur programme, leurs notes de TD, de TPE, d'examen et de rattrapage et leurs acquis, et les décisions du jury ; il rend les résultats par matière, UE, semestre et année (valeur calculée et valeur délibérée côte à côte, cote et mention, MGP, indicateur « (R) »), les statistiques par tranches, le classement, les admis au rattrapage, les acquis à créer au verrouillage, les anomalies (bloquantes ou non) et l'empreinte SHA-256 des entrées. Les fonctions élémentaires (note de TD, note finale, grille, MGP, classement, tranches, génération du programme) sont exportées pour les autres modules. Interface détaillée : règles de gestion § 3 ; algorithmes : partie 30 (A1 à A6, A9).

## 7. Cycle de vie d'une session d'examen

Chaque session suit un cycle d'états ; une action n'est permise que dans l'état prévu, ce qui empêche par exemple de modifier une note après le verrouillage sans réouverture tracée.

```mermaid
stateDiagram-v2
  [*] --> Ouverte
  Ouverte --> Saisie : anonymats attribués
  Saisie --> Controlee : listes vérifiées
  Controlee --> Saisie : correction nécessaire
  Controlee --> AnonymatLeve : levée d'anonymat
  AnonymatLeve --> Calculee : calcul sans anomalie
  Calculee --> PVProvisoire : PV provisoire édité
  PVProvisoire --> Deliberee : décisions du jury saisies
  Calculee --> Publiee : session sans délibération (normale, jamais le rattrapage)
  Deliberee --> Publiee : résultats publiés
  Publiee --> Verrouillee : délai des requêtes écoulé, requêtes traitées
  Publiee --> Publiee : requête fondée, recalcul
  Verrouillee --> Deliberee : réouverture du rattrapage (demande RE, réouverture RF)
  Verrouillee --> Calculee : réouverture d'une session normale (demande RE, réouverture RF)
  Verrouillee --> [*]
```

| État | Ce qui est permis | Qui fait passer à l'état suivant |
| --- | --- | --- |
| Ouverte | Saisie des en-têtes de copies (anonymat + matricule) ; le premier en-tête fait passer en « Saisie » | Opérateur de saisie des en-têtes |
| Saisie | Saisie des en-têtes et des notes d'examen par anonymat, fins de saisie, pointages | Opérateurs de saisie ; responsable des examens (contrôle) |
| Contrôlée | Vérification des listes, corrections motivées | Responsable des examens |
| Anonymat levé | Rapprochement copie – étudiant | Responsable des examens |
| Calculée | Consultation des résultats par matière | Système, sur demande du responsable des examens |
| PV provisoire | Préparation de la séance du jury | Responsable des examens |
| Délibérée | Saisie des décisions collectives et individuelles | Secrétaire du jury |
| Publiée | Requêtes des étudiants, recalcul ciblé | Responsable des examens |
| Verrouillée | Lecture seule ; réouverture motivée en deux étapes (F-78), jamais dans une année clôturée | Responsable des examens (verrouillage, demande de réouverture) ; responsable de la faculté (réouverture ou refus) |

La table « action × états permis × droit × état d'arrivée » est écrite une seule fois dans `apps/api/src/sessions/sessions.etats.ts` ; chaque écriture prend le verrou consultatif de la session (partagé pour les saisies, exclusif pour les transitions), relit l'état dans sa transaction et le vérifie par cette table ; un test vérifie que le `@Droit` de chaque route est celui de la table et un autre appelle chaque action dans chacun des neuf états (DA-41).

La session normale du 1er semestre passe directement de « Calculée » à « Publiée », faute de délibération (RG-10). La table distingue les deux cycles (29/12/2026, rapport de test 7.2-a et 8.4-a) : pour une session dont le type ne figure pas dans `deliberation.sessions` du jeu de règles en vigueur (`nonDeliberee` de la table, cycle lu par `SessionsService.cycle`), PV provisoire, décisions du jury et délibération ne sont permis dans aucun état (le service de délibération répond 422 `erreurs.session.deliberationNonPrevue` avant le contrôle d'état), la demande de publication et la publication ne le sont qu'en « Calculée » et la réouverture ramène en « Calculée » ; pour le rattrapage, demande de publication et publication ne sont permises qu'en « Délibérée » et la réouverture ramène en « Délibérée ». `actionsPermises` de `GET /sessions` suit le cycle de chaque session.

**Délibération (RG-10, RG-13, É-13, É-15)** : seules les sessions dont le type figure dans `deliberation.sessions` du jeu de règles (le rattrapage) passent par le jury. `POST /sessions/{id}/pv-provisoire` (F-33 E, motif) fait passer la session « Calculée » à « PV provisoire » ; le PV provisoire est le PV des notes (`RESULTATS_MATIERE`, filigrane « PROVISOIRE ») tiré des éditions, avec la fiche de délibération par tranches. Le secrétariat du jury (F-34 E) enregistre les décisions **collectives** (`POST /sessions/{id}/decisions` : portée, référence - matière, UE ou formation selon la portée, vérifiée par le serveur (DA-76) -, bornes avec borne supérieure exclue, note ou crédits attribués, date du jury, motif) en PV_PROVISOIRE ou DELIBEREE ; chaque décision est une entrée du moteur (invariant 6) : enregistrée avec l'ordre suivant, puis la session est recalculée dans la même transaction (nouvelle exécution, l'ancienne conservée, journal `DECISION_JURY_ENREGISTREE`). `POST /sessions/{id}/deliberer` (F-34 E, motif) clôt la délibération (« Délibérée ») ; la publication suit. Les décisions individuelles (F-35) restent fermées (`deliberation.individuelles = false`, Q8).

**Publication (RG-30, RG-29, RG-61, É-13, DA-63)** : `POST /sessions/{id}/publier` (F-40 V, motif obligatoire, version lue) fait passer une session « Calculée » (normale) ou « Délibérée » (rattrapage) à « Publiée ». Dans la même transaction que la transition (historique, journal `SESSION_PUBLIEE`), une `retenue_resultats` est créée pour chaque inscription de la dernière exécution du calcul dont les paiements valides de droits n'atteignent pas son seuil : montant à atteindre de la demande de moratoire validée qui couvre la session (motif `MORATOIRE` ; un moratoire validé ne dispense pas de retenue, RG-29), sinon `retenue.seuilPublication` (motif `NON_PAYE`) ; le journal `RETENUES_CREEES` en donne le nombre par motif. Le circuit est en deux étapes (W-07) : le responsable des examens dépose une demande de publication motivée (`POST /sessions/{id}/publication/demande`, F-40 E, mêmes états que la publication, une seule demande `EN_ATTENTE` par session, journal `PUBLICATION_DEMANDEE`) ; le responsable de la faculté publie (F-40 V), ce qui clôt la demande `VALIDEE` dans la même transaction (journal `PUBLICATION_VALIDEE`), ou la refuse avec un motif (`POST /sessions/{id}/publication/refus`, F-40 V, demande close `REFUSEE`, jamais supprimée, session inchangée, journal `PUBLICATION_REFUSEE`). Sans demande en attente, la publication est refusée (409 `ETAT_INVALIDE`). Si F-40 entre dans la liste `quatre_yeux`, le demandeur ne peut ni publier ni refuser sa propre demande. `GET /sessions/{id}/publication/apercu` (F-40 E ou V) compte, sans rien écrire, les retenues que la publication créerait (même fonction que la publication) et rend la demande en attente et la dernière demande refusée (`dernierRefus` : date, auteur et motif du refus). Une demande notifie le droit F-40 V ; un refus notifie l'auteur de la demande avec le motif (notifications `PUBLICATION_DEMANDEE`, `PUBLICATION_REFUSEE`, dans la transaction) ; la vue d'une session porte `demandePublicationEnAttente` (repère de la liste, recette du 28/12/2026).

**Verrouillage et réouverture (RG-26, É-13, DA-67)** : `POST /sessions/{id}/verrouiller` (F-36 V, motif obligatoire, version lue) fait passer une session « Publiée » à « Verrouillée » ; dans la même transaction (verrou exclusif de la session, historique, journal `SESSION_VERROUILLEE` et `ACQUIS_CREES`), un `Acquis` d'origine `CALCUL` est créé pour chaque matière ou UE validée de la dernière exécution du calcul (`ExecutionCalcul.acquisACreer`, produit par le moteur), relié à son résultat d'origine ; un acquis actif déjà relié au même résultat n'est pas recréé (opération idempotente). La réouverture se fait en deux étapes, comme la publication (RG-14, F-78, 29/12/2026) : le responsable des examens la demande (`POST /sessions/{id}/reouverture/demande`, F-78 E, motif, une seule demande `EN_ATTENTE` par session dans `demande_reouverture`, journal `REOUVERTURE_DEMANDEE`, notification `REOUVERTURE_DEMANDEE` au droit F-78 V) ; le responsable de la faculté la refuse (`POST /sessions/{id}/reouverture/refus`, F-78 V, motif, demande close `REFUSEE`, session inchangée, notification au demandeur) ou rouvre : `POST /sessions/{id}/rouvrir` (F-78 V, motif obligatoire, sur la demande en attente, jamais par son auteur : F-78 est dans `quatre_yeux`) clôt la demande `VALIDEE`, notifie le demandeur, ramène la session à « Délibérée » (rattrapage) ou « Calculée » (session normale) et annule, avec le motif de la réouverture, les acquis `CALCUL` issus des résultats de la session (`annule`, `motifAnnulation`) : aucun n'est supprimé ; le verrouillage suivant les recrée depuis le dernier calcul. Demande et réouverture sont refusées (422 `erreurs.reouverture.anneeCloturee`) quand l'année de la session est clôturée ; le refus d'une demande reste possible ; `GET /sessions/{id}/reouverture/apercu` (F-78 L) rend la demande en attente, le nombre d'acquis annulés, l'état d'arrivée et l'année clôturée. Le verrouillage est refusé (422 `REGLE_METIER`) tant qu'une requête de la session est reçue ou en cours (`erreurs.session.requetesATraiter`, avec leur nombre) ou que la date limite des requêtes n'est pas passée (`erreurs.session.delaiRequetes`, avec la date) : date de la session (`dateLimiteRequetes`), sinon date de publication + `delaiRequetesJours` du jeu de règles ; sans l'une ni l'autre, seul le reste à traiter est contrôlé.

**Requêtes des étudiants (RG-15, É-16, W-08)** : en « Publiée » seulement (action `TRAITER_REQUETE` ; une session verrouillée renvoie 409 `ETAT_SESSION_INVALIDE` et se rouvre d'abord, avec un motif), le responsable des examens (F-38 V) déclare une requête « Fondée » ou « Non fondée » avec un motif. Une requête fondée avec une note proposée corrige la note dans la **même transaction** que la décision, sous le verrou exclusif de la session : nouvelle version de la note d'examen de la copie de l'étudiant pour la matière (épreuve du même code dans la session ; motif « Requête REQ-… : motif de la décision » ; l'ancienne version est conservée, journal `NOTE_EXAMEN_CORRIGEE`), puis recalcul de toute la session par le moteur (nouvelle exécution, la précédente conservée, journal `CALCUL_EXECUTE`), sans changement d'état. Sans copie de l'étudiant pour la matière, ou si la note proposée est la note actuelle, la décision est refusée (422) ; si le recalcul est impossible, rien n'est enregistré (409 `CALCUL_IMPOSSIBLE`). Les documents déjà édités qui portent la note (PV, listes de résultats, relevés de la session ou de l'inscription, édités avant la décision, dont les filtres désignent la matière, l'UE ou la formation de l'étudiant) sont listés « à rééditer » dans la vue de la requête ; ils restent archivés tels quels, aucune réédition n'est automatique. Le recalcul est synchrone (comme le changement de mode de calcul et les décisions du jury) : la file des tâches n'est pas utilisée.

**Demandes de correction (RG-57, É-30)** : de « Ouverte » à « Délibérée », un en-tête de copie, une note d'examen ou une note de TD se corrige sur demande motivée, appliquée par le responsable des examens (actions `DEMANDER_CORRECTION` et `APPLIQUER_CORRECTION` de la table des états). Elles sont refusées en « Publiée » et « Verrouillée », ou dès qu'un PV définitif de la session est édité : les requêtes des étudiants prennent le relais. Une correction appliquée sur une épreuve contrôlée annule le pointage concerné (RG-31) tant que l'anonymat n'est pas levé ; appliquée après le calcul, la demande porte « recalcul requis ».

**Mode de calcul (RG-65, É-13)** : le responsable des examens choisit à la création de la session normale le calcul de la note finale de matière (pondéré, par défaut, ou moyenne simple) ; le rattrapage le reprend. L'action `CHANGER_MODE_CALCUL` (F-76 E, motif obligatoire, journal `SESSION_MODE_CALCUL_CHANGE`) est permise de « Ouverte » à « Délibérée », sur la session normale seulement ; l'état ne change pas ; si la session a déjà une exécution du calcul, elle est recalculée dans la même transaction (nouvelle exécution) et, si le recalcul est impossible, rien n'est changé (409 `CALCUL_IMPOSSIBLE`). Après la publication : 409 `ETAT_SESSION_INVALIDE`.

**Cohérence des effectifs (RG-58, É-10, É-12)** : pendant la saisie et jusqu'au contrôle, l'application compare pour chaque épreuve les inscrits attendus, les solvables (autorisés à composer), les présents (RG-56), les copies et les en-têtes rattachés, et signale chaque écart (`GET /epreuves/{id}/coherence`, `GET /sessions/{id}/coherence`). Ces alertes ne changent aucun état et n'ajoutent aucun refus : les blocages restent ceux de RG-56. Pour une copie sans étudiant, le seul inscrit attendu sans en-tête est proposé ; à partir de deux copies, ou de plusieurs candidats, le responsable des examens tranche et rattache (F-20 V, motif). Lecture seule : rien n'est écrit ni journalisé.

**Circuit de validation des saisies d'examen (RG-56, RG-59, RG-60, DA-56)** : l'opérateur des en-têtes saisit d'abord le nombre d'émargés de la feuille de présence, puis les en-têtes, et valide ; l'opérateur des notes saisit les notes et valide. Les écarts émargés / copies / notes sont des alertes portées par l'épreuve, sans refus. Le responsable des examens renvoie alors l'opérateur concerné avec un motif (`POST /epreuves/{id}/renvoyer-saisie`, action `RENVOYER_OPERATEUR` : une session contrôlée revient en saisie ; l'autre opérateur garde sa validation), ou lève l'anonymat malgré les alertes avec un motif conservé sur l'épreuve (`levee` : date, motif, alertes) pour la zone « Observations » des PV.

<!-- inclure: parties/35-cycle-de-vie.md -->

## 8. API REST

L'interface et le serveur communiquent uniquement par une API REST en JSON, documentée automatiquement (OpenAPI) et versionnée sous `/api/v1`.

**Conventions**

- Ressources au pluriel, en minuscules : `/api/v1/inscriptions/{id}/paiements`.
- Lecture par GET, création par POST, modification par PATCH ; aucune suppression physique des notes, paiements, décisions, requêtes et notifications (une annulation est un POST motivé).
- Les actions de cycle de vie sont des sous-ressources explicites : `POST /sessions/{id}/lever-anonymat`, `/calculer`, `/publier`, `/verrouiller`, `/rouvrir`.
- Toute écriture sensible exige un champ `motif` lorsqu'elle corrige une valeur existante.
- Concurrence : chaque ressource modifiable porte un numéro de version ; une modification sur une version périmée est refusée (409), ce qui évite d'écraser la saisie d'un collègue.
- Erreurs au format uniforme : code stable, message dans la langue de l'utilisateur (français ou anglais), champ concerné.
- Listes paginées et filtrables (`?niveau=L1&filiere=GES&page=2`).

**Ressources principales**

| Ressource | Opérations | Profils (voir DR3) |
| --- | --- | --- |
| `/annees` (création, `valider`, `cloturer`, `dupliquer`), `/formations` (et `/{id}/ues`, `/{id}/maquette`, `/{id}/valider-maquette`), `/ues`, `/matieres` | Lecture, création, modification, duplication, ouverture et clôture d'année | GS ; RF ouvre et clôture l'année |
| `/jeux-regles` (`soumettre`, `valider`, `tester`, `schema`) | Versions du jeu de règles : brouillon, soumission, validation ; calcul d'essai | GS ; RE valide |
| `/enseignants`, `/affectations` (`valider`, `reprendre`, `/{id}/cloturer`, `/{id}/annuler`) | Fiches des enseignants ; affectations aux matières proposées, validées ou refusées en lot, clôturées, annulées, reprises d'une année sur l'autre | GS ; RF valide ; ENS lit les siennes |
| `/imports` (étudiants, notes de TD, acquis et dettes, arriérés, maquette) | Dépôt du fichier, aperçu et rapport, validation ; le droit dépend du type (ETUDIANTS F-07, NOTES_TD F-17, ACQUIS_HISTORIQUES F-59, et F-58 si le fichier porte des dettes, ARRIERES F-07, PARAMETRAGE F-71) | GS, OSE |
| `/parametrage/modele`, `/parametrage/modele/apercu` | Classeur de paramétrage (É-27) ; aperçu de ses feuilles (colonnes, nature, premières lignes) avant le téléchargement, sans journal | F-71 L |
| `/etudiants` | Lecture, recherche ; création de secours | Tous en lecture ; GS |
| `/etudiants/{id}/resultats` | Onglet « Notes et résultats » de la fiche : par année et par session, résultats de la dernière exécution du calcul, notes de TD, notes d'examen dont l'anonymat est levé ; retenue active signalée, résultats retenus servis avec F-62 L seulement (DA-68) | F-60 L (enseignant : ses matières) |
| `/inscriptions`, `/inscriptions/{id}` (situation financière), `/inscriptions/rappel/{etudiantId}`, `/inscriptions/{id}/paiements`, `/paiements/annulations`, `/paiements/{id}/certifier`, `/annuler`, `/valider-annulation`, `/refuser-annulation` | Inscription annuelle, avec le rappel de la dernière année et de l'arriéré avant l'enregistrement (F-11 E), situation et historique des paiements (RG-42), enregistrement et certification des reçus ; annulation demandée par la scolarité, listée (`/paiements/annulations`, F-13 V), validée ou refusée par le responsable de la faculté ; un reçu qui atteint le seuil de publication lève les retenues et régularise les moratoires dans sa transaction (DA-37) | GS ; RE et RF en lecture ; RF valide les annulations |
| `/autorisations`, `/autorisations/export.xlsx` | Listes d'autorisation à composer par semestre (RG-08, RG-09, RG-29) ; export Excel dans la langue de l'utilisateur | GS, OSE, RE, RF en lecture ; export : même droit (F-15 L) |
| `/inscriptions/{id}/programme`, `/etudiants/{id}/acquis` | Génération, ajout de dettes, dispenses, validation ; acquis historiques | GS ; RE valide |
| `/acquis/a-valider`, `/acquis/valider`, `/programmes/generer` | Acquis importés en attente, regroupés par PV ; validation de tout un PV (DA-84) ; programmes d'une formation, d'un niveau ou d'une année | RE valide (F-59 V) ; GS génère (F-58 E) |
| `/parcours?niveau=&annee=`, `/parcours/impression?niveau=&annee=&langue=` | Liste des parcours d'un niveau (É-22) : niveaux de l'année, compteurs, limites des dettes (RG-22) et trois sections (redoublants du niveau avec reprises, dispenses, redoublements et alerte RG-25 ; dettes portant sur des matières du niveau ; passages conditionnels vers le niveau supérieur), sans aucune note ; impression PDF directe de la même liste (DA-78) | GS, RE, SJ, RF (F-58 L) |
| `/preinscription/campagnes`, `/preinscription/dossiers`, `/preinscription/dossiers/{id}/pieces`, `/preinscription/dossiers/{id}/valider` | Campagne, saisie et contrôle des dossiers, pièces, validation avec attribution du matricule | GS ; le responsable de la faculté ouvre la campagne |
| `/etudiants/{id}/corrections` | Demande et validation de correction d'identité | GS ; le responsable de la faculté valide |
| `/inscriptions/{id}/moratoires`, `/moratoires` | Moratoires (statut `EXPIRE` calculé à la lecture après l'échéance, DA-65) | GS ; le responsable de la faculté valide |
| `/moratoires/{id}/pieces-jointes`, `/moratoires/{id}/pieces-jointes/{pieceId}` | Pièce jointe d'une demande (PDF, PNG ou JPEG, 10 Mo au plus, reconnu au contenu ; 422 sinon, 409 sur une demande close), journal `MORATOIRE_PIECE_JOINTE_DEPOSEE` ; consultation du fichier dans le navigateur | GS dépose (F-61 E) ; RF, RE, GS lisent (F-61 L) |
| `/retenues?session=&annee=&statut=`, `/retenues/{id}/lever` | Liste des résultats retenus (actifs ou levés, levée automatique ou manuelle) ; levée manuelle motivée, journalisée, jamais de suppression (409 `ETAT_INVALIDE` si déjà levée) | GS, RE, SJ, RF lisent (F-62 L) ; RF lève (F-62 V) |
| `/sessions` et ses actions | Cycle de vie (section 7) | RE, SJ |
| `/notifications`, `/notifications/non-lues`, `/notifications/{id}/lu`, `/notifications/tout-lu` | Mes notifications (circuit OSE / OSN / RE, DA-66) : liste des 50 plus récentes, nombre non lu, lecture marquée par compte | Tout compte connecté (les siennes seulement) |
| `/sessions/{id}/pv-provisoire` | PV provisoire d'une session délibérée (rattrapage) : CALCULEE → PV_PROVISOIRE ; motif obligatoire, version lue | RE (F-33 E) |
| `/sessions/{id}/decisions` | Lecture (F-34 L) et enregistrement d'une décision collective du jury (RG-13), suivi du recalcul par le moteur dans la même transaction ; la référence est la matière (NOTE_EXAMEN, MATIERE), l'UE (UE) ou la formation (SEMESTRE, CREDITS_ANNUELS) visée, vérifiée dans l'année de la session (422), et les crédits annuels ne se décident qu'en session du semestre 2 (422, DA-76) ; chaque décision lue porte sa référence lisible (code et intitulé de la matière, de l'UE ou de la formation ; `null` pour une décision sur toute la session) et son auteur (É-15) | SJ (F-34 E) |
| `/sessions/{id}/resultats/credits` | Statistiques annuelles des crédits d'une formation (RG-28), rangées par le moteur avec la dernière exécution d'une session du semestre 2 : fiche de préparation du jury (É-15, DA-76) | RE, SJ, RF (F-30 L) |
| `/sessions/{id}/elements-deliberation`, `/sessions/{id}/elements-deliberation/fichier` | Éléments de délibération signés (W-07 étape 4, DA-75) : dépôt unique de la référence et du PDF signé par le jury (F-34 E, multipart, action `DEPOSER_ELEMENTS_SIGNES` : session délibérée, publiée ou verrouillée), lecture et téléchargement (F-34 L) ; journal `ELEMENTS_DELIBERATION_DEPOSES` |
| `/jurys`, `/jurys/{id}`, `/jurys/{id}/listes`, `/jurys/listes/{id}/actualiser`, `/jurys/listes/{id}/valider`, `/jurys/listes/{id}/signee` | Jury de synthèse (RG-44, W-09, DA-75) : création (F-41 E), lecture (F-43 L), liste initiale, additive après requêtes ou rectificative (F-43 E, motif obligatoire hors initiale), actualisation d'un brouillon, validation d'une rectificative (F-43 V, quatre yeux), dépôt du PDF signé qui fige la liste (F-43 E, multipart) et téléchargement (F-43 L) |
| `/sessions/{id}/deliberer` | Clôture de la délibération : PV_PROVISOIRE → DELIBEREE ; motif obligatoire | SJ (F-34 E) |
| `/sessions/{id}/publication/demande` | Demande de publication motivée (W-07 étape 6, DA-63) ; une seule en attente ; version lue | RE (F-40 E) |
| `/sessions/{id}/publication/refus` | Refus motivé de la demande en attente (W-07 étape 7) ; la demande est close, la session inchangée | RF (F-40 V) |
| `/sessions/{id}/publication/apercu` | Nombre de retenues par motif que la publication créerait (rien n'est écrit) et demande en attente | RE, RF (F-40 L) |
| `/sessions/{id}/publier` | Publication d'une session calculée (ou délibérée), sur une demande en attente, avec création des retenues dans la même transaction (RG-30, DA-63) ; motif obligatoire, version lue | RF (F-40 V) |
| `/sessions/{id}/verrouiller` | Verrouillage d'une session publiée avec création des acquis dans la même transaction (RG-26, DA-67), un seul acquis actif par étudiant, année, matière ou UE (la session normale et le rattrapage portent les mêmes matières validées) ; motif obligatoire, version lue ; refusé (422) avant la date limite des requêtes ou tant qu'une requête reste à traiter | RE (F-36 V) |
| `/sessions/{id}/reouverture/demande` | Demande de réouverture d'une session verrouillée, motif obligatoire, une seule en attente ; refusée dans une année clôturée ; responsable de la faculté notifié (RG-14) | RE (F-78 E) |
| `/sessions/{id}/reouverture/refus` | Refus motivé de la demande en attente, jamais par son auteur ; session inchangée ; demandeur notifié | RF (F-78 V) |
| `/sessions/{id}/reouverture/apercu` | Demande en attente, acquis annulés, état d'arrivée, année clôturée (lecture) | F-78 L |
| `/sessions/{id}/rouvrir` | Réouverture sur la demande en attente, jamais par son auteur (retour à « Délibérée » pour le rattrapage, « Calculée » pour la session normale) ; refusée dans une année clôturée ; acquis de la session annulés avec le motif, jamais supprimés (DA-67) | RF (F-78 V) |
| `/requetes` | POST : enregistrement d'une requête sur une session publiée, avant la date limite (date de la session, sinon publication + `delaiRequetesJours`) ; GET : liste filtrable (session, matière, inscription, statut) | GS (F-37 E) ; GS, RE, RF (F-39 L) |
| `/requetes/{id}` | Détail d'une requête (date limite comprise) ; pour une requête fondée avec une note : `correction` (ancienne et nouvelle note, version de la note, référence du recalcul, documents à rééditer) | GS, RE, RF (F-39 L) |
| `/requetes/{id}/traiter` | Décision « Fondée » (note proposée) ou « Non fondée », motif obligatoire, version lue, journal ; fondée avec une note : nouvelle version de la note d'examen et recalcul de la session dans la même transaction (RG-15) ; session publiée seulement | RE (F-38 V) |
| `/sessions/{id}/epreuves`, `/epreuves/{id}`, `/epreuves/{id}/intervalle`, `/epreuves/{id}/inscrits`, `/epreuves/{id}/presents`, `/epreuves/{id}/terminer-en-tetes`, `/terminer-notes`, `/pointage-associations`, `/pointage-notes` | Épreuves, plages, nombre de présents (RG-56, écart bloquant), encart d'identification, fins de saisie, double contrôle | OSE, OSN, RE |
| `/epreuves/{id}/copies`, `/copies/{id}/annuler`, `/copies/{id}/rattacher` | Saisie des en-têtes de copies ; annulation et rattachement motivés | OSE (numéros seuls) ; correspondance complète au seul droit F-20 V (RE) |
| `/epreuves/{id}/coherence`, `/sessions/{id}/coherence`, `/epreuves/{id}/sans-en-tete` | Cohérence des effectifs d'une épreuve (RG-58) : cinq nombres, quatre contrôles et suite à donner aux copies sans étudiant, en nombres et en codes seulement ; inscrits attendus sans en-tête rattaché, sans numéro d'anonymat | Cohérence : OSE, OSN, RE (F-28 L) ; inscrits sans en-tête : OSE, RE (F-20 L), refusés avant la levée à qui a saisi des notes de l'épreuve |
| `/epreuves/{id}/notes`, `/copies/{id}/note` | Grille anonyme et saisie des notes d'examen (nouvelle version à chaque correction) | OSN |
| `/sessions/{id}/controler`, `/renvoyer-saisie`, `/lever-anonymat` | Contrôle et levée d'anonymat (É-12) | RE |
| `/notes-td`, `/matieres/{id}/notes-td` (`/{inscriptionId}`, `/{inscriptionId}/historique`, `/{inscriptionId}/corriger`, `/terminer`, `/valider`, `/fiche`) | Liste des matières avec TD, grille nominative, saisie (nouvelle version à chaque écriture), historique, fin de saisie, validation, correction après validation ; fiche de notation à remplir à la main, en PDF (F-19 L) ; import par `/imports` (type NOTES_TD) | OSE ; RE valide et corrige après validation ; ENS lit ses matières (saisie si `saisieTdParEnseignant`) |
| `/sessions/{id}/calculer`, `/sessions/{id}/suivi`, `/sessions/{id}/rattrapage` | Calcul (exécution avec empreintes), suivi de la session (É-13), création de la session de rattrapage | RE ; OSE, OSN en lecture du suivi |
| `/sessions/{id}/resultats`, `/sessions/{id}/resultats/ue`, `/sessions/{id}/resultats/credits` | Lecture des résultats calculés par matière, par UE et semestre ; statistiques annuelles des crédits d'une formation | RE, SJ, RF, GS ; ENS pour ses matières |
| `/sessions/{id}/decisions` | Décisions collectives et individuelles, aperçu de l'effet | SJ |
| `/requetes` | Enregistrement, traitement | GS, RE |
| `/editions` (`catalogue`, `verification`, `/{id}`, `/{id}/fichier`) | Demande d'un document (tâche différée), suivi, téléchargement, vérification d'une référence ; documents de l'étudiant (reçu d'un paiement, certificat de scolarité, relevé de notes) demandés depuis É-07 ou, pour le relevé en masse, depuis É-17 | Selon le document (F-42, F-43, F-29… et F-44) |
| `/statistiques` | Tableaux agrégés | GS, RE, RF |
| `/utilisateurs`, `/utilisateurs/{id}/affectations`, `/affectations-profils`, `/habilitations` | Gestion des comptes (création avec mot de passe provisoire, modification, désactivation, activation, réinitialisation, déblocage, suppression selon RG-46) et des profils (attribution, retrait, validation) | ADM ; RF valide les profils RE et SJ `AffectationDemande.profils` : rôles choisis d'un profil composé (Agent CISI). `POST /affectations-profils/{id}/valider` (F-53 V, motif du Doyen obligatoire pour un cumul incompatible) et `POST /affectations-profils/{id}/refuser` (F-53 V, motif obligatoire) ; `GET /habilitations` sert `cumulsAValider` (DA-68). |
| `/etablissement`, `/etablissement/versions`, `/etablissement/logos`, `/etablissement/apercu`, `/etablissement/apercu/rendu`, `/etablissement/entete-public` | Version en vigueur, brouillons, soumission, validation, logos, données de l'aperçu et aperçu rendu (PNG ou PDF) ; en-tête de la page de connexion sans connexion | GS ; RF valide ; RE en lecture |
| `/journal` | Consultation filtrée | ADM, RF ; RE pour les examens |
| `/referentiel/cycles`, `/niveaux`, `/filieres`, `/specialites` | Listes du référentiel (intitulés français et anglais) pour les listes déroulantes | Tout compte connecté |
| `/tableau-de-bord` | Cartes « À faire » calculées par le serveur, chacune attachée à un droit (DA-49) ; sessions de l'année ; indicateurs clés ; « à qui le tour » : étape de chaque épreuve en cours du circuit des examens et droit attendu (DA-72) | Tout compte connecté ; contenu selon ses droits |

## 9. Sécurité et traçabilité

La sécurité vise d'abord l'intégrité des notes : personne, administrateur compris, ne doit pouvoir modifier un résultat sans laisser de trace.

| Domaine | Mesure |
| --- | --- |
| Authentification | Comptes nominatifs ; mots de passe hachés en argon2id (DA-26) ; 10 caractères minimum, une lettre et un chiffre, différent de l'identifiant ; changement obligatoire à la première connexion, appliqué par le serveur (seules les routes du compte connecté répondent) ; blocage de 15 minutes après 5 échecs consécutifs, même avec le bon mot de passe ; au plus 20 tentatives par minute et par adresse IP ; message d'échec identique pour un identifiant inconnu et un mauvais mot de passe ; session par jeton aléatoire de 256 bits dans un cookie `HttpOnly`, `SameSite=Strict`, `Secure` en production, dont seule l'empreinte est en base, expirant après 30 minutes d'inactivité (DA-29) ; chaque tentative journalisée (CONNEXION_REUSSIE, CONNEXION_ECHOUEE, COMPTE_BLOQUE, CONNEXION_REFUSEE) |
| Habilitations | Chaque route déclare son accès (`@Droit('F-xx', niveau)`, `@Connecte()` ou `@Public()`, DA-28) ; un garde global, appliqué à toutes les routes, refuse une route sans déclaration, exige la session, puis le droit lu dans `habilitations.yaml` (fichier validé au démarrage) ; les périmètres (ENS : ses matières, et pour les étudiants ceux dont le programme porte une de ses matières sur une ligne non annulée et non dispensée ; RE : les examens au journal) et l'état de la session d'examen sont vérifiés par chaque service ; un test parcourt toutes les routes de l'application et, pour chaque profil, vérifie l'accès accordé ou le refus 403 ; le menu latéral n'affiche un écran en lecture seule que pour les profils qui le citent dans `menu_lecture` (DA-79), sans changer les droits |
| Falsification de requête | Cookie `SameSite=Strict` et refus (403 `ORIGINE_REFUSEE`) de toute écriture dont l'en-tête `Origin` diffère de l'hôte de l'application (DA-29) ; Nginx doit transmettre l'en-tête `Host` d'origine |
| Incompatibilités | Vérifiées à chaque attribution de profil, d'après `habilitations.yaml` (partie 86) : en mode `STRICTE`, un cumul interdit est refusé (409 `PROFILS_INCOMPATIBLES`) ; en mode `EQUIPE_REDUITE` (RG-50), il est permis, journalisé (`CUMUL_SIGNALE`) et signalé au responsable de la faculté ; un cumul sous condition exige un motif de dérogation et est signalé ; le profil composé « Agent CISI » s'attribue en une fois ; les profils RE et SJ restent sans effet (ni à la connexion ni dans `/moi`) tant que le responsable de la faculté ne les a pas validés (DA-35) En `EQUIPE_REDUITE`, un cumul incompatible (`separation.approbation_rf: TOUS`) laisse les profils attribués sans effet, au garde comme à la connexion, jusqu'à la validation expresse du Doyen avec motif ; le Doyen peut aussi refuser (DA-64). |
| Comptes | Créés par l'administrateur sans mot de passe saisi : mot de passe provisoire tiré au hasard, renvoyé une seule fois, jamais enregistré en clair ni journalisé, changement imposé à la première connexion ; désactivation, réinitialisation et suppression ferment les sessions ouvertes dans la même transaction ; ni son propre compte, ni le dernier administrateur actif (compte qui détient F-52 E) ne peuvent être désactivés ou supprimés ; un compte qui a servi n'est supprimé que logiquement, son identifiant n'est jamais réattribué (RG-46) |
| Anonymat | Les écrans et l'API de saisie ne renvoient que le numéro de copie ; la correspondance avec l'étudiant n'est servie qu'au responsable des examens ; la cohérence des effectifs (RG-58) ne sert que des nombres, et la liste des inscrits sans en-tête ne porte aucun numéro d'anonymat |
| Intégrité | Notes, paiements et décisions en versions successives ; contraintes en base (bornes, unicités) en plus des contrôles applicatifs |
| Journal d'audit | Écrit dans la même transaction que l'opération ; table en ajout seul, protégée par des droits PostgreSQL qui interdisent la modification et la suppression au compte de l'application ; **chaque ligne chaînée à la précédente par une empreinte SHA-256**, vérifiée chaque nuit et ancrée hors de la base (C17, DA-20) : une modification faite directement en base devient visible |
| Statut des documents | Chaque document, PDF ou Excel, porte sa référence et « DOCUMENT PROVISOIRE » ou « DOCUMENT DÉFINITIF » en toutes lettres (DA-82) ; la vérification d'une référence affiche ce statut |
| Documents définitifs | Référence unique et empreinte du PDF archivé ; un document papier se vérifie par sa référence dans le centre des éditions (É-17) |
| Double authentification | Proposée pour les profils qui valident et publient (RE, RF, ADM) : code à usage unique d'une application d'authentification (TOTP), sans Internet (Q75) |
| Transport | HTTPS sur le réseau local avec un certificat interne ; aucun port exposé à Internet |
| Entrées | Validation systématique des données reçues ; fichiers importés limités en taille et en type, analysés sans exécution de macros |
| Données personnelles | Exports nominatifs réservés aux profils prévus et journalisés ; copie de recette anonymisée ; principes de la loi n° 2024/017 du 23 décembre 2024 appliqués (Livre 9, « Protection des données personnelles ») |
| Menaces | Quinze menaces analysées et cotées (méthode STRIDE, probabilité × impact) avec leurs mesures et le risque résiduel ; plan de réponse à incident en cinq phases (Livre 9) |
| Langue | La langue choisie par l'utilisateur n'a aucun effet sur les droits ; un message d'erreur traduit garde le même code, qui seul sert aux contrôles et au journal |
| En-têtes HTTP | En-têtes de sécurité posés par helmet (type de contenu strict, protection contre l'intégration dans un cadre, politique de sécurité du contenu…), en-tête `X-Powered-By` retiré |
| Journaux techniques | Une ligne par requête (méthode, route, statut, durée, corrélation, utilisateur, profils, corps, erreur) ; secrets toujours masqués ; notes, noms et matricules masqués en production, en clair en développement sur données fictives ; démarrage refusé si la production est réglée en clair (partie 96, P9, DA-27) |
| Comptes techniques | La base n'est accessible qu'au conteneur de l'application ; mots de passe techniques hors du code source |


<!-- inclure: parties/86-compatibilite-profils.md -->

## 10. Imports, exports et éditions

**Imports en quatre temps** (étudiants, notes de TD, acquis et dettes, arriérés, maquette)

1. Dépôt du fichier Excel ou CSV selon un modèle téléchargeable depuis l'application ; fichier conservé dans un lot d'import.
2. Contrôle ligne par ligne : colonnes attendues, formats, bornes, matricules connus, doublons ; aucune écriture en base à ce stade.
3. Aperçu : lignes acceptées, lignes rejetées avec leur motif, et pour une mise à jour, les différences avec les données existantes.
4. Validation par l'utilisateur : écriture en une seule transaction, journalisée ; en cas d'erreur, rien n'est écrit.

La préinscription étant désormais gérée dans l'application (É-23), l'import d'étudiants sert à la reprise des données de SYGETU et, en phase 1, au chargement du registre des inscrits de la faculté. L'exécution refait l'analyse dans sa transaction : si la base a changé depuis l'aperçu, rien n'est écrit et une nouvelle analyse est demandée. Un import ne modifie jamais l'identité d'un étudiant déjà enregistré (invariant 13) : la différence est signalée et se corrige par une correction d'identité (É-24). Les fichiers déposés sont conservés sous `CHEMIN_STOCKAGE/imports/`, nommés par l'identifiant du lot, avec leur empreinte. Le format exact des fichiers de reprise et de la plateforme de TD sera fixé dès réception d'exemples (questions Q11 et Q12). L'import accepte une table de correspondance de colonnes, pour s'adapter à un fichier qui change sans modifier le code.

**Statut de l'inscription à l'import (É-05, RG-19, 24/12/2026)** : la colonne facultative STATUT donne le statut de l'inscription (nouveau, redoublant, passage conditionnel), dont dépend le programme. Un ancien matricule sans statut est inscrit « nouveau » et signalé. Le statut d'une inscription existante change par un nouvel import, avec une ligne de journal, tant qu'aucune ligne de programme n'existe ; la condition est revérifiée à l'écriture. Le dépôt pour une année sans jeu de règles en vigueur est refusé avant la création du lot. L'ordre de reprise devient : étudiants avec leur statut, acquis historiques et leur validation, puis génération et validation des programmes.

**Liste des parcours d'un niveau (É-22, 23/12/2026, DA-78)** : imprimée par `GET /parcours/impression` en A4 paysage avec le gabarit commun des listes, l'en-tête et le pied de l'établissement en vigueur ; titres, sections et colonnes tirés des catalogues (`editions.parcoursNiveau.*`) dans la langue demandée ; PDF rendu dans la réponse, non archivé.

**Fiche de notation des TD (É-09, 24/12/2026)** : `GET /matieres/{id}/notes-td/fiche` suit la même impression directe (A4 portrait, `editions.ficheNotationTd.*`). Étudiants de la grille, barème du jeu de règles, cases toujours vides ; ni archivée ni comptée dans les réimpressions de RG-53, qui ne concernent que la liste de contrôle `NOTES_TD`.

**Dettes d'un PV et arriérés (É-05, RG-22, RG-42, 24/12/2026, DA-83)** : le fichier des acquis porte une colonne facultative RÉSULTAT. Une matière NV est cherchée par son code dans les niveaux inférieurs du même cycle, pour l'année du lot (spécialité de l'étudiant d'abord, puis sa filière ; plusieurs réponses : ligne rejetée), et devient une ligne `DETTE` du programme par `ProgrammeService.ecrireDette`, la fonction de l'écran É-22, dans la transaction de l'import. Pour un redoublant, une matière NV de son niveau n'écrit rien : sans acquis, elle est reprise (RG-19). Le type `ARRIERES` crée l'inscription d'une année antérieure et son reçu de première tranche ; le solde devient l'arriéré calculé par la situation financière, et s'encaisse comme tout reçu. Droits de l'année due : son jeu de règles, à défaut celui de l'année ouverte. Les modèles de ces deux fichiers portent des listes déroulantes et une feuille « Mode d'emploi », que l'import ne lit pas. Ordre de reprise : étudiants avec leur statut, acquis et dettes, validation des acquis, arriérés, génération puis validation des programmes.

**Année antérieure reprise après l'année en cours (24/12/2026, DA-84)** : l'ordre des dépôts est libre. Un étudiant déjà inscrit dans une année plus récente est retrouvé par son matricule : l'import ajoute l'inscription et les paiements de l'année antérieure, et ne remplit que les cases vides de ses données complémentaires. Après le fichier des acquis et des dettes, « Générer les programmes du niveau » recalcule les dispenses et les reprises des programmes non validés.

**Acquis historiques (É-05, É-22, F-59, RG-26, 23/12/2026)** : type `ACQUIS_HISTORIQUES`, une ligne par acquis repris d'un PV antérieur à l'application (matricule, année d'acquisition, niveau UE ou MATIERE, code, note retenue, note de TD et crédits facultatifs, référence du PV). Chaque ligne passe les contrôles de la saisie à l'écran (schéma `AcquisCreationSchema` partagé, acquis non annulé de même niveau et même code refusé) ; matricule inconnu et doublon dans le fichier sont rejetés. Import partiel : les lignes acceptées créent des acquis `HISTORIQUE` en attente de validation, journalisés `ACQUIS_HISTORIQUE_SAISI` avec le lot ; le responsable des examens les valide ou les annule ensuite un par un depuis le parcours de l'étudiant (F-59 V, quatre yeux). Le modèle téléchargeable porte les colonnes attendues.

**Paramétrage par modèle Excel (É-27, RG-45, I1-13)** : le classeur généré (`GET /parametrage/modele`) porte une version de modèle et l'identifiant de l'année dans sa feuille « Lisez-moi » ; au rechargement (`POST /imports`, type `PARAMETRAGE`), la structure est contrôlée (feuilles connues, colonnes du modèle dans l'ordre, en français ou en anglais), puis chaque feuille est analysée si l'utilisateur a le droit E de l'écran qu'elle remplace ; une ligne est reconnue par son code métier ; une cellule facultative vide ne change rien et une ligne absente ne supprime rien. L'exécution applique tout en une transaction, dans l'ordre formations, UE, matières, règles, enseignants, affectations, comptes, après avoir refait l'analyse (DA-50). Dans une année sans jeu de règles, le modèle pré-rempli propose les valeurs par défaut, et la relecture prend le type de chaque valeur dans ce jeu par défaut (24/12/2026). La feuille Enseignants relie un enseignant à un compte existant par son identifiant ; un classeur sans cette dernière colonne reste accepté (24/12/2026).
**Paramétrage par modèle Excel (É-27, RG-45, I1-13)** : le classeur généré (`GET /parametrage/modele`) porte une version de modèle et l'identifiant de l'année dans sa feuille « Lisez-moi » ; au rechargement (`POST /imports`, type `PARAMETRAGE`), la structure est contrôlée (feuilles connues, colonnes du modèle dans l'ordre, en français ou en anglais), puis chaque feuille est analysée si l'utilisateur a le droit E de l'écran qu'elle remplace ; une ligne est reconnue par son code métier ; une cellule facultative vide ne change rien et une ligne absente ne supprime rien. L'exécution applique tout en une transaction, dans l'ordre identité de l'établissement (feuilles Établissement et Signataires), année, cycles, niveaux, filières, spécialités, formations, UE, matières, règles, enseignants, salles, affectations, comptes, après avoir refait l'analyse (DA-50). Les feuilles ajoutées le 23/12/2026 suivent les circuits des écrans qu'elles remplacent : un changement de l'identité ou des signataires crée une nouvelle version de l'établissement à l'état « soumise » (jamais validée par le fichier ; le responsable de la faculté la valide sur É-21, pas par son auteur), à partir de la version en vigueur dont elle reprend les logos, la disposition et les éléments automatiques du pied ; une année créée l'est « en préparation » et attend son ouverture par le responsable de la faculté (É-03) ; les dates d'une année existante ne changent pas par fichier ; le code d'un cycle, d'un niveau, d'une filière ou d'une spécialité ne change jamais, son rattachement (cycle, filière) plus dès qu'il a des formations, et « Actif = N » ferme un cycle ou une spécialité ; une salle est reconnue par son nom. La feuille Campagne n'est pas livrée : la préinscription passera par le site de l'université.

**Éditions**

- Chaque document est un gabarit HTML alimenté par les données, converti en PDF par Chromium ; l'en-tête de l'Université d'Ebolowa et de la FSEG, la pagination et les zones de signature font partie du gabarit.
- Les gabarits reproduisent les modèles officiels fournis par la FSEG (Q15) ; ils sont stockés dans le code source et modifiables sans toucher au moteur.
- Les documents officiels (PV définitifs, relevés) portent la référence de l'exécution de calcul et la date d'édition ; une copie du PDF est archivée à chaque édition définitive.
- Les listes s'exportent aussi en Excel, avec en-têtes et filtres.
- **En-tête des documents** : colonne française à gauche, logos au centre (celui de l'université en haut, celui de la faculté en dessous, consigne du 23/12/2026), colonne anglaise à droite. Les lignes sont saisies dans une seule langue ; l'autre colonne est traduite automatiquement (glossaire, puis moteur local), relue et corrigeable dans É-21 (RG-41).
- **Langue des documents** : chaque gabarit est bilingue par construction (libellés tirés des catalogues `fr.json` et `en.json`). Proposition soumise à la FSEG (Q59) : relevés de notes et attestations bilingues (libellés français et anglais côte à côte, comme l'en-tête de l'établissement) ; PV, listes et fiches de délibération édités dans la langue choisie au lancement de l'édition, français par défaut. Les intitulés d'UE et de matières viennent de la maquette ; leur intitulé anglais est proposé automatiquement à la saisie et reste corrigeable (RG-41, Q60).
- Les grands documents (PV d'un niveau entier) sont générés en tâche de fond, avec un indicateur d'avancement, pour ne pas bloquer l'écran.
- **Réalisation (I1-10)** : toute édition passe par la file des tâches différées (`POST /editions` → 202 `{ editionId, tacheId }`, suivi par `GET /taches/{id}`). Les gabarits de `gabarits/` sont du HTML sans logique (substitutions `{{x}}`, `{{{x}}}` et `{{@cle}}` pour un libellé du catalogue) ; un gabarit commun sert les listes (`liste.html`, DA-39). L'en-tête (`_entete.html`) et le pied (`_pied.html`, pied de page de Chromium, « Page x sur y ») sont remplis depuis la version d'`Etablissement` enregistrée avec le document ; les logos sont lus dans `CHEMIN_STOCKAGE/etablissement`. Un document définitif reçoit une référence `SIGLE-CODE-AAAA-NNNN` avant l'impression et son empreinte SHA-256 ; il est rangé sous `CHEMIN_STOCKAGE/editions/AAAA/MM/` et journalisé ; `GET /editions/verification?reference=` le retrouve (vérification journalisée). Un document provisoire porte le filigrane « PROVISOIRE » et est rangé sous `editions/provisoires/`. Le droit d'éditer dépend du type (listes : F-43 E) et s'ajoute à F-44 E (production) ; il est vérifié par le service. Le filtre des résultats retenus (invariant 14) s'applique à la construction des données de tout type déclaré « publié ». **Listes de contrôle de la session (I2-09, DA-47)** : NOTES_TD, LISTE_ANONYMATS et LISTE_NOTES_ANONYMAT sont toujours définitives (référence `SIGLE-CTL-AAAA-NNNN`) ; « Terminer la saisie » d'une épreuve commande sa liste dans la même transaction ; « Réimpression n° k » pour chaque nouvelle édition depuis la dernière fin de saisie ; la liste des anonymats ne se télécharge qu'au droit F-20 V, avec la séparation épreuve par épreuve et le journal de la consultation (DA-42).
- **Statut et référence (24/12/2026, DA-82)** : tout document édité, PDF ou Excel, porte une référence (`SIGLE-CODE-AAAA-NNNN` en définitif, `SIGLE-PROV-AAAA-NNNN` en provisoire) et son statut en toutes lettres : en haut à droite et au pied de chaque page d'un PDF ; sous le titre et au pied de chaque feuille d'un classeur. Seul le définitif est archivé et journalisé. L'export immédiat d'É-08 porte le statut, sans référence.
- **Conformité aux maquettes (14/12/2026, DA-52)** : le PV des notes par matière reproduit la maquette `PV-notes-matiere` (définitif) et `PV-notes-matiere-provisoire` : en-tête, titre « PROCÈS VERBAL DES NOTES », cartouche sur deux colonnes, tableau aux largeurs de la maquette (notes sur deux chiffres, « — » pour une valeur absente), encadrés « Statistiques » et « Répartition des notes par tranches », pied « PV des notes · une page par matière · Réf. calcul » avec la mention du type au centre, filigrane à la forme de la maquette mais portant le sigle de la faculté (« FSEG ») au lieu de « PROVISOIRE » (décision du 14/12/2026) ; mesures en pixels CSS et police Public Sans incluse (partie 50, « Règles de mise en page »). Les autres PV et le relevé de notes (phase 3) suivront leurs maquettes de la même façon.

- **Documents de l'étudiant (16/12/2026, DA-54)** : trois types de document s'ajoutent au centre des éditions (énumération `TypeDocument` : `RECU_PAIEMENT`, `CERTIFICAT_SCOLARITE`, `RELEVE_NOTES` déjà prévu), tous sous F-42 E et F-44 E, en PDF, en français ou en anglais. Le **reçu de paiement** (reçu de la faculté pour un reçu bancaire enregistré, gabarit des listes) et le **certificat de scolarité** (RG-54) sont toujours définitifs et se demandent depuis la situation de l'étudiant (É-07), hors catalogue d'É-17 (`horsCatalogue`). Le **relevé de notes** (maquette G10, RG-55) se demande pour un étudiant (É-07) ou pour tout un niveau (É-17 : année, niveau, spécialité) ; seuls les étudiants aux droits universitaires de l'année entièrement payés, aux résultats non retenus et calculés sont imprimés, une page par étudiant. Les contrôles sont faits à la demande (`POST /editions`, 422 motivé) puis à nouveau à la production. Le relevé ne porte que ce que le moteur produit (invariant 6) : notes, cotes et crédits par matière et UE, moyenne, crédits et moyenne pondérée de chaque semestre, crédits acquis sur l'année ; ni moyenne annuelle ni décision du jury tant que Q7 est ouverte. Certificat et relevé utilisent le gabarit `document-etudiant.html` : une page par document, avec l'en-tête de l'établissement et le numéro du document ; la référence d'un document définitif est attribuée avant sa construction pour y être imprimée (pour un relevé en masse : `<référence>-<rang>`). La ville du lieu de signature vient du catalogue des textes (`editions.documents.ville`), faute de champ dans `Etablissement`.
- **Liste du jury de synthèse (23/12/2026, DA-75)** : type `LISTE_JURY` (hors catalogue, groupe des listes, F-43, PDF paysage et Excel), paramètre `liste`. Le service `ListeJuryService` lit le contenu figé de la liste (jamais les résultats du moment) : référence, « JURY DE SYNTHÈSE DE … / EN DATE DU … / SESSION D'EXAMEN DU … / nature », cartouche, formule, tableau (rang, noms et prénoms, matricule, % CAP, moyenne /20, mention ; ni moyenne /4 ni cote), signatures, filigrane tant que la liste n'est pas signée ; gabarit `gabarits/liste-jury.html` (maquette `docs/maquettes/stitch/liste-jury.html`), en-tête commun injecté. Le PDF signé déposé est enregistré comme document édité définitif (empreinte SHA-256).

**En-tête et pied de page de l'établissement** : aucun en-tête, pied de page ni logo n'est écrit dans les gabarits ; le pied de page (lignes communes, mention propre à chaque type de document, éléments automatiques) se paramètre comme l'en-tête dans É-21. Chaque gabarit appelle un bloc d'en-tête commun, alimenté par la version en vigueur de la table `etablissement` : logos, lignes d'en-tête, sigles, pied de page et signataires. Un changement de logo ou de doyen se fait donc une seule fois, dans l'écran É-21, et s'applique à tous les documents édités ensuite.

**Cartouche des PV** : chaque PV et chaque liste de résultats affiche un cartouche d'identification calculé à partir des données, jamais saisi :

- année académique, semestre et session (normale ou rattrapage) ;
- cycle, niveau, filière ou spécialisation ;
- UE (code, intitulé, crédits) et matières (code, intitulé, coefficient) ;
- enseignant(s) responsable(s) de chaque matière : sur le PV des notes, celui dont l'affectation (validée, ou clôturée depuis) était en cours le jour de l'épreuve de la session, à défaut à la date du calcul (É-19 critère 6, 23/12/2026) ; sur la liste des notes de TD, le responsable en cours à l'édition ;
- statut provisoire ou définitif, date du jury ;
- effectifs et statistiques : inscrits, présents, admis, taux de réussite ;
- date d'édition, référence de l'exécution de calcul, version d'en-tête, pagination « page x sur y », zones de signature.

Le détail par type de PV figure dans le cahier d'analyse (chapitre 9, exigences d'édition).

**Complétude des PV des notes (23/12/2026, RG-63, RG-64)** : le PV des notes par matière ou par UE (`RESULTATS_MATIERE`) est refusé tant qu'une de ses matières n'a pas toutes ses notes d'examen saisies et son anonymat levé, ou que les résultats de la session ne sont pas calculés ; le PV des notes de TD (`PV_NOTES_TD`, par matière, par UE ou par formation et semestre, au style du PV des notes) l'est tant que les notes de TD ne sont pas toutes saisies et validées par le responsable des examens. Le refus (409 `PV_INCOMPLET`) porte la liste de ce qui manque (`params.manques`), affichée sur É-17 (`ManquesPv`). Les PV se tirent au droit F-41 E (RE, GS, SJ, RF) et F-44 E ; l'enseignant les lit pour ses matières (F-41 L, périmètre « matieres »). Une zone « Observations » en bas du PV porte le motif d'une levée d'anonymat faite malgré une alerte : elle est alimentée par la seule fonction `observationsPv` (`apps/api/src/editions/completude-pv.ts`), qui lit `motifLevee` et `alertesLevee` de l'épreuve (RG-60).

**PV par formation (23/12/2026)** : `PV_RECAPITULATIF` récapitule une formation pour une session (un semestre) : une ligne par étudiant classé par la dernière exécution du calcul, moyenne de chaque UE, moyenne du semestre, crédits acquis, décision et mention, sans rien recalculer ; refusé comme le PV des notes tant qu'il est incomplet (RG-63, 409 `PV_INCOMPLET`) ; droits F-41 E et F-44 E ; PDF (A4 portrait) et Excel ; retenues selon `retenue.pvJuryInclutRetenus` (invariant 14). Service `PvFormationService`, sans migration (valeur déjà présente dans `TypeDocument`). Détail : partie 50, G2 bis.

**PV de synthèse (23/12/2026, I3-05, W-09, RG-16, RG-38)** : `PV_SYNTHESE_SEMESTRIELLE` (formation et semestre : notes finales des matières par UE, crédits des UE, moyenne, cote, total et pourcentage des crédits, sans décision), `PV_SYNTHESE_GENERALE` (PV annuel : les deux semestres, moyenne, cote, crédits et pourcentage de l'année, mention, décision de fin d'année) et `PV_RECAPITULATIF_CYCLE` (formation de la dernière année du cycle : moyenne, crédits et année d'obtention de chaque année, total et pourcentage des crédits, moyenne et cote du cycle, mention, décision). Gabarit `pv-synthese.html` en A4 paysage, mesures des maquettes `PV-semestriel`, `PV-annuel` et `PV-cycle` (en-tête de tableau sur deux niveaux, cartouche sur une ligne, légende des UE, tableaux du bilan, zone « Observations ») ; droits F-41 E et F-44 E ; PDF et Excel ; provisoire ou définitif (référence « PV »). Le résultat d'un semestre est celui de la dernière exécution du rattrapage si l'étudiant y figure, sinon celui de la session normale ; les moyennes de l'année et du cycle sont les moyennes du moteur pondérées par les crédits (`moyennePonderee`, `@fseg/calcul`). PV du cycle (29/12/2026) : une année antérieure à l'application est lue dans les acquis repris validés par RE (RG-26, RG-38 ; `syntheseAnneeReprise`) ; les acquis en attente de validation ne comptent pas et sont signalés sous le bilan ; les crédits requis d'un niveau de tronc commun (filière SEG sous une L3 d'une autre filière) viennent de la filière où les étudiants y étaient inscrits. Refusés (409 `PV_INCOMPLET`, motifs `SESSION_ABSENTE`, `SESSION_NON_DELIBEREE`) tant que les sessions des semestres ne sont pas délibérées et calculées ; PV du cycle hors dernière année : 422. Décision de fin d'année et de cycle imprimée « À CONFIRMER » tant que la règle de passage n'est pas fixée (RG-12, Q7). Service `PvSyntheseService`, exporté par le module des éditions : `syntheseAnnuelle(formationId, { publie? })` rend, pour une formation (donc une année), chaque étudiant avec ses deux semestres, la moyenne, la cote, la mention, les crédits capitalisés et leur pourcentage, et la décision de fin d'année (null tant que Q7 n'est pas tranchée), pour les listes du jury de synthèse (RG-44). Sans migration (valeurs déjà présentes dans `TypeDocument`). Détail : partie 50, G2 ter.

**Feuille de présence (23/12/2026)** : `FEUILLE_PRESENCE` s'imprime à la demande par matière (l'épreuve de la session) et, au choix, par formation (paramètre facultatif `formation`) ; colonnes N°, matricule, noms et prénoms, formation, signature à la remise, observations ; en session normale, tous les inscrits de la matière, les non-autorisés signalés « Non autorisé à composer » ; en rattrapage, les admis au rattrapage autorisés seulement. Droits inchangés (F-43 E et F-44 E : GS, RE) ; PDF et Excel ; accessible depuis le centre des éditions (É-17) et depuis chaque épreuve (É-10, É-12). Détail : partie 50.

## 11. Interfaces utilisateur

Les écrans sont conçus pour du personnel non informaticien qui saisit beaucoup : peu de clics, saisie au clavier, contrôles immédiats, et une réponse claire à la question « où en est la session ? ».

**Principes d'interface**

- Un tableau de bord par profil, qui montre d'abord ce qui attend une action (copies sans note, imports à valider, requêtes ouvertes).
- Grilles de saisie au clavier : Entrée passe à la ligne suivante, contrôle du barème à la frappe, enregistrement automatique avec indicateur visible.
- L'état de la session toujours affiché en en-tête ; les actions non permises dans cet état sont désactivées avec leur raison.
- Toute action irréversible ou sensible (lever l'anonymat, publier, verrouiller) demande une confirmation qui rappelle ses conséquences.
- Interface bilingue français / anglais : sélecteur FR | EN dans l'en-tête, bascule immédiate sans perte de saisie, langue mémorisée dans le compte ; tous les textes viennent de catalogues de traduction, aucun n'est écrit en dur. Couleurs sobres, contraste suffisant ; la couleur n'est jamais le seul porteur d'une information (un statut est aussi écrit).
- Un profil s'écrit toujours en toutes lettres suivi de son code, « Responsable des examens (RE) », dans la langue choisie ; le libellé vient de `habilitations.yaml` (décision du 23/12/2026).
- Fonctionne sur un écran d'ordinateur de bureau de 1366 × 768 pixels au minimum ; pas de version mobile en version 1.

**Liste des écrans**

| N° | Écran | Profils | Fonctions |
| --- | --- | --- | --- |
| É-01 | Connexion | Tous | F-52 |
| É-02 | Tableau de bord, dont « À qui le tour » dans le circuit des examens (DA-72) | Tous, contenu selon les droits (DA-49) | — |
| É-03 | Maquette de l'année : formations, UE, matières | GS | F-01 à F-04, F-06 |
| É-04 | Règles d'évaluation de l'année | GS, RE | F-05 |
| É-05 | Assistant d'import (dépôt, aperçu, validation) ; types étudiants, notes de TD et acquis historiques | GS, OSE | F-06, F-07, F-08, F-17, F-59 |
| É-06 | Liste et fiche étudiant ; filtres sans appel refusé (niveaux du référentiel sans F-02, année ouverte en lecture seule sans F-01) ; onglet « Notes et résultats » (F-60) et historique des blocages (F-69) et corrections d'identité (F-65) (DA-68) | Tous selon périmètre | F-09, F-08 bis, F-60 |
| É-07 | Inscription et reçus de paiement | GS | F-11 à F-14 |
| É-08 | Autorisations à composer | GS | F-15 |
| É-09 | Grille de saisie des notes de TD (lignes enregistrées en une requête ; l'enseignant, sans F-02, choisit parmi ses matières) | OSE | F-16, F-18, F-19 |
| É-10 | Saisie des en-têtes de copies ; nombre d'émargés (non modifiable après la validation de la saisie, RG-59) et cohérence des effectifs, étudiant proposé pour une copie sans en-tête (RG-56, RG-58) | OSE, RE | F-20 à F-22 |
| É-11 | Grille de saisie des notes par anonymat | OSN | F-23, F-24 |
| É-12 | Contrôle et levée d'anonymat ; alertes de cohérence des effectifs par épreuve, sans identité (RG-58) | RE | F-25, F-26 |
| É-13 | Suivi de session (état, anomalies, calcul, génération des épreuves manquantes depuis les programmes, RG-19) ; actions de fin de session avec confirmation sensible et motif : PV provisoire, « Délibérer », « Verrouiller », « Rouvrir » (acquis annulés) ; publication en deux étapes (« Demander la publication », puis « Publier » sur la demande en attente ou « Refuser la publication »), avec la demande et l'aperçu des retenues par motif dans les confirmations ; délibération et publication aussi sur la ligne de la liste des sessions (DA-69) | RE ; RF pour la publication et le refus ; SJ pour la délibération | F-27, F-28, F-31, F-33, F-34, F-36, F-40, F-76 |
| É-14 | Résultats par matière et par UE | RE, SJ, ENS, RF | F-29, F-30 |
| É-15 | Séance du jury : PV de la matière, de l'UE ou du semestre de la formation, fiche de délibération par tranches (notes d'examen, moyennes d'UE, crédits annuels), décisions collectives sur toutes les portées (saisie avec confirmation, recalcul relu) et décisions déjà prises (DA-70, DA-76) ; sessions en PV provisoire ou délibérées seulement | SJ (saisie) ; RE, RF (lecture) | F-34 (F-33, F-35, F-36 non servies ici) |
| É-16 | Requêtes : requêtes des sessions de l'année (filtres session, statut, matière, étudiant), enregistrement par la scolarité, détail et historique, traitement « Fondée » ou « Non fondée » avec confirmation et motif ; une requête fondée avec une note corrige la note d'examen et recalcule la session ; le détail montre l'ancienne et la nouvelle note, la référence du recalcul et les documents à rééditer | GS enregistre ; RE traite ; RF en lecture | F-37 à F-39 |
| É-17 | Centre des éditions | Selon le document | F-40 à F-44 |
| É-17 (jury) | Jury de synthèse (`/jurys`, menu Examens) : jurys de l'année, création, listes (initiale, additive après requêtes, rectificative) avec aperçu, document PDF et Excel, dépôt du PDF signé, validation d'une rectificative ; sur É-15, bloc « Éléments de délibération signés » (DA-75) | GS, RE, RF, ENS (lecture) | F-41, F-43, F-34 |
| É-18 | Statistiques | GS, RE, RF | F-45 à F-48 |
| É-19 | Enseignants et salles | GS | F-49 à F-51 |
| É-20 | Comptes, profils, journal | ADM, RF | F-52 à F-55 |
| É-21 | Paramètres de l'établissement : en-tête, logos, signataires, avec aperçu d'un PV ; version soumise renvoyée en brouillon par une demande de correction (bandeau avec le motif) | GS ; RF valide ou demande une correction | F-57, F-77 |
| É-22 | Parcours, acquis et programme de l'étudiant (redoublants, dettes) ; liste `/parcours` par niveau (un onglet par niveau, trois tableaux, impression PDF) | GS ; RE valide | F-58 à F-60 |
| É-23 | Préinscription : campagne, dossiers, pièces, attribution du matricule | GS ; RF ouvre la campagne | F-63, F-64, F-66 |
| É-24 | Corrections d'identité | GS ; RF valide | F-65 |
| É-25 | Moratoires et résultats retenus (onglets « Moratoires » et « Résultats retenus » ; levée motivée par RF, DA-65) ; pièces jointes de la demande dans le détail (dépôt GS, consultation avant décision) | GS ; RF valide | F-61, F-62 |
| É-27 | Paramétrage par modèle Excel : génération du classeur (vide ou pré-rempli), rechargement, analyse feuille par feuille, application en une transaction, validations habituelles | GS ; ADM (comptes) ; RE, RF (lecture) | F-71 |
| É-28 | Préinscription hors ligne (guichet mobile, PWA) et synchronisation ; administration des portables (version 1.1) | GS ; ADM (portables) | F-72 |
| É-29 | Lecture automatique des documents numérisés : dossiers, en-têtes, fiches de report, vérification et confirmation (version 1.1) | GS ; OSE ; OSN | F-73, F-74, F-75 |
| É-30 | Demandes de correction : en-tête de copie, note d'examen, note de TD (appliquées par le serveur) ; maquette et identité de l'établissement (faites par la scolarité, puis marquées traitées) (RG-57) ; déposées depuis É-09, É-10, É-11, É-12, É-03 et É-21 | OSE, OSN, RE, RF déposent ; RE et GS traitent | F-77, F-03, F-57 et section `demandes_correction` |
| É-26 | Tableau de bord de pilotage de la faculté : effectifs, préinscription, paiements, examens, résultats, jury, requêtes, enseignements, évolution sur cinq ans | RF | F-70 |

**Réalisation de l'interface** (`apps/web`, DA-51)

- Un gabarit unique (parcours « le fil de l'année », DA-53) : menu latéral vert de 248 px, rubriques regroupées (Scolarité, Examens, Paramétrage, Administration) et compte en bas ; en-tête de 64 px avec l'année, la session en cours et FR | EN. Le gabarit est construit sur `GET /moi` : une entrée n'apparaît que si le compte a un droit sur une fonction de l'écran **et** si sa phase est livrée (`phaseLivree`, 1 aujourd'hui = incréments 1 et 2). Menu allégé (23/12/2026, DA-79) : avec des droits de lecture seule sur l'écran, l'entrée n'apparaît que si l'un des profils du compte la cite dans `menu_lecture` (`habilitations.yaml`, servi par `GET /moi`) ; la recherche rapide garde tous les écrans permis. Les routes de la phase 1 sont gardées de la même façon (connexion, changement de mot de passe obligatoire, phase, droit) ; un écran pas encore repris affiche « Écran à venir ».
- Les données viennent uniquement de l'API (`/api/v1`) par TanStack Query ; les types des requêtes et des réponses sont ceux de `@fseg/contrats`, partagés avec le serveur, jamais redéclarés ; les textes viennent des mêmes catalogues `fr.json` et `en.json` que les messages du serveur. Aucune donnée simulée dans l'application ; les tests seuls utilisent des réponses de test.
- Mode aperçu de développement (`pnpm --filter @fseg/web dev:apercu`) : sans serveur ni connexion, chaque écran s'affiche vide (structure, états vides, actions) pour le comparer à sa maquette ; aucune requête ne part, aucune action n'est enregistrée ; ce code est retiré de la version de production.
- Chaque écran est comparé à l'image de sa maquette (`docs/conception/images/ecrans/`) par une capture d'écran du mode aperçu ; l'aspect des lignes de données se vérifie au branchement sur le serveur.
- Parcours « le fil de l'année » (15/12/2026, DA-53) : écran de démarrage, connexion sur fond vert avec l'année en grand et des motifs ndop, carte de connexion translucide, repli du panneau vert en menu après la connexion, tableau de bord « Où en est l'année » qui occupe tout l'écran. Seules les données déjà servies sont utilisées (`GET /moi`, `/annees`, `/tableau-de-bord`, en-tête public).
- Documents de l'étudiant (16/12/2026, DA-54) : dans É-07, une carte « Documents de l'étudiant » (certificat de scolarité, relevé de notes) et « Imprimer le reçu » dans le détail d'un reçu ; chacun ouvre une fenêtre qui produit le PDF, l'affiche en entier puis l'imprime ou le télécharge (`?document=` dans l'adresse). Un bouton que la situation ne permet pas reste visible, désactivé, avec sa raison. É-17 propose le relevé de notes en masse par niveau. É-27 est réécrit en langage simple (étapes numérotées « 1 Télécharger le modèle Excel », « 2 Recharger le fichier rempli », options expliquées, rôle de chaque feuille) et montre l'aperçu du classeur (`GET /parametrage/modele/apercu`) : un onglet par feuille, cases colorées comme dans Excel et premières lignes réelles du paramétrage.
- Tous les écrans au même style (15/12/2026, DA-53) : titre en serif et phrase-résumé sous le titre, cartes à contour léger, filtres dans la carte de la liste, badges en pilules, codes (matricule, anonymat, UE, matière) en chasse fixe, pastilles de contexte au-dessus des grilles de saisie. Recherche rapide Ctrl K dans l'en-tête : écrans permis au compte et, avec F-09 L, étudiants (`GET /etudiants`). Un compte sans F-01 reçoit l'année ouverte de `GET /tableau-de-bord`. Les fenêtres centrées restent la règle pour la création et la modification (cadre commun, règle 9) ; la fiche étudiant (É-06) s'ouvre dans une grande fenêtre (80 % de l'écran) avec « Précédent » et « Suivant » (23/12/2026, DA-55, qui remplace le panneau latéral de DA-53). Le menu latéral porte en fond de petits motifs ndop, à peine visibles.
- Paramétrage par fichier (23/12/2026) : É-27 propose les quinze feuilles du serveur (Établissement, Signataires, Année, Cycles, Niveaux, Filières, Spécialités, Salles s'ajoutent ; Campagne non livrée), avec leur phrase d'explication ; les validations demandées après application comprennent la nouvelle version de l'identité et l'ouverture des années créées (responsable de la faculté). É-19 : le nom du responsable imprimé sur le PV des notes est celui du jour de l'épreuve (critère 6) ; les salles se tiennent par le fichier, sans écran.
- Écrans réalisés (phase 1) : É-01 à É-14, É-16, É-17, É-19 à É-22, É-25, É-27. Une action de la maquette sans route au serveur reste visible, désactivée avec sa raison, ou est masquée ; l'écart est noté dans la fiche de l'écran.
- Écrans réalisés (phase 1) : É-01 à É-15, É-17, É-19 à É-22, É-25, É-27. Une action de la maquette sans route au serveur reste visible, désactivée avec sa raison, ou est masquée ; l'écart est noté dans la fiche de l'écran.
- Toutes les routes du serveur utiles aux écrans réalisés sont appelées (vérification du 14/12/2026), dont la vérification de l'intégrité du journal (É-20, `POST /audit/verification`) et l'aperçu imprimé d'un document rendu par le moteur d'édition (É-21, `POST /etablissement/apercu` et `/apercu/rendu`) ; seules restent sans appel les routes techniques (`/sante`) ou en double (`GET /formations/{id}/maquette`, `GET /jeux-regles/schema`).

**Maquettage**

Les maquettes d'écrans sont produites avec un outil de maquettage graphique à partir des descriptions ci-dessous, puis validées avec la FSEG avant le développement. Elles servent de référence visuelle ; le code de production reste écrit avec les composants Mantine, pour garder une interface cohérente et maintenable.

Identité visuelle commune à toutes les maquettes : application web de bureau, sobre et institutionnelle ; charte du système de design retenu dans Stitch, qui reprend la palette du portail officiel de l'Université d'Ebolowa (la première charte, tirée du seul logo, est abandonnée) ; logo : nouveau logo de la FSEG (`docs/conception/modele/logo-fseg.png`), sur pastille blanche sur fond vert : vert forêt #1A4A2E pour la navigation, les boutons principaux et les titres, rubrique active #25633E, or #C9A227 pour les filets d'accentuation et les onglets actifs, fond #F7F7F7 et cartes blanches, texte #1A1A1A, rouge brique #A33A2B pour les erreurs ; police Public Sans ; jetons détaillés dans le cadre commun des écrans (Livre 5) ; menu latéral gauche, en-tête rappelant l'année académique et l'état de la session, avec le sélecteur de langue FR | EN. Les maquettes sont produites en français ; une variante anglaise des écrans les plus denses (saisie, séance du jury) vérifie que les libellés anglais, souvent plus longs ou plus courts, tiennent dans la mise en page.

Exemples de descriptions d'écrans :

- **É-11 Saisie par anonymat** : « Écran de bureau bilingue (affiché ici en français) pour saisir des notes d'examen. En-tête : matière « Microéconomie L1 », session normale semestre 1, état « Saisie ». Tableau de 3 colonnes : numéro d'anonymat, note sur 20, statut (présent, absent). Aucun nom d'étudiant. Compteur « 142 copies, 37 sans note ». Bouton vert « Imprimer la liste de contrôle ». Style sobre, bleu marine et vert. »
- **É-15 Séance du jury** : « Écran de bureau bilingue (affiché ici en français) pour une séance de délibération. À gauche, le PV provisoire d'un niveau (tableau des étudiants et de leurs notes par UE). À droite, un panneau « Décisions du jury » avec un formulaire : matière, borne inférieure, borne supérieure, note attribuée, et un aperçu « 12 étudiants concernés, taux de réussite 61 % → 68 % ». Liste des décisions déjà saisies. Bouton « Produire le PV définitif ». »
- **É-05 Assistant d'import** : « Assistant en trois étapes (affiché en français) : dépôt d'un fichier Excel, aperçu avec lignes acceptées en vert et lignes rejetées avec leur motif, validation finale. Résumé : 512 lignes, 498 acceptées, 14 rejetées. »

Les chiffres et intitulés des exemples servent seulement à remplir la maquette ; ce ne sont pas des données réelles.

## 12. Qualité, organisation du code et intégration continue

**Organisation du dépôt** (un seul dépôt GitHub, prêt à passer sur Gitea, DA-24)

```text
gestion-academique-fseg/
  apps/
    api/          serveur NestJS, un dossier par module métier
    web/          interface React
  packages/
    calcul/       moteur de calcul, sans dépendance à la base
    contrats/     types et schémas partagés entre api et web
  gabarits/       gabarits HTML des éditions
  prisma/         schéma et migrations de la base
  deploiement/    Docker Compose (application seule : docker-compose.yml, production.env.exemple), Nginx, scripts
                  d'installation de PostgreSQL et de sauvegarde
                  docker/<nom>.Dockerfile : une image par fichier, construite et analysée par l'intégration continue
                  (api.Dockerfile : API, Chromium sans interface, migrations au démarrage par api-demarrage.sh ;
                  mises à jour de sécurité de Debian, sans npm ni corepack à l'exécution ; l'outil de migration,
                  installé par npm, reprend toutes les versions imposées du bloc overrides de pnpm-workspace.yaml)
  docs/           documentation, registre des décisions ; versions/ : une note par version livrée
  scripts/
    ci/           logique de l'intégration continue et de la livraison, rejouable sur un poste
    sql/          rôles, bases et droits PostgreSQL, communs aux postes (envsetting.sh) et à l'intégration continue
    docs/         génération et vérification du dossier de conception
  .github/        chaîne d'intégration continue (workflows/ci.yml), action de préparation, modèle de demande de fusion
```

**Socle technique** (tâche I0-01)

| Élément | Choix | Remarques |
| --- | --- | --- |
| Node.js | 22 LTS, 22.12 au moins (`engines` du `package.json` racine) | Même version en intégration continue |
| Gestionnaire de paquets | pnpm 12 (`packageManager`), espaces de travail `apps/*` et `packages/*` | Verrou `pnpm-lock.yaml` versionné ; pnpm refuse les paquets publiés depuis moins d'un jour et les scripts d'installation des dépendances non listés dans `allowBuilds` (`pnpm-workspace.yaml`) |
| TypeScript | 6.0, `strict` et `noUncheckedIndexedAccess` (`tsconfig.base.json`, étendu par chaque paquet) | La 7 attend sa prise en charge par typescript-eslint et ts-jest |
| API | NestJS 12 en modules ES (DA-30), préfixe `/api/v1`, port 3000 (variable `PORT`) | Construite par `nest build` dans `apps/api/dist/` |
| Interface | React 19 et Vite 8, port 5173 ; les appels `/api` sont relayés vers l'API en développement | |
| Paquets partagés | `@fseg/calcul` et `@fseg/contrats`, modules ES compilés dans `dist/` par `tsc` | `pnpm dev` et `pnpm typecheck` les construisent d'abord ; les catalogues `i18n/fr.json` et `en.json` sont servis depuis `src/` |
| Base de données | Prisma 7 : `prisma.config.ts` (connexion des migrations par `DATABASE_URL`, rôle `fseg_admin`), client généré dans `apps/api/src/generated/prisma` (non versionné) | `pnpm preparer` génère le client et construit les paquets partagés |
| Tests | Vitest pour les paquets et l'interface ; Jest en mode ESM pour l'API (DA-30), avec la base `fseg_test` : les migrations y sont appliquées avant les tests (`apps/api/test/base/`) | Un test par paquet dès le socle |
| Qualité | ESLint (typescript-eslint, React Hooks, compatible Prettier) ; Prettier sur `apps/` et `packages/` | `pnpm lint` |
| Bilinguisme | `pnpm i18n:verifier` (étape Qualité) : catalogues `fr.json` et `en.json` complets, clés du code présentes (`scripts/ci/verifier-i18n.mjs`), puis aucun texte visible écrit en dur dans `apps/web/src` (`scripts/ci/verifier-textes-en-dur.mjs`, 23/12/2026 : texte JSX, chaîne littérale dans le JSX, attribut ou propriété visible `label`, `placeholder`, `title`, `aria-label`, `alt`, `description`, `error`, `message`… ; exception justifiée par un commentaire `textes:ignorer`) | Bloquant pour tout le code de l'interface : aucun texte en dur relevé à la mise en place |
| Socle de l'API | Configuration lue dans l'environnement et validée par Zod au démarrage (`apps/api/src/config/config.ts`) ; connexion de l'API par le rôle `fseg_app` (`DATABASE_URL_APP`) ; contexte de requête (corrélation, langue, utilisateur) par AsyncLocalStorage ; erreurs `{ code, message, champ?, params?, correlation, categorie, reessayable }` traduites depuis les catalogues (`erreurs.api.*`), erreurs de la base qui ne sont pas des bugs reconnues (409 `CONFLIT_CONCURRENT`, 409 `REFERENCE_INVALIDE`, 503 `SERVICE_INDISPONIBLE`) et doublons rapportés au champ public (partie 70, « Format des erreurs ») ; entrées validées par les schémas Zod de `packages/contrats` (`ValidationZod`) ; journaux pino (nestjs-pino) ; point de santé `GET /api/v1/sante` | Chaque route déclare son accès : `@Droit('F-xx', niveau)`, `@Connecte()` ou `@Public()`, placé sous le décorateur de méthode HTTP (DA-28) ; tests HTTP sur l'application complète (`apps/api/test/http/`) |
| Intégration continue (exigences de l'API) | Contrat de la chaîne décrit dans GUIDE-DEVELOPPEMENT.md, « Intégration continue » : `lint`, `typecheck`, `test` et `build` dans chaque paquet, seuils de couverture, `db:deploy` et `db:seed` à la racine, base de test préparée par `scripts/ci/preparer-base-test.sh` avec `DATABASE_URL`, `DATABASE_URL_APP` et `DATABASE_URL_TEST` ; les tests de l'API déduisent la connexion du rôle applicatif à la base de test (`apps/api/test/base/connexions.ts`) ; l'extension `unaccent` est créée par une migration (extension de confiance) | Toute fusion dans `main` passe par une demande de fusion : chaîne verte et approbation d'un autre développeur |
| Éditions et tâches différées | Playwright 1.65.2 (Chromium sans interface, lancé avec `--no-sandbox`), un navigateur gardé ouvert ; ExcelJS ; travailleur des tâches intégré à l'API (`TACHES_ACTIVES`, `TACHES_PARALLELES`, `TACHES_INTERVALLE_MS`), désactivé par défaut sous `NODE_ENV=test` | Les tests du PDF réel (`apps/api/test/http/editions.spec.ts`) sont ignorés, avec un message, si Chromium n'est pas installé : l'étape des tests de l'API doit lancer `pnpm --filter @fseg/api exec playwright install --with-deps chromium` ; le fichier mince `editions/navigateur.ts` n'entre pas dans la mesure de couverture (seuls les `*.service.ts` y entrent) |
| Jeu de données de développement | `pnpm db:seed` (tâche I0-03) : établissement, année 2026-2027, cycles LIC et MAS (DOC inactif), niveaux L1 à M2, filières et spécialités provisoires (Q29, Q80), les 10 maquettes 2025-2026 de `docs/referentiel/` (semestre des UE déduit, Q54), jeu de règles par défaut, campagne de préinscription, un compte `<profil>.dev` par profil de `habilitations.yaml`, 60 étudiants fictifs inscrits avec des situations de paiement variées (RG-08, RG-29, RG-52) | Idempotent (éléments retrouvés par leur clé métier), en une transaction, refusé si `NODE_ENV=production` ; vérifié par `apps/api/test/base/seed.spec.ts` |
| Jeu d'essai métier | `pnpm db:seed:essai` (14/12/2026) : charge le jeu de développement puis y ajoute, pour un essai d'utilisation par l'équipe métier, 305 étudiants fictifs sur tous les niveaux (L1 : 80, L2 : 60, L3 : 18 par spécialité, M1 et M2 : 15 et 10 par spécialité de Master CCA, IES, EMI), dont redoublants et passages conditionnels avec leurs acquis historiques validés (RG-20, RG-22), situations de paiement et moratoires variés ; les formations de M2 avec des maquettes FICTIVES (CCA, IES, EMI, 30 crédits par semestre, à remplacer par la maquette de la FSEG) ; des comptes nominatifs, deux par profil de `habilitations.yaml` (`gs.1`, `gs.2`…), un par profil composé (`agent.cisi.1`), un par enseignant (`ens.<nom>`), RE et SJ validés ; 20 enseignants responsables de toutes les matières de l'année (RG-40), deux co-interventions à valider. Puis l'activité de l'année est jouée par l'API qui tourne, avec ces comptes (`essai-scenario.ts`) : programmes générés, dettes et validation (É-22) ; semestre 1 mené jusqu'au calcul (notes de TD saisies et validées, en-têtes, notes par anonymat, double pointage, contrôle, levée, calcul) ; semestre 2 en cours de saisie, avec deux anomalies à traiter (É-12) ; éditions demandées (É-17). Ni préinscription ni correction d'identité (préinscription par l'API du site de l'université, à venir), rien de l'incrément 3 | `apps/api/src/seed/essai.ts` et `essai-donnees.ts` ; idempotent, en une transaction, refusé si `NODE_ENV=production` ; profils lus dans `habilitations.yaml` (invariant 11) ; vérifié par `apps/api/test/http/essai.spec.ts` (transaction annulée) ; `essai-scenario.ts` passe par les routes (droits, audit chaîné, cycle de session, moteur) et ne refait pas ce qui est fait ; notes fictives déterministes (`essai-notes.ts`) |
| Export de la documentation | `docx` (Word), mmdc (`@mermaid-js/mermaid-cli`, avec `puppeteer` 25) pour les diagrammes Mermaid, PlantUML (`plantuml.jar` de `node-plantuml`, Java 17, Graphviz), `playwright` pour les captures des maquettes, LibreOffice pour le PDF | `pnpm docs:analyse`, `pnpm docs:dossier` ; `pnpm docs:tester` vérifie la chaîne sur un document de test ; le Chromium de mmdc est lancé sans bac à sable, qu'Ubuntu 23.10 et suivants empêchent (AppArmor) ; seuls les diagrammes du dépôt y sont rendus |

Scripts racine : `pnpm dev` (API et interface), `pnpm build`, `pnpm test`, `pnpm test:calcul`, `pnpm lint`, `pnpm typecheck`, `pnpm format`, `pnpm preparer`, `pnpm db:generer` (client Prisma), `pnpm db:migrate` (`prisma migrate dev`), `pnpm docs:generer`, `pnpm docs:verifier`, `pnpm docs:analyse`, `pnpm docs:dossier`, `pnpm docs:tester`. `pnpm db:seed` charge le jeu de données fictif de développement (I0-03, `apps/api/src/seed/`), aussi rechargé par `prisma migrate reset`. `pnpm db:seed:essai` y ajoute le jeu d'essai métier, fictif lui aussi. Un poste neuf est installé par `bash envsetting.sh` (outils, PostgreSQL et `.env`, dépendances, client Prisma, migrations).

**Tests**

| Niveau | Cible | Outil | Exigence |
| --- | --- | --- | --- |
| Unitaires | Moteur de calcul, une série par règle de gestion | Vitest | Couverture complète des règles RG-01 à RG-17 |
| Non-régression | Rejeu d'un semestre réel déjà délibéré | Vitest, jeu de données anonymisé | Zéro écart avec le PV officiel |
| Intégration | API et base, habilitations par profil | Jest + base PostgreSQL de test | Chaque ligne de la matrice DR3 vérifiée |
| Bout en bout | Parcours par rôle : connexion et menu, inscription et paiement, note de la saisie à la publication (DA-81) ; import, délibération et édition à venir | Playwright | Demande de fusion (parcours concernés), `main` et livraison (tous) |

**Intégration continue** : à chaque demande de fusion vers `main` et à chaque envoi sur `main`, GitHub Actions contrôle la qualité, lance les tests (moteur, contrats, interface ; API sur une base PostgreSQL jetable), vérifie la documentation de conception et construit les paquets et les images Docker ; une branche ne fusionne que si le contrôle « Intégration continue verte » est au vert et que le second développeur a approuvé. Les versions livrées sont étiquetées (`v1.0.0`, `v1.1.0`…) ; l'étiquette produit et publie le paquet de livraison avec sa note de version. La chaîne tourne sans modification sous Gitea Actions (DA-24). Détail : § 12.3 et § 12.4 ci-dessous.

**Conventions** : code et commentaires en anglais pour les noms techniques, termes métier en français (`noteTd`, `deliberation`) ; formatage automatique ; revue de chaque fusion par le second développeur lorsqu'il y en a un.

<!-- inclure: parties/92-qualite-ci.md -->

## 13. Exploitation

| Domaine | Disposition |
| --- | --- |
| Sauvegarde | Export complet de la base chaque nuit (pg_dump), plus une sauvegarde manuelle avant chaque délibération et chaque mise à jour ; copie sur disque externe ; conservation de 30 sauvegardes quotidiennes et de 12 mensuelles |
| Copie hors site | Une copie chiffrée par semaine hors du local du serveur (CENADI ou support remis à la FSEG) |
| Restauration | Procédure écrite et testée avant la mise en production, puis chaque trimestre |
| Mise à jour | Nouvelle version de l'application déployée par Docker Compose, hors période d'examens ; retour à la version précédente possible ; migrations de base testées en recette. PostgreSQL, installé sur le système, se met à jour par apt (versions mineures) ou pg_upgrade (versions majeures), séparément |
| Supervision | Point de santé de l'application, indicateurs et seuils d'alerte, journaux techniques sans donnée personnelle conservés 90 jours (Livre 12, P6 et P9) ; objectifs de performance et scénario de charge (P10) ; reprise après sinistre avec ses objectifs de perte et d'interruption par scénario (P11) |
| Début d'année | Procédure documentée : création de l'année, duplication de la maquette, nouveau jeu de règles, import des étudiants |
| Fin d'année | Clôture de l'année (lecture seule), archivage des PV définitifs |

## 14. Registre des décisions et hypothèses en attente

**Décisions d'architecture**

| N° | Décision | Statut | Date |
| --- | --- | --- | --- |
| DA-01 | Monolithe modulaire plutôt que microservices | Proposée | 18/11/2026 |
| DA-02 | Pile TypeScript : NestJS, Prisma, React, PostgreSQL | Proposée | 18/11/2026 |
| DA-03 | Règles de calcul en paramètres versionnés par année | Proposée | 18/11/2026 |
| DA-04 | Notes, paiements et décisions en versions successives, sans suppression | Proposée | 18/11/2026 |
| DA-05 | Éditions PDF par gabarits HTML et Chromium | Proposée | 18/11/2026 |
| DA-06 | Hébergement Linux sur le réseau local ; l'application en conteneurs Docker Compose, la base de données hors conteneur (DA-21) | Proposée ; serveur selon l'audit | 18/11/2026, précisée le 04/12/2026 |
| DA-07 | Maquettes d'interface validées avec la FSEG avant le développement ; interface développée avec Mantine | Proposée | 18/11/2026 |
| DA-08 | En-tête, logos et signataires en paramètres versionnés ; cartouche des PV calculé à partir des données | Proposée | 18/11/2026 |
| DA-09 | Programme par inscription (`ligne_programme`) et acquis par code de matière/UE : les redoublants et les dettes passent par le même circuit que les autres étudiants | Proposée | 23/11/2026 |
| DA-10 | Profils non figés : liste et droits lus dans `habilitations.yaml`, aucun code de profil en dur | Proposée | 23/11/2026 |
| DA-11 | Dossier de conception vivant dans le dépôt, vérifié par l'intégration continue et par un contrôle automatique de fin de tâche | Adoptée | 23/11/2026 |
| DA-12 | Préinscription intégrée à l'application (source de la fiche étudiant) ; saisie au guichet d'abord ; portail en ligne éventuel séparé, hors réseau local, qui dépose les dossiers par l'API | Proposée | 01/12/2026 |
| DA-13 | Rétention des résultats matérialisée par une table (`retenue_resultats`) créée à la publication, plutôt que par un calcul à la volée : la liste « à ne pas afficher » est datée et traçable | Proposée | 01/12/2026 |
| DA-14 | Nouvelle application sur un serveur distinct ; le serveur actuel reste dédié à SYGETU jusqu'à la reprise (DR5) | Proposée | 01/12/2026 |
| DA-15 | Pondération EE/TD/TPE portée par chaque matière (maquette officielle), et non par un paramètre global ; délibération par bandes sur la note d'examen et sur les crédits annuels | Proposée | 01/12/2026 |
| DA-16 | Application bilingue français / anglais : catalogues de traduction partagés entre interface, API et éditions (`packages/contrats/src/i18n`), langue mémorisée par utilisateur, intitulés anglais facultatifs dans le référentiel, codes d'erreur indépendants de la langue | Proposée | 02/12/2026 |
| DA-17 | Affectation des enseignants par une table dédiée (matière × enseignant × rôle, datée, validée), plutôt qu'un champ « enseignant » sur la matière : plusieurs intervenants, remplacements datés, périmètre du profil enseignant et nom imprimé sur les PV tirés des affectations | Proposée | 02/12/2026 |
| DA-18 | Textes paramétrés saisis dans une seule langue, traduits automatiquement : glossaire de l'application d'abord, moteur de traduction libre hébergé sur le serveur ensuite (LibreTranslate, sans Internet), correction humaine mémorisée ; traduction figée dans la version validée de l'établissement | Proposée | 02/12/2026 |
| DA-19 | Deux profils d'opérateur de saisie, incompatibles : saisie nominative (en-têtes, notes de TD) et saisie anonyme (notes d'examen). La correspondance anonymat-étudiant et les notes ne sont jamais entre les mêmes mains avant la levée d'anonymat | Proposée | 02/12/2026 |
| DA-20 | Journal d'audit chaîné : chaque ligne porte l'empreinte SHA-256 de la précédente ; vérification chaque nuit et ancrage de la dernière empreinte hors de la base ; écriture sérialisée par verrou consultatif PostgreSQL | Proposée | 03/12/2026 |
| DA-21 | PostgreSQL installé directement sur le serveur (paquets PGDG, systemd), jamais dans un conteneur, en développement, en recette et en production ; seuls l'API, l'interface et la traduction sont en conteneurs | Proposée | 04/12/2026 |
| DA-22 | Préinscription hors ligne par une application web progressive (même code React, chiffrement local, synchronisation idempotente) sur des portables enrôlés ; aucun matricule attribué hors ligne | Proposée (Q77) | 04/12/2026 |
| DA-23 | Lecture automatique (OCR et lecture manuscrite) par un service local sans Internet, **en complément** de la saisie manuelle qui reste inchangée ; propositions toujours confirmées par l'agent ; fiche de report pré-imprimée à cases et code QR ; en-têtes de copies lus tels qu'ils sont (cahiers achetés, anonymat au composteur), matricule lu par liste fermée des inscrits | Proposée (Q78) | 04/12/2026 |
| DA-24 | Code source et intégration continue sur GitHub (GitHub Actions) au lieu de Gitea + act_runner hébergés par la DEL, avec une chaîne écrite pour tourner sous Gitea Actions sans modification : logique dans `scripts/ci/`, workflow dans `.github/workflows/` (lu aussi par Gitea), aucune action ni fonction propre à GitHub, publication des versions par l'API de la forge qui exécute | Adoptée (équipe de développement) ; à confirmer par la DEL | 11/12/2026 |
| DA-25 | Noms physiques des tables, colonnes et types énumérés en minuscules avec soulignés (`@@map`, `@map` dans le schéma Prisma), conformes au dictionnaire du § 5 et à la partie 60 ; noms Prisma inchangés dans le code | Adoptée | 11/12/2026 |
| DA-27 | Journaux techniques par pino (nestjs-pino), une ligne JSON par requête avec le corps reçu ; deux modes (`LOG_PAYLOAD`) : `complet` hors production (données fictives), `masque` en production (notes, noms, matricules et identité masqués), secrets toujours masqués ; mode complet refusé en production ; fichier tournant en développement | Adoptée | 11/12/2026 |
| DA-28 | Accès de chaque route déclaré par un décorateur unique placé sous la méthode HTTP : `@Droit('F-xx', E\|V\|L)`, `@Connecte()` (tout compte connecté, ex. `/moi`) ou `@Public()` (connexion, santé) ; `docs:verifier` refuse une route qui n'en porte aucun | Adoptée | 11/12/2026 |
| DA-29 | Sessions de connexion en base (`session_connexion`), sans Redis : jeton aléatoire de 256 bits dans un cookie `HttpOnly`, `SameSite=Strict`, seule son empreinte SHA-256 étant enregistrée ; expiration à l'inactivité ; protection contre la falsification de requête par le cookie strict et le contrôle de l'en-tête `Origin` des écritures ; limite des tentatives par adresse IP en mémoire (une seule instance de l'API) | Adoptée | 11/12/2026 |
| DA-26 | Mots de passe hachés en argon2id par la bibliothèque `@node-rs/argon2` (binaires précompilés, aucun script d'installation à autoriser), paramètres OWASP : 19 Mio de mémoire, 2 passes, 1 fil (`apps/api/src/comptes/mot-de-passe.ts`) ; environ 50 ms par vérification | Adoptée | 11/12/2026 |
| DA-33 | Jeu de règles : le numéro de version de l'année reste dans `jeu_regles.version` ; la concurrence (invariant 10) passe par une colonne `revision`, exposée sous le nom `version` par l'API (le numéro sous `numero`) ; statut enregistré limité au circuit (brouillon, en attente, validé), les statuts affichés « en vigueur », « figée » et « remplacée » étant déduits (version validée la plus récente, note présente dans l'année) | Adoptée | 12/12/2026 |
| DA-30 | API en modules ES, comme NestJS 12 qui n'est publié que sous cette forme ; tests de l'API sous Jest en mode ESM (`--experimental-vm-modules`, préréglage `ts-jest/presets/default-esm`) ; TypeScript 6.0 tant que l'outillage n'accepte pas la 7 | Adoptée | 11/12/2026 |
| DA-35 | Comptes et profils sans code de profil : l'« administrateur » (garde-fou du dernier administrateur) est le compte actif qui détient F-52 E ; un profil de `validation_affectation` est sans effet tant que `affectation_role.valide_par_id` est vide (même filtre pour la session et `/moi`) ; les cumuls internes à un profil composé n'exigent pas de motif de dérogation ; mot de passe provisoire tiré par le générateur cryptographique et renvoyé une seule fois | Adoptée | 12/12/2026 |
| DA-36 | Identité de l'établissement en versions à circuit (brouillon, soumise, validée) : `numero` numérote les versions, `version` sert au contrôle de concurrence ; une version validée dont la date d'effet est arrivée devient la version en vigueur à la première lecture (bascule journalisée, index unique partiel C8), sans tâche planifiée ; logos reconnus et mesurés par la lecture de leurs premiers octets (PNG, JPEG), sans bibliothèque d'image, servis sans connexion sous un nom aléatoire ; une demande de correction de l'établissement (RG-57) renvoie la version soumise en brouillon (24/12/2026) | Adoptée | 12/12/2026 |
| DA-37 | Effets d'un reçu sur les retenues et les moratoires calculés dans la transaction de son enregistrement : dès que les droits valides de l'inscription atteignent le seuil de publication (`retenue.seuilPublication` = DROITS_ANNUELS, seuil du semestre 2 de l'inscription, RG-24 compris), ses `retenue_resultats` actives sont levées (`RETENUE_LEVEE`) et ses moratoires validés passent `REGULARISE` ; annulation d'un paiement en deux temps portée par des colonnes de `paiement` (demande, validation, refus), sans table de demandes, l'auteur de la demande ne pouvant pas l'examiner | Adoptée | 12/12/2026 |
| DA-39 | Gabarits d'édition en HTML sans logique, remplis par une substitution minimale écrite dans l'API (`{{x}}` échappé, `{{{x}}}` fragment construit par le code, `{{@cle}}` libellé du catalogue), sans moteur de gabarits ajouté ; un gabarit commun par famille de documents (`liste.html` pour les listes), colonnes et cartouche déclarés par type dans le code | Adoptée | 12/12/2026 |
| DA-40 | File des tâches différées en base : prise par `UPDATE … WHERE id = (SELECT … FOR UPDATE SKIP LOCKED)` en une instruction, deux tâches en parallèle, trois tentatives pour une panne imprévue et échec immédiat pour une erreur métier, exécution au nom du demandeur (contexte gardé dans la tâche), suivi réservé au demandeur et aux détenteurs de la fonction de la tâche ; un seul navigateur Chromium par API, un contexte et une page par document | Adoptée | 12/12/2026 |
| DA-41 | Machine à états de la session écrite une seule fois (`sessions.etats.ts` : action, états permis, droit, état d'arrivée), appliquée sous verrou consultatif de la session (partagé pour les saisies, exclusif pour les transitions) ; historique des états en table d'ajout seul (`historique_etat_session`) plutôt que relu dans le journal d'audit | Adoptée | 12/12/2026 |
| DA-47 | Listes de contrôle de la saisie (RG-53) : éditions toujours définitives (référence, empreinte, archive) commandées par la fin de saisie dans sa transaction, PDF produit par la file des tâches ; réimpression = nouvelle édition depuis la dernière fin de saisie, numérotée et journalisée ; document confidentiel (correspondance) téléchargé au seul droit F-20 V, même par son auteur, avec la séparation et le journal de DA-42 | Adoptée | 12/12/2026 |
| DA-42 | Anonymat garanti par le serveur : schémas de réponse **stricts** (Zod `.strict()`) vérifiés à chaque réponse servie aux opérateurs ; correspondance au seul droit F-20 V, consultation journalisée ; séparation épreuve par épreuve dans les deux sens (en-têtes, annulation, rattachement ou consultation de la correspondance ⟂ saisie ou lecture des notes), quel que soit le mode de séparation ; journal d'audit du circuit sans identité à côté d'une copie | Adoptée | 12/12/2026 |
| DA-45 | Calcul de session synchrone dans une transaction, sous le verrou exclusif de la session : le service lit les données, les remet à `calculerSession` (packages/calcul) avec le jeu de règles en vigueur, refuse d'enregistrer en cas d'anomalie bloquante (409 `CALCUL_IMPOSSIBLE`) et sinon range une `execution_calcul` numérotée (référence imprimable, empreintes SHA-256 des entrées — celle du moteur — et des sorties — sérialisation canonique des sorties du moteur —, sorties du moteur en JSON) et ses résultats, en ajout seul ; les résultats en vigueur sont ceux de l'exécution de plus haut numéro ; aucune règle de calcul dans l'API | Adoptée | 12/12/2026 |
| DA-46 | PV des notes par matière dans le gabarit commun de la famille des PV (`gabarits/pv.html`) : une section par PV, qui porte sa tête (date, en-tête, titre) et son cartouche, chaque PV sur une nouvelle page ; mêmes sections pour l'export Excel (une feuille par matière et par répartition) ; cartouche construit depuis la formation, la session, l'exécution du calcul et l'affectation RESPONSABLE en cours à la date du calcul ; référence du calcul dans le cartouche (et en pied pour un document provisoire) | Adoptée | 12/12/2026 |
| DA-49 | Tableau de bord : chaque carte « À faire » est attachée à un droit (fonction, niveau) de `habilitations.yaml`, jamais à un profil ; un compte voit l'union des cartes de ses droits ; compteurs agrégés par requête SQL à chaque appel, sans cache ; détail par épreuve ou par matière, sans identité, réponse validée par un schéma strict (DA-42) | Adoptée | 12/12/2026 |
| DA-50 | Paramétrage par fichier : une seule transaction pour tout le classeur (RG-45 § 4) ; les contrôles des écrans sont réutilisés par leurs schémas Zod partagés et des fonctions de règle communes (structure des formations, semestres verrouillés, attribution d'un profil), les écritures sont faites par le service d'import dans cette transaction, chacune journalisée avec ancienne et nouvelle valeur ; ce qui exige une validation à l'écran reste « proposé » | Adoptée | 12/12/2026 |
| DA-51 | Interface web : jetons du système de design Stitch traduits en thème Mantine (variables CSS `--fseg-*`), police Public Sans (remplacée à l'écran par DA-53) et icônes Material Symbols servies par l'application (aucun appel à Internet) ; toute fenêtre portant sur un élément reflétée dans l'adresse (`?detail=`, `?nouveau=`) ; types et textes tirés de `@fseg/contrats` (compilé, reconstruit par `pnpm preparer`) ; menu et routes filtrés par droit et par phase livrée (`phaseLivree`) ; aucune donnée simulée dans l'application, seulement dans les tests ; mode aperçu de développement (mode Vite `apercu`) sans requête ni donnée, retiré du build de production | Proposée | 12/12/2026 |
| DA-52 | Éditions conformes aux maquettes : les gabarits reprennent les mesures des maquettes des éditions en pixels CSS (une page de maquette fait 794 px de large, soit une page A4) ; la police Public Sans (licence OFL) est livrée dans `gabarits/polices/` et incluse en base64 dans chaque document et dans le pied de page, pour un rendu identique sur tout serveur, sans Internet ; la mise en page propre au PV (cartouche sur deux colonnes, bilan) est portée par la section du document (`cartoucheColonnes`, `bilan`), le cartouche en liste et les feuilles détaillées restant ceux de l'export Excel | Proposée | 14/12/2026 |
| DA-53 | Interface web, parcours « le fil de l'année » (proposition v3) : polices Atkinson Hyperlegible Next (texte), Source Serif 4 (titres) et Atkinson Hyperlegible Mono (codes), paquets `@fontsource` sous licence OFL servis par l'application ; dégradé vert et motifs ndop (SVG dessiné par l'application) réservés aux surfaces vertes (démarrage, connexion, menu) ; menu regroupé par rubriques, compte en bas du menu ; année affichée avant la connexion tirée de la dernière année ouverte vue par le poste (`localStorage`, libellé et dates seulement), faute de route publique ; même style pour tous les écrans (phrase-résumé sous le titre, cartes à contour léger, codes en chasse fixe) et recherche rapide Ctrl K sur les routes existantes ; pour un compte sans F-01, année ouverte reprise de `GET /tableau-de-bord` ; fiche étudiant en panneau latéral à droite de la liste (seule exception à la règle des fenêtres modales) ; motifs ndop discrets en fond du menu ; aucune donnée ni route nouvelle demandée au serveur | Proposée | 15/12/2026 |
| DA-54 | Documents de l'étudiant (reçu de paiement, certificat de scolarité, relevé de notes) produits par le centre des éditions (tâche différée, référence, empreinte, archive) sous F-42 : contrôles de RG-54 et RG-55 à la demande et à la production ; reçu et certificat hors catalogue d'É-17, demandés depuis É-07 ; gabarit `document-etudiant.html` à une page par document (relevé en masse : une page par étudiant, numéro `<référence>-<rang>`), référence attribuée avant la construction ; aperçu et impression dans une fenêtre d'É-07 qui réutilise la production d'É-17 | Proposée | 16/12/2026 |
| DA-55 | Fiche étudiant en grande fenêtre (taille `xl` du cadre commun, 80 % de l'écran) au lieu du panneau latéral de DA-53 : onglets en haut, « Précédent » et « Suivant » sur les lignes de l'écran qui l'ouvre ; composant unique `FenetreFicheEtudiant` monté par É-06 (`?detail=<id>`) et par É-07, É-14, É-25 (`?fiche=<matricule>`, résolu par `GET /etudiants?matricule=` dans le périmètre du compte) ; onglets servis par des routes de lecture filtrées par étudiant (`GET /etudiants/{id}/requetes`, `GET /moratoires?etudiant=`, `GET /editions?etudiant=`), chacun affiché selon son droit | Proposée | 23/12/2026 |
| DA-56 | Circuit de validation des saisies d'examen : chaque opérateur valide sa saisie ; le responsable des examens renvoie un seul opérateur (`POST /epreuves/{id}/renvoyer-saisie`, action de session `RENVOYER_OPERATEUR`) ou lève l'anonymat malgré les alertes ; les écarts d'effectifs sont des alertes calculées (`alertes`), pas des refus ; la levée conserve sur l'épreuve son motif et ses alertes (`motif_levee`, `alertes_levee`) pour les PV | Proposée | 23/12/2026 |
| DA-58 | Demande de moratoire rattachée à une session : le moteur d'autorisation (`packages/calcul`, RG-08, RG-09) reste inchangé et lit toujours les semestres du moratoire, que le serveur déduit de la session choisie ; la référence `<sigle>-MOR-AAAA-NNNN` est attribuée sous verrou consultatif dans la transaction de création, comme les références des éditions ; les pièces cochées sont recopiées dans la demande (JSON) pour que la désactivation d'une pièce ne change pas un dossier passé ; les moratoires antérieurs gardent leurs semestres et leur référence de décision, et reçoivent une référence et, s'ils couvrent un seul semestre, la session normale de ce semestre | Proposée | 23/12/2026 |
| DA-62 | Mode de calcul de la note finale porté par la session (`Session.modeCalcul`, RG-65) et passé au moteur dans l'entrée (`EntreeCalcul.session.modeCalcul`, empreinte comprise) : choisi à la création (F-76 E), copié sur le rattrapage, changé avec un motif par l'action `CHANGER_MODE_CALCUL` de la table des états (jusqu'à `DELIBEREE`) ; une session déjà calculée est recalculée dans la même transaction (nouvelle exécution, état inchangé), sinon rien n'est changé ; jamais imprimé sur un PV | Proposée | 23/12/2026 |
| DA-63 | Publication en deux étapes : demande motivée du responsable des examens (F-40 E) enregistrée dans une table `demande_publication` (statut `EN_ATTENTE`, `VALIDEE`, `REFUSEE`, auteur, date et motif de la demande et de la décision ; une seule en attente par session, index unique partiel ; jamais supprimée), plutôt qu'un état de session de plus (la table des états et les autres lots restent inchangés). La publication (F-40 V, responsable de la faculté) exige une demande en attente et, dans une transaction qui prend le verrou exclusif de la session, clôt la demande, crée les `retenue_resultats` de la dernière exécution du calcul (seuil du moratoire validé qui couvre la session, sinon `retenue.seuilPublication`), change l'état et écrit le journal ; le refus motivé clôt la demande sans changer la session. L'aperçu compte les retenues par la même fonction (`retenuesACreer`), sans écrire | Proposée | 23/12/2026 |
| DA-64 | Cumul incompatible permis en équipe réduite sous dérogation expresse du Doyen (demande de l'utilisateur du 23/12/2026, Q86) : les rôles de l'Agent CISI se choisissent un par un ; tout cumul ✖ met les profils attribués en attente (`validationRequise`), sans effet jusqu'à la validation de RF avec motif obligatoire (colonne `motif_validation`) ou leur refus motivé (`actif = false`) ; quatre yeux ; paramètre `separation.approbation_rf` (`TOUS` ou liste de profils, `[ADM]` rend l'ancien comportement), sans code de profil | Proposée | 23/12/2026 |
| DA-65 | Résultats retenus et expiration des moratoires : (1) la liste et la levée manuelle des retenues sont servies par `RetenuesService` (module `inscriptions`, F-62) ; la levée renseigne `leveeLe`, `leveeParId`, `motifLevee` par une mise à jour conditionnée (`leveeLe IS NULL`) qui tient lieu de version (une retenue ne change qu'une fois), sans migration ; (2) l'expiration d'un moratoire validé est **calculée à la lecture** (`ACTIF` validé et échéance passée → `EXPIRE` à l'affichage et au filtre), sans tâche différée ni écriture : aucun état à rattraper si le serveur est arrêté, aucune écriture pendant une lecture. Les retenues du moratoire échu restent (décision de l'utilisateur du 23/12/2026). | Proposée | 23/12/2026 |
| DA-66 | Notifications dans l'application (circuit OSE / OSN / RE) : table `notification` (destinataire = un compte ou un droit F-xx au niveau donné, type, clé i18n et paramètres, lien, auteur) et `notification_lecture` (lu par compte, jamais supprimée). Créées dans la transaction de l'événement (fin de saisie des en-têtes ou des notes : droit F-25 V ; renvoi en saisie : le compte renvoyé et l'autre opérateur, à défaut les droits F-20 E ou F-23 E ; levée d'anonymat : les deux opérateurs). Un droit se résout à la lecture par les profils actifs du compte (invariant 11) ; l'auteur ne reçoit pas sa propre notification. Le message ne porte que le code de la matière et le motif saisi par le responsable des examens, jamais l'identité d'un étudiant (invariant 3). Cloche de l'en-tête interrogée toutes les minutes ; pas de courriel ni de poussée serveur. |
| DA-67 | Verrouillage et réouverture (RG-26) : acquis `CALCUL` créés par `VerrouillageService` depuis `acquisACreer` de la dernière exécution, dans la transaction du passage à « Verrouillée », reliés à leur résultat (`resultatId`), sans doublon actif (idempotence) ; la réouverture (« Verrouillée » → « Délibérée », F-36 V) annule les acquis `CALCUL` de la session avec son motif (invariant 12 : jamais supprimés), le verrouillage suivant les recrée depuis le dernier calcul. Aucune migration (`annule` et `motifAnnulation` existaient). | Proposée | 23/12/2026 Complément du 29/12/2026 (rapport de test 8.4-a, 8.5-a) : réouverture en deux étapes (demande F-78 E, réouverture ou refus F-78 V, quatre yeux, modèle `DemandeReouverture` sur celui de la demande de publication), retour en « Calculée » pour une session normale, refus dans une année clôturée ; la table des états porte les états propres à la session non délibérée. |
| DA-68 | Onglet « Notes et résultats » de la fiche étudiant servi par une route de lecture dédiée (`GET /etudiants/{id}/resultats`, F-60 L, service `FicheResultatsService`) qui lit les résultats de la dernière exécution de chaque session sans rien recalculer (invariant 6), ne sert une note d'examen qu'après la levée d'anonymat de son épreuve (invariant 3) et traite la fiche comme une consultation interne pour RG-30 : retenue signalée, résultats servis seulement avec le droit de suivre les retenues (F-62 L) ; historique de la fiche (blocages F-69, corrections F-65) lu dans les tables `blocage_etudiant` et `correction_identite` et ajouté à `GET /etudiants/{id}` selon le droit (null sinon) | Proposée | 23/12/2026 |
| DA-69 | Actions de fin de session d'É-13 côté écran : un composant commun (`BoutonTransition` : bouton désactivé avec sa raison, confirmation sensible avec motif obligatoire, mot à saisir pour la publication, notification) porte « Délibérer », « Verrouiller », « Rouvrir », « Demander la publication », « Publier » et « Refuser la publication » ; l'état de la demande de publication n'est pas porté par la session : l'écran lit l'aperçu (`GET /sessions/{id}/publication/apercu`, F-40 L) une fois par session prête à publier, et seulement pour elle, pour activer « Publier » et « Refuser » sur une demande en attente et désactiver « Demander » ; les actions des profils qui n'ont pas le suivi (F-28) sont aussi sur la ligne de la liste des sessions (publication et refus : responsable de la faculté ; délibération : secrétaire du jury) | Retenue | 23/12/2026 |
| DA-76 | Portées SEMESTRE et CREDITS_ANNUELS par formation (23/12/2026) : une session couvre toutes les formations de l'année ; une décision sur la moyenne du semestre ou sur les crédits de l'année vise donc une **formation** (niveau, filière, spécialité), comme la matière et l'UE en visent une par construction. (1) La référence d'une décision reste un UUID (contrat `DecisionCollectiveSchema` inchangé dans sa forme) : la matière, l'UE ou la formation selon la portée ; le serveur la vérifie dans l'année de la session (422 sinon) et refuse les crédits annuels hors session du semestre 2 (422). (2) Le moteur reçoit la formation de chaque inscription (`InscriptionCalcul.formationId`) et applique SEMESTRE et CREDITS_ANNUELS aux seuls inscrits de la formation visée ; les références qui visent toute la session restent comprises (« S1 » / « S2 » pour SEMESTRE, identifiant de la session pour les CREDITS_ANNUELS saisis avant ce jour) pour qu'aucune décision enregistrée ne change d'effet. (3) Les statistiques annuelles des crédits (RG-28) sont produites par formation (`referenceId` = formation) et servies par `GET /sessions/{id}/resultats/credits?formation=` (F-30 L, mêmes profils que F-34) ; une exécution antérieure (une seule fiche « ANNEE » pour toute la session) n'est pas servie : le prochain recalcul la répartit. (4) Aucune migration : `decision_jury.reference_id` porte déjà une chaîne. | Proposée | 23/12/2026 |
| DA-72 | « À qui le tour » au tableau de bord (É-02, décision de l'utilisateur du 23/12/2026) : bloc `aQuiLeTour` de `GET /tableau-de-bord`, pas de route nouvelle ; l'étape de chaque épreuve en cours vient d'une seule fonction pure (`positionCircuit`, `evaluations/circuit.regles.ts`) dans l'ordre émargés, en-têtes, notes, contrôle et pointages, levée ; le rôle attendu est le droit de l'action qui fait avancer l'étape, lu dans la table des états de la session (`sessions.etats.ts`), jamais un code de profil (invariant 11) ; l'interface l'écrit en profils par les libellés servis (`roles`, tirés de `habilitations.yaml`) ; le renvoi se lit dans le journal d'audit (lecture seule), sans colonne nouvelle ni migration ; servi au compte qui a un droit du circuit, sans copie ni identité (invariant 3) | Proposée | 23/12/2026 |
| DA-70 | Écran É-15 de la séance du jury (23/12/2026) : (1) il reprend le PV d'É-14 (`TableauMatiere`, `TableauUe`, filtres `useFiltresResultats` gardés dans l'adresse) et range les décisions sous la clé `['sessions', id, 'decisions']` : l'invalidation de la session après une décision relit d'un coup la version, le PV, la fiche de tranches et les décisions, sans aucun calcul dans l'interface (invariant 6) ; (2) la référence d'une décision est la matière ou l'UE du PV affiché (le PV suit la portée choisie), pour que le jury voie l'effet sur ce qu'il vient de décider ; (3) une décision `SEMESTRE` ou `CREDITS_ANNUELS` vise la formation des filtres et affiche le PV du semestre de la formation (DA-76 ; à l'origine, les crédits annuels envoyaient l'identifiant de la session et la portée `SEMESTRE` n'était pas proposée) ; les crédits annuels ne sont proposés qu'en session du semestre 2, avec la fiche des statistiques annuelles des crédits ; (4) `GET /sessions/{id}/decisions` sert la référence lisible et l'auteur, résolus par le serveur (aucune migration). | Proposée | 23/12/2026 |
| DA-78 | Liste des parcours d'un niveau (É-22, 23/12/2026) imprimée directement : `GET /parcours/impression` (F-58 L) rend le gabarit commun des listes (`liste.html`) avec l'en-tête et le pied de la version en vigueur d'`Etablissement` (invariant 9) et renvoie le PDF dans la réponse, sans passer par la file des tâches différées, sans `DocumentEdite`, référence ni archive : c'est une liste de travail de la scolarité, en lecture seule, de quelques pages, pas un document officiel ; le navigateur Chromium partagé (`NavigateurPdf`, exporté par le module des éditions) sert les deux chemins. Si la FSEG veut l'archiver ou la signer, elle passera par `POST /editions` comme les autres listes | Proposée | 23/12/2026 |
| DA-79 | Menu latéral allégé (23/12/2026, demande de l'utilisateur) : une entrée du menu s'affiche d'office quand le compte a un droit E ou V sur une fonction de son écran ; avec des droits L seulement, elle ne s'affiche que si l'un de ses profils la cite dans la section `menu_lecture` de `habilitations.yaml` (clé de l'entrée de `apps/web/src/layout/menu.ts`). (1) La liste est rangée par profil dans le fichier des habilitations, pas dans le code : la FSEG la modifie sans développement et aucun code ne compare un code de profil (invariant 11) ; profil inconnu refusé au démarrage, clés vérifiées contre le menu par un test. (2) `GET /moi` sert l'union des entrées des profils en vigueur (`menuLecture`) ; sans ce champ, l'interface affiche toutes les entrées permises. (3) Seul l'affichage du menu change : routes, garde serveur et droits restent ceux de `fonctions` ; la recherche rapide (Ctrl K) et les liens entre écrans ouvrent toujours un écran en lecture seule. | Proposée | 23/12/2026 |
| DA-80 | Intégration continue renforcée (24/12/2026, demande de l'utilisateur) : (1) seuls le bout en bout et les images dépendent du périmètre ; tout autre script est obligatoire et un travail sauté fait échouer « Intégration continue verte », pour qu'un contrôle retiré ou jamais déclaré se voie ; (2) tests de l'API en parallèle dans un seul travail, un processus Jest et une base PostgreSQL par processus (`BASES_TEST`), plutôt que plusieurs travaux dont il faudrait réunir la couverture par des fichiers échangés (écarté par DA-24) ; (3) la couverture de l'interface part du niveau atteint, plancher à relever et jamais à baisser ; (4) dépendances entre paquets et socle de l'API contrôlées par dependency-cruiser ; les dépendances entre modules métier, aujourd'hui croisées, ne sont pas restreintes. | Proposée | 24/12/2026 |
| DA-81 | Parcours de bout en bout choisis selon les fichiers modifiés (24/12/2026, demande de l'utilisateur) : (1) une carte (`e2e/carte.mjs`) lie chaque parcours à ses écrans et à ses modules de l'API ; une demande de fusion joue les parcours concernés, plus la connexion et le menu ; le code commun, `main` et les étiquettes les jouent tous ; (2) les étapes préparatoires passent par l'API et l'action testée par le navigateur, ce qui vérifie le circuit sans rejouer chaque écran à la main ; (3) un nouvel écran sans parcours fait échouer l'étape Qualité, les écrans antérieurs étant dans une liste d'exceptions à vider ; (4) les textes d'interface seuls ne déclenchent que la connexion et le menu, car presque tout changement d'écran en ajoute ; (5) base jetable `fseg_e2e` recréée à chaque passage, parcours joués l'un après l'autre et jamais rejoués après un échec. Limite connue : un composant d'un écran utilisé par un autre n'est suivi que s'il est déclaré (`aussi`) ; le passage complet sur `main` le rattrape. | Proposée | 24/12/2026 |
| DA-82 | Statut et référence sur tout document édité (24/12/2026, demande de l'utilisateur) : (1) un provisoire reçoit une référence d'une suite distincte, `SIGLE-PROV-AAAA-NNNN`, qui ne se confond pas avec un numéro officiel ; (2) « DOCUMENT PROVISOIRE » ou « DOCUMENT DÉFINITIF » est imprimé en toutes lettres, en haut et au pied de chaque page, et dans chaque feuille Excel ; le filigrane au sigle de la faculté est conservé ; (3) la vérification d'une référence affiche le statut et avertit qu'un provisoire n'a pas de valeur officielle ; (4) archivage et journal restent réservés au définitif. | Proposée | 24/12/2026 |
| DA-83 | Reprise du passé d'un étudiant (24/12/2026, décision de l'utilisateur) : (1) acquis, dettes et impayés sont repris, pas l'historique complet des notes et des décisions ; (2) un seul fichier par PV, avec V ou NV, plutôt qu'un fichier pour les acquis et un pour les dettes : on recopie le PV papier tel quel ; (3) un arriéré n'est pas un montant libre rattaché à l'étudiant, mais le solde d'une inscription passée : historique, encaissement, retenue des résultats et statistiques fonctionnent sans calcul ni table de plus ; (4) les contrôles humains restent : validation des acquis et des programmes par le responsable des examens. | Proposée | 24/12/2026 |
| DA-84 | Validation des acquis importés par PV (24/12/2026) : (1) le responsable des examens compare un PV papier entier, pas une ligne ; l'unité de validation est donc l'année et la référence du PV ; (2) chaque acquis garde sa ligne d'audit et peut toujours être validé ou annulé seul ; (3) les quatre yeux s'appliquent : l'auteur d'un acquis du PV ne le valide pas. Écarté : une validation de tout l'import en un clic, qui ne se compare à aucun document |
| DA-75 | Jury de synthèse et listes signées (RG-44, W-09, W-07 étape 4 ; 23/12/2026) : module API `deliberations` (`JurysService`, `ElementsDeliberationService`) ; (1) la liste initiale est calculée par une fonction isolée (`donneesJury`) qui lit les exécutions du moteur des sessions délibérées, publiées ou verrouillées de l'année (rattrapage avant normale, dernière exécution par session) et les retenues actives (écartées, RG-30) ; jury de diplomation (29/12/2026) : une année du cycle sans résultat du moteur, antérieure à l'application, est lue dans les acquis repris validés par RE (`anneesReprises`, `apps/api/src/parcours/annees-reprises.ts`, synthèse par la fonction pure `syntheseAnneeReprise`), comme pour le PV récapitulatif du cycle ; les acquis en attente de validation ne comptent pas et les matricules concernés sont enregistrés avec la liste (`acquisEnAttente`) ; la synthèse et le classement sont des fonctions pures de `packages/calcul` (`synthetiserParcours`, `listerAdmis`, `rectifierListe`) ; règle provisoire de passage et de diplomation : 100 % des crédits capitalisés (A CONFIRMER Q7) ; (2) le contenu d'une liste est figé en JSON à son établissement ; un seul brouillon par jury, qui suit les résultats (« Actualiser ») jusqu'au dépôt du PDF signé ; le dépôt fige la liste (statut SIGNEE, déclencheur en base) ; (3) liste additive après requêtes = admis absents de toutes les listes précédentes du jury, motif obligatoire ; liste rectificative = retraits et valeurs corrigées d'une liste signée, motif obligatoire, validée par F-43 V (RF) par un autre compte que son auteur (quatre yeux), la liste d'origine n'est jamais touchée ; la liste additive après régularisation est refusée tant que Q74 n'est pas tranchée ; (4) les PDF signés (listes, éléments de délibération) sont rangés sous `CHEMIN_STOCKAGE` (mode 0600) avec leur empreinte SHA-256, comme les documents édités. |

**Fiches détaillées des décisions structurantes**

Une décision acceptée n'est pas réécrite : si elle change, une nouvelle décision la remplace et l'ancienne est marquée « Remplacée par DA-xx ». Les fiches ci-dessous donnent, pour les décisions qui engagent le plus l'avenir, le contexte, les options écartées et les inconvénients acceptés en connaissance de cause.

| Décision | Contexte | Options écartées | Conséquences positives | Inconvénients acceptés | À réexaminer si |
| --- | --- | --- | --- | --- | --- |
| DA-01 Monolithe modulaire | Une faculté, un serveur, une petite équipe de maintenance au CENADI | Microservices (une application par domaine) ; application de bureau installée sur chaque poste | Un seul déploiement, une seule base, transactions simples entre notes, paiements et journal | Toute l'application redémarre à chaque mise à jour ; un module lent peut ralentir les autres | L'application est étendue à toutes les facultés de l'université |
| DA-03 Règles en paramètres versionnés | Plusieurs règles restent à confirmer par la FSEG ; elles peuvent changer d'une année à l'autre | Règles écrites dans le code ; moteur de règles générique | Une réponse de la FSEG devient un changement de paramètre ; une année déjà délibérée se recalcule avec ses propres règles | Le moteur doit être testé sur chaque combinaison de paramètres utilisée ; le paramétrage demande de la rigueur (validation par RE) | Les règles deviennent communes à toute l'université (paramètres au niveau du Rectorat) |
| DA-04 Versions successives, sans suppression | Les notes, paiements et décisions engagent la faculté et sont contestables | Modification en place avec journal seul ; historisation par événements (event sourcing) | L'historique d'une note se lit directement ; une erreur se corrige sans effacer la trace | Les tables grossissent ; chaque lecture doit prendre la version courante (vues prévues) | Le volume dépasse les capacités du serveur (non attendu pour la FSEG) |
| DA-13 Retenues matérialisées | La liste « à ne pas afficher » doit être datée, justifiable et stable | Filtre calculé à chaque affichage | Liste traçable, levée journalisée, éditions reproductibles | Une table de plus à maintenir en cohérence avec les paiements (levée automatique à chaque paiement) | La faculté supprime la rétention des résultats |
| DA-17 Affectations des enseignants en table dédiée | Plusieurs intervenants par matière, remplacements en cours d'année, nom imprimé sur le PV | Champ « enseignant » sur la matière | Historique des affectations ; périmètre du profil ENS ; signataire du PV des notes exact à la date de la session | Saisie d'une affectation par matière et par année (reprise d'une année sur l'autre proposée) | — |
| DA-19 Deux opérateurs de saisie incompatibles | Le secret de l'anonymat ne tient que si la même personne ne voit pas à la fois le matricule et la note | Un seul profil d'opérateur, contrôlé a posteriori | Fraude impossible pour un opérateur seul ; séparation vérifiée par l'application | Deux personnes au minimum pendant les saisies | La FSEG ne peut affecter qu'une personne (dérogation à décider par RF, déconseillée) |
| DA-22 Préinscription hors ligne (PWA) | Préinscriptions sur des sites sans accès au réseau de la faculté | Application de bureau (Electron) ; petit serveur sur le portable ; fiches papier ressaisies | Même écran qu'au guichet ; mise à jour automatique au retour sur le réseau ; données chiffrées ; aucun double travail | Contrôles complets seulement au retour ; durée hors ligne limitée ; portables à gérer (enrôlement, révocation) | La faculté ouvre un accès sécurisé depuis l'extérieur (portail en ligne, Q30) |
| DA-23 Lecture automatique locale | Saisies longues et répétitives (dossiers, en-têtes, fiches de report) ; aucun envoi de données hors du serveur | Service de lecture en ligne ; saisie manuelle seule | Gain de temps ; même contrôles ; image source liée à chaque valeur | Pilote nécessaire ; scanner à acheter ; corrections à prévoir sur les matricules écrits librement sur les en-têtes, qui ne peuvent pas être redessinés | Les taux du pilote sont insuffisants : l'usage concerné reste désactivé |
| DA-21 Base hors conteneur | Les données des notes et des paiements doivent survivre à toute opération sur les conteneurs ; l'équipe d'exploitation connaît PostgreSQL, moins Docker | Base dans un conteneur avec volume persistant ; base sur un serveur séparé | Données sur les disques en miroir, indépendantes de Docker ; sauvegarde à chaud et restauration à un instant donné (archivage WAL) ; réglage de la mémoire selon le serveur ; montées de version avec pg_upgrade | Deux modes d'installation à documenter (paquets système et conteneurs) ; la version de PostgreSQL se met à jour par apt, hors période sensible | La FSEG ou le CENADI dispose d'un serveur de bases de données dédié : la base y migre sans changement de l'application |
| DA-24 Forge GitHub, chaîne compatible Gitea | L'équipe (plusieurs développeurs, dont un dédié à l'API) doit travailler en demandes de fusion contrôlées dès le 11/12/2026 ; le serveur Gitea de la DEL n'est pas encore en place | Attendre Gitea avant tout commit ; chaîne propre à GitHub (actions du marché, artefacts entre travaux, environnements protégés) | Travail en équipe immédiat, contrôles automatiques dès le premier commit ; même chaîne rejouable sur un poste (`scripts/ci/`) ; bascule vers Gitea par simple déplacement du dépôt | Code hébergé hors de l'administration (dépôt public à ce jour : aucune donnée réelle ni secret n'y entre, contrôle gitleaks) ; protection de `main` réservée au propriétaire du dépôt ; travaux qui se répètent (installation à chaque travail, faute d'artefacts partagés) | La DEL met Gitea en service ou exige l'hébergement interne : déplacer le dépôt (historique, étiquettes) et enregistrer un act_runner récent avec accès à Docker ; aucune modification de la chaîne |
| DA-20 Journal chaîné | Les droits PostgreSQL ne protègent pas le journal contre un administrateur de la base | Signature de chaque ligne par une clé ; journal envoyé vers un serveur externe | Une modification faite directement en base devient visible ; aucune infrastructure de plus | Écritures du journal sérialisées (négligeable aux volumes de la FSEG) ; la vérification nocturne doit être surveillée | Un serveur de journalisation centralisé existe au CENADI |
| DA-30 API en modules ES | NestJS 12 n'est publié qu'en modules ES ; sous Node 22, Jest ne sait pas charger un module ES par `require` | API en CommonJS (NestJS se charge par `require` à l'exécution sous Node 22, mais pas sous Jest) ; NestJS 11, en CommonJS ; Vitest pour l'API (contraire au guide, et métadonnées des décorateurs à fournir par un greffon) | Même format de modules que le cadre ; Jest et ts-jest conservés, métadonnées des décorateurs comprises (injection de dépendances vérifiée) | Mode ESM de Jest encore expérimental ; `jest.unstable_mockModule` à la place de `jest.mock` ; imports relatifs écrits avec l'extension `.js` | Passage à Node 24.9 ou plus (Jest y charge les modules ES nativement), ou mode ESM de Jest déclaré stable |

**Hypothèses en attente des réponses de la FSEG**

| Sujet | Hypothèse retenue pour avancer | Question | Effet si elle change |
| --- | --- | --- | --- |
| Matière sans TD | Note finale = note d'examen | Q1 | Paramètre du jeu de règles |
| Arrondi | **Confirmé le 02/12/2026** : deux décimales | Q2 | Paramètre |
| Seuil de validation | **Confirmé le 02/12/2026** : 10/20 pour la matière et l'UE | Q3 | Paramètre |
| Absence à l'examen | **Confirmé le 02/12/2026** : note vide (pas 0), matière non validée, à rattraper | Q4 | Paramètre |
| Rattrapage | **Confirmé le 02/12/2026** : note de TD conservée, la note de rattrapage remplace l'examen | Q6 | Paramètre |
| Capitalisation et passage | Non implémentées avant réponse | Q7 | Code du moteur, puis paramètres |
| Délibération | **Confirmé le 02/12/2026** : uniquement après le rattrapage, par matière, sur les statistiques par intervalles ; éléments signés archivés | Q8, H6 | Paramètre `deliberation.sessions` |
| Fichier des étudiants | Excel, une ligne par étudiant | Q11 | Table de correspondance de l'import |
| Fichier des notes de TD | Excel, une feuille par matière | Q12 | Table de correspondance de l'import |
| Acquis du redoublant | **Confirmé le 27/11/2026** : UE validées et matières validées conservées | Q16 | Paramètre `conserve_acquis` |
| Dettes | Saisies à la main, validées par le responsable des examens ; pas de calcul automatique | Q17 | Code du moteur (avec Q7), puis paramètres |
| TD d'une matière reprise | **Confirmé le 02/12/2026** : TD refait | Q18 | Paramètre |
| Matières reprises et mention « (R) » | **Confirmé le 02/12/2026** : reprises dans les résultats de l'année en cours, rappel des acquis sur les PV de synthèse ; « (R) » = matière recomposée en rattrapage | Q19, Q9 | Paramètres |
| Droits des redoublants | **Confirmé le 02/12/2026** : mêmes droits et mêmes seuils | Q20 | Paramètre |
| Redoublements maximum | **Confirmé le 02/12/2026** : aucun | Q21 | Paramètre |
| Profils | Les sept profils proposés | H7 | `habilitations.yaml`, sans migration |
| Grille de notation | Grille du 08/12/2026 (13 tranches, A+ à F) ; limite de l'échec à 7 | Q22-bis | Paramètre |
| Tranches statistiques | **Confirmé** : tranches de 2 points pour les notes, tranches de crédits 0-15 … 60 (RG-28) | Q23 | Paramètre |
| Moratoire et seuil de publication | Validé par le responsable de la faculté ; publication quand les droits annuels sont soldés | Q24 | Paramètre |
| Pondération des UE | Par les crédits des matières | Q25 | Paramètre |
| TD sans présences | Mode CC seul, sur 20, par matière | Q26 | Attribut de la matière |
| Traitements sanctionnés | Non traités | Q27 | Module à concevoir |
| Doctorat | Hors périmètre | Q28 | Ouverture du cycle DOC |
| Filières et spécialités | Codes de SYGETU | Q29 | Données de paramétrage |
| Mode de préinscription | Guichet | Q30 | Portail séparé (R-06) |
| Format du matricule | Gabarit paramétrable | Q31 | Paramètre de campagne |
| Pièces et frais de préinscription | Liste paramétrable ; pas de frais | Q32 | Paramètre ; module de paiement si frais |
| Ancien système de préinscription | Remplacé pour la FSEG | Q33 | Import de reprise |
| Reçu bancaire de préinscription | Bordereau de 11 000 FCFA, pièce obligatoire, unique ; distinct des droits universitaires (confirmé) | Q47 | RG-37 |
| Langue des documents | Relevés et attestations bilingues ; PV et listes dans la langue choisie à l'édition, français par défaut | Q59 | Paramètre par type de document |
| Intitulés anglais des UE et matières | Proposés automatiquement à la saisie de la maquette, relus et corrigés par la scolarité | Q60, Q63 | Glossaire et données de paramétrage |
| Affectation des enseignants | Proposée par la scolarité, validée par le responsable de la faculté ; un responsable par matière, plusieurs intervenants possibles | Q62 | `habilitations.yaml` (F-67) |
| Processus actuel de préinscription | Circuit proposé en É-23 | Q35 à Q44, Q49 | Écran É-23 et règles RG-33 à RG-37 |
| Blocage d'un matricule | Blocage motivé par la cellule informatique, validé par le Doyen ; inscription et documents impossibles tant qu'il dure | Q65 (A2) | RG-43, paramètres |
| Arriérés de droits | Historique des paiements sur toutes les années, arriéré reporté et signalé, non bloquant | Q66 (A3) | RG-42, paramètre `arrieres` |
| Classement | Ex aequo au même rang, par ordre alphabétique ; ordre croissant possible | Q10, A5 | Paramètre `classement` |
| Certificat de scolarité | Délivré à une inscription autorisée à composer au semestre 1, signé par le Doyen | Q88 | RG-54 ; condition dans `DocumentsEtudiantService` |
| Relevé de notes | Délivré après paiement complet des droits de l'année, aussi en masse par niveau ; sans moyenne annuelle ni décision tant que Q7 est ouverte | Q89 (Q7) | RG-55 ; condition dans `DocumentsEtudiantService` |

Tant qu'une hypothèse n'est pas confirmée, les modules qui en dépendent sont développés mais signalés comme provisoires lors des démonstrations.
