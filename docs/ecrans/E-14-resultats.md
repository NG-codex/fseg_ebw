# É-14 Résultats par matière et par UE

- **Route** : `/sessions/:sessionId/resultats`
- **Profils** : RE (E impression) ; SJ, RF (L) ; ENS (L, ses matières) ; GS (L)
- **Fonctions** : F-29, F-30
- **Objectif** : consulter les résultats calculés et imprimer les résultats par matière.

## Disposition
- Filtres : formation, UE, matière ; bascule « Par matière » / « Par UE » / « Semestre ».
- **Par matière** : matricule, noms et prénoms, TD, examen, note finale, note délibérée (si différente, avec icône et infobulle « Décision du jury du JJ/MM/AAAA »), statut en texte.
- **Par UE** : une colonne par matière (note finale) + moyenne d'UE (pondérée par crédits, RG-05) + lettre (RG-27, si barème) + crédits acquis + statut ; les matières acquises par compensation sont marquées « (C) ».
- Les étudiants dont les résultats sont retenus (RG-30) portent le badge « Résultats retenus — paiement » ; ils restent visibles ici (usage interne).
- **Semestre** : une ligne par étudiant, colonnes UE, moyenne, crédits (si RG-12 définie), statut.
- Bandeau statistique : inscrits, présents, validés, taux de réussite.
- Bouton « Imprimer les résultats de la matière » (PDF RESULTATS_MATIERE avec cartouche complet).

## Critères d'acceptation
1. Les colonnes TD/examen/finale correspondent exactement aux sorties du moteur (aucun recalcul côté front).
2. Une note délibérée est visuellement distinguée et la note calculée reste consultable.
3. ENS ne peut sélectionner que ses matières.
4. Le PDF porte le cartouche : année, semestre, session, niveau, filière, UE, matière, enseignant, statut provisoire/définitif.
5. Le PDF se termine par la répartition par tranches (RG-28).
6. Exemples E18 et E19 affichés conformément (compensation, crédits).

## Réalisation (I2-08, 12/12/2026)
- Routes : `GET /sessions/{id}/resultats?formation=&ue=&matiere=` (F-29 L, périmètre ENS) et `GET /sessions/{id}/resultats/ue?formation=&ue=` (F-30 L, `formation` obligatoire). Valeurs en chaînes décimales, telles que le moteur les a produites. Une session non calculée renvoie `execution: null` et des listes vides.
- Une matière hors du périmètre de l'enseignant → 403. Les résultats retenus portent `retenue: true`.
- Le PDF RESULTATS_MATIERE est demandé par `POST /editions` (`{ type: 'RESULTATS_MATIERE', parametres: { session, matiere | ue } }`, F-29 E) ; la pagination est celle du document entier (pas une pagination par matière).

## Réalisation de l'interface (12/12/2026)

Style v3 (15/12/2026, DA-53) : en-tête de page avec phrase-résumé, cartes, titres en serif, badges en pastilles, champs arrondis ; phrase-résumé tirée de la session ; filtres dans la carte de la liste ; choix de la vue à droite du titre de la liste ; effectifs en grands chiffres serif ; matricules en chasse fixe, NOM en gras ; légende sous la liste.

Écran `/resultats` et `/sessions/{id}/resultats` branché sur `GET /sessions/{id}/resultats` (vue par matière) et `GET /sessions/{id}/resultats/ue` (vues UE et semestre). Les listes de matières et d'UE viennent des résultats servis, ce qui respecte le périmètre ENS sans droit sur la maquette. L'impression renvoie vers É-17 (`/editions?type=RESULTATS_MATIERE&session=…&matiere=…` ou `&ue=…`), avec F-29 E.

Écarts avec la fiche, la maquette et le serveur :
- La liste des sessions (`GET /sessions`) et leur libellé exigent F-27 : GS, SJ et ENS ne choisissent pas la session depuis `/resultats` ; ils y arrivent par le lien d'une session.
- Le sélecteur de session, absent de la maquette, est ajouté quand l'adresse n'en donne pas.
- Pas de statistiques ni d'impression pour la vue semestre (aucune statistique ni type de document servis pour elle).

## Mode de calcul de la session (RG-65, 23/12/2026)

Le mode de calcul de la session (RG-65) est rappelé au-dessus des statistiques (`ModeCalculSession`) ; il n'apparaît sur aucun document imprimé.
