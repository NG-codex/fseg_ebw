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
| Lever l'anonymat d'une matière | l'épreuve contrôlée et ses deux pointages faits (décision du chef de produit du 18/12/2026) | épreuve → anonymat levé ; la session passe en ANONYMAT_LEVE avec la dernière épreuve levée ; `POST /epreuves/{id}/lever-anonymat` `{ motif, confirmation: "LEVER", version? }` (F-26 E) ; même confirmation sensible ; une épreuve levée n'est plus renvoyée en saisie (demande de correction) |

Règle d'état : la session passe automatiquement de SAISIE à CONTROLEE quand toutes ses épreuves sont contrôlées ; renvoyer une épreuve en saisie ramène la session en SAISIE.

## Critères d'acceptation
1. « Lever l'anonymat » désactivé tant qu'une épreuve n'est pas contrôlée, avec la liste des épreuves manquantes.
2. Après levée, la session passe en ANONYMAT_LEVE et la grille É-11 devient lecture seule.
3. Toute correction faite ici apparaît dans le journal avec ancienne et nouvelle note, auteur, motif.
4. « Lever l'anonymat » refusé tant qu'une épreuve n'a pas ses deux pointages (associations et notes), avec la liste des épreuves concernées.
5. Un écart constaté au pointage se corrige par une nouvelle version de note avec motif « Écart fiche de report n° … ».

## Écarts (I2-06, 12/12/2026)
- « Marquer contrôlée » : `POST /sessions/{id}/controler` `{ epreuveId? }` (une épreuve ou toutes) ; exige en plus les fins de saisie des en-têtes et des notes (RG-53) ; refus 409 `SAISIE_INCOMPLETE` avec la liste des épreuves.
- Nombre de présents (RG-56, décision du chef de produit du 18/12/2026 : écart bloquant) : chaque épreuve affiche `compteurs.presents` et `compteurs.ecart` (copies non annulées − présents). Le contrôle est refusé pour une épreuve sans nombre de présents ou dont l'écart n'est pas nul : chaque épreuve de la liste de `SAISIE_INCOMPLETE` porte `motifs` (`EN_TETES_NON_TERMINES`, `NOTES_NON_TERMINEES`, `COPIES_SANS_NOTE`, `PRESENTS_NON_SAISIS`, `ECART_PRESENTS_COPIES` ; libellés `erreurs.epreuve.incompletude.*`), `copies`, `presents` et `ecart`.
- « Renvoyer en saisie » : `{ motif, epreuveId? }`, permis en SAISIE (épreuve déjà contrôlée) et en CONTROLEE.
- « Corriger une note » par RE n'est pas une route : RE renvoie l'épreuve en saisie et l'opérateur des notes corrige (F-23, nouvelle version motivée) ; RE n'a pas F-23 et la saisie des notes n'est permise qu'en SAISIE (regles-de-gestion § 5).
- Pointages : associations F-25 E (opérateurs), notes F-25 V (RE) avec `referenceFicheReport`, conformes au contrat de l'interface.
- « Imprimer la liste anonymat + note » : `POST /editions` `{ type: 'LISTE_NOTES_ANONYMAT', parametres: { epreuve } }` (F-24 E ou F-25 V), aussi commandée par « Terminer la saisie » des notes (`listesControle.notes`) ; sans identité ; refusée (403 `SEPARATION_ANONYMAT`) à qui a vu la correspondance de l'épreuve avant la levée, y compris par le téléchargement de la liste des anonymats.
- Levée : toutes les épreuves ensemble, `{ motif, confirmation: 'LEVER' }` ; refus 409 `CONTROLE_MANQUANT` avec la liste des épreuves et des pointages manquants ; réponse : session et rapprochement par épreuve.

## Cohérence des effectifs (RG-58, 22/12/2026)
- Tableau des épreuves, colonne « État » : pastilles tirées de `GET /sessions/{id}/coherence` (F-28 L) : « Effectifs : n alertes » (contrôles en défaut), « Copie à trancher » (arbitrage, ou aucun candidat), « Étudiant proposé » (proposition). Une épreuve cohérente n'en porte aucune.
- Détail d'une épreuve : bloc « Cohérence des effectifs » avec les cinq nombres (inscrits, solvables, présents, copies, en-têtes rattachés), l'état de chaque contrôle, les alertes et la suite proposée, **sans aucune identité** : cet écran montre des numéros d'anonymat et des notes, l'étudiant proposé n'y est donc jamais nommé et la liste des inscrits sans en-tête n'y est pas demandée. Le lien « Traiter dans les en-têtes de copies » (comptes qui ont F-20) ouvre É-10 sur l'épreuve, où se font la vérification et le rattachement.
- Ces alertes n'ajoutent aucun refus au contrôle ni à la levée d'anonymat : seuls les motifs de RG-56 bloquent « Marquer contrôlée ».

## Réalisation de l'interface (12/12/2026)

