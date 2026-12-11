# Démarche de livraison en trois phases et validation

## Principes directeurs

- **Conception stabilisée, réalisation en trois phases** : les règles, le modèle de données, les écrans et les éditions sont arrêtés ; chaque phase livre un périmètre utilisable en exploitation réelle, clos par une recette.
- **Phase 1 non négociable** : la session normale du semestre 1 (fin janvier 2027) est traitée par la nouvelle application ; SYGETU reste intact comme source de la reprise des données et comme référence de contrôle des résultats.
- **Validation continue avec la FSEG** : chaque fonction est montrée et validée au fil de l'eau par les référents, sur des données fictives puis réelles.
- **Périmètre gelé par phase** : toute demande nouvelle est reportée à la phase suivante par défaut.

## Vue d'ensemble des phases

| Phase | Période | Contenu | Modules | Recette |
| --- | --- | --- | --- | --- |
| 1 — Mise en service (POC) | 10/12/2026 – 15/01/2027 ; exploitation pendant la session normale | Comptes, journal et sauvegarde ; paramétrage du semestre 1 ; étudiants inscrits (anciens et nouveaux) chargés depuis le fichier de la faculté ; autorisation à composer ; notes de TD ; en-têtes et notes par anonymat, saisis manuellement ; contrôles et levée de l'anonymat ; calcul ; PV des notes par matière | M1, M2, M4 (partie), M5, M6, M7 (partie), M8 (partie) | 15/01/2027 : déroulé complet sur une épreuve réelle d'une session passée, rapproché de SYGETU |
| 2 — Clôture du semestre 1 | Février – mars 2027 | Reprise des données de SYGETU ; PV du semestre 1 complétés sans ressaisie ; historique des redoublants ; résultats par UE et PV semestriels de synthèse ; rattrapage, délibération par bornes, publication et rétention ; requêtes ; relevés et profils | M4, M7, M8 | Fin mars 2027 : semestre 1 clôturé ; rejeu d'un semestre déjà délibéré (CA-01) |
| 3 — Application complète | Avril – juillet 2027 | Préinscription (candidature par candidature, puis API de l'université), matricule ; inscription annuelle ; paiements et frais médicaux au fil de l'eau ; second semestre et fin d'année ; statistiques et tableau de bord ; lecture automatique (OCR et écriture manuscrite) ; serveur dédié ; formation ; arrêt de SYGETU | M2, M3, M4, M7, M8, M9 | Juillet 2027 : application prête pour la rentrée 2027-2028 |
| Évolutions ultérieures | Après la phase 3 | Traduction automatique, blocage des matricules, report des arriérés, répartition des enseignements ; préinscription hors ligne (suspendue) | M2, M3, M4, M8 | Au cas par cas |

Le plan détaillé, tâche par tâche, est tenu dans le dépôt (`docs/plan-increments.md`) et dans la note de présentation des phases [P-11].

## Calendrier et points de contrôle de la phase 1

| Période | Travaux | Point de contrôle |
| --- | --- | --- |
| 10 – 18 décembre 2026 | Socle (comptes, journal, sauvegarde), paramétrage (maquettes, enseignants et affectations), chargement des étudiants et des paiements, calcul des autorisés | 18/12 : import et listes des autorisés opérationnels sur données fictives |
| 21 – 31 décembre 2026 | Notes de TD, en-têtes, notes, listes de contrôle, levée de l'anonymat, calcul, PV des notes par matière ; tests internes | 31/12 : circuit complet de bout en bout ; modèle de PV validé par la faculté |
| 4 – 8 janvier 2027 | Installation sur le PC de la faculté, chargement des données réelles, comptes des agents | 8/01 : données réelles chargées, listes des autorisés validées par la scolarité |
| 11 – 15 janvier 2027 | Recette sur une épreuve réelle, formation des agents, corrections | 15/01 : procès-verbal de recette, mise en service |
| Fin janvier – mi-février 2027 | Exploitation de la session normale, avec assistance sur place | PV des notes de la session normale |

Chaque point de contrôle fait l'objet d'un compte rendu au Directeur du CENADI ; un point non atteint est signalé le jour même avec la mesure de rattrapage retenue. Les livrables attendus de la FSEG à ces dates sont des points bloquants (hypothèse H-07, risque R16).

## Ateliers de validation et conduite du changement

| Atelier | Participants | Objet | Moment |
| --- | --- | --- | --- |
| Validation du cahier d'analyse | Doyen, référents, équipe projet | Valider les exigences, les règles et les habilitations (J1) | Avant la conception détaillée |
| Revue des maquettes | Référents, agents de la CISI | Valider les écrans et les fenêtres | Avant le développement de chaque phase |
| Validations au fil de l'eau | Référents, futurs utilisateurs | Valider chaque fonction sur des données fictives, puis réelles | Pendant chaque phase ; points de contrôle de la phase 1 |
| Validation du modèle de PV des notes par matière | Référents, commission de contrôle | Valider le PV produit sur données fictives | 31/12/2026 |
| Recette sur une épreuve réelle | RE, commission, référents | Rapprocher les résultats de ceux de SYGETU | 11 – 15/01/2027 |
| Rejeu d'un semestre | RE, commission, référents | Comparer ligne à ligne avec un PV officiel | Phase 2 |
| Formation par profil | Tous les utilisateurs | Prendre en main l'application | Avant chaque mise en service (janvier 2027, puis phases 2 et 3) |

## Stratégie de tests

| Famille | Contenu | Source |
| --- | --- | --- |
| Tests du moteur de calcul | Exemples chiffrés des règles de gestion, cas limites | Chapitre 11 |
| Scénario de bout en bout | Les 22 cas d'utilisation enchaînés sur une année fictive (deux formations, une quarantaine d'étudiants dont un redoublant, un étudiant en dette, un étudiant non en règle et un candidat en doublon) | Chapitre 8 |
| Tests de recette par écran | Critères d'acceptation de chaque écran | Dossier de conception, Livre 5 |
| Tests d'habilitation | Chaque fonction appelée avec chaque profil ; chaque paire de profils incompatibles | Chapitre 6 |
| Recette sur une épreuve réelle (phase 1) | Zéro écart avec les résultats de SYGETU | Critère CA-01 (partiel) |
| Rejeu d'un semestre réel (phase 2) | Zéro écart avec le PV officiel | Critère CA-01 |

