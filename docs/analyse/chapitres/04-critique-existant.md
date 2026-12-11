# Critique de l'existant

La critique confronte l'existant décrit au chapitre 3 aux attentes de la faculté. Elle relève d'abord ce qui fonctionne et doit être conservé, puis les limites de l'outil, les problèmes d'organisation qui en découlent et les risques actuels. Chaque problème est relié au besoin qu'il fait naître (chapitre 5).

## Points forts à conserver

| N° | Point fort | Ce qu'il faut en garder |
| --- | --- | --- |
| PF-01 | L'anonymat des copies, tamponné au composteur sur l'en-tête et le cahier juste après l'épreuve, à l'insu des candidats, sans impression ni étiquette | Même pratique ; l'application s'y adapte (saisie de l'en-tête, puis des notes) |
| PF-02 | Le double contrôle par une commission extérieure à la cellule, avant la levée de l'anonymat | Contrôle conservé et rendu obligatoire, avec trace du pointage |
| PF-03 | Des règles de calcul connues et appliquées de façon constante (pondérations, compensation dans l'UE, seuil de 10/20, acquis définitifs) | Mêmes règles, paramétrées et vérifiables par des exemples chiffrés |
| PF-04 | Une délibération collective par bornes, préparée par des statistiques par tranches | Même déroulé ; bornes appliquées par l'application |
| PF-05 | Des documents connus des étudiants et des jurys (PV, relevé, profil, listes) | Mêmes documents, améliorés à la demande de la faculté |
| PF-06 | Une équipe qui maîtrise toute la chaîne, de la préinscription aux éditions | Outil adapté à une équipe réduite (chapitre 7) |
| PF-07 | Des codes de cycles, niveaux, UE et matières stables d'une année sur l'autre | Codes repris tels quels |

## Limites de SYGETU

| N° | Limite constatée | Conséquence | Réponse de la nouvelle application |
| --- | --- | --- | --- |
| LS-01 | Pas d'inscription annuelle : SYGETU ne connaît que la fiche de l'étudiant ; l'inscription est manuelle | Ni niveau ni statut d'une année (redoublant, dette) dans le système ; listes établies à la main | Inscription annuelle, statut et programme de l'étudiant (RG-19) |
| LS-02 | Pas de suivi des paiements des droits universitaires | Liste des autorisés à composer établie hors système ; résultats non retenus automatiquement | Reçus enregistrés, autorisation calculée (RG-08, RG-09), rétention (RG-30) |
| LS-03 | Pas de préinscription ni d'attribution contrôlée du matricule | Doublons possibles, compteur tenu à la main | Reprise des candidatures une par une depuis la fiche numérique, puis par l'API de l'université ; contrôle des doublons, compteur unique (RG-33, RG-34, RG-36) |
| LS-04 | Suppression d'anonymats sans motif ni trace (écran 401) | Fraude possible | Aucune suppression ; correction motivée et journalisée |
| LS-05 | Contrôle d'accès par menus, sans profil ni séparation des tâches | Tout utilisateur d'un menu fait tout ce qu'il contient | Profils, périmètres et journal ; séparation adaptée à l'équipe (RG-50) |
| LS-06 | PV et impressions verrouillés par le prestataire | Dépendance pour chaque session | Éditions paramétrées produites par la faculté |
| LS-07 | Ni statistiques ni tableau de bord ; exports non vérifiés | Pilotage impossible | Statistiques, tableau de bord du Doyen, exports |
| LS-08 | Doctorat non géré ; notes de TD sur une plateforme séparée | Données dispersées | Cycle DOC paramétrable ; TD dans l'application |
| LS-09 | Client lourd sur un seul serveur sans correctifs, sauvegarde ancienne sur le même disque | Perte de données possible | Application web sur un poste distinct de celui de SYGETU (phases 1 et 2), puis serveur dédié ; sauvegardes quotidiennes copiées hors du local |

## Critique des documents en usage

| Document | Problème constaté | Conséquence |
| --- | --- | --- |
| Tous les PV et listes (D-10 à D-15) | Mise en page verrouillée par le prestataire | Aucune évolution possible sans lui (nouvelle colonne, signataire, en-tête) |
| PV et liste des admis (D-10, D-12, D-14, D-15) | Aucune zone de signature prévue : les membres du jury signent dans les marges, en haut et en bas de la page ; en-tête en français seulement, sans logo | Document peu lisible, signataires difficiles à identifier ; présentation peu officielle |
| PV semestriel (D-12) | Pas de moyenne du semestre (la FSEG a demandé de l'ajouter le 07/12/2026) | Le jury doit la recalculer pour apprécier un étudiant |
| Fiche de préinscription (D-04) | Informations disponibles en fichier numérique et dans un code QR, mais ressaisies à la main ; le fichier joint tous les quitus, y compris celui de 3 000 FCFA destiné aux anciens étudiants | Double saisie, erreurs de recopie ; risque qu'un nouveau candidat paie des frais qu'il ne doit pas |
| Registre des préinscrits (D-01) | Double saisie : le candidat saisit en ligne, la faculté ressaisit à la main depuis le dossier papier ; saisie libre, sans contrôle ; matricule produit à la main ; colonnes d'inscription mêlées à la préinscription | Temps perdu en période de rentrée, erreurs de recopie, doublons, risque de matricule en double |
| Fichier des paiements | Les frais médicaux ne sont suivis nulle part : on ne sait pas quel étudiant les a payés (constat de la FSEG du 08/12/2026) | Impossible de connaître la situation financière complète d'un étudiant |
| Reçus bancaires (D-03) | Vérification visuelle reçu par reçu ; le relevé de la banque n'est obtenu que sur demande et n'est pas rapproché systématiquement | Un faux reçu ou un reçu réutilisé n'est repérable que par l'œil de l'agent |
| Listes de contrôle (D-07, D-08) | Pointage sur papier, résultat non enregistré | Impossible de prouver qu'une épreuve a été contrôlée |
| Fiche de délibération et statistiques des crédits (D-11, D-13) | Décision du jury manuscrite, appliquée à la main | Risque d'erreur et aucune trace de l'application des bornes |
| PV des notes (D-10) | Redoublants et étudiants en dette mêlés aux autres | Effectifs et statistiques de la matière faussés |
| Relevé de notes (D-16) | Accents mal imprimés ; crédits absents sur les matières compensées ; année civile au lieu de l'année académique | Document officiel peu soigné, lecture ambiguë |
| Profil académique (D-17) | Matières non regroupées par UE ; anciens et nouveaux codes en double ; crédits non imprimés ; validées et non validées indistinctes | Profil difficile à interpréter pour l'étudiant et les commissions |
| Liste des étudiants à ne pas afficher (D-18) | Tenue à la main à partir du fichier des paiements | Oubli possible ; un étudiant en règle peut rester masqué |
| Autorisation de moratoire (D-06) | Lettre sans suivi de l'échéance | Moratoires expirés non détectés |

## Constats et problèmes

Chaque constat (C-xx) est relié au problème qu'il pose à la faculté, au besoin retenu (chapitre 5) et à la réponse de la solution (chapitres 6 à 10).

| N° | Constat | Problème pour la faculté | Besoin retenu | Réponse dans l'application |
| --- | --- | --- | --- | --- |
| C1 | PV et éditions verrouillés par le prestataire | Dépendance extérieure pour chaque session | Produire soi-même tous les documents | F-41 à F-44, F-57 ; G1 à G11 ; É-17, É-21 |
| C2 | Suppression d'associations anonymat-matricule sans motif | Fraude possible, aucune trace | Aucune suppression ; toute correction motivée et journalisée | F-20, F-25, F-54 ; RG-14, RG-39 ; journal chaîné |
| C3 | Fichiers anonymats/matricules et relevés nominatifs en clair dans le dossier de l'application | Fuite de l'anonymat et de données personnelles | Séparation stricte des saisies ; accès par profil ; aucun fichier en clair | Profils OSE et OSN incompatibles ; F-22 confidentiel ; matrice des rôles |
| C4 | Préinscription en ligne sur le site de l'université, puis dossier papier et registre Excel ; inscription annuelle manuelle, absente de SYGETU | Doublons, matricules attribués hors système | Saisie du dossier au guichet, contrôle des doublons et des reçus, matricule attribué une seule fois | F-63 à F-66 ; RG-33 à RG-37 ; É-23 |
| C5 | Paiements des DU contrôlés sur reçus papier | Autorisation à composer difficile à établir, arriérés non suivis | Enregistrement des reçus, autorisation calculée, arriérés reportés | F-11 à F-15, F-61, F-62 ; RG-08, RG-09, RG-29, RG-30, RG-42 |
| C6 | Notes de TD sur une plateforme séparée | Double saisie, écarts | Saisie des TD dans l'application, import de secours | F-16 à F-19 ; É-09 |
| C7 | Double contrôle par une commission (listes anonymats-noms puis anonymats-notes) | Contrôle manuel, non tracé | Même double contrôle, obligatoire avant la levée de l'anonymat, tracé | F-22, F-24, F-25, F-26 ; RG-31 ; É-12 |
| C8 | Délibération par matière après le rattrapage, sur les statistiques par intervalles | Bornes appliquées à la main | Bornes saisies et appliquées par l'application, éléments signés archivés | F-33, F-34, F-36 ; RG-10, RG-13 ; É-15 |
| C9 | Redoublants et étudiants en dette mêlés dans les listes | Effectifs et moyennes faussés | Gestion niveau par niveau ; dettes dans une section à part, hors moyennes et effectifs | F-58, F-60 ; RG-19 à RG-24, RG-47 ; É-22 |
| C10 | Statistiques indisponibles | Pilotage impossible | Statistiques et tableau de bord du Doyen | F-45 à F-48, F-70 ; É-18, É-26 |
| C11 | Serveur : poste de bureau, Windows Server 2012 R2 sans correctifs, disque unique, sauvegarde de février 2025 | Perte des notes de plusieurs années | Poste distinct de celui de SYGETU (phases 1 et 2), puis serveur dédié ; sauvegardes quotidiennes vérifiées, copie hors du local | F-56 ; exigences non fonctionnelles ; dossier de conception, Livre 12 |
| C12 | Modifications d'identité sans circuit | Documents incohérents, fraude possible | Correction motivée, justificatif, validation par le Doyen | F-65, F-69 ; RG-35, RG-43 ; É-24 |
| C13 | Inscriptions sur des sites éloignés sans réseau | Dossiers ressaisis au retour | Préinscription en ligne assurée par la plateforme de l'université (Q30) : la préinscription hors ligne proposée est suspendue | F-72 ; RG-48 ; É-28 |
| C14 | Saisies longues et répétitives (dossiers, en-têtes, fiches de report) | Temps de saisie en période d'examens | Lecture automatique en complément de la saisie manuelle (phase 3) | F-73 à F-75 ; RG-49 ; É-29 |

## Risques constatés sur l'existant

| N° | Risque | Cause constatée | Gravité |
| --- | --- | --- | --- |
| RX1 | Perte des notes et des PV de plusieurs années | Disque unique, sauvegarde de février 2025 sur ce même disque | Critique |
| RX2 | Attaque ou infection du serveur | Windows Server 2012 R2 sans correctif de sécurité | Haute |
| RX3 | Fuite de données personnelles ou de l'anonymat | Fichiers sensibles en clair | Haute |
| RX4 | Modification d'anonymats sans trace | Boutons de suppression de l'écran 401 | Haute |
| RX5 | Lenteurs en période d'examens | 4 Go de mémoire pour SQL Server et l'application | Moyenne |

Ces risques justifient plusieurs exigences de la nouvelle application (journal infalsifiable, séparation des saisies, sauvegardes, hébergement distinct du poste actuel) ; ils sont repris dans le registre des risques du chapitre 13.
