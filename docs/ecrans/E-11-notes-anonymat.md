# É-11 Grille de saisie des notes par anonymat

- **Route** : `/sessions/:sessionId/epreuves/:epreuveId/notes`
- **Profils** : OSN — opérateur de saisie des notes (E) ; OSE n'a aucun accès à cet écran ; RE (L via É-12)
- **Fonctions** : F-23, F-24
- **Objectif** : saisir vite et sans erreur les notes d'examen, sans jamais voir l'identité des étudiants.

## Disposition
- `BandeauContexte` : matière, UE, niveau, filière, session, semestre ; `BadgeEtatSession` (doit être SAISIE).
- Compteurs en haut : « 128 copies · 91 notées · 37 sans note » ; filtre « Sans note uniquement ».
- `GrilleSaisie` à 3 colonnes : **N° d'anonymat** (trié croissant, lecture) | **Note /20** | **Présence** (Présent par défaut ; « Absent » vide la note et la désactive).
- Champ « Aller au n° » pour saisir dans l'ordre du paquet de copies.
- Bouton vert « Imprimer la liste de contrôle » (F-24 : n° d'anonymat + note, pour comparaison avec les copies).
- **Aucun nom, aucun matricule, nulle part.**

## Champs et validations
- Note : décimal 0–20, 2 décimales max (virgule ou point) ; vide = non saisie.
- Absent : note vide obligatoire.
- Double saisie de contrôle (option de l'écran, cochée par défaut pour les notes < 10 ou ≥ 18) : la note doit être tapée deux fois ; en cas de différence, la cellule reste en erreur.

## Actions
| Action | Condition | Effet |
| --- | --- | --- |
| Saisir | session SAISIE, pas de note | version 1 |
| Corriger | session SAISIE, note existante | nouvelle version + `ChampMotif` |
| Imprimer la liste de contrôle | — | PDF LISTE_NOTES_ANONYMAT |

Épreuve marquée contrôlée (`Epreuve.notesValidees`) ou session en CONTROLEE ou au-delà → grille en lecture seule, message « La saisie est close. Les corrections passent par le responsable des examens. ».

## Critères d'acceptation
1. La réponse de l'API pour cet écran ne contient aucun champ identifiant l'étudiant (test d'API sur la forme de la réponse).
2. 21 → refus « La note doit être comprise entre 0 et 20. ».
3. « Absent » coché → note vidée et non modifiable ; décoché → note à saisir.
4. Avec la double saisie activée, 7,5 puis 7 → erreur « Les deux saisies diffèrent. ».
5. 100 notes saisies au clavier sans souris ; enregistrement automatique visible.
6. « Terminer la saisie » de l'épreuve ouvre l'impression de la liste anonymats – notes (E-06), à pointer contre la fiche de report ; la saisie n'est close qu'après génération du PDF (RG-53).

Critère supplémentaire : un utilisateur titulaire du profil OSE reçoit 403 sur cet écran et sur `PUT /copies/{id}/note`, même par l'URL ; l'attribution simultanée des profils OSE et OSN à une même personne est refusée (É-20).

## Écarts (I2-05, 12/12/2026)
- La grille est servie par `GET /epreuves/{id}/notes` (F-23 L) et non `GET /epreuves/{id}/copies?vue=notes` : une route ne porte qu'un `@Droit` (DA-28) et l'opérateur des notes n'a pas F-20. Réponse `{ contexte, compteurs, copies: CopieAnonyme[] }`, schéma strict vérifié à chaque réponse.
- La liste des épreuves d'une session (`GET /sessions/{id}/epreuves`) demande F-28 L (OSE, OSN, RE) et non F-20 L, que l'opérateur des notes n'a pas.
- Absent : `{ absent: true }` sans note ; une ressaisie identique n'écrit rien ; une correction exige `motif` et la version lue (409 `VERSION_PERIMEE` sinon).
- Critère 4 (double saisie) et critère 5 : contrôles de l'interface. Critère 6 : « Terminer la saisie » (`POST /epreuves/{id}/terminer-notes`) enregistre la clôture ; l'impression E-06 viendra avec les éditions ; une note modifiée ensuite rouvre la saisie et efface le pointage des notes.
- Qui a vu la correspondance d'une épreuve (en-têtes saisis, annulés, rattachés, vue complète consultée) n'en saisit ni n'en lit les notes avant la levée (403 `SEPARATION_ANONYMAT`), quel que soit le mode de séparation.

## Phase 3 (Q78)
En complément de la saisie manuelle, qui reste le mode normal et inchangé : mode « Lecture » (**phase 3**, absent du POC) : dépôt des fiches de report pré-imprimées (G11) numérisées, notes proposées à vérifier à côté des cases lues, confirmation, puis enregistrement par la saisie habituelle (É-29, F-75, RG-49). Les images d'en-têtes ne sont jamais accessibles depuis cet écran. Le mode manuel reste toujours disponible.

## Réalisation de l'interface (12/12/2026)

Style v3 (15/12/2026, DA-53) : en-tête de page avec phrase-résumé, cartes, titres en serif, badges en pastilles, champs arrondis ; puce « saisie anonyme » ; phrase-résumé avec les compteurs ; numéro d'anonymat en chasse fixe ; aucune identité affichée, comme avant.

Correctifs d'ergonomie (15/12/2026) : l'état d'enregistrement et la première erreur passent au-dessus de la grille ; quitter l'écran avec des notes non enregistrées demande confirmation (`GardeSortie`).

Écran `apps/web/src/pages/e11-notes-examen` (routes `/evaluations/notes` et `/sessions/:sessionId/epreuves/:epreuveId/notes`), branché sur `GET /epreuves/{id}/notes`, `PUT /copies/{id}/note`, `POST /epreuves/{id}/terminer-notes` et `POST /editions` (`LISTE_NOTES_ANONYMAT`). En aperçu, l'écran s'affiche vide.

- **Anonymat (invariant 3)** : la grille vient de `GET /epreuves/{id}/notes`, et l'écran vérifie la réponse avec le schéma strict `VueNotesSchema`. Une réponse qui porterait un champ d'identité est refusée : rien n'en est affiché.
- **Présence** : le serveur porte `absent` (booléen). La colonne « Présence » de la maquette le traduit ; une copie absente n'a jamais de note.
- **Numéros** : quatre chiffres (« 0457 »), et non « AN-0001 » comme sur la maquette.
- **Exporter Excel** : la liste anonymats – notes n'existe qu'en PDF au catalogue des éditions ; le bouton de la maquette reste désactivé avec sa raison.
- **Séparation** : qui a consulté la correspondance de l'épreuve reçoit le refus du serveur (`SEPARATION_ANONYMAT`), affiché à la place de la grille.
- **Liste de contrôle** : « Terminer la saisie » commande la liste au serveur, puis l'écran la télécharge dès qu'elle est produite.

## Émargés (RG-59, 23/12/2026)

- L'opérateur des notes voit le nombre d'émargés de la feuille de présence (`compteurs.emarges` de la vue des notes : un nombre, aucun nom), ou « pas encore saisis ».
- Si le nombre de notes saisies diffère du nombre d'émargés : alerte, sans blocage.

## Mode de calcul de la session (RG-65, 23/12/2026)

Le mode de calcul de la session (RG-65) est rappelé sous le bandeau de l'épreuve (`ModeCalculSession`), sans aucune donnée d'identité.
