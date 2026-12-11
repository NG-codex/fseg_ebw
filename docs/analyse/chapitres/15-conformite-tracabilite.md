# Conformité légale et matrice de traçabilité

## Conformité à la loi n° 2024/017 sur la protection des données personnelles

La loi n° 2024/017 du 23 décembre 2024 relative à la protection des données à caractère personnel au Cameroun s'applique aux données des étudiants, des candidats et des agents.

| Principe de la loi | Exigence de l'application | Références |
| --- | --- | --- |
| Finalité déterminée | Les données servent à la gestion de la scolarité, des examens et des diplômes ; la fiche de préinscription porte une mention d'information paramétrable | ENF-13 ; F-57, F-63 |
| Minimisation | Seules les données utiles sont saisies ; les écrans de saisie des notes n'affichent aucune identité ; les statistiques sont agrégées | ENF-02, ENF-13 ; F-23, F-45 à F-48 |
| Exactitude | Toute correction d'identité passe par une demande motivée et validée ; historique conservé | F-65 ; RG-35 ; UC-18 |
| Durée de conservation | Notes, PV et décisions conservés en permanence ; durées des pièces de préinscription, du journal et des sauvegardes à fixer par l'université | ENF-13 ; Q76 |
| Sécurité et confidentialité | Accès par profil, séparation des tâches, journal chaîné, sauvegardes chiffrées | ENF-01 à ENF-06, ENF-12 ; chapitre 7 |
| Droits des personnes | Accès : relevé et fiche étudiant éditables à la demande ; rectification : demande de correction ; chaque demande journalisée | F-42, F-65 |
| Absence de transfert | Données hébergées sur le réseau local de la faculté ; aucun service sur Internet | ENF-05, ENF-10 |
| Responsabilités | Responsable du traitement : l'Université d'Ebolowa (FSEG) ; le CENADI conçoit et installe ; formalités auprès de l'autorité de protection à préciser | Q76 |

## Conformité aux textes académiques

| Texte | Prise en compte | État |
| --- | --- | --- |
| Système LMD : UE, crédits, semestres, sessions normale et de rattrapage | Modèle du domaine (chapitre 12) ; RG-02 à RG-06, RG-10, RG-11 | Confirmé par les réponses de la FSEG |
| Validation par UE, compensation entre les matières d'une UE, acquis définitifs | RG-05, RG-20 | Confirmé |
| Capitalisation et passage au niveau supérieur | RG-12 | Bloqué : texte attendu (Q7) |
| Délibération après le rattrapage, par bornes | RG-10, RG-13 | Confirmé |
| Moratoire accordé par le Doyen ; rétention des résultats | RG-29, RG-30 | Confirmé |
| Attribution du matricule | RG-34 | Par la FSEG (retour du 06/12/2026, Q51, Q56) |

## Conformité à la norme ISO/IEC/IEEE 29148:2018

| Contenu attendu par la norme (besoins des parties prenantes, puis exigences du logiciel) | Chapitre |
| --- | --- |
| Objet, portée, définitions, références | 1 |
| Besoins des parties prenantes : contexte et finalité de l'organisation, parties prenantes | 2 |
| Besoins des parties prenantes : situation actuelle, processus, documents, problèmes | 3, 4 |
| Besoins des parties prenantes : besoins, contraintes, hypothèses | 5 |
| Concept d'exploitation de la solution | 6 |
| Exigences du logiciel : utilisateurs et profils | 7 |
| Exigences du logiciel : fonctions | 8, 9 |
| Exigences du logiciel : règles de gestion et données | 10, 12 |
| Exigences du logiciel : utilisabilité, performance, sécurité, fiabilité, maintenabilité | 11 |
| Vérification (critères d'acceptation) | 14 |
| Traçabilité | 4, 15 |

## Matrice de traçabilité globale

La traçabilité se lit en deux temps :

1. **des constats aux besoins, puis aux modules, aux cas d'utilisation et aux critères d'acceptation** : chapitres 4 et 5 (tableaux « Des constats aux besoins » et « Besoins métier ») ;
2. **des fonctions aux habilitations, aux écrans, aux règles, aux routes de l'interface de programmation et aux tests** : matrice ci-dessous, générée depuis les sources du dépôt à chaque export, de sorte qu'elle reste exacte quand le programme évolue.

<!-- inclure: tracabilite -->

## Synthèse de conformité

| Domaine | Couverture |
| --- | --- |
| Besoins métier | 17 besoins, chacun couvert par au moins un module, une fonction et un cas d'utilisation |
| Exigences fonctionnelles | 75 fonctions, chacune reliée à ses profils, ses écrans, ses règles et ses tests |
| Protection des données personnelles | Huit principes de la loi couverts ; deux points à préciser par l'université (Q76) |
| Textes académiques | Règles confirmées, sauf la capitalisation et le passage (Q7) |
