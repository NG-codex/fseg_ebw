# É-05 Assistant d'import

- **Route** : `/imports/nouveau?type=ETUDIANTS|NOTES_TD|MAQUETTE|ACQUIS_HISTORIQUES|ARRIERES` ; historique `/imports`
- **Profils** : GS (ETUDIANTS, MAQUETTE, ACQUIS_HISTORIQUES, ARRIERES), OSE (NOTES_TD)
- **Fonctions** : F-06, F-07, F-08, F-17, F-58, F-59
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
**ETUDIANTS** (modèle aligné sur le « MODÈLE FICHIER PRÉINSCRIPTION » de la FSEG : N°, MATRICULE, NOM(S) ET PRÉNOM(S), DATE DE NAISSANCE, LIEU DE NAISSANCE, AGE, SEXE, NATIONALITÉ, RÉGION D'ORIGINE, DÉPARTEMENT D'ORIGINE, DIPLÔME, ANNÉE, TÉLÉPHONE, D.U1, REÇU DU1, DATE, D.U2, REÇU DU2, DATE, TOTAL D.U, SPÉCIALITÉ, OBSERVATIONS ; noms et prénoms dans une seule colonne : séparation par la casse, NOMS en majuscules) : matricule*, noms*, prénoms*, date de naissance* (JJ/MM/AAAA ou date Excel), lieu de naissance*, sexe* (M/F), nationalité*, région, département, nature du BAC, année du BAC, mention du BAC, niveau*, filière*, statut (NOUVEAU, REDOUBLANT ou PASSAGE CONDITIONNEL ; colonne STATUT).
**NOTES_TD** : matricule*, presence_participation*, controle_continu* (par matière).
**ACQUIS_HISTORIQUES** : matricule*, année d'acquisition*, niveau (UE/MATIERE)*, code*, note retenue* (facultative si NV), résultat (V ou NV ; vide = V), note de TD, crédits, référence du PV* ; V : acquis créé « en attente de validation RE » (RG-26) ; NV : dette d'un passage conditionnel (RG-22).
**ARRIERES** : matricule*, noms (repère), année due*, niveau*, spécialité*, reste dû*, banque, montant payé, n° du reçu, date du reçu : droits impayés d'une année antérieure (RG-42).
**MAQUETTE** : niveau*, filière*, semestre*, code UE*, intitulé UE*, crédits*, code matière*, intitulé matière*, coefficient*, avec TD (O/N), enseignant.
(* obligatoire)

