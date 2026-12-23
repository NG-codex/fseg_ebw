# É-13 Suivi de session

- **Route** : `/sessions/:sessionId`
- **Profils** : RE (E) ; OSE, OSN (L complétude) ; RF (L)
- **Fonctions** : F-76 (liste et ouverture des sessions, construction des épreuves), F-27, F-28, F-31, F-32 (création de la session de rattrapage), F-40 (publication)
- **Objectif** : piloter une session de bout en bout et lancer le calcul.

## Disposition
1. **Frise d'états** horizontale : Ouverte → Saisie → Contrôlée → Anonymat levé → Calculée → PV provisoire → Délibérée → Publiée → Verrouillée ; état courant en surbrillance, états passés avec date et auteur.
2. **Complétude** : tableau par épreuve (copies, notées, absentes, TD manquants) ; total des anomalies. Bouton « Générer les épreuves » (F-76 E ; masqué sans ce droit) dans le titre du tableau : construit les épreuves manquantes depuis les programmes des inscrits (`POST /sessions/{id}/epreuves/generer`, RG-19), par exemple après des inscriptions tardives ; les épreuves existantes sont gardées ; désactivé avec sa raison hors des états OUVERTE et SAISIE (23/12/2026).
3. **Calcul** : bouton « Calculer les résultats » ; dernière exécution (date, auteur, version des règles, empreinte) ; liste des anomalies renvoyées par le moteur (NOTE_MANQUANTE, HORS_BAREME, REGLE_NON_DEFINIE) avec lien vers l'écran de correction.
4. **Synthèse** après calcul : par matière, nombre de validés / non validés / absents, taux de réussite ; lien vers É-14.
5. **Rattrapage** (session normale) : nombre d'étudiants et de matières concernés ; bouton « Créer la session de rattrapage » (crée la session SR et les épreuves des matières concernées).
6. **Actions d'état** : selon `docs/regles-de-gestion.md` § 5 (Éditer PV provisoire, Publier, Verrouiller, Rouvrir), chacune via `ConfirmationSensible`.

## Règles
- Calcul refusé s'il reste une anomalie bloquante : message « Calcul impossible : 5 notes manquantes. » + liste.
- Recalcul possible en CALCULEE (remplace les résultats ; ancienne exécution conservée).
- RG-12 non définie : anomalie REGLE_NON_DEFINIE non bloquante, affichée en orange avec le texte « Capitalisation et passage en attente de la décision de la FSEG (Q7). »
- Publier une SN S1 directement depuis CALCULEE (RG-10) ; sinon depuis DELIBEREE.
- La publication crée, dans la même transaction, les `RetenueResultats` des étudiants n'ayant pas atteint le seuil de publication ou sous moratoire non régularisé (RG-30) ; la `ConfirmationSensible` rappelle que leurs résultats seront retenus (le nombre et le lien vers la liste d'É-25 sont à venir).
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
- « Verrouiller » et « Rouvrir » n'ont pas encore de route : boutons visibles mais désactivés, avec la raison « disponible dans une prochaine version ». « Éditer le PV provisoire » est servi depuis le 23/12/2026 (`POST /sessions/{id}/pv-provisoire`, F-33 E, confirmation sensible avec motif) : actif pour une session de rattrapage calculée, désactivé avec sa raison sinon (session normale : pas de délibération, RG-10). « Publier » est servi depuis le 23/12/2026 (voir plus bas) ; « Valider la publication » n'existe plus.
- Pas de champ `dateLimiteRequetes` sur la session : la colonne « Date limite des requêtes » de la liste est retirée.
- Complétude : pas de formation par épreuve ni d'anonymat par épreuve dans `SuiviSession` ; la colonne « Anonymat » est déduite de l'état de la session (levé à partir de ANONYMAT_LEVE).

## Mode de calcul de la session (RG-65, 23/12/2026)

« Nouvelle session » : choix du calcul de la note finale (pondéré, par défaut, ou moyenne simple), avec l'explication et l'exemple ; le rattrapage reprend le mode de la session normale. Suivi : bloc « Calcul de la note finale » (`ModeCalculSession`) et, pour le responsable des examens (F-76 E) sur une session normale non publiée, « Changer le mode de calcul » : nouveau mode et motif obligatoire (`POST /sessions/{id}/mode-calcul`) ; une session déjà calculée est recalculée aussitôt.

## Publication (RG-30, 23/12/2026)

« Publier » est affiché pour le droit F-40 V (responsable de la faculté) : actif quand la session le permet (`actionsPermises` contient `PUBLIER` : « Calculée » pour une session normale, « Délibérée » pour un rattrapage), sinon désactivé avec l'état requis. Il ouvre la `ConfirmationSensible` : conséquences (session publiée, résultats retenus des étudiants qui n'ont pas payé ce qui est exigé, plus de recalcul), motif obligatoire et mot « PUBLIER » à saisir ; puis `POST /sessions/{id}/publier` avec la version lue. Le serveur crée les retenues dans la même transaction (dossier § 7, DA-63).

Le responsable de la faculté n'a pas le suivi de session (F-28) : il publie depuis la liste des sessions. Chaque ligne d'une session prête à publier (`actionsPermises` contient `PUBLIER`) porte, pour le droit F-40 V, le même bouton « Publier » et la même confirmation que l'en-tête du suivi (composant `BoutonPublier`) ; les autres lignes n'en portent pas (23/12/2026).

**Publication en deux étapes (W-07, DA-63), côté serveur depuis le 23/12/2026** : le responsable des examens demande la publication avec un motif (`POST /sessions/{id}/publication/demande`, F-40 E ; une seule demande en attente par session) ; le responsable de la faculté publie (`POST /sessions/{id}/publier`, refusé sans demande en attente : 409 `ETAT_INVALIDE`) ou refuse la demande avec un motif (`POST /sessions/{id}/publication/refus`, F-40 V ; la demande est close, la session inchangée). `GET /sessions/{id}/publication/apercu` (F-40 E ou V) donne le nombre de retenues par motif que la publication créerait et la demande en attente (date, auteur, motif). **Écran non encore branché** : boutons « Demander la publication » (F-40 E, suivi) et « Refuser » (F-40 V, liste des sessions et suivi), « Publier » actif seulement sur une demande en attente, affichage de la demande et de l'aperçu dans les deux confirmations (clés `e13.confirmations.retenues_*`).

Écarts : circuit en une seule étape, au droit qui valide (F-40 V) ; le responsable des examens (F-40 E) ne voit pas le bouton. La confirmation ne donne pas encore le nombre d'étudiants retenus ni le lien vers la liste (É-25). Le verrouillage reste désactivé : la création des acquis au verrouillage (RG-26) n'est pas encore écrite.

**Verrouillage et réouverture (API servie le 23/12/2026, DA-67)** : `POST /sessions/{id}/verrouiller` (F-36 V, motif obligatoire, version lue) fait passer une session « Publiée » à « Verrouillée » et crée, dans la même transaction, les acquis de RG-26 (matières et UE validées de la dernière exécution du calcul), sans doublon si l'opération est rejouée. `POST /sessions/{id}/rouvrir` (F-36 V, motif obligatoire) ramène la session à « Délibérée » et annule ces acquis avec le motif, sans les supprimer ; le verrouillage suivant les recrée. Écarts : les boutons « Verrouiller » et « Rouvrir » restent désactivés tant que l'interface n'est pas branchée ; la date limite des requêtes n'est pas encore contrôlée par le serveur ; le PV définitif n'est pas encore une édition.
