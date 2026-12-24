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

## Réalisation de l'interface (22/12/2026)
Écran `apps/web/src/pages/e30-demandes-correction`, entrée « Demandes de correction » du menu Examens, branché sur `GET /demandes-correction`, `GET /demandes-correction/{id}`, `POST /demandes-correction` et `POST /demandes-correction/{id}/{appliquer|traiter|refuser|annuler}`.

- **Accès** : la route et l'entrée du menu s'ouvrent avec l'une des fonctions F-77, F-20, F-23, F-25, F-16, F-18, F-03 ou F-57 ; la liste ne contient que ce que le serveur sert au compte. F-03 E et F-57 E (traitement de la maquette et de l'établissement par la scolarité) en font un écran de travail : l'entrée s'affiche sans figurer dans `menu_lecture` (DA-79) ; F-03 L ou F-57 L seuls ne l'affichent pas. La carte `DEMANDES_CORRECTION` du tableau de bord ouvre l'écran avec ses filtres (statut « en attente »).
- **Filtres** dans l'adresse (`statut`, `objet`, `epreuve`, `matiere`, `mien`) : un lien garde la sélection.
- **Liste** : numéro, date, objet et cible (code de la matière et numéro d'anonymat, jamais de nom), valeur actuelle → valeur proposée, demandeur, statut, « Recalcul nécessaire ».
- **Détail** (fenêtre `lg`) : avant / après, motif, pièce, dépôt et décision ; boutons tirés de `actions` ; commentaire facultatif pour appliquer ou marquer traitée, obligatoire pour refuser (10 caractères au moins). Maquette et établissement : lien vers l'écran où faire la correction avant de la marquer traitée. PV définitif édité (409, `params.pvDefinitif`) : encadré qui renvoie vers les requêtes des étudiants ; conflit de version : « Recharger ».
- **Dépôt** : « Demander une correction » propose ici la maquette et l'établissement (F-77 E) ; les autres objets renvoient à leur écran de saisie, où le bouton préremplit le contexte : É-10 (en-tête), É-11 (note d'examen), É-09 (note de TD, étudiant choisi dans la grille, « présence et participation » absent en mode CC seul), É-12 (épreuve levée : note d'examen ou en-tête), É-03 et É-21 (F-77 E). Une demande sur l'établissement renvoie en brouillon la version soumise (texte d'aide de la fenêtre, RG-57) ; « Ouvrir l'établissement » du détail mène alors la scolarité au brouillon à corriger. Le bouton n'apparaît qu'une fois la correction directe impossible (saisie terminée, épreuve contrôlée ou anonymat levé). Le corps est vérifié par `DemandeCorrectionCreationSchema` avant l'envoi ; une note s'écrit « 14,5 » et part « 14.5 ».
