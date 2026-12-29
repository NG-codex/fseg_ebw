# É-02 Tableau de bord

- **Route** : `/`
- **Profils** : tous ; contenu selon les profils cumulés
- **Fonctions** : lecture agrégée
- **Objectif** : montrer d'abord ce qui attend une action de l'utilisateur.

## Disposition
« Où en est l'année » (parcours « le fil de l'année », proposition v3 retenue le 14/12/2026 ; remplace la maquette V03). La page occupe toute la largeur sous l'en-tête ; chaque bloc prend la hauteur de son contenu (une courte liste « À faire » n'est pas étalée sur l'écran).
1. Titre « Où en est l'année » ; date du jour et semaine de l'année académique (« Le 15/12/2026, semaine 11 de l'année académique 2026-2027. ») ; actions « Imprimer le tableau de bord » et « Lancer le calcul » (F-27 E).
2. Carte « En ce moment » : la session en cours, définie comme la première, par semestre puis normale avant rattrapage, qui n'est pas encore publiée ; à défaut, la dernière non verrouillée. Elle montre son état (`BadgeEtatSession`) et l'étape suivante de son cycle (« Étape suivante : Contrôlée »), ou « Aucune session en cours pour cette année. ». Si le compte lit les années (F-01), le fil de l'année s'affiche à droite : mois, part écoulée, « Aujourd'hui ».
3. Côte à côte, de même hauteur : **« À faire »** (une ligne par carte : nombre, libellé au pluriel, écran où la traiter, lien vers cet écran avec ses filtres, signalé en permanence par « Ouvrir › » ; au survol, le libellé se souligne ; nombre de sujets à côté du titre) et, pour un compte qui a F-47, **« Paiements »** : inscrits, puis pour chaque semestre le nombre et la part de payants (payé ou sous moratoire) en barre, et le nombre d'inscrits qui n'ont pas payé le semestre 1.
4. **« À qui le tour »** (décision de l'utilisateur du 23/12/2026, DA-72), pour un compte qui a un droit du circuit des examens (F-20 E, F-23 E, F-25 V ou F-26 E) : chaque épreuve en cours (anonymat non levé) des sessions ouvertes au circuit (Ouverte, Saisie, Contrôlée), son code et son intitulé, sa session et l'étape où elle en est, avec le rôle attendu en toutes lettres et son code : « En attente du nombre d'émargés », « En attente des en-têtes » (opérateur des en-têtes), « En attente des notes » (opérateur des notes), « En attente du contrôle » (responsable des examens : contrôle et double pointage), « En attente de la levée d'anonymat », par exemple « En attente des notes - Opérateur de saisie des notes d'examen (OSN) » ; badge « Renvoyée en saisie » quand le responsable des examens a renvoyé l'étape et qu'elle n'est pas encore revalidée. Les épreuves qui attendent le compte viennent d'abord, chacune avec « Ouvrir › » vers l'écran qui la fait avancer (É-10 pour les émargés et les en-têtes, É-11 pour les notes, É-12 pour le contrôle et la levée) ; les autres sont repliées sous « Voir les autres épreuves en cours (n) », sans lien. Le bloc vient **en tête de la page** quand au moins une épreuve attend le compte, sinon après « À faire » (« Aucune épreuve ne vous attend pour l'instant. ») ; sans épreuve en cours : « Aucune épreuve en cours dans les sessions ouvertes. ».
5. « Sessions 2026-2027 » : une ligne par session, son cycle en segments (fait en vert, en cours en or), « Étape n sur 7 » (normale) ou « sur 9 » (rattrapage) et la dernière étape ; « Ouvrir » ou « Consulter » vers le suivi (É-13) pour un compte qui a F-27, F-28, F-31 ou F-32.

Le profil RF arrive sur le tableau de bord de pilotage (É-26).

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
| DEMANDES_CORRECTION | droit de traitement d’un objet de la section demandes_correction (F-25 V, F-18 V, F-03 E, F-57 E) | demandes EN_ATTENTE des objets que le compte traite, hors les siennes (RG-57) | É-30 |

- « À qui le tour » (23/12/2026, DA-72) : champ `aQuiLeTour` de la même réponse (`null` sans droit du circuit). Pour chaque épreuve en cours : identifiants de l'épreuve et de la session, semestre, type, code et intitulés de la matière, `etape` (`EMARGES`, `EN_TETES`, `NOTES`, `CONTROLE`, `LEVEE`), `renvoi`, droit attendu (`attendu` : fonction et niveau) et `pourMoi` ; `roles` donne, pour chaque droit attendu, les profils qui le portent avec leurs libellés français et anglais (`habilitations.yaml`), que l'interface écrit en toutes lettres avec le code. L'étape vient d'une seule fonction (`positionCircuit`, `apps/api/src/evaluations/circuit.regles.ts`) ; le droit attendu est celui de l'action qui fait avancer l'étape dans la table des états (`SAISIR_PRESENTS`, `TERMINER_EN_TETES` : F-20 E ; `TERMINER_NOTES` : F-23 E ; `CONTROLER` : F-25 V ; `LEVER_ANONYMAT_EPREUVE` : F-26 E) ; le renvoi se lit dans le journal (dernier `EPREUVE_*_RENVOYE*` plus récent que la dernière fin de saisie). Aucune copie ni identité d'étudiant (invariant 3) ; le motif du renvoi n'est pas servi.
- Indicateurs clés (inscrits, autorisés S1 et S2) servis avec le droit F-47 L. Tableau des sessions : état et progression (rang de l'état dans le cycle de vie, en pourcentage).
- Écarts : la carte « règles » va au validateur des règles (F-05 V) ; la carte ADM (sauvegarde, espace disque) vient avec la supervision (R-03) ; voir le journal du 12/12/2026.

## Réalisation de l'interface (en cours, 12/12/2026)
- 15/12/2026 : page refaite en « Où en est l'année » (voir « Disposition » et DA-53), sur la même réponse de `GET /tableau-de-bord` ; une carte sans écran à adresse propre (É-22) nomme son écran sans lien. Non réalisés, faute de donnée servie : dates d'examen sur le fil de l'année, copies notées, compte à rebours avant une échéance. Voir le journal du 15/12/2026.
- Cartes affichées dans l'ordre du serveur : compteur, libellé au pluriel (`e02.cartes.<CODE>`, maquette V03), lien « Ouvrir » vers l'écran cible avec ses filtres en paramètres d'adresse ; une carte dont l'écran n'est pas encore livré n'a pas de lien. Aucune carte : « Rien en attente pour vous. » (`tableau.vide`).
- Tableau « Sessions de l'année » : semestre, type, état, progression ; bouton « Ouvrir » ou « Consulter » vers le suivi (É-13) pour un compte qui a une fonction de cet écran ; « Imprimer » (impression de la page) et « Lancer le calcul » (F-27 E, vers la liste des sessions).
- Indicateurs clés (F-47 L) au-dessus des cartes lorsqu'ils sont servis.
- Non réalisés : bouton « Exporter Excel » de V03 (aucune route) ; carte « session prête pour le calcul » de V03 (non servie). Voir le journal du 12/12/2026.
- 23/12/2026 : bloc « À qui le tour » (`AQuiLeTour.tsx`, liens et rôles dans `circuit.ts`), en tête de la page quand une épreuve attend le compte, sinon après « À faire » ; voir « Disposition » point 4 et le journal du 23/12/2026 (DA-72).

## Recette du 28/12/2026 (points 6.36-b, 10.8-b, 5.7-a)

- Carte `PUBLICATIONS_A_DECIDER` (F-40 V) : demandes de publication en attente dans l'année, hors celles du compte ; lien vers la liste des sessions (É-13), où la ligne porte le repère « Demande de publication en attente ». Le droit F-40 V reçoit aussi une notification à chaque demande.
- Carte `SECOURS_A_VALIDER` (F-08 bis V) : saisies de secours que le responsable des examens n'a pas validées ; lien vers É-06 filtré (`secours=A_VALIDER`).
- La carte `ANNULATIONS_PAIEMENT` mène à la liste des annulations de reçu en attente (É-07, `annulation=EN_ATTENTE`).
