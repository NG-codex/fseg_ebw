# É-09 Grille de saisie des notes de TD

- **Route** : `/evaluations/td?matiere=:id`
- **Profils** : OSE (E) ; ENS (E, ses matières, seulement si `saisieTdParEnseignant` — faux depuis le retour de la FSEG, Q13) ; RE (V, L)
- **Fonctions** : F-16, F-17, F-18, F-19
- **Objectif** : saisir ou importer les notes de TD d'une matière, puis les faire valider. Les notes de TD sont **nominatives** (matricule, noms et prénoms) : elles ne passent pas par l'anonymat, qui ne concerne que les notes d'examen (RG-07). L'opérateur des notes (OSN) n'a pas accès à cet écran.

## Disposition
- `BandeauContexte` : année, semestre, formation, UE, matière, responsable et chargés de TD (RG-40) ; statut de la matière : « En saisie » / « Validée par [RE] le [date] ».
- Barre d'actions : « Importer depuis Excel » (F-17, `AssistantImport` type NOTES_TD pré-filtré), « Imprimer la fiche à remplir » (F-19 L), « Imprimer » (F-19), « Valider les notes » (RE).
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
7. « Terminer la saisie » est refusé par le serveur (422, nombre de notes manquantes) tant qu'un étudiant de la grille n'a pas sa note de TD complète ; le bouton est désactivé avec la raison (RG-53, 29/12/2026). Il ouvre l'impression de la liste des notes de TD de la matière (E-04) ; la saisie n'est close qu'après génération du PDF ; une correction ultérieure rouvre la saisie avec motif et impose une nouvelle impression (RG-53).

## Réalisation de l'interface (12/12/2026)

Style v3 (15/12/2026, DA-53) : en-tête de page avec phrase-résumé, cartes, titres en serif, badges en pastilles, champs arrondis ; puces de contexte (session, matière, barème) ; phrase-résumé avec les compteurs de saisie et l'aide clavier ; matricule seul en chasse fixe dans la grille.

Correctifs d'ergonomie (15/12/2026) : l'état d'enregistrement et la première erreur passent au-dessus de la grille ; quitter l'écran avec des notes non enregistrées demande confirmation (`GardeSortie`).

Écran `apps/web/src/pages/e09-notes-td` (route `/evaluations/td`), branché sur `GET /notes-td` (sélecteur « Mes matières » sans F-02), `GET /matieres/{id}/notes-td`, `PUT …/notes-td` (plusieurs lignes), `PUT …/notes-td/{inscriptionId}`, `POST …/corriger`, `POST …/terminer`, `POST …/valider`, `GET …/historique` et `POST /editions` (`NOTES_TD`). En aperçu, l'écran s'affiche vide : sélecteur, actions de la maquette désactivées avec leur raison.

- **Enregistrement cellule par cellule** : une cellule saisie part seule (le serveur accepte une ligne partielle) ; la ligne reste « En cours de saisie » tant que le total /20 manque. La fiche gelée attendait la ligne complète.
- **Droits par matière** : ce que le compte peut faire sur la matière (`droits.saisir`, `terminer`, `valider`, `corrigerApresValidation`) et les raisons de non-validation viennent du serveur avec la grille, au lieu d'être calculés dans l'écran.
- **Historique** : la version d'une ligne (v2…) se survole ; l'historique est chargé à la demande (`…/historique`). Une version importée est marquée « importée ».
- **Matière sans TD** : le serveur refuse la grille (`erreurs.notesTd.sansTd`) ; l'écran affiche son message, il n'existe plus d'état « sans TD » côté interface.
- **Liste de contrôle** : « Terminer la saisie » commande la liste au serveur, puis l'écran la télécharge dès qu'elle est produite ; sinon elle reste au centre des éditions.

## Mode de calcul de la session (RG-65, 23/12/2026)

Le mode de calcul de la session normale du semestre (RG-65) est rappelé sous la grille (composant `ModeCalculSession` : une phrase et un exemple chiffré), à titre d'information.

## Recette du 28/12/2026 (6.8-a, 6.10-a, 6.13)

- **Enregistrer plusieurs lignes** : les lignes modifiées partent en une seule requête, `PUT /matieres/{id}/notes-td` (`{ lignes: [{ inscriptionId, presenceParticipation?, controleContinu?, version, motif? }] }`, F-16 E), écrites en une transaction, tout ou rien. Chaque ligne garde le contrôle de version de sa note : une ligne modifiée entre-temps par un autre compte renvoie 409 `VERSION_PERIMEE`, et l'erreur d'une ligne nomme son matricule (« Étudiant … : … »). L'écriture d'une note n'exige plus la version de l'état de saisie de la matière (elle l'incrémente seulement) : deux lignes différentes enregistrées en même temps ne se périment plus. Les corrections après validation (RE) restent ligne par ligne (`…/corriger`).
- **Terminer la saisie** : refusé tant qu'une note manque (critère 7, RG-53).
- **Enseignant (ENS)** : le sélecteur commun part des formations (F-02), refusées à ce profil. Sans F-02, l'écran propose à la place « Mes matières » : ses matières avec TD servies par `GET /notes-td` (affectation validée en cours, RG-40), cherchables par code ou intitulé. La grille reste en lecture seule tant que `saisieTdParEnseignant` est faux (boutons d'écriture désactivés avec la raison « Consultation seule »). F-02 n'est pas accordé à ENS.

## Fiche de notation à remplir (24/12/2026)

« Imprimer la fiche à remplir » (F-19 L : OSE, RE, et ENS pour ses matières) télécharge un PDF que l'enseignant remplit à la main puis remet à l'opérateur de saisie : en-tête de l'établissement, matière, enseignants, étudiants de la grille, colonnes avec leur barème (une seule en `CC_SEUL`), cases toujours vides, zones « Remis par l'enseignant » et « Reçu par l'opérateur de saisie ». Le bouton n'apparaît pas tant qu'aucun étudiant ne suit la matière. Cette fiche ne remplace pas la liste de contrôle imprimée en fin de saisie (RG-53) et ne compte pas dans ses réimpressions.
