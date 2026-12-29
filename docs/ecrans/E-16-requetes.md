# É-16 Requêtes

- **Route** : `/requetes`
- **Profils** : GS (E enregistrement) ; RE (V traitement) ; RF (L)
- **Fonctions** : F-37, F-38, F-39
- **Objectif** : enregistrer les réclamations des étudiants après publication et les traiter de façon traçable.

## Disposition
- `TableauListe` : n°, date, matricule, nom, session, matière, motif (extrait), statut, délai restant.
- Filtres : session, statut, matière, étudiant (matricule, nom ou n° de requête).
- Bouton GS « Nouvelle requête » (modale) ; clic sur une ligne → fenêtre modale de traitement `lg` (RE), règle 9 du gabarit.

## Enregistrement (GS)
Étudiant (recherche), session (publiée uniquement), matière, motif (obligatoire), pièce jointe (PDF ou image, 5 Mo max). Refus si la date limite de la session est dépassée (message avec la date).

## Traitement (RE)
Affiche : notes TD et examen avec historique, et la liste interne « En-têtes non rattachés » de la session (anonymat, matricule tel qu'écrit, note) pour retrouver une copie dont le matricule a été mal écrit (rattachement avec motif, RG-39), n° d'anonymat de la copie (RE), décisions du jury appliquées. Décision : « Fondée » (saisie de la nouvelle note TD ou examen + motif) ou « Non fondée » (motif). Fondée → nouvelle version de la note d'examen (motif = « Requête REQ-… : motif de la décision »), recalcul automatique de la session, journal, documents déjà édités signalés « à rééditer » (aucune réédition automatique).

Conflit d'intérêt : un RE qui est aussi enseignant de la matière ne peut pas traiter la requête (bouton désactivé : « Vous êtes enseignant de cette matière ; un autre responsable doit traiter cette requête. »).

## Critères d'acceptation
1. Requête fondée → nouvelle note visible dans É-14 et sur les éditions suivantes ; PV déjà édités inchangés (archives).
2. Requête hors délai refusée.
3. Historique complet visible : réception, traitement, ancienne et nouvelle note, auteurs.

## État de réalisation (23/12/2026)
- Servi par l'API : `POST /requetes` (F-37 E), `GET /requetes` et `GET /requetes/{id}` (F-39 L, filtres session, matière, inscription, statut), `POST /requetes/{id}/traiter` (F-38 V, décision « Fondée » ou « Non fondée », motif obligatoire, version). Numéro `REQ-AAAA-NNNN`. Date limite : celle de la session, sinon date de publication + `delaiRequetesJours` du jeu de règles ; hors délai, refus avec la date (critère 2).
- Requête fondée avec une note (critère 1, RG-15) : dans la même transaction que la décision, sous le verrou exclusif de la session, nouvelle version de la note d'examen de la copie de l'étudiant pour la matière (l'ancienne est conservée ; motif « Requête REQ-… : motif »), puis recalcul de toute la session par le moteur (nouvelle exécution, la précédente conservée ; la session reste « Publiée »). Refus : session verrouillée (409 `ETAT_SESSION_INVALIDE`, rouvrir d'abord), étudiant sans copie pour la matière ou note inchangée (422), recalcul impossible (409 `CALCUL_IMPOSSIBLE`, rien n'est écrit). La vue de la requête porte `correction` : ancienne note (ou absent), nouvelle note et sa version, référence du recalcul, documents à rééditer (documents édités avant la décision, d'un type qui porte des notes, pour la session de la requête ou l'inscription de l'étudiant, dont les filtres désignent sa matière, son UE ou sa formation). PV déjà édités inchangés (archives).
- Verrouillage de la session (É-13) refusé tant qu'une requête est reçue ou en cours, ou avant la date limite des requêtes (W-08).
- Écran livré (`apps/web/src/pages/e16-requetes/`, route `/requetes`, entrée « Requêtes » du menu Examens au droit F-39 L) :
  - Liste : requêtes des sessions de l'année choisie dans l'en-tête (l'API n'a pas de filtre par année : la liste servie est restreinte aux sessions de l'année). Colonnes n°, date, étudiant (nom et matricule), session, matière, motif (extrait), statut, délai restant (jours avant la date limite servie ; « Échu », « Non fixé », « Clos » pour une requête traitée). Filtres session et statut envoyés au serveur (`?session=&statut=` dans l'adresse) ; matière et étudiant appliqués à la liste servie.
  - « Nouvelle requête » (F-37 E) : session parmi les sessions publiées de l'année (action `TRAITER_REQUETE` permise ; choisie d'office s'il n'y en a qu'une), étudiant inscrit dans l'année (recherche par matricule ou nom), matière du programme de l'inscription au semestre de la session (lignes ni annulées ni dispensées, `GET /inscriptions/{id}/programme`, F-58 L), motif (10 caractères au moins). Le serveur donne le numéro ; la fiche de la requête s'ouvre ensuite.
  - Détail (clic sur une ligne, fenêtre `lg`, `?requete=` dans l'adresse) : étudiant, session, matière, motif, date limite, décision, motif de la décision, note proposée, et l'historique servi : réception, traitement et, pour une requête fondée avec une note, la correction et le recalcul, avec leur date. Bloc « Correction de la note » : ancienne note d'examen (ou « Absent »), nouvelle note et sa version, référence du recalcul, documents à rééditer (type, date, définitif avec sa référence ou provisoire) ou « Aucun document déjà édité n'est touché ». Une requête fondée sans note proposée le dit (la note n'a pas changé).
  - Traitement (F-38 V, requête reçue ou en cours) : note proposée (/20, facultative, contrôlée avant la confirmation) ; « Déclarer fondée » ou « Marquer non fondée » ouvrent la confirmation sensible qui rappelle que la décision est définitive et demande le motif ; corps envoyé `{ version, decision, motif, nouvelleNote? }` (la note seulement pour « Fondée ») ; la confirmation d'une requête fondée avec une note annonce la nouvelle version de la note, le recalcul et les documents à rééditer ; les données de la session (suivi, résultats) sont rechargées après la décision.
  - Fiche étudiant (É-06) : l'onglet « Requêtes » était déjà servi par `GET /etudiants/{id}/requetes` ; inchangé.
- Pas encore livré : la correction d'une note de TD par requête (seule la note d'examen est corrigée) ; la liste additive après requêtes (W-09) ; la pièce jointe ; le conflit d'intérêt (RE enseignant de la matière) ; au traitement, les notes TD et examen avec leur historique, les en-têtes non rattachés, le n° d'anonymat et les décisions du jury (aucune route ne les sert pour une requête) ; les noms des auteurs dans l'historique (le serveur ne sert que leurs identifiants) (critère 3 partiel).

## Recette du 28/12/2026 (point 6.42-a)

Une seule requête ouverte (reçue ou en cours) par étudiant, session et matière : une seconde est refusée (409 `DOUBLON`, champ `matiereId`) avec le numéro de la requête ouverte.
