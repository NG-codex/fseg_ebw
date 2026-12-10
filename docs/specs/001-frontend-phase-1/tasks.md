# Liste des tâches — Frontend de la phase 1

| Rubrique | Valeur |
|---|---|
| Spécification | `spec.md`, `ecrans/`, `editions/`, `contrats-api.md` |
| Plan | `plan.md` (arborescence, lots, barrières de qualité) |
| Statuts | « À faire », « En cours », « En revue », « Fait », « Bloqué (raison) » |
| Règle | une tâche n'est « Fait » que si sa colonne « Fait quand » est vraie, que les barrières de qualité de `plan.md` § 9 sont vertes et que l'étape du guide est à jour |
| Commits | `type(module): résumé`, par exemple `feat(web-e09): grille des notes de travaux dirigés` ; une demande de fusion par lot de tâches cohérent, fusion par écrasement (squash) |

Comment lire ce fichier : chaque écran a une plage de numéros fixée par sa fiche. Les tâches d'un écran suivent toujours les mêmes 14 étapes (schémas, serveur fictif, accès aux données, traductions, route, interface, actions, états, tests unitaires, tests fonctionnels, accessibilité, comparaison à la maquette, guide, clôture). Le détail coché sous une tâche reprend, élément par élément, ce que la fiche exige : chaque case est une vérification à faire avant de passer la tâche à « Fait ».

## Lot 0 — Socle (T001 à T099)

### Outillage (T001 à T009)

