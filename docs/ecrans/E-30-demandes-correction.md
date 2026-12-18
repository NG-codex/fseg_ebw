# É-30 Demandes de correction

- **Route** : `/demandes-correction`
- **Profils** : OSE (dépose : en-têtes, notes de TD) ; OSN (dépose : notes d'examen) ; RE (dépose et applique : en-têtes, notes d'examen et de TD) ; RF (dépose : maquette, établissement) ; GS (marque traitées : maquette, établissement) — droits lus dans la section `demandes_correction` de `habilitations.yaml`
- **Fonctions** : F-77, F-20, F-23, F-25, F-16, F-18, F-03, F-57
- **Règles** : RG-57, RG-39, RG-31, RG-53
- **Objectif** : corriger une donnée saisie (en-tête de copie, note d'examen, note de TD) après la fin de saisie, le contrôle ou la levée d'anonymat, ou signaler une erreur de la maquette ou de l'identité de l'établissement, par une demande motivée traitée par une autre personne (décision du chef de produit du 18/12/2026).

## Disposition
- Liste des demandes : numéro (`DC-AAAA-NNNN`), date, objet, épreuve ou matière, numéro d'anonymat (jamais de nom pour une note d'examen), valeur actuelle, valeur proposée, motif, pièce, statut, traitée par, badge « recalcul requis ». Filtres : statut, objet, épreuve, matière, « mes demandes ».
- Bouton « Demander une correction » (aussi depuis É-09, É-10, É-11, É-03, É-21) → fenêtre modale : objet ; copie par épreuve et numéro d'anonymat, ou matière et étudiant (TD), ou cible en texte (maquette, établissement) ; valeur proposée ; motif* ; référence de la pièce.
- Clic sur une demande → fenêtre modale `lg` : avant / après, motif ; boutons selon `actions` de la réponse : « Appliquer » (examens), « Marquer traitée » (maquette, établissement), « Refuser » (motif*), « Annuler la demande » (demandeur).

## Critères d'acceptation
1. Après « Terminer », l'opérateur des en-têtes dépose une demande de matricule ; le responsable des examens l'applique : la copie est rattachée à l'inscription du matricule proposé, journal `COPIE_CORRIGEE_SUR_DEMANDE` et `DEMANDE_CORRECTION_APPLIQUEE`.
2. Une demande de note d'examen désigne la copie par son numéro d'anonymat ; aucune réponse ne porte de matricule, de nom ni d'inscription.
3. Le demandeur ne traite pas sa propre demande, ni l'auteur de la donnée corrigée (422 `erreurs.validation.memeAuteur`).
4. Session publiée ou verrouillée, ou PV définitif édité : dépôt et application refusés (409 `ETAT_SESSION_INVALIDE`).
5. Le responsable de la faculté dépose une demande de maquette ; la scolarité la marque traitée ; l'opérateur des en-têtes ne peut pas en déposer (403).
6. Seul le demandeur annule sa demande en attente.
7. La liste ne montre que les demandes du compte et celles dont il traite l'objet ; avant la levée, la séparation RG-39 s'applique aux demandes comme aux saisies.
