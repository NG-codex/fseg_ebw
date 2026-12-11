# É-29 Lecture automatique des documents numérisés (vérification)

- **Routes** : `/lecture/dossiers` (GS) ; `/lecture/en-tetes?epreuve=` (OSE) ; `/lecture/fiches-report?epreuve=` (OSN) ; un même composant de vérification, ouvert depuis É-23, É-10 et É-11
- **Profils** : GS (E, dossiers) ; OSE (E, en-têtes) ; OSN (E, fiches de report) ; RE (L, taux de correction) ; jamais un profil sur les documents d'un autre usage (séparation des saisies)
- **Fonctions** : F-73 (dossiers), F-74 (en-têtes), F-75 (fiches de report)
- **Règles** : RG-49 ; puis les règles de la saisie remplacée (RG-34 à RG-37 ; RG-18, RG-39 ; RG-07)
- **Version** : 1.1 proposée, activée usage par usage après un pilote (Q78) ; conception détaillée au Livre 13, partie B
- **Phase** : **phase 3** (avril à juillet 2027). Non implémenté dans le POC ni en phase 2 : les en-têtes de copies et les notes des fiches de report y sont saisis manuellement (É-10, É-11) (décision du chef de projet, 08/12/2026).
- **Statut** : mode supplémentaire des écrans É-10, É-11 et É-23, désactivé par défaut ; il ne remplace aucune saisie, aucun contrôle, aucun écran existant.
- **Objectif** : proposer les valeurs lues sur les documents numérisés, les faire vérifier et confirmer par l'agent, puis les enregistrer avec les mêmes contrôles qu'une saisie manuelle.

## Disposition (commune aux trois usages)
1. **Dépôt** : glisser-déposer d'un PDF de plusieurs pages ou d'images (dossier numérique du candidat, lot d'en-têtes, fiches de report) ; pour les en-têtes et fiches, l'épreuve est choisie avant (ou lue sur le code QR de la fiche pré-imprimée) ; barre de progression « Lecture : 48 pages sur 120 ».
2. **Vérification**, écran partagé :
   - à gauche, l'image de la page ou de l'en-tête, zoomable, avec les zones lues encadrées ;
   - à droite, les valeurs proposées, chacune avec sa vignette (l'extrait de l'image), son indice de confiance et son contrôle (« Matricule inconnu pour cette épreuve », « Note hors bornes ») ;
   - les valeurs sûres en vert, les valeurs douteuses surlignées en or, les valeurs refusées par un contrôle en rouge brique ;
   - navigation au clavier : Entrée confirme et passe à la suivante, une frappe remplace la valeur.
3. **Vue en lot** (en-têtes et fiches) : grille de vignettes avec la valeur lue sous chacune ; filtre « À vérifier » ; bouton « Confirmer les valeurs sûres » (seulement celles au-dessus du seuil et sans alerte), puis les autres une à une.
4. **Bilan** : « 120 en-têtes lus · 113 confirmés sans correction · 6 corrigés · 1 illisible, saisi à la main » ; bouton « Enregistrer » qui passe par la route de saisie habituelle.

## Spécificités par usage
| Usage | Valeurs proposées | Où elles vont |
| --- | --- | --- |
| Dossier du candidat (GS) | Pièces reconnues (cochées dans la liste) ; identité ; baccalauréat | Formulaire du dossier (É-23, V14), champs pré-remplis encadrés d'or tant qu'ils ne sont pas confirmés |
| En-têtes (OSE) | Numéro d'anonymat (composteur) ; matricule lu par liste fermée des inscrits de l'épreuve, avec le nom écrit comme second indice ; en cas de doute, les trois candidats les plus probables (matricule et nom) à choisir d'un clic ; gabarit du modèle de cahier délimité une fois (zones tampon, matricule, nom) | Associations anonymat-matricule de l'épreuve (É-10) |
| Fiches de report (OSN) | Note de chaque numéro d'anonymat imprimé ; signature présente ou absente | Notes par anonymat de l'épreuve (É-11) |

## Règles
- Rien n'est enregistré sans confirmation de l'agent ; un lot non confirmé n'a aucun effet.
- Les contrôles de la saisie manuelle s'appliquent aux valeurs confirmées (unicités, formats, bornes, état de la session, matière acquise).
- Une ligne illisible ou vide n'est jamais transformée en zéro : elle reste « à saisir ».
- Les images d'en-têtes ne sont jamais accessibles à l'OSN, ni les images de dossiers à l'OSE ou à l'OSN.
- Chaque valeur garde son origine et le lien vers l'image ; le taux de correction par lot est visible par RE.

## Critères d'acceptation
1. Sur le lot pilote, chaque valeur proposée est montrée avec son extrait d'image ; aucune n'est enregistrée avant confirmation.
2. Une note lue « 21 » ou une case vide n'est pas proposée comme valeur valide.
3. Un matricule lu qui n'est pas inscrit à l'épreuve est signalé en rouge brique et ne peut pas être confirmé tel quel.
4. L'OSN, en ouvrant l'URL d'une image d'en-tête, reçoit 403.
5. Une note confirmée après correction porte l'origine `LECTURE_CORRIGEE`, la valeur proposée et la valeur retenue, visibles dans le journal.
6. En-tête dont le matricule écrit est ambigu : trois candidats inscrits à l'épreuve et non encore associés sont proposés avec leur nom ; aucun n'est retenu sans clic ; un matricule déjà associé dans l'épreuve n'est jamais proposé.
7. Numéro d'anonymat lu hors de la plage de l'épreuve : signalé en rouge brique, à corriger.
8. Service de lecture arrêté : É-10 et É-11 restent utilisables en saisie manuelle, avec le message « Lecture automatique indisponible ».
