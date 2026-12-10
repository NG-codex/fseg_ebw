# Constitution du frontend

Application web de gestion académique de la Faculté des Sciences Économiques et de Gestion, Université d'Ebolowa.

Ce document fixe les principes que toute spécification, tout plan, toute tâche et toute ligne de code du frontend doivent respecter. Il est la première chose à relire avant d'écrire une nouvelle spécification. Il dérive du dossier de conception détaillée version 0.36 (Livre 1, § 1 et § 12 ; Livre 5, cadre commun des écrans) et du cahier d'analyse version 0.27 (chapitre 14).

Une règle de cette constitution ne se contourne pas dans une tâche : si elle gêne, on modifie d'abord la constitution, avec la raison, dans une demande de fusion dédiée.

## Article 1 — La spécification précède le code

1. Aucun écran n'est codé sans fiche de spécification dans `docs/specs/`. La fiche reprend la fiche d'écran du dossier de conception (Livre 5) et ses critères d'acceptation.
2. Chaque critère d'acceptation a au moins un test automatisé qui porte son identifiant dans son nom (par exemple `CA-E09-01`).
3. Le chemin est toujours le même : spécification, puis plan, puis tâches, puis tests qui échouent, puis code qui les fait passer, puis documentation de l'étape.
4. Quand le dossier de conception change, la spécification change d'abord, dans la même demande de fusion que le code qui suit.

## Article 2 — Le serveur décide, l'interface affiche

1. L'interface ne calcule jamais une note, une moyenne, un statut de validation, une autorisation à composer ou un montant dû. Elle affiche ce que l'interface de programmation renvoie (dossier de conception, É-14, critère 1).
2. Les droits affichés viennent de `GET /api/v1/moi`. Aucune liste de profils n'est écrite dans le code de l'interface. Le menu, les routes et les boutons sont filtrés à partir des droits reçus (fonction et niveau Lecture, Écriture ou Validation).
3. Le filtrage dans l'interface est un confort, jamais une sécurité. Le serveur répond 403 de toute façon.
4. Les règles de validation des formulaires sont les schémas Zod partagés de `packages/contrats`, les mêmes que ceux du serveur.

## Article 3 — Séparation de l'anonymat

1. L'écran de saisie des notes par anonymat (É-11) n'affiche jamais un nom ni un matricule, nulle part, pas même dans le code envoyé au navigateur ou dans les messages d'erreur.
2. L'opérateur de saisie des en-têtes ne voit jamais la liste cumulée des correspondances entre numéro d'anonymat et étudiant (É-10, critère 1).
3. Ces deux règles ont des tests automatiques sur la forme des données reçues et sur le rendu.

## Article 4 — Bilingue par construction

1. Aucun texte visible n'est écrit en dur dans un composant. Tout passe par `react-i18next` et les catalogues `fr.json` et `en.json` de `packages/contrats`.
2. Chaque clé existe dans les deux langues. Un test échoue sinon.
3. Nombres et dates suivent la langue : en français, virgule décimale et espace pour les milliers (25 000 FCFA, 11,50) ; en anglais, point décimal et virgule pour les milliers. La saisie accepte la virgule et le point dans les deux langues. Les dates s'affichent au format JJ/MM/AAAA.
4. La bascule de langue est immédiate, sans rechargement et sans perte de saisie.

## Article 5 — Interface sobre, accessible et conforme aux maquettes

1. Les couleurs, la police et les formes viennent uniquement du thème Mantine (`apps/web/src/theme.ts`), qui reprend les jetons du cadre commun des écrans. Aucune couleur n'est écrite dans un composant.
2. Une information n'est jamais portée par la seule couleur : un état est toujours écrit.
3. Navigation complète au clavier, focus visible, libellé associé à chaque champ. Aucune erreur grave à l'analyse axe-core des écrans principaux.
4. Résolution minimale prise en charge : 1366 × 768 pixels. Pas de version mobile en phase 1.
5. Toute création, consultation, modification ou suppression d'un élément se fait dans une fenêtre modale dont l'état est reflété dans l'adresse (`?detail=42`, `?nouveau=1`). Seule exception : les grilles de saisie en masse (É-09, É-10, É-11).
6. Une action impossible à cause de l'état est affichée désactivée avec sa raison. Une action sans aucun droit est cachée.

## Article 6 — Qualité vérifiée par la machine

1. TypeScript en mode strict (`strict`, `noUncheckedIndexedAccess`). Le type `any` est interdit sauf commentaire justifié.
2. ESLint et Prettier sans avertissement.
3. Seuils de couverture bloquants, alignés sur la spécification de l'intégration continue (§ 7.2) : `apps/web` 70 % des lignes et 60 % des branches, sans baisse de plus de 0,5 point par rapport à `main` ; `packages/contrats` 100 % des schémas (un exemple valide et un invalide par schéma). Lot JavaScript initial compressé sous 350 Ko.
4. Les scripts de la racine suivent le contrat de la spécification de l'intégration continue (§ 7.4) : `format:verifier`, `lint`, `typecheck`, `deps:verifier`, `i18n:verifier`, `test:unitaire`, `test:integration`, `test:fonctionnel`, `docs:verifier`, `build`.
5. Les tests fonctionnels Playwright vivent dans `tests/fonctionnels`, sont marqués `@phase1` et, pour le parcours court, `@fumee` ; leur titre cite l'écran et le critère (« É-11 critère 3 ») ; ils utilisent des sélecteurs par rôle et libellé, et `data-testid` pour les grilles.
6. La branche `main` est toujours prête pour la production : elle ne reçoit que des demandes de fusion dont toutes les vérifications de l'intégration continue sont vertes.
7. Aucun secret, aucune donnée réelle d'étudiant dans le dépôt. Les données de démonstration, de test et des captures d'écran sont fictives (le dépôt est public).

## Article 7 — Indépendance vis-à-vis du serveur

1. Le frontend se développe et se teste sans le serveur, grâce à un serveur simulé (Mock Service Worker) qui respecte les contrats de `packages/contrats`.
2. Le même jeu de tests fonctionnels Playwright tourne contre le serveur simulé sur le poste du développeur, et contre la pile complète (vrai serveur, base jetable) dans l'intégration continue, comme le prévoit sa spécification (travail « tests-fonctionnels-fumee »).
3. Un écart entre le serveur simulé et le vrai serveur est un défaut de contrat : on corrige le contrat d'abord.

## Article 8 — Documentation vivante

1. Chaque tâche terminée met à jour sa ligne dans `docs/specs/001-frontend-phase-1/tasks.md` et ajoute ou complète sa page dans `docs/guide-frontend/`.
2. La page explique ce qui a été fait, pourquoi, comment le vérifier et comment le refaire.

## Article 9 — Écriture

1. Les termes métier restent en français dans le code (`noteTd`, `deliberation`, `epreuve`) ; les noms techniques sont en anglais (`useQuery`, `Button`).
2. Dans la documentation, aucune abréviation : on écrit les noms en entier (Licence 1, unité d'enseignement, travaux dirigés, procès-verbal, responsable des examens).
3. Messages de commit au format `type(module): résumé` (`feat`, `fix`, `docs`, `test`, `refactor`, `chore`).
