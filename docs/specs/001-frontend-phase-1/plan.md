# Plan technique — Frontend de la phase 1

| Rubrique | Valeur |
|---|---|
| Spécification | `spec.md`, fiches `ecrans/`, fiches `editions/`, `contrats-api.md` |
| Constitution | `../000-constitution.md` |
| Intégration continue | spécification de l'autre chantier : `specifications/integration-continue/specification-integration-et-deploiement-continus.md` (seuils, scripts, conventions Playwright) |
| Pile imposée | dossier de conception 0.36 : React, TypeScript, Vite, Mantine, TanStack Query, TanStack Table, react-i18next, Zod, Vitest, Testing Library, Mock Service Worker, Playwright, axe-core, dependency-cruiser |
| Découpage | `tasks.md` |

## 1. Principes d'architecture

1. **L'interface affiche, le serveur décide.** Aucun calcul de note, de crédit, de décision ni d'autorisation dans `apps/web`. Les seules opérations locales sont les contrôles de saisie (bornes, format) qui doublent ceux du serveur, et l'affichage.
2. **Un contrat unique.** Tous les échanges sont typés par les schémas Zod de `packages/contrats`. Une réponse qui ne respecte pas son schéma lève une erreur visible en développement et journalisée en production.
3. **Droits pilotés par `GET /moi`.** Le menu, les boutons et les routes sont filtrés par un seul crochet `useDroit(fonction, niveau)`.
4. **Fenêtres dans l'adresse.** Toute fenêtre de détail ou d'édition est reflétée dans l'adresse (`?matiere=…`, `?document=…`), pour qu'un rechargement ou un lien partagé rouvre la même vue (règle 9 du Livre 5).
5. **Bilingue par construction.** Aucun texte en dur ; chaque libellé est une clé de `packages/contrats/i18n/fr.json` et `en.json` ; le script `i18n:verifier` échoue sur une clé manquante ou un texte en dur.
6. **Développement indépendant du serveur.** Le serveur fictif Mock Service Worker répond à toutes les routes de `contrats-api.md` à partir de jeux de données fictifs ; l'interface se développe et se teste sans `apps/api`.

## 2. Arborescence de `apps/web`

```
apps/web/
├── index.html
├── vite.config.ts                 # alias @, découpage des lots par route
├── vitest.config.ts               # jsdom, couverture v8, seuils 70 % lignes / 60 % branches
├── .dependency-cruiser.cjs        # règles de dépendances (voir § 9)
├── public/
│   └── mockServiceWorker.js       # généré par msw init
└── src/
    ├── main.tsx                   # démarrage : MantineProvider, QueryClientProvider, I18nextProvider, routeur
    ├── theme.ts                   # jetons de couleur, police Public Sans, rayons, espacements (cadre commun § 3)
    ├── i18n.ts                    # react-i18next, catalogues de packages/contrats/i18n
    ├── routeur.tsx                # table des routes, chargement paresseux par écran, gardes de droits
    ├── api/
    │   ├── client.ts              # fetch + préfixe /api/v1 + credentials + Accept-Language + ErreurApi
    │   ├── erreurs.ts             # traduction des codes d'erreur en comportements (contrats-api § 1.1)
    │   ├── cles.ts                # fabrique de clés TanStack Query (une par ressource)
    │   └── <ressource>.ts         # crochets useXxx / useMutationXxx, un fichier par ressource
    ├── droits/
    │   ├── useMoi.ts
    │   ├── useDroit.ts
    │   └── GardeRoute.tsx
    ├── components/                # composants partagés, noms de la fiche du cadre commun
    │   ├── MenuLateral/           # V00
    │   ├── EnTete/
    │   ├── SelecteurContexte/     # V45
    │   ├── BadgeEtatSession/
    │   ├── BandeauContexte/
    │   ├── GrilleSaisie/          # grille de saisie au clavier (comportements G-01 à G-11)
    │   ├── TableauListe/          # TanStack Table virtualisée, pagination de 50 lignes
    │   ├── FenetreDetail/
    │   ├── FenetreFormulaire/
    │   ├── ConfirmationSensible/  # V39
    │   ├── ChampMotif/
    │   ├── ActionDesactivee/
    │   ├── AssistantImport/
    │   ├── Bandeaux/              # états V40 : vide, chargement, erreur, hors ligne, lecture seule
    │   ├── Avancement/            # suivi d'une tâche différée
    │   └── BoutonEdition/         # POST /editions + suivi + téléchargement
    ├── ecrans/
    │   ├── E01-connexion/
    │   ├── E02-tableau-de-bord/
    │   ├── E03-maquette-annee/
    │   ├── E04-regles-evaluation/
    │   ├── E05-assistant-import/
    │   ├── E06-etudiants/
    │   ├── E08-autorisations/
    │   ├── E09-notes-td/
    │   ├── E10-en-tetes/
    │   ├── E11-notes-anonymat/
    │   ├── E12-controle-levee/
    │   ├── E13-suivi-session/
    │   ├── E14-resultats/
    │   ├── E17-centre-editions/
    │   ├── E19-enseignants/
    │   ├── E20-comptes/
    │   ├── E21-etablissement/
    │   ├── E25-moratoires/
    │   └── E27-parametrage-excel/
    │       # chaque dossier : Page.tsx, composants propres, schéma de formulaire, Page.test.tsx
    ├── formats/                   # nombres (virgule décimale), montants (espace des milliers), dates
    └── mocks/
        ├── navigateur.ts          # setupWorker pour le mode « démonstration » (VITE_SERVEUR_FICTIF=1)
        ├── serveur.ts             # setupServer pour Vitest
        ├── donnees/               # jeux de données fictifs (aucune donnée réelle)
        └── handlers/              # un fichier par ressource de contrats-api.md
```

