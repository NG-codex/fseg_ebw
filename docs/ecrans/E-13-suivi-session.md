# É-13 Suivi de session

- **Route** : `/sessions/:sessionId`
- **Profils** : RE (E) ; OSE, OSN (L complétude) ; RF (L, publication et refus depuis la liste) ; SJ (clôture de la délibération depuis la liste)
- **Fonctions** : F-76 (liste et ouverture des sessions, construction des épreuves), F-27, F-28, F-31, F-32 (création de la session de rattrapage), F-33 (PV provisoire), F-34 (clôture de la délibération), F-36 (verrouillage), F-78 (réouverture en deux étapes : demande E, réouverture ou refus V), F-40 (publication en deux étapes : demande E, publication ou refus V)
- **Objectif** : piloter une session de bout en bout et lancer le calcul.

## Disposition
1. **Frise d'états** horizontale : Ouverte → Saisie → Contrôlée → Anonymat levé → Calculée → PV provisoire → Délibérée → Publiée → Verrouillée ; état courant en surbrillance, états passés avec date et auteur.
2. **Complétude** : tableau par épreuve (copies, notées, absentes, TD manquants) ; total des anomalies. Bouton « Générer les épreuves » (F-76 E ; masqué sans ce droit) dans le titre du tableau : construit les épreuves manquantes depuis les programmes des inscrits (`POST /sessions/{id}/epreuves/generer`, RG-19), par exemple après des inscriptions tardives ; les épreuves existantes sont gardées ; désactivé avec sa raison hors des états OUVERTE et SAISIE (23/12/2026).
3. **Calcul** : bouton « Calculer les résultats » ; dernière exécution (date, auteur, version des règles, empreinte) ; liste des anomalies renvoyées par le moteur (NOTE_MANQUANTE, HORS_BAREME, REGLE_NON_DEFINIE) avec lien vers l'écran de correction.
4. **Synthèse** après calcul : par matière, nombre de validés / non validés / absents, taux de réussite ; lien vers É-14.
5. **Rattrapage** (session normale) : nombre d'étudiants et de matières concernés ; bouton « Créer la session de rattrapage » (crée la session SR et les épreuves des matières concernées).
6. **Actions d'état** : selon `docs/regles-de-gestion.md` § 5 (Éditer PV provisoire, Délibérer, Demander la publication, Publier, Refuser la publication, Verrouiller, Demander la réouverture, Rouvrir, Refuser la réouverture), chacune via `ConfirmationSensible` avec motif obligatoire.

## Règles
- Calcul refusé s'il reste une anomalie bloquante : message « Calcul impossible : 5 notes manquantes. » + liste.
- Recalcul possible en CALCULEE (remplace les résultats ; ancienne exécution conservée).
- RG-12 non définie : anomalie REGLE_NON_DEFINIE non bloquante, affichée en orange avec le texte « Capitalisation et passage en attente de la décision de la FSEG (Q7). »
- Publier une SN S1 directement depuis CALCULEE (RG-10) ; un rattrapage seulement depuis DELIBEREE, jamais depuis CALCULEE (la demande de publication suit les mêmes états, rapport de test 7.2-a).
- La publication crée, dans la même transaction, les `RetenueResultats` des étudiants n'ayant pas atteint le seuil de publication ou sous moratoire non régularisé (RG-30) ; la `ConfirmationSensible` rappelle que leurs résultats seront retenus et en donne le nombre par motif (aperçu servi par le serveur) ; le lien vers la liste d'É-25 est à venir.
- Publier ou refuser seulement sur une demande de publication en attente (W-07, DA-63).
- Verrouiller : seulement après la date limite des requêtes.

## Critères d'acceptation
1. Jeu de recette complet → calcul sans anomalie bloquante ; résultats conformes aux exemples E1–E9.
2. Une note manquante → bouton actif, mais le calcul renvoie l'anomalie et n'enregistre rien.
3. Chaque transition d'état est journalisée avec auteur et date, et affichée dans la frise.
4. « Créer la session de rattrapage » ne crée des épreuves que pour les matières ayant au moins un étudiant concerné.

## Réalisation (I2-07, 12/12/2026)
- Routes : `POST /sessions/{id}/calculer` (F-27 E, `{ version? }`), `GET /sessions/{id}/suivi` (F-28 L : complétude, dernier calcul, historique des exécutions, synthèse, rattrapage), `POST /sessions/{id}/rattrapage` (F-32 V).
- Calcul synchrone ; anomalies bloquantes → 409 `CALCUL_IMPOSSIBLE` (`params.anomalies`, `params.notesManquantes`), rien n'est enregistré. Anomalies non bloquantes enregistrées avec l'exécution, dont `EN_TETE_NON_RATTACHE` et `SANS_COPIE` (inscrit sans copie, compté absent).
- Complétude servie par `/suivi` (et non par `GET /sessions/{id}`) ; colonnes ajoutées : sans note, non rattachées, sans copie.
- Publication, PV provisoire, verrouillage et réouverture : incrément 3 (I3-03) ; la création de la session de rattrapage exige une session normale PUBLIEE.

