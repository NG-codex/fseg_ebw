# É-05 Assistant d'import

- **Route** : `/imports/nouveau?type=ETUDIANTS|NOTES_TD|MAQUETTE|ACQUIS_HISTORIQUES` ; historique `/imports`
- **Profils** : GS (ETUDIANTS, MAQUETTE, ACQUIS_HISTORIQUES), OSE (NOTES_TD)
- **Fonctions** : F-06, F-07, F-08, F-17, F-59
- **Objectif** : charger un fichier Excel ou CSV sans jamais écrire de donnée invalide.

> L'import MAQUETTE reste disponible pour charger une maquette seule ; le **paramétrage complet** d'une année (établissement, maquettes, règles, enseignants, affectations, campagne, comptes) se fait par le modèle Excel de paramétrage (É-27).

> Depuis l'intégration de la préinscription (É-23), l'import ETUDIANTS sert à la **reprise des données** de SYGETU et aux cas exceptionnels ; les nouveaux étudiants naissent d'un dossier de préinscription validé (`origine = PREINSCRIPTION`).

## Disposition (Stepper Mantine, 3 étapes)
1. **Dépôt** : zone de glisser-déposer (.xlsx, .csv ; 10 Mo max) ; lien « Télécharger le modèle » ; pour NOTES_TD : sélection de la session et, si le fichier a plusieurs feuilles, correspondance feuille → matière.
2. **Correspondance et aperçu** :
   - tableau de correspondance des colonnes (colonne du fichier → champ attendu), pré-rempli par reconnaissance des en-têtes, mémorisé pour le prochain import du même type ;
   - résumé : « 512 lignes · 498 acceptées · 14 rejetées » ;
   - onglets « Acceptées », « Rejetées » (n° de ligne, valeur, motif), et pour une mise à jour « Différences » (champ, ancienne valeur, nouvelle valeur).
3. **Validation** : récapitulatif, case « J'ai vérifié l'aperçu », bouton « Importer les 498 lignes ».

## Champs attendus
**ETUDIANTS** (modèle aligné sur le « MODÈLE FICHIER PRÉINSCRIPTION » de la FSEG : N°, MATRICULE, NOM(S) ET PRÉNOM(S), DATE DE NAISSANCE, LIEU DE NAISSANCE, AGE, SEXE, NATIONALITÉ, RÉGION D'ORIGINE, DÉPARTEMENT D'ORIGINE, DIPLÔME, ANNÉE, TÉLÉPHONE, D.U1, REÇU DU1, DATE, D.U2, REÇU DU2, DATE, TOTAL D.U, SPÉCIALITÉ, OBSERVATIONS ; noms et prénoms dans une seule colonne : séparation par la casse, NOMS en majuscules) : matricule*, noms*, prénoms*, date de naissance* (JJ/MM/AAAA ou date Excel), lieu de naissance*, sexe* (M/F), nationalité*, région, département, nature du BAC, année du BAC, mention du BAC, niveau*, filière*.
**NOTES_TD** : matricule*, presence_participation*, controle_continu* (par matière).
**ACQUIS_HISTORIQUES** : matricule*, année d'acquisition*, niveau (UE/MATIERE)*, code*, note retenue*, crédits, référence du PV* — lignes créées « en attente de validation RE » (RG-26).
**MAQUETTE** : niveau*, filière*, semestre*, code UE*, intitulé UE*, crédits*, code matière*, intitulé matière*, coefficient*, avec TD (O/N), enseignant.
(* obligatoire)

## Contrôles (étape 2, aucune écriture)
- Colonnes obligatoires présentes.
- Formats (dates, nombres avec virgule ou point, M/F).
- ETUDIANTS : matricule non vide, unique dans le fichier, au format observé `AAEMNNNNX` (ex. 26EM0001A) ; niveau et spécialité existants dans la maquette de l'année ; AGE recalculé et comparé (écart signalé) ; les colonnes D.U1/D.U2 avec n° de reçu et date créent des paiements (contrôle d'unicité du reçu).
- NOTES_TD : matricule inscrit dans la formation de la matière ; bornes RG-01 ; session non verrouillée.
- Mise à jour d'un étudiant existant : seules les différences sont listées ; aucun champ effacé par une cellule vide (cellule vide = « pas de changement »).

## Actions
| Action | Effet |
| --- | --- |
| Analyser | `POST /api/v1/imports` (multipart) → crée `LotImport` ANALYSE + rapport |
| Importer | `POST /api/v1/imports/{id}/valider` → une transaction : écrit les lignes acceptées, met à jour le lot (VALIDE), journal `IMPORT_VALIDE` ; erreur → rien n'est écrit |
| Abandonner | lot ABANDONNE |
| Télécharger le rapport des rejets | Excel des lignes rejetées avec motif, pour correction et nouvel import |

## Messages
- « Ligne 37 : le matricule 26EM0412A apparaît deux fois dans le fichier (lignes 12 et 37). »
- « Ligne 58 : contrôle continu 13 supérieur au maximum de 12. »
- « Ligne 90 : le niveau "L4" n'existe pas dans la maquette 2026-2027. »

## Critères d'acceptation
1. Fichier avec 3 lignes invalides sur 50 → 47 acceptées, 3 rejetées avec motif ; rien en base avant « Importer ».
2. Échec technique pendant l'écriture → aucune ligne écrite (transaction).
3. Réimport d'étudiants avec une correction de nom → onglet Différences ; après validation, journal avec ancienne et nouvelle valeur.
4. La correspondance de colonnes est mémorisée et proposée au prochain import.
5. Un étudiant de secours (F-08 bis) présent dans un import est marqué `confirmeParImport = true`.
