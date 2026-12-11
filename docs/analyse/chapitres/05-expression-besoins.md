# Expression des besoins

Les besoins naissent des constats du chapitre 4 et des demandes exprimées par la faculté. Ils sont formulés en termes de résultat attendu, sans préjuger de la solution.

## Besoins métier (BM)

Les besoins métier reformulent, du point de vue de la faculté, ce que l'application doit lui permettre. Ils sont la racine de la traçabilité : chaque besoin est couvert par des fonctions (chapitre 9), des cas d'utilisation (chapitre 8) et des critères d'acceptation (chapitre 14).

| Réf. | Besoin métier | Origine | Priorité | Modules | Cas d'utilisation | Critères | Phase |
| --- | --- | --- | --- | --- | --- | --- | --- |
| BM-01 | Produire soi-même, sans prestataire, tous les PV, relevés et listes, conformes aux modèles de la faculté | C1 ; OS4, OS5 | M | M8, M2 | UC-16, UC-19 | CA-03 | 1 à 3 |
| BM-02 | Garantir l'anonymat des copies et la séparation des saisies jusqu'à la levée de l'anonymat | C2, C3, C7 ; OS3 | M | M6, M1 | UC-03, UC-04, UC-05 | CA-05, CA-06 | 1 |
| BM-03 | Tracer toute modification de note, de paiement ou de décision, sans suppression possible | C2, C12 ; OS3 | M | M1, tous | UC-05, UC-08, UC-10 | CA-07, CA-12 | 1 |
| BM-04 | Calculer les notes, moyennes, validations d'UE et crédits exactement selon les règles de la faculté | OS2 | M | M7, M2 | UC-15, UC-06 | CA-01 | 1 |
| BM-05 | Délibérer après le rattrapage par bornes collectives, appliquées et archivées par l'application | C8 ; OS4 | M | M7 | UC-06 | CA-01 | 2 |
| BM-06 | Préinscrire les candidats et attribuer à chacun un matricule unique, sans doublon ni reçu réutilisé | C4 ; OS1 | M | M3 | UC-01, UC-21 | CA-04 | 3 |
| BM-07 | Suivre les paiements, décider de l'autorisation à composer et retenir les résultats des étudiants non en règle | C5 ; OS1 | M | M4, M7 | UC-02, UC-17, UC-07 | CA-08 | 1 (autorisation) ; 3 |
| BM-18 | Connaître, dans la situation financière de chaque étudiant, le statut de ses frais médicaux de l'année | Demande de la FSEG du 08/12/2026 | M | M4 | UC-02 | CA-08 | 1 (autorisation) ; 3 |
| BM-08 | Gérer les redoublants et les étudiants en dette niveau par niveau, sans fausser moyennes et effectifs | C9 | M | M4, M7 | UC-13 | CA-01 | 2 |
| BM-09 | Saisir les notes de TD dans l'application, avec un import de secours | C6 ; OS6 | M | M5 | UC-14 | CA-02 | 1 |
| BM-10 | Disposer de statistiques et d'un tableau de bord pour piloter la faculté | C10 ; OS5 | S | M8 | UC-20 | CA-13 | 2 ; 3 |
| BM-11 | Corriger une identité ou bloquer un matricule par une décision motivée et validée | C12 | M | M3 | UC-18 | CA-07 | 2 ; ultérieure (blocage) |
| BM-12 | Paramétrer chaque année sans développement (maquettes, règles, identité des documents), y compris par classeur Excel | OS2, OS6 | M | M2 | UC-11, UC-12 | CA-14 | 1 |
| BM-13 | Ne plus perdre de données : sauvegardes vérifiées, copie hors du local, restauration testée | C11 | M | M1 | UC-10 | CA-10 | 1 |
| BM-14 | Reprendre les étudiants et les acquis de SYGETU | OS6 | M | M2, M3, M4 | UC-13 | CA-02 | 2 |
| BM-15 | Travailler en français ou en anglais, et produire les documents dans les deux langues | Bilinguisme de l'université | M | Tous | UC-09, UC-16 | CA-09 | 1 |
| BM-16 | Préinscrire sur des sites éloignés sans réseau (suspendu : préinscription en ligne) | C13 | C | M9 | UC-21 | — | Suspendu |
| BM-17 | Réduire le temps des saisies répétitives par une lecture automatique vérifiée (phase 3) | C14 | C | M9 | UC-22 | — | 3 |

## Besoins par acteur

| Acteur | Besoins principaux | Besoins métier |
| --- | --- | --- |
| A1 Administrateur (ADM) | Comptes simples à gérer ; sauvegardes surveillées ; journal consultable | BM-03, BM-13 |
| A2 Gestionnaire de scolarité (GS) | Guichet rapide ; contrôles automatiques des doublons et des reçus ; listes prêtes à imprimer ; paramétrage sans développement | BM-06, BM-07, BM-08, BM-12, BM-14 |
| A3 Opérateur des en-têtes (OSE) | Saisie au clavier ; contrôle immédiat du matricule ; notes de TD dans le même outil | BM-02, BM-09 |
| A4 Opérateur des notes (OSN) | Grille de saisie rapide par anonymat ; aucune identité visible | BM-02 |
| A5 Responsable des examens (RE) | Suivi de session ; contrôles bloquants ; calcul fiable ; recalcul après requête | BM-02, BM-04, BM-05 |
| A6 Secrétaire du jury (SJ) | Écran de délibération lisible en projection ; effet des bornes visible | BM-05 |
| A7 Enseignant (ENS) | Effectifs et résultats de ses matières | BM-10 |
| A8 Responsable de la faculté (RF) | Vue d'ensemble ; validations en attente ; documents vérifiables | BM-01, BM-10, BM-11 |

