# É-13 Suivi de session

- **Route** : `/sessions/:sessionId`
- **Profils** : RE (E) ; OSE, OSN (L complétude) ; RF (L)
- **Fonctions** : F-27, F-28, F-31, F-32 (création de la session de rattrapage), F-40 (publication)
- **Objectif** : piloter une session de bout en bout et lancer le calcul.

## Disposition
1. **Frise d'états** horizontale : Ouverte → Saisie → Contrôlée → Anonymat levé → Calculée → PV provisoire → Délibérée → Publiée → Verrouillée ; état courant en surbrillance, états passés avec date et auteur.
2. **Complétude** : tableau par épreuve (copies, notées, absentes, TD manquants) ; total des anomalies.
3. **Calcul** : bouton « Calculer les résultats » ; dernière exécution (date, auteur, version des règles, empreinte) ; liste des anomalies renvoyées par le moteur (NOTE_MANQUANTE, HORS_BAREME, REGLE_NON_DEFINIE) avec lien vers l'écran de correction.
4. **Synthèse** après calcul : par matière, nombre de validés / non validés / absents, taux de réussite ; lien vers É-14.
5. **Rattrapage** (session normale) : nombre d'étudiants et de matières concernés ; bouton « Créer la session de rattrapage » (crée la session SR et les épreuves des matières concernées).
6. **Actions d'état** : selon `docs/regles-de-gestion.md` § 5 (Éditer PV provisoire, Publier, Verrouiller, Rouvrir), chacune via `ConfirmationSensible`.

## Règles
- Calcul refusé s'il reste une anomalie bloquante : message « Calcul impossible : 5 notes manquantes. » + liste.
- Recalcul possible en CALCULEE (remplace les résultats ; ancienne exécution conservée).
- RG-12 non définie : anomalie REGLE_NON_DEFINIE non bloquante, affichée en orange avec le texte « Capitalisation et passage en attente de la décision de la FSEG (Q7). »
- Publier une SN S1 directement depuis CALCULEE (RG-10) ; sinon depuis DELIBEREE.
- La publication crée, dans la même transaction, les `RetenueResultats` des étudiants n'ayant pas atteint le seuil de publication ou sous moratoire non régularisé (RG-30) ; la `ConfirmationSensible` affiche « 12 étudiants auront leurs résultats retenus » avec un lien vers la liste (É-25).
- Verrouiller : seulement après la date limite des requêtes.

## Critères d'acceptation
1. Jeu de recette complet → calcul sans anomalie bloquante ; résultats conformes aux exemples E1–E9.
2. Une note manquante → bouton actif, mais le calcul renvoie l'anomalie et n'enregistre rien.
3. Chaque transition d'état est journalisée avec auteur et date, et affichée dans la frise.
4. « Créer la session de rattrapage » ne crée des épreuves que pour les matières ayant au moins un étudiant concerné.
