# 3. Réaliser un écran

Tous les écrans suivent les mêmes 14 étapes, numérotées dans `tasks.md` à partir du début de la plage de l'écran. Cette page les explique une par une, avec l'exemple complet de l'écran É-09 « Notes de travaux dirigés » (fiche `ecrans/E09-notes-td.md`, tâches T295 à T308).

Avant de commencer : lire la fiche en entier, ouvrir les maquettes à côté (`maquettes/E09-V27-notes-td.png` et `maquettes/E09-V27b-notes-td-controle-continu-seul.png`), noter les questions ouvertes qui touchent l'écran.

## Étape 1 — Schémas (T295)

But : décrire en Zod les données échangées par l'écran, une seule fois, pour le serveur et l'interface.

Exemple É-09 : dans `packages/contrats/src/notes-td.ts`, créer `ContexteNotesTd` (matière, mode `PRESENCE_ET_CC` ou `CC_SEUL`, bornes `presenceMax` et `controleContinuMax`, responsable, chargés, statut de validation), `LigneNoteTd` (voir `contrats-api.md` § 3), `GrilleNotesTd = { contexte, lignes }` et `SaisieNoteTd = { presence, controleContinu, version, motif? }`.

Vérifier : un test de schéma accepte l'exemple de la fiche et refuse une note sous forme de nombre au lieu d'une chaîne.

## Étape 2 — Serveur fictif (T296)

But : pouvoir développer et tester sans le vrai serveur.

Exemple É-09 : dans `mocks/handlers/notes-td.ts`, répondre à `GET /matieres/:id/notes-td` avec les 302 lignes fictives de la matière MAE1406 (dont 15 sans note), à `PUT …/:inscriptionId` en incrémentant `version` et en calculant `total` (le serveur fictif imite le serveur ; l'interface, elle, ne calcule jamais), à `POST …/valider`. Prévoir les erreurs : 409 `VERSION_PERIMEE` si la version envoyée est ancienne, 422 `MATIERE_ACQUISE` sur un matricule déclencheur documenté.

Vérifier : chaque réponse passe le schéma de l'étape 1.

## Étape 3 — Accès aux données (T297)

But : des crochets prêts à l'emploi, avec les bonnes clés et les bonnes invalidations.

Exemple É-09 : `api/notes-td.ts` expose `useGrilleNotesTd(matiereId)` (clé `['notes-td', matiereId]`, `staleTime` 0), `useSaisirNoteTd()` (mise à jour optimiste de la ligne), `useValiderNotesTd()` (invalide `['notes-td', matiereId]` et `['sessions', sessionId]`).

## Étape 4 — Traductions (T298)

But : tous les textes de la fiche, en français et en anglais, avant d'écrire le moindre composant.

Exemple É-09 : espace de noms `e09` ; clés pour le titre, le bandeau, les boutons, les badges d'état de ligne, les messages « Note hors barème (max {{max}}) », « Saisissez un nombre (exemple : 7,5). », « Deux décimales au plus. », « Cette matière n'a pas de TD. ». `pnpm i18n:verifier` doit passer.

## Étape 5 — Route et garde (T299)

But : l'adresse de la fiche s'ouvre pour les bons profils et refuse les autres.

Exemple É-09 : route `/evaluations/td` avec les paramètres de la fiche, chargement paresseux, garde F-16 L ; l'opérateur de saisie des notes reçoit « Accès refusé » même en tapant l'adresse.

## Étape 6 — Interface fidèle à la maquette (T300)

But : reproduire la maquette zone par zone ; le détail coché sous T300 dans `tasks.md` est la liste à suivre.

Méthode : construire de haut en bas (fil d'Ariane, sélecteur de contexte, titre, bandeau de contexte, barre d'actions, bandeau de compteurs, grille), avec les composants partagés ; recopier les textes exacts de la fiche ; comparer à la maquette à 100 % de zoom en 1366 × 768.

Pièges de l'exemple : la colonne « Total /20 » est en lecture et affiche la valeur du serveur ; en mode « contrôle continu seul » (V27b), il n'y a qu'une colonne notée sur 20 et un badge après le titre.

## Étape 7 — Actions (T301)

But : chaque ligne du tableau « Actions » de la fiche, avec son droit, sa condition, sa raison de désactivation et son appel.

Exemple É-09 : « Valider les notes de TD » est désactivé avec la raison « 15 notes manquantes. » tant qu'il manque des notes ; il ouvre `ConfirmationSensible` avec le texte exact de la fiche ; une correction à partir de la version 2 exige un motif.

## Étape 8 — États (T302)

But : chargement, vide, erreur, lecture seule, hors ligne, avec les bandeaux du cadre commun.

Exemple É-09 : matière sans travaux dirigés → état vide « Cette matière n'a pas de TD. » ; matière validée → grille en lecture seule et statut « Validée par … le … » ; coupure réseau → bandeau hors ligne, lignes gardées sur le poste.

## Étape 9 — Tests unitaires et d'intégration (T303)

But : un test par critère marqué « Unitaire » ou « Intégration », écrit **avant** le code qu'il vérifie (voir [la page 5](05-tests-et-qualite.md)).

Exemple É-09 : « É-09 critère 1 — borne de la présence » : taper 8,5 dans la présence, vérifier le message et qu'aucune requête `PUT` n'est partie.

## Étape 10 — Tests fonctionnels (T304)

But : un scénario Playwright par critère marqué « Fonctionnel », avec les étiquettes indiquées.

Exemple É-09 : saisie de 50 lignes au clavier seul, sans souris ; vérification de « Enregistré à hh:mm ».

## Étape 11 — Accessibilité (T305)

Analyse axe-core de la page dans chacun de ses états ; parcours complet au clavier ; lecture des badges par un lecteur d'écran.

## Étape 12 — Comparaison à la maquette (T306)

Capture en 1366 × 768 dans `docs/guide-frontend/captures/E09-V27.png`, posée à côté de la maquette ; chaque écart est soit corrigé, soit inscrit dans la fiche comme question ouverte.

## Étape 13 — Guide (T307)

Copier le [modèle](modele-etape.md) dans `etapes/E09-notes-td.md`, le remplir, ajouter une ligne au [journal](journal.md).

## Étape 14 — Clôture (T308)

Passer les tâches à « Fait » dans `tasks.md`, mettre à jour les questions ouvertes de la fiche, ouvrir la demande de fusion ([page 6](06-demande-de-fusion.md)).

## Ordre des écrans

Suivre les lots de `plan.md` § 10 : É-01, É-02, É-03, É-04, É-21, É-20 ; puis É-05, É-06, É-08, É-25, É-19 ; puis É-09, É-10, É-11, É-12, É-13, É-14 ; puis É-17, les éditions et É-27.