Style v3 (15/12/2026, DA-53) : en-tête de page avec phrase-résumé, cartes, titres en serif, badges en pastilles, champs arrondis ; phrase-résumé (épreuves pointées, contrôlées, levée) ; tableau des épreuves au style commun, codes en chasse fixe.

Écran `apps/web/src/pages/e12-controle` (routes `/evaluations/controle` et `/sessions/:sessionId/controle`), branché sur `GET /sessions/{id}`, `GET /sessions/{id}/epreuves`, `GET /sessions/{id}/coherence`, `GET /epreuves/{id}/copies`, `POST /epreuves/{id}/pointage-notes`, `POST /sessions/{id}/controler`, `POST /sessions/{id}/renvoyer-saisie`, `POST /sessions/{id}/lever-anonymat` et `POST /editions` (`LISTE_NOTES_ANONYMAT`). En aperçu, l'écran s'affiche vide.

- **Contrôle épreuve par épreuve** : « Marquer contrôlées les épreuves prêtes » envoie une demande par épreuve (`epreuveId`), avec la version de la session renvoyée à chaque réponse.
- **Levée d'anonymat** : le serveur exige un motif et le mot « LEVER » saisi ; la confirmation les demande tous les deux.
- **Détail d'une épreuve** : il lit la correspondance (F-20 V), chargée à l'ouverture et journalisée par le serveur. Il montre la note et le numéro de version de chaque copie. **Manque du serveur** : l'historique des versions d'une note n'est pas servi, seul le numéro de version s'affiche.
- **Correction d'une note** : `PUT /copies/{id}/note` exige F-23 E, que le responsable des examens n'a pas. Le bouton « Corriger » n'apparaît qu'avec ce droit ; sinon l'épreuve est renvoyée en saisie et la note se corrige dans É-11.
- **Filtre par formation** : une épreuve nomme ses formations (« L1 SEG ») ; le filtre du sélecteur compare ce libellé.

## Réalisation de l'interface : présents, levée par matière, demande de correction (22/12/2026)
- **Colonne « Présents »** : nombre de présents de l'épreuve, badge rouge « Écart ±n » quand il diffère des copies, « Non saisi » sinon.
- **Colonne « Anonymat »** : « Levé » ; « Prête » avec un bouton « Lever » (F-26 E) qui ouvre la confirmation sensible de la levée de la matière (motif et mot « LEVER ») ; ou ce qui manque (« contrôle », « pointage des en-têtes », « pointage des notes »). Le serveur décide (409 `CONTROLE_MANQUANT` affiché).
- **Bouton de session** : « Lever toutes les épreuves prêtes » (même route `POST /sessions/{id}/lever-anonymat`).
- **Contrôle refusé** (409 `SAISIE_INCOMPLETE`) : encadré listant chaque épreuve avec ses motifs (`erreurs.epreuve.incompletude.*`) et, pour un écart, les copies, les présents et l'écart.
- **Détail d'une épreuve** : puce « copies / présents », bouton de la feuille de présence (si le catalogue l'offre) ; épreuve levée : plus de « Renvoyer en saisie », mais « Demander une correction » (note d'examen ou en-tête de copie, É-30) au droit F-25 V.

## Renvoi par opérateur et levée motivée (RG-60, 23/12/2026)

- La fenêtre de l'épreuve affiche ses alertes (`alertes` : copies / émargés, notes / émargés, copies sans note, en-têtes non rattachés).
- « Renvoyer les en-têtes » et « Renvoyer les notes » (F-25 V), visibles quand la saisie correspondante est validée et l'anonymat non levé : motif obligatoire, `POST /epreuves/{id}/renvoyer-saisie` (`cible` = `EN_TETES` ou `NOTES`) ; seul l'opérateur concerné reprend sa saisie, l'autre garde sa validation.
- La levée d'anonymat de la matière reste possible malgré les alertes : la confirmation les rappelle ; le motif et les alertes sont conservés sur l'épreuve (`levee`) pour les observations des PV.

## Mode de calcul de la session (RG-65, 23/12/2026)

Le mode de calcul de la session (RG-65) est rappelé au-dessus du tableau des épreuves (`ModeCalculSession`).

## Notifications du circuit (DA-64, 23/12/2026)

- À la fin de saisie des en-têtes (É-10) ou des notes (É-11), le droit F-25 V reçoit une notification « le pointage vous attend », avec un lien vers cet écran.
- Au renvoi en saisie, l'opérateur renvoyé reçoit le motif et un lien vers son écran ; l'autre opérateur est prévenu que sa validation est conservée. À défaut du compte qui avait validé, la notification va au droit de la saisie (F-20 E ou F-23 E).
- À la levée d'anonymat (par matière ou de la session), les deux opérateurs apprennent que la saisie de l'épreuve est close.
- Les notifications s'affichent sous la cloche de l'en-tête ; elles ne portent jamais l'identité d'un étudiant (le motif du renvoi est repris tel que saisi : ne pas y écrire de nom).
- Une aide repliable « le circuit d'une épreuve » (six étapes, en français et en anglais) s'affiche en tête de l'écran.