Tests de bout en bout : `tests/fonctionnels/` à la racine du dépôt (convention de l'intégration continue), un fichier par écran `e01-connexion.spec.ts` … et un fichier `editions.spec.ts`.

Documentation : `docs/specs/` (ces fichiers) et `docs/guide-frontend/` (guide pas à pas).

## 3. Routes

| Adresse (reprise de la fiche, qui fait foi) | Écran | Chargement | Garde (fonction et niveau) |
|---|---|---|---|
| `/connexion` | É-01 V01 | immédiat | public |
| `/mot-de-passe` | É-01 V02 | immédiat | connecté, changement obligatoire |
| `/` | É-02 | paresseux | connecté |
| `/parametrage/annees` et `/parametrage/maquette` (`?matiere=`) | É-03 V06, V07, V08 | paresseux | F-01 L ou F-03 L |
| `/parametrage/regles` | É-04 | paresseux | F-05 L |
| `/parametrage/etablissement?onglet=` | É-21 | paresseux | F-57 L |
| `/parametrage/fichier`, `/parametrage/fichier/:lotId`, `/parametrage/fichier/historique` | É-27 | paresseux | F-71 L |
| `/imports/nouveau?type=`, `/imports`, `/imports/:lotId` | É-05 | paresseux | F-06, F-10 ou F-17 E selon le type |
| `/etudiants` (`?detail=`, `?secours=1`) | É-06 V16, V17, V49 | paresseux | F-09 L |
| `/inscriptions/autorisations` | É-08 | paresseux | F-15 L |
| `/inscriptions/moratoires` | É-25 (onglet Moratoires seul) | paresseux | F-61 L |
| `/evaluations/td?matiere=` | É-09 | paresseux | F-16 L |
| `/sessions/:sessionId/epreuves/:epreuveId/anonymats` | É-10 | paresseux | F-20 L |
| `/sessions/:sessionId/epreuves/:epreuveId/notes` | É-11 | paresseux | F-23 L |
| `/sessions/:sessionId/controle` | É-12 | paresseux | F-25 L |
| `/sessions` et `/sessions/:sessionId` | É-13 | paresseux | F-27 L ou F-28 L |
| `/sessions/:sessionId/resultats` | É-14 (vue « Par matière ») | paresseux | F-29 L |
| `/editions` (`?document=`, `?verifier=`) | É-17 | paresseux | F-44 L |
| `/referentiels/enseignants` et `/referentiels/enseignants/affectations` | É-19 | paresseux | F-49 L ou F-67 L |
| `/administration/comptes`, `/administration/journal`, `/administration/systeme` | É-20 | paresseux | F-52 L, F-55 L, F-56 E |
| `*` | page « Introuvable » | immédiat | — |

Les adresses exactes sont celles de chaque fiche ; en cas d'écart, la fiche fait foi.

## 4. Gestion des données

| Sujet | Choix |
|---|---|
| Cache | TanStack Query ; `staleTime` 30 secondes par défaut, 0 pour les grilles de saisie, 5 minutes pour le référentiel (années, formations, habilitations) |
| Clés | fabrique `cles.ts` ; liste complète dans `contrats-api.md` § 2 ; invalidation ciblée après chaque écriture, jamais `invalidateQueries()` sans clé |
| Écritures de grille | mise à jour optimiste de la ligne, file d'attente par ligne, enregistrement à la sortie de cellule ou après 800 millisecondes d'inactivité, conservation locale (IndexedDB) des lignes non enregistrées en cas de coupure (bandeau « hors ligne ») |
| Tâches différées | crochet `useTache(tacheId)` qui interroge toutes les 2 secondes et invalide la clé cible à la fin |
| Formulaires | `@mantine/form` + résolveur Zod ; les messages viennent des catalogues de traduction |
| Contexte de travail | année, session, formation, unité, matière dans l'adresse (`?annee=&session=…`) et les trois derniers contextes dans `localStorage` (clé décrite dans la fiche du cadre commun) |
| Données sensibles | aucune donnée d'étudiant dans `localStorage` ; la grille hors ligne ne garde que les identifiants techniques et les notes, effacés à la déconnexion |

## 5. Identité visuelle et accessibilité

- Thème Mantine unique `theme.ts` reprenant les jetons de la fiche du cadre commun § 3 ; police Public Sans auto-hébergée (aucun appel à un service externe).
- Résolution minimale 1366 × 768 ; menu latéral 240 pixels ; barre haute 64 pixels ; grille de 8 pixels.
- Contraste AA, navigation complète au clavier, focus visible, libellés associés aux champs, rôles ARIA des grilles ; analyse axe-core sur chaque écran dans les tests fonctionnels (zéro violation grave ou critique).

## 6. Internationalisation

- Catalogues `packages/contrats/i18n/fr.json` et `en.json`, espaces de noms par écran (`e01`, `e02`, …, `commun`, `erreurs`).
- Langue de l'interface = langue du compte (`GET /moi`), modifiable par `PATCH /moi/langue`.
- Formats : `fr` → « 11,95 », « 25 000 F », « 18/02/2027 » ; `en` → « 11.95 », « 25,000 F », « 18/02/2027 » (format de date identique, question de la fiche É-01 si besoin).
- Libellés du référentiel : `intitule` ou `intituleEn` avec repli.

## 7. Serveur fictif (Mock Service Worker)

| Élément | Choix |
|---|---|
| Jeux de données | `mocks/donnees/annee-fictive-2026-2027.ts` : une faculté fictive, 3 formations, 60 étudiants fictifs générés avec une graine fixe, matricules au format « 26EM0001A », les deux matières de la maquette G1 |
| Profils de démonstration | un compte par profil (`adm`, `gs`, `ose`, `osn`, `re`, `sj`, `ens`, `rf`), mot de passe de démonstration lu dans une variable d'environnement de développement, jamais en production |
| États | la session fictive peut être placée dans chaque état par un paramètre `?etat=` en mode démonstration, pour tester les écrans état par état |
| Erreurs | chaque gestionnaire sait renvoyer les erreurs prévues par la fiche (409, 422, 403) sur une donnée déclencheuse documentée |
| PDF | un PDF d'exemple par type de document de la phase 1, produit à partir des maquettes, dans `mocks/donnees/editions/` |
| Contrôle | chaque réponse est validée par son schéma Zod ; un test vérifie que chaque route de `contrats-api.md` a un gestionnaire |

## 8. Stratégie de test

| Niveau | Outil | Emplacement | Ce qui est vérifié | Déclenchement |
|---|---|---|---|---|
| Unitaire | Vitest, Testing Library, Mock Service Worker | `apps/web/src/**/*.test.ts(x)` | composants, crochets, formulaires, formats, gardes de droits, critères « Unitaire » des fiches | chaque demande de fusion (`pnpm test:unitaire`) |
| Intégration | Vitest + Mock Service Worker | `apps/web/src/ecrans/**/integration.test.tsx` | parcours d'un écran avec ses appels (requêtes envoyées, invalidations, erreurs) | chaque demande de fusion (`pnpm test:integration`) |
| Fonctionnel | Playwright | `tests/fonctionnels/` | critères « Fonctionnel » des fiches, sur la pile complète ; étiquettes `@fumee` et `@phase1` ; titres « É-xx critère n — … » | fumée à chaque demande de fusion, complet sur `main` |
| Accessibilité | axe-core dans Playwright | `tests/fonctionnels/` | chaque écran visité | idem |
| Éditions | Playwright + extraction du texte PDF | `tests/fonctionnels/editions.spec.ts` | critères « Document » des fiches d'édition | `main` |

Règles : sélecteurs par rôle et libellé, `data-testid` seulement pour les cellules de grille ; une relance au plus ; un test instable est corrigé dans la journée.

## 9. Barrières de qualité (alignées sur l'intégration continue)

| Barrière | Seuil | Script |
|---|---|---|
| Format | Prettier sans écart | `pnpm format:verifier` |
| Analyse statique | ESLint, zéro avertissement ; règle interdisant les couleurs hexadécimales hors de `theme.ts` et le texte en dur dans le JSX | `pnpm lint` |
| Types | `tsc --noEmit` strict | `pnpm typecheck` |
| Dépendances | dependency-cruiser : `ecrans/*` n'importe pas un autre écran ; `components/*` n'importe aucun écran ; seul `api/` appelle `fetch` | `pnpm deps:verifier` |
| Traductions | zéro clé manquante entre `fr.json` et `en.json`, zéro texte en dur | `pnpm i18n:verifier` |
| Couverture | `apps/web` : 70 % des lignes, 60 % des branches, pas de baisse de plus de 0,5 point | `pnpm test:unitaire` |
| Poids | lot JavaScript initial inférieur à 350 Ko compressé | `pnpm build` |
| Documentation | liens valides dans `docs/` | `pnpm docs:verifier` |

## 10. Ordre de réalisation

L'ordre suit les échéances de la spécification et le plan d'incréments du dossier de conception (Livre 14).

| Lot | Contenu | Échéance |
|---|---|---|
| Lot 0 — Socle | outillage, thème, traductions, client d'interface de programmation, serveur fictif, cadre commun, composants partagés (T001 à T099) | 14/12/2026 |
| Lot 1 — Connexion et paramétrage | É-01, É-02 (cartes du gestionnaire de scolarité et du responsable de la faculté), É-03, É-04, É-21, É-20 (T100 à T204, T525 à T594) | 16/12/2026 |
| Lot 2 — Étudiants et autorisations | É-05, É-06, É-08, É-25, É-19, listes des étudiants et des autorisés (T205 à T294, T490 à T524, partie de T645 à T674) | 18/12/2026, démonstration « import et listes des autorisés sur données fictives » |
| Lot 3 — Évaluations et calcul | É-09, É-10, É-11, É-12, É-13, É-14, cartes des opérateurs et du responsable des examens (T295 à T459) | 28/12/2026 |
| Lot 4 — Éditions et paramétrage par Excel | É-17, G1, listes restantes, É-27 (T460 à T489, T595 à T674) | 31/12/2026, circuit complet |
| Lot 5 — Recette | corrections, scénario complet `@phase1`, guide à jour (T675 à T699) | 15/01/2027 |

## 11. Risques

| Risque | Effet | Parade |
|---|---|---|
| Routes proposées non confirmées par l'équipe serveur | écrans bloqués à l'intégration | liste en `contrats-api.md` § 4 envoyée dès la fusion de ces spécifications ; serveur fictif en attendant |
| Écart entre maquette et texte du dossier | reprise d'écran | la maquette fait foi (décision de l'utilisateur) ; écarts listés en questions dans chaque fiche |
| Volume de la grille (300 étudiants et plus) | lenteur de saisie | TanStack Table virtualisée ; mesure dans le critère de performance du cadre commun |
| Coupure réseau pendant la saisie | perte de notes | conservation locale et bandeau « hors ligne » (fiche du cadre commun) |
