# Plan d'incréments — ordre de développement

Chaque tâche est confiée telle quelle au développeur : « Réalise la tâche I1-03 du plan d'incréments ». Une tâche est terminée quand ses critères sont vérifiés, que `pnpm lint && pnpm typecheck && pnpm test` passe **et que `pnpm docs:verifier` passe** (dossier de conception et journal des modifications à jour — voir `GUIDE-DEVELOPPEMENT.md`, « Documentation vivante »).

Une tâche terminée met à jour la colonne « État » de `docs/conception/etat-avancement.md`.

## Incrément 0 — Socle (1 à 2 semaines)

| ID | Tâche | Critères d'acceptation |
| --- | --- | --- |
| I0-01 | Monorepo pnpm : `apps/api`, `apps/web`, `packages/calcul`, `packages/contrats` ; TypeScript strict ; ESLint, Prettier ; scripts du guide de développement | `pnpm dev` démarre api (port 3000) et web (port 5173) ; `pnpm test` passe sur un test vide par paquet |
| I0-02 | PostgreSQL 16 installé sur le poste ou le serveur de développement, hors conteneur (DA-21 ; script `deploiement/postgresql/installer.sh` commun à la recette et à la production) ; `prisma/schema.prisma` ; première migration ; rôle PostgreSQL applicatif sans UPDATE/DELETE sur `JournalAudit` ; contrainte CHECK `Paiement.montant > 0` | `pnpm db:migrate` crée la base ; un UPDATE sur `JournalAudit` avec le rôle applicatif échoue (test) |
| I0-03 | Seed de développement : établissement fictif, année 2026-2027, cycles LIC/MAS (DOC inactif), niveaux L1–M2, **les 10 maquettes réelles 2025-2026** (`docs/referentiel/maquettes-2025-2026.json` : UE, matières, crédits, %EE/%TD/%TPE), une campagne de préinscription, une maquette L1 (2 UE × 3 matières par semestre), jeu de règles par défaut, 1 utilisateur par profil, 60 étudiants fictifs | `pnpm db:seed` idempotent |
| I0-04 | Intégration continue GitHub Actions, compatible Gitea Actions sans modification (DA-24) : installation figée, qualité (lint, typecheck, dépendances, i18n, secrets, audit, convention des commits), tests unitaires, tests de l'API sur PostgreSQL jetable, documentation vivante, construction et analyse des images, bout en bout, paquet de livraison sur étiquette ; protection de `main` (`scripts/ci/proteger-main.sh`) | Une branche avec un test rouge ne peut pas fusionner |
| I0-06 | Documentation vivante : scripts `docs:generer` et `docs:verifier` (`scripts/docs/`), contrôle automatique de fin de tâche dans l'environnement de développement, modèle de demande de fusion, étape `docs:verifier` dans l'intégration continue | Un commit modifiant `prisma/schema.prisma` sans toucher `docs/conception/` échoue en CI ; `docs:generer` produit `generes/modele-donnees.md` et `generes/habilitations.md` |
| I0-05 | Squelette web : AppShell, menu filtré par profils, thème (couleurs et police de `_gabarit-et-composants.md`), sélecteur de langue FR \| EN branché sur react-i18next (catalogues `packages/contrats/src/i18n/fr.json` et `en.json`, langue mémorisée par `PATCH /moi/langue`), routes vides des 25 écrans (É-01 à É-25) | Navigation complète ; pages « À venir » |
| I0-07 | Socle de traduction : catalogue de messages d'erreur côté API (même fichiers que le web), formats de nombres et de dates selon la langue, choix de la langue des éditions ; test qui échoue si une clé existe dans une langue et pas dans l'autre, et test qui échoue si un composant contient un texte en dur | Bascule FR ↔ EN sur toutes les pages sans rechargement ; un message d'erreur 422 arrive en anglais pour un compte réglé en anglais, avec le même `code` ; test de complétude au vert |

## Incrément 1 — Accès, paramétrage, étudiants, paiements