## Critères d'acceptation

Chaque phase est acceptée sur les critères qui la concernent ; l'application complète est acceptée lorsqu'elle reproduit sans écart un semestre déjà délibéré par la FSEG et produit ses documents sans intervention extérieure. Le détail des cas de test figure dans le cahier de recette.

| N° | Critère | Méthode de vérification |
| --- | --- | --- |
| CA-01 | Notes finales, résultats par UE, crédits et décisions identiques à ceux d'un semestre déjà délibéré | Rejeu d'un semestre réel fourni par la FSEG, comparaison ligne à ligne |
| CA-02 | Toutes les fonctions de priorité M de la phase concernée sont disponibles et conformes | Déroulement du cahier de recette |
| CA-03 | Les éditions E-01 à E-26 et E-28 à E-30 sont produites conformes aux modèles | Comparaison avec les modèles fournis |
| CA-04 | Préinscription : un bordereau ne sert qu'une fois, un matricule n'est attribué qu'une fois, les doublons sont signalés | Jeux d'essai |
| CA-05 | Un utilisateur n'accède qu'aux fonctions de son profil ; un cumul incompatible est refusé | Tests par profil et par paire de profils |
| CA-06 | L'opérateur des notes ne peut obtenir aucune identité avant la levée de l'anonymat | Essais sur les écrans et contrôle des accès |
| CA-07 | Toute modification de note est tracée ; une matière acquise ne peut plus être modifiée | Modification test puis contrôle du journal |
| CA-08 | Les résultats d'un étudiant non en règle sont retenus, puis publiés dès son paiement | Scénario de paiement après publication |
| CA-09 | L'interface et les documents prévus sont disponibles en français et en anglais | Revue des écrans et documents dans les deux langues |
| CA-10 | Une sauvegarde peut être restaurée sans perte | Restauration sur un environnement de test |
| CA-11 | Aucune anomalie bloquante ouverte | Bilan de recette signé |
| CA-12 | Une modification d'une note faite directement dans la base est signalée par la vérification du journal | Test de rupture du chaînage sur l'environnement de recette |
| CA-13 | Les chiffres du tableau de bord de pilotage concordent avec les écrans détaillés | Comparaison sur le jeu de recette |
| CA-14 | Le paramétrage complet d'une année peut être fait par le modèle Excel, et un modèle pré-rempli rechargé sans modification ne produit aucune différence | Aller-retour sur le jeu de recette |

La recette de chaque phase est prononcée par la FSEG au moyen d'un PV de recette : le 15/01/2027 pour la phase 1, à la clôture du semestre 1 pour la phase 2, en juillet 2027 pour la phase 3.

## Documentation utilisateur et technique prévue

| Document | Public | Livré au lot |
| --- | --- | --- |
| Guides utilisateurs, un par profil | Agents de la faculté | Phase 1 (fonctions du POC), complétés en phases 2 et 3 |
| Supports de formation | Agents, formateurs relais | Avant chaque mise en service |
| Manuel d'installation et d'exploitation | Administrateur système | Phase 1 (PC de la faculté), mis à jour en phase 3 (serveur dédié) |
| Dossier de conception détaillée | Équipe de développement et de maintenance | Tenu à jour avec le code |
| Cahier de recette et PV de recette | FSEG, équipe projet | À la fin de chaque phase |
