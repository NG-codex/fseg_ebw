### 12.1 Normes de code

| Domaine | Norme | Contrôle automatique |
| --- | --- | --- |
| Typage | TypeScript en mode strict (`strict`, `noUncheckedIndexedAccess`) ; `any` interdit sauf commentaire justifié | `pnpm typecheck` |
| Style | Prettier (formatage), ESLint (règles recommandées TypeScript, React, sécurité) | `pnpm lint` |
| Calcul exact | Aucune note, moyenne ou montant en `number` dans `packages/calcul` et les services de notes : `Decimal` seulement | Règle ESLint propre au projet (`fseg/decimal-obligatoire`) |
| Dépendances entre modules | `packages/calcul` n'importe que `decimal.js` et `crypto` (ni Prisma, ni NestJS, ni le réseau) ; les contrats n'importent ni l'API ni l'interface ; l'interface n'importe ni l'API ni le moteur de calcul ; le socle de l'API (`commun`, `config`, `prisma`) n'importe aucun module métier ; aucun import introuvable | dependency-cruiser (`pnpm depcruise`, `.dependency-cruiser.cjs`) |
| Textes | Aucun texte visible écrit en dur ; chaque clé présente en français et en anglais, sans texte vide ; toute clé écrite en toutes lettres dans le code (`t('…')`, `i18nKey`, `cle:`) présente dans les catalogues | Script `i18n:verifier` (`scripts/ci/verifier-i18n.mjs`) |
| Droits | Chaque route porte `@Droit('F-xx', …)` et a un test d'habilitation | Script qui compare les routes, `habilitations.yaml` et les tests |
| Secrets | Aucun mot de passe, clé ou jeton dans le dépôt | gitleaks sur tout l'historique (`scripts/ci/detecter-secrets.sh`, aussi `--index` avant un commit) |
| Commits | `type(module): résumé` (`feat`, `fix`, `docs`, `test`, `refactor`, `chore`), module en minuscules sans accents | Commits et titre de chaque demande de fusion (`scripts/ci/verifier-commits.sh`) |

**Branches et revues** : la branche `main` est protégée ; chaque travail se fait sur une branche courte (`feat/e11-saisie-notes`), fusionnée par demande de fusion après une revue par le second développeur et une intégration continue entièrement verte. Une demande de fusion cite les tâches du plan (I2-04…) et les fonctions ou règles touchées (modèle `.github/PULL_REQUEST_TEMPLATE.md`). La fusion se fait en un seul commit (*squash*) qui prend le titre de la demande. La protection est posée par le propriétaire du dépôt avec `scripts/ci/proteger-main.sh` : demande de fusion obligatoire, une approbation, conversations résolues, contrôle « Intégration continue verte » exigé sur une branche à jour, ni suppression ni réécriture forcée de `main`.

