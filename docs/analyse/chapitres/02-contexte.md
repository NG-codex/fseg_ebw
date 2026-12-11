# Contexte

## La faculté et son activité

La Faculté des Sciences Économiques et de Gestion (FSEG) de l'Université d'Ebolowa forme des étudiants en Licence et en Master selon le système LMD : les enseignements sont regroupés en unités d'enseignement (UE) qui portent des crédits, évaluées chaque semestre par des travaux dirigés (TD) et un examen écrit anonyme, avec une session normale et une session de rattrapage. La scolarité, la cellule informatique et systèmes d'information (CISI), la commission de contrôle et les jurys produisent chaque année les procès-verbaux (PV), les relevés de notes et les listes d'admis qui conditionnent la progression des étudiants.

## La genèse du projet

La faculté dépend aujourd'hui de l'application SYGETU et de son prestataire, qui a verrouillé l'impression des PV. Plusieurs fonctions manquent (statistiques, suivi des paiements, gestion des enseignants), les notes de TD sont saisies ailleurs, la préinscription se fait à la main, et le serveur actuel présente des risques graves pour la conservation des notes. La FSEG a sollicité le CENADI pour concevoir une application web intégrée, maîtrisée par l'administration, couvrant tout le cycle académique de l'étudiant.

## Les acteurs institutionnels et la chaîne de responsabilité

| Acteur | Rôle |
| --- | --- |
| FSEG (Doyen) | Maître d'ouvrage : exprime le besoin, valide les livrables, prononce la recette |
| Université d'Ebolowa (Rectorat) | Plateforme de préinscription en ligne et, à terme, son interface de programmation (API) (Q30, Q84), dates des campagnes (Q37), textes académiques (Q7), consignes sur le Doctorat (Q28) |
| CENADI, Division de l'Exploitation et des Logiciels (DEL) | Maître d'œuvre : analyse, conçoit, réalise, déploie et forme |
| Madame le Directeur du CENADI | Sponsor côté maître d'œuvre ; approbation des décisions majeures |

## Positionnement du présent document dans la chaîne documentaire

Le projet suit la chaîne : note de cadrage (J0) → étude de l'existant (rapport d'audit et état des lieux) → **cahier d'analyse (J1)** → dossier de conception détaillée (J2) → réalisation en trois phases, chacune close par une recette : phase 1, mise en service pour la session normale du semestre 1 (recette le 15/01/2027) ; phase 2, clôture du semestre 1 (mars 2027) ; phase 3, application complète (juillet 2027). Le présent cahier transforme le diagnostic de l'existant et les réponses de la FSEG en spécifications précises du système à construire. Le dossier de conception détaillée (CENADI/DEL/FSEG/DC/2026-01) s'appuie sur lui et y renvoie.

## Organisation académique de la faculté

**Structure constatée (maquettes 2025-2026)**

| Cycle | Niveau | Organisation |
| --- | --- | --- |
| Licence | L1, L2 | Parcours commun « Sciences économiques et gestion » |
| Licence | L3 | Spécialités AED, CCA, EMI, IES, MSO |
| Master | M1 | Spécialités CCA, EMI, IES |
| Master | M2 | Au moins « Ingénierie économique et financière internationale » (liste à compléter) |
| Doctorat | — | Ouvert (4 doctorants en 2025-2026), non géré dans SYGETU |

**Évaluation**

- Chaque matière est évaluée par des travaux dirigés (présence et participation sur 8, contrôle continu sur 12) et un examen écrit anonyme ; sa note finale pondère l'examen et les TD selon la maquette (70/30 ou 100/0).
- Chaque semestre comporte une session normale et une session de rattrapage. La validation se fait par UE, avec compensation entre les matières d'une UE ; une matière validée l'est définitivement.
- Chaque formation compte 60 crédits par an ; la Licence en compte 180 et le Master 120.

## Cartographie des parties prenantes

| Partie prenante | Intérêt dans le système | Influence | Rôle dans le projet |
| --- | --- | --- | --- |
| Doyen de la FSEG | Fiabilité des actes académiques, pilotage | Décisive | Sponsor côté maître d'ouvrage ; validation finale ; prononce la recette |
| Bureau des inscriptions, transferts et statistiques | Préinscription, inscriptions, statistiques | Forte | Référente métier (Mme NDJENG, proposée) |
| Cellule informatique et systèmes d'information (CISI) | Saisies, administration, exploitation | Forte | Référent technique (M. OBOUGOU, proposé), futurs utilisateurs principaux |
| Commission de contrôle | Double contrôle avant levée de l'anonymat | Moyenne | Travaille sur les listes imprimées ; pas de compte |
| Jurys | Délibération, listes du jury de synthèse | Forte sur les règles | Travaillent sur les PV ; pas de compte |
| Enseignants | Notes de leurs matières, effectifs | Moyenne | Consultation (profil ENS) ; signature des listes de TD et des fiches de report |
| Étudiants et candidats | Résultats justes et publiés à temps | Faible sur le système, forte sur l'image | Bénéficiaires ; aucun accès direct à l'application |
| Rectorat de l'Université d'Ebolowa | Plateforme de préinscription en ligne et dates des campagnes, textes académiques, consignes sur le Doctorat | Décisive sur Q7, Q28 et Q84 | Consulté |
| Prestataire de SYGETU | Accès aux données existantes | Forte sur la reprise | Sollicité par la FSEG pour la reprise |
| CENADI – DEL (Directeur, équipe projet) | Réussite du projet | Décisive sur la réalisation | Maître d'œuvre : analyse, conception, réalisation, déploiement, formation ; équipe : superviseur des équipes techniques (M. YOUMBA), chef de projet technique, deux développeurs d'appui |

## Matrice RACI — responsabilités du projet

R : réalise ; A : approuve ; C : consulté ; I : informé.

| Activité | Équipe projet DEL | Superviseur | Directeur CENADI | Référents FSEG | Doyen FSEG |
| --- | --- | --- | --- | --- | --- |
| Note de cadrage | R | C | A | C | C |
| Cahier d'analyse (exigences, règles, habilitations) | R | C | I | C | A |
| Conception et architecture | R | A | I | C | I |
| Développement | R | A | I | C | I |
| Points de contrôle de la phase 1 | R | A | I | C | I |
| Livrables de la FSEG (maquettes, fichier des étudiants, PC) | C | I | I | R | A |
| Recette de chaque phase | R | C | I | R | A |
| Mise en production | R | C | A | C | I |
| Formation | R | I | I | C | I |

## Instances de gouvernance

| Instance | Composition | Fréquence | Rôle |
| --- | --- | --- | --- |
| Comité de pilotage | Directeur du CENADI ou représentant, superviseur des équipes techniques, Doyen de la FSEG ou représentant, chef de projet technique | À chaque jalon | Valider les livrables, arbitrer périmètre, délais et ressources |
| Comité technique | Superviseur des équipes techniques, chef de projet technique, référente métier, référent technique de la FSEG | Hebdomadaire | Suivre l'avancement, lever les points bloquants, valider les spécifications au fil de l'eau |
| Point d'avancement de l'équipe | Superviseur des équipes techniques, chef de projet technique, développeurs d'appui | Hebdomadaire ; à chaque point de contrôle de la phase 1 (18/12, 31/12, 8/01) | Suivre les jalons et les livrables ; compte rendu au Directeur à chaque point de contrôle |
