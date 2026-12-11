# Introduction

## Objet du document

Ce document est le **cahier d'analyse** de l'application de gestion académique de la FSEG. **Il joue à la fois le rôle de cahier des charges fonctionnel et de spécification fonctionnelle détaillée** ; il remplace le cahier des charges fonctionnel (CENADI/DEL/FSEG/CDCF/2026-01, versions 0.1 à 0.8) et la matrice des rôles et habilitations (CENADI/DEL/FSEG/MRH/2026-01, versions 0.1 à 0.5), dont il reprend tout le contenu.

Il suit la démarche d'une analyse : il présente le contexte de la faculté, étudie l'existant et le critique, exprime les besoins, puis décrit la solution retenue du point de vue de ses utilisateurs et la spécifie : acteurs et profils, cas d'utilisation, exigences fonctionnelles et non fonctionnelles, règles de gestion, modèle conceptuel des données. Les choix techniques (architecture, déploiement, base de données, sécurité technique, implémentation des règles) relèvent du dossier de conception détaillée.

Sa validation par la FSEG marque le jalon J1.

## Portée du produit et périmètre couvert

### Périmètre fonctionnel

Cycles Licence et Master de la FSEG, de la préinscription à la liste des admis : préinscription et matricule, inscriptions et paiements, parcours des étudiants (redoublants, dettes, acquis), notes de TD, en-têtes de copies et notes d'examen par anonymat, contrôle et levée de l'anonymat, calcul, délibération, publication et rétention des résultats, requêtes, éditions, statistiques et tableau de bord de pilotage, administration et journal. L'interface et les documents sont bilingues français / anglais.

