# Hypothèses, dépendances et risques du projet

## Méthodologie d'analyse des risques

Chaque risque est coté en probabilité (faible, moyenne, élevée) et en impact (faible, moyen, élevé) ; sa criticité est le croisement des deux. Le registre est revu à chaque comité de pilotage ; un risque dont la criticité augmente est remonté au Directeur du CENADI et au Doyen.

## Contraintes immuables du projet

| Type | Contrainte |
| --- | --- |
| Calendrier académique | Mise en service de la phase 1 avant la session normale du semestre 1 (recette le 15/01/2027), sans repli sur SYGETU ; aucune bascule au milieu d'une session ; phase 3 achevée avant la rentrée 2027-2028 |
| Réglementaire | Textes académiques de l'université et de la faculté (LMD, capitalisation, passage) ; loi n° 2024/017 sur les données personnelles |
| Technique | Fonctionnement sur le réseau local, sans dépendance à Internet ; phases 1 et 2 sur un PC de la faculté distinct du poste de SYGETU ; serveur dédié proposé après la mise en production |
| Données | Reprise des données de SYGETU et des registres de préinscription |
| Ressources | Chef de projet technique et deux développeurs d'appui, sous la supervision des équipes techniques ; outils de développement professionnels |
| Souveraineté | Code source, base et documentation propriété de l'administration ; technologies libres |

## Hypothèses de travail

Les hypothèses H-01 à H-06 du chapitre 5 conditionnent le calendrier ; chacune est suivie dans le registre ci-dessous par le risque qu'elle couvre (R1, R11, R15, R13, R12).

## Registre des risques du projet

| N° | Risque | Probabilité | Impact | Mesure de prévention ou de réponse |
| --- | --- | --- | --- | --- |
| R1 | Règles de calcul, de délibération et de passage incomplètes ou contradictoires | Élevée | Élevé | Document des règles de gestion validé par écrit avant le développement ; tests sur résultats déjà délibérés |
| R2 | Faible disponibilité des référents de la FSEG | Moyenne | Élevé | Désignation formelle ; calendrier de réunions fixé au lancement |
| R3 | Infrastructure insuffisante ou défectueuse | Moyenne | Élevé | Audit du 27/11/2026 ; PC distinct du poste de SYGETU sur l'onduleur de la faculté ; sauvegarde quotidienne et copie hors du local ; serveur dédié proposé après la mise en production |
| R4 | Données existantes incomplètes ou de mauvaise qualité | Élevée | Moyen | Contrôles à l'import ; nettoyage préalable avec la FSEG |
| R5 | Notes de TD remises en retard ou sur des fichiers non conformes | Moyenne | Moyen | Saisie à l'écran ou modèle Excel à contrôles intégrés (RG-51) ; remise exigée avant la levée de l'anonymat de chaque matière |
| R6 | Mise en service juste avant la session normale du semestre 1, sans repli sur SYGETU | Moyenne | Élevé | Points de contrôle des 18/12, 31/12 et 8/01 avec compte rendu au Directeur ; recette sur une épreuve réelle rapprochée de SYGETU ; exports Excel et PDF à chaque étape ; réinstallation documentée sur un second PC ; assistance sur place pendant la session |
| R7 | Délai court pour une équipe de trois développeurs, période de fêtes comprise | Élevée | Moyen | Conception stabilisée ; périmètre de la phase 1 gelé ; outils de développement professionnels et revue du code ; répartition par modules ; point hebdomadaire avec le superviseur |
| R8 | Résistance au changement des utilisateurs | Moyenne | Moyen | Implication des référents dès l'analyse ; formation ; guides par profil |
| R9 | Fuite ou altération de données sensibles | Faible | Élevé | Habilitations par rôle ; journalisation ; verrouillage des notes délibérées |
| R10 | Évolution du périmètre en cours de projet (déjà constatée depuis la version 0.1) | Élevée | Élevé | Découpage en trois phases ; périmètre de la phase 1 gelé ; toute demande nouvelle reportée en phase 2 ou 3 par défaut |
| R11 | Non-coopération du prestataire de l'application actuelle pour la récupération des données | Élevée | Élevé | Copie de la base SYGETU_DB hors du poste dès la semaine du 4 janvier 2027 ; démarche officielle de la FSEG si l’accès complet est refusé ; reconstitution des données à partir des listes, reçus et PV existants |
| R12 | Attribution du matricule par la FSEG en conflit avec une attribution par le Rectorat (doublons entre facultés) | Moyenne | Élevé | Position écrite du Rectorat avant le développement de la préinscription (P13) ; modèle de matricule paramétrable |
| R13 | Une seule équipe (CISI) fait toutes les saisies et les contrôles, sans séparation (réponse H4 du 06/12/2026) | Élevée | Élevé | Mode « équipe réduite » (RG-50) : en-têtes et notes d'une même épreuve par deux personnes ; double pointage par la commission de contrôle, extérieure à la cellule ; « saisi par / contrôlé par » sur les documents ; liste des cumuls au tableau de bord du Doyen ; validation du mode par la FSEG (Q86) |
| R14 | Documents contradictoires en circulation (anciennes versions) | Élevée | Moyen | Registre des livrables en vigueur ; versions remplacées marquées comme telles |
| R15 | PC de la faculté indisponible ou défaillant pendant les phases 1 et 2 | Moyenne | Élevé | PC distinct du poste de SYGETU remis le 4/01/2027 ; onduleur ; sauvegarde quotidienne ; réinstallation documentée et testée sur un second PC |
| R16 | Livrables de la FSEG en retard ou incomplets (maquettes du semestre 1 et enseignants par matière le 18/12, fichier des étudiants le 21/12, validation du modèle de PV le 31/12, PC le 4/01) | Élevée | Élevé | Dates bloquantes engagées par le Doyen ; modèles Excel à contrôles intégrés ; développement poursuivi sur données fictives ; alerte au Directeur le jour même |

## Risques hérités de l'existant

Les risques RX1 à RX5 constatés sur le serveur et l'application actuels (chapitre 4) sont traités par les exigences ENF-03, ENF-04, ENF-06 et ENF-12 et par l'hébergement sur un poste distinct, puis sur un serveur dédié (R3, R15). Le risque RX1 (perte des notes) appelle une action immédiate de la faculté, indépendante du projet : sauvegarde complète de SYGETU_DB copiée sur un support externe.

## Synthèse des risques — carte de chaleur

| Probabilité \ Impact | Faible | Moyen | Élevé |
| --- | --- | --- | --- |
| Élevée | — | R4, R7, R14 | **R1, R10, R11, R13, R16** |
| Moyenne | — | R5, R8 | R2, R3, R6, R12, R15 |
| Faible | — | — | R9 |

## Facteurs critiques de succès

| Facteur | Indicateur | Cible |
| --- | --- | --- |
| Règles académiques écrites et validées avant le développement du calcul | Règles bloquées restantes | 0 avant la clôture du semestre 1 (phase 2) |
| Disponibilité des référents de la FSEG | Réunions du comité technique tenues | Au moins deux par mois |
| Jeu de résultats déjà délibérés fourni | Épreuve réelle remise ; semestre de référence remis | Avant la recette de la phase 1 ; avant la phase 2 |
| Exactitude des calculs | Écarts avec le semestre de référence | 0 |
| Production des PV sans retraitement | PV générés conformes | 100 % |
| Adoption | Utilisateurs formés et actifs | 100 % des utilisateurs prévus |
| Continuité | Restauration d'une sauvegarde testée | Avant la mise en service de la phase 1 |
| Livrables de la FSEG | Livrables remis aux dates bloquantes | 100 % |
