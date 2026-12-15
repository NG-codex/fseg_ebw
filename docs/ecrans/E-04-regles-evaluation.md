# É-04 Règles d'évaluation de l'année

- **Route** : `/parametrage/regles`
- **Profils** : GS (E), RE (V), SJ et RF (L)
- **Fonctions** : F-05
- **Objectif** : consulter et faire évoluer le jeu de règles (voir `docs/regles-de-gestion.md`).

## Disposition
- En-tête : année, version en vigueur, statut (Brouillon / En attente de validation / En vigueur / Figée) ; dans l'historique, une version validée plus ancienne est « Remplacée ».
- Formulaire en sections : Notes de TD ; (la pondération examen / TD / TPE n'est plus ici : elle est portée par chaque matière dans la maquette, É-03, RG-02) ; Arrondi ; Seuils de validation ; Absence ; Rattrapage ; Droits universitaires ; Classement ; Délai des requêtes ; Saisie TD par les enseignants.
- Chaque paramètre PROVISOIRE porte un badge « À confirmer (Qx) ».
- Bouton « Historique des versions » → fenêtre modale `lg` : historique des versions (version, date, auteur, validé par) avec bouton « Comparer ».
- Encart « Tester » : choisir une matière de la maquette, saisir TD présence, CC, examen → affiche la note finale et le statut avec les règles du formulaire (appel au moteur, sans enregistrement).

## Champs et validations
| Paramètre | Contrôle |
| --- | --- |
| presenceMax + controleContinuMax | entiers > 0 ; somme = 20 |
| arrondi.decimales | 0, 1 ou 2 |
| seuils | décimaux ∈ [0 ; 20] |
| droits S1, S2 | entiers ≥ 0 ; S2 ≥ S1 si cumul |
| delaiRequetesJours | entier 1–60 |

## Actions
| Action | Profil | Effet |
| --- | --- | --- |
| Enregistrer le brouillon | GS | crée une version brouillon (une seule version en préparation à la fois ; sans paramètres, copie de la dernière version), puis la modifie tant qu'elle est en brouillon |
| Soumettre | GS | statut « En attente de validation » |
| Valider | RE | version en vigueur ; ancienne version conservée ; `ConfirmationSensible` si le jeu en vigueur est figé (« Les calculs déjà enregistrés gardent l'ancienne version ; les prochains utiliseront la nouvelle. ») |
| Tester | tous les profils ayant F-05 (L) | calcul d'essai, aucun enregistrement ; règles du formulaire, sinon d'une version, sinon en vigueur |

## Critères d'acceptation
1. Seuil de validation hors de [0 ; 20] refusé (« Le seuil doit être compris entre 0 et 20. »).
2. Encart Tester : TD 6/8 + 9/12, examen 10 → 11,50, Validé (règles par défaut).
3. Valider une nouvelle version alors que des notes existent : ancienne version conservée, `ExecutionCalcul` existantes inchangées.
4. GS ne peut pas valider ; RE ne peut pas modifier le brouillon.

## Réalisation de l'interface (12/12/2026)

Style v3 (15/12/2026, DA-53) : en-tête de page avec phrase-résumé, cartes, titres en serif, badges en pastilles, champs arrondis ; statut et version passent dans la phrase-résumé, avec « Revenir à la version courante » ; titres de section et étiquettes sans coupure ; barème, historique et simulateur au style commun (note du simulateur en serif).

Écran porté sur `/jeux-regles` (liste par année, création, modification, `soumettre`, `valider`) et `/jeux-regles/tester`. Écarts :

- Statuts du serveur : Brouillon, En attente de validation, En vigueur, Figée (pastille avec cadenas), Remplacée. Valider une nouvelle version alors que la version en vigueur est figée demande une confirmation avec motif ; le motif est transmis au serveur.
- Valeurs proposées par les listes lues du schéma `JeuReglesSchema` de `@fseg/contrats` ; paramètres PROVISOIRES signalés d'après `PARAMETRES_PROVISOIRES`.
- Encart « Tester » : champ TPE affiché quand la matière en porte ; résultat avec décision (validée, non validée, absent), cote, points et mention renvoyés par le serveur.
- Sans année choisie (aperçu), l'écran affiche l'état vide « Aucune année académique choisie ».
