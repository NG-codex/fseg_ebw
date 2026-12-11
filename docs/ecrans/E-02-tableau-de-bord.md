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