## Caractéristiques des futurs utilisateurs

| Profil | Qui | Compétence informatique attendue | Fréquence d'usage |
| --- | --- | --- | --- |
| ADM Administrateur système | CISI ; CENADI pendant le déploiement | Élevée (Linux, sauvegardes) | Hebdomadaire |
| GS Gestionnaire de scolarité | CISI, bureau des inscriptions, transferts et statistiques | Bureautique courante | Quotidienne ; pointes à la préinscription et aux inscriptions |
| OSE Opérateur des en-têtes | CISI | Saisie rapide au clavier | Pointes après chaque session d'examens |
| OSN Opérateur des notes | CISI, autre agent | Saisie rapide au clavier | Pointes après chaque session d'examens |
| RE Responsable des examens | Commission désignée par le Doyen, avec la CISI | Bureautique courante | Chaque session |
| SJ Secrétaire du jury | CISI | Bureautique courante | Délibérations |
| ENS Enseignant | Enseignants de la FSEG | Navigation web | Occasionnelle (consultation) |
| RF Responsable de la faculté | Doyen (consultation) ; chef de la cellule informatique (validations) | Navigation web | Hebdomadaire (pilotage, validations) |

Les utilisateurs ne sont pas informaticiens, sauf l'administrateur : l'application doit être utilisable après une courte formation, avec des messages en langage courant, dans la langue de chacun (français ou anglais).

## Besoins de qualité

| Besoin de qualité | Pourquoi | Exigences (chapitre 11) |
| --- | --- | --- |
| Exactitude et confiance | Les résultats conditionnent la progression des étudiants | ENF-03, ENF-04, CA-01 |
| Confidentialité | Anonymat des copies ; données personnelles | ENF-02, ENF-12, ENF-13 |
| Continuité | Le serveur actuel menace les notes de plusieurs années | ENF-05, ENF-06 |
| Simplicité d'usage | Utilisateurs non informaticiens ; périodes de saisie intenses | ENF-08, ENF-09 |
| Autonomie | Fin de la dépendance à un prestataire | ENF-10, ENF-11 |
| Rapidité | Publication des résultats dans les délais | ENF-07 |

## Contraintes générales

### Contraintes réglementaires

- Protection des données personnelles : loi n° 2024/017 du 23 décembre 2024 (chapitre 15).
- Règles académiques de l'université et de la faculté : capitalisation, compensation, passage, délibération ; le texte en vigueur est attendu (Q7).
- Attribution du matricule : par la FSEG (cellule informatique, après validation du dossier par le chef du bureau des inscriptions ; retour du 06/12/2026, Q51, Q70).

### Contraintes techniques et organisationnelles

- Hébergement accessible depuis le réseau local, sans dépendance à Internet : pendant les phases 1 et 2, sur un PC de la faculté distinct du poste de SYGETU, avec l'onduleur de la faculté et un disque externe de sauvegarde ; un serveur dédié est proposé après la mise en production, dimensionné sur les mesures des phases 1 et 2 (dossier de conception).
- Postes de travail : au moins quatre postes simultanés pendant les périodes d'examen (saisie des en-têtes, saisie des notes, contrôle, scolarité) ; la note de cadrage relève un seul poste pleinement opérationnel.
- Préinscription saisie par les candidats sur la plateforme en ligne de l'université (Q30), sans transmission de données à la faculté aujourd'hui : dans un premier temps, l'application reprend le fichier numérique de la fiche de préinscription, téléchargé depuis le site (lecture vérifiée par l'agent) ; ensuite, elle les recevra directement de la plateforme par son interface de programmation (API), si l'université la met à disposition (Q84).
- Reprise des données de SYGETU (étudiants, acquis des redoublants) dépendante de l'accès à sa base (point P11 de la note de cadrage).
- Mise en service hors période d'examens, de délibérations et de préinscription.

## Hypothèses et dépendances

| N° | Hypothèse ou dépendance | Effet si elle n'est pas vérifiée |
| --- | --- | --- |
| H-01 | La FSEG fournit le texte sur la capitalisation, la compensation et le passage (Q7) | Les calculs concernés restent bloqués (anomalie « règle non définie ») |
| H-02 | L'accès à la base de SYGETU est obtenu pour la reprise | Reprise des étudiants et des acquis par fichiers Excel reconstitués |
| H-03 | Un PC de la faculté, distinct du poste de SYGETU, est disponible le 4 janvier 2027 pour la phase 1 | Installation décalée d'autant ; recette sur une machine du CENADI |
| H-04 | La CISI effectue tous les travaux sans séparation entre ses agents (réponse H4 du 06/12/2026) | Mode « équipe réduite » (RG-50) : un seul contrôle bloquant (en-têtes et notes d'une même épreuve par deux personnes), double pointage par la commission de contrôle |
| H-05 | L'université met à disposition une interface de programmation (API) de sa plateforme de préinscription (Q84) | Fichier numérique de la fiche téléchargé depuis le site, ou saisie manuelle |
| H-06 | Un semestre déjà délibéré est fourni pour la recette | Critère CA-01 non vérifiable |
| H-07 | La FSEG remet ses livrables de la phase 1 aux dates fixées : maquettes du semestre 1 (18/12), fichier des étudiants inscrits (21/12), validation du modèle de PV des notes par matière (31/12), PC (4/01) | Chaque jour de retard est retiré à la recette de la phase 1 |
