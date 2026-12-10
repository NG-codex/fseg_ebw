# 2. Construire le socle (lot 0, T001 à T099)

Objectif : à la fin du lot 0, l'application démarre, affiche le gabarit (menu, en-tête, sélecteur de contexte) dans les deux langues, se connecte au serveur fictif avec chacun des huit profils, et toutes les barrières de qualité passent.

## 2.1 Ordre conseillé

| Pas | Tâches | Ce qu'on obtient | Comment vérifier |
|---|---|---|---|
| 1 | T001 à T003 | monorepo, application Vite, bibliothèques | `pnpm --filter web dev` affiche une page |
| 2 | T004 à T008 | outillage de qualité et scripts de la racine | chaque script passe sur le projet vide |
| 3 | T050 à T053 | paquet des contrats, client, schémas communs, clés | tests de schéma verts |
| 4 | T055 à T058 | serveur fictif, données fictives, comptes de démonstration | connexion simulée de chaque profil dans un test |
| 5 | T010 à T016 | thème, fournisseurs, traductions, formats | T012 et T015 verts |
| 6 | T017 à T021 | routeur, droits, menu, en-tête, gabarit | CA-CC-01, CA-CC-06, CA-CC-07 verts |
| 7 | T022 à T038 | composants partagés | un test par composant ; instantanés des états |
| 8 | T039 à T043 | erreurs globales, bascule de langue, tests fonctionnels et accessibilité du cadre | CA-CC-02 à CA-CC-10 verts |
| 9 | T061 | liste des routes proposées envoyée à l'équipe serveur | réponse consignée |

## 2.2 Points d'attention

- **Le menu** se construit à partir d'un tableau unique (ordre, clé de traduction, route, icône, fonction exigée, phase) tiré de la fiche du cadre commun § 1.1 ; il n'existe aucune autre liste d'entrées dans le code.
- **La grille de saisie** est le composant le plus délicat ; écrire un test par comportement G-01 à G-11 avant de la coder.
- **Les couleurs** ne s'écrivent que dans `theme.ts` ; la règle ESLint de T013 le garantit.
- **Le serveur fictif** valide chaque réponse avec le schéma Zod : une erreur de forme se voit tout de suite.

## 2.3 À documenter à la fin du lot

Une page par groupe de tâches avec le [modèle](modele-etape.md) : ce qui a été construit, les captures du gabarit en français et en anglais, les commandes de vérification et leur résultat.