| ID | Tâche | Critères |
| --- | --- | --- |
| I1-01 | Authentification (É-01) : argon2id, cookie de session, blocage après 5 échecs, changement de mot de passe obligatoire, expiration 30 min | Critères É-01 |
| I1-02 | Habilitations : chargement de `habilitations.yaml`, décorateur `@Droit`, garde global, périmètres, test généré pour chaque (fonction, profil) | Pour chaque route : 2xx pour un profil autorisé, 403 sinon ; test de couverture : toute route a un `@Droit` |
| I1-03 | Journal d'audit : service transactionnel, intercepteur pour les écritures, route GET filtrée | Toute écriture des tâches suivantes produit une ligne ; journal non modifiable |
| I1-04 | Comptes et profils (É-20) avec incompatibilités et dérogations | Critères É-20 |
| I1-05 | Établissement (É-21) : versions, logos, signataires, aperçu ; bloc d'en-tête commun dans `gabarits/` | Critères É-21 (1 à 3 sur un gabarit de test) |
| I1-06 | Maquette (É-03) et règles (É-04) | Critères É-03, É-04 |
| I1-06b | Enseignants et affectations aux matières (RG-40, F-49, F-67) : fiche enseignant et liste de É-19, import par le modèle Excel, table `affectation_enseignement`, écran d'affectation de É-19, validation par RF, nom du responsable repris sur la liste des notes de TD et le PV des notes par matière, reprise d'une année sur l'autre, périmètre ENS calculé depuis les affectations dans le garde serveur | Critères É-19 (3 à 7) ; test d'habilitation : un ENS sans affectation reçoit 403 sur É-09 |
| I1-07 | Assistant d'import générique + import ÉTUDIANTS de reprise (É-05) | Critères É-05 |
| I1-07b | Préinscription au guichet (É-23) : campagne, dossiers, pièces, doublons RG-36, attribution du matricule RG-34, fiche de préinscription | Critères É-23 |
| I1-07c | Corrections d'identité (É-24), RG-35 | Critères É-24 |
| I1-08 | Étudiants (É-06) dont saisie de secours | Critères É-06 |
| I1-09 | Inscriptions et paiements (É-07), autorisations (É-08), moratoires (É-25, onglet Moratoires), RG-29 | Critères É-07, É-08 ; É-25 critère 4 ; exemples E10, E11 |
| I1-10 | Moteur d'édition PDF (Playwright) + gabarits LISTE_ETUDIANTS, LISTE_PAIEMENTS, LISTE_AUTORISES | PDF avec en-tête paramétré, pagination « Page x sur y » |
| I1-11 | Tableau de bord (É-02), cartes GS et RF | Critères É-02 pour ces profils |
| I1-12 | Parcours et programme (É-22) : `Acquis`, `LigneProgramme`, génération RG-19/RG-20, dettes manuelles RG-22, validation RE, saisie et import des acquis historiques (F-59), RG-24, RG-25 | Critères É-22 (sauf 4, en I3) ; exemples E13, E14, E17 |
| I1-13 | Paramétrage par modèle Excel (É-27, F-71, RG-45) : génération du classeur (ExcelJS : listes déroulantes, colonnes protégées, contrôles par formule), analyse par feuille réutilisant les validateurs des écrans É-03, É-04, É-19, É-20, É-21, É-23, application en une transaction | Critères É-27 ; aller-retour « générer pré-rempli → recharger » sans aucune différence |

**Démonstration 1 à la FSEG** : préinscription d'un candidat au guichet jusqu'au matricule, enregistrement de reçus, moratoire, liste des autorisés imprimée avec l'en-tête de l'université.

## Incrément 2 — Évaluations, calcul, éditions de la session normale

| ID | Tâche | Critères |
| --- | --- | --- |
| I2-01 | `packages/calcul` : RG-01 à RG-11 (RG-05 par UE avec crédits et compensation), RG-13, RG-17, RG-18, RG-20, RG-21, RG-27, RG-28 ; tests E1 à E15 et E17 à E20, E22 ; RG-12 renvoie REGLE_NON_DEFINIE ; le calcul part du programme (RG-19) | 100 % des exemples verts ; aucune dépendance à Prisma/NestJS |
| I2-02 | Sessions et machine à états (`regles-de-gestion.md` § 5) | Toute action hors état → 409 `ETAT_SESSION_INVALIDE` (test par transition) |
| I2-03 | Notes de TD (É-09) + import NOTES_TD | Critères É-09 |
| I2-04 | Épreuves, anonymats (É-10), construits à partir des programmes validés | Critères É-10, dont le test de forme de réponse API pour OSE et OSN |
| I2-05 | Saisie par anonymat (É-11) | Critères É-11 |
| I2-06 | Contrôle, double pointage (RG-31) et levée d'anonymat (É-12) | Critères É-12 |
| I2-07 | Suivi de session et calcul (É-13), `ExecutionCalcul` avec empreinte | Critères É-13 |
| I2-08 | Résultats (É-14) | Critères É-14 |
| I2-09 | Gabarits NOTES_TD, LISTE_ANONYMATS, LISTE_NOTES_ANONYMAT, RESULTATS_MATIERE avec cartouche | Cartouche complet (CdCF § 8) |
| I2-10 | Cartes OSE, OSN et RE du tableau de bord | Critères É-02 |

**Démonstration 2** : session normale du semestre 1 complète, de l'anonymat à la publication (RG-10).

## Incrément 3 — Rattrapage, jury, requêtes, PV, statistiques