## Contrôles (étape 2, aucune écriture)
- Colonnes obligatoires présentes.
- Formats (dates, nombres avec virgule ou point, M/F).
- ETUDIANTS : matricule non vide, unique dans le fichier, au format observé `AAEMNNNNX` (ex. 26EM0001A) ; niveau et spécialité existants dans la maquette de l'année ; AGE recalculé et comparé (écart signalé) ; les colonnes D.U1/D.U2 avec n° de reçu et date créent des paiements (contrôle d'unicité du reçu).
- ETUDIANTS, statut de l'inscription (RG-19) : écrit sur la nouvelle inscription. Vide pour un ancien matricule : ligne acceptée, inscrite « Nouveau » et signalée. Valeur non reconnue, ou redoublant et passage conditionnel pour un matricule de l'année : ligne rejetée. Passage conditionnel : signalé, les matières dues s'ajoutent dans É-22. Inscription existante : une cellule vide ne change rien ; un autre statut est appliqué et journalisé (onglet « Différences ») tant que le programme n'est pas généré, sinon la ligne est rejetée.
- ETUDIANTS : l'année visée doit avoir un jeu de règles en vigueur ; sinon le dépôt est refusé (422) et aucun lot n'est créé.
- ACQUIS_HISTORIQUES, matière NV : passage conditionnel → matière cherchée par son code dans un niveau inférieur du même cycle, non acquise, absente du programme, programme non validé, plafonds `dettes.maxUe` et `dettes.maxCredits` comptés sur tout le fichier ; redoublant → rien n'est écrit, la matière de son niveau est reprise d'office (signalé) ; autre statut ou non inscrit → rejet. Une UE ne se déclare pas NV : ses matières se saisissent une à une. Résultat vide avec une note sous le seuil de validation → signalé.
- ARRIERES : étudiant connu, entré avant l'année en cours ; année due antérieure à l'année du lot, présente dans l'application avec la formation ; aucune inscription de cette année-là ; reçu d'une première tranche exacte (RG-08), non utilisé (RG-18) ; reste dû égal aux droits de l'année moins le reçu.
- NOTES_TD : matricule inscrit dans la formation de la matière ; bornes RG-01 ; session non verrouillée.
- Mise à jour d'un étudiant existant : seules les différences sont listées ; aucun champ effacé par une cellule vide (cellule vide = « pas de changement ») ; l'identité n'est jamais modifiée (voir critère 3).
- Modèle d'inscription v1.3 (RG-08) : colonnes D.U, Reçu DU, DATE (une colonne DATE se rattache au reçu qui la précède), PRÉINSC. / F. MÉD. et Reçu PI / FM (nouvel étudiant : bordereau de préinscription, frais de l'année réputés payés ; ancien : paiement de frais médicaux), MORATOIRE (rien n'est créé : l'étudiant est signalé « moratoire à saisir dans É-25 », la décision du Doyen et la validation étant nécessaires, RG-29). Un reçu exige montant, numéro et date ; la ligne est rejetée si un reçu de droits n'est pas exactement d'une tranche ou de la totalité, compte tenu des reçus déjà enregistrés (RG-08), ou si les frais de l'année diffèrent du bordereau (nouveau, 11 000 FCFA) ou des frais médicaux (ancien, 3 000 FCFA) (RG-52).
- Le compteur des matricules reprend au plus grand numéro importé (partie 90, R2).

## Actions
| Action | Effet |
| --- | --- |
| Analyser | `POST /api/v1/imports` (multipart : `type`, `fichier`, `annee` facultative) → crée `LotImport` ANALYSE + rapport ; analyse synchrone (10 Mo au plus) |
| Changer la correspondance | `POST /api/v1/imports/{id}/correspondance` → nouvelle analyse du même fichier |
| Importer | `POST /api/v1/imports/{id}/executer` → une transaction qui refait l'analyse : si elle ne donne plus le même résultat que l'aperçu (base modifiée entre-temps), rien n'est écrit et une nouvelle analyse est demandée ; sinon écrit les lignes acceptées, met à jour le lot (VALIDE), journal `IMPORT_VALIDE` et une ligne par étudiant, inscription et paiement ; erreur → rien n'est écrit |
| Abandonner | lot ABANDONNE |
| Télécharger le rapport des rejets | Excel des lignes rejetées avec motif, pour correction et nouvel import |

Aide de l'écran : un gros fichier s'importe en une seule transaction ; pendant l'import, les autres opérations de l'application (connexions comprises) attendent qu'il se termine. Importer de gros fichiers hors des heures de service, ou les découper en fichiers de quelques centaines de lignes (partie 95, P5).

## Messages
- « Ligne 37 : le matricule 26EM0412A apparaît deux fois dans le fichier (lignes 12 et 37). »
- « Ligne 58 : contrôle continu 13 supérieur au maximum de 12. »
- « Ligne 90 : le niveau "L4" n'existe pas dans la maquette 2026-2027. »