## Réalisation de l'interface (12/12/2026)

Style v3 (15/12/2026, DA-53) : en-tête de page avec phrase-résumé, cartes, titres en serif, badges en pastilles, champs arrondis ; liste des sessions en lignes (nom, cycle en segments, « Étape n sur N », boutons) comme au tableau de bord, et étapes d'une session normale quand il n'y en a aucune ; suivi : phrase « Étape n sur N, prochaine étape », frise mise en avant en segments avec date et auteur, étapes sans objet d'une session normale masquées et expliquées (RG-10) ; codes d'épreuve en chasse fixe.

Écrans `/sessions` (liste, création) et `/sessions/{id}` (suivi) branchés sur les routes servies : `GET /sessions`, `POST /sessions`, `GET /sessions/{id}`, `GET /sessions/{id}/suivi`, `POST /sessions/{id}/calculer`, `POST /sessions/{id}/rattrapage`. Les actions proposées suivent `Session.actionsPermises` ; les états hors sujet d'une session normale (PV provisoire, délibérée) sont grisés dans la frise.

Écarts avec la fiche, la maquette et le serveur :
- Toutes les actions d'état sont servies depuis le 23/12/2026 (voir « Fin de session » plus bas). « Éditer le PV provisoire » (`POST /sessions/{id}/pv-provisoire`, F-33 E, confirmation sensible avec motif) : actif pour une session de rattrapage calculée, désactivé avec sa raison sinon (session normale : pas de délibération, RG-10).
- Pas de champ `dateLimiteRequetes` sur la session : la colonne « Date limite des requêtes » de la liste est retirée.
- Complétude : pas de formation par épreuve ni d'anonymat par épreuve dans `SuiviSession` ; la colonne « Anonymat » est déduite de l'état de la session (levé à partir de ANONYMAT_LEVE).

## Mode de calcul de la session (RG-65, 23/12/2026)

« Nouvelle session » : choix du calcul de la note finale (pondéré, par défaut, ou moyenne simple), avec l'explication et l'exemple ; le rattrapage reprend le mode de la session normale. Suivi : bloc « Calcul de la note finale » (`ModeCalculSession`) et, pour le responsable des examens (F-76 E) sur une session normale non publiée, « Changer le mode de calcul » : nouveau mode et motif obligatoire (`POST /sessions/{id}/mode-calcul`) ; une session déjà calculée est recalculée aussitôt.

## Publication (RG-30, 23/12/2026)

La publication se fait en deux étapes (W-07, étapes 6 et 7 ; DA-63 côté serveur, DA-69 côté écran), sur l'en-tête du suivi et sur la ligne de la session dans la liste des sessions (le responsable de la faculté n'a pas le suivi, F-28). Les boutons suivent le droit détenu (F-40 E ou F-40 V), jamais un code de profil ; sur la liste, ils ne figurent que sur une session prête à publier (`actionsPermises` contient `PUBLIER` : « Calculée » pour une session normale, « Délibérée » pour un rattrapage). Hors de ces états, ils sont désactivés avec l'état requis.

- **Aperçu** : pour une session prête à publier, l'écran lit `GET /sessions/{id}/publication/apercu` (F-40 L) : la demande en attente (auteur, date, motif) et le nombre de résultats que la publication retiendrait, par motif (droits non soldés, moratoire non régularisé), calculé par le serveur sans rien écrire.
- **« Demander la publication »** (F-40 E, responsable des examens) : confirmation sensible (conséquences : la demande part au responsable de la faculté, la session ne change pas, une seule demande en attente ; nombre de résultats retenus par motif), motif obligatoire, puis `POST /sessions/{id}/publication/demande` avec la version lue. Désactivé avec la date de la demande quand une demande est déjà en attente.
- **« Publier »** (F-40 V, responsable de la faculté) : actif seulement quand une demande est en attente (sinon désactivé avec la raison « Aucune demande de publication n'est en attente »). La confirmation sensible rappelle les conséquences, montre la demande (déposée le …, par …, motif) et les résultats retenus par motif, puis exige un motif et le mot « PUBLIER » ; `POST /sessions/{id}/publier` avec la version lue. Le serveur crée les retenues et clôt la demande dans la même transaction (dossier § 7).
- **« Refuser la publication »** (F-40 V) : mêmes conditions que « Publier » ; la confirmation montre la demande, dit que la session ne change pas et que rien n'est publié ; motif obligatoire ; `POST /sessions/{id}/publication/refus`.

Écarts : le lien vers la liste des résultats retenus (É-25) n'est pas dans la confirmation (la liste ne montre les retenues qu'après la publication) ; tant que l'aperçu n'est pas lu, « Publier » et « Refuser » restent désactivés (raison « aucune demande en attente »), « Demander » reste actif (le serveur refuse une seconde demande : 409).

