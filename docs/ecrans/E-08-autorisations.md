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

## Réalisation de l'interface (12/12/2026)

Style v3 (15/12/2026, DA-53) : en-tête de page avec phrase-résumé, cartes, titres en serif, badges en pastilles, champs arrondis ; une seule carte réunit les filtres (semestre et niveau en barres segmentées, spécialité), les onglets et le tableau ; le résumé devient la phrase sous le titre ; NOM en gras.

Interface branchée sur `GET /autorisations` et `GET /autorisations/export.xlsx` (F-15 L) ; elle reste vide sans serveur.

Écarts avec la fiche et la maquette V22 :

- **Export** : il n'y a qu'un export Excel, ouvert à tout compte qui voit l'écran (F-15) ; sa première ligne porte « DOCUMENT PROVISOIRE » (DA-82), sans référence car il n'est pas enregistré au centre des éditions. Le serveur ne produit pas encore l'édition PDF des listes, donc le bouton « Imprimer » est retiré.
- **Seuil** : il n'est affiché que pour le semestre listé, car le serveur ne renvoie que celui-là.
- **Changement de niveau** : il ouvre la première formation du niveau, par ordre du code de spécialité ou de filière.

Pièce manquante côté serveur : édition PDF des listes d'autorisés et de non autorisés.
