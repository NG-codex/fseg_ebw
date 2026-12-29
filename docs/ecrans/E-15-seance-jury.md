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

Livré (`apps/web/src/pages/e15-seance-jury/`, DA-70, DA-76) :
- **Accès** : entrée de menu « Séance du jury » (rubrique Examens) et routes `/jury` (choix de la session) et `/sessions/:sessionId/jury`, au droit F-34 (L ou E). La liste des sessions ne propose que celles dont l'état permet les décisions (PV_PROVISOIRE, DELIBEREE : une session n'y arrive que par le PV provisoire, réservé aux sessions de `deliberation.sessions`). Une session ouverte par son adresse hors de ces états affiche sa raison (« Pas de délibération en session normale : ses résultats se publient après le calcul. », ou l'état de la session) et l'enregistrement reste désactivé.
- **Écran large** (≈ 65 % / 35 %, une seule colonne sous 1200 px) : à gauche, le PV de la matière choisie (TD, examen, note finale calculée, note délibérée en gras avec la date du jury, décision) ou de l'UE (« Toutes les matières de l'UE »), repris d'É-14 ; filtres session, formation, UE, matière au-dessus.
- **Fiche de délibération** (RG-28) de la matière (notes d'examen avant délibération) ou de l'UE (moyennes) : tranches, effectif, %, cumul, % cumulé, taux de réussite actuel, tels que servis par `GET /sessions/{id}/resultats` et `/resultats/ue` ; avec F-34 E, un clic sur une tranche remplit les bornes.
- **Statistiques annuelles des crédits** (RG-28, session du semestre 2, DA-76) de la formation des filtres, servies par `GET /sessions/{id}/resultats/credits?formation=` (crédits calculés, avant délibération) ; affichées avec le PV du semestre de la formation (`TableauSemestre` d'É-14) ; avec F-34 E et la portée « Crédits annuels », un clic sur une tranche remplit les bornes (une tranche fermée [60 - 60] donne [60 ; 61[, borne supérieure exclue). Rien pour la portée « Moyenne du semestre » : aucune fiche n'est servie sur les moyennes de semestre.
- **Nouvelle décision collective** (F-34 E) : portée (note d'examen d'une matière, note finale d'une matière, moyenne d'une UE, moyenne du semestre ; crédits annuels en session du semestre 2), référence = la matière ou l'UE du PV affiché, ou la formation des filtres pour la moyenne du semestre et les crédits annuels (le PV suit la portée : matière, UE ou semestre de la formation) ; le serveur vérifie que la référence désigne ce que la portée vise dans l'année de la session (422), borne inférieure incluse, borne supérieure exclue, note ou crédits attribués, date du jury (aujourd'hui par défaut), motif obligatoire ; vérification par le schéma partagé `DecisionCollectiveSchema` (champs requis selon la portée, bornes, barème, motif), avertissement non bloquant si la valeur attribuée est sous la borne inférieure, puis `ConfirmationSensible` qui rappelle la décision et le recalcul. Après l'enregistrement, la session (version), le PV, la fiche et les décisions sont relus : l'effet du recalcul s'affiche.
- **Décisions déjà prises** (F-34 L) : ordre, portée et référence (code et intitulé), bande et attribution, date du jury, auteur, motif ; une décision annulée resterait affichée, barrée.
- **Lecture seule** avec F-34 L sans E : pas de formulaire ni de remplissage par la fiche. Lien « Suivi de la session » vers É-13 (où se clôt la délibération) avec F-28 seulement.
- **Éléments de délibération signés** (W-07 étape 4, DA-75) : sous les décisions, bloc qui, une fois la session délibérée (ou publiée, verrouillée), reçoit avec F-34 E la référence et le PDF signé par le jury, une seule fois (`POST /sessions/{id}/elements-deliberation`) ; ensuite il affiche la date, l'auteur, la référence et le lien de téléchargement (F-34 L). Écart avec le critère 8 : le dépôt suit « Délibérer » (É-13) au lieu de le conditionner.
- Serveur : la liste des décisions sert en plus la référence lisible (`reference` : code et intitulé, dans la langue du compte) et l'auteur (`auteur`).

Non livré (non servi par le serveur, ou fermé) :
- statistiques annuelles des crédits et PV du semestre en **lecture seule** (F-34 L sans E) : la vue « semestre » n'est ouverte que par le choix de la portée, que ce compte n'a pas ;
- décisions **crédits annuels** saisies avant le 23/12/2026 (référence = la session) : appliquées à toute la session, comme avant, et listées sans référence lisible ; les statistiques des crédits d'un calcul antérieur (une seule fiche pour la session) ne sont pas servies : le prochain recalcul (une décision suffit) les répartit par formation ;
- **aperçu** avant enregistrement (« 12 étudiants concernés · taux 61 % → 68 % ») et nombre d'étudiants concernés par décision : aucune route de simulation ; l'interface ne recalcule rien (invariant 6) ;
- **annulation motivée** d'une décision (statut `ANNULEE` au modèle, aucune route) ;
- **décisions individuelles** (F-35) : fermées par le jeu de règles (`deliberation.individuelles = false`, Q8), aucune route ;
- **clôture** « Délibérer » : bouton d'É-13 (autre lot) ; le secrétaire du jury n'a pas F-28 et n'ouvre pas É-13 ;
- **PV définitif** (F-36), date du jury en barre supérieure, filtres « Cas limites » et « Non validés », dépôt des éléments de délibération signés (critère 8).

## Recette du 28/12/2026 (point 8.0-c)

Décision `CREDITS_ANNUELS` : les crédits accordés ne dépassent pas le total de l'année de la formation (somme des crédits de ses UE, 60 en licence) ; sinon 422 sur `creditsAttribues`, rien n'est enregistré.
