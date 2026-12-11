# É-08 Autorisations à composer

- **Route** : `/inscriptions/autorisations`
- **Profils** : GS (E) ; OSE, RE, RF (L)
- **Fonctions** : F-15
- **Objectif** : produire, par semestre, la liste des étudiants autorisés et non autorisés à composer (RG-08, RG-09).

## Disposition
Filtres : semestre (1/2), niveau, filière. Deux onglets : « Autorisés (n) » et « Non autorisés (n) » ; colonnes : matricule, noms et prénoms, total payé, seuil, reste à payer, **moratoire** (référence et échéance si autorisé par moratoire, RG-29). Boutons « Imprimer (PDF) » et « Exporter (Excel) ».

## Règles
- Calcul à la volée à partir des paiements VALIDES et du seuil du jeu de règles en vigueur.
- L'impression porte l'en-tête de l'établissement, la date et l'heure d'édition (la liste évolue avec les paiements).
- Ces listes alimentent É-10 : seuls les autorisés sont proposés à l'attribution d'anonymat ; un non-autorisé peut être ajouté par RE avec motif (dérogation journalisée).

## Critères d'acceptation
1. Seuil S1 25 000 : étudiant à 25 000 autorisé, à 24 999 non autorisé.
2. Après enregistrement d'un reçu, l'étudiant passe d'onglet sans rechargement manuel (invalidation du cache).
3. PDF conforme au gabarit LISTE_AUTORISES avec en-tête et pagination.
4. Étudiant à 15 000 avec moratoire validé couvrant le S1 → onglet « Autorisés », mention « Moratoire n° … jusqu'au … ».
5. Moratoire saisi mais non validé par RF → reste « Non autorisé ».
