# É-09 Grille de saisie des notes de TD

- **Route** : `/evaluations/td?matiere=:id`
- **Profils** : OSE (E) ; ENS (E, ses matières, seulement si `saisieTdParEnseignant` — faux depuis le retour de la FSEG, Q13) ; RE (V, L)
- **Fonctions** : F-16, F-17, F-18, F-19
- **Objectif** : saisir ou importer les notes de TD d'une matière, puis les faire valider. Les notes de TD sont **nominatives** (matricule, noms et prénoms) : elles ne passent pas par l'anonymat, qui ne concerne que les notes d'examen (RG-07). L'opérateur des notes (OSN) n'a pas accès à cet écran.

## Disposition
- `BandeauContexte` : année, semestre, formation, UE, matière, responsable et chargés de TD (RG-40) ; statut de la matière : « En saisie » / « Validée par [RE] le [date] ».
- Barre d'actions : « Importer depuis Excel » (F-17, `AssistantImport` type NOTES_TD pré-filtré), « Imprimer » (F-19), « Valider les notes » (RE).
- `GrilleSaisie` : matricule | noms et prénoms | présence et participation (/8) | contrôle continu (/12) | total /20 (calculé, lecture) | état de la ligne. Pour une matière en mode `CC_SEUL` (« TD sans présences », RG-01, Q26) : une seule colonne « contrôle continu (/20) ».
- Pied : « 142 étudiants · 137 saisis · 5 manquants » ; filtre « Afficher seulement les manquants ».

## Champs et validations
- Décimaux avec virgule ou point, 2 décimales max ; bornes du jeu de règles (RG-01).
- Cellule vide = non saisie (différent de 0).
- Matière `avecTd = false` → écran non accessible ; message « Cette matière n'a pas de TD. ».

## Actions
| Action | Profil | Condition | Effet |
| --- | --- | --- | --- |
| Saisir | OSE (ENS si paramètre) | matière non validée | crée la version 1 de la note ; enregistrement auto |
| Corriger | OSE (ENS si paramètre) | matière non validée, note existante | nouvelle version ; `ChampMotif` exigé à partir de la version 2 |
| Valider | RE | toutes les notes saisies | `validee = true` sur les versions courantes ; `ConfirmationSensible` ; journal |
| Corriger après validation | RE seul | session de la matière < ANONYMAT_LEVE | nouvelle version + motif ; la matière reste validée |

## Critères d'acceptation
1. Saisie de 8,5 en présence → cellule en erreur, message « Maximum 8. », rien n'est enregistré.
2. Entrée passe à la ligne suivante, même colonne ; la saisie de 50 lignes se fait sans souris.
3. Corriger une note crée la version 2 ; l'historique est visible au survol (versions, auteurs, motifs).
4. Bouton « Valider » désactivé tant qu'il reste des notes manquantes, avec la raison.
5. ENS ne voit que les matières où il a une affectation validée en cours (RG-40) ; si le paramètre `saisieTdParEnseignant` est faux, l'écran est en lecture seule pour ENS.
6. Matière en mode `CC_SEUL` : la colonne présence n'apparaît pas ; 13,5 saisi → TD 13,50 (E20).
7. « Terminer la saisie » ouvre l'impression de la liste des notes de TD de la matière (E-04) ; la saisie n'est close qu'après génération du PDF ; une correction ultérieure rouvre la saisie avec motif et impose une nouvelle impression (RG-53).
