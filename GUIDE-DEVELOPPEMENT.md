# Guide de développement — Application web de gestion académique de la FSEG

Ce guide s'adresse à toute personne qui développe sur ce dépôt. Lis-le en entier avant toute tâche, puis lis la fiche de spécification concernée dans `docs/`.

## Contexte

Application web de gestion académique de la Faculté des Sciences Économiques et de Gestion (FSEG) de l'Université d'Ebolowa, développée par le CENADI (Division de l'Exploitation et des Logiciels). Elle couvre : préinscription (dossier, pièces, attribution du matricule), référentiel étudiants (créé par la préinscription ; import réservé à la reprise de SYGETU), corrections d'identité, moratoires et rétention des résultats non payés, paramétrage académique, inscriptions et reçus de paiement, parcours des redoublants et des étudiants avec dettes (acquis, matières à reprendre), notes de TD, anonymats et notes d'examen, calcul des résultats, délibération, requêtes, éditions (PV, relevés, listes) et statistiques.

Utilisateurs : personnel administratif non informaticien, sur le réseau local de la faculté. Interface **bilingue français / anglais** : chaque utilisateur choisit sa langue (sélecteur FR | EN, préférence enregistrée) ; le français est la langue par défaut.

Documents de référence (dans `docs/`) :
- `docs/README.md` — index et glossaire.
- `docs/regles-de-gestion.md` — règles de calcul RG-xx, jeu de règles, exemples chiffrés. **Source de vérité des calculs.**
- `docs/habilitations.yaml` — droits par fonction et par profil, incompatibilités. **Source de vérité des accès.**
- `docs/ecrans/E-xx-*.md` — une fiche par écran.
- `docs/plan-increments.md` — ordre de développement et critères d'acceptation.
- `prisma/schema.prisma` — modèle de données.
- `docs/conception/` — **dossier de conception vivant** (que tu dois tenir à jour, voir plus bas), journal des modifications, état d'avancement, parties générées.

Les profils d'utilisateurs et une partie des règles sont des **propositions** soumises à la validation de la FSEG (questionnaire de validation). Les réponses arriveront pendant le développement : conçois tout pour qu'elles se traduisent par un changement de paramètre ou de `habilitations.yaml`, pas par une réécriture.

En cas de contradiction entre une fiche et ce fichier, arrête-toi et signale-la plutôt que de choisir.

## Pile technique

- Monorepo pnpm : `apps/api` (NestJS, TypeScript), `apps/web` (React + Vite + TypeScript), `packages/calcul` (moteur de calcul pur), `packages/contrats` (types et schémas Zod partagés).
- PostgreSQL 16+, Prisma (schéma dans `prisma/schema.prisma`, migrations versionnées).
- Interface : Mantine (composants), TanStack Query (données), TanStack Table (grilles), React Router.
- Calcul décimal : `decimal.js` côté serveur et dans `packages/calcul` ; type `Decimal` en base. Jamais de `number` pour une note ou une moyenne.
- PDF : gabarits HTML dans `gabarits/` rendus par Playwright (Chromium). Excel : ExcelJS.
- Tests : Vitest (calcul, unitaires), Jest + base de test (API), Playwright (bout en bout).
- Déploiement : Docker Compose (`deploiement/`) pour l'application seule (API, interface web derrière Nginx, traduction). **La base PostgreSQL n'est jamais dans un conteneur** : elle est installée sur le système du poste ou du serveur (DA-21), en développement comme en production ; seule l'intégration continue peut lancer une base jetable de test, sans aucune donnée réelle.

## Structure

```text
apps/api/src/<module>/      un dossier par module métier : controller, service, dto, tests
apps/web/src/pages/<ecran>/  un dossier par écran (E-xx)
apps/web/src/i18n/           configuration react-i18next (les textes sont dans packages/contrats/src/i18n/)
apps/web/src/components/     composants partagés (GrilleSaisie, BadgeEtatSession, ConfirmationSensible…)
packages/calcul/src/         fonctions pures, aucun import de Prisma, de NestJS ou du réseau
packages/contrats/src/       schémas Zod et types partagés api/web ; i18n/fr.json et i18n/en.json (textes d'interface et messages d'erreur)
gabarits/                    gabarits HTML des éditions + bloc d'en-tête commun
e2e/                         parcours de bout en bout (Playwright, axe-core) ; carte.mjs : quel parcours joue quel écran
prisma/                      schéma et migrations
deploiement/docker/          une image par fichier <nom>.Dockerfile (construite et analysée par l'intégration continue)
docs/                        spécifications ; docs/versions/ : une note par version livrée
scripts/ci/                  logique de l'intégration continue et de la livraison (rejouable sur un poste)
scripts/sql/                 rôles, bases et droits PostgreSQL, communs aux postes et à l'intégration continue
.github/                     chaîne d'intégration continue (workflows/ci.yml) et modèle de demande de fusion
```

Modules API : `etablissement`, `traductions` (glossaire et moteur local), `parametrage`, `enseignants` (dont affectations aux matières), `preinscription` (campagnes, dossiers, pièces, matricules), `etudiants` (dont corrections d'identité), `inscriptions` (dont moratoires), `parcours` (acquis, programmes, dettes), `evaluations`, `sessions`, `deliberations`, `requetes`, `editions`, `statistiques`, `imports`, `comptes`, `audit`.

## Commandes

```bash
pnpm install
bash deploiement/postgresql/installer.sh --dev   # PostgreSQL 16 sur le poste, rôles, bases fseg et fseg_test, .env (sudo)
pnpm db:migrate          # prisma migrate dev (PostgreSQL installé sur le poste, DATABASE_URL dans .env)
pnpm db:generer          # client Prisma, généré dans apps/api/src/generated/prisma (non versionné)
pnpm db:seed             # données fictives de développement
pnpm db:seed:essai       # + jeu d'essai métier fictif : 305 étudiants (L1 à M2), comptes par profil, enseignants, puis l'année jouée par l'API (pnpm dev lancé)
pnpm dev                 # api + web
pnpm test                # tous les tests
pnpm test:calcul         # moteur de calcul seul
pnpm test:e2e            # parcours de bout en bout dans un vrai navigateur, sur une base jetable fseg_e2e (--base origin/main : ceux que la branche concerne)
pnpm lint && pnpm typecheck
pnpm i18n:verifier       # catalogues fr/en complets et clés du code présentes (joué par l'étape Qualité)
pnpm depcruise           # dépendances permises entre paquets et modules (joué par l'étape Qualité)
pnpm db:verifier         # la base migrée correspond à schema.prisma (joué après les migrations des tests de l'API)
pnpm docs:generer        # reconstruit docs/conception/generes/ (modèle, habilitations, routes)
pnpm docs:verifier       # échoue si la conception n'a pas suivi le code
pnpm docs:analyse        # exporte le cahier d'analyse en Word (et PDF) depuis docs/analyse/ (même chaîne que le dossier de conception)
pnpm docs:tester         # vérifie la chaîne d'export (Mermaid, PlantUML, Word, PDF) sur un document de test, en une demi-minute
pnpm docs:dossier        # exporte le dossier de conception en Word (et PDF), mise en page officielle, UML et maquettes compris — nécessite mmdc, Java et LibreOffice (PDF)
```

Les scripts racine existent déjà dans `package.json` : `lint`, `typecheck`, `test`, `build` lancent le script du même nom dans chaque paquet qui le déclare ; `test:unitaires` tous les paquets sauf `apps/api`, `test:api` et `test:calcul` un seul paquet ; `docs:*` ; `ci:commits` et `ci:secrets` (contrôles de l'intégration continue). Environnement : Node 22 (`.nvmrc`), pnpm 12.18.0 (`packageManager`), installé par `envsetting.sh`.

Avant de déclarer une tâche terminée : `pnpm lint && pnpm typecheck && pnpm test && pnpm docs:verifier` doivent passer.

### Intégration continue (contrat avec la chaîne)

La chaîne (`.github/workflows/ci.yml`, dossier de conception § 12.3) tourne sur chaque demande de fusion vers `main`. Le contrôle « Intégration continue verte » est exigé pour fusionner, avec la revue d'un second développeur ; la fusion se fait en un seul commit qui prend le titre de la demande, au format `type(module): résumé`. Ses étapes s'activent d'elles-mêmes quand le code qu'elles contrôlent arrive ; pour que ce soit le cas, chaque paquet respecte ce contrat (on ne modifie pas le workflow pour ajouter un paquet) :

- chaque paquet déclare `lint`, `typecheck`, `test` et `build` dans son `package.json` (`e2e` n'a rien à construire : pas de `build`, et ses parcours ont leur propre commande) ; `test` porte ses seuils de couverture (§ 12.2 : 100 % pour `packages/calcul` et les schémas de `packages/contrats`, 80 % pour les services de l'API, plancher de `apps/web/vite.config.ts` pour l'interface, à relever et jamais à baisser) et échoue en dessous ;
- `apps/api` existe → tests de l'API sur une base PostgreSQL jetable. La base est préparée comme sur un poste (rôles `fseg_admin` / `fseg_app`, bases `fseg` / `fseg_test`) et reçoit les mêmes variables que le `.env` local (`DATABASE_URL`, `DATABASE_URL_APP`, `DATABASE_URL_TEST`) ; le développeur de l'API déclare à la racine `db:deploy` (`prisma migrate deploy`) et `db:seed`, joués avant `test:api` ;
- scripts racine `depcruise` (dependency-cruiser, règles dans `.dependency-cruiser.cjs`) et `i18n:verifier` : joués par l'étape Qualité, obligatoires ;
- les tests de l'API tournent en parallèle, une base par processus (`BASES_TEST`, 1 par défaut sur un poste) : un test ne compte que ses propres données, jamais toute une table ;
- un travail sauté fait échouer « Intégration continue verte » ; seul le bout en bout peut l'être, quand la demande de fusion ne concerne aucun parcours (documentation, tests) ;
- `deploiement/docker/<nom>.Dockerfile` (contexte : racine du dépôt) → image `fseg-<nom>`, construite à chaque demande de fusion, analysée par Trivy sur `main` ;
- **tout nouvel écran arrive avec son parcours de bout en bout** : `e2e/parcours/<nom>.spec.ts`, déclaré dans `e2e/carte.mjs` avec les écrans et les modules de l'API qu'il traverse ; `pnpm e2e:verifier` (étape Qualité) échoue sinon. Les étapes préparatoires passent par l'API, l'action de l'écran se fait dans le navigateur avec le bon rôle, puis l'étape suivante du circuit est vérifiée. Les écrans antérieurs sans parcours figurent dans une liste d'exceptions qui ne fait que raccourcir ;
- script racine `test:e2e` : une demande de fusion joue les parcours des écrans et modules modifiés, plus la connexion et le menu ; un changement de code commun (contrats, habilitations, menu, composants, base, moteur) les joue tous, comme `main` et les étiquettes ;
- une version se livre par une étiquette `vX.Y.Z` posée sur `main`, après fusion de `docs/versions/vX.Y.Z.md` et du passage de `version` dans `package.json` (`docs/versions/README.md`).

Chaque contrôle se rejoue sur un poste : `bash scripts/ci/verifier-commits.sh`, `bash scripts/ci/detecter-secrets.sh --index` (avant un commit), `pnpm docs:verifier --base origin/main`. Aucun secret, aucune donnée réelle dans le dépôt : il est public.

## Invariants métier — ne jamais enfreindre

1. **Aucune suppression physique** de note de TD, note d'examen, paiement, décision du jury, journal. Une correction crée une nouvelle version (`version + 1`) avec `motif` et `auteurId`. Une annulation est un changement de statut motivé.
2. **Journal d'audit dans la même transaction** que l'opération (`prisma.$transaction`). Si l'audit échoue, l'opération échoue. Chaque ligne est chaînée à la précédente par son empreinte (C17, DA-20) : on n'écrit dans `journal_audit` que par le service `audit`, jamais par une requête directe.
3. **Anonymat** : les routes et écrans de saisie des notes d'examen ne renvoient jamais l'identité de l'étudiant. La correspondance `Copie → Inscription` n'est servie complète qu'au droit de contrôle (RE), et seulement via les routes prévues ; l'opérateur des en-têtes (OSE) ne voit que l'en-tête qu'il saisit. Les deux saisies (en-têtes nominatifs, notes anonymes) relèvent de deux profils incompatibles (RG-39, DA-19).
4. **Habilitations côté serveur** : chaque route déclare ses droits avec le décorateur `@Droit('F-xx', 'E'|'V'|'L')`, vérifiés par un garde global qui lit `docs/habilitations.yaml` (copié dans `apps/api/src/comptes/habilitations.ts` au build). Le front masque les actions non permises, mais seul le serveur fait foi.
5. **Cycle de vie de session** : toute action d'écriture vérifie l'état de la session (voir `docs/regles-de-gestion.md`, section « États de session »). Action hors état → erreur 409 `ETAT_SESSION_INVALIDE`.
6. **Résultats produits uniquement par le moteur** (`packages/calcul`). Aucune route ne permet de saisir un résultat à la main. Les décisions du jury sont des entrées du moteur, pas des modifications de résultats.
7. **Règles en paramètres** : barèmes, pondérations, seuils, arrondis lus dans `JeuRegles` (JSON validé par Zod). Ne jamais coder en dur 0,30, 0,70, 10, 25000, etc. hors des valeurs par défaut du seed. La pondération EE/TD/TPE est portée par chaque matière (maquette officielle, RG-02).
8. **Décimal exact** : notes et moyennes en `Decimal` ; arrondi uniquement aux étapes prévues par le jeu de règles.
9. **En-tête et pied de page des documents** : jamais écrits dans un gabarit ; toujours injectés depuis la version en vigueur de `Etablissement` (lignes, logos, mentions par type de document, éléments automatiques du pied).
10. **Concurrence** : les entités modifiables portent `version` ; une mise à jour avec une version périmée renvoie 409 `VERSION_PERIMEE`.
11. **Profils non figés** : les profils sont des propositions que la FSEG peut modifier ou compléter. Leur liste, leurs libellés, droits et incompatibilités viennent uniquement de `docs/habilitations.yaml`. Aucun code ne compare un code de profil (`profil === 'RE'`) : on teste un droit `F-xx`. Ajouter un profil ne demande ni migration ni changement de code.
12. **Programme de l'inscription** : épreuves, anonymats, autorisations, calculs et PV partent des lignes de programme (`LigneProgramme`, RG-19), jamais de la seule formation. Un redoublant ou un étudiant avec dettes suit le même circuit que les autres ; un acquis n'est jamais supprimé.
13. **Identité et matricule** : le matricule est attribué une seule fois (RG-34) et n'est jamais modifié ni réattribué ; les champs d'identité d'un étudiant ne changent que par une `CorrectionIdentite` validée (RG-35).
14. **Résultats retenus** : aucun document ou écran *publié* ne montre les résultats d'une inscription sous `RetenueResultats` active (RG-30) ; le filtre est appliqué côté serveur, dans le service des éditions et des publications, jamais seulement dans l'interface.
15. **Bilinguisme** : aucun texte visible par l'utilisateur n'est écrit en dur dans le code (composants, messages d'erreur, gabarits d'édition) ; il passe par une clé de traduction présente dans `fr.json` **et** `en.json`. Les libellés du référentiel (cycles, niveaux, filières, spécialités, UE, matières) se saisissent dans une langue ; l'autre est saisie à la main en version 1.0, puis proposée automatiquement par le service `traductions` en version 1.1 (glossaire, puis moteur local, RG-41) et reste corrigeable ; à défaut, le texte d'origine s'affiche. Jamais d'appel à un service de traduction sur Internet. Les données saisies (noms, motifs, observations) ne sont jamais traduites.

## Conventions

- Code, noms techniques et commentaires en anglais ; **termes du domaine en français sans accents** dans le code (`noteTd`, `inscription`, `deliberation`, `jeuRegles`) ; textes de l'interface en français (avec accents) et en anglais, dans les catalogues `packages/contrats/src/i18n/fr.json` et `en.json`, clés hiérarchiques par écran (`e11.compteur.sansNote`) ; react-i18next côté web.
- API REST sous `/api/v1`, ressources au pluriel en minuscules, JSON. Erreurs : `{ code, message, champ?, params? }` ; `code` stable (jamais traduit), `message` dans la langue de l'utilisateur (préférence du compte, sinon en-tête `Accept-Language`, sinon français), tiré du même catalogue que l'interface.
- Formats selon la langue : nombres `11,50` et `25 000 FCFA` en français, `11.50` et `25,000 FCFA` en anglais (`Intl.NumberFormat`) ; dates JJ/MM/AAAA dans les deux langues.
- Validation des entrées : schémas Zod de `packages/contrats`, partagés avec le front.
- Dates en ISO 8601 ; montants en FCFA entiers ; notes sur 20 avec 2 décimales maximum.
- Un composant React par fichier ; pas de logique métier dans les composants (hooks + services).
- Chaque route a au moins un test d'habilitation (profil autorisé → 2xx, profil non autorisé → 403).
- Chaque règle RG-xx a ses tests unitaires dans `packages/calcul`, nommés `RG-xx …`.
- Commits : `type(module): résumé` (`feat(evaluations): saisie par anonymat`).

## Documentation vivante — obligatoire

Le dossier de conception (`docs/conception/dossier-de-conception.md`) décrit l'application **telle qu'elle est construite**. Tu le mets à jour au fur et à mesure, dans le même commit que le code :

1. **Journal** : ajoute une entrée en tête de `docs/conception/journal-des-modifications.md` (format indiqué dans le fichier) pour toute modification du code, du schéma, des règles, des habilitations, des écrans ou du déploiement.
2. **Dossier** : mets à jour la section concernée : § 5 si le modèle change, § 6 si une règle ou un paramètre change, § 7 pour le cycle de session, § 8 pour l'API, § 9 pour la sécurité, § 10 pour imports et éditions, § 11 pour les écrans, § 4 et § 13 pour le déploiement et l'exploitation. Ajoute une décision `DA-xx` au § 14 pour tout choix d'architecture, et ajuste le tableau des hypothèses quand une réponse de la FSEG arrive.
3. **Fiches** : si ce que tu réalises diffère d'une fiche (`regles-de-gestion.md`, `habilitations.yaml`, `ecrans/`), corrige la fiche **et** explique l'écart dans le journal. Une fiche ne doit jamais décrire autre chose que le code.
4. **Diagrammes UML et images** : un diagramme de `docs/conception/uml/` (classes, séquences, états, activités) se met à jour dans le même commit que le code qu'il décrit ; une nouvelle maquette ou image se dépose dans `docs/conception/images/` selon `images/README.md`. Jamais d'image collée à la main dans le Word.
5. **Analyse** : `docs/analyse/` (cahier d'analyse : `cahier-analyse.md` pour la fiche et l'historique, `chapitres/` un fichier par chapitre, `parties/` pour les fiches des cas d'utilisation et les processus, `uml/` pour les diagrammes de cas d'utilisation, d'états et d'activité) se met à jour dans le même commit que tout changement de besoin, d'exigence, de processus, d'habilitation ou de règle. Le cahier d'analyse remplace le cahier des charges fonctionnel et la matrice des rôles : il n'existe plus d'autre document d'exigences.
6. **Parties rédigées** : `docs/conception/parties/` (algorithmes, éditions, intégrité, API, reprise, exploitation) se mettent à jour comme le dossier, dans le même commit que le code concerné.
6. **Parties générées** : lance `pnpm docs:generer` ; ne modifie jamais `docs/conception/generes/` à la main.
7. **Avancement** : mets à jour `docs/conception/etat-avancement.md` (état, date, écarts) à la fin de chaque tâche.
8. **Réponses de la FSEG** : quand on te transmet une réponse (Qx, Hx), passe la règle de PROVISOIRE à CONFIRMÉE (ou modifie-la), mets à jour `docs/README.md` (questions ouvertes), le § 14 du dossier, les tests concernés, et retire les commentaires `// A CONFIRMER (Qx)` devenus inutiles.

Ces règles sont contrôlées : `pnpm docs:verifier` échoue en intégration continue si le code change sans le journal (ou sans le dossier pour un changement structurant), et un contrôle automatique de fin de tâche dans l'environnement de développement bloque la clôture d'une tâche tant que la vérification échoue. Ne contourne jamais ces contrôles (pas de `--no-verify`, pas de désactivation du contrôle) ; si un contrôle te semble faux, signale-le.

## Méthode de travail attendue

1. Lire la fiche d'écran et la section du plan d'incréments concernées.
2. Si une information manque ou est marquée « À CONFIRMER », appliquer la valeur provisoire indiquée, la rendre paramétrable, et l'ajouter en commentaire `// A CONFIRMER (Qx)`.
3. Écrire d'abord les tests (moteur de calcul : obligatoirement).
4. Implémenter API → contrats → écran.
5. Vérifier les critères d'acceptation de la fiche un par un.
6. Mettre à jour la documentation de conception (section ci-dessus) et lancer `pnpm docs:generer && pnpm docs:verifier`.
7. Ne pas ajouter de fonctionnalité non spécifiée ; proposer en fin de tâche.

## Définition de « terminé »

- Critères d'acceptation de la fiche satisfaits et couverts par des tests.
- Habilitations testées pour chaque route touchée.
- Journal d'audit écrit pour toute écriture sensible.
- Lint, typecheck et tests au vert.
- Messages d'erreur en français et en anglais, compréhensibles par un non-informaticien ; aucune clé manquante (test de complétude des catalogues `fr.json` / `en.json` au vert).
- Journal des modifications, dossier de conception, parties générées et état d'avancement à jour (`pnpm docs:verifier` au vert).