Le projet se réalise en **trois phases** (chapitre 14) : la phase 1 met l'application en service pour la session normale du semestre 1 (fin janvier 2027) ; la phase 2 reprend les données de SYGETU et clôture le semestre 1 (février et mars 2027) ; la phase 3 complète l'application (préinscription, inscription, paiements, second semestre et fin d'année, lecture automatique des documents) avant la rentrée 2027-2028 (avril à juillet 2027). La préinscription hors ligne sur des sites éloignés est suspendue, la préinscription se faisant en ligne.

### Périmètre technique et géographique

L'application fonctionne sur le réseau local de la faculté, sans dépendance à Internet ; pendant les phases 1 et 2, elle est hébergée sur un PC de la faculté distinct du poste de SYGETU ; un serveur dédié est proposé après la mise en production. La préinscription elle-même se fait en ligne, sur le site officiel de l'université (Q30) : l'application reprend les candidatures une par une, à partir de la fiche numérique téléchargée sur le site, puis, quand l'accès sera donné, directement par l'interface de programmation de la plateforme ; elle contrôle les dossiers et attribue les matricules.

### Ce que l'application n'est pas

L'application n'est ni un portail en ligne pour les étudiants (consultation des notes ; le dépôt des dossiers par Internet est assuré par la plateforme de l'université, Q30) ; ni une comptabilité (elle enregistre les reçus bancaires, elle ne tient pas les comptes de la faculté) ; ni un outil d'emploi du temps, de planification des salles ou de surveillance des examens ; ni une gestion des ressources humaines des enseignants (elle enregistre leurs affectations aux matières, pas leurs carrières ni leurs paiements) ; ni la gestion du Doctorat (Q28) ; ni l'application de scolarité des autres établissements de l'université. Ces besoins, s'ils sont exprimés, feront l'objet d'une évolution chiffrée à part.

## Définitions, acronymes et abréviations

### Glossaire métier

| Terme | Définition |
| --- | --- |
| Anonymat | Numéro tamponné au composteur sur l'en-tête et le cahier de composition ; il masque l'identité pendant la correction |
| En-tête de copie | Partie détachable de la feuille de composition, où l'étudiant écrit son matricule et son nom, à côté du numéro d'anonymat |
| CC | Contrôle continu |
| Commission de contrôle | Enseignants et moniteurs désignés par le Doyen pour vérifier les listes anonymats-noms et anonymats-notes |
| Délibération | Séance du jury, après la session de rattrapage, qui fixe des bornes de notes matière par matière |
| DU | Droits universitaires, payés à la banque après l'inscription |
| Frais de préinscription | 11 000 FCFA versés à la banque avant le dépôt du dossier : 6 000 FCFA de préinscription et 5 000 FCFA de frais médicaux ; distincts des DU |
| Frais médicaux | Frais payés chaque année : 5 000 FCFA compris dans la préinscription pour un nouvel étudiant, 3 000 FCFA à l'inscription pour un ancien |
| Matricule | Identifiant unique de l'étudiant, attribué une seule fois à la validation du dossier de préinscription |
| Autorisation à composer | Droit de composer à un semestre, accordé à l'étudiant qui a payé le minimum fixé (droits universitaires et frais de l'année) ou qui a un moratoire |
| Bordereau | Reçu bancaire du versement des frais de préinscription (11 000 FCFA) |
| Cote | Lettre (A+ à F) attribuée à une note ou une moyenne selon la grille de notation, avec des points de 0 à 4 et une mention |
| Équipe réduite | Mode d'organisation où une même équipe fait toutes les saisies ; seule l'interdiction de saisir en-têtes et notes d'une même épreuve reste bloquante |
| Fiche de report | Fiche sur laquelle le correcteur reporte les notes des copies, par numéro d'anonymat |
| Grille de notation | Table qui fait correspondre une note sur 20 à une cote, des points et une mention |
| MGP | Moyenne générale pondérée sur 4 : moyenne des points des UE pondérée par leurs crédits |
| Phase | Étape de réalisation du projet : 1 (mise en service pour la session normale du semestre 1), 2 (clôture du semestre 1), 3 (application complète) |
| Quitus | Reçu des frais de l'année (11 000 FCFA pour un nouvel étudiant, 3 000 FCFA de frais médicaux pour un ancien) téléchargé depuis le site de l'université |
| Matière due (dette) | Matière non validée d'un niveau inférieur, reprise par un étudiant admis au niveau supérieur |
| Moratoire | Délai de paiement accordé par le Doyen : l'étudiant compose, ses résultats sont retenus jusqu'au paiement |
| PV | Procès-verbal de résultats |
| (R) | Mention d'une matière recomposée en session de rattrapage |
| Requête | Réclamation d'un étudiant sur une note après publication |
| SN / SR | Session normale / session de rattrapage |
| UE | Unité d'enseignement, regroupant une ou plusieurs matières ; chaque matière porte ses crédits |

### Acronymes et conventions

| Sigle | Signification |
| --- | --- |
| CENADI | Centre National de Développement de l'Informatique |
| DEL | Division de l'Exploitation et des Logiciels |
| CISI | Cellule informatique et systèmes d'information de la FSEG |
| LMD | Licence – Master – Doctorat |
| MOA, MOE | Maîtrise d'ouvrage (FSEG), maîtrise d'œuvre (CENADI) |
| RBAC | Contrôle d'accès fondé sur les rôles (profils) |
| F-xx, ENF-xx | Exigence fonctionnelle, exigence non fonctionnelle |
| RG-xx | Règle de gestion |
| UC-xx | Cas d'utilisation |
| W-xx | Processus métier (workflow) |
| BM-xx | Besoin métier |
| M1 à M9 | Modules fonctionnels |
| É-xx | Écran (spécifié dans le dossier de conception) |
| E-xx | Édition (document produit) |
| CA-xx | Critère d'acceptation |
| Q-xx, H-xx | Question ouverte du questionnaire consolidé |
| E, V, L | Droits d'un profil : exécute, valide, lecture seule |
| M, S, C | Priorité : indispensable, souhaitable, complémentaire |

## Documents de référence

### Documents du projet

| Réf. | Document | Version |
| --- | --- | --- |
| [P-01] | Compte rendu de la séance de travail et expression des besoins (10/11/2026) | Définitive |
| [P-02] | Note de cadrage CENADI/DEL/FSEG/NC/2026-01 | 0.4 |
| [P-03] | Plan d'audit technique CENADI/DEL/FSEG/PAT/2026-01 | 0.1 |
| [P-04] | Rapport d'audit technique et de visite CENADI/DEL/FSEG/RAT/2026-01 (étude de l'existant) | 0.1 |
| [P-05] | État des lieux et référentiel CENADI/DEL/FSEG/EDL/2026-01 (étude de l'existant) | 0.2 |
| [P-06] | Questionnaire de validation et réponses de la FSEG (02/12/2026) | 0.1 |
| [P-07] | Questionnaire consolidé CENADI/DEL/FSEG/QC/2026-01 | 0.1 |
| [P-08] | Liste des écrans et descriptions pour le maquettage CENADI/DEL/FSEG/ECR/2026-01 | En vigueur |
| [P-09] | Dossier de conception détaillée CENADI/DEL/FSEG/DC/2026-01 | En vigueur |
| [P-10] | Maquettes 2025-2026, registre de préinscription, modèles de PV remis par la FSEG (01/12/2026) | — |
| [P-11] | Note de présentation des phases de réalisation CENADI/DEL/FSEG/NP/2026-01 (validée par la hiérarchie) | 0.9 |

### Textes réglementaires

| Réf. | Texte | Objet |
| --- | --- | --- |
| [R-01] | Loi n° 2024/017 du 23 décembre 2024 relative à la protection des données à caractère personnel au Cameroun | Données des étudiants et des agents (chapitre 15) |
| [R-02] | Textes de l'Université d'Ebolowa et de la FSEG sur l'organisation des examens, la capitalisation, la compensation et le passage (à fournir : Q7) | Règles de calcul et de passage (chapitre 11) |

### Normes et standards

| Réf. | Norme | Usage |
| --- | --- | --- |
| [N-01] | ISO/IEC/IEEE 29148:2018 — Ingénierie des exigences | Structure du présent cahier : besoins des parties prenantes (chapitres 2 à 6), exigences du logiciel (chapitres 7 à 12) |
| [N-02] | IEEE 830-1998 — Spécification des exigences du logiciel | Référence complémentaire |
| [N-03] | IEEE 1016-2009 — Description de la conception d'un logiciel | Structure du dossier de conception |
| [N-04] | UML 2.5 | Cas d'utilisation, activités, états, modèle du domaine |
| [N-05] | Méthode Merise — étude préalable | Démarche de l'étude et de la critique de l'existant (chapitres 3 et 4) |
| [N-06] | NF X50-151 — Expression fonctionnelle du besoin | Formulation des besoins (chapitre 5) |

## Vue d'ensemble du document

| Chapitre | Contenu |
| --- | --- |
| 1 | Introduction : objet, portée, glossaire, références |
| 2 | Contexte : la faculté, son organisation académique, l'origine du projet, les parties prenantes |
| 3 | Étude de l'existant : organisation des services, processus actuels, documents en usage, SYGETU, infrastructure, volumes |
| 4 | Critique de l'existant : points forts, limites de SYGETU, constats et problèmes, risques actuels |
| 5 | Expression des besoins : besoins métier, besoins par acteur, besoins de qualité, contraintes, hypothèses |
| 6 | Solution fonctionnelle retenue : principes, modules, processus cibles, périmètre exclu |
| 7 | Acteurs et profils d'utilisateurs : ce que chacun peut faire, séparation des tâches, données sensibles |
| 8 | Cas d'utilisation |
| 9 | Exigences fonctionnelles et documents à produire |
| 10 | Règles de gestion, en langage métier |
| 11 | Exigences non fonctionnelles |
| 12 | Modèle conceptuel des données |
| 13 | Hypothèses, dépendances et risques du projet |
| 14 | Démarche de livraison en trois phases et validation |
| 15 | Conformité et traçabilité |
| Annexes | Points à valider, réponses de la FSEG, liste des écrans, validation |

## Public cible et niveaux de lecture

| Lecteur | Chapitres à lire en priorité |
| --- | --- |
| Doyen | 2, 3, 4, 5, 6, 14, annexe A |
| Bureau des inscriptions, CISI | 3, 4, 7, 8, 9, 10 |
| Commission de contrôle, jury | 3 (processus P-05 et P-06), 9, 10 |
| Équipe de conception, de développement et de recette | Tout le document, puis le dossier de conception |