**Versions** : numérotation sémantique (1.0.0, 1.0.1 pour une correction, 1.1.0 pour une évolution) ; chaque version a une note de version en français (nouveautés, corrections, migrations de base, actions de l'administrateur), dans `docs/versions/vX.Y.Z.md` (modèle et procédure : `docs/versions/README.md`).

### 12.2 Stratégie de tests et seuils

| Niveau | Contenu | Outil | Seuil exigé |
| --- | --- | --- | --- |
| Moteur de calcul | Une série par règle RG-xx, cas limites L01 à L15 (Livre 4, A11), exemple illustré du cahier d'analyse | Vitest | 100 % des lignes et des branches de `packages/calcul` |
| Services de l'API | Contrôles métier, transitions d'état (§ 7.1), concurrence (§ 3.4) | Jest + PostgreSQL jetable | 80 % des lignes des services |
| Habilitations | Chaque route × chaque profil : autorisé → 2xx, refusé → 403 ; chaque paire de profils incompatibles refusée | Jest, tests générés depuis `habilitations.yaml` | 100 % des routes |
| Interface | Écrans, menu, composants et hooks (jsdom) | Vitest, Testing Library | Plancher de `apps/web/vite.config.ts` (24/12/2026 : 68 % des lignes, 70 % des fonctions, 80 % des branches), à relever, jamais à baisser |
| Contrats | Schémas Zod partagés : un exemple valide et un invalide par schéma | Vitest | 100 % des schémas |
| Bout en bout | Parcours par rôle dans un vrai navigateur (`e2e/`, DA-81) : connexion et menu de chaque rôle, inscription et paiement, note d'examen de la saisie à la publication ; à étendre jusqu'aux 22 cas d'utilisation (Livre 10) | Playwright | Parcours concernés verts à chaque demande de fusion, tous sur `main` et avant une livraison |
| Non-régression | Rejeu d'un semestre réel anonymisé déjà délibéré | Vitest | Zéro écart avec le PV officiel |
| Accessibilité | Écrans principaux analysés automatiquement | axe-core avec Playwright | Aucune erreur grave |
| Performance | Scénario de charge (Livre 12, P10) | k6 | Objectifs P10 tenus |
| Sécurité | Dépendances vulnérables ; analyse de base de l'application en recette | `pnpm audit`, Trivy, OWASP ZAP | Aucune vulnérabilité critique ou haute non traitée |

**Données de test** : le jeu de développement est entièrement fictif (`pnpm db:seed`), comme le jeu d'essai métier qui s'y ajoute pour les essais d'utilisation par l'équipe de la faculté (`pnpm db:seed:essai`, 305 étudiants, comptes nominatifs par profil, puis l'activité de l'année jouée par l'API avec ces comptes : programmes, notes, sessions des deux semestres, éditions) ; le jeu de recette est une copie anonymisée d'un semestre réel (noms, dates de naissance et matricules remplacés, notes conservées), produite par un script relu par le référent de la FSEG. Aucune donnée réelle n'entre dans le dépôt ni dans l'intégration continue.

### 12.3 Chaîne d'intégration continue

La chaîne est décrite dans `.github/workflows/ci.yml` et s'exécute sur GitHub Actions à chaque demande de fusion vers `main`, à chaque envoi sur `main` et à chaque étiquette `v*` (lancement manuel possible). Chaque travail installe l'espace de travail de la même façon (action locale `.github/actions/preparer` : pnpm à la version de `packageManager`, Node à celle de `.nvmrc`, installation figée par `pnpm-lock.yaml`). La logique est dans `scripts/ci/`, rejouable sur un poste ; le workflow ne fait que l'appeler.

```mermaid
flowchart TB
  A["Demande de fusion, envoi sur main<br/>ou étiquette vX.Y.Z"] --> P["Périmètre<br/>(ce qui existe déjà dans le dépôt)"]
  P --> C["Qualité<br/>lint, typecheck, dépendances, i18n,<br/>secrets, pnpm audit, convention des commits"]
  C --> D["Tests du moteur, des contrats<br/>et de l'interface (couverture)"]
  C --> E["Tests de l'API<br/>sur PostgreSQL jetable"]
  C --> F["Documentation vivante<br/>docs:verifier"]
  C --> I["Bout en bout Playwright, accessibilité<br/>parcours concernés par la demande,<br/>tous sur main et les étiquettes"]
  D --> G["Construction<br/>paquets, images Docker"]
  E --> G
  F --> G
  G --> H{"main<br/>ou étiquette ?"}
  H -- oui --> T["Analyse des images (Trivy)"]
  H -- non --> V
  T --> V["Intégration continue verte<br/>(contrôle exigé pour fusionner)"]
  I --> V
  V --> L{"Étiquette ?"}
  L -- oui --> K["Paquet de livraison et publication<br/>images, migrations, déploiement,<br/>note de version, SHA-256"]
```

| Travail | Ce qui le fait échouer | Quand il s'exécute | Durée indicative |
| --- | --- | --- | --- |
| Périmètre | — (indique ce qui existe : `apps/api`, Dockerfiles, et les parcours de bout en bout concernés) | Toujours | < 1 min |
| Qualité | Une erreur de lint ou de type, une dépendance interdite, une clé de traduction manquante, un écran sans parcours de bout en bout (`e2e:verifier`), un secret dans l'historique, une dépendance de production à vulnérabilité haute ou critique, un commit ou un titre hors convention | Toujours | 2 min |
| Tests du moteur, des contrats et de l'interface | Un test rouge ou une couverture sous le seuil fixé par le paquet (`pnpm test:unitaires`) | Toujours | 1 min |
| Tests de l'API (trois processus, une base chacun) | Un test rouge, une couverture des services sous 80 %, une route sans test d'habilitation, une migration qui ne s'applique pas, une base migrée qui diffère de `schema.prisma` (`db:verifier`) | Dès que `apps/api` existe | 5 min |
| Documentation vivante | Un schéma, une route, une habilitation, un écran ou le déploiement modifiés sans la documentation correspondante ; parties générées non à jour | Toujours | 1 min |
| Construction | Erreur de construction d'un paquet ou d'une image | Après les trois précédents | 3 min |
| Analyse des images (Trivy) | Vulnérabilité critique ou haute corrigeable dans une image | `main` et étiquettes, dès qu'un Dockerfile existe | 2 min |
| Bout en bout (Playwright, axe-core) | Un pas d'un parcours en échec, une erreur d'accessibilité grave | Demande de fusion : parcours concernés ; `main` et étiquettes : tous | 5 min |
| Intégration continue verte | Un des travaux ci-dessus en échec, annulé ou sauté (seul le bout en bout peut être sauté, quand aucun parcours n'est concerné) | Toujours | < 1 min |
| Paquet de livraison | Étiquette hors numérotation sémantique, version différente de `package.json`, note de version absente | Étiquettes `vX.Y.Z` seulement | 3 min |

Les images s'activent d'elles-mêmes à mesure que le code arrive ; les autres travaux sont obligatoires depuis le 24/12/2026 (DA-80) : un script retiré ou un travail sauté fait échouer la chaîne. Elle n'a pas à être modifiée quand un module ou un écran est ajouté, tant que le contrat des scripts est respecté (`GUIDE-DEVELOPPEMENT.md`, « Intégration continue »).

**Parcours de bout en bout (DA-81).** Le paquet `e2e/` contient un fichier par parcours et la carte `carte.mjs`, qui dit quels écrans et quels modules de l'API chacun traverse. `selection.mjs` compare les fichiers changés à cette carte :

| Ce qui change | Parcours joués |
| --- | --- |
| Un écran (`apps/web/src/pages/…`) ou un module métier de l'API | Ses parcours, plus la connexion et le menu |
| Du code commun : contrats, habilitations, menu, composants, base, moteur de calcul, socle de l'API, outillage | Tous |
| Les seuls textes d'interface (`fr.json`, `en.json`) | La connexion et le menu |
| Documentation, tests des paquets, scripts sans rapport | Aucun |
| `main` et étiquettes | Tous |

`scripts/ci/bout-en-bout.sh` (`pnpm test:e2e`) recrée la base `fseg_e2e`, y met le jeu fictif, construit l'application, la sert sur les ports 3100 et 5273, puis lance les parcours. Il se rejoue sur un poste sans toucher à la base de développement. Dans un parcours, les étapes d'avant passent par l'API avec les comptes du jeu fictif, l'action testée se fait dans le navigateur, et l'étape suivante du circuit est vérifiée. Les textes attendus viennent du catalogue `fr.json` et les comptes sont choisis par leurs droits.

La base de test de l'intégration continue est une base PostgreSQL jetable (service `postgres:16`) lancée pour la durée du travail, sans aucune donnée réelle ; c'est le seul cas où PostgreSQL tourne dans un conteneur (DA-21). Le script `scripts/ci/preparer-base-test.sh` y crée les mêmes rôles (`fseg_admin`, `fseg_app`), les mêmes bases (`fseg`, `fseg_test`) et les mêmes droits que sur un poste, avec les fichiers SQL communs de `scripts/sql/` qu'utilise aussi `envsetting.sh`, puis exporte les mêmes variables que le `.env` du poste (`DATABASE_URL`, `DATABASE_URL_APP`, `DATABASE_URL_TEST`, mots de passe tirés au hasard et masqués dans les traces). Les migrations (`db:deploy`) et le jeu fictif (`db:seed`) sont ensuite joués avant les tests. Avec `BASES_TEST=N`, le script crée aussi `fseg_test_1` à `fseg_test_N` : Jest lance N processus, chacun sur sa base, et réunit lui-même la couverture (aucun fichier échangé entre travaux, compatible avec Gitea).

**Compatibilité Gitea (DA-24)** : la même chaîne tourne sous Gitea Actions (act_runner) sans modification. Gitea lit `.github/workflows/` en l'absence de `.gitea/workflows/` (à ne pas créer) et le modèle `.github/PULL_REQUEST_TEMPLATE.md`. Pour le rester, la chaîne n'échange aucun artefact entre travaux, n'utilise aucune action ni fonction propre à GitHub, joint la base par le nom du service (`postgres`, travaux en conteneur sous Gitea) ou par le port publié (machine virtuelle sous GitHub), et publie les versions par l'API de la forge qui exécute (`scripts/ci/publier-version.sh` reconnaît Gitea par `GITEA_ACTIONS`). Pour basculer : déplacer le dépôt (historique et étiquettes), enregistrer un act_runner récent ayant accès à Docker (construction et analyse des images) et poser sur `main` une règle de protection équivalente (contrôle « Intégration continue verte », une approbation, fusion par squash).

### 12.4 Livraison et déploiement

1. **Étiquette** `v1.0.0` sur `main` (après fusion de la note de version `docs/versions/v1.0.0.md` et du passage de `package.json` à `1.0.0`) : l'intégration continue rejoue toute la chaîne, dont le bout en bout et l'analyse des images, puis produit le paquet de livraison `fseg-1.0.0.tar.gz` (images Docker enregistrées, migrations Prisma, dossier `deploiement/` avec les scripts d'installation et de sauvegarde, note de version, journal des modifications, fichier `SHA256SUMS`) et son empreinte `fseg-1.0.0.tar.gz.sha256`, publiés comme version du dépôt (`scripts/ci/paquet-livraison.sh`, `scripts/ci/publier-version.sh`).
2. **Recette** : installation du paquet sur le serveur de recette du CENADI ; migrations jouées sur la copie anonymisée ; scénario de bout en bout et rejeu du semestre ; procès-verbal de recette signé par la FSEG.
3. **Production** : hors période d'examens, sauvegarde manuelle préalable, puis procédure P4 (Livre 12) ; vérification après mise à jour (P4, contrôles de bon fonctionnement).
4. **Retour arrière** : images de la version précédente conservées ; une migration de base est toujours additive (jamais de suppression de colonne dans la même version que le code qui cesse de l'utiliser) ; si un retour arrière exige de revenir sur une migration, restauration de la sauvegarde manuelle prise juste avant.

### 12.5 Définition de « terminé »

Une tâche du plan de développement est terminée quand : le code et ses tests sont fusionnés sur `main` avec une intégration continue verte ; les seuils du § 12.2 sont tenus ; la documentation vivante est à jour (`docs:verifier`) ; l'écran concerné respecte sa fiche (Livre 5) et ses critères d'acceptation ; la démonstration à la FSEG est faite pour les tâches qui en prévoient une.