| ID | Tâche | Critères |
| --- | --- | --- |
| I3-01 | Création de la session de rattrapage et calcul SR (RG-11) | Exemple E9 |
| I3-02 | Séance du jury (É-15) | Critères É-15, exemples E7, E8 |
| I3-03 | Publication avec rétention des résultats (RG-30, É-25 onglet Résultats retenus), verrouillage, réouverture | Transitions et journal ; exemple E21 ; critères É-25 |
| I3-04 | Requêtes (É-16) | Critères É-16 |
| I3-05 | Centre des éditions (É-17) : tous les gabarits, PROVISOIRE/DÉFINITIF, archivage | Critères É-17 |
| I3-06 | Statistiques (É-18) | Critères É-18 |
| I3-07 | Salles et effectifs par enseignant (É-19, F-50, F-51) | Critères É-19 |
| I3-06b | Tableau de bord de pilotage (É-26, F-70) : agrégats en lecture seule réutilisant les requêtes d'É-18, synthèse PDF et Excel | Critères É-26 ; concordance avec É-18 |
| I3-08 | RG-12 capitalisation et passage ; calcul automatique des dettes (RG-22) | **Uniquement après réponse à Q7 et Q17** |
| I3-09 | Acquis au verrouillage (RG-26), PV des matières reprises et dettes (RG-23), LISTE_DETTES, PROGRAMME_ETUDIANT | Exemple E16 ; critère 4 d'É-22 |

## Version 1.1 (après la mise en production, pendant la garantie)

Arbitrage de la note de cadrage v0.4 : ces fonctions ne conditionnent pas la mise en production. En version 1.0, les intitulés anglais se saisissent à la main.

| ID | Tâche | Critères d'acceptation |
| --- | --- | --- |
| V11-01 | Service de traduction (RG-41) : module `traductions`, glossaire initial (expressions institutionnelles), conteneur LibreTranslate dans Docker Compose, route `POST /traductions/proposer`, onglet glossaire de É-21 ; branchement sur l'en-tête (É-21) et sur les intitulés de la maquette (É-03) | Critères É-21 (5 à 8) ; la proposition fonctionne réseau Internet coupé ; moteur arrêté → « À traduire » sans erreur |
| V11-02 | Blocage et déblocage des matricules (RG-43, F-69) : `BlocageEtudiant`, É-06, contrôles à l'inscription et à la saisie des en-têtes | Critères 6 et 7 d'É-06 ; après réponse à Q65 |
| V11-03 | Report des arriérés d'une année sur l'autre et imputation d'un paiement à une année antérieure (RG-42) | Critère 8 d'É-07 ; après réponse à Q66 et Q67 |
| V11-04 | Édition « Répartition des enseignements » (G-ENS) | Critères de l'édition ; PDF et Excel |
| V11-05 | Préinscription hors ligne (É-28, F-72, RG-48) : PWA `/guichet-mobile` (Workbox, IndexedDB chiffrée), paquet de campagne, synchronisation idempotente, administration des portables | Critères É-28 ; essai sur un site réel sans réseau ; après réponse à Q77 |
| V11-06 | Lecture automatique des dossiers de candidats (É-29, F-73, RG-49) : conteneur `lecture` (OCR local), panneau « Lire le dossier numérique » dans É-23 | Critères É-29 ; pilote sur 50 dossiers réels anonymisés |
| V11-07 | Fiche de report pré-imprimée (G11) et lecture des fiches de report (F-75) ; lecture des en-têtes (F-74) | Critères É-29 ; pilote sur une session passée ; activation par usage après validation FSEG (Q78) |

## Avant la recette

| ID | Tâche |
| --- | --- |
| R-01 | Rejeu d'un semestre réel anonymisé fourni par la FSEG : zéro écart avec le PV officiel |
| R-02 | Tests de bout en bout Playwright des parcours : import → paiement → anonymat → saisie → calcul → jury → publication → PV définitif |
| R-03 | Installation de production : PostgreSQL 16 sur le système (rôles, `pg_hba.conf`, archivage WAL), Docker Compose de l'application, Nginx HTTPS, sauvegarde quotidienne, procédure de restauration testée |
| R-04 | Reprise des acquis historiques des redoublants et étudiants avec dettes de l'année en cours (import validé par RE) |
| R-05 | Dossier de conception final : `docs/conception/` relu, version 1.0 dans le journal, export Word/PDF par `pnpm docs:dossier` |
| R-06 | Connecteur de l'API de la plateforme de l'université (canal API_UNIVERSITE, partie 82-C) : développé et testé sur un simulateur en phase 3, activé dès que l'université donne l'accès (Q84) |
| R-07 | Reprise des données de SYGETU : restauration de la sauvegarde SYGETU_DB sur une machine de travail (autorisation écrite de la FSEG), table de correspondance des codes (cycles, niveaux, spécialités, UE, matières), import des étudiants et des acquis, fonctionnement en parallèle sur une session avec comparaison des PV |