## Critères d'acceptation
1. Fichier avec 3 lignes invalides sur 50 → 47 acceptées, 3 rejetées avec motif ; rien en base avant « Importer ».
2. Échec technique pendant l'écriture → aucune ligne écrite (transaction).
3. Réimport d'étudiants avec une correction de nom → onglet Différences, avec l'avertissement « faites une correction d'identité » : l'import ne modifie jamais l'identité d'un étudiant déjà enregistré (invariant 13, RG-35 : correction par É-24) ; les autres champs différents (téléphone, région, département, baccalauréat) sont mis à jour, journal avec ancienne et nouvelle valeur.
4. La correspondance de colonnes est mémorisée et proposée au prochain import.
5. Un étudiant de secours (F-08 bis) présent dans un import est marqué `confirmeParImport = true`.
6. Un redoublant déclaré dans la colonne STATUT est inscrit « Redoublant » : son programme tient compte de ses acquis (RG-19, RG-20).
7. Dépôt pour une année sans règles validées → refus avec un message clair, aucun import vide dans l'historique.
8. Un PV recopié (V et NV) pour un passage conditionnel crée ses acquis et ses dettes en une fois ; le responsable des examens les valide.
9. Un étudiant qui doit 25 000 FCFA sur une année antérieure voit cet arriéré sur sa situation après l'import ; un reçu ordinaire le solde.
10. Le fichier d'une année antérieure déposé après celui de l'année en cours ajoute l'inscription et les paiements passés ; région, département, baccalauréat et téléphone ne remplissent que les cases vides (24/12/2026).

## Réalisation de l'interface (12/12/2026)

Style v3 (15/12/2026, DA-53) : en-tête de page avec phrase-résumé, cartes, titres en serif, badges en pastilles, champs arrondis ; phrase-résumé (nombre d'imports déposés) ; statut en barre segmentée, type en liste compacte, filtres dans la carte de la liste ; l'assistant reçoit seulement la phrase sous le titre.

Interface branchée sur les routes `/api/v1/imports` (contrat `LotImportVue`) ; elle reste vide sans serveur.

Écarts avec la fiche et la maquette V19 :

- **Types proposés** : « Étudiants – reprise » (F-07), « Notes de TD » (F-17) et, depuis le 23/12/2026, « Acquis historiques » (F-59, voir ci-dessous) ; depuis le 24/12/2026, ce type s'affiche « Acquis et dettes » et « Arriérés » (F-07) s'y ajoute. Le serveur ne sert pas encore d'import de maquette. Le paramétrage par fichier (PARAMETRAGE) se dépose depuis É-27 ; l'historique liste aussi ses lots.
- **Acquis historiques (23/12/2026)** : colonnes reconnues MATRICULE, NOMS ET PRÉNOMS (lecture seule), ANNÉE D'ACQUISITION, NIVEAU (UE ou MATIERE), CODE, NOTE RETENUE, NOTE TD et CRÉDITS (facultatifs), RÉFÉRENCE DU PV ; aperçu par ligne (année, niveau, code, note, référence du PV). Mêmes contrôles que la saisie à l'écran d'É-22 ; matricule inconnu, acquis déjà présent et doublon du fichier rejetés avec leur motif. Import partiel (les lignes rejetées restent dans le rapport des rejets) ; chaque acquis importé attend la validation du responsable des examens dans le parcours de l'étudiant. Adresse : `/imports/nouveau?type=ACQUIS_HISTORIQUES` (alias `acquis`) ; après l'import, « Voir les parcours » ouvre `/parcours`.
- **Arriérés (24/12/2026)** : aperçu par ligne (année due, niveau et spécialité, montant payé, reste dû) ; après l'import, « Voir les inscriptions ». Adresse : `/imports/nouveau?type=ARRIERES`.
- **Modèles à remplir à la main (24/12/2026)** : « Acquis et dettes » et « Arriérés » portent une feuille « Mode d'emploi » et, pour le premier, des listes déroulantes (UE ou MATIERE, V ou NV). Seule la première feuille est lue.
- **Notes de TD** : le serveur attend la **matière** (`matiere`), pas une session. Le modèle téléchargé est pré-rempli pour la matière choisie.
- **Fichier** : une seule feuille est lue. Il n'y a ni choix de feuille ni lecture de plusieurs feuilles, et le serveur ne renvoie pas la taille du fichier. La limite de 10 Mo est contrôlée avant l'envoi.
- **Correspondance des colonnes** : elle est envoyée en entier, par numéro de colonne (`{ correspondance: { "0": "matricule", … } }`). Une colonne laissée vide est ignorée.
- **Historique** : il n'est pas paginé côté serveur, donc la liste s'affiche en entier.

Pièces manquantes côté serveur :

- import des maquettes ;
- pagination de `GET /imports`.