## Fin de session : délibération, verrouillage, réouverture (23/12/2026, DA-69)

Boutons de l'en-tête du suivi, chacun avec une confirmation sensible (conséquences en clair, motif obligatoire) et la version lue de la session ; masqués sans le droit, désactivés avec leur raison quand l'état ne les permet pas (`actionsPermises`) :

- **« Délibérer »** (F-34 E, secrétaire du jury) : clôt la délibération d'une session de rattrapage en « PV provisoire » (`POST /sessions/{id}/deliberer`, vers « Délibérée ») ; désactivé pour une session normale (RG-10) et hors de « PV provisoire ». Le secrétaire du jury n'a pas le suivi (F-28) : le bouton figure aussi sur la ligne de la session dans la liste, quand l'action est permise.
- **« Verrouiller »** (F-36 V, responsable des examens) : session « Publiée » vers « Verrouillée » (`POST /sessions/{id}/verrouiller`) ; la confirmation dit que plus aucune note ni décision ne pourra être modifiée, que les acquis des étudiants (matières et UE validées) sont créés et que le verrouillage n'est possible qu'après la date limite des requêtes, toutes les requêtes traitées. Le serveur refuse sinon (422) avec un message affiché dans la confirmation : nombre de requêtes encore à traiter, ou date limite des requêtes (W-08).
- **Réouverture en deux étapes** (F-78, RG-14, quatre yeux ; décision de l'utilisateur du 29/12/2026, rapport de test 8.4-a et 8.5-a), comme la publication ; aperçu `GET /sessions/{id}/reouverture/apercu` (demande en attente, nombre d'acquis annulés, état d'arrivée, année clôturée), lu seulement pour une session verrouillée :
  - **« Demander la réouverture »** (F-78 E, responsable des examens, en-tête du suivi) : session « Verrouillée » ; motif obligatoire ; `POST /sessions/{id}/reouverture/demande` ; la confirmation dit l'état d'arrivée et le nombre d'acquis qui seront annulés ; désactivé si une demande est en attente. Le responsable de la faculté est notifié.
  - **« Rouvrir »** (F-78 V, responsable de la faculté, en-tête du suivi et ligne de la session dans la liste) : actif sur une demande en attente ; la confirmation montre la demande (date, auteur, motif) ; la session revient à « Délibérée » (rattrapage) ou à « Calculée » (session normale, jamais « Délibérée ») ; les acquis créés au verrouillage sont annulés avec le motif et seront recréés au prochain verrouillage ; `POST /sessions/{id}/rouvrir`. Refusé par le serveur au demandeur lui-même.
  - **« Refuser la réouverture »** (F-78 V) : motif obligatoire ; la session reste verrouillée ; `POST /sessions/{id}/reouverture/refus` ; le demandeur est notifié.
  - **Année clôturée** : « Demander la réouverture » et « Rouvrir » sont désactivés avec la raison « L'année … est clôturée : ses sessions ne se rouvrent plus » ; le serveur les refuse (422) ; le refus d'une demande restée en attente reste possible.

Côté serveur (DA-67) : le verrouillage crée les acquis de RG-26 dans la même transaction, sans doublon si l'opération est rejouée ; la réouverture les annule avec le motif, sans les supprimer.

Écarts : la date limite des requêtes est contrôlée par le serveur au verrouillage, mais le bouton n'est pas désactivé d'avance (la session servie ne porte ni la date limite ni le nombre de requêtes à traiter) ; le PV définitif n'est pas encore une édition ; « Délibérer » ne dépose pas les éléments signés de la délibération (étape 4 de W-07, écran É-15 à venir).

## Recette du 28/12/2026 (points 6.36-a, 6.36-b)

- Après un refus de publication, le suivi de la session affiche la dernière demande refusée (date, auteur, motif), rappelée aussi dans la fenêtre de nouvelle demande (`dernierRefus` de l'aperçu de publication) ; l'auteur de la demande reçoit une notification avec le motif.
- Une demande déposée notifie le droit F-40 V ; la liste des sessions porte le repère « Demande de publication en attente » (`demandePublicationEnAttente`).
