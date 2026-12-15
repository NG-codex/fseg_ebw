# État d'avancement

Mis à jour par le développeur à la fin de chaque tâche du plan d'incréments (`docs/plan-increments.md`). États : `À faire`, `En cours`, `Terminé`, `Bloqué (Qx)`.
« Écarts » = toute différence entre ce qui a été réalisé et ce que prévoyait la fiche, avec renvoi au journal des modifications.

| Tâche | État | Date | Écarts / remarques |
| --- | --- | --- | --- |
| I0-01 | En cours | 14/12/2026 | Côté serveur terminé : `apps/api` (NestJS 12 en modules ES, DA-30), `packages/calcul`, `packages/contrats`, configuration TypeScript, ESLint et Prettier de la racine ; espace de travail racine et intégration continue par l'équipe de la chaîne ; `apps/web` : base commune et tous les écrans de la phase 1 (É-01 à É-14, É-17, É-19 à É-22, É-25, É-27) sur les contrats du serveur, mode aperçu (DA-51) ; fonctions sans route au serveur désactivées (journal) ; essai avec données réelles à faire écran par écran. Voir les journaux du 11/12/2026 et du 12/12/2026 ; 14/12/2026 : interface rebasée sur `main` (backend de la phase 1 fusionné), toutes les routes utiles aux écrans réalisés appelées (vérification du journal É-20, aperçu imprimé É-21) ; 15/12/2026 : parcours « le fil de l'année » (démarrage, É-01, gabarit, É-02, DA-53), sans changement du serveur, puis tous les écrans réalisés au même style et recherche rapide Ctrl K ; fiche étudiant en panneau latéral, motifs ndop dans le menu ; page en cours marquée dans le menu ; correctifs d'ergonomie (garde de sortie des grilles, champ de date JJ/MM/AAAA, en-têtes de liste fixes, chargement en lignes grises, lien « Aller au contenu ») |
| I0-02 | Terminé | 11/12/2026 | Prisma 7, noms physiques en minuscules avec soulignés (DA-25), première migration avec C1, C9 et C10 ; rôles et bases créés par `envsetting.sh` et `scripts/sql/` ; durcissement du serveur reporté à R-03. Voir le journal du 11/12/2026 |
| I0-03 | Terminé | 11/12/2026 | Maquette L1 de test non créée (la maquette L1 réelle occupe la formation) ; semestre des UE déduit (Q54, Master 1 CCA 40 + 20) ; étudiants inscrits avec paiements et moratoires pour les listes d'autorisation ; `Cycle.actif` ajouté ; `JeuReglesSchema` et hachage argon2id (DA-26) avancés. Voir le journal du 11/12/2026 |
| I0-04 | Terminé | 11/12/2026 | Chaîne en place (`.github/workflows/ci.yml`, `scripts/ci/`) ; plateforme GitHub au lieu de Gitea (DA-24). Premier passage réel vert sur la demande de fusion n° 2 (API, bout en bout et livraison sautés : pas encore de code). Protection de `main` posée le 11/12/2026 (`scripts/ci/proteger-main.sh`) : demande de fusion, 1 approbation, « Intégration continue verte » exigé, squash. Demande n° 2 fusionnée par exception d'amorçage, revue demandée a posteriori (journal du 11/12/2026). |
| I0-05 | À faire | | |
| I0-06 | Terminé | 11/12/2026 | Scripts `docs:*`, contrôle de fin de tâche et modèle de demande de fusion (déplacé dans `.github/`) déjà fournis ; étape « Documentation vivante » ajoutée à la chaîne. Critère vérifié sur un dépôt d'essai : schéma modifié sans la conception → échec ; avec journal et dossier → succès. |
| I0-07 | En cours | 11/12/2026 | Partie serveur faite : catalogue `erreurs.api.*` fr / en, langue par `Accept-Language`, test de complétude des clés ; langue du compte faite avec I1-01 ; partie interface : formats et bascule FR / EN faits, catalogues partagés avec le serveur ; reste le test des textes en dur. Voir les journaux du 11/12/2026 et du 12/12/2026 |
| I1-01 | Terminé | 11/12/2026 | Double authentification (Q75) non activée : champs prêts, en attente de la réponse. Voir le journal du 11/12/2026 |
| I1-02 | Terminé | 11/12/2026 | Fichier lu au démarrage (pas de copie en TypeScript) ; périmètre ENS avec les affectations (I1-06b). Voir le journal du 11/12/2026 |
| I1-03 | Terminé | 11/12/2026 | Pas d'intercepteur : écriture dans la transaction de chaque service ; vérification nocturne à brancher avec la sauvegarde (R-03). Voir le journal du 11/12/2026 |
| I1-04 | Terminé | 12/12/2026 | Critères 1 à 8 d'É-20 ; refus RG-46 (3) sur une session non verrouillée avec l'incrément 2 ; affectation profil par profil ; profils RE et SJ sans effet avant validation par RF (DA-35). Voir le journal du 12/12/2026 |
| I1-05 | Terminé | 12/12/2026 | Versions, circuit, logos, signataires, pied par type, en-tête public (DA-36) ; bloc d'en-tête commun `gabarits/_entete.html` (colonnes de même largeur, aucune ligne coupée) ; aperçu rendu par le moteur d'édition `POST /etablissement/apercu/rendu` (PNG de la première page ou PDF, page d'exemple de la liste et non d'un PV, gabarit PV à venir) ; critères 1 et 2 vérifiés sur trois types de documents ; pied « centré » imprimé. Critères 5, 6 et 8 (traduction) en évolution ultérieure. Voir le journal du 12/12/2026 |
| I1-06 | Terminé | 12/12/2026 | Critères É-03 1 à 10 et É-04 1 à 4 ; année créée « en préparation » puis ouverte par RF (une seule ouverte) ; retrait d'UE ou de matière non exposé (aucune suppression) ; import MAQUETTE (É-05) avec I1-13 ; `GET /formations` reste F-02, que SJ et ENS n'ont pas (écart avec É-03). Voir le journal du 12/12/2026 |
| I1-06b | En cours | 12/12/2026 | Faits : fiche et liste des enseignants, affectations (proposition, validation et refus en lot, clôture, annulation, reprise), responsable unique (index partiel), périmètre ENS ; critères É-19 3 à 5 et 7, critère 4 sur la liste des étudiants (É-09 à venir, I2-03). Restent : import par le modèle Excel (I1-13), nom du responsable sur la liste des notes de TD et le PV (éditions, I1-10 / I2-09 ; critère 6). Voir le journal du 12/12/2026 |
| I1-07 | Terminé | 11/12/2026 | Type ETUDIANTS (reprise et registre de la faculté) ; identité jamais modifiée par un import (contradiction avec le critère 3 d'É-05 relevée au journal) ; modèle v1.3 non transmis (colonnes d'après RG-08) ; types NOTES_TD et MAQUETTE avec I2-03 et I1-06. Voir le journal du 11/12/2026 |
| I1-07b | À faire | | |
| I1-07c | À faire | | |
| I1-08 | Terminé | 11/12/2026 | Coordonnées et validation du secours ajoutées au modèle ; blocage (critères 6 et 7) avec V11-02. Voir le journal du 11/12/2026 |
| I1-09 | Terminé | 12/12/2026 | Autorisations (É-08, export Excel compris), moratoires (É-25, onglet Moratoires), inscription annuelle, reçus, certification, annulation en deux temps et situation financière (É-07), levée automatique des retenues (RG-30). Restent : pièce jointe du moratoire, passage EXPIRE par tâche quotidienne (file des tâches différées), message É-22 et alerte RG-25 (I1-12). Voir le journal du 12/12/2026 |
| I1-10 | Terminé | 12/12/2026 | Moteur PDF (Playwright, Chromium), file des tâches différées, LISTE_AUTORISES, LISTE_ETUDIANTS et LISTE_PAIEMENTS en PDF et Excel ; un gabarit commun des listes (DA-39) ; listes éditables en définitif (écart à É-17) ; aperçu PNG et langue bilingue à venir ; tests du PDF réel ignorés sans Chromium (à installer dans l'étape des tests de l'API). Voir le journal du 12/12/2026 |
| I1-11 | Terminé | 12/12/2026 | `GET /tableau-de-bord` (`@Connecte()`), cartes attachées aux droits (DA-49) ; carte ADM (supervision) avec R-03 ; critère 4 à mesurer en recette. Voir le journal du 12/12/2026 |
| I1-12 | Terminé | 12/12/2026 | Reprises et dispenses (RG-19 à RG-21, E13, E14), dettes à la main (RG-22), retrait, dispense, réouverture, acquis historiques saisis et validés (F-59), alerte RG-25. Restent : import des acquis historiques (É-05), liste `/parcours` par niveau et son impression. Voir le journal du 12/12/2026 |
| I1-13 | Terminé | 12/12/2026 | Feuilles Formations, UE, Matières, Règles, Enseignants, Affectations, Comptes ; Établissement, Signataires, Année, référentiel, Salles et Campagne non livrées ; critère 10 (ouverture dans Excel et LibreOffice) à vérifier à la main. Voir le journal du 12/12/2026 |
| I2-01 | Terminé | 12/12/2026 | `calculerSession` et fonctions réutilisables dans `packages/calcul` ; 98 tests (E1 à E30 hors paiements, L01 à L15, relevé de SYGETU), couverture 100 %. Interface du § 3 complétée (pondérations, indicateur « (R) », notes de rattrapage, anomalie MOYENNE_NON_CALCULEE) ; E7 corrigé (borne exclue) ; colonne « (R) » à ajouter au modèle `Resultat` avec I2-07. Voir le journal du 12/12/2026 |
| I2-02 | Terminé | 12/12/2026 | Table des états unique (`sessions.etats.ts`, DA-41) ; transitions jusqu'à ANONYMAT_LEVE routées, suivantes déclarées ; session de rattrapage avec I2-08. Voir le journal du 12/12/2026 |
| I2-03 | Terminé | 12/12/2026 | Grille, saisie cellule par cellule, historique, fin de saisie, validation et correction par RE, import NOTES_TD tout ou rien avec modèle pré-rempli ; liste E-04 avec I2-09 ; « absent » non géré. Voir le journal du 12/12/2026 |
| I2-04 | Terminé | 12/12/2026 | Critères É-10 couverts ; critères 4 et 11 avec les éditions : « Terminer la saisie » enregistre la clôture et commande la liste E-05 dans la même transaction, PDF par la file des tâches (la clôture n'attend pas le PDF), liste téléchargeable au seul F-20 V, même par l'opérateur qui l'a commandée (DA-47) ; plages par formation. Voir le journal du 12/12/2026 |
| I2-05 | Terminé | 12/12/2026 | Grille servie par `GET /epreuves/{id}/notes` (écart au contrat de l'interface) ; double saisie côté interface. Voir le journal du 12/12/2026 |
| I2-06 | Terminé | 12/12/2026 | Contrôle par épreuve ou global ; correction par RE via renvoi en saisie ; listes imprimées avec les éditions. Voir le journal du 12/12/2026 |
| I2-07 | Terminé | 12/12/2026 | Calcul synchrone (DA-45) : `ExecutionCalcul` numérotée, référence imprimable, empreintes des entrées et des sorties ; suivi `GET /sessions/{id}/suivi` ; création de la session de rattrapage (critère 4) depuis la session normale PUBLIEE (la publication est I3-03) ; calcul de la session de rattrapage. Voir le journal du 12/12/2026 |
| I2-08 | Terminé | 12/12/2026 | Résultats par matière (périmètre ENS) et par UE et semestre ; PV des notes par matière RESULTATS_MATIERE (cartouche complet, tranches RG-28, PDF et Excel, DA-46), qui avance une partie d'I2-09 ; pagination continue pour un PV d'UE. Voir le journal du 12/12/2026 |
| I2-09 | Terminé | 14/12/2026 | NOTES_TD (F-19), LISTE_ANONYMATS (F-22 + F-20 V, confidentielle), LISTE_NOTES_ANONYMAT (F-24 ou F-25 V) avec cartouche complet, toujours définitives (référence CTL), réimpression n° k (DA-47). RESULTATS_MATIERE fait avec I2-08 (DA-46). Voir le journal du 12/12/2026 ; 14/12/2026 : PDF du PV des notes conforme aux maquettes PV-notes-matiere (définitif et provisoire), DA-52 |
| I2-10 | Terminé | 12/12/2026 | Cartes OSE, OSN, RE servies avec I1-11 : compteurs par épreuve ou par matière, sans identité (schéma strict, DA-42) ; sessions de rattrapage avec I2-08. Voir le journal du 12/12/2026 |
| I3-01 | À faire | | |
| I3-02 | À faire | | |
| I3-03 | À faire | | |
| I3-04 | À faire | | |
| I3-05 | À faire | | |
| I3-06 | À faire | | |
| I3-07 | À faire | | |
| I3-08 | Bloqué (Q7, Q17) | | |
| I3-09 | À faire | | |
| R-01 | À faire | | |
| R-02 | À faire | | |
| R-03 | En cours | 12/12/2026 | Fait : image de l'API (`deploiement/docker/api.Dockerfile` : construction figée, dépendances de production, Chromium sans interface, migrations au démarrage) et Compose de l'application (`deploiement/docker-compose.yml`, `production.env.exemple`), essayés avec une base jetable (migrations, connexion, édition PDF). Restent l'image de l'interface (Nginx HTTPS), la sauvegarde quotidienne et la procédure de restauration. Voir le journal du 12/12/2026 |
| R-04 | À faire | | |
| R-05 | À faire | | |
| R-06 | Bloqué (Q30) | | |
| R-07 | À faire | | |
| V11-01 | À faire | | Version 1.1 |
| V11-02 | À faire | | Version 1.1 |
| V11-03 | À faire | | Version 1.1 |
| V11-04 | À faire | | Version 1.1 |
