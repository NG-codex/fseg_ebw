# É-12 Contrôle et levée d'anonymat

- **Route** : `/sessions/:sessionId/controle`
- **Profils** : RE (V, E)
- **Fonctions** : F-25, F-26
- **Objectif** : vérifier les notes de chaque épreuve, faire corriger, puis lever l'anonymat.

## Disposition
- Tableau des épreuves de la session : matière, UE, niveau, copies, notées, absentes, anomalies, statut (« En saisie », « Contrôlée », « Anonymat levé »).
- Panneau de détail d'une épreuve : anomalies (anonymat sans note, copie d'un étudiant non autorisé, notes corrigées avec leur historique), liste n° d'anonymat + note + nombre de versions.
- **Double contrôle** (RG-31), par épreuve : case « Associations pointées » (date, auteur) ; bouton « Imprimer la liste anonymat + note » ; champ « Référence de la fiche de report de l'enseignant » ; case « Notes pointées contre la fiche de report ».
- Actions par épreuve et globales.

## Actions
| Action | Condition | Effet |
| --- | --- | --- |
| Marquer contrôlée | toutes les copies ont une note ou ABSENT | `Epreuve.notesValidees = true` |
| Renvoyer en saisie | épreuve contrôlée, anonymat non levé | `notesValidees = false` + motif |
| Corriger une note | épreuve contrôlée, anonymat non levé | nouvelle version + motif (RE) |
| Lever l'anonymat | toutes les épreuves de la session contrôlées | session → ANONYMAT_LEVE ; `ConfirmationSensible` (« Après cette étape, les notes seront rattachées aux étudiants. Toute correction ultérieure sera tracée comme modification après levée d'anonymat. ») ; journal |

Règle d'état : la session passe automatiquement de SAISIE à CONTROLEE quand toutes ses épreuves sont contrôlées ; renvoyer une épreuve en saisie ramène la session en SAISIE.

## Critères d'acceptation
1. « Lever l'anonymat » désactivé tant qu'une épreuve n'est pas contrôlée, avec la liste des épreuves manquantes.
2. Après levée, la session passe en ANONYMAT_LEVE et la grille É-11 devient lecture seule.
3. Toute correction faite ici apparaît dans le journal avec ancienne et nouvelle note, auteur, motif.
4. « Lever l'anonymat » refusé tant qu'une épreuve n'a pas ses deux pointages (associations et notes), avec la liste des épreuves concernées.
5. Un écart constaté au pointage se corrige par une nouvelle version de note avec motif « Écart fiche de report n° … ».