| Tâche | Intitulé | Fichiers | Dépend de | Fait quand | Statut |
|---|---|---|---|---|---|
| T001 | Créer le monorepo pnpm : `pnpm-workspace.yaml`, `package.json` racine, `apps/web`, `packages/contrats`, `.nvmrc` (Node 22), `.editorconfig` | racine | — | `pnpm install` réussit sur une machine propre | À faire |
| T002 | Créer l'application Vite + React + TypeScript strict dans `apps/web` | `apps/web/` | T001 | `pnpm --filter web dev` affiche une page vide | À faire |
| T003 | Installer Mantine (core, hooks, form, notifications, dates), TanStack Query, TanStack Table, react-i18next, Zod, la police Public Sans auto-hébergée | `apps/web/package.json` | T002 | construction réussie, aucun appel à un service externe | À faire |
| T004 | Configurer Prettier, ESLint (zéro avertissement, règles d'accessibilité JSX, interdiction du texte en dur et des couleurs hexadécimales hors de `theme.ts`) | racine | T002 | `pnpm format:verifier` et `pnpm lint` verts | À faire |
| T005 | Configurer Vitest (jsdom, Testing Library, couverture v8, seuils 70 % lignes et 60 % branches) | `apps/web/vitest.config.ts` | T002 | `pnpm test:unitaire` vert sur un test d'exemple | À faire |
| T006 | Configurer Playwright (`tests/fonctionnels/`, projets Chromium et Firefox, étiquettes `@fumee` et `@phase1`, une relance au plus, axe-core) | `playwright.config.ts` | T002 | `pnpm test:fonctionnel --grep @fumee` exécute un test d'exemple | À faire |
| T007 | Configurer dependency-cruiser (règles de `plan.md` § 9) et le script `deps:verifier` | `apps/web/.dependency-cruiser.cjs` | T002 | une importation interdite fait échouer le script | À faire |
| T008 | Créer les scripts racine attendus par l'intégration continue : `format:verifier`, `lint`, `typecheck`, `deps:verifier`, `i18n:verifier`, `test:unitaire`, `test:integration`, `test:fonctionnel`, `docs:verifier`, `build` ; mesure du lot initial inférieur à 350 Ko compressé | `package.json` | T004 à T007 | chaque script existe et passe | À faire |
| T009 | Créer `docs/guide-frontend/` avec la page d'accueil du guide et le gabarit d'une étape | `docs/guide-frontend/` | T001 | `pnpm docs:verifier` vert | À faire |

### Cadre commun (T010 à T049) — fiche `ecrans/CC-cadre-commun.md`

| Tâche | Intitulé | Fichiers | Dépend de | Fait quand | Statut |
|---|---|---|---|---|---|
| T010 | Thème Mantine `theme.ts` : jetons de couleur, police, rayons 8 et 6 pixels, grille de 8 pixels, tailles de titres (fiche CC § 3) | `apps/web/src/theme.ts` | T003 | jetons identiques à la table de la fiche | À faire |
| T011 | Fournisseurs de l'application : `MantineProvider`, `QueryClientProvider` (réglages de `plan.md` § 4), `I18nextProvider`, notifications | `apps/web/src/main.tsx` | T010 | l'application démarre avec les trois fournisseurs | À faire |
| T012 | Test unitaire comparant chaque jeton du thème à la table de la fiche | `apps/web/src/theme.test.ts` | T010 | vert | À faire |
| T013 | Règle ESLint interdisant les couleurs hexadécimales hors de `theme.ts` | configuration ESLint | T004, T010 | une couleur en dur fait échouer `pnpm lint` | À faire |
| T014 | Initialisation de react-i18next, espaces de noms, chargement de `fr.json` et `en.json` depuis `packages/contrats/i18n` | `apps/web/src/i18n.ts` | T011 | bascule de langue sans rechargement | À faire |
| T015 | Script `i18n:verifier` : clés identiques dans les deux langues, aucune chaîne en dur dans le JSX | `scripts/i18n-verifier.ts` | T014 | une clé manquante fait échouer le script | À faire |
| T016 | Formats `formats/` : note (virgule et deux décimales en français, point en anglais), montant (« 25 000 F »), date « JJ/MM/AAAA », heure « hh:mm », fuseau Africa/Douala, avec tests | `apps/web/src/formats/` | T014 | tests verts dans les deux langues | À faire |
| T017 | Routeur : table des routes de `plan.md` § 3, chargement paresseux, page « Introuvable », page « Accès refusé » | `apps/web/src/routeur.tsx` | T011 | chaque route charge son lot séparément | À faire |
| T018 | `useMoi`, `useDroit(fonction, niveau)`, `GardeRoute` | `apps/web/src/droits/` | T017, T052 | CA-CC-01 (partie unitaire) vert | À faire |
| T019 | `MenuLateral` conforme à V00 : ordre, libellés français et anglais, icônes, sous-rubriques, entrée active, filtrage par droits et par phase livrée | `components/MenuLateral/` | T018 | CA-CC-07 vert | À faire |
| T020 | `EnTete` : fil d'Ariane, sélecteur de contexte, bascule FR ou EN, menu du compte, déconnexion | `components/EnTete/` | T019 | conforme à la fiche CC § 1.2 | À faire |
| T021 | Gabarit `AppShell` (menu 240 pixels, en-tête 64 pixels, zone principale) | `components/` | T019, T020 | CA-CC-06 vert | À faire |
| T022 | `SelecteurContexte` état vide (V45 état 1) | `components/SelecteurContexte/` | T021 | conforme à la fiche CC § 2.1 | À faire |
| T023 | `SelecteurContexte` état rempli (V45 état 2), suggestions « Récents », écriture dans l'adresse et dans `localStorage` | idem | T022 | CA-CC-08 vert | À faire |
| T024 | `BadgeEtatSession` : neuf états, couleurs et libellés de la fiche | `components/BadgeEtatSession/` | T010 | instantané des neuf états | À faire |
| T025 | `BandeauContexte` | `components/BandeauContexte/` | T010 | conforme à la fiche CC § 4.2 | À faire |
| T026 | `GrilleSaisie` : structure, colonnes typées, virtualisation | `components/GrilleSaisie/` | T010 | 500 lignes défilent sans saccade | À faire |
| T027 | `GrilleSaisie` : comportements clavier G-01 à G-05 (Entrée, Tabulation, flèches, Échap, saisie directe) | idem | T026 | tests unitaires par comportement | À faire |
| T028 | `GrilleSaisie` : comportements G-06 à G-11 (contrôle des bornes, cellule en erreur, enregistrement à la sortie de cellule, file d'attente par ligne, indicateur « Enregistré à hh:mm », conservation hors ligne) | idem | T027 | tests unitaires par comportement | À faire |
| T029 | `TableauListe` : TanStack Table, tri, pagination de 50 lignes, état vide | `components/TableauListe/` | T010 | conforme à la fiche CC § 4.9 | À faire |
| T030 | `FenetreDetail` reflétée dans l'adresse (`?detail=`), fermeture par « Précédent » | `components/FenetreDetail/` | T017 | CA-CC-03 vert | À faire |
| T031 | `FenetreFormulaire` (tailles md, lg, plein écran), boutons de pied, garde de fermeture si saisie non enregistrée | `components/FenetreFormulaire/` | T030 | conforme à la fiche CC § 4.5 | À faire |
| T032 | `ConfirmationSensible` (V39) : titre, conséquences, mot exigé, motif, bouton rouge | `components/ConfirmationSensible/` | T031 | CA-CC-09 vert | À faire |
| T033 | `ChampMotif` (10 caractères au moins, compteur) | `components/ChampMotif/` | T010 | tests unitaires | À faire |
| T034 | `ActionDesactivee` (bouton désactivé avec infobulle de raison, accessible au clavier) | `components/ActionDesactivee/` | T010 | la raison est lue par un lecteur d'écran | À faire |
| T035 | `Bandeaux` des états V40 : chargement, vide, erreur, hors ligne, lecture seule, notifications de succès | `components/Bandeaux/` | T010 | instantanés des états | À faire |
| T036 | `Avancement` : suivi d'une tâche différée (`useTache`) | `components/Avancement/` | T054 | tests avec le serveur fictif | À faire |
| T037 | `AssistantImport` (composant de base réutilisé par É-05 et É-27) | `components/AssistantImport/` | T029 | conforme à la fiche CC § 4.10 | À faire |
| T038 | `BoutonEdition` : `POST /editions`, suivi, téléchargement, erreurs | `components/BoutonEdition/` | T036 | tests avec le serveur fictif | À faire |
| T039 | Traitement global des erreurs de `contrats-api.md` § 1.1 (401, 403, 404, 409, 422, réseau) | `apps/web/src/api/erreurs.ts` | T051 | CA-CC-04 et CA-CC-10 verts | À faire |
| T040 | Bascule de langue sans perte de saisie | `components/EnTete/` | T014, T020 | CA-CC-02 vert | À faire |
| T041 | Tests fonctionnels du cadre commun `@fumee` | `tests/fonctionnels/cadre-commun.spec.ts` | T021 à T040 | CA-CC-01, 02, 03, 05, 06, 10 verts | À faire |
| T042 | Analyse axe-core du gabarit | idem | T041 | CA-CC-05 vert | À faire |
| T043 | Étape du guide « Cadre commun » | `docs/guide-frontend/` | T042 | page à jour avec captures | À faire |
| T044 à T049 | Réservées | — | — | — | — |

### Contrats, accès aux données et serveur fictif (T050 à T099) — `contrats-api.md`

| Tâche | Intitulé | Fichiers | Dépend de | Fait quand | Statut |
|---|---|---|---|---|---|
| T050 | Paquet `packages/contrats` : construction, exports, tests | `packages/contrats/` | T001 | importable depuis `apps/web` | À faire |
| T051 | Client `api/client.ts` : préfixe, cookie, `Accept-Language`, analyse de `ErreurApi`, validation Zod des réponses | `apps/web/src/api/` | T050 | tests unitaires | À faire |
| T052 | Schémas communs : `ErreurApi`, `Page`, `Tache`, `Moi`, `EtatSession`, `Session`, `TypeDocument`, `Edition` | `packages/contrats/src/` | T050 | tests de schéma | À faire |
| T053 | Fabrique de clés `api/cles.ts` (toutes les clés de `contrats-api.md` § 2) | `apps/web/src/api/cles.ts` | T051 | une clé par ressource, aucune en dur ailleurs | À faire |
| T054 | Crochet `useTache` (interrogation toutes les 2 secondes, invalidation de la clé cible) | `apps/web/src/api/taches.ts` | T053 | tests | À faire |
| T055 | Serveur fictif : `setupWorker` (mode démonstration `VITE_SERVEUR_FICTIF=1`) et `setupServer` (Vitest) | `apps/web/src/mocks/` | T051 | les deux modes démarrent | À faire |
| T056 | Jeu de données fictif de l'année 2026-2027 (graine fixe, 60 étudiants fictifs, 3 formations, maquette de la fiche G1) | `apps/web/src/mocks/donnees/` | T055 | aucune donnée réelle ; revue faite | À faire |
| T057 | Comptes de démonstration, un par profil, et sélection de l'état de la session par `?etat=` | idem | T056 | chaque profil se connecte en mode démonstration | À faire |
| T058 | Gestionnaires d'authentification et `GET /moi` | `mocks/handlers/auth.ts` | T057 | tests | À faire |
| T059 | Test « chaque route de `contrats-api.md` a un gestionnaire » | `mocks/couverture.test.ts` | T058 | vert à la fin du lot 4 | À faire |
| T060 | PDF d'exemple par type de document de la phase 1, produits à partir des maquettes | `mocks/donnees/editions/` | T056 | un PDF par type | À faire |
| T061 | Envoyer à l'équipe serveur la liste des routes proposées (`contrats-api.md` § 4) et consigner les réponses | `docs/specs/` | — | réponses consignées dans `contrats-api.md` | À faire |
| T062 à T099 | Réservées (schémas et gestionnaires communs découverts pendant la réalisation) | — | — | — | — |

# Écrans de la phase 1

## É-01 — Connexion (T100 à T119)

Fiche : `ecrans/E01-connexion.md`. Dépendances : socle T001 à T099.

| Tâche | Intitulé | Fichiers | Dépend de | Fait quand | Statut |
|---|---|---|---|---|---|
| T100 | Schémas Zod des échanges de l'écran dans `packages/contrats` (formes de `contrats-api.md` et de la fiche), avec tests de schéma | `packages/contrats/src/` | T099 | revue faite, barrières de qualité vertes | À faire |
| T101 | Gestionnaires du serveur fictif et données fictives de l'écran, y compris les erreurs prévues par la fiche | `apps/web/src/mocks/handlers/` | T100 | revue faite, barrières de qualité vertes | À faire |
| T102 | Crochets d'accès aux données (lectures, écritures, clés, invalidations de `contrats-api.md`) | `apps/web/src/api/` | T101 | revue faite, barrières de qualité vertes | À faire |
| T103 | Clés de traduction françaises et anglaises de tous les textes de la fiche | `packages/contrats/i18n/` | T102 | revue faite, barrières de qualité vertes | À faire |
| T104 | Route, garde de droits, chargement paresseux et squelette de page | `apps/web/src/routeur.tsx`, `apps/web/src/ecrans/E01-connexion/Page.tsx` | T103 | revue faite, barrières de qualité vertes | À faire |
| T105 | Interface fidèle à la maquette, zone par zone | `apps/web/src/ecrans/E01-connexion/` | T104 | chaque zone listée est présente avec ses textes exacts | À faire |
| T106 | Actions, conditions, raisons de désactivation et appels | idem | T104 | chaque action listée fonctionne avec le serveur fictif | À faire |
| T107 | États de la page : chargement, vide, erreur, lecture seule, hors ligne (bandeaux du cadre commun) | idem | T106 | revue faite, barrières de qualité vertes | À faire |
| T108 | Tests unitaires et d'intégration des critères d'acceptation | `apps/web/src/ecrans/E01-connexion/*.test.tsx` | T106 | tous les critères listés sont verts | À faire |
| T109 | Tests fonctionnels Playwright des critères d'acceptation (étiquette `@phase1`, `@fumee` si indiqué) | `tests/fonctionnels/e01-connexion.spec.ts` | T107 | tous les critères listés sont verts sur la pile complète | À faire |
| T110 | Analyse d'accessibilité axe-core de l'écran (zéro violation grave ou critique) et parcours complet au clavier | idem | T109 | revue faite, barrières de qualité vertes | À faire |
| T111 | Capture d'écran comparée à la maquette (relecture visuelle, écarts notés dans la fiche) | `docs/guide-frontend/captures/` | T110 | revue faite, barrières de qualité vertes | À faire |
| T112 | Étape du guide pas à pas mise à jour : ce qui a été fait, comment le vérifier, écarts | `docs/guide-frontend/` | T111 | revue faite, barrières de qualité vertes | À faire |
| T113 | Mise à jour de `tasks.md` (statut) et des questions ouvertes de la fiche ; demande de fusion | `docs/specs/` | T112 | revue faite, barrières de qualité vertes | À faire |
| T114 à T119 | Réservées aux tâches découvertes pendant la réalisation (à numéroter dans l'ordre) | — | — | — | — |

**Détail de T105**

- [ ] 2.1 Panneau gauche (environ 45 % de la largeur) — zone 1 : Bloc d'identité en haut à gauche — Logo de la Faculté sur pastille blanche ronde (120 pixels de rendu maximal, ici réduit …
- [ ] 2.1 Panneau gauche (environ 45 % de la largeur) — zone 2 : Badge — « Année académique 2026-2027 » (contour or, texte blanc)
- [ ] 2.1 Panneau gauche (environ 45 % de la largeur) — zone 3 : Titre — « Faculté des Sciences Économiques et de Gestion » (36 pixels, blanc, gras)
- [ ] 2.1 Panneau gauche (environ 45 % de la largeur) — zone 4 : Phrase de présentation — « Plateforme de gestion académique, des examens, des délibérations et des éditions …
- [ ] 2.1 Panneau gauche (environ 45 % de la largeur) — zone 5 : Encart translucide de trois rubriques — icône toque + « Scolarité & maquettes LMD » / « Suivi des inscriptions, autorisations à …
- [ ] 2.1 Panneau gauche (environ 45 % de la largeur) — zone 6 : Pied, filet fin au-dessus — à gauche « Service des Examens • FSEG », à droite « BP 755 Ebolowa »
- [ ] 2.2 Partie droite — zone 1 : Sélecteur en haut à droite — « FR \| EN », langue active soulignée
- [ ] 2.2 Partie droite — zone 2 : Carte de connexion centrée verticalement — Largeur 420 pixels ; fond blanc à environ 15 % d'opacité avec flou d'arrière-plan …
- [ ] 2.2 Partie droite — zone 3 : Pied centré en bas — « Université d'Ebolowa – Faculté des Sciences Économiques et de Gestion »
- [ ] 3. Interface `/mot-de-passe` (maquette V02, reproduite à l'identique) — zone 1 : En haut à droite — Sélecteur « FR \| EN »
- [ ] 3. Interface `/mot-de-passe` (maquette V02, reproduite à l'identique) — zone 2 : Ligne de logos — logo de l'université à gauche, logo de l'application (pictogramme bleu) à droite, tous …
- [ ] 3. Interface `/mot-de-passe` (maquette V02, reproduite à l'identique) — zone 3 : Titre — « Choisissez votre mot de passe » (vert forêt, gras)
- [ ] 3. Interface `/mot-de-passe` (maquette V02, reproduite à l'identique) — zone 4 : Sous-titre — « Pour votre première connexion, vous devez choisir un nouveau mot de passe. » ; après …
- [ ] 3. Interface `/mot-de-passe` (maquette V02, reproduite à l'identique) — zone 5 : Champ — « Nouveau mot de passe », bouton œil
- [ ] 3. Interface `/mot-de-passe` (maquette V02, reproduite à l'identique) — zone 6 : Champ — « Confirmation », bouton œil
- [ ] 3. Interface `/mot-de-passe` (maquette V02, reproduite à l'identique) — zone 7 : Liste de contrôle (fond gris clair) — quatre lignes avec pastille verte cochée quand la règle est remplie, grise sinon : « Au …
- [ ] 3. Interface `/mot-de-passe` (maquette V02, reproduite à l'identique) — zone 8 : Bouton — « Enregistrer » pleine largeur, vert forêt, désactivé tant qu'une règle n'est pas remplie
- [ ] 3. Interface `/mot-de-passe` (maquette V02, reproduite à l'identique) — zone 9 : Pied — filet puis « Université d'Ebolowa – Faculté des Sciences Économiques et de Gestion »

**Détail de T106**

- [ ] Se connecter
- [ ] Mot de passe oublié ?
- [ ] Afficher ou masquer
- [ ] Changer de langue

**Détail de T108**

- [ ] CA-E01-02 — Mauvais mot de passe → message générique (Unitaire + fonctionnel) — test « É-01 critère 2 — message générique »
- [ ] CA-E01-03 — 5e échec → blocage 15 minutes (Unitaire) — test « É-01 critère 3 — compte bloqué »
- [ ] CA-E01-05 — Mot de passe jamais renvoyé ni journalisé (Unitaire) — test « É-01 critère 5 — mot de passe non conservé »
- [ ] CA-E01-08 — Conformité à V02 (Unitaire) — test « É-01 critère 8 — règles du mot de passe »
- [ ] CA-E01-10 — Redirection sûre (Unitaire) — test « É-01 critère 10 — retour interne seulement »

**Détail de T109**

- [ ] CA-E01-01 — Identifiants valides → tableau de bord (Fonctionnel `@fumee @phase1`) — test « É-01 critère 1 — connexion réussie »
- [ ] CA-E01-02 — Mauvais mot de passe → message générique (Unitaire + fonctionnel) — test « É-01 critère 2 — message générique »
- [ ] CA-E01-04 — Première connexion → changement imposé (Fonctionnel) — test « É-01 critère 4 — changement imposé »
- [ ] CA-E01-06 — FR \| EN avant connexion ; langue du compte après (Fonctionnel) — test « É-01 critère 6 — langue »
- [ ] CA-E01-07 — Conformité à V01 (Fonctionnel (comparaison visuelle)) — test « É-01 critère 7 — conformité maquette V01 »
- [ ] CA-E01-09 — Contraste (Fonctionnel) — test « É-01 critère 9 — contraste de la carte »

## É-02 — Tableau de bord (T120 à T134)

Fiche : `ecrans/E02-tableau-de-bord.md`. Dépendances : socle T001 à T099.

| Tâche | Intitulé | Fichiers | Dépend de | Fait quand | Statut |
|---|---|---|---|---|---|
| T120 | Schémas Zod des échanges de l'écran dans `packages/contrats` (formes de `contrats-api.md` et de la fiche), avec tests de schéma | `packages/contrats/src/` | T099 | revue faite, barrières de qualité vertes | À faire |
| T121 | Gestionnaires du serveur fictif et données fictives de l'écran, y compris les erreurs prévues par la fiche | `apps/web/src/mocks/handlers/` | T120 | revue faite, barrières de qualité vertes | À faire |
| T122 | Crochets d'accès aux données (lectures, écritures, clés, invalidations de `contrats-api.md`) | `apps/web/src/api/` | T121 | revue faite, barrières de qualité vertes | À faire |
| T123 | Clés de traduction françaises et anglaises de tous les textes de la fiche | `packages/contrats/i18n/` | T122 | revue faite, barrières de qualité vertes | À faire |
| T124 | Route, garde de droits, chargement paresseux et squelette de page | `apps/web/src/routeur.tsx`, `apps/web/src/ecrans/E02-tableau-de-bord/Page.tsx` | T123 | revue faite, barrières de qualité vertes | À faire |
| T125 | Interface fidèle à la maquette, zone par zone | `apps/web/src/ecrans/E02-tableau-de-bord/` | T124 | chaque zone listée est présente avec ses textes exacts | À faire |
| T126 | Actions, conditions, raisons de désactivation et appels | idem | T124 | chaque action listée fonctionne avec le serveur fictif | À faire |
| T127 | États de la page : chargement, vide, erreur, lecture seule, hors ligne (bandeaux du cadre commun) | idem | T126 | revue faite, barrières de qualité vertes | À faire |
| T128 | Tests unitaires et d'intégration des critères d'acceptation | `apps/web/src/ecrans/E02-tableau-de-bord/*.test.tsx` | T126 | tous les critères listés sont verts | À faire |
| T129 | Tests fonctionnels Playwright des critères d'acceptation (étiquette `@phase1`, `@fumee` si indiqué) | `tests/fonctionnels/e02-tableau-de-bord.spec.ts` | T127 | tous les critères listés sont verts sur la pile complète | À faire |
| T130 | Analyse d'accessibilité axe-core de l'écran (zéro violation grave ou critique) et parcours complet au clavier | idem | T129 | revue faite, barrières de qualité vertes | À faire |
| T131 | Capture d'écran comparée à la maquette (relecture visuelle, écarts notés dans la fiche) | `docs/guide-frontend/captures/` | T130 | revue faite, barrières de qualité vertes | À faire |
| T132 | Étape du guide pas à pas mise à jour : ce qui a été fait, comment le vérifier, écarts | `docs/guide-frontend/` | T131 | revue faite, barrières de qualité vertes | À faire |
| T133 | Mise à jour de `tasks.md` (statut) et des questions ouvertes de la fiche ; demande de fusion | `docs/specs/` | T132 | revue faite, barrières de qualité vertes | À faire |
| T134 | Réservées aux tâches découvertes pendant la réalisation (à numéroter dans l'ordre) | — | — | — | — |

**Détail de T125**

- [ ] 2. Interface (maquettes V03 et V41) — zone 1 : Fil d'Ariane — « Accueil / Tableau de bord » (anglais « Home / Dashboard »)
- [ ] 2. Interface (maquettes V03 et V41) — zone 2 : Ligne de titre — À gauche, `h1` « Tableau de bord ». À droite, texte secondaire : en français « Bonjour …
- [ ] 2. Interface (maquettes V03 et V41) — zone 3 : Sous-titre — « À faire » (« To do »), 18 pixels, gras
- [ ] 2. Interface (maquettes V03 et V41) — zone 4 : Rangée de cartes « À faire » — Jusqu'à 4 cartes par ligne, largeur égale, retour à la ligne au-delà. Chaque carte : …
- [ ] 2. Interface (maquettes V03 et V41) — zone 5 : En-tête de section — À gauche « Sessions 2026-2027 » (18 pixels, gras). À droite trois boutons : « Imprimer » …
- [ ] 2. Interface (maquettes V03 et V41) — zone 6 : Tableau des sessions — Colonnes : Semestre (gras), Type (« Session normale », « Rattrapage »), État …

**Détail de T126**

- [ ] Cliquer une carte
- [ ] Imprimer
- [ ] Exporter Excel
- [ ] Lancer le calcul
- [ ] Ouvrir / Consulter

**Détail de T128**

- [ ] CA-E02-01 — Un utilisateur ne voit que les cartes de ses profils (Unitaire (rendu de la réponse) + fonctionnel par profil) — test « É-02 critère 1 — cartes du profil »
- [ ] CA-E02-02 — Chaque compteur est celui du serveur (Unitaire) — test « É-02 critère 2 — compteurs du serveur »
- [ ] CA-E02-03 — Carte à 0 non affichée ; sans carte « Rien en attente pour vous. » (Unitaire) — test « É-02 critère 3 — carte vide »
- [ ] CA-E02-06 — « Lancer le calcul » absent sans F-27 E (Unitaire) — test « É-02 critère 6 — bouton de calcul selon le droit »
- [ ] CA-E02-07 — Une carte d'un code inconnu s'affiche sous forme générique (Unitaire) — test « É-02 critère 7 — carte inconnue »

**Détail de T129**

- [ ] CA-E02-01 — Un utilisateur ne voit que les cartes de ses profils (Unitaire (rendu de la réponse) + fonctionnel par profil) — test « É-02 critère 1 — cartes du profil »
- [ ] CA-E02-04 — Chargement inférieur à 2 secondes sur le jeu de démonstration (Fonctionnel) — test « É-02 critère 4 — temps de chargement »
- [ ] CA-E02-05 — Conformité aux maquettes V03 et V41 (ordre, libellés français et anglais, boutons de section) (Fonctionnel (comparaison visuelle)) — test « É-02 critère 5 — maquettes V03 et V41 »

## É-03 — Années et maquettes pédagogiques (T140 à T179)

Fiche : `ecrans/E03-maquette-annee.md`. Dépendances : socle T001 à T099.

| Tâche | Intitulé | Fichiers | Dépend de | Fait quand | Statut |
|---|---|---|---|---|---|
| T140 | Schémas Zod des échanges de l'écran dans `packages/contrats` (formes de `contrats-api.md` et de la fiche), avec tests de schéma | `packages/contrats/src/` | T099 | revue faite, barrières de qualité vertes | À faire |
| T141 | Gestionnaires du serveur fictif et données fictives de l'écran, y compris les erreurs prévues par la fiche | `apps/web/src/mocks/handlers/` | T140 | revue faite, barrières de qualité vertes | À faire |
| T142 | Crochets d'accès aux données (lectures, écritures, clés, invalidations de `contrats-api.md`) | `apps/web/src/api/` | T141 | revue faite, barrières de qualité vertes | À faire |
| T143 | Clés de traduction françaises et anglaises de tous les textes de la fiche | `packages/contrats/i18n/` | T142 | revue faite, barrières de qualité vertes | À faire |
| T144 | Route, garde de droits, chargement paresseux et squelette de page | `apps/web/src/routeur.tsx`, `apps/web/src/ecrans/E03-maquette-annee/Page.tsx` | T143 | revue faite, barrières de qualité vertes | À faire |
| T145 | Interface fidèle à la maquette, zone par zone | `apps/web/src/ecrans/E03-maquette-annee/` | T144 | chaque zone listée est présente avec ses textes exacts | À faire |
| T146 | Actions, conditions, raisons de désactivation et appels | idem | T144 | chaque action listée fonctionne avec le serveur fictif | À faire |
| T147 | États de la page : chargement, vide, erreur, lecture seule, hors ligne (bandeaux du cadre commun) | idem | T146 | revue faite, barrières de qualité vertes | À faire |
| T148 | Tests unitaires et d'intégration des critères d'acceptation | `apps/web/src/ecrans/E03-maquette-annee/*.test.tsx` | T146 | tous les critères listés sont verts | À faire |
| T149 | Tests fonctionnels Playwright des critères d'acceptation (étiquette `@phase1`, `@fumee` si indiqué) | `tests/fonctionnels/e03-maquette-annee.spec.ts` | T147 | tous les critères listés sont verts sur la pile complète | À faire |
| T150 | Analyse d'accessibilité axe-core de l'écran (zéro violation grave ou critique) et parcours complet au clavier | idem | T149 | revue faite, barrières de qualité vertes | À faire |
| T151 | Capture d'écran comparée à la maquette (relecture visuelle, écarts notés dans la fiche) | `docs/guide-frontend/captures/` | T150 | revue faite, barrières de qualité vertes | À faire |
| T152 | Étape du guide pas à pas mise à jour : ce qui a été fait, comment le vérifier, écarts | `docs/guide-frontend/` | T151 | revue faite, barrières de qualité vertes | À faire |
| T153 | Mise à jour de `tasks.md` (statut) et des questions ouvertes de la fiche ; demande de fusion | `docs/specs/` | T152 | revue faite, barrières de qualité vertes | À faire |
| T154 à T179 | Réservées aux tâches découvertes pendant la réalisation (à numéroter dans l'ordre) | — | — | — | — |

**Détail de T145**

- [ ] 2. Vue « Années académiques » — `/parametrage/annees` (maquette V06) — zone 1 : Fil d'Ariane — « Accueil › Paramétrage › Années académiques »
- [ ] 2. Vue « Années académiques » — `/parametrage/annees` (maquette V06) — zone 2 : Titre et bouton — `h1` « Années académiques » ; à droite bouton plein « + Nouvelle année » (F-01 E)
- [ ] 2. Vue « Années académiques » — `/parametrage/annees` (maquette V06) — zone 3 : Carte « Exercices académiques » — en-tête : « Exercices académiques » + compteur gris « 3 années enregistrées » ; à droite …
- [ ] 2. Vue « Années académiques » — `/parametrage/annees` (maquette V06) — zone 4 : Tableau — colonnes : Année (gras, chiffres tabulaires), Date de début, Date de fin, Statut (badge), …
- [ ] 2. Vue « Années académiques » — `/parametrage/annees` (maquette V06) — zone 5 : Pied de carte — icône bouclier + « Les actions « Valider l'ouverture » et « Clôturer l'année » sont …
- [ ] 3.1 En-tête — zone 1 : Fil d'Ariane — « Accueil / Paramétrage / Maquettes pédagogiques 2026-2027 »
- [ ] 3.1 En-tête — zone 2 : Titre — `h1` « Maquettes pédagogiques 2026-2027 »
- [ ] 3.1 En-tête — zone 3 : Boutons à droite — « Importer une maquette » (contour, icône fichier ; F-06 E ; ouvre l'assistant d'import …
- [ ] 3.1 En-tête — zone 4 : Badge d'année — si l'année est « En préparation » : badge « En attente de validation » à côté du titre
- [ ] 3.3 Partie droite — zone 1 : Carte d'en-tête de la formation — surtitre « MAQUETTE PÉDAGOGIQUE OFFICIELLE · 2026-2027 » (petites capitales, gris) ; …
- [ ] 3.3 Partie droite — zone 2 : Onglets de semestre — « Semestre 5 » et « Semestre 6 » pour la Licence 3 (numérotation du semestre dans le …
- [ ] 3.3 Partie droite — zone 3 : Une carte par unité d'enseignement — en-tête : « ECO315 – Techniques quantitatives II – 6 crédits – Semestre 5 » ; badge de …
- [ ] 3.3 Partie droite — zone 4 : Pied — carte : « Total annuel de la maquette Licence 3 – AED (Semestres 5 et 6) » à gauche, « 60 …
- [ ] 3.4 Fenêtre « Matière » (maquette V08, `FenetreFormulaire` lg, `?matiere=nouveau&ue=<id>` ou `?matiere=<id>&modifier=1`) — zone 1 : Titre — icône livre + « Matière » ; croix
- [ ] 3.4 Fenêtre « Matière » (maquette V08, `FenetreFormulaire` lg, `?matiere=nouveau&ue=<id>` ou `?matiere=<id>&modifier=1`) — zone 2 : Encart gris « UE de rattachement » (lecture) — « APE1402 – Analyse des politiques économiques » ; dessous trois champs grisés : « …
- [ ] 3.4 Fenêtre « Matière » (maquette V08, `FenetreFormulaire` lg, `?matiere=nouveau&ue=<id>` ou `?matiere=<id>&modifier=1`) — zone 3 : Ligne — « Code » (« POE1401 »), « Intitulé » (« Analyse économique I »), « Crédits » (« 6 »)
- [ ] 3.4 Fenêtre « Matière » (maquette V08, `FenetreFormulaire` lg, `?matiere=nouveau&ue=<id>` ou `?matiere=<id>&modifier=1`) — zone 4 : Ligne — « Intitulé anglais » (« Economic Analysis I »)
- [ ] 3.4 Fenêtre « Matière » (maquette V08, `FenetreFormulaire` lg, `?matiere=nouveau&ue=<id>` ou `?matiere=<id>&modifier=1`) — zone 5 : Ligne — « % EE » (70), « % TD » (30), « % TPE » (0), « Total » (lecture, fond vert pâle « 100 % » …
- [ ] 3.4 Fenêtre « Matière » (maquette V08, `FenetreFormulaire` lg, `?matiere=nouveau&ue=<id>` ou `?matiere=<id>&modifier=1`) — zone 6 : Groupe « Mode de TD » — deux cartes radio côte à côte : « Présence + contrôle continu » (par défaut), « Contrôle …
- [ ] 3.4 Fenêtre « Matière » (maquette V08, `FenetreFormulaire` lg, `?matiere=nouveau&ue=<id>` ou `?matiere=<id>&modifier=1`) — zone 7 : Encart d'information — icône i + « Une matière à 100 % EE n'a pas de note de TD. Les enseignants s'affectent …
- [ ] 3.4 Fenêtre « Matière » (maquette V08, `FenetreFormulaire` lg, `?matiere=nouveau&ue=<id>` ou `?matiere=<id>&modifier=1`) — zone 8 : Pied — « Annuler », « Enregistrer » (plein)

**Détail de T148**

- [ ] CA-E03-03 — Code en double refusé avec message (Unitaire) — test « É-03 critère 3 — code en double »
- [ ] CA-E03-04 — Profil enseignant : lecture seule, aucun bouton d'écriture (Unitaire) — test « É-03 critère 4 — lecture seule »
- [ ] CA-E03-06 — Écart de crédits : message bloquant à la validation (Unitaire + fonctionnel) — test « É-03 critère 6 — cohérence des crédits »
- [ ] CA-E03-07 — Unité sans matière refusée (Unitaire) — test « É-03 critère 7 — unité sans matière »
- [ ] CA-E03-08 — Licence 3 avec deux spécialités : deux formations distinctes dans l'arbre (Unitaire) — test « É-03 critère 8 — formations par spécialité »
- [ ] CA-E03-10 — Somme des pourcentages différente de 100 : message sous « Total », pas d'envoi (Unitaire) — test « É-03 critère 10 — pondérations »
- [ ] CA-E03-13 — Matière avec notes : pondérations désactivées avec la raison (Unitaire) — test « É-03 critère 13 — matière avec notes »
- [ ] CA-E03-14 — Statuts d'année et actions selon V06 ; « Valider l'ouverture » seulement pour le responsable de la … (Unitaire) — test « É-03 critère 14 — actions sur les années »

**Détail de T149**

- [ ] CA-E03-01 — Licence 1 Tronc commun 2026-2027, 2 unités au semestre 1 et 3 matières chacune : affichage conforme (Fonctionnel `@phase1`) — test « É-03 critère 1 — saisie d'une maquette de Licence 1 »
- [ ] CA-E03-06 — Écart de crédits : message bloquant à la validation (Unitaire + fonctionnel) — test « É-03 critère 6 — cohérence des crédits »
- [ ] CA-E03-09 — Import des 10 maquettes 2025-2026 : 60 crédits par formation ; TDV3412 signalée (5 déclarés, 7 dans … (Fonctionnel) — test « É-03 critère 9 — import des maquettes »
- [ ] CA-E03-12 — Conformité à V06, V07, V08 (Fonctionnel (comparaison visuelle)) — test « É-03 critère 12 — maquettes V06 V07 V08 »

## É-04 — Règles d'évaluation (T180 à T204)

Fiche : `ecrans/E04-regles-evaluation.md`. Dépendances : socle T001 à T099.

| Tâche | Intitulé | Fichiers | Dépend de | Fait quand | Statut |
|---|---|---|---|---|---|
| T180 | Schémas Zod des échanges de l'écran dans `packages/contrats` (formes de `contrats-api.md` et de la fiche), avec tests de schéma | `packages/contrats/src/` | T099 | revue faite, barrières de qualité vertes | À faire |
| T181 | Gestionnaires du serveur fictif et données fictives de l'écran, y compris les erreurs prévues par la fiche | `apps/web/src/mocks/handlers/` | T180 | revue faite, barrières de qualité vertes | À faire |
| T182 | Crochets d'accès aux données (lectures, écritures, clés, invalidations de `contrats-api.md`) | `apps/web/src/api/` | T181 | revue faite, barrières de qualité vertes | À faire |
| T183 | Clés de traduction françaises et anglaises de tous les textes de la fiche | `packages/contrats/i18n/` | T182 | revue faite, barrières de qualité vertes | À faire |
| T184 | Route, garde de droits, chargement paresseux et squelette de page | `apps/web/src/routeur.tsx`, `apps/web/src/ecrans/E04-regles-evaluation/Page.tsx` | T183 | revue faite, barrières de qualité vertes | À faire |
| T185 | Interface fidèle à la maquette, zone par zone | `apps/web/src/ecrans/E04-regles-evaluation/` | T184 | chaque zone listée est présente avec ses textes exacts | À faire |
| T186 | Actions, conditions, raisons de désactivation et appels | idem | T184 | chaque action listée fonctionne avec le serveur fictif | À faire |
| T187 | États de la page : chargement, vide, erreur, lecture seule, hors ligne (bandeaux du cadre commun) | idem | T186 | revue faite, barrières de qualité vertes | À faire |
| T188 | Tests unitaires et d'intégration des critères d'acceptation | `apps/web/src/ecrans/E04-regles-evaluation/*.test.tsx` | T186 | tous les critères listés sont verts | À faire |
| T189 | Tests fonctionnels Playwright des critères d'acceptation (étiquette `@phase1`, `@fumee` si indiqué) | `tests/fonctionnels/e04-regles-evaluation.spec.ts` | T187 | tous les critères listés sont verts sur la pile complète | À faire |
| T190 | Analyse d'accessibilité axe-core de l'écran (zéro violation grave ou critique) et parcours complet au clavier | idem | T189 | revue faite, barrières de qualité vertes | À faire |
| T191 | Capture d'écran comparée à la maquette (relecture visuelle, écarts notés dans la fiche) | `docs/guide-frontend/captures/` | T190 | revue faite, barrières de qualité vertes | À faire |
| T192 | Étape du guide pas à pas mise à jour : ce qui a été fait, comment le vérifier, écarts | `docs/guide-frontend/` | T191 | revue faite, barrières de qualité vertes | À faire |
| T193 | Mise à jour de `tasks.md` (statut) et des questions ouvertes de la fiche ; demande de fusion | `docs/specs/` | T192 | revue faite, barrières de qualité vertes | À faire |
| T194 à T204 | Réservées aux tâches découvertes pendant la réalisation (à numéroter dans l'ordre) | — | — | — | — |

**Détail de T185**

- [ ] 2.1 En-tête — zone 1 : Fil d'Ariane — « Accueil / Paramétrage / Règles d'évaluation 2026-2027 »
- [ ] 2.1 En-tête — zone 2 : Titre — « Règles d'évaluation 2026-2027 » + badge de statut à droite du titre : « Brouillon » …
- [ ] 2.1 En-tête — zone 3 : Boutons à droite — « Enregistrer le brouillon » (contour ; gestionnaire de scolarité) ; « Soumettre pour …
- [ ] 2.2 Sections du formulaire (cartes repliables, chevron à gauche, résumé à droite de l'en-tête) — zone 1 : Notes de TD — « Présence /8 · CC /12 »
- [ ] 2.2 Sections du formulaire (cartes repliables, chevron à gauche, résumé à droite de l'en-tête) — zone 2 : Arrondi — « 2 décimales »
- [ ] 2.2 Sections du formulaire (cartes repliables, chevron à gauche, résumé à droite de l'en-tête) — zone 3 : Seuils de validation — —
- [ ] 2.2 Sections du formulaire (cartes repliables, chevron à gauche, résumé à droite de l'en-tête) — zone 4 : Absence — —
- [ ] 2.2 Sections du formulaire (cartes repliables, chevron à gauche, résumé à droite de l'en-tête) — zone 5 : Rattrapage — —
- [ ] 2.2 Sections du formulaire (cartes repliables, chevron à gauche, résumé à droite de l'en-tête) — zone 6 : Droits universitaires — « 25 000 FCFA / 50 000 FCFA »
- [ ] 2.2 Sections du formulaire (cartes repliables, chevron à gauche, résumé à droite de l'en-tête) — zone 7 : Barème des lettres — « 6 tranches (A à F) »
- [ ] 2.2 Sections du formulaire (cartes repliables, chevron à gauche, résumé à droite de l'en-tête) — zone 8 : Tranches statistiques — « [0–5[, [5–8[, [8–10[, [10–12[, [12–14[, [14–16[, [16–20] »
- [ ] 2.2 Sections du formulaire (cartes repliables, chevron à gauche, résumé à droite de l'en-tête) — zone 9 : Délai des requêtes — « 7 jours ouvrables »
- [ ] 2.3 Colonne droite — « Tester une règle » — zone 1 : En-tête — « Tester une règle » + badge contour « Simulateur »
- [ ] 2.3 Colonne droite — « Tester une règle » — zone 2 : Champ — « Matière » : liste avec recherche, option « ECO3155 – Recherche opérationnelle (70 % EE …
- [ ] 2.3 Colonne droite — « Tester une règle » — zone 3 : Champs — « Note TD (/20) » et « Examen (/20) » ; pour une matière en mode « Présence + contrôle …
- [ ] 2.3 Colonne droite — « Tester une règle » — zone 4 : Résultat — encart vert pâle : à gauche « Note finale » et « 11,75 / 20 » (24 pixels, gras) ; à …

**Détail de T186**

- [ ] Enregistrer le brouillon
- [ ] Soumettre pour validation
- [ ] Valider
- [ ] Tester

**Détail de T188**

- [ ] CA-E04-01 — Seuil hors de [0 ; 20] : « Le seuil doit être compris entre 0 et 20. » (Unitaire) — test « É-04 critère 1 — borne des seuils »
- [ ] CA-E04-02 — Tester : travaux dirigés 6/8 et 9/12, examen 10 → « 11,50 » et « Validé » (Unitaire (réponse simulée) + fonctionnel sur le vrai serveur) — test « É-04 critère 2 — simulateur »
- [ ] CA-E04-03 — Valider une nouvelle version alors que des notes existent : confirmation affichée, ancienne version … (Unitaire) — test « É-04 critère 3 — nouvelle version »
- [ ] CA-E04-04 — Le gestionnaire de scolarité ne peut pas valider ; le responsable des examens ne peut pas modifier (Unitaire) — test « É-04 critère 4 — séparation des rôles »
- [ ] CA-E04-06 — Barème des lettres incohérent refusé (Unitaire) — test « É-04 critère 6 — barème »

**Détail de T189**

- [ ] CA-E04-02 — Tester : travaux dirigés 6/8 et 9/12, examen 10 → « 11,50 » et « Validé » (Unitaire (réponse simulée) + fonctionnel sur le vrai serveur) — test « É-04 critère 2 — simulateur »
- [ ] CA-E04-05 — Conformité à V09 : neuf sections numérotées, libellés, badges « À confirmer », colonne droite (Fonctionnel (comparaison visuelle)) — test « É-04 critère 5 — maquette V09 »

## É-05 — Assistant d'import (T205 à T234)

Fiche : `ecrans/E05-assistant-import.md`. Dépendances : socle T001 à T099.

| Tâche | Intitulé | Fichiers | Dépend de | Fait quand | Statut |
|---|---|---|---|---|---|
| T205 | Schémas Zod des échanges de l'écran dans `packages/contrats` (formes de `contrats-api.md` et de la fiche), avec tests de schéma | `packages/contrats/src/` | T099 | revue faite, barrières de qualité vertes | À faire |
| T206 | Gestionnaires du serveur fictif et données fictives de l'écran, y compris les erreurs prévues par la fiche | `apps/web/src/mocks/handlers/` | T205 | revue faite, barrières de qualité vertes | À faire |
| T207 | Crochets d'accès aux données (lectures, écritures, clés, invalidations de `contrats-api.md`) | `apps/web/src/api/` | T206 | revue faite, barrières de qualité vertes | À faire |
| T208 | Clés de traduction françaises et anglaises de tous les textes de la fiche | `packages/contrats/i18n/` | T207 | revue faite, barrières de qualité vertes | À faire |
| T209 | Route, garde de droits, chargement paresseux et squelette de page | `apps/web/src/routeur.tsx`, `apps/web/src/ecrans/E05-assistant-import/Page.tsx` | T208 | revue faite, barrières de qualité vertes | À faire |
| T210 | Interface fidèle à la maquette, zone par zone | `apps/web/src/ecrans/E05-assistant-import/` | T209 | chaque zone listée est présente avec ses textes exacts | À faire |
| T211 | Actions, conditions, raisons de désactivation et appels | idem | T209 | chaque action listée fonctionne avec le serveur fictif | À faire |
| T212 | États de la page : chargement, vide, erreur, lecture seule, hors ligne (bandeaux du cadre commun) | idem | T211 | revue faite, barrières de qualité vertes | À faire |
| T213 | Tests unitaires et d'intégration des critères d'acceptation | `apps/web/src/ecrans/E05-assistant-import/*.test.tsx` | T211 | tous les critères listés sont verts | À faire |
| T214 | Tests fonctionnels Playwright des critères d'acceptation (étiquette `@phase1`, `@fumee` si indiqué) | `tests/fonctionnels/e05-assistant-import.spec.ts` | T212 | tous les critères listés sont verts sur la pile complète | À faire |
| T215 | Analyse d'accessibilité axe-core de l'écran (zéro violation grave ou critique) et parcours complet au clavier | idem | T214 | revue faite, barrières de qualité vertes | À faire |
| T216 | Capture d'écran comparée à la maquette (relecture visuelle, écarts notés dans la fiche) | `docs/guide-frontend/captures/` | T215 | revue faite, barrières de qualité vertes | À faire |
| T217 | Étape du guide pas à pas mise à jour : ce qui a été fait, comment le vérifier, écarts | `docs/guide-frontend/` | T216 | revue faite, barrières de qualité vertes | À faire |
| T218 | Mise à jour de `tasks.md` (statut) et des questions ouvertes de la fiche ; demande de fusion | `docs/specs/` | T217 | revue faite, barrières de qualité vertes | À faire |
| T219 à T234 | Réservées aux tâches découvertes pendant la réalisation (à numéroter dans l'ordre) | — | — | — | — |

**Détail de T210**

- [ ] 2. Interface (maquette V19) — zone 1 : Fil d'Ariane — « Accueil / Étudiants / Importer un fichier » (la rubrique dépend du type : « Évaluations …
- [ ] 2. Interface (maquette V19) — zone 2 : Titre — « Importer un fichier »
- [ ] 2. Interface (maquette V19) — zone 3 : Indicateur d'étapes (carte) — trois étapes sur une ligne : « Étape 1 / Type de fichier et dépôt Excel », « Étape 2 / …
- [ ] 2. Interface (maquette V19) — zone 4 : Carte « 1. Type de fichier et dépôt Excel » — rangée de boutons radio en pastilles : « Étudiants – reprise », « Notes de TD », « …
- [ ] 2. Interface (maquette V19) — zone 5 : Carte « 2. Correspondance des colonnes et aperçu » — ligne de correspondance : pour chaque colonne du fichier, son en-tête en petites …
- [ ] 2. Interface (maquette V19) — zone 6 : Tableau d'aperçu — colonnes : Ligne, Matricule (vert, gras), Noms et prénoms, Date de naissance, Spécialité, …
- [ ] 2. Interface (maquette V19) — zone 7 : Carte « 3. Résumé » — à gauche « 3. Résumé : 512 lignes : **498 acceptées**, **14 rejetées** » (acceptées en …
- [ ] 4. Déroulement et appels — zone 1 : Choisir le type — type permis au profil
- [ ] 4. Déroulement et appels — zone 1 : Déposer le fichier — extension `.xlsx` ou `.csv` ; taille inférieure ou égale à 10 Mo
- [ ] 4. Déroulement et appels — zone 2 : Modifier une correspondance — chaque champ obligatoire associé une fois
- [ ] 4. Déroulement et appels — zone 3 : Cocher et importer — case cochée ; au moins une ligne acceptée

**Détail de T213**

- [ ] CA-E05-01 — 50 lignes dont 3 invalides : 47 acceptées, 3 rejetées avec motif ; aucun appel `executer` avant « … (Unitaire + fonctionnel `@phase1`) — test « É-05 critère 1 — aperçu sans écriture »
- [ ] CA-E05-02 — Échec pendant l'import : message, rien d'annoncé comme importé (Unitaire) — test « É-05 critère 2 — échec transactionnel »
- [ ] CA-E05-03 — Réimport avec un nom corrigé : onglet « Différences » (Unitaire) — test « É-05 critère 3 — différences »
- [ ] CA-E05-04 — Correspondance mémorisée proposée au prochain import (Unitaire) — test « É-05 critère 4 — correspondance mémorisée »
- [ ] CA-E05-07 — Fichier trop gros ou d'un autre format refusé avant l'envoi (Unitaire) — test « É-05 critère 7 — contrôle du fichier »
- [ ] CA-E05-08 — « Importer » désactivé tant que « J'ai vérifié l'aperçu » n'est pas coché (Unitaire) — test « É-05 critère 8 — case de vérification »
- [ ] CA-E05-09 — L'opérateur de saisie des en-têtes ne voit que le type « Notes de TD » (Unitaire) — test « É-05 critère 9 — types selon le profil »

**Détail de T214**

- [ ] CA-E05-01 — 50 lignes dont 3 invalides : 47 acceptées, 3 rejetées avec motif ; aucun appel `executer` avant « … (Unitaire + fonctionnel `@phase1`) — test « É-05 critère 1 — aperçu sans écriture »
- [ ] CA-E05-05 — Étudiant de secours présent dans l'import : badge disparu dans É-06 après import (Fonctionnel) — test « É-05 critère 5 — confirmation du secours »
- [ ] CA-E05-06 — Conformité à V19 (trois cartes sur une page, indicateur d'étapes, colonnes de l'aperçu) (Fonctionnel (comparaison visuelle)) — test « É-05 critère 6 — maquette V19 »

## É-06 — Étudiants (T235 à T264)

Fiche : `ecrans/E06-etudiants.md`. Dépendances : socle T001 à T099.

| Tâche | Intitulé | Fichiers | Dépend de | Fait quand | Statut |
|---|---|---|---|---|---|
| T235 | Schémas Zod des échanges de l'écran dans `packages/contrats` (formes de `contrats-api.md` et de la fiche), avec tests de schéma | `packages/contrats/src/` | T099 | revue faite, barrières de qualité vertes | À faire |
| T236 | Gestionnaires du serveur fictif et données fictives de l'écran, y compris les erreurs prévues par la fiche | `apps/web/src/mocks/handlers/` | T235 | revue faite, barrières de qualité vertes | À faire |
| T237 | Crochets d'accès aux données (lectures, écritures, clés, invalidations de `contrats-api.md`) | `apps/web/src/api/` | T236 | revue faite, barrières de qualité vertes | À faire |
| T238 | Clés de traduction françaises et anglaises de tous les textes de la fiche | `packages/contrats/i18n/` | T237 | revue faite, barrières de qualité vertes | À faire |
| T239 | Route, garde de droits, chargement paresseux et squelette de page | `apps/web/src/routeur.tsx`, `apps/web/src/ecrans/E06-etudiants/Page.tsx` | T238 | revue faite, barrières de qualité vertes | À faire |
| T240 | Interface fidèle à la maquette, zone par zone | `apps/web/src/ecrans/E06-etudiants/` | T239 | chaque zone listée est présente avec ses textes exacts | À faire |
| T241 | Actions, conditions, raisons de désactivation et appels | idem | T239 | chaque action listée fonctionne avec le serveur fictif | À faire |
| T242 | États de la page : chargement, vide, erreur, lecture seule, hors ligne (bandeaux du cadre commun) | idem | T241 | revue faite, barrières de qualité vertes | À faire |
| T243 | Tests unitaires et d'intégration des critères d'acceptation | `apps/web/src/ecrans/E06-etudiants/*.test.tsx` | T241 | tous les critères listés sont verts | À faire |
| T244 | Tests fonctionnels Playwright des critères d'acceptation (étiquette `@phase1`, `@fumee` si indiqué) | `tests/fonctionnels/e06-etudiants.spec.ts` | T242 | tous les critères listés sont verts sur la pile complète | À faire |
| T245 | Analyse d'accessibilité axe-core de l'écran (zéro violation grave ou critique) et parcours complet au clavier | idem | T244 | revue faite, barrières de qualité vertes | À faire |
| T246 | Capture d'écran comparée à la maquette (relecture visuelle, écarts notés dans la fiche) | `docs/guide-frontend/captures/` | T245 | revue faite, barrières de qualité vertes | À faire |
| T247 | Étape du guide pas à pas mise à jour : ce qui a été fait, comment le vérifier, écarts | `docs/guide-frontend/` | T246 | revue faite, barrières de qualité vertes | À faire |
| T248 | Mise à jour de `tasks.md` (statut) et des questions ouvertes de la fiche ; demande de fusion | `docs/specs/` | T247 | revue faite, barrières de qualité vertes | À faire |
| T249 à T264 | Réservées aux tâches découvertes pendant la réalisation (à numéroter dans l'ordre) | — | — | — | — |

**Détail de T240**

- [ ] 2. Liste — maquette V16 — zone 1 : Fil d'Ariane — « Accueil / Étudiants »
- [ ] 2. Liste — maquette V16 — zone 2 : Titre — « Étudiants » ; à droite, texte secondaire « 1 482 étudiants inscrits · Cliquer sur une …
- [ ] 2. Liste — maquette V16 — zone 3 : Carte de filtres, sur une ligne — « Recherche » (icône loupe, « Matricule ou nom ») ; « Année » (« 2026-2027 ») ; « Niveau …
- [ ] 2. Liste — maquette V16 — zone 4 : Tableau — colonnes, dans cet ordre : Matricule (vert, gras, chiffres tabulaires), Noms et prénoms …
- [ ] 2. Liste — maquette V16 — zone 5 : Pagination — 50 lignes par page (`TableauListe`)
- [ ] 3.4 Saisie de secours (maquette V49, partie gauche, `FenetreFormulaire` plein écran) — zone 1 : Titre — « Saisie de secours d'un étudiant » ; badge « Réservée à la scolarité » ; croix
- [ ] 3.4 Saisie de secours (maquette V49, partie gauche, `FenetreFormulaire` plein écran) — zone 2 : Badge en haut à droite de la fenêtre — « Secours – à confirmer » (or)
- [ ] 3.4 Saisie de secours (maquette V49, partie gauche, `FenetreFormulaire` plein écran) — zone 3 : Indicateur d'étapes — « ① Identité › ② Origine et diplôme › ③ Formation et motif »
- [ ] 3.4 Saisie de secours (maquette V49, partie gauche, `FenetreFormulaire` plein écran) — zone 4 : Encart avertissement — « Les nouveaux étudiants sont créés par la préinscription. Utilisez cette saisie …
- [ ] 3.4 Saisie de secours (maquette V49, partie gauche, `FenetreFormulaire` plein écran) — zone 5 : Champs (deux colonnes) — voir le tableau
- [ ] 3.4 Saisie de secours (maquette V49, partie gauche, `FenetreFormulaire` plein écran) — zone 6 : Pied — « Annuler » ; à gauche du bouton principal « Badge : Secours – à confirmer » ; bouton « …
- [ ] 3.4 Saisie de secours (maquette V49, partie gauche, `FenetreFormulaire` plein écran) — zone 1 : Matricule — Oui
- [ ] 3.4 Saisie de secours (maquette V49, partie gauche, `FenetreFormulaire` plein écran) — zone 1 : Sexe — Oui
- [ ] 3.4 Saisie de secours (maquette V49, partie gauche, `FenetreFormulaire` plein écran) — zone 1 : Noms — Oui
- [ ] 3.4 Saisie de secours (maquette V49, partie gauche, `FenetreFormulaire` plein écran) — zone 1 : Prénoms — Oui
- [ ] 3.4 Saisie de secours (maquette V49, partie gauche, `FenetreFormulaire` plein écran) — zone 1 : Date de naissance — Oui
- [ ] 3.4 Saisie de secours (maquette V49, partie gauche, `FenetreFormulaire` plein écran) — zone 1 : Lieu de naissance — Oui
- [ ] 3.4 Saisie de secours (maquette V49, partie gauche, `FenetreFormulaire` plein écran) — zone 2 : Nationalité — Oui
- [ ] 3.4 Saisie de secours (maquette V49, partie gauche, `FenetreFormulaire` plein écran) — zone 2 : Région et département d'origine — Non
- [ ] 3.4 Saisie de secours (maquette V49, partie gauche, `FenetreFormulaire` plein écran) — zone 2 : Diplôme d'accès et année — Non
- [ ] 3.4 Saisie de secours (maquette V49, partie gauche, `FenetreFormulaire` plein écran) — zone 2 : Téléphone — Non
- [ ] 3.4 Saisie de secours (maquette V49, partie gauche, `FenetreFormulaire` plein écran) — zone 3 : Formation de l'année — Oui
- [ ] 3.4 Saisie de secours (maquette V49, partie gauche, `FenetreFormulaire` plein écran) — zone 3 : Motif de la saisie — Oui

**Détail de T243**

- [ ] CA-E06-01 — « mbarga » trouve « Mbarga » et « MBARGA » sans tenir compte des accents ni de la casse (paramètre … (Unitaire + fonctionnel) — test « É-06 critère 1 — recherche »
- [ ] CA-E06-02 — Opérateur de saisie des en-têtes : ni Paiements, ni Notes et résultats, ni colonne de paiement (Unitaire) — test « É-06 critère 2 — onglets selon le profil »
- [ ] CA-E06-04 — Aucune modification d'identité ; matricule non modifiable (Unitaire) — test « É-06 critère 4 — identité en lecture »
- [ ] CA-E06-08 — Opérateur de saisie des notes : pas d'entrée de menu, « Accès refusé » par l'adresse (Unitaire + fonctionnel) — test « É-06 critère 8 — accès refusé »
- [ ] CA-E06-10 — Saisie de secours : matricule au mauvais format refusé ; motif de moins de 10 caractères refusé (Unitaire) — test « É-06 critère 10 — contrôles du secours »
- [ ] CA-E06-11 — Modifier les coordonnées : téléphone invalide refusé ; succès → notification et fiche mise à jour (Unitaire) — test « É-06 critère 11 — coordonnées »

**Détail de T244**

- [ ] CA-E06-01 — « mbarga » trouve « Mbarga » et « MBARGA » sans tenir compte des accents ni de la casse (paramètre … (Unitaire + fonctionnel) — test « É-06 critère 1 — recherche »
- [ ] CA-E06-03 — Enseignant : seulement les étudiants de ses matières (Fonctionnel) — test « É-06 critère 3 — périmètre de l'enseignant »
- [ ] CA-E06-05 — Secours confirmé par import : badge disparu (Fonctionnel) — test « É-06 critère 5 — secours confirmé »
- [ ] CA-E06-08 — Opérateur de saisie des notes : pas d'entrée de menu, « Accès refusé » par l'adresse (Unitaire + fonctionnel) — test « É-06 critère 8 — accès refusé »
- [ ] CA-E06-09 — Conformité à V16, V17, V49 (Fonctionnel (comparaison visuelle)) — test « É-06 critère 9 — maquettes V16 V17 V49 »

## É-08 — Autorisations à composer (T265 à T279)

Fiche : `ecrans/E08-autorisations-composer.md`. Dépendances : socle T001 à T099.

| Tâche | Intitulé | Fichiers | Dépend de | Fait quand | Statut |
|---|---|---|---|---|---|
| T265 | Schémas Zod des échanges de l'écran dans `packages/contrats` (formes de `contrats-api.md` et de la fiche), avec tests de schéma | `packages/contrats/src/` | T099 | revue faite, barrières de qualité vertes | À faire |
| T266 | Gestionnaires du serveur fictif et données fictives de l'écran, y compris les erreurs prévues par la fiche | `apps/web/src/mocks/handlers/` | T265 | revue faite, barrières de qualité vertes | À faire |
| T267 | Crochets d'accès aux données (lectures, écritures, clés, invalidations de `contrats-api.md`) | `apps/web/src/api/` | T266 | revue faite, barrières de qualité vertes | À faire |
| T268 | Clés de traduction françaises et anglaises de tous les textes de la fiche | `packages/contrats/i18n/` | T267 | revue faite, barrières de qualité vertes | À faire |
| T269 | Route, garde de droits, chargement paresseux et squelette de page | `apps/web/src/routeur.tsx`, `apps/web/src/ecrans/E08-autorisations-composer/Page.tsx` | T268 | revue faite, barrières de qualité vertes | À faire |
| T270 | Interface fidèle à la maquette, zone par zone | `apps/web/src/ecrans/E08-autorisations-composer/` | T269 | chaque zone listée est présente avec ses textes exacts | À faire |
| T271 | Actions, conditions, raisons de désactivation et appels | idem | T269 | chaque action listée fonctionne avec le serveur fictif | À faire |
| T272 | États de la page : chargement, vide, erreur, lecture seule, hors ligne (bandeaux du cadre commun) | idem | T271 | revue faite, barrières de qualité vertes | À faire |
| T273 | Tests unitaires et d'intégration des critères d'acceptation | `apps/web/src/ecrans/E08-autorisations-composer/*.test.tsx` | T271 | tous les critères listés sont verts | À faire |
| T274 | Tests fonctionnels Playwright des critères d'acceptation (étiquette `@phase1`, `@fumee` si indiqué) | `tests/fonctionnels/e08-autorisations-composer.spec.ts` | T272 | tous les critères listés sont verts sur la pile complète | À faire |
| T275 | Analyse d'accessibilité axe-core de l'écran (zéro violation grave ou critique) et parcours complet au clavier | idem | T274 | revue faite, barrières de qualité vertes | À faire |
| T276 | Capture d'écran comparée à la maquette (relecture visuelle, écarts notés dans la fiche) | `docs/guide-frontend/captures/` | T275 | revue faite, barrières de qualité vertes | À faire |
| T277 | Étape du guide pas à pas mise à jour : ce qui a été fait, comment le vérifier, écarts | `docs/guide-frontend/` | T276 | revue faite, barrières de qualité vertes | À faire |
| T278 | Mise à jour de `tasks.md` (statut) et des questions ouvertes de la fiche ; demande de fusion | `docs/specs/` | T277 | revue faite, barrières de qualité vertes | À faire |
| T279 | Réservées aux tâches découvertes pendant la réalisation (à numéroter dans l'ordre) | — | — | — | — |

**Détail de T270**

- [ ] 2. Interface (maquette V22) — zone 1 : Fil d'Ariane — « Accueil / Inscriptions et paiements / Autorisations à composer »
- [ ] 2. Interface (maquette V22) — zone 2 : Titre et boutons — « Autorisations à composer » ; à droite « Exporter Excel » (contour, icône téléchargement …
- [ ] 2. Interface (maquette V22) — zone 3 : Carte de filtres — « Semestre » (liste : « Semestre 1 (seuil 25 000 FCFA) », « Semestre 2 (seuil 50 000 …
- [ ] 2. Interface (maquette V22) — zone 4 : Onglets — « Autorisés (284) » (souligné or quand actif), « Non autorisés (18) »
- [ ] 2. Interface (maquette V22) — zone 5 : Tableau — colonnes, dans cet ordre : Matricule (vert, gras), Noms et prénoms, Total payé (aligné à …

**Détail de T271**

- [ ] Changer un filtre ou d'onglet
- [ ] Imprimer la liste des autorisés
- [ ] Exporter Excel

**Détail de T273**

- [ ] CA-E08-01 — Seuil 25 000 : 25 000 dans « Autorisés », 24 999 dans « Non autorisés » (affichage de la réponse) (Unitaire + fonctionnel sur le vrai serveur) — test « É-08 critère 1 — seuil »
- [ ] CA-E08-02 — Après validation d'un import ou d'un moratoire, changement d'onglet sans rechargement manuel (Unitaire (invalidation)) — test « É-08 critère 2 — mise à jour »
- [ ] CA-E08-03 — Le PDF demandé est LISTE_AUTORISES avec les bons paramètres (Unitaire) — test « É-08 critère 3 — impression »
- [ ] CA-E08-04 — 15 000 avec moratoire validé : « Autorisés », mention « Moratoire n° … jusqu'au … » (Unitaire) — test « É-08 critère 4 — moratoire validé »
- [ ] CA-E08-05 — Moratoire non validé : reste « Non autorisés » (Unitaire) — test « É-08 critère 5 — moratoire non validé »
- [ ] CA-E08-07 — Montants au format de la langue (« 25 000 FCFA », « 25,000 FCFA ») (Unitaire) — test « É-08 critère 7 — format des montants »

**Détail de T274**

- [ ] CA-E08-01 — Seuil 25 000 : 25 000 dans « Autorisés », 24 999 dans « Non autorisés » (affichage de la réponse) (Unitaire + fonctionnel sur le vrai serveur) — test « É-08 critère 1 — seuil »
- [ ] CA-E08-06 — Conformité à V22 (Fonctionnel (comparaison visuelle)) — test « É-08 critère 6 — maquette V22 »

## É-25 — Moratoires (T280 à T294)

Fiche : `ecrans/E25-moratoires.md`. Dépendances : socle T001 à T099.

| Tâche | Intitulé | Fichiers | Dépend de | Fait quand | Statut |
|---|---|---|---|---|---|
| T280 | Schémas Zod des échanges de l'écran dans `packages/contrats` (formes de `contrats-api.md` et de la fiche), avec tests de schéma | `packages/contrats/src/` | T099 | revue faite, barrières de qualité vertes | À faire |
| T281 | Gestionnaires du serveur fictif et données fictives de l'écran, y compris les erreurs prévues par la fiche | `apps/web/src/mocks/handlers/` | T280 | revue faite, barrières de qualité vertes | À faire |
| T282 | Crochets d'accès aux données (lectures, écritures, clés, invalidations de `contrats-api.md`) | `apps/web/src/api/` | T281 | revue faite, barrières de qualité vertes | À faire |
| T283 | Clés de traduction françaises et anglaises de tous les textes de la fiche | `packages/contrats/i18n/` | T282 | revue faite, barrières de qualité vertes | À faire |
| T284 | Route, garde de droits, chargement paresseux et squelette de page | `apps/web/src/routeur.tsx`, `apps/web/src/ecrans/E25-moratoires/Page.tsx` | T283 | revue faite, barrières de qualité vertes | À faire |
| T285 | Interface fidèle à la maquette, zone par zone | `apps/web/src/ecrans/E25-moratoires/` | T284 | chaque zone listée est présente avec ses textes exacts | À faire |
| T286 | Actions, conditions, raisons de désactivation et appels | idem | T284 | chaque action listée fonctionne avec le serveur fictif | À faire |
| T287 | États de la page : chargement, vide, erreur, lecture seule, hors ligne (bandeaux du cadre commun) | idem | T286 | revue faite, barrières de qualité vertes | À faire |
| T288 | Tests unitaires et d'intégration des critères d'acceptation | `apps/web/src/ecrans/E25-moratoires/*.test.tsx` | T286 | tous les critères listés sont verts | À faire |
| T289 | Tests fonctionnels Playwright des critères d'acceptation (étiquette `@phase1`, `@fumee` si indiqué) | `tests/fonctionnels/e25-moratoires.spec.ts` | T287 | tous les critères listés sont verts sur la pile complète | À faire |
| T290 | Analyse d'accessibilité axe-core de l'écran (zéro violation grave ou critique) et parcours complet au clavier | idem | T289 | revue faite, barrières de qualité vertes | À faire |
| T291 | Capture d'écran comparée à la maquette (relecture visuelle, écarts notés dans la fiche) | `docs/guide-frontend/captures/` | T290 | revue faite, barrières de qualité vertes | À faire |
| T292 | Étape du guide pas à pas mise à jour : ce qui a été fait, comment le vérifier, écarts | `docs/guide-frontend/` | T291 | revue faite, barrières de qualité vertes | À faire |
| T293 | Mise à jour de `tasks.md` (statut) et des questions ouvertes de la fiche ; demande de fusion | `docs/specs/` | T292 | revue faite, barrières de qualité vertes | À faire |
| T294 | Réservées aux tâches découvertes pendant la réalisation (à numéroter dans l'ordre) | — | — | — | — |

**Détail de T285**

- [ ] 2. Interface (maquette V23) — zone 1 : Fil d'Ariane — « Accueil › Inscriptions et paiements › Moratoires »
- [ ] 2. Interface (maquette V23) — zone 2 : Titre et bouton — « Moratoires » ; à droite « + Nouveau moratoire » (plein ; gestionnaire de scolarité)
- [ ] 2. Interface (maquette V23) — zone 3 : Carte — en-tête « Décisions de moratoire · Année 2026-2027 » ; à droite « Imprimer » et « …
- [ ] 2. Interface (maquette V23) — zone 4 : Tableau — colonnes : Matricule, Nom, Formation, Référence de la décision, Date, Échéance, …

**Détail de T286**

- [ ] Valider
- [ ] Refuser
- [ ] Annuler

**Détail de T288**

- [ ] CA-E25-02 — Le gestionnaire de scolarité n'a pas « Valider » ; le responsable de la faculté n'a pas « Nouveau … (Unitaire) — test « É-25 critère 2 — séparation des rôles »
- [ ] CA-E25-04 — Échéance antérieure à la date refusée (Unitaire) — test « É-25 critère 4 — dates »

**Détail de T289**

- [ ] CA-E25-01 — Un moratoire enregistré apparaît « En attente de validation » et l'étudiant reste « Non autorisé » … (Fonctionnel `@phase1`) — test « É-25 critère 1 — sans effet avant validation »
- [ ] CA-E25-03 — Après validation, l'étudiant passe dans « Autorisés » avec la mention du moratoire (Fonctionnel) — test « É-25 critère 3 — effet de la validation »
- [ ] CA-E25-05 — Conformité à V23 (Fonctionnel (comparaison visuelle)) — test « É-25 critère 5 — maquette V23 »

## É-09 — Notes de travaux dirigés (T295 à T324)

Fiche : `ecrans/E09-notes-td.md`. Dépendances : socle T001 à T099.

| Tâche | Intitulé | Fichiers | Dépend de | Fait quand | Statut |
|---|---|---|---|---|---|
| T295 | Schémas Zod des échanges de l'écran dans `packages/contrats` (formes de `contrats-api.md` et de la fiche), avec tests de schéma | `packages/contrats/src/` | T099 | revue faite, barrières de qualité vertes | À faire |
| T296 | Gestionnaires du serveur fictif et données fictives de l'écran, y compris les erreurs prévues par la fiche | `apps/web/src/mocks/handlers/` | T295 | revue faite, barrières de qualité vertes | À faire |
| T297 | Crochets d'accès aux données (lectures, écritures, clés, invalidations de `contrats-api.md`) | `apps/web/src/api/` | T296 | revue faite, barrières de qualité vertes | À faire |
| T298 | Clés de traduction françaises et anglaises de tous les textes de la fiche | `packages/contrats/i18n/` | T297 | revue faite, barrières de qualité vertes | À faire |
| T299 | Route, garde de droits, chargement paresseux et squelette de page | `apps/web/src/routeur.tsx`, `apps/web/src/ecrans/E09-notes-td/Page.tsx` | T298 | revue faite, barrières de qualité vertes | À faire |
| T300 | Interface fidèle à la maquette, zone par zone | `apps/web/src/ecrans/E09-notes-td/` | T299 | chaque zone listée est présente avec ses textes exacts | À faire |
| T301 | Actions, conditions, raisons de désactivation et appels | idem | T299 | chaque action listée fonctionne avec le serveur fictif | À faire |
| T302 | États de la page : chargement, vide, erreur, lecture seule, hors ligne (bandeaux du cadre commun) | idem | T301 | revue faite, barrières de qualité vertes | À faire |
| T303 | Tests unitaires et d'intégration des critères d'acceptation | `apps/web/src/ecrans/E09-notes-td/*.test.tsx` | T301 | tous les critères listés sont verts | À faire |
| T304 | Tests fonctionnels Playwright des critères d'acceptation (étiquette `@phase1`, `@fumee` si indiqué) | `tests/fonctionnels/e09-notes-td.spec.ts` | T302 | tous les critères listés sont verts sur la pile complète | À faire |
| T305 | Analyse d'accessibilité axe-core de l'écran (zéro violation grave ou critique) et parcours complet au clavier | idem | T304 | revue faite, barrières de qualité vertes | À faire |
| T306 | Capture d'écran comparée à la maquette (relecture visuelle, écarts notés dans la fiche) | `docs/guide-frontend/captures/` | T305 | revue faite, barrières de qualité vertes | À faire |
| T307 | Étape du guide pas à pas mise à jour : ce qui a été fait, comment le vérifier, écarts | `docs/guide-frontend/` | T306 | revue faite, barrières de qualité vertes | À faire |
| T308 | Mise à jour de `tasks.md` (statut) et des questions ouvertes de la fiche ; demande de fusion | `docs/specs/` | T307 | revue faite, barrières de qualité vertes | À faire |
| T309 à T324 | Réservées aux tâches découvertes pendant la réalisation (à numéroter dans l'ordre) | — | — | — | — |

**Détail de T300**

- [ ] 2. Interface — mode « Présence + contrôle continu » (maquette V27) — zone 1 : Fil d'Ariane — « Accueil / Notes de TD / MAE1406 Macroéconomie »
- [ ] 2. Interface — mode « Présence + contrôle continu » (maquette V27) — zone 2 : Sélecteur de contexte — composant V45 (fiche CC), au-dessus du titre quand aucune matière n'est choisie ; replié …
- [ ] 2. Interface — mode « Présence + contrôle continu » (maquette V27) — zone 3 : Titre — « Notes de TD – MAE1406 Macroéconomie – Licence 1 – Semestre 1 »
- [ ] 2. Interface — mode « Présence + contrôle continu » (maquette V27) — zone 4 : `BandeauContexte` (fiche) — « Année 2026-2027 · Semestre 1 · Licence 1 Tronc commun · UE APE1402 · Responsable : Dr. …
- [ ] 2. Interface — mode « Présence + contrôle continu » (maquette V27) — zone 5 : Barre d'actions — « Importer depuis Excel » (contour, icône fichier ; F-17) ; « Enregistrer » (contour …
- [ ] 2. Interface — mode « Présence + contrôle continu » (maquette V27) — zone 6 : Bandeau de compteurs (carte) — icône + « 302 étudiants · 287 notés · 15 sans note » (gras) ; à droite, aide grise « …
- [ ] 2. Interface — mode « Présence + contrôle continu » (maquette V27) — zone 7 : `GrilleSaisie` (`data-testid="grille-notes-td"`) — colonnes : Matricule (vert, gras), Noms et prénoms, Présence et participation /8 (champ …

**Détail de T301**

- [ ] Saisir
- [ ] Corriger
- [ ] Historique d'une ligne
- [ ] Importer depuis Excel
- [ ] Valider les notes de TD
- [ ] Corriger après validation
- [ ] Imprimer

**Détail de T303**

- [ ] CA-E09-01 — 8,5 en présence : cellule en erreur, message, aucun appel d'écriture (Unitaire) — test « É-09 critère 1 — borne de la présence »
- [ ] CA-E09-03 — Corriger crée la version 2 avec motif ; historique consultable (Unitaire + fonctionnel) — test « É-09 critère 3 — correction et historique »
- [ ] CA-E09-04 — « Valider » désactivé tant qu'il manque des notes, avec la raison (Unitaire) — test « É-09 critère 4 — validation bloquée »
- [ ] CA-E09-05 — Enseignant sans droit d'écriture : grille en lecture seule (Unitaire) — test « É-09 critère 5 — lecture seule de l'enseignant »
- [ ] CA-E09-06 — Mode contrôle continu seul : pas de colonne présence ; 13,5 → 13,50 (Unitaire) — test « É-09 critère 6 — contrôle continu seul »
- [ ] CA-E09-08 — Opérateur de saisie des notes : « Accès refusé » (Unitaire) — test « É-09 critère 8 — accès refusé »
- [ ] CA-E09-09 — Matière sans travaux dirigés : message, pas de grille (Unitaire) — test « É-09 critère 9 — matière sans TD »

**Détail de T304**

- [ ] CA-E09-02 — Entrée : ligne suivante, même colonne ; 50 lignes sans souris (Fonctionnel `@phase1`) — test « É-09 critère 2 — saisie au clavier »
- [ ] CA-E09-03 — Corriger crée la version 2 avec motif ; historique consultable (Unitaire + fonctionnel) — test « É-09 critère 3 — correction et historique »
- [ ] CA-E09-07 — Conformité à V27 et V27b (colonnes, badges d'état, message sous la cellule) (Fonctionnel (comparaison visuelle)) — test « É-09 critère 7 — maquettes V27 et V27b »

## É-10 — En-têtes de copies (T325 à T359)

Fiche : `ecrans/E10-en-tetes-copies.md`. Dépendances : socle T001 à T099.

| Tâche | Intitulé | Fichiers | Dépend de | Fait quand | Statut |
|---|---|---|---|---|---|
| T325 | Schémas Zod des échanges de l'écran dans `packages/contrats` (formes de `contrats-api.md` et de la fiche), avec tests de schéma | `packages/contrats/src/` | T099 | revue faite, barrières de qualité vertes | À faire |
| T326 | Gestionnaires du serveur fictif et données fictives de l'écran, y compris les erreurs prévues par la fiche | `apps/web/src/mocks/handlers/` | T325 | revue faite, barrières de qualité vertes | À faire |
| T327 | Crochets d'accès aux données (lectures, écritures, clés, invalidations de `contrats-api.md`) | `apps/web/src/api/` | T326 | revue faite, barrières de qualité vertes | À faire |
| T328 | Clés de traduction françaises et anglaises de tous les textes de la fiche | `packages/contrats/i18n/` | T327 | revue faite, barrières de qualité vertes | À faire |
| T329 | Route, garde de droits, chargement paresseux et squelette de page | `apps/web/src/routeur.tsx`, `apps/web/src/ecrans/E10-en-tetes-copies/Page.tsx` | T328 | revue faite, barrières de qualité vertes | À faire |
| T330 | Interface fidèle à la maquette, zone par zone | `apps/web/src/ecrans/E10-en-tetes-copies/` | T329 | chaque zone listée est présente avec ses textes exacts | À faire |
| T331 | Actions, conditions, raisons de désactivation et appels | idem | T329 | chaque action listée fonctionne avec le serveur fictif | À faire |
| T332 | États de la page : chargement, vide, erreur, lecture seule, hors ligne (bandeaux du cadre commun) | idem | T331 | revue faite, barrières de qualité vertes | À faire |
| T333 | Tests unitaires et d'intégration des critères d'acceptation | `apps/web/src/ecrans/E10-en-tetes-copies/*.test.tsx` | T331 | tous les critères listés sont verts | À faire |
| T334 | Tests fonctionnels Playwright des critères d'acceptation (étiquette `@phase1`, `@fumee` si indiqué) | `tests/fonctionnels/e10-en-tetes-copies.spec.ts` | T332 | tous les critères listés sont verts sur la pile complète | À faire |
| T335 | Analyse d'accessibilité axe-core de l'écran (zéro violation grave ou critique) et parcours complet au clavier | idem | T334 | revue faite, barrières de qualité vertes | À faire |
| T336 | Capture d'écran comparée à la maquette (relecture visuelle, écarts notés dans la fiche) | `docs/guide-frontend/captures/` | T335 | revue faite, barrières de qualité vertes | À faire |
| T337 | Étape du guide pas à pas mise à jour : ce qui a été fait, comment le vérifier, écarts | `docs/guide-frontend/` | T336 | revue faite, barrières de qualité vertes | À faire |
| T338 | Mise à jour de `tasks.md` (statut) et des questions ouvertes de la fiche ; demande de fusion | `docs/specs/` | T337 | revue faite, barrières de qualité vertes | À faire |
| T339 à T359 | Réservées aux tâches découvertes pendant la réalisation (à numéroter dans l'ordre) | — | — | — | — |

**Détail de T330**

- [ ] 2.1 En-tête de page — zone 1 : Fil d'Ariane — « Accueil / Sessions d'examen / Saisie des en-têtes de copies »
- [ ] 2.1 En-tête de page — zone 2 : Titre — « Saisie des en-têtes de copies »
- [ ] 2.1 En-tête de page — zone 3 : Carte de contexte — listes compactes sur une ligne : Cycle (« LIC – Licence »), Niveau (« LIC1 – Licence 1 …
- [ ] 2.2 Colonne gauche — carte de saisie — zone 1 : En-tête de carte — icône + « En-tête de copie · POE1401 – Analyse économique I » ; à droite « Saisie rapide …
- [ ] 2.2 Colonne gauche — carte de saisie — zone 2 : Champs — « N° d'anonymat » (grand champ, police 20 pixels, chiffres tabulaires, focus initial, …
- [ ] 2.2 Colonne gauche — carte de saisie — zone 3 : Encart d'identification — fond vert pâle : « Étudiant identifié (comparer au nom manuscrit sur la copie) » puis « …
- [ ] 2.2 Colonne gauche — carte de saisie — zone 4 : Aide — « Appuyez sur Entrée pour enregistrer et passer à l'en-tête suivant. »
- [ ] 2.2 Colonne gauche — carte de saisie — zone 5 : Bouton — « ← Enregistrer et passer à l'en-tête suivant (Entrée) » (plein)

**Détail de T331**

- [ ] Enregistrer un en-tête
- [ ] Annuler une association
- [ ] Rattacher un en-tête non rattaché
- [ ] Imprimer la liste de contrôle
- [ ] Associations pointées
- [ ] Définir l'intervalle

**Détail de T333**

- [ ] CA-E10-01 — Opérateur : aucune correspondance numéro ↔ étudiant hors de l'en-tête en cours (réponse et rendu) (Unitaire (schéma de réponse de l'opérateur) + fonctionnel) — test « É-10 critère 1 — séparation pour l'opérateur »
- [ ] CA-E10-02 — Numéro en double : « Le numéro 0457 est déjà attribué dans cette épreuve. » (ou le bandeau de refus … (Unitaire) — test « É-10 critère 2 — numéro en double »
- [ ] CA-E10-03 — Non autorisé : en-tête accepté, signalement orange (Unitaire) — test « É-10 critère 3 — non autorisé »
- [ ] CA-E10-04 — Matricule inconnu : accepté, visible dans « En-têtes non rattachés » (Unitaire + fonctionnel) — test « É-10 critère 4 — matricule inconnu »
- [ ] CA-E10-06 — Opérateur : voit le nom de l'en-tête en cours, pas la liste cumulée (Unitaire) — test « É-10 critère 6 — liste réservée »
- [ ] CA-E10-07 — Liste imprimée confidentielle (Unitaire (paramètres) + édition) — test « É-10 critère 7 — mention confidentielle »
- [ ] CA-E10-08 — Intervalle 0401–0542 : effectif 142 (Unitaire) — test « É-10 critère 8 — intervalle »
- [ ] CA-E10-09 — Aucune suppression ; annulation visible avec motif et auteur (Unitaire) — test « É-10 critère 9 — annulation tracée »
- [ ] CA-E10-10 — Opérateur de saisie des notes : « Accès refusé », même par l'adresse (Unitaire + fonctionnel) — test « É-10 critère 10 — accès refusé »

**Détail de T334**

- [ ] CA-E10-01 — Opérateur : aucune correspondance numéro ↔ étudiant hors de l'en-tête en cours (réponse et rendu) (Unitaire (schéma de réponse de l'opérateur) + fonctionnel) — test « É-10 critère 1 — séparation pour l'opérateur »
- [ ] CA-E10-04 — Matricule inconnu : accepté, visible dans « En-têtes non rattachés » (Unitaire + fonctionnel) — test « É-10 critère 4 — matricule inconnu »
- [ ] CA-E10-05 — Saisisseur des en-têtes bloqué sur la saisie des notes de la même épreuve (Fonctionnel) — test « É-10 critère 5 — séparation des saisies »
- [ ] CA-E10-10 — Opérateur de saisie des notes : « Accès refusé », même par l'adresse (Unitaire + fonctionnel) — test « É-10 critère 10 — accès refusé »
- [ ] CA-E10-11 — Séquence clavier complète (numéro, Entrée, matricule, Entrée, Entrée) sans souris, 20 en-têtes (Fonctionnel `@phase1`) — test « É-10 critère 11 — saisie au clavier »
- [ ] CA-E10-12 — Conformité à V28 (vue du responsable des examens) (Fonctionnel (comparaison visuelle)) — test « É-10 critère 12 — maquette V28 »

## É-11 — Notes par anonymat (T360 à T389)

Fiche : `ecrans/E11-notes-anonymat.md`. Dépendances : socle T001 à T099.

| Tâche | Intitulé | Fichiers | Dépend de | Fait quand | Statut |
|---|---|---|---|---|---|
| T360 | Schémas Zod des échanges de l'écran dans `packages/contrats` (formes de `contrats-api.md` et de la fiche), avec tests de schéma | `packages/contrats/src/` | T099 | revue faite, barrières de qualité vertes | À faire |
| T361 | Gestionnaires du serveur fictif et données fictives de l'écran, y compris les erreurs prévues par la fiche | `apps/web/src/mocks/handlers/` | T360 | revue faite, barrières de qualité vertes | À faire |
| T362 | Crochets d'accès aux données (lectures, écritures, clés, invalidations de `contrats-api.md`) | `apps/web/src/api/` | T361 | revue faite, barrières de qualité vertes | À faire |
| T363 | Clés de traduction françaises et anglaises de tous les textes de la fiche | `packages/contrats/i18n/` | T362 | revue faite, barrières de qualité vertes | À faire |
| T364 | Route, garde de droits, chargement paresseux et squelette de page | `apps/web/src/routeur.tsx`, `apps/web/src/ecrans/E11-notes-anonymat/Page.tsx` | T363 | revue faite, barrières de qualité vertes | À faire |
| T365 | Interface fidèle à la maquette, zone par zone | `apps/web/src/ecrans/E11-notes-anonymat/` | T364 | chaque zone listée est présente avec ses textes exacts | À faire |
| T366 | Actions, conditions, raisons de désactivation et appels | idem | T364 | chaque action listée fonctionne avec le serveur fictif | À faire |
| T367 | États de la page : chargement, vide, erreur, lecture seule, hors ligne (bandeaux du cadre commun) | idem | T366 | revue faite, barrières de qualité vertes | À faire |
| T368 | Tests unitaires et d'intégration des critères d'acceptation | `apps/web/src/ecrans/E11-notes-anonymat/*.test.tsx` | T366 | tous les critères listés sont verts | À faire |
| T369 | Tests fonctionnels Playwright des critères d'acceptation (étiquette `@phase1`, `@fumee` si indiqué) | `tests/fonctionnels/e11-notes-anonymat.spec.ts` | T367 | tous les critères listés sont verts sur la pile complète | À faire |
| T370 | Analyse d'accessibilité axe-core de l'écran (zéro violation grave ou critique) et parcours complet au clavier | idem | T369 | revue faite, barrières de qualité vertes | À faire |
| T371 | Capture d'écran comparée à la maquette (relecture visuelle, écarts notés dans la fiche) | `docs/guide-frontend/captures/` | T370 | revue faite, barrières de qualité vertes | À faire |
| T372 | Étape du guide pas à pas mise à jour : ce qui a été fait, comment le vérifier, écarts | `docs/guide-frontend/` | T371 | revue faite, barrières de qualité vertes | À faire |
| T373 | Mise à jour de `tasks.md` (statut) et des questions ouvertes de la fiche ; demande de fusion | `docs/specs/` | T372 | revue faite, barrières de qualité vertes | À faire |
| T374 à T389 | Réservées aux tâches découvertes pendant la réalisation (à numéroter dans l'ordre) | — | — | — | — |

**Détail de T365**

- [ ] 2. Interface (maquette V29) — zone 1 : En-tête de l'application — nom de l'opérateur (« Mme Kamga », « Opérateur de saisie »)
- [ ] 2. Interface (maquette V29) — zone 2 : Fil d'Ariane — « Accueil / Sessions d'examen / Saisie des notes par anonymat »
- [ ] 2. Interface (maquette V29) — zone 3 : Titre et boutons — « Saisie des notes d'examen » ; à droite « Imprimer » (contour) et « Exporter Excel » …
- [ ] 2. Interface (maquette V29) — zone 4 : `BandeauContexte` (carte) — icône + « Microéconomie I – UE ECO101 – Licence 1 Tronc commun – Semestre 1 – Session …
- [ ] 2. Interface (maquette V29) — zone 5 : Carte des compteurs — à gauche « 128 copies · 91 notées · 37 sans note » ; à droite interrupteur « Sans note …
- [ ] 2. Interface (maquette V29) — zone 6 : `GrilleSaisie` (`data-testid="grille-notes-anonymat"`) — trois colonnes : N° d'anonymat (« AN-0001 », lecture, tri croissant), Note /20 (champ), …
- [ ] 2. Interface (maquette V29) — zone 7 : Pied fixe en bas de la grille — à gauche, pastille d'erreur rouge « AN-0004 : La note doit être comprise entre 0 et 20 » …

**Détail de T366**

- [ ] Saisir
- [ ] Corriger
- [ ] Aller au n°
- [ ] Sans note uniquement
- [ ] Imprimer la liste de contrôle

**Détail de T368**

- [ ] CA-E11-01 — Aucun champ d'identité dans la réponse (schéma strict) ; aucun matricule du jeu de démonstration … (Unitaire (schéma) + fonctionnel (recherche de motifs de matricule dans le DOM)) — test « É-11 critère 1 — aucune identité »
- [ ] CA-E11-02 — 21 : « La note doit être comprise entre 0 et 20. » (Unitaire) — test « É-11 critère 2 — borne »
- [ ] CA-E11-03 — « Absent » coché : note vidée et non modifiable ; décoché : note à saisir (Unitaire) — test « É-11 critère 3 — absence »
- [ ] CA-E11-04 — Double saisie 7,5 puis 7 : « Les deux saisies diffèrent. » (Unitaire) — test « É-11 critère 4 — double saisie »
- [ ] CA-E11-06 — Opérateur de saisie des en-têtes : « Accès refusé », même par l'adresse (Unitaire + fonctionnel) — test « É-11 critère 6 — accès refusé »
- [ ] CA-E11-07 — Épreuve contrôlée : lecture seule et message (Unitaire) — test « É-11 critère 7 — saisie close »
- [ ] CA-E11-09 — « Aller au n° » place le focus sur la bonne ligne (Unitaire) — test « É-11 critère 9 — aller au numéro »

**Détail de T369**

- [ ] CA-E11-01 — Aucun champ d'identité dans la réponse (schéma strict) ; aucun matricule du jeu de démonstration … (Unitaire (schéma) + fonctionnel (recherche de motifs de matricule dans le DOM)) — test « É-11 critère 1 — aucune identité »
- [ ] CA-E11-05 — 100 notes au clavier sans souris ; « Enregistré à hh:mm » visible (Fonctionnel `@fumee @phase1`) — test « É-11 critère 5 — saisie au clavier »
- [ ] CA-E11-06 — Opérateur de saisie des en-têtes : « Accès refusé », même par l'adresse (Unitaire + fonctionnel) — test « É-11 critère 6 — accès refusé »
- [ ] CA-E11-08 — Conformité à V29 et V42 (Fonctionnel (comparaison visuelle)) — test « É-11 critère 8 — maquettes V29 et V42 »

## É-12 — Contrôle et levée d'anonymat (T390 à T414)

Fiche : `ecrans/E12-controle-levee-anonymat.md`. Dépendances : socle T001 à T099.

| Tâche | Intitulé | Fichiers | Dépend de | Fait quand | Statut |
|---|---|---|---|---|---|
| T390 | Schémas Zod des échanges de l'écran dans `packages/contrats` (formes de `contrats-api.md` et de la fiche), avec tests de schéma | `packages/contrats/src/` | T099 | revue faite, barrières de qualité vertes | À faire |
| T391 | Gestionnaires du serveur fictif et données fictives de l'écran, y compris les erreurs prévues par la fiche | `apps/web/src/mocks/handlers/` | T390 | revue faite, barrières de qualité vertes | À faire |
| T392 | Crochets d'accès aux données (lectures, écritures, clés, invalidations de `contrats-api.md`) | `apps/web/src/api/` | T391 | revue faite, barrières de qualité vertes | À faire |
| T393 | Clés de traduction françaises et anglaises de tous les textes de la fiche | `packages/contrats/i18n/` | T392 | revue faite, barrières de qualité vertes | À faire |
| T394 | Route, garde de droits, chargement paresseux et squelette de page | `apps/web/src/routeur.tsx`, `apps/web/src/ecrans/E12-controle-levee-anonymat/Page.tsx` | T393 | revue faite, barrières de qualité vertes | À faire |
| T395 | Interface fidèle à la maquette, zone par zone | `apps/web/src/ecrans/E12-controle-levee-anonymat/` | T394 | chaque zone listée est présente avec ses textes exacts | À faire |
| T396 | Actions, conditions, raisons de désactivation et appels | idem | T394 | chaque action listée fonctionne avec le serveur fictif | À faire |
| T397 | États de la page : chargement, vide, erreur, lecture seule, hors ligne (bandeaux du cadre commun) | idem | T396 | revue faite, barrières de qualité vertes | À faire |
| T398 | Tests unitaires et d'intégration des critères d'acceptation | `apps/web/src/ecrans/E12-controle-levee-anonymat/*.test.tsx` | T396 | tous les critères listés sont verts | À faire |
| T399 | Tests fonctionnels Playwright des critères d'acceptation (étiquette `@phase1`, `@fumee` si indiqué) | `tests/fonctionnels/e12-controle-levee-anonymat.spec.ts` | T397 | tous les critères listés sont verts sur la pile complète | À faire |
| T400 | Analyse d'accessibilité axe-core de l'écran (zéro violation grave ou critique) et parcours complet au clavier | idem | T399 | revue faite, barrières de qualité vertes | À faire |
| T401 | Capture d'écran comparée à la maquette (relecture visuelle, écarts notés dans la fiche) | `docs/guide-frontend/captures/` | T400 | revue faite, barrières de qualité vertes | À faire |
| T402 | Étape du guide pas à pas mise à jour : ce qui a été fait, comment le vérifier, écarts | `docs/guide-frontend/` | T401 | revue faite, barrières de qualité vertes | À faire |
| T403 | Mise à jour de `tasks.md` (statut) et des questions ouvertes de la fiche ; demande de fusion | `docs/specs/` | T402 | revue faite, barrières de qualité vertes | À faire |
| T404 à T414 | Réservées aux tâches découvertes pendant la réalisation (à numéroter dans l'ordre) | — | — | — | — |

**Détail de T395**

- [ ] 2. Interface (maquette V30) — zone 1 : Fil d'Ariane — « Accueil / Sessions d'examen / Contrôle et levée d'anonymat »
- [ ] 2. Interface (maquette V30) — zone 2 : Titre — « Contrôle et levée d'anonymat – Session normale S1 » ; à droite texte secondaire « 6 …
- [ ] 2. Interface (maquette V30) — zone 3 : Tableau des épreuves — colonnes, dans cet ordre : Matière (code et intitulé en vert gras, dessous « Licence 1 · …
- [ ] 2. Interface (maquette V30) — zone 4 : Pied de carte — à gauche bandeau avertissement « ⚠ 3 épreuves n'ont pas leurs deux pointages. » ; à …

**Détail de T396**

- [ ] Associations pointées
- [ ] Notes pointées
- [ ] Marquer contrôlée
- [ ] Renvoyer en saisie
- [ ] Corriger une note
- [ ] Imprimer la liste anonymat + note
- [ ] Lever l'anonymat

**Détail de T398**

- [ ] CA-E12-01 — « Lever l'anonymat » désactivé tant qu'une épreuve n'est pas contrôlée, avec la liste (Unitaire) — test « É-12 critère 1 — levée bloquée »
- [ ] CA-E12-04 — Levée refusée sans les deux pointages, avec la liste (Unitaire) — test « É-12 critère 4 — double pointage »
- [ ] CA-E12-05 — Motif pré-rempli « Écart fiche de report n° … » (Unitaire) — test « É-12 critère 5 — motif d'écart »
- [ ] CA-E12-07 — La confirmation exige de taper « LEVER » (Unitaire) — test « É-12 critère 7 — confirmation forte »

**Détail de T399**

- [ ] CA-E12-02 — Après la levée : badge « Anonymat levé », É-11 en lecture seule (Fonctionnel `@phase1`) — test « É-12 critère 2 — après la levée »
- [ ] CA-E12-03 — Toute correction apparaît au journal (ancienne et nouvelle note, auteur, motif) (Fonctionnel sur le vrai serveur) — test « É-12 critère 3 — correction journalisée »
- [ ] CA-E12-06 — Conformité à V30 (colonnes, états des pointages, bandeau, bouton) (Fonctionnel (comparaison visuelle)) — test « É-12 critère 6 — maquette V30 »

## É-13 — Suivi de session (T415 à T439)

Fiche : `ecrans/E13-suivi-session.md`. Dépendances : socle T001 à T099.

| Tâche | Intitulé | Fichiers | Dépend de | Fait quand | Statut |
|---|---|---|---|---|---|
| T415 | Schémas Zod des échanges de l'écran dans `packages/contrats` (formes de `contrats-api.md` et de la fiche), avec tests de schéma | `packages/contrats/src/` | T099 | revue faite, barrières de qualité vertes | À faire |
| T416 | Gestionnaires du serveur fictif et données fictives de l'écran, y compris les erreurs prévues par la fiche | `apps/web/src/mocks/handlers/` | T415 | revue faite, barrières de qualité vertes | À faire |
| T417 | Crochets d'accès aux données (lectures, écritures, clés, invalidations de `contrats-api.md`) | `apps/web/src/api/` | T416 | revue faite, barrières de qualité vertes | À faire |
| T418 | Clés de traduction françaises et anglaises de tous les textes de la fiche | `packages/contrats/i18n/` | T417 | revue faite, barrières de qualité vertes | À faire |
| T419 | Route, garde de droits, chargement paresseux et squelette de page | `apps/web/src/routeur.tsx`, `apps/web/src/ecrans/E13-suivi-session/Page.tsx` | T418 | revue faite, barrières de qualité vertes | À faire |
| T420 | Interface fidèle à la maquette, zone par zone | `apps/web/src/ecrans/E13-suivi-session/` | T419 | chaque zone listée est présente avec ses textes exacts | À faire |
| T421 | Actions, conditions, raisons de désactivation et appels | idem | T419 | chaque action listée fonctionne avec le serveur fictif | À faire |
| T422 | États de la page : chargement, vide, erreur, lecture seule, hors ligne (bandeaux du cadre commun) | idem | T421 | revue faite, barrières de qualité vertes | À faire |
| T423 | Tests unitaires et d'intégration des critères d'acceptation | `apps/web/src/ecrans/E13-suivi-session/*.test.tsx` | T421 | tous les critères listés sont verts | À faire |
| T424 | Tests fonctionnels Playwright des critères d'acceptation (étiquette `@phase1`, `@fumee` si indiqué) | `tests/fonctionnels/e13-suivi-session.spec.ts` | T422 | tous les critères listés sont verts sur la pile complète | À faire |
| T425 | Analyse d'accessibilité axe-core de l'écran (zéro violation grave ou critique) et parcours complet au clavier | idem | T424 | revue faite, barrières de qualité vertes | À faire |
| T426 | Capture d'écran comparée à la maquette (relecture visuelle, écarts notés dans la fiche) | `docs/guide-frontend/captures/` | T425 | revue faite, barrières de qualité vertes | À faire |
| T427 | Étape du guide pas à pas mise à jour : ce qui a été fait, comment le vérifier, écarts | `docs/guide-frontend/` | T426 | revue faite, barrières de qualité vertes | À faire |
| T428 | Mise à jour de `tasks.md` (statut) et des questions ouvertes de la fiche ; demande de fusion | `docs/specs/` | T427 | revue faite, barrières de qualité vertes | À faire |
| T429 à T439 | Réservées aux tâches découvertes pendant la réalisation (à numéroter dans l'ordre) | — | — | — | — |

**Détail de T421**

- [ ] Calculer les résultats
- [ ] Ouvrir l'épreuve

**Détail de T423**

- [ ] CA-E13-02 — Une note manquante : anomalie renvoyée, message et liste, rien de calculé (Unitaire) — test « É-13 critère 2 — anomalie bloquante »
- [ ] CA-E13-03 — Chaque transition dans la frise avec date et auteur (Unitaire) — test « É-13 critère 3 — frise »
- [ ] CA-E13-05 — Recalcul : confirmation puis nouvelle exécution affichée (Unitaire) — test « É-13 critère 5 — recalcul »
- [ ] CA-E13-07 — Actions de la phase 2 affichées désactivées avec la raison (Unitaire) — test « É-13 critère 7 — actions de la phase 2 »
- [ ] CA-E13-08 — REGLE_NON_DEFINIE en orange, non bloquante (Unitaire) — test « É-13 critère 8 — anomalie non bloquante »

**Détail de T424**

- [ ] CA-E13-01 — Jeu de recette complet : calcul sans anomalie bloquante ; résultats conformes aux exemples E1 à E9 … (Fonctionnel sur le vrai serveur `@phase1`) — test « É-13 critère 1 — calcul conforme »
- [ ] CA-E13-06 — Conformité à V31 (frise de 9 états, cartes Complétude, Calcul, Rattrapage) (Fonctionnel (comparaison visuelle)) — test « É-13 critère 6 — maquette V31 »

## É-14 — Résultats (T440 à T459)

Fiche : `ecrans/E14-resultats.md`. Dépendances : socle T001 à T099.

| Tâche | Intitulé | Fichiers | Dépend de | Fait quand | Statut |
|---|---|---|---|---|---|
| T440 | Schémas Zod des échanges de l'écran dans `packages/contrats` (formes de `contrats-api.md` et de la fiche), avec tests de schéma | `packages/contrats/src/` | T099 | revue faite, barrières de qualité vertes | À faire |
| T441 | Gestionnaires du serveur fictif et données fictives de l'écran, y compris les erreurs prévues par la fiche | `apps/web/src/mocks/handlers/` | T440 | revue faite, barrières de qualité vertes | À faire |
| T442 | Crochets d'accès aux données (lectures, écritures, clés, invalidations de `contrats-api.md`) | `apps/web/src/api/` | T441 | revue faite, barrières de qualité vertes | À faire |
| T443 | Clés de traduction françaises et anglaises de tous les textes de la fiche | `packages/contrats/i18n/` | T442 | revue faite, barrières de qualité vertes | À faire |
| T444 | Route, garde de droits, chargement paresseux et squelette de page | `apps/web/src/routeur.tsx`, `apps/web/src/ecrans/E14-resultats/Page.tsx` | T443 | revue faite, barrières de qualité vertes | À faire |
| T445 | Interface fidèle à la maquette, zone par zone | `apps/web/src/ecrans/E14-resultats/` | T444 | chaque zone listée est présente avec ses textes exacts | À faire |
| T446 | Actions, conditions, raisons de désactivation et appels | idem | T444 | chaque action listée fonctionne avec le serveur fictif | À faire |
| T447 | États de la page : chargement, vide, erreur, lecture seule, hors ligne (bandeaux du cadre commun) | idem | T446 | revue faite, barrières de qualité vertes | À faire |
| T448 | Tests unitaires et d'intégration des critères d'acceptation | `apps/web/src/ecrans/E14-resultats/*.test.tsx` | T446 | tous les critères listés sont verts | À faire |
| T449 | Tests fonctionnels Playwright des critères d'acceptation (étiquette `@phase1`, `@fumee` si indiqué) | `tests/fonctionnels/e14-resultats.spec.ts` | T447 | tous les critères listés sont verts sur la pile complète | À faire |
| T450 | Analyse d'accessibilité axe-core de l'écran (zéro violation grave ou critique) et parcours complet au clavier | idem | T449 | revue faite, barrières de qualité vertes | À faire |
| T451 | Capture d'écran comparée à la maquette (relecture visuelle, écarts notés dans la fiche) | `docs/guide-frontend/captures/` | T450 | revue faite, barrières de qualité vertes | À faire |
| T452 | Étape du guide pas à pas mise à jour : ce qui a été fait, comment le vérifier, écarts | `docs/guide-frontend/` | T451 | revue faite, barrières de qualité vertes | À faire |
| T453 | Mise à jour de `tasks.md` (statut) et des questions ouvertes de la fiche ; demande de fusion | `docs/specs/` | T452 | revue faite, barrières de qualité vertes | À faire |
| T454 à T459 | Réservées aux tâches découvertes pendant la réalisation (à numéroter dans l'ordre) | — | — | — | — |

**Détail de T445**

- [ ] 2. Interface (disposition commune de la maquette V32) — zone 1 : Fil d'Ariane — « Accueil / Séance du jury / Résultats » (en phase 1 : « Accueil / Sessions d'examen / …
- [ ] 2. Interface (disposition commune de la maquette V32) — zone 2 : Titre et bouton — « Résultats » ; à droite « Imprimer » (plein, icône imprimante)
- [ ] 2. Interface (disposition commune de la maquette V32) — zone 3 : Carte de filtres — « Formation » (« Licence 1 – SEG »), « UE » (« ECO1401 – Économie fondamentale (12 cr.) …
- [ ] 2. Interface (disposition commune de la maquette V32) — zone 4 : Quatre cartes statistiques — « Inscrits 302 », « Présents 294 », « Validés 228 », « Taux de réussite 77,6 % » (cette …
- [ ] 2. Interface (disposition commune de la maquette V32) — zone 5 : Carte du tableau — en-tête : titre de la matière (« MAE1406 – Macroéconomie (6 crédits) ») ; à droite …

**Détail de T446**

- [ ] Filtrer
- [ ] Imprimer
- [ ] Exporter Excel

**Détail de T448**

- [ ] CA-E14-01 — TD, examen, note finale exactement égaux à la réponse du serveur (Unitaire) — test « É-14 critère 1 — aucun recalcul »
- [ ] CA-E14-03 — Enseignant : seulement ses matières (Unitaire + fonctionnel) — test « É-14 critère 3 — matières de l'enseignant »
- [ ] CA-E14-04 — L'impression demande RESULTATS_MATIERE avec session, matière, langue (Unitaire) — test « É-14 critère 4 — paramètres d'impression »
- [ ] CA-E14-08 — « Par UE » et « Semestre » désactivés avec la raison en phase 1 (Unitaire) — test « É-14 critère 8 — vues de la phase 2 »
- [ ] CA-E14-09 — Note sous le seuil : rouge et badge « NV » (Unitaire) — test « É-14 critère 9 — non validé »

**Détail de T449**

- [ ] CA-E14-03 — Enseignant : seulement ses matières (Unitaire + fonctionnel) — test « É-14 critère 3 — matières de l'enseignant »
- [ ] CA-E14-07 — Conformité à la disposition de V32 (filtres, cartes, légende, badges) (Fonctionnel (comparaison visuelle)) — test « É-14 critère 7 — maquette V32 »

## É-17 — Centre d'éditions (T460 à T489)

Fiche : `ecrans/E17-centre-editions.md`. Dépendances : socle T001 à T099.

| Tâche | Intitulé | Fichiers | Dépend de | Fait quand | Statut |
|---|---|---|---|---|---|
| T460 | Schémas Zod des échanges de l'écran dans `packages/contrats` (formes de `contrats-api.md` et de la fiche), avec tests de schéma | `packages/contrats/src/` | T099 | revue faite, barrières de qualité vertes | À faire |
| T461 | Gestionnaires du serveur fictif et données fictives de l'écran, y compris les erreurs prévues par la fiche | `apps/web/src/mocks/handlers/` | T460 | revue faite, barrières de qualité vertes | À faire |
| T462 | Crochets d'accès aux données (lectures, écritures, clés, invalidations de `contrats-api.md`) | `apps/web/src/api/` | T461 | revue faite, barrières de qualité vertes | À faire |
| T463 | Clés de traduction françaises et anglaises de tous les textes de la fiche | `packages/contrats/i18n/` | T462 | revue faite, barrières de qualité vertes | À faire |
| T464 | Route, garde de droits, chargement paresseux et squelette de page | `apps/web/src/routeur.tsx`, `apps/web/src/ecrans/E17-centre-editions/Page.tsx` | T463 | revue faite, barrières de qualité vertes | À faire |
| T465 | Interface fidèle à la maquette, zone par zone | `apps/web/src/ecrans/E17-centre-editions/` | T464 | chaque zone listée est présente avec ses textes exacts | À faire |
| T466 | Actions, conditions, raisons de désactivation et appels | idem | T464 | chaque action listée fonctionne avec le serveur fictif | À faire |
| T467 | États de la page : chargement, vide, erreur, lecture seule, hors ligne (bandeaux du cadre commun) | idem | T466 | revue faite, barrières de qualité vertes | À faire |
| T468 | Tests unitaires et d'intégration des critères d'acceptation | `apps/web/src/ecrans/E17-centre-editions/*.test.tsx` | T466 | tous les critères listés sont verts | À faire |
| T469 | Tests fonctionnels Playwright des critères d'acceptation (étiquette `@phase1`, `@fumee` si indiqué) | `tests/fonctionnels/e17-centre-editions.spec.ts` | T467 | tous les critères listés sont verts sur la pile complète | À faire |
| T470 | Analyse d'accessibilité axe-core de l'écran (zéro violation grave ou critique) et parcours complet au clavier | idem | T469 | revue faite, barrières de qualité vertes | À faire |
| T471 | Capture d'écran comparée à la maquette (relecture visuelle, écarts notés dans la fiche) | `docs/guide-frontend/captures/` | T470 | revue faite, barrières de qualité vertes | À faire |
| T472 | Étape du guide pas à pas mise à jour : ce qui a été fait, comment le vérifier, écarts | `docs/guide-frontend/` | T471 | revue faite, barrières de qualité vertes | À faire |
| T473 | Mise à jour de `tasks.md` (statut) et des questions ouvertes de la fiche ; demande de fusion | `docs/specs/` | T472 | revue faite, barrières de qualité vertes | À faire |
| T474 à T489 | Réservées aux tâches découvertes pendant la réalisation (à numéroter dans l'ordre) | — | — | — | — |

**Détail de T465**

- [ ] 2. Interface (maquette V35) — zone 1 : Fil d'Ariane, titre — « Accueil / Éditions » ; « Éditions » ; en haut à droite champ « Vérifier un document » …
- [ ] 2. Interface (maquette V35) — zone 2 : Colonne gauche « Catalogue » (environ 25 %) — groupes avec titre gris : « Procès-verbaux » (« PV des notes », « PV semestriel de …
- [ ] 2. Interface (maquette V35) — zone 3 : Colonne centrale « Paramètres » — en-tête « Paramètres » + badge du document (« PV des notes ») ; champs selon le document …
- [ ] 2. Interface (maquette V35) — zone 4 : Colonne droite « Aperçu · Page 1 » — badge du format (« A4 Paysage » ou « A4 Portrait ») ; image de la première page renvoyée …
- [ ] 2. Interface (maquette V35) — zone 5 : Carte « Mes dernières éditions » (pleine largeur) — à droite « 4 documents récents » ; colonnes Document, Paramètres (« 2026-2027 · Normale …

**Détail de T466**

- [ ] Générer le PDF
- [ ] Imprimer
- [ ] Télécharger (Mes dernières éditions)
- [ ] Exporter Excel (types qui le permettent)
- [ ] Vérifier un document

**Détail de T468**

- [ ] CA-E17-03 — Un profil ne voit que les documents qu'il peut éditer (Unitaire (rendu du catalogue) + fonctionnel par profil) — test « É-17 critère 3 — catalogue filtré »
- [ ] CA-E17-04 — « Édition définitive » désactivée avec la raison selon l'état (Unitaire) — test « É-17 critère 4 — édition définitive »
- [ ] CA-E17-08 — Le lancement propose la langue (Unitaire) — test « É-17 critère 8 — langue »
- [ ] CA-E17-11 — Référence inconnue : « Aucun document édité sous cette référence. » ; référence connue : empreinte … (Unitaire) — test « É-17 critère 11 — vérification »
- [ ] CA-E17-13 — Document long : barre d'avancement puis notification (Unitaire) — test « É-17 critère 13 — tâche différée »
- [ ] CA-E17-14 — Le formulaire de paramètres est construit depuis la déclaration du catalogue (Unitaire) — test « É-17 critère 14 — paramètres déclarés »

**Détail de T469**

- [ ] CA-E17-03 — Un profil ne voit que les documents qu'il peut éditer (Unitaire (rendu du catalogue) + fonctionnel par profil) — test « É-17 critère 3 — catalogue filtré »
- [ ] CA-E17-12 — Conformité à V35 (trois colonnes, catalogue groupé, aperçu, dernières éditions) (Fonctionnel (comparaison visuelle)) — test « É-17 critère 12 — maquette V35 »

## É-19 — Enseignants et affectations (T490 à T524)

Fiche : `ecrans/E19-enseignants-affectations.md`. Dépendances : socle T001 à T099.

| Tâche | Intitulé | Fichiers | Dépend de | Fait quand | Statut |
|---|---|---|---|---|---|
| T490 | Schémas Zod des échanges de l'écran dans `packages/contrats` (formes de `contrats-api.md` et de la fiche), avec tests de schéma | `packages/contrats/src/` | T099 | revue faite, barrières de qualité vertes | À faire |
| T491 | Gestionnaires du serveur fictif et données fictives de l'écran, y compris les erreurs prévues par la fiche | `apps/web/src/mocks/handlers/` | T490 | revue faite, barrières de qualité vertes | À faire |
| T492 | Crochets d'accès aux données (lectures, écritures, clés, invalidations de `contrats-api.md`) | `apps/web/src/api/` | T491 | revue faite, barrières de qualité vertes | À faire |
| T493 | Clés de traduction françaises et anglaises de tous les textes de la fiche | `packages/contrats/i18n/` | T492 | revue faite, barrières de qualité vertes | À faire |
| T494 | Route, garde de droits, chargement paresseux et squelette de page | `apps/web/src/routeur.tsx`, `apps/web/src/ecrans/E19-enseignants-affectations/Page.tsx` | T493 | revue faite, barrières de qualité vertes | À faire |
| T495 | Interface fidèle à la maquette, zone par zone | `apps/web/src/ecrans/E19-enseignants-affectations/` | T494 | chaque zone listée est présente avec ses textes exacts | À faire |
| T496 | Actions, conditions, raisons de désactivation et appels | idem | T494 | chaque action listée fonctionne avec le serveur fictif | À faire |
| T497 | États de la page : chargement, vide, erreur, lecture seule, hors ligne (bandeaux du cadre commun) | idem | T496 | revue faite, barrières de qualité vertes | À faire |
| T498 | Tests unitaires et d'intégration des critères d'acceptation | `apps/web/src/ecrans/E19-enseignants-affectations/*.test.tsx` | T496 | tous les critères listés sont verts | À faire |
| T499 | Tests fonctionnels Playwright des critères d'acceptation (étiquette `@phase1`, `@fumee` si indiqué) | `tests/fonctionnels/e19-enseignants-affectations.spec.ts` | T497 | tous les critères listés sont verts sur la pile complète | À faire |
| T500 | Analyse d'accessibilité axe-core de l'écran (zéro violation grave ou critique) et parcours complet au clavier | idem | T499 | revue faite, barrières de qualité vertes | À faire |
| T501 | Capture d'écran comparée à la maquette (relecture visuelle, écarts notés dans la fiche) | `docs/guide-frontend/captures/` | T500 | revue faite, barrières de qualité vertes | À faire |
| T502 | Étape du guide pas à pas mise à jour : ce qui a été fait, comment le vérifier, écarts | `docs/guide-frontend/` | T501 | revue faite, barrières de qualité vertes | À faire |
| T503 | Mise à jour de `tasks.md` (statut) et des questions ouvertes de la fiche ; demande de fusion | `docs/specs/` | T502 | revue faite, barrières de qualité vertes | À faire |
| T504 à T524 | Réservées aux tâches découvertes pendant la réalisation (à numéroter dans l'ordre) | — | — | — | — |

**Détail de T495**

- [ ] 1. Liste des enseignants (maquette V10) — zone 1 : Fil d'Ariane — « Accueil / Paramétrage / Enseignants »
- [ ] 1. Liste des enseignants (maquette V10) — zone 2 : Titre et boutons — « Enseignants » ; à droite « Imprimer » (contour), « Exporter Excel » (contour), « Nouvel …
- [ ] 1. Liste des enseignants (maquette V10) — zone 3 : Carte de recherche — champ « Rechercher par nom, grade, département ou matière… » ; à droite « 42 enseignants …
- [ ] 1. Liste des enseignants (maquette V10) — zone 4 : Tableau — colonnes : Nom et prénoms (« NGONO Paul »), Grade, Département, Matières de l'année …
- [ ] 1.2 Fenêtre de création ou de modification (V48, `FenetreFormulaire` lg) — zone 1 : Titre — icône personne + « Nouvel enseignant » (ou « Modifier l'enseignant NGONO Paul »)
- [ ] 1.2 Fenêtre de création ou de modification (V48, `FenetreFormulaire` lg) — zone 2 : Bandeau de doublon — avertissement « ⚠ Un enseignant NGONO Paul existe déjà (ENS-0098). Est-ce la même …
- [ ] 1.2 Fenêtre de création ou de modification (V48, `FenetreFormulaire` lg) — zone 3 : Ligne 1 — « Identifiant de l'enseignant * » (« ENS-0142 »), « Nom * », « Prénoms * »
- [ ] 1.2 Fenêtre de création ou de modification (V48, `FenetreFormulaire` lg) — zone 4 : Ligne 2 — « Grade » (liste), « Département » (liste)
- [ ] 1.2 Fenêtre de création ou de modification (V48, `FenetreFormulaire` lg) — zone 5 : Ligne 3 — « Téléphone », « Courriel », interrupteur « Actif »
- [ ] 1.2 Fenêtre de création ou de modification (V48, `FenetreFormulaire` lg) — zone 6 : Encart « Compte utilisateur » — « Compte lié : **ngono.p** (ou Aucun compte) » ; bouton contour « Demander la création …
- [ ] 1.2 Fenêtre de création ou de modification (V48, `FenetreFormulaire` lg) — zone 7 : Onglets — « Fiche » et « Affectations (en modification · lecture seule) » ; tableau Année, Matière, …
- [ ] 1.2 Fenêtre de création ou de modification (V48, `FenetreFormulaire` lg) — zone 8 : Information — « ⓘ Un enseignant qui a des affectations ne peut pas être supprimé ; désactivez-le après …
- [ ] 1.2 Fenêtre de création ou de modification (V48, `FenetreFormulaire` lg) — zone 9 : Pied — « Annuler », « Enregistrer » (icône disquette)
- [ ] 2.1 En-tête et filtres — zone 1 : Fil d'Ariane — « Accueil / Paramétrage / Enseignants / Affectation des enseignements »
- [ ] 2.1 En-tête et filtres — zone 2 : Titre — « Affectation des enseignements »
- [ ] 2.1 En-tête et filtres — zone 3 : Barre de boutons — « Reprendre les affectations de 2025-2026 » (contour, icône historique ; gestionnaire de …
- [ ] 2.1 En-tête et filtres — zone 4 : Carte de filtres — « Année », « Cycle », « Niveau », « Spécialité » (« CCA – Comptabilité contrôle audit »), …
- [ ] 2.1 En-tête et filtres — zone 5 : Contrôle segmenté (fiche) — « Par matière \| Par enseignant » au-dessus du tableau
- [ ] 2.3 Panneau « Affecter un enseignant » (droite, environ 35 %) — zone 1 : Titre — « Affecter un enseignant » ; dessous « ECO3251 · Entrepreneuriat et création d'entreprise …
- [ ] 2.3 Panneau « Affecter un enseignant » (droite, environ 35 %) — zone 2 : Champ — « Enseignant » : recherche sans accents (« Dr. Ateba Paul — Chargé de Cours (Sc. Gestion) …
- [ ] 2.3 Panneau « Affecter un enseignant » (droite, environ 35 %) — zone 3 : Champ — « Rôle » (« Responsable », « Co-intervenant », « Chargé de TD »)
- [ ] 2.3 Panneau « Affecter un enseignant » (droite, environ 35 %) — zone 4 : Bandeau d'erreur (si rôle Responsable et responsable existant) — « ⓘ Cette matière a déjà un responsable (M. ATANGANA, depuis le 01/10/2026). Clôturez son …
- [ ] 2.3 Panneau « Affecter un enseignant » (droite, environ 35 %) — zone 5 : Ligne — « Groupe de TD » (liste « Tous (CM) », « Groupe A »…), « Volume horaire » (« 36 h »)
- [ ] 2.3 Panneau « Affecter un enseignant » (droite, environ 35 %) — zone 6 : Champ — « Date de début » (date)
- [ ] 2.3 Panneau « Affecter un enseignant » (droite, environ 35 %) — zone 7 : Case — « Affecter aussi dans les 4 autres spécialités de L3 qui ont cette matière » ; dessous la …
- [ ] 2.3 Panneau « Affecter un enseignant » (droite, environ 35 %) — zone 8 : Pied — « Annuler », « Enregistrer l'affectation » (plein)

**Détail de T496**

- [ ] Proposer (Enregistrer l'affectation)
- [ ] Valider la sélection
- [ ] Refuser en lot
- [ ] Remplacer
- [ ] Annuler
- [ ] Reprendre les affectations de l'année précédente

**Détail de T498**

- [ ] CA-E19-02 — L'enseignant ne voit que sa fiche (Unitaire + fonctionnel) — test « É-19 critère 2 — fiche de l'enseignant »
- [ ] CA-E19-03 — Second responsable : message du serveur affiché dans le panneau (Unitaire) — test « É-19 critère 3 — responsable existant »
- [ ] CA-E19-05 — Case cochée sur ECO3251 : 5 affectations, une par formation (Unitaire (corps de la requête) + fonctionnel) — test « É-19 critère 5 — affectation étendue »
- [ ] CA-E19-07 — « 3 matières sans responsable » signalé dans É-03, sans bloquer (Unitaire) — test « É-19 critère 7 — signal dans la maquette »
- [ ] CA-E19-09 — Doublon nom et prénoms signalé sans bloquer (Unitaire) — test « É-19 critère 9 — doublon »
- [ ] CA-E19-10 — Désactiver un enseignant avec affectations en cours refusé (Unitaire) — test « É-19 critère 10 — désactivation »

**Détail de T499**

- [ ] CA-E19-02 — L'enseignant ne voit que sa fiche (Unitaire + fonctionnel) — test « É-19 critère 2 — fiche de l'enseignant »
- [ ] CA-E19-04 — Après clôture d'une affectation de chargé de TD, la matière disparaît de É-09 pour l'enseignant (Fonctionnel sur le vrai serveur) — test « É-19 critère 4 — périmètre après clôture »
- [ ] CA-E19-05 — Case cochée sur ECO3251 : 5 affectations, une par formation (Unitaire (corps de la requête) + fonctionnel) — test « É-19 critère 5 — affectation étendue »
- [ ] CA-E19-08 — Conformité à V10, V43, V48 (Fonctionnel (comparaison visuelle)) — test « É-19 critère 8 — maquettes V10 V43 V48 »

## É-20 — Comptes, journal et système (T525 à T564)

Fiche : `ecrans/E20-comptes-journal.md`. Dépendances : socle T001 à T099.

| Tâche | Intitulé | Fichiers | Dépend de | Fait quand | Statut |
|---|---|---|---|---|---|
| T525 | Schémas Zod des échanges de l'écran dans `packages/contrats` (formes de `contrats-api.md` et de la fiche), avec tests de schéma | `packages/contrats/src/` | T099 | revue faite, barrières de qualité vertes | À faire |
| T526 | Gestionnaires du serveur fictif et données fictives de l'écran, y compris les erreurs prévues par la fiche | `apps/web/src/mocks/handlers/` | T525 | revue faite, barrières de qualité vertes | À faire |
| T527 | Crochets d'accès aux données (lectures, écritures, clés, invalidations de `contrats-api.md`) | `apps/web/src/api/` | T526 | revue faite, barrières de qualité vertes | À faire |
| T528 | Clés de traduction françaises et anglaises de tous les textes de la fiche | `packages/contrats/i18n/` | T527 | revue faite, barrières de qualité vertes | À faire |
| T529 | Route, garde de droits, chargement paresseux et squelette de page | `apps/web/src/routeur.tsx`, `apps/web/src/ecrans/E20-comptes-journal/Page.tsx` | T528 | revue faite, barrières de qualité vertes | À faire |
| T530 | Interface fidèle à la maquette, zone par zone | `apps/web/src/ecrans/E20-comptes-journal/` | T529 | chaque zone listée est présente avec ses textes exacts | À faire |
| T531 | Actions, conditions, raisons de désactivation et appels | idem | T529 | chaque action listée fonctionne avec le serveur fictif | À faire |
| T532 | États de la page : chargement, vide, erreur, lecture seule, hors ligne (bandeaux du cadre commun) | idem | T531 | revue faite, barrières de qualité vertes | À faire |
| T533 | Tests unitaires et d'intégration des critères d'acceptation | `apps/web/src/ecrans/E20-comptes-journal/*.test.tsx` | T531 | tous les critères listés sont verts | À faire |
| T534 | Tests fonctionnels Playwright des critères d'acceptation (étiquette `@phase1`, `@fumee` si indiqué) | `tests/fonctionnels/e20-comptes-journal.spec.ts` | T532 | tous les critères listés sont verts sur la pile complète | À faire |
| T535 | Analyse d'accessibilité axe-core de l'écran (zéro violation grave ou critique) et parcours complet au clavier | idem | T534 | revue faite, barrières de qualité vertes | À faire |
| T536 | Capture d'écran comparée à la maquette (relecture visuelle, écarts notés dans la fiche) | `docs/guide-frontend/captures/` | T535 | revue faite, barrières de qualité vertes | À faire |
| T537 | Étape du guide pas à pas mise à jour : ce qui a été fait, comment le vérifier, écarts | `docs/guide-frontend/` | T536 | revue faite, barrières de qualité vertes | À faire |
| T538 | Mise à jour de `tasks.md` (statut) et des questions ouvertes de la fiche ; demande de fusion | `docs/specs/` | T537 | revue faite, barrières de qualité vertes | À faire |
| T539 à T564 | Réservées aux tâches découvertes pendant la réalisation (à numéroter dans l'ordre) | — | — | — | — |

**Détail de T530**

- [ ] 1. Comptes — liste (maquette V37) — zone 1 : Fil d'Ariane — « Accueil / Paramétrage / Comptes » (rubrique Administration)
- [ ] 1. Comptes — liste (maquette V37) — zone 2 : Titre et bouton — « Comptes » ; à droite « Nouveau compte » (plein, icône personne +)
- [ ] 1. Comptes — liste (maquette V37) — zone 3 : Carte « Comptes utilisateurs » (gauche, environ 60 %) — en-tête : titre + « 6 comptes · 4 actifs » ; filtres en pastilles « Statut : Tous \| …
- [ ] 1. Comptes — liste (maquette V37) — zone 4 : Tableau — colonnes : Identifiant (vert), Nom, Profils (badges : « Opérateur de saisie » vert …
- [ ] 1. Comptes — liste (maquette V37) — zone 5 : Panneau « Affecter un profil » (droite, environ 40 %) — ouvert au clic d'une ligne ; voir 1.1
- [ ] 1.1 Panneau « Affecter un profil » (V37) — zone 1 : Titre — « Affecter un profil » ; dessous « j.tamo · TAMO Jean-Claude » ; badge d'état « Actif »
- [ ] 1.1 Panneau « Affecter un profil » (V37) — zone 2 : Liste « Profils attribués » — une ligne par profil avec pastille ronde : cochée verte (attribué), vide (non attribué) ; …
- [ ] 1.1 Panneau « Affecter un profil » (V37) — zone 3 : Bandeau d'incompatibilité — « ⊘ Cet utilisateur est opérateur de saisie : il ne peut pas être aussi responsable des …
- [ ] 1.1 Panneau « Affecter un profil » (V37) — zone 4 : Périmètre — « Niveaux » (liste multiple, « L1–L2 SEG »), « Matières » (liste multiple, « MAE1406, …
- [ ] 1.1 Panneau « Affecter un profil » (V37) — zone 5 : Bouton — « Enregistrer les profils » (désactivé tant qu'un conflit existe)
- [ ] 1.1 Panneau « Affecter un profil » (V37) — zone 6 : Pied — « Réinitialiser le mot de passe » (contour, icône) ; « Bloquer » (contour rouge)
- [ ] 2. Fenêtre « Nouveau compte » / « Modifier le compte » (maquette V47, `FenetreFormulaire` lg) — zone 1 : Titre — « Nouveau compte » + badge « Réservé à l'administrateur » ; en modification « Modifier le …
- [ ] 2. Fenêtre « Nouveau compte » / « Modifier le compte » (maquette V47, `FenetreFormulaire` lg) — zone 2 : Bloc « Identité » — à droite indicateur « ✓ Compte actif » ; « Identifiant * » (« a.ngono » ; aide sous le …
- [ ] 2. Fenêtre « Nouveau compte » / « Modifier le compte » (maquette V47, `FenetreFormulaire` lg) — zone 3 : Bloc « Profils » — à droite « Dates de validité et périmètre facultatif » ; une carte par profil (ordre du …
- [ ] 2. Fenêtre « Nouveau compte » / « Modifier le compte » (maquette V47, `FenetreFormulaire` lg) — zone 4 : Bloc « Mot de passe » — « Un mot de passe provisoire sera généré et affiché une seule fois ; l'utilisateur le …
- [ ] 2. Fenêtre « Nouveau compte » / « Modifier le compte » (maquette V47, `FenetreFormulaire` lg) — zone 5 : Pied — « Annuler » ; « Créer le compte » (plein, icône personne +) ou « Enregistrer »
- [ ] 3. Fenêtre de détail d'un compte (maquette V52, `FenetreDetail` lg) — zone 1 : Titre — « Compte jc.mbarga » + badge d'état (« Actif », « Désactivé », « Bloqué jusqu'à 10:45 », …
- [ ] 3. Fenêtre de détail d'un compte (maquette V52, `FenetreDetail` lg) — zone 2 : Onglets — « Informations et profils », « Historique du compte »
- [ ] 3. Fenêtre de détail d'un compte (maquette V52, `FenetreDetail` lg) — zone 3 : Carte « IDENTITÉ » — Identifiant, Nom, Courriel, Téléphone, Langue, Enseignant associé
- [ ] 3. Fenêtre de détail d'un compte (maquette V52, `FenetreDetail` lg) — zone 4 : Carte « CONNEXION ET SÉCURITÉ » — Dernière connexion ; Double authentification (« Activée » / « Non activée », phase …
- [ ] 3. Fenêtre de détail d'un compte (maquette V52, `FenetreDetail` lg) — zone 5 : Carte « PROFILS, VALIDITÉ ET PÉRIMÈTRE » — une ligne par profil : « Opérateur de saisie des en-têtes — Du 01/10/2026 au 30/09/2027 · …
- [ ] 3. Fenêtre de détail d'un compte (maquette V52, `FenetreDetail` lg) — zone 6 : Carte « HISTORIQUE DU COMPTE » — Date, Événement (« Réinitialisation du mot de passe », « Réactivation du compte », « …
- [ ] 3. Fenêtre de détail d'un compte (maquette V52, `FenetreDetail` lg) — zone 7 : Pied selon l'état — voir tableau
- [ ] 5. Journal (maquette V38) — `/administration/journal` — zone 1 : Fil d'Ariane et titre — « Accueil / Paramétrage / Journal » ; « Journal » ; à droite « Exporter » (plein, icône …
- [ ] 5. Journal (maquette V38) — `/administration/journal` — zone 2 : Carte de filtres — « Période » (plage de dates, « 01/02/2027 – 20/02/2027 »), « Utilisateur » (« Tous les …
- [ ] 5. Journal (maquette V38) — `/administration/journal` — zone 3 : Carte — en-tête « 🔒 Journal des opérations (lecture seule) » ; à droite « 7 entrées affichées »
- [ ] 5. Journal (maquette V38) — `/administration/journal` — zone 4 : Tableau — Date et heure, Utilisateur (vert), Action (badge coloré selon la famille : or « Note …

**Détail de T531**

- [ ] Créer
- [ ] Modifier
- [ ] Désactiver
- [ ] Activer
- [ ] Supprimer
- [ ] Réinitialiser le mot de passe
- [ ] Débloquer
- [ ] Affecter, retirer un profil
- [ ] Valider un profil sensible

**Détail de T533**

- [ ] CA-E20-01 — Opérateur de saisie des notes incompatible avec opérateur de saisie des en-têtes et avec … (Unitaire) — test « É-20 critère 1 — incompatibilités »
- [ ] CA-E20-02 — Cumul gestionnaire de scolarité et responsable des examens : motif obligatoire (Unitaire) — test « É-20 critère 2 — cumul sous condition »
- [ ] CA-E20-03 — L'administrateur n'a aucune entrée de menu vers les écrans de notes ; adresse → « Accès refusé » (Unitaire + fonctionnel) — test « É-20 critère 3 — administrateur sans notes »
- [ ] CA-E20-04 — Journal sans action d'écriture (Unitaire) — test « É-20 critère 4 — journal en lecture »
- [ ] CA-E20-05 — Profil fictif ajouté à la réponse de `GET /habilitations` : il apparaît dans la liste sans changer … (Unitaire) — test « É-20 critère 5 — profils pilotés par le serveur »
- [ ] CA-E20-06 — Désactiver : motif obligatoire, état mis à jour (Unitaire) — test « É-20 critère 6 — désactivation »
- [ ] CA-E20-07 — Suppression : texte selon le compte (jamais servi ou déjà servi) ; bouton actif seulement après … (Unitaire) — test « É-20 critère 7 — suppression »
- [ ] CA-E20-08 — Propre compte et dernier administrateur actif : boutons grisés avec raison (Unitaire) — test « É-20 critère 8 — garde-fous »
- [ ] CA-E20-09 — Mot de passe provisoire affiché une seule fois ; absent de tout stockage (Unitaire) — test « É-20 critère 9 — mot de passe provisoire »

**Détail de T534**

- [ ] CA-E20-03 — L'administrateur n'a aucune entrée de menu vers les écrans de notes ; adresse → « Accès refusé » (Unitaire + fonctionnel) — test « É-20 critère 3 — administrateur sans notes »
- [ ] CA-E20-10 — Conformité à V37, V38, V47, V52 (Fonctionnel (comparaison visuelle)) — test « É-20 critère 10 — maquettes V37 V38 V47 V52 »
- [ ] CA-E20-11 — Création de compte de bout en bout puis première connexion avec changement imposé (Fonctionnel `@fumee @phase1`) — test « É-20 critère 11 — création et première connexion »

## É-21 — Paramètres de l'établissement (T565 à T594)

Fiche : `ecrans/E21-parametres-etablissement.md`. Dépendances : socle T001 à T099.

| Tâche | Intitulé | Fichiers | Dépend de | Fait quand | Statut |
|---|---|---|---|---|---|
| T565 | Schémas Zod des échanges de l'écran dans `packages/contrats` (formes de `contrats-api.md` et de la fiche), avec tests de schéma | `packages/contrats/src/` | T099 | revue faite, barrières de qualité vertes | À faire |
| T566 | Gestionnaires du serveur fictif et données fictives de l'écran, y compris les erreurs prévues par la fiche | `apps/web/src/mocks/handlers/` | T565 | revue faite, barrières de qualité vertes | À faire |
| T567 | Crochets d'accès aux données (lectures, écritures, clés, invalidations de `contrats-api.md`) | `apps/web/src/api/` | T566 | revue faite, barrières de qualité vertes | À faire |
| T568 | Clés de traduction françaises et anglaises de tous les textes de la fiche | `packages/contrats/i18n/` | T567 | revue faite, barrières de qualité vertes | À faire |
| T569 | Route, garde de droits, chargement paresseux et squelette de page | `apps/web/src/routeur.tsx`, `apps/web/src/ecrans/E21-parametres-etablissement/Page.tsx` | T568 | revue faite, barrières de qualité vertes | À faire |
| T570 | Interface fidèle à la maquette, zone par zone | `apps/web/src/ecrans/E21-parametres-etablissement/` | T569 | chaque zone listée est présente avec ses textes exacts | À faire |
| T571 | Actions, conditions, raisons de désactivation et appels | idem | T569 | chaque action listée fonctionne avec le serveur fictif | À faire |
| T572 | États de la page : chargement, vide, erreur, lecture seule, hors ligne (bandeaux du cadre commun) | idem | T571 | revue faite, barrières de qualité vertes | À faire |
| T573 | Tests unitaires et d'intégration des critères d'acceptation | `apps/web/src/ecrans/E21-parametres-etablissement/*.test.tsx` | T571 | tous les critères listés sont verts | À faire |
| T574 | Tests fonctionnels Playwright des critères d'acceptation (étiquette `@phase1`, `@fumee` si indiqué) | `tests/fonctionnels/e21-parametres-etablissement.spec.ts` | T572 | tous les critères listés sont verts sur la pile complète | À faire |
| T575 | Analyse d'accessibilité axe-core de l'écran (zéro violation grave ou critique) et parcours complet au clavier | idem | T574 | revue faite, barrières de qualité vertes | À faire |
| T576 | Capture d'écran comparée à la maquette (relecture visuelle, écarts notés dans la fiche) | `docs/guide-frontend/captures/` | T575 | revue faite, barrières de qualité vertes | À faire |
| T577 | Étape du guide pas à pas mise à jour : ce qui a été fait, comment le vérifier, écarts | `docs/guide-frontend/` | T576 | revue faite, barrières de qualité vertes | À faire |
| T578 | Mise à jour de `tasks.md` (statut) et des questions ouvertes de la fiche ; demande de fusion | `docs/specs/` | T577 | revue faite, barrières de qualité vertes | À faire |
| T579 à T594 | Réservées aux tâches découvertes pendant la réalisation (à numéroter dans l'ordre) | — | — | — | — |

**Détail de T570**

- [ ] 2. Structure commune (V04 et V05) — zone 1 : Fil d'Ariane — « Accueil / Paramétrage / Paramètres de l'établissement »
- [ ] 2. Structure commune (V04 et V05) — zone 2 : Titre — « Paramètres de l'établissement » + badge de statut de la version affichée (« Brouillon …
- [ ] 2. Structure commune (V04 et V05) — zone 3 : Onglets — « Identité et en-tête », « Signataires », « Pied de page » (souligné or)
- [ ] 2. Structure commune (V04 et V05) — zone 4 : Disposition — formulaire à gauche (environ 60 %) ; à droite « Aperçu en direct » (environ 40 %) avec …
- [ ] 2. Structure commune (V04 et V05) — zone 5 : Barre d'actions en bas, pleine largeur — « Enregistrer le brouillon » (gris), « Soumettre pour validation » (plein vert ; …
- [ ] 2. Structure commune (V04 et V05) — zone 6 : Historique (fiche) — lien « Historique des versions » sous les onglets : fenêtre lg (version, date d'effet, …
- [ ] 5. Onglet « Signataires » (maquette V05) — zone 1 : Tableau des types de document — colonnes : Type de document, Signataires (ordre d'affichage) (« 1. Président du jury · 2. …
- [ ] 5. Onglet « Signataires » (maquette V05) — zone 2 : Ligne ouverte (« PV des notes ») — sous la ligne, liste ordonnée des signataires : numéro, qualité en gras (« Le Président …
- [ ] 5. Onglet « Signataires » (maquette V05) — zone 3 : Lignes fermées — PV semestriel de synthèse (« 1. LE DOYEN »), PV annuel de synthèse (« 1. LE DOYEN »), …
- [ ] 5. Onglet « Signataires » (maquette V05) — zone 4 : Aperçu « Aperçu — Bas de page du PV » + badge du type (« PV des notes … — fin de tableau d'exemple, « Fait à Ebolowa, le ___ / ___ / 2026 », cadres de signature …

**Détail de T571**

- [ ] Enregistrer le brouillon
- [ ] Déposer un logo
- [ ] Soumettre pour validation
- [ ] Valider

**Détail de T573**

- [ ] CA-E21-03 — Logo de 150 × 150 refusé avec le message, sans envoi (Unitaire) — test « É-21 critère 3 — taille du logo »
- [ ] CA-E21-07 — Disposition par défaut : français à gauche, logo au centre, anglais à droite (Unitaire (valeur par défaut)) — test « É-21 critère 7 — disposition par défaut »
- [ ] CA-E21-09 — Pied de page et mentions par type modifiables ; aperçu selon le type choisi (Unitaire) — test « É-21 critère 9 — pied de page »
- [ ] CA-E21-10 — Signataires : ajout, ordre, suppression ; aperçu mis à jour (Unitaire) — test « É-21 critère 10 — signataires »
- [ ] CA-E21-11 — Le gestionnaire de scolarité n'a pas « Valider » ; le responsable de la faculté ne modifie pas (Unitaire) — test « É-21 critère 11 — séparation des rôles »

**Détail de T574**

- [ ] CA-E21-01 — Après validation d'une nouvelle version, trois types de document édités portent le nouvel en-tête (Fonctionnel sur le vrai serveur) — test « É-21 critère 1 — en-tête appliqué »
- [ ] CA-E21-04 — 8 lignes de 60 caractères : aucun texte coupé dans l'aperçu (contrôle visuel sur l'image du serveur) (Fonctionnel) — test « É-21 critère 4 — en-tête long »
- [ ] CA-E21-12 — Conformité à V04 et V05 (Fonctionnel (comparaison visuelle)) — test « É-21 critère 12 — maquettes V04 V05 »

## É-27 — Paramétrage par modèle Excel (T595 à T624)

Fiche : `ecrans/E27-parametrage-excel.md`. Dépendances : socle T001 à T099.

| Tâche | Intitulé | Fichiers | Dépend de | Fait quand | Statut |
|---|---|---|---|---|---|
| T595 | Schémas Zod des échanges de l'écran dans `packages/contrats` (formes de `contrats-api.md` et de la fiche), avec tests de schéma | `packages/contrats/src/` | T099 | revue faite, barrières de qualité vertes | À faire |
| T596 | Gestionnaires du serveur fictif et données fictives de l'écran, y compris les erreurs prévues par la fiche | `apps/web/src/mocks/handlers/` | T595 | revue faite, barrières de qualité vertes | À faire |
| T597 | Crochets d'accès aux données (lectures, écritures, clés, invalidations de `contrats-api.md`) | `apps/web/src/api/` | T596 | revue faite, barrières de qualité vertes | À faire |
| T598 | Clés de traduction françaises et anglaises de tous les textes de la fiche | `packages/contrats/i18n/` | T597 | revue faite, barrières de qualité vertes | À faire |
| T599 | Route, garde de droits, chargement paresseux et squelette de page | `apps/web/src/routeur.tsx`, `apps/web/src/ecrans/E27-parametrage-excel/Page.tsx` | T598 | revue faite, barrières de qualité vertes | À faire |
| T600 | Interface fidèle à la maquette, zone par zone | `apps/web/src/ecrans/E27-parametrage-excel/` | T599 | chaque zone listée est présente avec ses textes exacts | À faire |
| T601 | Actions, conditions, raisons de désactivation et appels | idem | T599 | chaque action listée fonctionne avec le serveur fictif | À faire |
| T602 | États de la page : chargement, vide, erreur, lecture seule, hors ligne (bandeaux du cadre commun) | idem | T601 | revue faite, barrières de qualité vertes | À faire |
| T603 | Tests unitaires et d'intégration des critères d'acceptation | `apps/web/src/ecrans/E27-parametrage-excel/*.test.tsx` | T601 | tous les critères listés sont verts | À faire |
| T604 | Tests fonctionnels Playwright des critères d'acceptation (étiquette `@phase1`, `@fumee` si indiqué) | `tests/fonctionnels/e27-parametrage-excel.spec.ts` | T602 | tous les critères listés sont verts sur la pile complète | À faire |
| T605 | Analyse d'accessibilité axe-core de l'écran (zéro violation grave ou critique) et parcours complet au clavier | idem | T604 | revue faite, barrières de qualité vertes | À faire |
| T606 | Capture d'écran comparée à la maquette (relecture visuelle, écarts notés dans la fiche) | `docs/guide-frontend/captures/` | T605 | revue faite, barrières de qualité vertes | À faire |
| T607 | Étape du guide pas à pas mise à jour : ce qui a été fait, comment le vérifier, écarts | `docs/guide-frontend/` | T606 | revue faite, barrières de qualité vertes | À faire |
| T608 | Mise à jour de `tasks.md` (statut) et des questions ouvertes de la fiche ; demande de fusion | `docs/specs/` | T607 | revue faite, barrières de qualité vertes | À faire |
| T609 à T624 | Réservées aux tâches découvertes pendant la réalisation (à numéroter dans l'ordre) | — | — | — | — |

**Détail de T600**

- [ ] 2. Page principale (maquette V50) — zone 1 : Fil d'Ariane et titre — « Accueil / Paramétrage / Paramétrage par fichier Excel » ; « Paramétrage par fichier …
- [ ] 2. Page principale (maquette V50) — zone 2 : Bandeau d'information (vert pâle) — « ⓘ Faites tout le paramétrage de l'année dans un seul classeur : téléchargez le modèle, …
- [ ] 2. Page principale (maquette V50) — zone 3 : Carte « Générer le modèle » — à droite « Classeur Excel multi-feuilles (.xlsx) »
- [ ] 2. Page principale (maquette V50) — zone 4 : Carte « Charger un modèle rempli » — à droite indicateur d'étapes « ① Dépôt › ② Analyse › ③ Application » ; zone de dépôt en …
- [ ] 2. Page principale (maquette V50) — zone 5 : Carte « Historique des chargements » — à droite « 3 opérations récentes » ; colonnes Date, Auteur, Fichier, Année, Résultat …
- [ ] 3. Analyse et application (maquette V51, `/parametrage/fichier/:lotId`) — zone 1 : Titre et étapes — « Paramétrage par fichier Excel » ; à droite « ✓ Dépôt › ② Analyse › ③ Application »
- [ ] 3. Analyse et application (maquette V51, `/parametrage/fichier/:lotId`) — zone 2 : Bandeau de synthèse — icône tableur + « Parametrage_2026-2027.xlsx · 14 feuilles · 312 lignes » ; badges « 41 …
- [ ] 3. Analyse et application (maquette V51, `/parametrage/fichier/:lotId`) — zone 3 : Onglets par feuille — « Matières (4 erreurs) », « UE (1 erreur) », « Règles (2 modifications) », « Formations …
- [ ] 3. Analyse et application (maquette V51, `/parametrage/fichier/:lotId`) — zone 4 : Filtres de l'onglet — pastilles « Toutes », « Créations », « Modifications », « Désactivations », « Erreurs (4) …
- [ ] 3. Analyse et application (maquette V51, `/parametrage/fichier/:lotId`) — zone 5 : Tableau de la feuille (exemple Matières) — Ligne (numéro de ligne du classeur), Code UE, Code, Intitulé, Crédits (pour une …
- [ ] 3. Analyse et application (maquette V51, `/parametrage/fichier/:lotId`) — zone 6 : Encart « Validations qui seront demandées » (droite) — icône bouclier ; cartes : « Jeu de règles — Responsable des examens », « En-tête et …
- [ ] 3. Analyse et application (maquette V51, `/parametrage/fichier/:lotId`) — zone 7 : Barre du bas — à gauche « ⤓ Télécharger le rapport (classeur annoté) » (contour) et « Abandonner » …

**Détail de T601**

- [ ] Télécharger le modèle
- [ ] Déposer un classeur
- [ ] Télécharger le rapport
- [ ] Abandonner
- [ ] Appliquer le paramétrage

**Détail de T603**

- [ ] CA-E27-03 — Une seule erreur : « Appliquer » désactivé avec la raison (Unitaire) — test « É-27 critère 3 — erreur bloquante »
- [ ] CA-E27-04 — Après application : validations annoncées (Unitaire) — test « É-27 critère 4 — validations demandées »
- [ ] CA-E27-05 — Colonne supprimée ou renommée : refus à l'analyse avec le message (Unitaire (affichage) + vrai serveur) — test « É-27 critère 5 — structure »
- [ ] CA-E27-07 — Gestionnaire de scolarité : feuille « Comptes » grisée et signalée ; administrateur : seule la … (Unitaire) — test « É-27 critère 7 — feuilles selon le profil »
- [ ] CA-E27-12 — Fichier non .xlsx ou de plus de 10 Mo refusé avant l'envoi (Unitaire) — test « É-27 critère 12 — contrôle du fichier »

**Détail de T604**

- [ ] CA-E27-01 — Modèle vide rechargé sans modification : « 0 création, 0 modification », aucune erreur (Fonctionnel sur le vrai serveur) — test « É-27 critère 1 — aller-retour vide »
- [ ] CA-E27-02 — Modèle pré-rempli rechargé sans modification : 0 modification ; une cellule modifiée : exactement … (Fonctionnel sur le vrai serveur) — test « É-27 critère 2 — aller-retour pré-rempli »
- [ ] CA-E27-05 — Colonne supprimée ou renommée : refus à l'analyse avec le message (Unitaire (affichage) + vrai serveur) — test « É-27 critère 5 — structure »
- [ ] CA-E27-11 — Conformité à V50 et V51 (Fonctionnel (comparaison visuelle)) — test « É-27 critère 11 — maquettes V50 V51 »

## Éditions (T625 à T674)

### G1 — Procès-verbal des notes par matière (T625 à T644) — fiche `editions/G1-pv-notes-matiere.md`

| Tâche | Intitulé | Fichiers | Dépend de | Fait quand | Statut |
|---|---|---|---|---|---|
| T625 | Fenêtre de paramètres du procès-verbal dans É-17 : choix « Unité d'enseignement » ou « Matière », valeur, langue, format, case « Édition définitive » (désactivée avec raison) | `ecrans/E17-centre-editions/` | T460 à T473 | CA-G1-01 vert | À faire |
| T626 | Aperçu du cartouche et annonce du nombre de procès-verbaux | idem | T625 | conforme à la fiche § 3.1 étape 3 | À faire |
| T627 | Envoi de `POST /editions` et suivi par `Avancement` | idem | T626, T038 | CA-G1-02 vert | À faire |
| T628 | Bouton « Imprimer les résultats de la matière » d'É-14 | `ecrans/E14-resultats/` | T440 à T453 | CA-G1-11 vert | À faire |
| T629 | Messages d'erreur (403, 409, 422) | idem | T627 | CA-G1-12 vert | À faire |
| T630 | PDF d'exemple fidèle à la maquette (définitif et provisoire) pour le serveur fictif | `mocks/donnees/editions/` | T060 | relecture côte à côte avec les maquettes | À faire |
| T631 | Utilitaire de test d'extraction du texte d'un PDF (`pdf-parse`) | `tests/fonctionnels/outils/` | T006 | test d'exemple vert | À faire |
| T632 | Tests « Document » CA-G1-03 à CA-G1-10 | `tests/fonctionnels/editions.spec.ts` | T630, T631 | verts contre le serveur fictif, puis contre la pile complète | À faire |
| T633 | Transmettre à l'équipe serveur les questions QE-01 à QE-08 et consigner les réponses | `editions/G1-pv-notes-matiere.md` | — | réponses consignées | À faire |
| T634 | Étape du guide « Procès-verbal des notes » | `docs/guide-frontend/` | T632 | page à jour | À faire |
| T635 à T644 | Réservées | — | — | — | — |

### Listes (T645 à T674) — fiche `editions/listes-phase1.md`

| Tâche | Intitulé | Fichiers | Dépend de | Fait quand | Statut |
|---|---|---|---|---|---|
| T645 | Retirer la liste des paiements du catalogue de la phase 1 (filtrage serveur, vérification interface) | `ecrans/E17-centre-editions/` | T460 à T473 | CA-LST-01 vert | À faire |
| T646 | Paramètres et envoi : liste des étudiants (année, niveau, filière) | idem | T627 | requête conforme | À faire |
| T647 | Boutons « Imprimer (PDF) » et « Exporter (Excel) » d'É-08 | `ecrans/E08-autorisations/` | T265 à T278 | CA-LST-09 vert pour É-08 | À faire |
| T648 | Bouton « Imprimer » d'É-09 (notes de travaux dirigés) | `ecrans/E09-notes-td/` | T295 à T308 | CA-LST-09 vert pour É-09 | À faire |
| T649 | Bouton « Imprimer la liste de contrôle anonymat + matricule + nom » d'É-10, réservé au responsable des examens | `ecrans/E10-en-tetes/` | T325 à T338 | CA-LST-05 vert | À faire |
| T650 | Impression des en-têtes non rattachés depuis É-10 (selon la réponse à QW-09) | idem | T649 | requête conforme | À faire |
| T651 | Bouton « Imprimer la liste de contrôle » d'É-11 | `ecrans/E11-notes-anonymat/` | T360 à T373 | CA-LST-09 vert pour É-11 | À faire |
| T652 | Bouton « Imprimer » de la maquette d'une formation (É-03, V07) : liste des matières | `ecrans/E03-maquette-annee/` | T140 à T153 | requête conforme | À faire |
| T653 | Boutons « Imprimer » et « Exporter Excel » d'É-25 (selon la réponse à QW-08) | `ecrans/E25-moratoires/` | T280 à T293 | requête conforme | À faire |
| T654 | PDF d'exemple de chaque liste pour le serveur fictif | `mocks/donnees/editions/` | T060 | un PDF par liste | À faire |
| T655 | Tests « Document » CA-LST-02 à CA-LST-08 et CA-LST-10 | `tests/fonctionnels/editions.spec.ts` | T631, T654 | verts | À faire |
| T656 | Transmettre les questions QL-01 à QL-04, QW-08 et QW-09 et consigner les réponses | `editions/listes-phase1.md` | — | réponses consignées | À faire |
| T657 | Étape du guide « Listes » | `docs/guide-frontend/` | T655 | page à jour | À faire |
| T658 à T674 | Réservées | — | — | — | — |

## Lot 5 — Recette (T675 à T699)

| Tâche | Intitulé | Fichiers | Dépend de | Fait quand | Statut |
|---|---|---|---|---|---|
| T675 | Scénario Playwright complet `@phase1` : connexion de chaque profil, paramétrage, import, autorisations, moratoire, notes de travaux dirigés, en-têtes, notes, contrôle, levée, calcul, résultats, procès-verbal | `tests/fonctionnels/scenario-phase1.spec.ts` | tous les écrans | vert sur la pile complète, Chromium et Firefox | À faire |
| T676 | Mesures de performance : grille de 300 lignes, temps de chargement des pages, lot initial | `tests/fonctionnels/performance.spec.ts` | T675 | seuils de la spécification respectés | À faire |
| T677 | Revue d'accessibilité manuelle (clavier seul, lecteur d'écran NVDA sur les grilles) | `docs/guide-frontend/` | T675 | compte rendu écrit | À faire |
| T678 | Revue de fidélité aux maquettes : chaque capture comparée à sa maquette, écarts restants listés | `docs/guide-frontend/captures/` | T675 | liste des écarts validée par l'utilisateur | À faire |
| T679 | Relecture des textes : aucune abréviation dans l'interface hors des libellés imposés par les maquettes, traduction anglaise relue | `packages/contrats/i18n/` | T675 | relecture faite | À faire |
| T680 | Préparation de la recette du 15/01/2027 : comptes de recette, jeu de données anonymisé côté serveur, fiche de rapprochement avec SYGETU | `docs/guide-frontend/recette.md` | T675 | fiche prête | À faire |
| T681 | Étiquette de version candidate `v1.0.0-rc.1` et vérification de l'installation en recette par l'intégration continue | — | T675 à T680 | installation verte | À faire |
| T682 à T699 | Réservées aux corrections de recette | — | — | — | — |

## Questions ouvertes à suivre

Les questions ouvertes de chaque fiche (préfixes QW, QE, QL, QA, et Q du cahier d'analyse) sont suivies dans la section « Questions ouvertes » de la fiche concernée. La tâche T061 et les tâches de transmission (T633, T656) les portent à l'équipe serveur et à la Faculté.
