# É-14 Résultats par matière et par UE

- **Route** : `/sessions/:sessionId/resultats`
- **Profils** : RE (E impression) ; SJ, RF (L) ; ENS (L, ses matières) ; GS (L)
- **Fonctions** : F-29, F-30
- **Objectif** : consulter les résultats calculés et imprimer les résultats par matière.

## Disposition
- Filtres : formation, UE, matière ; bascule « Par matière » / « Par UE » / « Semestre ».
- **Par matière** : matricule, noms et prénoms, TD, examen, note finale, note délibérée (si différente, avec icône et infobulle « Décision du jury du JJ/MM/AAAA »), statut en texte.
- **Par UE** : une colonne par matière (note finale) + moyenne d'UE (pondérée par crédits, RG-05) + lettre (RG-27, si barème) + crédits acquis + statut ; les matières acquises par compensation sont marquées « (C) ».
- Les étudiants dont les résultats sont retenus (RG-30) portent le badge « Résultats retenus — paiement » ; ils restent visibles ici (usage interne).
- **Semestre** : une ligne par étudiant, colonnes UE, moyenne, crédits (si RG-12 définie), statut.
- Bandeau statistique : inscrits, présents, validés, taux de réussite.
- Bouton « Imprimer les résultats de la matière » (PDF RESULTATS_MATIERE avec cartouche complet).

## Critères d'acceptation
1. Les colonnes TD/examen/finale correspondent exactement aux sorties du moteur (aucun recalcul côté front).
2. Une note délibérée est visuellement distinguée et la note calculée reste consultable.
3. ENS ne peut sélectionner que ses matières.
4. Le PDF porte le cartouche : année, semestre, session, niveau, filière, UE, matière, enseignant, statut provisoire/définitif.
5. Le PDF se termine par la répartition par tranches (RG-28).
6. Exemples E18 et E19 affichés conformément (compensation, crédits).
