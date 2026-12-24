# É-19 Enseignants et salles

- **Routes** : `/referentiels/enseignants` ; `/referentiels/enseignants/affectations` ; `/referentiels/salles`
- **Profils** : GS (E) ; RF (V des affectations) ; RE (L) ; ENS (L, sa propre fiche, ses affectations et ses effectifs)
- **Fonctions** : F-49, F-50, F-51, F-67
- **Objectif** : tenir les référentiels utilisés par la maquette, les épreuves et les PV.

## Enseignants
`TableauListe` : nom, prénoms, grade, département, matières de l'année, effectif total. Création et modification dans une fenêtre modale `FenetreFormulaire` taille `lg` (maquette V48, règle 9 du gabarit) : identifiant de l'enseignant* (unique, ex. ENS-0142), nom*, prénoms*, grade (liste), département (liste), téléphone, courriel, actif, compte utilisateur lié (pour le profil ENS) ; contrôle de doublon sur le nom et les prénoms. Fiche : matières par année avec rôle (responsable, co-intervenant, chargé de TD), groupe de TD et effectifs par matière (F-51).

## Affectation des enseignants aux matières (F-67, RG-40)
Deux entrées, même données :
- **Par matière** : bandeau de sélection (année, cycle, niveau, spécialité, UE) ; tableau des matières de la maquette avec, pour chacune, le responsable, les autres intervenants, l'état (« Proposée », « Validée ») et un signal « Sans responsable » ; fenêtre modale « Affecter un enseignant » (taille `md`) : enseignant (recherche sans accents), rôle*, groupe de TD, volume horaire, date de début*. Case « Affecter aussi dans les autres spécialités qui ont cette matière » (même code).
- **Par enseignant** : charge de l'enseignant pour l'année (matières, rôles, volume horaire, effectifs).

Les actions Remplacer et Annuler ouvrent une fenêtre modale avec motif ; Refuser en lot ouvre `ConfirmationSensible`.

Actions : Proposer (GS ; un second responsable validé en cours est refusé dès la proposition) ; Valider / Refuser (RF, en lot, tout ou rien ; un refus motivé annule l'affectation) ; Remplacer (GS : date de fin + motif, puis nouvelle affectation) ; Annuler (GS, motif) ; « Reprendre les affectations de l'année précédente » (GS, après duplication de la maquette, toutes proposées) ; Imprimer « Répartition des enseignements » (par département ou par niveau, PDF et Excel).

## Salles
Nom* (unique), capacité* (entier > 0). Utilisées pour planifier les épreuves (`Epreuve.salleId`).

## Règles
- Un enseignant qui a des affectations n'est jamais supprimé ; il peut être désactivé (ses affectations en cours doivent d'abord être clôturées).
- Le nom imprimé sur un PV est celui du responsable dont l'affectation était en cours à la date de la session ; un PV déjà archivé ne change pas.
- Une affectation n'est jamais supprimée : clôture ou annulation motivée, au journal. La clôture prend effet aussitôt (statut CLOTUREE, date de fin) : l'affectation ne compte plus dans le périmètre de l'enseignant.
- Identifiant de l'enseignant : forme `ENS-` suivie de 4 à 8 chiffres.

## Critères d'acceptation
1. Effectif d'un enseignant = somme des inscrits des formations de ses matières pour l'année.
2. ENS ne voit que sa fiche.
3. Un second responsable validé en cours sur la même matière est refusé : « Cette matière a déjà un responsable (M. X, depuis le 01/10/2026). Clôturez son affectation pour le remplacer. »
4. Après validation d'une affectation de chargé de TD, l'enseignant voit la matière dans É-09 (si `saisieTdParEnseignant`) ; après clôture, il ne la voit plus, même par l'URL (403).
5. Affecter ECO3251 (commune à 5 spécialités de L3) avec la case cochée crée 5 affectations, une par formation.
6. Remplacement au 15/01 : le PV de la session normale du semestre 1 (composée en décembre) porte l'ancien responsable ; celui du semestre 2 le nouveau.
7. La maquette d'une formation dont une matière n'a pas de responsable validé est signalée dans É-03 (« 3 matières sans responsable »), sans bloquer.

## Réalisation (23/12/2026)

- **Critère 6** : le PV des notes par matière (`RESULTATS_MATIERE`) imprime le responsable dont l'affectation était en cours le jour de l'épreuve de la matière dans la session (affectations validées et clôturées depuis), à défaut à la date du calcul ; la liste des notes de TD (`NOTES_TD`) imprime le responsable en cours à l'édition, dans son cartouche et sa zone de signature. Le nom vient des données du document, aucun en-tête n'est écrit dans un gabarit.
- **Import par le modèle Excel (É-27)** : feuilles Enseignants, Affectations et Salles ; création, modification, désactivation d'un enseignant, lien avec son compte de connexion, proposition d'une affectation (validée ensuite par RF) et clôture par « Actif = N » vérifiées de bout en bout. Les salles n'ont toujours ni route ni écran ; le fichier est le seul moyen de les tenir (clé : nom).

## Réalisation de l'interface (12/12/2026)

Style v3 (15/12/2026, DA-53) : en-tête de page avec phrase-résumé, cartes, titres en serif, badges en pastilles, champs arrondis ; phrase-résumé (enseignants, en activité ; matières et responsables pour les affectations) ; recherche dans la carte de la liste ; affectations : une seule carte, cycle et niveau en barres segmentées, boutons « Reprendre » et « Valider la sélection » dans l'en-tête — le lien « N affectations à valider » du bandeau disparaît, le compteur passe dans la phrase et le bouton ouvre la même validation.

Écran porté sur `/enseignants` (liste, détail `?annee=`, création, modification) et `/affectations` (liste, proposition, décision en lot `valider`, `cloturer`, `annuler`, reprise d'une année `reprendre`). Écarts avec la fiche et les maquettes V10, V11, V43, V48 :

- **Salles (V11)** : pas d'écran ni d'onglet, le serveur n'a pas de route `/salles`.
- **Effectifs** (colonne de la liste, charge de l'enseignant, « 320 étudiants ») : retirés, le serveur ne les fournit pas. La liste montre le nombre de matières et le volume horaire ; le détail, le total annuel en heures.
- **Impression et export** (liste des enseignants, charge d'un enseignant, répartition des enseignements) : retirés, pas de route d'édition.
- La reprise des affectations de l'année précédente annonce le nombre d'affectations créées (à valider).
