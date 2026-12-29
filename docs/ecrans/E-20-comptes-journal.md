# É-20 Comptes, profils et journal

- **Routes** : `/administration/comptes` ; `/administration/journal` ; `/administration/systeme`
- **Profils** : ADM (E) ; RF (V profils sensibles, L journal) ; RE (L journal des examens)
- **Fonctions** : F-52, F-53, F-55, F-56
- **Objectif** : gérer les accès dans le respect de la matrice de compatibilité et consulter la trace des opérations.

## Comptes
- Liste : identifiant, nom, profils (badges), **statut** (Actif · Désactivé · Bloqué jusqu'à HH:MM · Supprimé), dernière connexion. Filtres : statut (les comptes supprimés n'apparaissent qu'avec le filtre « Comptes supprimés »), profil, sans connexion depuis 90 jours.
- Création et modification dans une fenêtre modale `FenetreFormulaire` taille `lg` (maquettes V47 et V52, règle 9 du gabarit) ; la consultation aussi, dans une fenêtre `FenetreDetail` qui porte les boutons du cycle de vie. Formulaire : identifiant* (unique), nom complet*, courriel, téléphone, langue de l'interface, actif, enseignant associé (pour le profil ENS) ; aucun champ de mot de passe à la création : un mot de passe provisoire est généré et affiché une seule fois, avec une fiche de remise imprimable ; bouton « Réinitialiser le mot de passe » (génère un mot de passe temporaire affiché une seule fois, `doitChangerMotDePasse = true`).
- **Profils** : cases à cocher selon `habilitations.yaml` (ADM, GS, OSE, OSN, RE, SJ, ENS, RF, et le profil composé « Agent CISI » en mode `EQUIPE_REDUITE`, RG-50) ; pas de périmètre propre à l'affectation pour l'instant (un périmètre non vide est refusé, 422 sur le champ « perimetre » : seuls s'appliquent les périmètres de `habilitations.yaml`, par exemple les matières de l'enseignant). Nul ne s'attribue un profil (409 `PROPRE_COMPTE`). En mode `EQUIPE_REDUITE`, un profil métier cumulé avec ADM exige un motif et reste « en attente de validation » jusqu'à la validation du responsable de la faculté (`separation.approbation_rf`). Liste, libellés, droits, profils composés et règles de cumul : `GET /habilitations`. Un profil s'affiche en toutes lettres suivi de son code, « Responsable des examens (RE) » (liste, filtre, fiche, formulaire, affectations signalées ; aussi dans le menu latéral). Chaque profil s'attribue par `POST /utilisateurs/{id}/affectations` (un profil ou un profil composé à la fois) ou dans la création du compte ; un profil se retire par `DELETE /affectations-profils/{id}` avec motif (l'affectation est désactivée, jamais effacée).
  - Mode de séparation (`separation.mode`) : en `STRICTE`, la matrice ci-dessous s'applique telle quelle ; en `EQUIPE_REDUITE` (mode retenu pour la FSEG), un cumul incompatible est permis, journalisé et signalé au responsable de la faculté au lieu d'être refusé.
  - Cumul **incompatible** (`habilitations.yaml` → `incompatibilites`) : case désactivée, infobulle « Incompatible avec le profil Opérateur de saisie : la même personne saisirait et validerait les notes. ».
  - Cumul **sous condition** : autorisé avec motif de dérogation obligatoire ; alerte visible par ADM et RF.
  - Profils RE et SJ : statut « en attente de validation » jusqu'à validation par RF (`POST /affectations-profils/{id}/valider`) ; jusque-là, le profil n'a aucun effet (connexion, droits). RF retrouve les affectations à valider ou signalées (dérogation, cumul incompatible) par `GET /affectations-profils` ; il ne valide pas un profil qui lui est attribué. Les cumuls internes au profil composé « Agent CISI » n'exigent pas de motif de dérogation.
  - Agent CISI (DA-64) : une fois coché, la ligne liste ses rôles (GS, OSE, OSN, RE, SJ, lus dans `habilitations.yaml`) à cocher un par un, aucun au départ, au moins un (« Cochez au moins un rôle de ce profil composé. ») ; seuls les rôles cochés sont attribués (`profils` de la demande).
  - Cumul incompatible en `EQUIPE_REDUITE` : avant l'enregistrement, une alerte nomme chaque paire (« « Opérateur des en-têtes » et « Opérateur des notes » : raison ») et annonce que ces rôles ne prendront effet qu'après la validation du Doyen ; l'enregistrement reste permis ; motif de l'administrateur facultatif, transmis au Doyen. Les profils de la paire attribués restent « En attente de validation du Doyen », sans effet.
  - Le Doyen (RF, F-53 V) voit, dans « Profils à valider ou signalés », le compte, le profil, le profil incompatible et la raison, le motif de l'administrateur, et les boutons Valider et Refuser, chacun avec motif obligatoire (`ConfirmationSensible`) ; le motif du Doyen s'affiche ensuite sur le profil (« Validé par le Doyen sur dérogation : … ») ; un refus désactive le profil sans le supprimer.
  - Enseignant associé (profil ENS) : avec la gestion des enseignants (I1-06b).
- **Cycle de vie du compte (RG-46)** : boutons de la fenêtre de détail du compte (maquette V52) selon le statut :

| Statut | Actions proposées | Effet |
| --- | --- | --- |
| Actif | Modifier · Réinitialiser le mot de passe · Débloquer (si bloqué) · **Désactiver** · **Supprimer** | Désactiver : connexion impossible, sessions fermées, profils conservés |
| Désactivé | **Activer** · Modifier · **Supprimer** | Activer : connexion de nouveau possible avec les profils encore valides |
| Supprimé | Consulter seulement | Aucun retour possible |

- Désactiver, activer et supprimer ouvrent `ConfirmationSensible` avec motif obligatoire ; la suppression (`DELETE /utilisateurs/{id}` avec `{ motif, confirmationIdentifiant }`) exige en plus de ressaisir l'identifiant du compte et annonce son effet avant validation (la fiche du compte porte `jamaisUtilise` et `operationsJournal`) : « Ce compte n'a jamais servi : il sera effacé définitivement. » ou « Ce compte a déjà servi (412 opérations au journal) : il sera marqué supprimé, sans possibilité de retour ; son nom reste visible dans le journal et sur les documents qu'il a signés. »
- Boutons absents (avec infobulle) sur son propre compte et sur le dernier administrateur actif (indicateurs `proprecompte` et `dernierAdministrateur` de la fiche ; « administrateur » = compte actif qui détient F-52 E). Le serveur refuse ces actions (409 `PROPRE_COMPTE`, `DERNIER_ADMINISTRATEUR`), ainsi que le retrait du dernier profil administrateur.
- Refus de supprimer un compte qui détient RE ou SJ sur une session non verrouillée (RG-46 (3)) : avec les sessions d'examen (incrément 2).

## Journal
Filtres : période, utilisateur, action, objet (étudiant, matière, session…), identifiant. Colonnes : date, utilisateur, action, objet, ancienne valeur, nouvelle valeur, motif, adresse IP. Export Excel. RE ne voit que les actions sur les sessions, épreuves, copies, notes, décisions et requêtes. Lecture seule pour tous.

## Système (ADM)
Dernière sauvegarde (date, taille, statut), espace disque, bouton « Sauvegarde manuelle maintenant » (F-56), version de l'application. La restauration n'est pas proposée dans l'interface : procédure en ligne de commande documentée.

## Critères d'acceptation
1. Attribuer OSN à un utilisateur RE est impossible, avec le message d'incompatibilité ; de même OSE et OSN à la même personne : « Un même agent ne peut pas saisir les en-têtes et les notes (séparation anonymat / notes). »
2. Cumul GS + RE sans motif refusé ; avec motif accepté et signalé à RF.
3. ADM ne peut ouvrir aucun écran de notes, même en modifiant l'URL (403 côté serveur).
4. Le journal n'offre aucune action de modification ou de suppression ; l'API ne l'expose qu'en GET.
5. La liste des profils proposés à l'affectation et leurs libellés viennent de `habilitations.yaml` (profils = propositions à valider par la FSEG, H7) : ajouter un profil fictif `TEST` dans le YAML (avec un droit) le fait apparaître ici et rend sa route accessible, sans modification de code ni migration.
6. Désactiver un compte ferme ses sessions ouvertes dans la minute ; la personne ne peut plus se connecter ; activer le compte lui rend ses profils encore valides.
7. Supprimer un compte jamais utilisé l'efface de la base ; supprimer un compte déjà utilisé le marque `SUPPRIME`, efface son courriel et son téléphone, garde son nom dans le journal, et son identifiant ne peut plus être réutilisé (409 `IDENTIFIANT_DEJA_UTILISE`).
8. Un administrateur ne peut ni désactiver ni supprimer son propre compte, ni le dernier compte administrateur actif.
9. Agent CISI : seuls les rôles cochés sont attribués ; un choix vide ou hors du profil composé est refusé (400).
10. Équipe réduite : un cumul incompatible est signalé avant l'enregistrement ; ses profils restent sans effet (403 sur leurs routes) jusqu'à la validation du Doyen, refusée sans motif (400) ; le Doyen peut refuser avec motif ; ni le titulaire ni l'auteur de l'attribution ne décident.

## Réalisation de l'interface (12/12/2026)

Style v3 (15/12/2026, DA-53) : en-tête de page avec phrase-résumé, cartes, titres en serif, badges en pastilles, champs arrondis ; phrase-résumé (comptes, actifs ; opérations du journal, en lecture seule) ; filtre de statut en barre segmentée ; identifiants en chasse fixe ; journal en liste resserrée (option `dense` de `TableauListe`) pour que les huit colonnes tiennent à 1366 px.

`/administration/comptes` branché sur `GET /utilisateurs` (liste complète, sans pagination serveur), `GET /utilisateurs/{id}`, `POST /utilisateurs`, `PATCH /utilisateurs/{id}`, `DELETE /utilisateurs/{id}`, `POST /utilisateurs/{id}/desactiver|activer|mot-de-passe|debloquer`, `POST /utilisateurs/{id}/affectations`, `DELETE /affectations-profils/{id}`, `POST /affectations-profils/{id}/valider`, `GET /affectations-profils` et `GET /habilitations`. Le formulaire propose une ligne par profil puis par profil composé de `GET /habilitations` ; les cumuls incompatibles et sous condition sont calculés à partir de cette réponse seule. Un profil décoché est retiré avec un motif commun saisi dans le formulaire. Les profils à valider ou signalés (F-53) s'affichent sous la liste quand il y en a. `/administration/journal` est branché sur `GET /journal` (pagination serveur de 50 lignes).

Écarts avec la fiche, la maquette et le serveur :
- Pas de case « Compte actif » à la création ni d'enseignant associé : `CompteCreation` ne porte ni l'un ni l'autre.
- Le nom complet est saisi en deux champs (nom, prénoms), comme dans `CompteCreation`.
- Pas de double authentification dans la fiche du compte (V52) : `Compte` ne la porte pas.
- Pas de description des profils sous leur case (V47) : `GET /habilitations` ne la sert pas.
- Le panneau latéral « Affecter un profil » de V37 est remplacé par les fenêtres de création et de modification (règle 9 de la fiche).
- Journal : pas d'export Excel (aucune route) ; pas de liste servie des actions, objets et utilisateurs. Les filtres action et objet proposent les codes connus du catalogue de traduction, le filtre utilisateur la liste des comptes (F-52). L'auteur d'une ligne n'est servi que par son identifiant de compte : il est nommé par la liste des comptes quand elle est lisible, sinon il s'affiche abrégé. Le filtre « Identifiant » porte sur l'identifiant d'objet enregistré (`objetId`), pas sur un matricule ou un numéro de reçu.
- Pas de page Système en phase 1 (aucune route `/systeme`) : le bouton de la liste des comptes et la page sont retirés.
- Journal (14/12/2026) : bouton « Vérifier l'intégrité » branché sur `POST /audit/verification` (F-55 L, C17, DA-20) ; le résultat s'affiche en bandeau : journal intègre avec le nombre de lignes vérifiées, ou première ligne modifiée (empreinte) ou chaîne rompue (ligne supprimée ou insérée) en dehors de l'application. Le contrôle n'écrit rien : le critère 4 (aucune action d'écriture) reste satisfait.

## Recette du 28/12/2026 (points 10.1-a, 10.3-a)

- Un compte se crée avec au moins un profil (422 `erreurs.compte.profilRequis` sinon, message sous la rubrique Profils). Un compte sans profil en cours de validité ne se connecte pas : 403 `COMPTE_INACTIF` avec le message « Ce compte n'a aucun profil en cours de validité » (UC-09).
- L'onglet « Historique du compte » lit `GET /journal?compte=` : les lignes du compte et celles de ses affectations de profils (validation ou refus du Doyen, avec le profil et le motif).
