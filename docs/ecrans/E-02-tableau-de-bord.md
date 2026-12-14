# É-02 Tableau de bord

- **Route** : `/`
- **Profils** : tous ; contenu selon les profils cumulés
- **Fonctions** : lecture agrégée
- **Objectif** : montrer d'abord ce qui attend une action de l'utilisateur.

## Disposition
1. Bandeau : « Bonjour [nom] », année académique, profils.
2. Rangée de cartes « À faire » (une carte par élément, cliquable vers l'écran concerné).
3. Tableau « Sessions de l'année » : semestre, type, état (`BadgeEtatSession`), progression.
4. Pour GS : indicateurs clés (inscrits, payants S1/S2). Le profil RF arrive sur le tableau de bord de pilotage (É-26).

## Données — cartes « À faire » par profil
| Profil | Carte | Source | Lien |
| --- | --- | --- | --- |
| GS | Imports en attente de validation | `LotImport` statut ANALYSE de l'utilisateur | É-05 |
| GS | Étudiants de secours non confirmés | `Etudiant.confirmeParImport = false` | É-06 |
| GS | Requêtes reçues non transmises | `Requete` RECUE | É-16 |
| GS | Dossiers de préinscription à traiter | `DossierPreinscription` SOUMIS, doublons possibles | É-23 |
| GS | Programmes de redoublants et passages conditionnels à générer | inscriptions REDOUBLANT / PASSAGE_CONDITIONNEL sans `LigneProgramme` | É-22 |
| OSE | Étudiants sans en-tête (par épreuve) | programmes sans copie en session SAISIE | É-10 |
| OSE | Notes de TD manquantes (par matière) | inscriptions sans `NoteTd` | É-09 |
| OSN | Copies sans note (par épreuve) | copies sans `NoteExamen` en session SAISIE | É-11 |
| RE | Épreuves à contrôler | épreuves de sessions SAISIE avec 100 % des notes | É-12 |
| RE | Notes de TD à valider | `NoteTd.validee = false` | É-09 |
| RE | Requêtes à traiter | `Requete` RECUE ou EN_COURS | É-16 |
| RE | Programmes et acquis historiques à valider | `Inscription.programmeValideParId = null` (REDOUBLANT, PASSAGE_CONDITIONNEL) ; `Acquis` HISTORIQUE sans `valideParId` | É-22 |
| SJ | Sessions en PV provisoire | `Session.etat = PV_PROVISOIRE` | É-15 |
| RF | Validations en attente | annulations de paiement, règles, affectations RE/SJ, en-tête, moratoires, corrections d'identité | écran concerné ; pour RF, la page d'accueil est le tableau de bord de pilotage (É-26), qui reprend ces cartes en tête |
| ADM | Dernière sauvegarde, espace disque | supervision | É-20 |

## Actions
Aucune écriture. Clic sur une carte → écran cible avec filtres pré-remplis.

## Critères d'acceptation
1. Un utilisateur ne voit que les cartes de ses profils.
2. Chaque compteur correspond au nombre réel d'éléments (test sur jeu de données).
3. Une carte à 0 n'est pas affichée ; si aucune carte, message « Rien en attente pour vous. ».
4. Chargement < 2 s sur le jeu de données de recette.

## Réalisation (I1-11, I2-10)
- Route `GET /api/v1/tableau-de-bord?annee=` (tout compte connecté ; année ouverte par défaut). Les cartes à 0 ne sont pas servies ; une liste vide correspond au message « Rien en attente pour vous. » (`tableau.vide`).
- Chaque carte est attachée à un **droit**, jamais à un profil (DA-49) ; un profil ajouté ou modifié dans `habilitations.yaml` reçoit les cartes de ses droits :

| Carte (code) | Droit | Source | Écran |
| --- | --- | --- | --- |
| IMPORTS_EN_ATTENTE | F-06, F-07, F-17, F-59 ou F-71 E | `LotImport` ANALYSE de l'utilisateur | É-05 |
| ETUDIANTS_SECOURS_NON_CONFIRMES | F-08bis E | `Etudiant.confirmeParImport = false` | É-06 |
| REQUETES_NON_TRANSMISES | F-37 E | `Requete` RECUE de l'année | É-16 |
| DOSSIERS_PREINSCRIPTION | F-63 E | dossiers SOUMIS de la campagne de l'année ; complément `doublonsPossibles` | É-23 |
| PROGRAMMES_A_GENERER | F-58 E | inscriptions REDOUBLANT / PASSAGE_CONDITIONNEL sans ligne de programme | É-22 |
| EN_TETES_MANQUANTS | F-20 E | lignes de programme sans copie, par épreuve, sessions normales OUVERTE ou SAISIE | É-10 |
| NOTES_TD_MANQUANTES | F-16 E (périmètre ENS : ses matières, si `saisieTdParEnseignant`) | lignes de programme d'une matière avec TD sans note de TD, par matière | É-09 |
| COPIES_SANS_NOTE | F-23 E | copies non annulées sans note, par épreuve, sessions en SAISIE | É-11 |
| EPREUVES_A_CONTROLER | F-25 V | épreuves non contrôlées de sessions en SAISIE dont toutes les copies ont une note | É-12 |
| NOTES_TD_A_VALIDER | F-18 V | version courante non validée, par matière | É-09 |
| REQUETES_A_TRAITER | F-38 V | `Requete` RECUE ou EN_COURS | É-16 |
| PROGRAMMES_A_VALIDER | F-58 V | programme généré non validé (REDOUBLANT, PASSAGE_CONDITIONNEL) | É-22 |
| ACQUIS_A_VALIDER | F-59 V | `Acquis` HISTORIQUE non validé, non annulé | É-22 |
| SESSIONS_PV_PROVISOIRE | F-34 E | sessions en PV_PROVISOIRE | É-15 |
| ANNULATIONS_PAIEMENT | F-13 V | demandes d'annulation en attente | É-07 |
| ANNEES_A_VALIDER | F-01 V | années EN_PREPARATION | É-03 |
| JEUX_REGLES_A_VALIDER | F-05 V | jeux de règles EN_ATTENTE | É-04 |
| PROFILS_A_VALIDER | F-53 V | affectations de profils de `validation_affectation` non validées | É-20 |
| AFFECTATIONS_A_VALIDER | F-67 V | affectations d'enseignants PROPOSEE de l'année | É-19 |
| ETABLISSEMENT_A_VALIDER | F-57 V | version de l'identité SOUMISE | É-21 |
| MORATOIRES_A_VALIDER | F-61 V | moratoires ACTIF non validés | É-25 |
| CORRECTIONS_A_VALIDER | F-65 V | corrections d'identité DEMANDEE | É-24 |

- Indicateurs clés (inscrits, autorisés S1 et S2) servis avec le droit F-47 L. Tableau des sessions : état et progression (rang de l'état dans le cycle de vie, en pourcentage).
- Écarts : la carte « règles » va au validateur des règles (F-05 V) ; la carte ADM (sauvegarde, espace disque) vient avec la supervision (R-03) ; voir le journal du 12/12/2026.

## Réalisation de l'interface (en cours, 12/12/2026)
- Cartes affichées dans l'ordre du serveur : compteur, libellé au pluriel (`e02.cartes.<CODE>`, maquette V03), lien « Ouvrir » vers l'écran cible avec ses filtres en paramètres d'adresse ; une carte dont l'écran n'est pas encore livré n'a pas de lien. Aucune carte : « Rien en attente pour vous. » (`tableau.vide`).
- Tableau « Sessions de l'année » : semestre, type, état, progression ; bouton « Ouvrir » ou « Consulter » vers le suivi (É-13) pour un compte qui a une fonction de cet écran ; « Imprimer » (impression de la page) et « Lancer le calcul » (F-27 E, vers la liste des sessions).
- Indicateurs clés (F-47 L) au-dessus des cartes lorsqu'ils sont servis.
- Non réalisés : bouton « Exporter Excel » de V03 (aucune route) ; carte « session prête pour le calcul » de V03 (non servie). Voir le journal du 12/12/2026.
