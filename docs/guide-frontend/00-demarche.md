# 0. Démarche pilotée par les spécifications

## 0.1 Le circuit

Chaque morceau de l'interface passe par les mêmes six temps, toujours dans cet ordre (constitution, article 1) :

1. **Spécification** : la fiche de l'écran dans `docs/specs/001-frontend-phase-1/ecrans/` décrit l'interface fidèle à la maquette du dossier de conception, les champs, les actions, les données et les critères d'acceptation.
2. **Plan** : `plan.md` dit où va le code, quelles bibliothèques, quels composants partagés.
3. **Tâches** : `tasks.md` découpe l'écran en 14 étapes numérotées ; chaque étape a une colonne « Fait quand ».
4. **Tests qui échouent** : on écrit d'abord le test de chaque critère d'acceptation, avec l'identifiant du critère dans son titre. Il doit échouer.
5. **Code** : on écrit le code le plus simple qui fait passer le test.
6. **Documentation** : on met à jour la ligne de la tâche dans `tasks.md` et la page de l'étape dans ce guide.

## 0.2 Où trouver quoi

| Besoin | Document |
|---|---|
| Les principes non négociables | `docs/specs/000-constitution.md` |
| La vue d'ensemble de la phase 1 (profils, périmètre, parcours) | `docs/specs/001-frontend-phase-1/spec.md` |
| L'apparence exacte d'un écran | la fiche `ecrans/Exx-….md` et l'image `maquettes/Exx-Vyy-….png` |
| Les composants communs (menu, grille, fenêtres) | `ecrans/CC-cadre-commun.md` |
| Les documents imprimés | `editions/G1-pv-notes-matiere.md`, `editions/listes-phase1.md` |
| Les routes du serveur, les clés de cache, les erreurs | `contrats-api.md` |
| L'architecture et l'ordre des lots | `plan.md` |
| Le travail à faire et son état | `tasks.md` |
| Les règles de l'intégration continue | `specifications/integration-continue/` (autre chantier) |

## 0.3 Règle de fidélité

Les écrans et les documents reproduisent les maquettes du dossier de conception détaillée 0.36. Quand le texte du dossier et la maquette divergent, **la maquette fait foi** et l'écart est noté en question ouverte dans la fiche. Un élément d'une phase ultérieure visible sur une maquette est soit caché, soit affiché désactivé avec la raison « Disponible en phase 2 », comme la fiche l'indique pour chaque élément.

## 0.4 Quand la spécification est fausse ou incomplète

On ne corrige pas en silence dans le code. On modifie d'abord la fiche (dans la même demande de fusion que le code), on ajoute la raison et, si la question touche le métier ou le serveur, on l'inscrit dans la section « Questions ouvertes » de la fiche.
