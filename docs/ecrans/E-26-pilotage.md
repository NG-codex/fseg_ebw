# É-26 Tableau de bord de pilotage de la faculté

- **Route** : `/pilotage` ; page d'accueil du profil RF (le bandeau « Validations en attente » d'É-02 y est repris en tête)
- **Profils** : RF (L)
- **Fonctions** : F-70 ; liens vers F-14, F-30, F-39, F-45 à F-47, F-62, F-67
- **Objectif** : donner au Doyen, sur un seul écran, l'ensemble des chiffres de la faculté pour l'année : préinscription, effectifs, paiements, examens, résultats, jury, requêtes et enseignements, avec la comparaison à l'année précédente.

## Disposition
1. **Filtres** (une ligne) : année académique (année courante par défaut), cycle, niveau, spécialité, case « Comparer à l'année précédente » (cochée par défaut). Mention « Données au JJ/MM/AAAA HH:MM » et bouton « Actualiser ».
2. **Validations en attente** (si au moins une) : cartes cliquables reprises d'É-02 (annulations de paiement, règles, affectations RE/SJ, en-tête, moratoires, corrections d'identité, blocages).
3. **Indicateurs clés** : huit cartes, chacune avec la valeur, l'écart à l'année précédente (flèche et valeur) et un lien vers l'écran détaillé :
   - Inscrits (É-06) ;
   - Dossiers de préinscription validés / soumis (É-23) ;
   - Taux de paiement, payants / inscrits (É-07) ;
   - Montant encaissé / attendu, en FCFA (É-18, onglet Paiements) ;
   - Taux de réussite de la dernière session publiée (É-14) ;
   - Part des étudiants ayant validé 100 % des crédits du semestre (É-14) ;
   - Admis en fin d'année et diplômés du cycle (documents du jury, É-17) ;
   - Requêtes ouvertes (É-16).
4. **Préinscription et effectifs** : entonnoir des dossiers (soumis, incomplets, validés, rejetés, inscrits) ; inscrits par niveau et spécialité (barres) ; répartitions par sexe, région d'origine, tranche d'âge et nationalité (barres horizontales).
5. **Paiements** : attendu, payé et reste par niveau (barres groupées) ; arriérés des années antérieures (RG-42) ; moratoires en cours avec les échéances des 15 prochains jours (RG-29) ; résultats retenus : nombre et montant restant dû (RG-30).
6. **Examens de l'année** : tableau des sessions (semestre, type, état, notes de TD validées en %, copies notées en %, épreuves contrôlées en %, date de publication) ; matières en retard (notes de TD non validées, épreuves non contrôlées), triées par ancienneté.
7. **Résultats** (sessions publiées seulement) : taux de réussite par niveau et spécialité ; répartition des étudiants par pourcentage de crédits validés (100 %, 80 à 99 %, 50 à 79 %, moins de 50 %) ; répartition des mentions (RG-27) ; les dix matières au plus faible taux de réussite (taux, moyenne, effectif) ; comparaison à l'année précédente.
8. **Jury et diplomation** : admis par niveau, diplômés par cycle, listes du jury signées et listes additives (RG-44).
9. **Requêtes** : reçues, traitées, fondées, délai moyen de traitement, par session.
10. **Enseignements** : affectations validées, proposées, à valider ; matières sans enseignant responsable (RG-40) ; volume horaire par enseignant (dix plus chargés).
11. **Évolution sur cinq ans** (courbes) : inscrits, taux de réussite, taux de paiement ; les années antérieures à l'application viennent de la reprise des données, une année sans donnée est affichée « — ».

## Actions
- Clic sur une carte, une barre ou une ligne : ouvre l'écran détaillé avec les mêmes filtres.
- « Imprimer la synthèse » : PDF A4 paysage, noir sur blanc, en-tête et pied de page paramétrés (É-21), sans zone de signature ; document interne (type `SYNTHESE_PILOTAGE`).
- « Exporter Excel » : un onglet par bloc.
- Aucune écriture.

## Règles
- Agrégats uniquement : aucun nom ni matricule sur l'écran ; le détail nominatif reste dans les écrans liés, selon les droits du profil.
- Les résultats ne portent que sur les sessions PUBLIEE ou VERROUILLEE ; les résultats retenus (RG-30) sont comptés et signalés en note.
- Mêmes règles d'affichage qu'É-18 : pourcentage avec une décimale et effectif entre parenthèses ; catégories de moins de 5 étudiants regroupées en « Autres » ; valeurs écrites sur les graphiques, couleur jamais seule porteuse d'information.
- Les chiffres sont calculés à l'ouverture et au clic sur « Actualiser », puis gardés 5 minutes en mémoire côté serveur ; la date de calcul est affichée.
- Les libellés suivent la langue de l'utilisateur ; les montants s'écrivent selon la langue (25 000 FCFA ou 25,000 FCFA).

## Critères d'acceptation
1. Chaque indicateur est identique au chiffre de l'écran détaillé correspondant (É-06, É-07, É-14, É-16, É-18, É-23) sur le jeu de recette.
2. Seul le profil RF accède à l'écran ; tout autre profil reçoit 403.
3. Aucune donnée nominative n'apparaît sur l'écran, dans le PDF ni dans l'export Excel.
4. Aucun résultat d'une session non publiée n'est affiché.
5. La comparaison à l'année précédente affiche « — » quand l'année précédente n'a pas de données.
6. Le PDF imprimé reproduit les chiffres affichés, en noir sur blanc, avec l'en-tête et le pied de page en vigueur.
7. L'écran s'affiche en moins de 3 secondes sur le jeu de recette.
