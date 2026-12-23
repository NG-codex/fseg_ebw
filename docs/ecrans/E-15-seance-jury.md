# É-15 Séance du jury

- **Route** : `/sessions/:sessionId/jury`
- **Profils** : SJ (E décisions) ; RE (E PV provisoire, V PV définitif) ; RF (L)
- **Fonctions** : F-33, F-34, F-35, F-36
- **Objectif** : accompagner la séance de délibération : le jury décide, l'application applique et trace.

## Disposition (écran large, utilisable en projection)
- **Barre supérieure** : session, formation (sélecteur), état (`BadgeEtatSession`), date du jury (saisie), bouton RE « Éditer le PV provisoire » (si CALCULEE).
- **Zone gauche (≈ 65 %) — PV provisoire interactif** : une ligne par étudiant ; colonnes UE et matières ; note calculée ; si une décision s'applique, note délibérée en gras à côté de la note calculée barrée légèrement, avec l'identifiant de la décision. Filtres : « Cas limites » (notes dans une plage paramétrable, défaut 9,00–9,99), « Non validés ».
- **Panneau d'aide** au-dessus du PV : la **fiche de délibération note d'examen** de la matière sélectionnée (tranches de 2 points, effectif, %, cumul — RG-28), et pour une délibération annuelle les **statistiques annuelles des crédits** (tranches de crédits) ; taux de réussite actuel. Ce sont les documents que le jury annote aujourd'hui à la main (« 08 ≤ x < 10 → 10/20 », « [45 - 50[ ramener à 60 »).
- **Zone droite (≈ 35 %) — Décisions du jury** :
  - Onglet « Décision collective » : portée (**note d'examen d'une matière**, matière, UE, semestre, **crédits annuels**), un clic sur une ligne de la fiche de tranches pré-remplit les bornes, référence, borne inférieure, borne supérieure, note attribuée, motif ; **aperçu** en direct : « 12 étudiants concernés · taux de réussite 61 % → 68 % » ; bouton « Enregistrer la décision ».
  - Onglet « Décision individuelle » : affiché seulement si `deliberation.individuelles = true`. **Désactivé** : la FSEG délibère par bornes collectives seulement (Q8, 02/12/2026). S'il est réactivé : étudiant, matière ou UE, note attribuée, motif obligatoire.
  - Liste des décisions saisies (ordre, type, portée, bornes, note, nombre d'étudiants concernés, auteur) ; action « Annuler » (motif) tant que la session n'est pas DELIBEREE.
- **Bas** : bouton SJ « Clore la délibération » (→ DELIBEREE) ; bouton RE « Produire le PV définitif » (→ édition PV, puis Publier depuis É-13).

## Règles
- Les décisions sont des **entrées du moteur** (RG-13) : enregistrer ou annuler une décision relance le calcul de la session et rafraîchit le PV.
- Bornes : 0 ≤ inférieure ≤ supérieure ≤ 20 ; note attribuée ∈ [0 ; 20] ; motif ≥ 10 caractères.
- Avertissement (non bloquant) si la note attribuée est inférieure à la borne inférieure.
- Après DELIBEREE : décisions en lecture seule ; modification uniquement via réouverture (É-13).

## Règles issues du retour de la FSEG (02/12/2026)
- La séance n'existe que pour une session de **rattrapage** (RG-10) ; pour une session normale, l'écran indique « Pas de délibération en session normale ».
- Le jury délibère matière par matière ; une matière peut ne pas être délibérée (aucune décision).
- Clôture : dépôt de la copie numérisée des éléments de délibération signés (PDF) et de leur référence ; obligatoire pour marquer la session délibérée.

## Critères d'acceptation
1. Décision [9,50 ; 9,99] → 10 en Microéconomie : aperçu exact du nombre d'étudiants concernés avant enregistrement ; après enregistrement, notes délibérées à 10,00, notes calculées conservées (E7, E8).
2. Annuler une décision rétablit les notes précédentes après recalcul ; la décision reste visible, barrée, avec motif.
3. Avec le paramétrage actuel (`deliberation.individuelles = false`), l'onglet « Décision individuelle » est absent et `POST /sessions/{id}/decisions` de type INDIVIDUELLE est refusé (422) ; s'il est réactivé, une décision individuelle sans motif est refusée.
4. Le PV définitif liste en annexe toutes les décisions appliquées (type, bornes, note, nombre d'étudiants, date du jury).
5. SJ ne peut pas publier ; RE ne peut pas saisir de décision (sauf cumul RE+SJ autorisé sous condition).
6. Décision NOTE_EXAMEN [8 ; 10[ → 10 sur une matière 70/30 : finales recalculées (E25, E26).
7. Décision CREDITS_ANNUELS [45 ; 50[ → 60 : les étudiants concernés passent à 60 crédits ; UE marquées « acquise par décision du jury » (E27).
8. « Marquer délibérée » refusé sans la référence et le PDF des éléments de délibération : « Joignez les éléments de délibération signés par le jury. »
9. Une session normale ne propose pas de séance du jury ; ses résultats se publient après calcul.

## État de réalisation (23/12/2026)

Routes servies, écran non livré :
- `POST /sessions/{id}/pv-provisoire` (F-33 E) : CALCULEE → PV_PROVISOIRE, session de rattrapage seulement (`deliberation.sessions`) ; bouton sur É-13. Le PV provisoire est le PV des notes tiré des éditions (filigrane « PROVISOIRE »).
- `GET /sessions/{id}/decisions` (F-34 L) et `POST /sessions/{id}/decisions` (F-34 E) : décisions **collectives** (portée, bornes avec borne supérieure exclue, note ou crédits attribués, date du jury, motif), suivies du recalcul par le moteur dans la même transaction ; la note calculée reste visible à côté de la note délibérée (É-14).
- `POST /sessions/{id}/deliberer` (F-34 E) : PV_PROVISOIRE → DELIBEREE.

Restent : l'écran lui-même (PV interactif, panneau des décisions, aperçu avant / après), l'annulation motivée d'une décision, les décisions individuelles (F-35, fermées tant que `deliberation.individuelles` est faux, Q8) et le PV définitif (F-36, avec le verrouillage).
