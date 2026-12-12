# Journal des modifications de la conception

Une entrée par évolution de la conception, **dans le même commit que le code**. La plus récente en haut.
Toute modification du modèle de données, des règles, des habilitations, des écrans, de l'API ou de l'architecture y figure. `pnpm docs:verifier` (intégration continue et contrôle de fin de tâche) refuse un changement de code sans entrée ici.

Format d'une entrée :

```text
## AAAA-MM-JJ — <tâche ou sujet> (<ID de tâche, Q/H concernés>)
- Quoi : ce qui change, en une ou deux lignes.
- Pourquoi : décision, réponse de la FSEG, contrainte découverte.
- Sections du dossier mises à jour : § x, § y (ou « aucune : détail d'implémentation »).
- Décision : DA-xx (si une décision d'architecture est prise ou modifiée).
```

## 2026-12-12 — Comptes, profils et identité de l'établissement (I1-04, I1-05 ; F-52, F-53, F-57 ; RG-46, RG-50 ; H1, H4, H7)
- Quoi : **comptes** (`apps/api/src/comptes/`) : `GET /utilisateurs` (filtres texte, profil, statut dont « bloqué » et « supprimé », sans connexion depuis N jours), `GET /utilisateurs/{id}` (avec `jamaisUtilise`, `operationsJournal`, `proprecompte`, `dernierAdministrateur`), `POST /utilisateurs` (mot de passe provisoire tiré au hasard, renvoyé une seule fois, changement imposé), `PATCH /utilisateurs/{id}` (version vérifiée, identifiant non modifiable), `POST /utilisateurs/{id}/desactiver`, `/activer` (motif), `/mot-de-passe` (réinitialisation, sessions fermées), `/debloquer`, `DELETE /utilisateurs/{id}` (`{ motif, confirmationIdentifiant }` : effacement d'un compte jamais utilisé, sinon suppression logique, courriel et téléphone effacés, profils clos, identifiant jamais réattribué → 409 `IDENTIFIANT_DEJA_UTILISE`), refus sur son propre compte et sur le dernier administrateur actif (409 `PROPRE_COMPTE`, `DERNIER_ADMINISTRATEUR`) — F-52 ; `POST /utilisateurs/{id}/affectations` (profil, profil composé, périmètre, dates, motif de dérogation ; incompatibilités refusées en mode `STRICTE` par 409 `PROFILS_INCOMPATIBLES`, permises et journalisées `CUMUL_SIGNALE` en mode `EQUIPE_REDUITE` ; motif exigé pour un cumul sous condition), `DELETE /affectations-profils/{id}` (retrait = désactivation, motif), `GET /affectations-profils` (à valider ou signalées au responsable de la faculté), `POST /affectations-profils/{id}/valider` (F-53 V), `GET /habilitations` — F-53. Les profils RE et SJ non validés sont ignorés à la connexion, dans la session et dans `/moi` (`SessionsService.enVigueur`). `HabilitationsService` lit et valide `separation`, `incompatibilites`, `sous_condition`, `validation_affectation`. **Établissement** (`apps/api/src/etablissement/`) : `GET /etablissement`, `GET /etablissement/versions`, `POST /etablissement/versions`, `PATCH /etablissement/versions/{id}`, `/soumettre` (F-57 E), `/valider` (F-57 V), `POST /etablissement/apercu` (F-57 L : données de l'aperçu par type de document), `POST /etablissement/logos` (PNG ou JPEG reconnus par leur contenu, 2 Mo, 300 × 300 pixels au moins, rangés sous `CHEMIN_STOCKAGE/etablissement/`), `GET /etablissement/logos/{fichier}` et `GET /etablissement/entete-public` (sans connexion). Schéma (migration `20261212200000_comptes_etablissement`) : `utilisateur.version`, `affectation_role.valide_le`, `etablissement.numero` (ancienne colonne `version`, renommée), `etablissement.version` (concurrence), `statut`, `soumise_le`, `valide_le`, `disposition_pied`, éléments automatiques du pied au format `{ actif, position }`, index unique partiel C8. `habilitations.yaml` : libellés du profil composé `AGENT_CISI`. Contrats `comptes.ts` et `etablissement.ts` ; messages `erreurs.compte.*`, `erreurs.etablissement.*` et quatre codes d'erreur. Jeu de données : version 1 de l'établissement au nouveau format. Tests : critères 1 à 8 d'É-20, critères 3, 4, 7, 9 et 10 d'É-21, circuit des versions, bascule à la date d'effet, C8, lecture des dimensions des images.
- Pourquoi : tâches I1-04 et I1-05 ; contrat de l'interface (§ 2.1, § 2.3, § 2.9, fiches É-20 et É-21 de l'interface) ; RG-46 et RG-50 (retours H1, H4, H7 du 06/12/2026).
- Écarts : (1) Critère 3 d'É-20 vérifié sur les routes existantes qui manquent à l'administrateur (`/autorisations`, `/etudiants`, `/moratoires`) ; les écrans de notes arriveront avec l'incrément 2 et seront couverts par le test généré route × profil. (2) RG-46 (3), refus de supprimer un compte qui détient RE ou SJ sur une session non verrouillée : les sessions d'examen n'existent pas encore (I2-01) ; marqué `A CONFIRMER` dans `comptes.service.ts`. (3) Garde du dernier administrateur : l'auteur de l'action détient lui-même F-52 E, la règle ne peut donc se déclencher que sur son propre compte (refusé d'abord par `PROPRE_COMPTE`) ou au retrait de son propre profil administrateur ; elle est conservée par prudence. (4) Une affectation se fait profil par profil (`{ profil, perimetre?, valideDu?, valideAu?, motif? }`) et non par liste comme dans la fiche É-20 de l'interface ; le motif de dérogation s'appelle `motif` (et non `motifDerogation`), l'identifiant ressaisi `confirmationIdentifiant` (et non `identifiantConfirme`) : à reporter dans `contrats-api.md` par l'équipe de l'interface. (5) Les cumuls internes au profil composé « Agent CISI » n'exigent pas de motif de dérogation ; ses profils RE et SJ attendent la validation de RF comme les autres (DA-35). (6) Une nouvelle attribution d'un profil déjà validé (dates, périmètre) le remet en attente de validation. (7) Le mode de séparation se change dans `habilitations.yaml` (déploiement) ; sa validation par RF reste une procédure (RG-50). (8) Profils : pas de description dans `GET /habilitations` (le catalogue de l'interface sert de repli, fiche É-20 de l'interface) ; enseignant associé au compte avec I1-06b. (9) Établissement : `PATCH` remplace le contenu complet du brouillon ; seul un brouillon se modifie ; une ligne d'en-tête ou de pied comporte 80 caractères au plus et les colonnes française et anglaise ont le même nombre de lignes ; signataires avec qualité en anglais (fiche de l'interface), 6 au plus par type. (10) `POST /etablissement/apercu` renvoie les données de l'aperçu (et non une image) et demande F-57 L (le contrat de l'interface disait E) pour que RF et RE voient l'aperçu ; l'image et le bloc d'en-tête commun de `gabarits/` viennent avec le moteur d'édition (I1-10), comme les critères 1 et 2 d'É-21 ; les critères 5, 6 et 8 (traduction automatique) relèvent de l'évolution ultérieure. (11) Une version validée dont la date d'effet est future entre en vigueur à la première lecture qui suit cette date, sans tâche planifiée (DA-36). (12) Les logos sont servis sans connexion (page de connexion), sous un nom aléatoire ; l'ancien format des éléments automatiques du pied est converti par la migration ; le sigle est mis en majuscules (« UEB » dans le jeu de données). (13) `GET /etablissement/entete-public` répond 404 tant qu'aucune version n'est en vigueur.
- Sections du dossier mises à jour : § 5, § 8, § 9, § 14 ; parties 60 (C8) et 86 ; fiches É-20 et É-21 ; `habilitations.yaml`.
- Décision : DA-35, DA-36.
## 2026-12-12 — Maquette, règles d'évaluation, enseignants et affectations (I1-06, I1-06b ; F-01 à F-05, F-49, F-67 ; RG-02, RG-05, RG-32, RG-40, RG-45 § 6 ; Q62)
- Quoi : module `parametrage` complété (`annees.controller.ts`, `maquette.*`, `jeux-regles.*`, `parametrage.module.ts`) et nouveau module `enseignants` (enseignants, affectations, reprise). Routes : `POST /annees` (F-01 E, année EN_PREPARATION), `POST /annees/{id}/valider` et `/cloturer` (F-01 V : une seule année ouverte ; clôture motivée, sessions verrouillées), `POST /annees/{id}/dupliquer` (F-04 E : formations, UE et matières copiées, codes conservés, aperçu, affectations proposées en option) ; `GET` et `POST /formations` (F-02), `GET /formations/{id}/ues` et `/maquette`, `POST /formations/{id}/ues`, `PATCH /ues/{id}`, `POST /ues/{id}/matieres`, `PATCH /matieres/{id}`, `POST /formations/{id}/valider-maquette` (F-03) ; `GET`, `POST /jeux-regles`, `PATCH /jeux-regles/{id}`, `POST /jeux-regles/{id}/soumettre` (F-05 E), `/valider` (F-05 V), `POST /jeux-regles/tester`, `GET /jeux-regles/schema` (F-05 L) ; `GET`, `POST /enseignants`, `GET`, `PATCH /enseignants/{id}` (F-49), `GET`, `POST /affectations`, `POST /affectations/reprendre`, `/{id}/cloturer`, `/{id}/annuler` (F-67 E), `POST /affectations/valider` (F-67 V). Schéma (migration `maquette_regles_enseignants`) : `StatutAnnee.EN_PREPARATION`, validation et clôture de l'année, énumération `statut_jeu_regles`, `jeu_regles.statut`, `revision`, soumission et validation datées, `version` sur `annee_academique`, `formation`, `ue`, `matiere`, `enseignant`, validation de la maquette sur `formation` ; contraintes C4, C5 (UE et matière), C7, C18 (responsable unique). Contrats `parametrage.ts` et `enseignants.ts` (schémas d'entrée et de réponse), message propre au seuil hors bornes ; la validation transmet les paramètres d'un problème Zod au message (« Les pourcentages de MAT1402 totalisent 90 % au lieu de 100 % ») ; erreur 409 `RESPONSABLE_EXISTANT` ; messages `erreurs.maquette.*`, `formation.*`, `annee.*`, `enseignant.*`, `affectation.*`, `jeuRegles.*` en français et en anglais. Journal : `ANNEE_*`, `MAQUETTE_MODIFIEE`, `MAQUETTE_VALIDEE`, `MAQUETTE_DUPLIQUEE`, `JEU_REGLES_*`, `ENSEIGNANT_*`, `AFFECTATION_*`, `AFFECTATIONS_REPRISES`. Le jeu de données marque son jeu de règles VALIDE. Tests HTTP : critères 1 à 10 d'É-03, 1 à 4 d'É-04, 3 à 5 et 7 d'É-19, périmètre de l'enseignant (liste des étudiants vide sans affectation validée, sa formation avec, plus rien après clôture), reprise, désactivation ; test du masquage des journaux étendu aux champs de l'enseignant.
- Pourquoi : tâches I1-06 et I1-06b ; contrat de l'interface (§ 2.3 et § 2.8, fiches É-03, É-04, É-19 de la branche des spécifications de l'interface).
- Écarts : (1) Année : statut EN_PREPARATION ajouté (« en attente de validation » d'É-03, « En préparation » de la maquette V06) ; clôture par RF (F-01 V, contrat de l'interface) et non par GS. (2) **Contradiction relevée** : É-03 donne la lecture à SJ et ENS, mais `habilitations.yaml` ne leur donne pas F-02 : `GET /formations` leur répond 403, l'arbre d'une formation (F-03) leur est ouvert ; `habilitations.yaml` fait foi, à arbitrer par le chef de projet. (3) Retrait d'une UE ou d'une matière non exposé (aucune route de suppression, invariant 1) ; É-03 corrigée. (4) RG-45 § 6 appliqué à l'échelle du semestre de l'année (toute note de TD ou d'examen du semestre) et étendu au code et au semestre de l'UE et à l'ajout d'UE ou de matières dans ce semestre ; l'intitulé reste modifiable. (5) `POST /formations` reçoit les codes du niveau, de la filière et de la spécialité (pas d'identifiants : aucune route du référentiel n'existe encore). (6) `GET /formations/{id}/ues` et `/maquette` renvoient le même arbre (`{ formation, sansResponsable, ues }`, question QA-02) ; les crédits circulent en chaînes (« 6 », « 4.5 »). (7) Validation de la maquette : une UE sans matière → 422 ; écarts de crédits → 200 avec `valide: false` et la liste des messages ; la validation est datée sur la formation et remise à zéro par toute modification de structure. (8) Jeu de règles : `version` de l'API = compteur de concurrence, numéro de version sous `numero` (DA-33) ; statut affiché « Remplacée » ajouté pour l'historique ; une seule version en préparation à la fois ; « Tester » ouvert à F-05 L (É-04 : « tous » ; le contrat de l'interface disait F-05 E) ; contrôles d'É-04 ajoutés par `JeuReglesEntreeSchema` (présence + CC = 20, arrondi ≤ 2 décimales, délai 1 à 60 jours) ; le calcul d'essai applique RG-01 à RG-04, RG-06 et RG-27 dans le service (le moteur complet, I2-01, est écrit en parallèle dans `packages/calcul`), une note de TPE est exigée si %TPE > 0. (9) Affectations : un refus en lot annule l'affectation (statut ANNULEE, motif) ; la clôture prend effet aussitôt ; un second responsable est refusé dès la proposition ; identifiant d'enseignant `ENS-` + 4 à 8 chiffres ; É-19 corrigée. (10) É-19 critère 4 vérifié sur la liste des étudiants (É-09 arrive avec I2-03) ; critère 6 (nom du responsable sur le PV selon la date) avec les éditions ; import des enseignants par le modèle Excel avec I1-13. (11) Les années de test sont créées au hasard (base de test jamais vidée).
- Sections du dossier mises à jour : § 5, § 8, § 14 ; partie 60 (C4, C5, C7, C18) ; fiches É-03, É-04, É-19.
- Décision : DA-33.
## 2026-12-12 — Moteur de calcul (I2-01 ; RG-01 à RG-13, RG-17, RG-20, RG-21, RG-23b, RG-27, RG-28)
- Quoi : `calculerSession(entree, regles)` dans `packages/calcul/src/session.ts` (interface des règles de gestion § 3, types dans `types.ts`) : note de TD (PRESENCE_ET_CC, CC_SEUL), note finale pondérée par matière avec TPE, arrondi HALF_UP de la seule note finale et des moyennes, statuts VALIDE / NON_VALIDE / ABSENT / INCOMPLET avec anomalies NOTE_MANQUANTE et HORS_BAREME bloquantes, UE pondérée par les crédits (ou coefficients) avec compensation, crédits acquis, semestre et MGP, bilan de l'année en semestre 2 (passage `null`, REGLE_NON_DEFINIE), admis au rattrapage et session de rattrapage (note SR à la place de l'examen, TD conservé, « (R) »), décisions du jury (NOTE_EXAMEN, MATIERE, UE, SEMESTRE, CREDITS_ANNUELS ; borne supérieure exclue ; valeur calculée conservée à côté de la valeur délibérée), redoublants (matière dispensée reprise de l'acquis, jamais recalculée ; TD CONSERVE / REFAIT / MEILLEURE), PROGRAMME_NON_VALIDE, lignes DETTE calculées hors des moyennes et des statistiques, statistiques par tranches de notes et de crédits, classement, acquis à créer, empreinte SHA-256 des entrées. Fonctions réutilisables exportées : `notes.ts`, `grille.ts` (RG-27), `classement.ts` (RG-17), `statistiques.ts` (RG-28), `programme.ts` (`genererProgramme`, RG-19, RG-20, RG-22), `empreinte.ts`. 83 nouveaux tests nommés par règle et par exemple (E1 à E30 sauf E10, E11, E21 ; L01 à L15 ; relevé de SYGETU), couverture 100 %. Dépendance de développement `@types/node` (pour `node:crypto`).
- Pourquoi : tâche I2-01 ; le calcul est la pièce la plus critique (dossier § 6) et conditionne l'incrément 2.
- Écarts : (1) § 3 : `matieres` ne portait pas la pondération de la maquette ; ajout de `poidsEe`, `poidsTd`, `poidsTpe` et `code`, retrait de `avecTd` (équivaut à `poidsTd > 0`, RG-03) ; `ues` porte `code` (acquis par code, RG-20) ; les inscriptions portent `nom` (ex aequo, RG-17), `programmeValide` (E17), `notesTpe`, `examensRattrapage` et `creditsAutresSemestres`. (2) Aucun indicateur « recomposée en rattrapage » : ajout de `recomposeRattrapage` et `mentionRattrapage` sur le résultat de matière (RG-23b) ; la colonne correspondante manque encore au modèle `Resultat`, à ajouter quand les résultats seront enregistrés (I2-07). (3) `grilleNotation` remplace `baremeLettres` (déjà fait au jeu de règles et à E22) : cote, points et mentions sur chaque note retenue, MGP au semestre. (4) A5 : une décision collective ne vise que les inscrits à la matière ou à l'UE, jamais une matière acquise (RG-20) ; les décisions sont appliquées collectives puis individuelles, chacune par ordre croissant, sur les valeurs retenues après les précédentes. (5) E7 écrivait « [9,50 ; 9,99] » alors que RG-13 exclut la borne supérieure : E7 réécrit « [9,50 ; 10[ ». (6) Une UE dont une matière est ABSENT n'a pas de moyenne : UE NON_VALIDE, crédits des seules matières acquises ; la moyenne du semestre est alors « non calculée » (`null`) avec la nouvelle anomalie non bloquante MOYENNE_NON_CALCULEE, et la MGP aussi. (7) A7 de la partie 30 est antérieur à RG-52 : note ajoutée renvoyant à `autorisation.ts`. (8) `resultatsSessionNormale` retiré : en rattrapage, le moteur recalcule la session normale à partir des notes (`examens`) pour retrouver les admis, puis remplace l'examen par la note SR des seules matières admises. (9) PROGRAMME_NON_VALIDE est bloquante (E17) : la phrase du § 3 sur les anomalies bloquantes la cite ; chaque anomalie porte `bloquante`. (10) Le moteur reçoit `ReglesCalcul`, partie du jeu de règles qu'il lit ; `JeuRegles` s'y affecte sans conversion, sans faire dépendre le moteur de Zod. (11) Choix provisoires, commentés « A CONFIRMER » : note SR inférieure à la SN retenue (Q6-bis) ; absent au rattrapage → ABSENT sans note (Q4-bis) ; `rattrapage.conserveTd` non lu (seule la valeur `true` est définie). (12) Statut du semestre : VALIDE quand tous ses crédits sont acquis (pas de règle de validation du semestre tant que RG-12 est bloquée) ; une décision SEMESTRE change la moyenne retenue, pas les crédits. (13) CREDITS_ANNUELS : appliquée en session du semestre 2, sur les crédits du semestre plus `creditsAutresSemestres` ; seules les UE du semestre calculé sont marquées acquises par le jury, celles de l'autre semestre le seront par le service. (14) Lignes DETTE : exclues des moyennes et des statistiques du niveau (RG-23, RG-47) ; non validées, elles sont admises au rattrapage. (15) L13 (rétention) et le refus à la saisie de L15 relèvent du service : le moteur calcule toutes les inscriptions et transforme une valeur hors barème en HORS_BAREME.
- Sections du dossier mises à jour : § 6 ; règles de gestion § 3 et § 4 (E7) ; partie 30 (A1 à A6, A7, A9, L15).
## 2026-12-12 — Construction de l'API (`nest build`)
- Quoi : `apps/api/tsconfig.build.json` déclare les types `multer` en plus de `node` (fichier reçu par `@UploadedFile()` dans l'import).
- Pourquoi : la construction de l'intégration continue (`pnpm build`) échouait sur `Express.Multer.File`, que `tsconfig.json` (contrôle des types) connaissait déjà.
- Sections du dossier mises à jour : aucune : détail d'outillage.

## 2026-12-12 — Correspondance mémorisée d'un import (É-05 critère 4)
- Quoi : la correspondance proposée au dépôt d'un fichier est celle du dernier lot **exécuté** (`valide_le`) du même type, du même auteur et aux mêmes en-têtes, au lieu du dernier lot déposé validé.
- Pourquoi : un lot déposé plus tôt peut être exécuté plus tard ; seul l'ordre d'exécution dit quelle correspondance l'utilisateur a retenue en dernier.
- Sections du dossier mises à jour : aucune : détail d'implémentation.

## 2026-12-12 — Dépendances indirectes vulnérables (contrôle « pnpm audit » de l'intégration continue)
- Quoi : `overrides` de `pnpm-workspace.yaml` : `effect` ≥ 3.22.1 (ReDoS, via `prisma` → `@prisma/config`) et `unzipper` ≥ 0.12.5 (Zip Slip, via `exceljs`). Restent deux avis de niveau modéré, non bloquants (`uuid` < 11.1.1 et `glob` ≤ 14.0.5, via `exceljs`), à suivre avec la prochaine version d'ExcelJS.
- Pourquoi : `pnpm audit --prod --audit-level high` bloque l'intégration continue ; les deux paquets sont des dépendances indirectes que leurs parents n'ont pas encore mises à jour. Imports et exports Excel vérifiés par la suite de tests.
- Sections du dossier mises à jour : aucune : détail d'implémentation.

## 2026-12-12 — Préparation automatique à l'installation (intégration continue)
- Quoi : script racine `postinstall` = `pnpm preparer` (client Prisma généré, paquets `@fseg/contrats` et `@fseg/calcul` construits) : chaque `pnpm install`, au poste comme dans les travaux de l'intégration continue (`.github/actions/preparer`), laisse l'espace de travail prêt pour `pnpm lint`, `pnpm typecheck` et les tests.
- Pourquoi : les travaux de l'intégration continue n'exécutent que `pnpm install --frozen-lockfile` ; sans client généré ni paquets construits, `pnpm typecheck` échouait sur `apps/api` (modules `../generated/prisma/client.js`, `@fseg/contrats`, `@fseg/calcul` introuvables). `prisma generate` n'ouvre aucune connexion : il fonctionne sans `.env`.
- Sections du dossier mises à jour : aucune : détail d'outillage.

## 2026-12-11 — Référentiel étudiants : liste, fiche, coordonnées, secours (I1-08 ; F-08, F-08 bis, F-09, F-10, RG-35)
- Quoi : `GET /etudiants` (F-09 L : recherche sans accents ni casse par l'extension PostgreSQL `unaccent`, filtres année, niveau, spécialité, statut, sexe, nationalité, secours, matricule exact, pagination, tri ; âge calculé ; situation de paiement avec F-14), `GET /etudiants/{id}` (fiche : identité, coordonnées, inscriptions ; paiements et autorisations S1 / S2 avec F-14 ; résultats avec F-60, vides jusqu'à l'incrément 2), `PATCH /etudiants/{id}` (F-08 E : coordonnées seulement, schéma strict qui refuse tout champ d'identité, version vérifiée, journal `ETUDIANT_COORDONNEES_MODIFIEES`), `POST /etudiants/secours` (F-08 bis E : origine SECOURS, non confirmé, motif) et `POST /etudiants/{id}/valider-secours` (F-08 bis V). Périmètre de l'enseignant : formations où il a une affectation validée en cours (RG-40) ; hors périmètre, la fiche répond 404. Schéma : `etudiant.adresse`, `personne_a_prevenir`, `telephone_prevenir`, `motif_secours`, `secours_valide_par_id`, `secours_valide_le` ; extension `unaccent` (migration `etudiants_coordonnees`). L'import qui confirme une saisie de secours journalise `ETUDIANT_SECOURS_CONFIRME` (É-06 critère 5). Champs masqués des journaux complétés. Contrats `EtudiantsRequeteSchema`, `LigneEtudiantSchema`, `CoordonneesEtudiantSchema`, `SaisieSecoursSchema` ; messages `erreurs.etudiant.*`. Tests : critères 1 à 4 et 8 d'É-06, coordonnées, secours.
- Pourquoi : tâche I1-08 ; É-25 et É-06 ont besoin de retrouver un étudiant ; contrat de l'interface (É-06, onglet Coordonnées V49, saisie de secours).
- Écarts : (1) Coordonnées, motif et validation du secours ajoutés au modèle (demandés par la maquette V49 et F-08 bis, absents du schéma). (2) Téléphone : « +237 » facultatif à la saisie, enregistré sous la forme +2376XXXXXXXX. (3) Périmètre de l'enseignant calculé sur les formations de ses matières (les lignes de programme n'existent pas encore, I1-12). (4) Blocage des matricules (critères 6 et 7) : évolution ultérieure (V11-02). (5) Intégration continue : exigences de l'API rappelées au § 12 (contrat de la chaîne dans le guide). (6) `scripts/docs/commun.mjs` : un module existant sans sous-dossier (ex. `apps/api/src/commun/`) passait pour un nouveau module à la moindre modification (commande `git ls-tree -d HEAD dossier/` avec barre finale) ; corrigé. (7) Test de couverture des journaux : `secoursValideLe` (date de validation) classé technique.
- Sections du dossier mises à jour : § 0, § 5, § 12.

## 2026-12-11 — Import des étudiants de reprise (I1-07 ; RG-08, RG-18, RG-34, RG-35, RG-52)
- Quoi : assistant d'import, type ETUDIANTS (`apps/api/src/imports/`) : `POST /imports` (dépôt et analyse), `GET /imports`, `GET /imports/{id}`, `POST /imports/{id}/correspondance`, `/executer`, `/abandonner`, `GET /imports/modeles/{type}`, `GET /imports/{id}/rejets.xlsx` ; lecture .xlsx et .csv (ExcelJS), ligne d'en-têtes détectée sous un éventuel titre ; correspondance proposée par reconnaissance des en-têtes (sans accents ni ponctuation), une colonne « DATE » rattachée au reçu qui la précède, correspondance mémorisée par utilisateur et par type ; contrôles par ligne (matricule au format `AAEMNNNNX` et unique, identité obligatoire, dates, sexe, formation de l'année, reçus complets et uniques dans le fichier et en base, total des droits, dépassement des droits annuels, frais de l'année) ; exécution en une transaction qui refait l'analyse ; compteur des matricules relevé ; journal par étudiant, inscription et paiement ; fichier conservé sous `CHEMIN_STOCKAGE` avec son empreinte. Contrats `LotImportVueSchema`, `CorrespondanceSchema`… ; messages `erreurs.imports.*`, libellés `imports.*` (le modèle téléchargeable est dans la langue de l'utilisateur et reconnu au rechargement). Configuration `CHEMIN_STOCKAGE`. Tests : critères 1 à 5 d'É-05, droits, modèle et rapport des rejets.
- Pourquoi : point d'étape du 18/12/2026 (import et listes d'autorisation sur données fictives) ; phase 1 : les inscrits et leurs paiements viennent du fichier de la faculté.
- Écarts : (1) **Contradiction relevée** : le critère 3 d'É-05 appliquait une correction de nom par réimport, ce que l'invariant 13 et RG-35 interdisent (identité modifiée seulement par une correction validée) ; l'invariant prévaut : la différence d'identité est signalée, non appliquée, et la fiche É-05 est corrigée ; à confirmer par le chef de projet. (2) Le modèle d'inscription v1.3 (RG-08) n'a pas été transmis : colonnes reconnues d'après leurs noms dans RG-08 et dans É-05, sous plusieurs graphies ; la liste se complète dans `imports/etudiants.ts` à sa réception. (3) Colonne MORATOIRE : aucun moratoire créé (décision, échéance et validation nécessaires, RG-29) ; avertissement « à saisir dans É-25 ». (4) Banque d'un reçu : colonne BANQUE, à défaut « CCA Bank » (reçus observés, RG-37). (5) Analyse et import synchrones (fichiers de 10 Mo au plus) : `tacheId` vaut `null` ; la file des tâches différées viendra pour les éditions. (6) Les routes de l'import sont `@Connecte()` : le droit dépend du type de fichier (ETUDIANTS : F-07) et est vérifié par le service ; test dédié. (7) La route d'exécution est `executer` (contrat de l'interface), et non `valider` comme l'écrivait É-05. (8) Colonne OBSERVATIONS reconnue mais non enregistrée (aucun champ prévu). (9) Types NOTES_TD (I2-03) et MAQUETTE (I1-06) à venir. (10) Tests de l'API : comptes du jeu de données isolés par matricule (les imports de test ajoutent des étudiants à la base de test).
- Sections du dossier mises à jour : § 0, § 10 ; fiche É-05.

## 2026-12-11 — Autorisations à composer et moratoires (I1-09, en partie ; RG-08, RG-09, RG-24, RG-29, RG-52)
- Quoi : règle d'autorisation dans le moteur de calcul (`packages/calcul/src/autorisation.ts`, 14 tests « RG-xx … ») : droits universitaires valides cumulés au seuil du semestre (seuils propres aux redoublants si RG-24 le prévoit), frais de l'année payés (bordereau de préinscription pour un nouvel étudiant, frais médicaux pour un ancien), ou moratoire actif, validé, non échu, couvrant le semestre ; motifs de non-autorisation renvoyés. API : `GET /autorisations` (F-15 L ; filtres formation, niveau, spécialité), `GET /moratoires` (F-61 L), `POST /inscriptions/{id}/moratoires` (F-61 E), `POST /moratoires/{id}/valider`, `/refuser`, `/annuler` (F-61 V) ; `GET /annees` (F-01 L). Schéma : `StatutMoratoire.REFUSE`, `moratoire.motif_statut`, `statut_par_id`, `statut_le`, `version`, unicité (inscription, référence) (migration `moratoire_statuts`). Contrats : `AutorisationsRequeteSchema`, `LigneAutorisationSchema`, `AutorisationsSchema`, `MoratoireCreationSchema`, `DecisionMotiveeSchema`, `MoratoireSchema` ; messages `erreurs.moratoire.*`, `erreurs.autorisations.*`. Tests HTTP sur le jeu de données (E10, E11, seuil, frais, moratoires validé et non validé, circuit saisie → validation → annulation, refus, dates, séparation GS / RF, journal).
- Pourquoi : point d'étape du 18/12/2026 (listes d'autorisation sur données fictives) ; contrat de l'interface (É-08, É-25).
- Écarts : (1) Un moratoire refusé par le responsable de la faculté prend le statut REFUSE, absent du modèle (le contrat de l'interface le demande) ; « en attente de validation » est un statut d'affichage (ACTIF sans validation). (2) Une référence de décision est unique par étudiant et non globalement : une décision du Doyen peut viser plusieurs étudiants (le contrat de l'interface la voulait unique ; à confirmer avec l'équipe de l'interface). (3) Un moratoire échu est sans effet dès l'échéance ; le passage au statut EXPIRE par une tâche quotidienne viendra avec la file des tâches différées. (4) La liste des autorisations porte, en plus du contrat de l'interface, les motifs de non-autorisation (`DROITS`, `PREINSCRIPTION`, `FRAIS_MEDICAUX`) et l'état des frais de l'année, exigés par RG-08 et RG-52 et absents de la fiche É-08 de l'interface. (5) Pièce jointe du moratoire, impression LISTE_AUTORISES (I1-10) et export Excel des autorisations : à venir. (6) Nouvel étudiant (RG-52) : déduit du matricule (année d'entrée égale à l'année académique, RG-34).
- Sections du dossier mises à jour : § 0, § 5 ; fiche É-25.

## 2026-12-11 — Connexion, habilitations et journal d'audit (I1-01, I1-02, I1-03 ; H7)
- Quoi : routes `POST /auth/connexion`, `/auth/deconnexion`, `/auth/mot-de-passe`, `GET /moi`, `PATCH /moi/langue` (contrat de l'interface § 2.1) ; sessions de connexion en base (`session_connexion`, migration `comptes_sessions`) ; blocage après 5 échecs pendant 15 minutes, limite de 20 tentatives par minute et par adresse IP, changement de mot de passe obligatoire appliqué par le serveur ; garde global des accès (origine des écritures, session, droit F-xx) ; service `habilitations` qui lit et valide `docs/habilitations.yaml` au démarrage ; service du journal d'audit chaîné (écriture dans la transaction, verrou consultatif, vérification de la chaîne) ; `GET /journal` (filtres, pagination, périmètre « examens ») et `POST /audit/verification` (F-55) ; `utilisateur.nom` et `prenoms` à la place de `nom_complet` (données reprises) ; `libelles_en` dans `habilitations.yaml` ; contrats `ConnexionSchema`, `ChangementMotDePasseSchema`, `MoiSchema`, `ErreurApiSchema`, `PaginationSchema`, `MotifSchema` ; messages `erreurs.motDePasse.*`. Tests : critères 1 à 6 d'É-01, expiration, déconnexion, origine ; test généré route × profil ; écritures concurrentes du journal ; tests de l'API exécutés à la suite (`--runInBand`, une seule base de test).
- Pourquoi : tâches I1-01 à I1-03 ; décisions du chef de projet du 11/12/2026 (nom et prénoms séparés comme le contrat de l'interface et É-27 ; profils transmis en chaînes, jamais en liste figée, invariant 11 ; sessions en base).
- Écarts : (1) `habilitations.yaml` est lu au démarrage depuis le dépôt (variable `HABILITATIONS_FICHIER`) au lieu d'être copié dans `apps/api/src/comptes/habilitations.ts` à la construction : même source de vérité, validée au démarrage ; l'image de l'API embarquera le fichier (I0-04). (2) Pas d'intercepteur d'écriture pour le journal : chaque service écrit sa ligne dans sa propre transaction (invariant 2), ce qu'un intercepteur, hors transaction, ne peut garantir. (3) Les périmètres de l'enseignant (ses matières) viendront avec les affectations (I1-06b) ; le garde vérifie le droit, chaque service son périmètre. (4) `@nestjs/throttler` écarté : paquet CommonJS qui charge NestJS 12 (modules ES) par `require`, refusé par Jest sous Node 22 (voir DA-24) ; limite par adresse IP écrite dans l'API (`auth/limiteur.ts`). (5) Partie 60, C17 : points laissés ouverts tranchés (tableau JSON, identifiant réservé sous le verrou, date à la milliseconde, adresse IP hors empreinte). (6) Contrat de l'interface : `Moi.profils.code` est une chaîne et non une liste figée ; `Moi` porte aussi `identifiant` ; `perimetre` vaut `null` sans périmètre — à reporter dans `contrats-api.md` par l'équipe de l'interface.
- Sections du dossier mises à jour : § 0, § 5, § 9, § 14 ; partie 60 (C17) ; `habilitations.yaml` (libellés anglais).
- Décision : DA-29.

## 2026-12-11 — Socle de l'API et journaux techniques (I0-07 côté serveur, préalable à I1-01)
- Quoi : configuration validée au démarrage (`apps/api/src/config/`) ; connexion par le rôle `fseg_app` (`PrismaService`) ; contexte de requête et corrélation (`X-Correlation-Id`) ; filtre d'erreurs `{ code, message, champ?, params?, correlation }` avec messages `erreurs.api.*` en français et en anglais (langue par `Accept-Language`, puis celle du compte en I1-01) ; erreurs Prisma de doublon traduites en 409 `DOUBLON` ; validation des corps par les schémas Zod partagés (`ValidationZod`) ; journaux pino détaillés (corps des requêtes, erreurs et piles) avec masquage selon le mode ; helmet ; `GET /api/v1/sante` ; décorateurs `@Droit`, `@Connecte`, `@Public` ; `scripts/docs/commun.mjs` reconnaît `@Public()` et `@Connecte()` ; tests HTTP sur l'application complète (supertest). Dépendances : nestjs-pino, pino, pino-http, pino-roll, pino-pretty, helmet, cookie-parser, @nestjs/throttler, supertest.
- Pourquoi : demande du chef de projet (11/12/2026) de journaux très détaillés montrant ce que le serveur reçoit et les erreurs ; partie 96 (P9) qui interdit notes, noms et matricules dans les journaux réels : les deux sont conciliés par le mode `LOG_PAYLOAD`. Le socle est commun à toutes les routes des tâches suivantes.
- Écarts : la réponse d'erreur porte en plus `correlation` (dossier § 3.5 ; absente du contrat de l'interface, sans effet pour elle) ; le point de santé ne renvoie pas encore `stockage` ni `traduction` (services pas encore en place) ; `@Connecte()` et `@Public()` complètent `@Droit` (le guide ne prévoyait que `@Droit`, insuffisant pour la connexion et `/moi`).
- Sections du dossier mises à jour : § 0, § 9, § 12, § 14 ; partie 96 (P9).
- Décision : DA-27, DA-28.

## 2026-12-11 — Jeu de données de développement (I0-03 ; Q22-bis, Q28, Q29, Q54, Q55, Q80)
- Quoi : `pnpm db:seed` (`apps/api/src/seed/`, aussi lancé par `prisma migrate reset`) : établissement, année 2026-2027, cycles LIC et MAS, cycle DOC inactif, niveaux L1 à M2, filières SEG (tronc commun L1-L2), ECO et GES, spécialités AED, IES, CCA, EMI, MSO, les 10 maquettes 2025-2026 de `docs/referentiel/` (70 UE, 142 matières), jeu de règles par défaut validé, campagne de préinscription, compteur des matricules, un compte `<profil>.dev` par profil de `habilitations.yaml`, 60 étudiants fictifs inscrits (40 en L1, 20 en L3) avec 77 reçus et 3 moratoires. Idempotent, en une transaction, refusé en production ; test `apps/api/test/base/seed.spec.ts` (seconde exécution sans aucun changement de table). Schéma : `Cycle.actif` (migration `cycle_actif`). Contrats : `JeuReglesSchema` (Zod) et clés `erreurs.jeuRegles.*` en français et en anglais. Comptes : hachage argon2id (`apps/api/src/comptes/mot-de-passe.ts`), réutilisé par l'authentification (I1-01). `envsetting.sh` installe `unzip`, sans lequel le navigateur de puppeteer (mmdc) ne s'installe pas sur un Ubuntu neuf. Dépendances de l'API : `@prisma/adapter-pg` (client Prisma 7), `@node-rs/argon2`, `yaml`, `tsx`.
- Pourquoi : tâche I0-03 ; le jeu de règles doit être validé par `JeuReglesSchema` (règles de gestion § 1), qui n'existait pas ; les comptes ont besoin d'un mot de passe haché ; le plan demande le cycle DOC « inactif », sans colonne pour le dire.
- Écarts : (1) la « maquette L1 (2 UE × 3 matières par semestre) » du plan n'est pas créée : la maquette L1 réelle occupe la formation L1 tronc commun de l'année (unicité année, niveau, filière, spécialité) ; les tests du moteur (I2-01) construiront leurs propres maquettes. (2) Les maquettes ne donnent pas le semestre des UE (Q54) : semestre 2 déduit des codes et des totaux de crédits, 30 + 30 partout sauf Master 1 CCA (40 + 20), signalé à la FSEG. (3) TDV3412 garde ses 5 crédits déclarés (matières : 7, Q55). (4) Les 60 étudiants sont inscrits, avec paiements et moratoires, pour exercer les listes d'autorisation (point d'étape du 18/12/2026, RG-08, RG-29, RG-52) ; origine IMPORT (pas de dossier de préinscription). (5) Comptes de développement sans changement de mot de passe obligatoire, pour se connecter directement. (6) Règles de gestion § 1 : `grilleNotation` écrite en entier (13 tranches, RG-27), `baremeLettres` retiré (remplacé par la grille), exemple E22 reformulé avec une grille ; dossier § 6 : l'exemple de jeu de règles, ancien (clés en snake_case, tranches 0-5-8…), remplacé par un renvoi aux règles de gestion ; hypothèse « tranches statistiques » mise à jour (Q23 confirmée). (7) Pas de ligne de journal d'audit pour le jeu de données : le service `audit` n'existe pas encore (I1-03) et la base de développement ne contient que des données fictives.
- Sections du dossier mises à jour : § 0, § 5, § 6, § 12, § 14 ; règles de gestion § 1 et § 4 (E22).
- Décision : DA-26.

## 2026-12-11 — Socle du serveur : API, moteur de calcul, contrats, base de données (I0-01 côté serveur, I0-02)
- Quoi : sur la base de la chaîne d'intégration continue, paquets `apps/api` (NestJS 12 en modules ES, tests Jest en mode ESM), `packages/calcul` (moteur, Vitest, `decimal.js`) et `packages/contrats` (Zod, catalogues `i18n/fr.json` et `en.json` et test d'égalité de leurs clés) ; TypeScript 6.0 strict (`tsconfig.base.json`, `noUncheckedIndexedAccess`), ESLint et Prettier à la racine (sans les règles React, laissées à l'équipe de l'interface) ; Prisma 7 (`prisma.config.ts`, générateur `prisma-client` vers `apps/api/src/generated/prisma`, adaptateur `pg`) ; noms physiques en minuscules avec soulignés (`@@map`, `@map`) ; migration `20261211025425_initial` avec C1 (`CHECK (montant > 0)`), C9 (ni UPDATE, ni DELETE, ni TRUNCATE de `fseg_app` sur `journal_audit`) et C10 (ni DELETE ni TRUNCATE sur `note_td`, `copie`, `paiement`, `decision_jury`, `acquis`, `ligne_programme`, `dossier_preinscription`) ; tests Jest de la base (`apps/api/test/base/`), qui appliquent les migrations à `fseg_test`. Contrat de l'intégration continue (GUIDE-DEVELOPPEMENT.md) : chaque paquet déclare `lint`, `typecheck`, `test` et `build` ; seuils de couverture : 100 % pour `packages/calcul` et `packages/contrats` (Vitest, `@vitest/coverage-v8`), 80 % pour les services de l'API (Jest, `coverageThreshold`) ; scripts racine `db:deploy`, `db:seed`, `db:migrate`, `db:generer`, `preparer`, `dev`, `format` ; la base de test du rôle applicatif se déduit de `DATABASE_URL_APP` et `DATABASE_URL_TEST` quand `DATABASE_URL_TEST_APP` manque (l'intégration continue ne la fournit pas). Scripts de documentation : les lignes `@@map` des énumérations ne sont plus prises pour des valeurs (`commun.mjs`, `generer.mjs`) ; `dossier.mjs` adapté à mermaid-cli 12 (`--size`, Chromium sans bac à sable).
- Pourquoi : tâches I0-01 (côté serveur) et I0-02, refaites sur la base remise à zéro par l'équipe de la chaîne (demande de fusion n° 2). NestJS 12 n'est publié qu'en modules ES et, sous Node 22, Jest ne sait pas les charger par `require` : l'API est donc en modules ES et ses tests tournent sous Jest en mode ESM (DA-30, ancien DA-24, numéro repris par la décision sur GitHub). Prisma 7 n'accepte plus l'adresse de connexion dans le schéma. Le dossier (§ 5, partie 60) nomme les tables en minuscules avec soulignés : alignement fait avant la première migration (DA-25).
- Écarts : `apps/web` n'est pas créé (équipe de l'interface). Le rôle des migrations est `fseg_admin` (partie 60) ; `fseg_app` garde SELECT sur `journal_audit`, nécessaire au chaînage (DA-20) et à la consultation (F-55). Les autres contraintes de la partie 60 (C3 à C8, C11 à C17) sont posées avec les tâches qui les utilisent ; le durcissement du serveur relève de R-03. `pnpm docs:tester`, retiré par l'équipe de la chaîne, n'est pas réintroduit.
- Sections du dossier mises à jour : § 0, § 5, § 12, § 14 ; parties 60 (intégrité) et 95 (exploitation).
- Décision : DA-25, DA-30.

## 2026-12-11 — Intégration continue et livraison (I0-04, I0-06 ; amorce de I0-01)
- Quoi : chaîne GitHub Actions `.github/workflows/ci.yml` (périmètre, qualité, tests unitaires, tests de l'API sur PostgreSQL jetable, documentation vivante, construction, analyse Trivy, bout en bout, contrôle de synthèse « Intégration continue verte », paquet de livraison sur étiquette) et sa logique dans `scripts/ci/` (gitleaks et Trivy à versions fixées vérifiées par empreinte, convention des commits, base de test, images, paquet, publication, protection de `main`) ; SQL des rôles, bases et droits mis en commun dans `scripts/sql/` (utilisé par `envsetting.sh` et par la base de test) ; espace de travail pnpm racine (`package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `.nvmrc`) ; modèle de demande de fusion déplacé de `.gitea/` vers `.github/` et ancien workflow Gitea retiré ; notes de version dans `docs/versions/` ; contenu du kit remonté à la racine du dépôt ; `envsetting.sh` réécrit pour Ubuntu 24.04 (nvm, corepack sans sudo, port PostgreSQL détecté, mode `--verifier`).
- Pourquoi : travail en équipe (un développeur par couche, dont l'API) en demandes de fusion contrôlées dès maintenant ; le dépôt de l'équipe est sur GitHub et le serveur Gitea de la DEL n'existe pas encore, d'où une chaîne écrite pour passer sur Gitea sans modification. Écart à la fiche I0-04 (« Intégration continue Gitea ») corrigé dans `docs/plan-increments.md`. Les étapes s'activent d'elles-mêmes quand le code arrive (contrat des scripts dans `GUIDE-DEVELOPPEMENT.md`).
- Sections du dossier mises à jour : § 0 (version 0.39), § 2 (tableau des choix techniques), § 4 (chemin de livraison), § 12 (organisation du dépôt, intégration continue), § 12.1, § 12.3, § 12.4 (`parties/92-qualite-ci.md`), § 13 procédures P4 et RB-06 (`parties/95-exploitation.md`), § 14 (DA-24 et sa fiche).
- Décision : DA-24 (GitHub et GitHub Actions, chaîne compatible Gitea Actions ; remplace le choix « Gitea + act_runner » du § 2, à confirmer par la DEL).
- Exception d'amorçage : la demande de fusion n° 2, qui installe la chaîne et la protection de `main`, est fusionnée sans approbation, sur décision de son auteur. La règle de protection est passée à 0 approbation avec les droits du propriétaire le temps de la fusion, puis rétablie à 1 (historique de la règle sur GitHub). L'intégration continue verte est restée exigée. La revue a été demandée à LaurentJoel, bojean, PapsonBoyRaphael et NG-codex ; elle se fait après la fusion, et ses remarques donnent lieu à une nouvelle demande. Aucune autre fusion ne bénéficie de cette exception (§ 12.1).

## 2026-12-08 — Maquette de la lecture des fiches de report (V58)
- Quoi : maquette `E-29-V58-lecture-fiche-report.html` et son image ; mode « Lecture » de l'opérateur de saisie des notes, sans aucun nom d'étudiant.
- Pourquoi : description V58 de la liste des écrans, demandée par le chef de projet.
- Sections du dossier mises à jour : § 0, Livre 5 (É-29).

## 2026-12-08 — Reprise des candidatures et connecteur de l'API
- Quoi : reprise des préinscriptions candidature par candidature (pas de fichier complet) ; connecteur de l'API de la plateforme de l'université développé en phase 3 sur un simulateur et activé dès l'accès (82-C.3) ; RG-33, F-63, É-23, R-06.
- Pourquoi : précision du chef de projet du 08/12/2026.
- Sections du dossier mises à jour : § 0, Livres 3, 5, 8, plan des incréments.

## 2026-12-08 — Conditions pour composer
- Quoi : RG-08 et RG-09 : droits universitaires au seuil du semestre **et** frais de l'année payés (11 000 FCFA de préinscription pour un nouveau, 3 000 FCFA de frais médicaux pour un ancien), sinon moratoire ; RG-52 ; F-15 (motif de non-autorisation) ; modèle Excel d'inscription v1.3 ; Q87 réglée.
- Pourquoi : précision du chef de projet du 08/12/2026.
- Sections du dossier mises à jour : § 0, Livres 3, 7.

## 2026-12-08 — En-tête des documents et frais médicaux précisés
- Quoi : en-tête aligné sur les documents de préinscription de la FSEG (deux logos côte à côte séparés d'un filet, textes français et anglais, ligne « BP 118 Ebolowa | Tél. | Email », plus de ligne du ministère) sur toutes les maquettes d'éditions ; `Etablissement.coordonneesEntete` ; É-21 ; RG-52 : le nouveau candidat ne paie que 11 000 FCFA, le quitus de 3 000 FCFA concerne les anciens (téléchargé depuis leur compte).
- Pourquoi : précisions du chef de projet du 08/12/2026.
- Sections du dossier mises à jour : § 0, Livres 3, 5 (É-21), 6, 7, 8.

## 2026-12-08 — Fiche de préinscription de l'université
- Quoi : étude du fichier téléchargé depuis le site de préinscription (PDF de cinq pages, texte lisible, code QR en clair, numéro de dossier UEB-AAAA-NNNNNN, quitus de 11 000 et 3 000 FCFA) ; lecture sans OCR (82-B.5) ; RG-33 ; RG-52 et Q87 (écart sur les frais médicaux) ; É-23 ; cahier d'analyse D-04 avec la page 1 reproduite, données masquées.
- Pourquoi : fiche transmise par le chef de projet le 08/12/2026.
- Sections du dossier mises à jour : § 0, Livres 3, 5 (É-23), 7, 8.

## 2026-12-08 — Documents actuels reproduits dans le cahier d'analyse
- Quoi : neuf documents produits aujourd'hui (bordereau, PV des notes, fiche de délibération, statistiques des crédits, PV semestriel, PV annuel, liste des admis, relevé, profil) reproduits au chapitre 3 du cahier, identités et signatures masquées (`docs/analyse/images/existant/doc-*`) ; descriptions corrigées ; critique des documents complétée ; G1 : format observé corrigé.
- Pourquoi : remarque du chef de projet (08/12/2026) : les documents de l'existant n'étaient pas présentés.
- Sections du dossier mises à jour : § 0, Livre 6 (G1).

## 2026-12-08 — Relevé de notes : griffes et signature
- Quoi : visas retirés du bas du relevé ; griffes du chef du service des diplômes (en haut à gauche) et du directeur des affaires académiques (en haut à droite) ; en bas, la seule signature du Doyen, avec le cachet ; maquette `releve-notes.html` et image régénérées ; cahier d'analyse E-16, P-08, D-16.
- Pourquoi : demande de la FSEG du 08/12/2026.
- Sections du dossier mises à jour : § 0, Livre 6 (G10).

## 2026-12-08 — Grille de notation et d'appréciation
- Quoi : RG-27 confirmée (13 tranches, cote, points, mention bilingue, moyenne pondérée sur 4) ; algorithme A3 bis ; schéma `Resultat.points`, `mention`, `mgp` ; éditions G1 (cote, mention), G2 (cote du semestre), G3 et PV du cycle (cote, mention), G10 relevé (cote et points par UE, MGP par semestre et pour l'année, mention bilingue, grille rappelée) ; liste du jury (mentions) ; Q72 levée ; Q22-bis ouverte.
- Pourquoi : grille transmise par le chef de projet le 08/12/2026, à prendre en compte dans les relevés et les PV.
- Sections du dossier mises à jour : § 0, § 6, Livres 2 (algorithmes), 3, 6, 7.

## 2026-12-08 — Frais médicaux, relevés bancaires, anonymat et fiche numérique
- Quoi : RG-52 frais médicaux (5 000 FCFA dans les 11 000 de préinscription pour un nouvel étudiant, 3 000 FCFA à l'inscription pour un ancien) ; schéma : `NaturePaiement`, `Paiement.nature`, `StatutFraisMedicaux`, `Inscription.fraisMedicaux` ; F-12, F-14, É-07 ; RG-37b : la banque transmet ses relevés à la demande, rapprochement proposé ; RG-33 et canal `FICHE_NUMERIQUE` : fiche téléchargée depuis le site, sans numérisation ; RG-31 : anonymat tamponné juste après l'épreuve, à l'insu des candidats ; modèle Excel d'inscription v1.2 (colonnes frais médicaux, code SEG).
- Pourquoi : précisions du chef de projet et de la FSEG du 08/12/2026.
- Sections du dossier mises à jour : § 0, Livres 3, 5 (É-07), 7 ; cahier d'analyse chapitres 1, 3, 4, 5, 9, 10, annexes.

## 2026-12-08 — Préinscription, reçus bancaires et profil RF corrigés
- Quoi : préinscription en ligne sans transmission de données à la faculté ; reprise du dossier physique par fiche numérisée et lecture automatique vérifiée (version 1.0), puis réception par l'API de l'université (82-C, Q84) ; schéma : `CanalPreinscription` FICHE_NUMERISEE et API_UNIVERSITE (EN_LIGNE retiré), `DossierPreinscription.referenceExterne` ; RG-33, RG-37b, RG-49 ; reçu vérifié manuellement par le service financier de la FSEG, aucune transmission de la banque ; Vice-Doyens retirés des acteurs (profil RF : Doyen et chef de la cellule informatique).
- Pourquoi : précisions du chef de projet du 08/12/2026.
- Sections du dossier mises à jour : § 0, Livres 3, 7, 8 ; cahier d'analyse chapitres 2, 3, 4, 5, 7, 9, 10, annexe A bis.

## 2026-12-07 — Restructuration du cahier d'analyse
- Quoi : nouveau plan du cahier (contexte, étude de l'existant avec processus et documents actuels, critique de l'existant, expression des besoins, solution fonctionnelle, acteurs et profils, cas d'utilisation, exigences, règles de gestion en langage métier, exigences non fonctionnelles, modèle conceptuel, risques, livraison, conformité) ; matrice de compatibilité des profils déplacée au dossier (§ 9, `parties/86-compatibilite-profils.md`) ; inclusion `comprendre-calcul` dans l'assembleur du cahier.
- Pourquoi : demande du chef de projet (07/12/2026) : suivre la démarche contexte → existant → besoins → solution, et réserver au dossier de conception ce qui relève de la conception.
- Sections du dossier mises à jour : § 0, § 9.

## 2026-12-07 — Réponses de la FSEG au questionnaire et à l'état des lieux
- Quoi : préinscription en ligne sur le site de l'université (RG-33 : import, pièces fondamentales et complémentaires, commission pour Master et transferts, réinscription directe) ; matricule `AAEMNNNNX` à lettre du niveau d'entrée, validé par le chef du bureau des inscriptions (RG-34) ; correction d'identité sur pièce légale (RG-35) ; authenticité des reçus par le service financier (RG-37b) ; paiement en une ou deux tranches, plafond des droits annuels (RG-08) ; moratoire écrit et signé (RG-29) ; anonymats par matière, par spécialité pour une matière commune (RG-31) ; TPE non utilisés (RG-02) ; liste à 180 crédits propre au niveau 3 (RG-38) ; séparation des tâches en équipe réduite (RG-50, habilitations) ; fichier de notes de TD sur le modèle de la FSEG (RG-51, F-17) ; barème des lettres proposé (RG-27) ; relevé visé et signé par le Doyen ; profil académique regroupé par UE (G10 bis) ; spécialité SEG ; préinscription hors ligne suspendue (F-72, RG-48, partie 82-A) ; schéma Prisma (StatutDossier IMPORTE et EN_COMMISSION, Paiement.codeQr et certification).
- Pourquoi : questionnaire de validation et état des lieux retournés par la FSEG le 06/12/2026 ; remarques du 07/12/2026.
- Sections du dossier mises à jour : Livres 3 (règles), 4 (habilitations), 6 (éditions), 7 (schéma), 8 (hors ligne) ; cahier d'analyse chapitres 1 à 9, 13, 15, 16.

## 2026-12-07 — Éditions : nouvel en-tête et ajustements demandés par la FSEG
- Quoi : en-tête des documents selon le modèle de la FSEG (ministère, BP 118 Ebolowa, logo de l'université et logo de la faculté superposés ; champ `Etablissement.logoCentreSecondChemin`, É-21) ; listes de contrôle des notes et des associations : en-tête seulement ; PV des notes (G1) en portrait, sans zone de signature ni de date ; PV semestriel (G2) avec la moyenne du semestre, signé par les membres du jury seuls ; PV annuel (G3) signé par les membres du jury seuls ; relevé de notes (G10) validé, avec la session (N ou R) et la date (MM/AAAA) de chaque note ; maquettes HTML et images des éditions mises à jour ; cahier d'analyse (E-07, E-11, E-12, E-16).
- Pourquoi : retours de la FSEG transmis par le chef de projet le 07/12/2026.
- Sections du dossier mises à jour : § 0 ; Livres 6 (éditions), 7 (schéma), 5 (É-21).

## 2026-12-05 — Approfondissement du dossier de conception (v0.20)
- Quoi : `parties/15-architecture-applicative.md` (inclus au § 3), `parties/35-cycle-de-vie.md` (§ 7), `parties/92-qualite-ci.md` (§ 12), `parties/96-surveillance-pra.md` (Livre 12) ; algorithmes A9 à A11 ; diagrammes 35 à 3c (séquences : connexion, levée d'anonymat, calcul, publication, requête, import Excel, synchronisation hors ligne, édition d'un PV) et 41, 42 (états : épreuve, tâche différée et lot d'import) ; modèle `TacheDifferee` et champ `DocumentEdite.remplaceParId` ; routes `/taches/{id}`, `/sante`, `/sessions/{id}/renvoyer-saisie` ; inclusion de parties dans le Livre 1 par commentaire `<!-- inclure: … -->`.
- Pourquoi : demande du chef de projet du 05/12/2026 (2 h 40) : détailler l'architecture applicative, les diagrammes de conception, le cycle de vie et le calcul, la qualité et l'exploitation.
- Sections du dossier mises à jour : § 0, § 3, § 7, § 12, § 13 ; Livres 2, 4, 7, 8, 12.

## 2026-12-05 — Captures de l'existant dans le cahier d'analyse
- Quoi : sept captures de la visite du 27/11/2026, redressées, recadrées et nettoyées (`docs/analyse/images/existant/`), insérées au chapitre 2 du cahier d'analyse avec leur commentaire ; menu 003 de SYGETU complété (404, 407, 408, 411).
- Pourquoi : photos transmises par le chef de projet le 05/12/2026 (2 h 31).
- Sections du dossier mises à jour : aucune (cahier d'analyse seulement).

## 2026-12-05 — Diagrammes de déploiement
- Quoi : diagramme de déploiement UML au § 4 (poste, navigateur, serveur, conteneurs nginx, api, traduction et lecture, PostgreSQL hors conteneur, sauvegardes, onduleur, portable PWA et scanner de la version 1.1, protocoles) ; schéma des environnements et du chemin de livraison ; schéma de déploiement simplifié dans le cahier d'analyse (chapitre 2, environnement opérationnel).
- Pourquoi : remarque du chef de projet du 05/12/2026 (2 h 23).
- Sections du dossier mises à jour : § 0, § 4.

## 2026-12-05 — Cahier d'analyse unique sur le modèle de la spécification des exigences
- Quoi : le « dossier d'analyse » du 04/12, qui doublonnait le cahier des charges et la matrice des rôles, est remplacé par un **cahier d'analyse** unique (CENADI/DEL/FSEG/CA/2026-01, v0.9, ISO/IEC/IEEE 29148), en 15 chapitres et annexes. Il joue le rôle de cahier des charges fonctionnel et de spécification détaillée, et absorbe la matrice des rôles (chapitre 6). Sources : `docs/analyse/cahier-analyse.md` et `docs/analyse/chapitres/` ; inclusions des fiches UC, des processus, des diagrammes, des règles et des matrices générées ; numérotation automatique des titres ; synthèse quantitative des exigences calculée. Ajouts : modules M1 à M9, profils détaillés A1 à A8, RACI, besoins métier BM-01 à BM-17, exigences non fonctionnelles en neuf catégories avec vérification, règles de qualité des données, registre des risques et carte de chaleur, stratégie de livraison, conformité (loi 2024/017, textes académiques, norme 29148). Sources du cahier des charges et de la matrice des rôles retirées du dépôt.
- Pourquoi : remarque du chef de projet du 04/12/2026 (23 h 32) et demande du 05/12/2026 (0 h 19) : un seul document d'exigences.
- Sections du dossier mises à jour : § 0 (DR2, DR3) ; Livres 2 et 10 (renvois).

## 2026-12-04 — Dossier d'analyse : toute l'analyse au même endroit
- Quoi : nouveau dossier `docs/analyse/` et livrable DA/2026-01, produit par `pnpm docs:analyse` (`scripts/docs/assembler-analyse.py`, `dossier.mjs analyse`, `docs/analyse/modele.json`) en 14 parties ; analyse de l'existant (sources, SYGETU, constats C1 à C14 reliés aux besoins et aux fonctions, risques) ; 14 nouvelles fiches de cas d'utilisation (UC-09 à UC-22) ; modèle du domaine en quatre vues ; cas d'utilisation, fiches, processus, états et activités déplacés depuis `docs/conception/` ; sources du cahier des charges et de la matrice des rôles versées au dépôt ; vérification des renvois UC-xx ; Livre 2 du dossier de conception recentré sur les classes et les séquences.
- Pourquoi : demande du chef de projet du 04/12/2026 (23 h 11) : avoir l'analyse au même endroit.
- Sections du dossier mises à jour : § 0 ; Livres 2, 10.

## 2026-12-04 — Nouveau logo de la FSEG
- Quoi : `docs/conception/modele/logo-fseg.png` remplace `logo-universite.png` (page de garde des documents, `dossier.json`, `mise-en-page.cjs`) ; règles d'usage du logo dans l'identité visuelle (`_gabarit-et-composants.md` : chargé dans É-21, pastille blanche sur fond vert, tailles minimales) ; É-01 ; copie pour Stitch dans `docs/maquettes/stitch/ressources/`. Charte des couleurs inchangée.
- Pourquoi : logo transmis par le chef de projet le 04/12/2026 (22 h 59).
- Sections du dossier mises à jour : page de garde, § 0, § 11 ; Livre 4.

## 2026-12-04 — Fenêtres modales pour tout le CRUD ; lecture automatique en complément (RG-49, DA-23)
- Quoi : règle 9 du gabarit étendue à la consultation (`FenetreDetail`, adresse reflétant la fenêtre ouverte) ; tableau des fenêtres modales par écran ; seule exception, les grilles de saisie en masse (la correction d'une valeur enregistrée et l'historique d'une ligne restent en fenêtre) ; É-04, É-06, É-16, É-20, É-23, É-24 et vues Stitch concernées. Lecture automatique : mention explicite qu'elle s'ajoute à la saisie manuelle, désactivée par défaut, sans rien remplacer (Livre 13 B, RG-49, É-10, É-11, É-29, DA-23).
- Pourquoi : demandes du chef de projet du 04/12/2026 (16 h 41).
- Sections du dossier mises à jour : § 0, § 14 ; Livres 4, 6, 13.

## 2026-12-04 — Lecture des en-têtes adaptée aux cahiers achetés et au composteur (DA-23, RG-49, Q78)
- Quoi : abandon de l'en-tête de copie à cases (la faculté n'imprime pas ses copies ; anonymat au composteur) ; matricule lu par liste fermée des inscrits de l'épreuve, nom comme second indice, trois candidats proposés en cas de doute, gabarit du modèle de cahier (`lecture.gabaritsEnTete`) ; numéro lu contrôlé contre la plage de l'épreuve ; fiche de report G11 conservée (feuille A4 imprimée par le service), numéros imprimés tirés de la plage saisie dans É-10. Livre 13 B.2, B.4, B.5 ; É-29 (critères 6 et 7) ; G11 ; DA-23 ; Q78 ; vue V57.
- Pourquoi : remarque du chef de projet du 04/12/2026 (16 h 20).
- Sections du dossier mises à jour : § 0, § 14 ; Livres 6, 13.

## 2026-12-04 — Fenêtres modales pour créer, modifier, supprimer ; rendez-vous et paquet de retour de la préinscription hors ligne (RG-48)
- Quoi :
  - **Fenêtres modales** : règle 9 du gabarit et composant `FenetreFormulaire` (tailles md, lg, plein écran ; focus, Échap, confirmation d'abandon, erreurs dans la fenêtre ; suppression et désactivation par `ConfirmationSensible`) ; fiches É-06, É-19, É-20 ; vues Stitch V43, V47, V48, V49 et charte des descriptions.
  - **Préinscription hors ligne** : le récépissé provisoire fixe un rendez-vous de retrait (date, lieu) ; après synchronisation et validation à la faculté, le serveur génère le paquet de retour du site (fiches de préinscription avec matricule, liste de remise à signer, dossiers non validés et motif) remis à l'agent ; remise des fiches enregistrée au rendez-vous. RG-48, É-28, Livre 13 A, W-02, routes `/hors-ligne/paquets-retour` et `/hors-ligne/remises/{dossierId}`, champs `rendezVousLe`, `rendezVousLieu`, `ficheRemiseLe`, `ficheRemiseParId` de `DossierPreinscription`, vues V54, V55, V59.
  - **Dettes** : principe confirmé par le chef de projet (section à part, hors moyennes et effectifs du niveau, RG-47) ; pas de changement.
- Pourquoi : demandes du chef de projet du 04/12/2026 (16 h 12).
- Sections du dossier mises à jour : § 0 ; Livres 4, 5, 6, 13.

## 2026-12-04 — Comptes, redoublants par niveau, préinscription hors ligne, lecture automatique (DA-22, DA-23, RG-46 à RG-49)
- Quoi :
  - **Comptes** : `StatutCompte` (ACTIF, DESACTIVE, SUPPRIME) remplace `Utilisateur.actif` ; champs `statutMotif`, `statutLe`, `statutParId`, `derniereConnexion` ; RG-46 (désactivation réactivable ; suppression définitive d'un compte jamais utilisé, logique et irréversible sinon ; refus sur son propre compte et le dernier administrateur) ; routes `activer`, `desactiver`, `DELETE /utilisateurs/{id}` ; É-20, W-11, diagramme de l'administrateur, F-52.
  - **Redoublants et dettes par niveau** : RG-47 ; É-22 (un onglet par niveau, trois tableaux séparés, validation groupée par niveau ; programme de l'étudiant regroupé par niveau) ; sections « Étudiants en dette inscrits au niveau supérieur » sur le PV des notes ; W-04.
  - **Version 1.1 proposée** : nouveau Livre 13 (`parties/82-hors-ligne-et-lecture.md`) ; préinscription hors ligne (PWA, É-28, F-72, RG-48, DA-22, `PosteHorsLigne`, `LotSynchronisation`, champs hors ligne de `DossierPreinscription`, canal HORS_LIGNE) ; lecture automatique (É-29, F-73 à F-75, RG-49, DA-23, `LotLecture`, `ChampLu`, `OrigineSaisie` sur `Copie` et `NoteExamen`, fiche de report pré-imprimée G11) ; routes `/hors-ligne/*`, `/lecture/*`, `/editions/fiche-report` ; tâches V11-05 à V11-07 ; variantes des workflows W-02 et W-06 ; diagrammes GS, OSE, OSN et ADM ; questions Q77 et Q78. Livres 14 (plan) et 15 (annexes) renumérotés.
- Pourquoi : demandes et question du chef de projet du 04/12/2026.
- Sections du dossier mises à jour : § 0, § 11, § 14 ; Livres 2, 4, 5, 6, 8, 13.
- Décisions : DA-22, DA-23.

## 2026-12-04 — Base hors conteneur, paramétrage Excel, dictionnaire des données, règles illustrées (DA-21, RG-45)
- Quoi :
  - **Déploiement** : PostgreSQL 16 installé sur le système du serveur (paquets PGDG, systemd), jamais en conteneur, en développement, en recette et en production ; Docker Compose réservé à l'application (API, interface web avec Nginx, traduction) ; procédures P1 à P4, RB-01 et RB-03 réécrites (rôles, `pg_hba.conf`, archivage WAL, restauration à un instant donné) ; tâches I0-02 et R-03 ; DA-06 précisée, DA-21 ajoutée ; guide de développement.
  - **Lisibilité** : légende des droits E, V, L dans la matrice générée et le cahier des charges ; Livre 3 présenté comme un exemple de référentiel (les maquettes réelles se chargent chaque année) ; avertissement « exemples » dans les règles.
  - **Charte** : la charte du système de design Stitch (vert #1A4A2E, or #C9A227, fond #F7F7F7) remplace la charte tirée du logo, dans le cadre commun des écrans et la liste des écrans ; fiche É-01 alignée sur l'écran de connexion retenu.
  - **Paramétrage par modèle Excel** : écran É-27, fonction F-71, règle RG-45, `TypeImport.PARAMETRAGE` et champs `anneeId`, `versionModele`, `empreinteFichier` de `LotImport`, routes `GET /parametrage/modele` et `GET /imports/{id}/rapport`, tâche I1-13, variante du workflow W-01.
  - **Écrans** : formulaires de compte (courriel, téléphone, langue, enseignant associé, mot de passe provisoire affiché une fois), d'enseignant (identifiant, courriel, téléphone) et onglet « Coordonnées » de l'étudiant ; `Utilisateur.courriel`, `Utilisateur.telephone`, `Enseignant.code`, `Enseignant.courriel`, `Enseignant.telephone`.
  - **Dictionnaire des données** : généré en tables et colonnes réelles, avec clé primaire, clés étrangères (table et colonne visées), obligatoire, valeur par défaut, contraintes d'unicité, index et relations ; les champs de navigation Prisma (`matieres Matiere[]`) n'apparaissent plus comme des colonnes ; un diagramme entité-association par domaine ; légendes des diagrammes de classes.
  - **Règles** : section 0 « Comprendre le calcul » en tête des règles (structure d'une formation, chaîne de calcul, exemple suivi de la note de TD au semestre, rattrapage, délibération, arrondi, paiements, redoublant).
- Pourquoi : demandes du chef de projet du 04/12/2026.
- Sections du dossier mises à jour : § 0, § 2, § 4, § 11, § 12, § 13, § 14 ; Livres 2, 3, 4, 5, 7, 8, 9, 12.
- Décisions : DA-21.

## 2026-12-04 — Diagrammes de cas d'utilisation refaits : connexion et un diagramme par profil
- Quoi : la vue d'ensemble montre désormais l'acteur « Utilisateur », dont héritent les huit profils, et le cas « S'authentifier », préalable à tous les autres ; nouveau diagramme « connexion et session » (authentification, journalisation, premier mot de passe, double authentification, blocage après 5 échecs, langue, déconnexion, expiration, mot de passe oublié) ; un diagramme par profil : ADM, GS en trois diagrammes (paramétrage et enseignants ; préinscription et étudiants ; inscriptions, paiements, requêtes, éditions), OSE, OSN, RE, SJ, ENS, RF, avec les fonctions F-xx, les relations « include » et « extend » et les acteurs qui valident ; les anciens diagrammes par domaine (`11-cas-utilisation-scolarite`, `12-cas-utilisation-examens`) sont remplacés.
- Pourquoi : demande du chef de projet : la connexion n'apparaissait pas et le détail par profil manquait.
- Sections du dossier mises à jour : Livre 2 (diagrammes de cas d'utilisation).

## 2026-12-04 — Workflows des modules (Livre 2)
- Quoi : nouvelle partie `parties/25-workflows.md` : W-00 vue d'ensemble de l'année ; W-01 à W-13 (ouverture et paramétrage, préinscription, inscription et paiements, programmes individuels, notes de TD, session d'examen, délibération et publication, requêtes, fin d'année et jury de synthèse, identité et blocages, comptes et sécurité, clôture de l'année, reprise SYGETU) ; diagrammes d'activité en couloirs (PlantUML) pour W-01, W-03, W-05, W-07, W-09, renvois aux diagrammes existants pour les autres ; pour chaque workflow, tableau étape, profil, écran, fonction, état après, condition bloquante. Dossier en version 0.10.
- Pourquoi : demande du chef de projet : un workflow clair de chaque module, utilisable aussi pour les tests de bout en bout du prototype.
- Point à confirmer : passage de la session de OUVERTE à SAISIE (proposé : automatique à la première note saisie), noté dans W-06.

## 2026-12-03 — Compléments : traçabilité, sécurité, cas d'utilisation, incidents (DA-20, Q75, Q76)
- Quoi : matrice de traçabilité générée (`generes/tracabilite.md`, Livre 14 ; avertissement de `docs:verifier` pour une fonction sans écran ou sans route) ; routes manquantes ajoutées au catalogue (F-08, F-19, F-22, F-24, F-30, F-31, F-48, F-51, F-69) ; journal d'audit chaîné par empreinte SHA-256 (`JournalAudit.empreintePrecedente`, `empreinte`, `poste`, C17, DA-20, invariant 2) ; vérification d'un document par sa référence (É-17, `GET /editions/verification`) ; double authentification proposée (`Utilisateur.secretTotp`, `totpActif`, É-01, Q75) ; partie `85-securite.md` (quinze menaces cotées, plan de réponse à incident, protection des données personnelles, loi n° 2024/017) ; huit fiches de cas d'utilisation (`20-cas-utilisation.md`, Livre 2) et scénario de recette de bout en bout (Livre 10) ; procédures d'incident RB-01 à RB-07 (P8) ; fiches détaillées des décisions et technologies non retenues (§ 2, § 14) ; correspondance avec IEEE 1016 (§ 0) ; dossier en version 0.9.
- Pourquoi : revue des bonnes pratiques de spécification demandée par le chef de projet.
- Sections du dossier mises à jour : § 0, § 2, § 9, § 14 ; Livres 2, 7, 8, 9, 10, 12, 14.
- Décision : DA-20.

## 2026-12-03 — Tableau de bord de pilotage du Doyen (É-26, F-70)
- Quoi : écran É-26 (page d'accueil du profil RF), fonction F-70 (RF : L), routes `GET /pilotage` et `POST /pilotage/synthese`, type de document `SYNTHESE_PILOTAGE`, tâche I3-06b ; É-02 renvoie RF vers É-26 ; vue V46 dans la liste des écrans pour le maquettage.
- Pourquoi : demande du chef de projet : un tableau de bord global, pour le responsable de la faculté, avec toutes les statistiques.
- Sections du dossier mises à jour : § 11 (liste des écrans).

## 2026-12-03 — Intégration des maquettes Stitch (45 vues)
- Quoi : 36 maquettes d'écrans (É-01 à É-25), 2 planches de composants (V39, V40) et 7 éditions (PV des notes définitif et provisoire, PV semestriel, PV annuel, PV du cycle, liste du jury, relevé de notes) déposées dans `images/` ; exports HTML d'origine dans `docs/maquettes/stitch/` ; légendes dans `images/legendes.yaml` ; section G10 « Relevé de notes » ajoutée aux éditions ; écran de connexion retenu : carte de connexion translucide sur fond de forêt (capture fournie par le chef de projet, les images de fond de l'export étant chargées en ligne).
- Pourquoi : maquettes produites dans Stitch et transmises par le chef de projet.
- Sections du dossier mises à jour : Livre 5 (maquettes des fiches et du cadre commun), Livre 6 (maquettes des éditions).
- Point ouvert : palette du design system Stitch (#1A4A2E, or #C9A227) différente de la charte du cadre commun (#245D01, #073F86, #7AB422, #38B0D8, #E4D623) ; à trancher.

## 2026-12-03 — Maquettes exportées en HTML depuis Stitch
- Quoi : `docs:dossier` accepte les maquettes au format `.html` (code exporté de Stitch) et les rend en PNG (Playwright, 1 440 px, page entière, mise en cache) avant de les insérer ; README des images mis à jour.
- Pourquoi : Stitch n'exporte pas en PNG.
- Sections du dossier mises à jour : aucune (outillage).

## 2026-12-03 — Pas de moyenne pondérée sur 4 ni de cote (Q72)
- Quoi : les listes du jury gardent % CAP, moyenne sur 20 et mention ; RG-44, partie Éditions, schéma (commentaire), README.
- Pourquoi : décision du chef de projet.
- Sections du dossier mises à jour : aucune.

## 2026-12-03 — Jury de synthèse et listes additives (RG-44, Q72 à Q74)
- Quoi : modèles `Jury` et `ListeJury` (liste initiale figée, listes additives après requêtes ou régularisation, rectificatives) ; enums `PorteeJury`, `NatureListeJury`, `StatutListeJury` ; `LISTE_JURY` ; RG-44 ; partie Éditions (« Documents du jury de synthèse ») ; les listes des admis deviennent des documents du jury.
- Pourquoi : modèle de liste de diplomation transmis par le chef de projet : l'émetteur est le jury, avec sa date, la date de la session et la nature de la liste.
- Sections du dossier mises à jour : aucune (règles, éditions, schéma).

## 2026-12-03 — Famille des PV : gabarit unique, cartouche contextuel, filiation
- Quoi : partie Éditions : un seul gabarit pour tous les PV (notes, semestriel, annuel, cycle, liste des admis) ; titre et cartouche déduits du niveau ; référence hiérarchique ; ligne « Établi à partir de » ; un PV n'est définitif que si ses sources le sont.
- Pourquoi : précision du chef de projet : les documents découlent les uns des autres et restent tous des PV.
- Sections du dossier mises à jour : aucune (partie Éditions).

## 2026-12-03 — Pied de page paramétré comme l'en-tête (É-21, invariant 9)
- Quoi : `Etablissement.lignesPiedFr`, `lignesPiedEn`, `mentionsPiedParType`, `elementsPied` ; É-21 (champs, critères 9 et 10) ; partie Éditions ; invariant 9 du guide ; § 10.
- Pourquoi : précision du chef de projet : chaque pied de page doit être paramétré comme l'en-tête.
- Sections du dossier mises à jour : § 10.

## 2026-12-03 — Signatures des PV de synthèse (G2, G3, G9)
- Quoi : deux zones seulement, « Les membres du jury » et « Le Vice-Doyen chargé de la scolarité » (cachet conservé).
- Pourquoi : précision du chef de projet.
- Sections du dossier mises à jour : aucune (partie Éditions).

## 2026-12-03 — Éditions : pourcentages de crédits, décision sur le PV annuel, PV du cycle, admis par niveau et par cycle, noir et blanc
- Quoi : G2 (pourcentage de crédits validés, pas de décision) ; G3 (PV des deux semestres portant la décision) ; G4 (admis par niveau et par cycle, avec mentions) ; G9 nouveau (PV récapitulatif du cycle) ; règle « noir sur blanc » ; valeur `PV_RECAPITULATIF_CYCLE`.
- Pourquoi : précisions du chef de projet.
- Sections du dossier mises à jour : aucune (partie Éditions, schéma).

## 2026-12-03 — PV des notes : un par matière, signé par l'enseignant responsable seul (G1)
- Quoi : l'édition pour une UE produit un PV par matière de l'UE ; le PV des notes d'une matière ne porte que la signature de l'enseignant responsable.
- Pourquoi : précision du chef de projet.
- Sections du dossier mises à jour : aucune (partie Éditions).

## 2026-12-02 — Notes de TD nominatives, sans anonymat (RG-07, É-09)
- Quoi : précision écrite dans RG-07 et É-09 : les notes de TD sont saisies par matricule et nom ; l'anonymat ne concerne que les notes d'examen ; OSN sans accès aux notes de TD.
- Pourquoi : confirmation du chef de projet.
- Sections du dossier mises à jour : aucune.

## 2026-12-02 — Liste des étudiants préinscrits (É-23)
- Quoi : vue « Liste des étudiants préinscrits » dans É-23 (dossiers validés, état d'inscription, compteurs, filtres, édition LISTE_PREINSCRITS) ; route `GET /preinscription/preinscrits` ; valeur `LISTE_PREINSCRITS` de `TypeDocument` ; matricules d'exemple alignés sur le format observé (26EM0137A).
- Pourquoi : remarque du chef de projet : l'écran manquait.
- Sections du dossier mises à jour : aucune (fiche, API, schéma).

## 2026-12-02 — Découpage en versions 1.0 et 1.1 (note de cadrage v0.4)
- Quoi : traduction automatique (ex-I1-05b), blocage des matricules, report des arriérés et répartition des enseignements regroupés en « Version 1.1 » (V11-01 à V11-04) ; RG-25 confirmée (Q21).
- Pourquoi : recalage du planning après l'élargissement du périmètre.
- Sections du dossier mises à jour : aucune (plan de développement).

## 2026-12-02 — Revue d'ensemble : contradictions corrigées ; export unique (Q8, Q14, Q19)
- Quoi : É-10 (non-autorisés enregistrés et signalés, plus de génération de numéros, plage de l'épreuve seulement) ; É-15 (décisions individuelles désactivées) ; RG-23 (matières dues sur le PV du niveau d'inscription, PROVISOIRE) ; `docs:dossier` produit désormais le Word officiel (page de garde, logos) avec `scripts/docs/mise-en-page.cjs` et `docs/conception/modele/` : une seule chaîne de production, sans pandoc.
- Pourquoi : revue d'ensemble du projet du 02/12/2026.
- Sections du dossier mises à jour : aucune (fiches, règles et outillage).

## 2026-12-02 — Deux profils d'opérateur de saisie : en-têtes (OSE) et notes (OSN) (RG-39, H7)
- Quoi : le profil OS est remplacé par OSE (saisie nominative : en-têtes de copies, notes de TD) et OSN (saisie anonyme : notes d'examen), incompatibles ; `habilitations.yaml` (droits, données sensibles, incompatibilités, OSE + SJ sous condition) ; É-02, É-03, É-05, É-06, É-08, É-09, É-10, É-11, É-13, É-17, É-20 ; diagrammes de cas d'utilisation et de séquence ; invariant 3 du guide.
- Pourquoi : la séparation en-têtes / notes décidée avec le chef de projet doit apparaître dans la matrice des habilitations et les cas d'utilisation, pas seulement dans une règle.
- Sections du dossier mises à jour : § 7, § 8, § 11, § 14.
- Décision : DA-19.

## 2026-12-02 — Cas d'utilisation en PlantUML (acteurs en bonhomme) ; enseignant en consultation seule
- Quoi : diagrammes 10 à 12 réécrits en PlantUML (notation UML des acteurs) ; l'enseignant n'a plus qu'un cas « Consulter les résultats et effectifs de ses matières » ; prise en charge de `.puml` par l'assemblage, l'export et la vérification.
- Pourquoi : remarques du chef de projet (notation des acteurs ; l'enseignant n'édite rien).
- Sections du dossier mises à jour : aucune (Livre 2 assemblé depuis `uml/`).

## 2026-12-02 — Modélisation UML et insertion des images (documentation)
- Quoi : `docs/conception/uml/` (17 diagrammes Mermaid : cas d'utilisation, classes, séquences, états, activités) assemblés en Livre 2 ; `docs/conception/images/` (maquettes d'écrans insérées automatiquement dans leur fiche, images citées en Markdown) ; `docs:verifier` contrôle les images citées et les titres des diagrammes, signale les écrans sans maquette ; `docs:dossier` passe `--resource-path` à pandoc.
- Pourquoi : le dossier de conception doit contenir l'UML et les maquettes produites au fil du projet, sans copier-coller dans le Word.
- Sections du dossier mises à jour : § 0 (fiche, plan en 14 livres).

## 2026-12-02 — Retour de la FSEG : options cochées (surlignées en vert) prises en compte (Q2, Q3, Q5, Q6, Q8, Q10, Q13, Q16 à Q21, H6)
- Quoi : RG-04, RG-05, RG-09, RG-11, RG-13, RG-17, RG-21, RG-22, RG-24 confirmées ; `saisieTdParEnseignant = false` (la CISI saisit les notes de TD) ; `deliberation.individuelles = false` (bornes collectives par matière).
- Pourquoi : la FSEG a répondu en coloriant en vert les options retenues ; la première lecture ne les avait pas vues.
- Sections du dossier mises à jour : § 14.

## 2026-12-02 — Retour de la FSEG au questionnaire de validation (Q4, Q8, Q9, Q10, Q11, Q14, Q19, H1, H3, H6, A1 à A5)
- Quoi : RG-06, RG-10, RG-17, RG-23, RG-23b, RG-31 révisées ; RG-42 (arriérés) et RG-43 (blocage des matricules) ; jeu de règles (`deliberation`, `mentionRattrapage`, `classement`, `arrieres`, `pvMatiereReprise = ANNEE_EN_COURS`) ; `Session.referenceElementsDeliberation`, `BlocageEtudiant`, `Etudiant.bloque`, `AffectationRole.valideDu/valideAu` ; F-69 ; É-06, É-07, É-15, É-17, É-18 ; exemples E28 à E30.
- Pourquoi : réponses de Mme NDJENG et de M. OBOUGOU ATANGANA (FSEG) du 02/12/2026 ; questions incomplètes relancées (QV/2026-01 v0.2).
- Sections du dossier mises à jour : § 0, § 14.

## 2026-12-02 — Affectation des enseignants ; en-tête traduit automatiquement (RG-40, RG-41, Q62, Q63)
- Quoi : `AffectationEnseignement` (rôles responsable, co-intervenant, chargé de TD ; datée ; validée) remplace `Matiere.enseignantId` ; F-67 ; É-19 (écran d'affectation), É-03, É-09 ; périmètre ENS tiré des affectations. En-tête « français · logo · anglais » (`disposition`, `logoCentreChemin`, `langueSaisie`, `origineTraductions`) ; glossaire `Traduction` ; F-68 ; service de traduction locale (LibreTranslate) ; É-21, É-03 ; tâches I1-05b, I1-06b.
- Pourquoi : précisions du chef de projet : une matière est affectée à un enseignant ; l'en-tête se paramètre dans une langue et la traduction s'affiche automatiquement.
- Sections du dossier mises à jour : § 4, § 5, § 10, § 14 ; parties API, éditions, exploitation.
- Décision : DA-17, DA-18.

## 2026-12-02 — Application bilingue français / anglais (I0-05, I0-07, Q59 à Q61)
- Quoi : interface, messages d'erreur et éditions bilingues ; sélecteur FR | EN dans l'en-tête ; enum `Langue`, `Utilisateur.langue`, `DocumentEdite.langue`, intitulés anglais facultatifs (`libelleEn`, `intituleEn`) sur Cycle, Niveau, Filiere, Specialite, Ue, Matiere ; routes `GET /moi` et `PATCH /moi/langue` ; invariant 15 du guide ; tâche I0-07.
- Pourquoi : exigence du chef de projet : l'application doit être bilingue et non en français seulement.
- Sections du dossier mises à jour : § 8, § 9, § 10, § 11, § 14 ; parties API et éditions.
- Décision : DA-16.

## 2026-12-02 — En-têtes de copies : non-autorisés et matricules inconnus enregistrés
- Quoi : RG-39 ; `Copie.inscriptionId` facultatif, `matriculeSaisi`, `rattachement`, `composeSansAutorisation`, `annulee` ; É-10 critères 3, 7, 8, 9 ; É-16 liste des en-têtes non rattachés.
- Pourquoi : précision du chef de projet : la note d'un étudiant non autorisé doit être enregistrée pour être publiée après régularisation ; un matricule inconnu est conservé dans une liste interne consultée lors des requêtes.
- Sections du dossier mises à jour : aucune (règle et fiches).

## 2026-12-02 — Charte tirée du logo ; en-têtes de copies
- Quoi : couleurs de l'interface tirées du logo de l'Université d'Ebolowa (`_gabarit-et-composants.md`, § 11) ; É-10 décrit la saisie des en-têtes détachés des feuilles de composition (anonymat + matricule, contrôle visuel du nom).
- Pourquoi : précisions du chef de projet.
- Sections du dossier mises à jour : § 11.

## 2026-12-02 — Écran des règles d'évaluation aligné sur la pondération par matière
- Quoi : É-04 ne porte plus de pondération globale examen / TD (elle est dans la maquette, É-03, RG-02).
- Pourquoi : cohérence avec RG-02 révisée.
- Sections du dossier mises à jour : aucune.

## 2026-12-02 — Documentation neutre vis-à-vis des outils
- Quoi : le guide de développement devient `GUIDE-DEVELOPPEMENT.md` ; le contrôle de fin de tâche devient `scripts/docs/controle-fin-de-tache.mjs` ; la section de maquettage ne nomme plus d'outil.
- Pourquoi : les documents du projet ne citent pas les outils utilisés par l'équipe.
- Sections du dossier mises à jour : § 0, § 11, § 14.

## 2026-12-01 — Frais de préinscription distincts des droits universitaires
- Quoi : RG-37 : le bordereau de 11 000 FCFA ne crée jamais de paiement de D.U ; suppression de `PieceDossier.paiementId` ; É-23 critère 7.
- Pourquoi : précision du chef de projet : à la préinscription, seuls les frais de préinscription sont payés.
- Sections du dossier mises à jour : aucune.

## 2026-12-01 — Verrouillage des matières acquises (constat C21)
- Quoi : RG-20 complétée : une matière acquise ne peut plus recevoir de note ; refus 422 MATIERE_ACQUISE à la saisie, exclusion par le moteur.
- Pourquoi : précision du chef de projet sur le constat C21 de l'état des lieux.
- Sections du dossier mises à jour : aucune (règle détaillée dans `regles-de-gestion.md`).

## 2026-12-01 — Pièces fournies par la FSEG : maquettes, PV, fiches de délibération, registre et reçu de préinscription
- Quoi : pondération par matière (%EE/%TD/%TPE, RG-02, RG-03 ; `Matiere.poidsEe/poidsTd/poidsTpe`) ; délibération par bandes sur la note d'examen et sur les crédits annuels (RG-13 ; `PorteeDecision` NOTE_EXAMEN et CREDITS_ANNUELS ; `DecisionJury.creditsAttribues`) ; tranches statistiques réelles (RG-28) ; liste des admis (RG-38) ; frais de préinscription de 11 000 FCFA (RG-37) ; import aligné sur le registre Excel de préinscription (É-05) ; 10 maquettes 2025-2026 extraites dans `docs/referentiel/` ; exemples E23 à E27 ; Q1, Q23 confirmées ; Q53 à Q57 ajoutées.
- Pourquoi : documents remis par la FSEG le 01/12/2026.
- Sections du dossier mises à jour : § 0, § 5, § 6, § 14, partie « Référentiel académique ».
- Décision : DA-15 (pondération lue dans la maquette, plus de pondération globale).

## 2026-12-01 — Reçu bancaire de préinscription (Q45 à Q48)
- Quoi : RG-37 ; champs du reçu dans `PieceDossier` ; liste de pièces par défaut et contrôle d'unicité dans É-23 ; questions Q35 à Q52 dans le README.
- Pourquoi : le reçu de paiement délivré par la banque fait partie des pièces exigées à la préinscription (précision de la FSEG).
- Sections du dossier mises à jour : § 0, § 5, § 14.

## 2026-12-01 — Suites de la visite du 27/11/2026 : règles précisées et préinscription (Q16 confirmée, Q22 à Q34)
- Quoi : préinscription intégrée (modèles `CampagnePreinscription`, `DossierPreinscription`, `PieceDossier`, `CompteurMatricule`, `CorrectionIdentite` ; RG-33 à RG-36 ; écrans É-23, É-24 ; F-63 à F-66) ; `Specialite` et formation par spécialité (RG-32) ; crédits par matière et validation par UE avec compensation (RG-05 révisée, RG-11 ajustée) ; mode de TD `CC_SEUL` (RG-01) ; codification littérale (RG-27) ; statistiques par tranches (RG-28) ; moratoire et rétention des résultats (`Moratoire`, `RetenueResultats`, RG-29, RG-30, É-25, F-61, F-62) ; double pointage avant levée d'anonymat (RG-31) ; exemples E18 à E22 ; invariants 13 et 14 ; tâches I1-07b, I1-07c, R-06, R-07.
- Pourquoi : notes prises sur place, captures de SYGETU, décision d'intégrer la préinscription ; rapport CENADI/DEL/FSEG/RAT/2026-01.
- Sections du dossier mises à jour : § 0, § 4, § 5, § 6, § 8, § 10, § 11, § 14.
- Décision : DA-12, DA-13, DA-14.

## 2026-11-23 — Redoublants, acquis et dettes ; profils non figés (Q16 à Q21, H7)
- Quoi : ajout de `Acquis` et `LigneProgramme`, statut `PASSAGE_CONDITIONNEL`, règles RG-19 à RG-26, écran É-22, fonctions F-58 à F-60, import `ACQUIS_HISTORIQUES`, documents LISTE_DETTES et PROGRAMME_ETUDIANT ; `AffectationRole.profil` devient un texte contrôlé par `habilitations.yaml`.
- Pourquoi : le questionnaire de validation ne couvrait pas les redoublants ni les matières non validées ; les profils sont des propositions que la FSEG peut compléter.
- Sections du dossier mises à jour : § 0, § 5, § 6, § 8, § 11, § 14.
- Décision : DA-09, DA-10, DA-11.

## 2026-11-18 — Création du dossier de conception (version 0.1)
- Quoi : architecture, modèle de données, moteur de calcul, cycle de session, API, sécurité, interfaces, qualité, exploitation.
- Sections du dossier mises à jour : toutes.
