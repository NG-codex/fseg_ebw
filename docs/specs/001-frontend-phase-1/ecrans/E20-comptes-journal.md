# Fiche É-20 — Comptes, profils et journal

| Rubrique | Valeur |
|---|---|
| Routes | `/administration/comptes` (fenêtres `?nouveau=1`, `?detail=<id>`, `?modifier=<id>`, panneau `?profils=<id>`) ; `/administration/journal` ; `/administration/systeme` |
| Profils et droits | Administrateur système (Écriture) ; responsable de la faculté (Validation des profils sensibles, Lecture du journal) ; responsable des examens (Lecture du journal des examens) |
| Fonctions | F-52, F-53, F-55, F-56 |
| Règles | RG-46 (cycle de vie du compte) ; matrice de compatibilité des profils (`habilitations.yaml`) |
| Source | Dossier de conception 0.36, Livre 5, É-20 (pages 175 à 181) |
| Maquettes | `maquettes/E20-V37-comptes.png`, `maquettes/E20-V38-journal.png`, `maquettes/E20-V47-fenetre-compte.png`, `maquettes/E20-V52-detail-compte.png` |
| Tâches | T525 à T564 |

## 1. Comptes — liste (maquette V37)

| Ordre | Élément | Détail exact |
|---|---|---|
| 1 | Fil d'Ariane | « Accueil / Paramétrage / Comptes » (rubrique Administration) |
| 2 | Titre et bouton | « Comptes » ; à droite « Nouveau compte » (plein, icône personne +) |
| 3 | Carte « Comptes utilisateurs » (gauche, environ 60 %) | en-tête : titre + « 6 comptes · 4 actifs » ; filtres en pastilles « Statut : Tous \| Actifs \| Désactivés \| Bloqués \| Supprimés » (les supprimés n'apparaissent qu'avec leur pastille) ; filtres de la fiche en ligne repliable : profil, « sans connexion depuis 90 jours » |
| 4 | Tableau | colonnes : Identifiant (vert), Nom, Profils (badges : « Opérateur de saisie » vert contour, « Administrateur », « Enseignant », « Président jury » or (en attente de validation), « Scolarité »), Périmètre (« L1–L2 · SEG », « Tous niveaux », « L1 · MAE1406 »), Dernier accès (« 03/12 09:14 »), État (badge « Actif » vert, « Désactivé » gris, « Bloqué jusqu'à 10:45 » or) |
| 5 | Panneau « Affecter un profil » (droite, environ 40 %) | ouvert au clic d'une ligne ; voir 1.1 |

Libellés des profils : ceux du serveur (`GET /habilitations`), jamais écrits dans le code.

### 1.1 Panneau « Affecter un profil » (V37)

| Ordre | Élément | Détail exact |
|---|---|---|
| 1 | Titre | « Affecter un profil » ; dessous « j.tamo · TAMO Jean-Claude » ; badge d'état « Actif » |
| 2 | Liste « Profils attribués » | une ligne par profil avec pastille ronde : cochée verte (attribué), vide (non attribué) ; ligne en conflit encadrée rouge |
| 3 | Bandeau d'incompatibilité | « ⊘ Cet utilisateur est opérateur de saisie : il ne peut pas être aussi responsable des examens. » |
| 4 | Périmètre | « Niveaux » (liste multiple, « L1–L2 SEG »), « Matières » (liste multiple, « MAE1406, ECO2401 ») |
| 5 | Bouton | « Enregistrer les profils » (désactivé tant qu'un conflit existe) |
| 6 | Pied | « Réinitialiser le mot de passe » (contour, icône) ; « Bloquer » (contour rouge) |

Même remarque que pour É-19 : la fiche parle de fenêtres, la maquette montre un panneau. Choix : panneau, comme la maquette (question QW-06).

## 2. Fenêtre « Nouveau compte » / « Modifier le compte » (maquette V47, `FenetreFormulaire` lg)

| Ordre | Élément | Détail exact |
|---|---|---|
| 1 | Titre | « Nouveau compte » + badge « Réservé à l'administrateur » ; en modification « Modifier le compte jc.mbarga » |
| 2 | Bloc « Identité » | à droite indicateur « ✓ Compte actif » ; « Identifiant * » (« a.ngono » ; aide sous le champ en cas de doublon « Cet identifiant existe déjà. ») ; « Nom complet * » ; « Courriel » ; « Téléphone » ; « Langue de l'interface » (FR, EN) ; ligne « ⇔ Associer à un enseignant : » + recherche « Rechercher dans la liste des enseignants (pour le profil Enseignant)… » |
| 3 | Bloc « Profils » | à droite « Dates de validité et périmètre facultatif » ; une carte par profil (ordre du serveur) |
| 4 | Bloc « Mot de passe » | « Un mot de passe provisoire sera généré et affiché une seule fois ; l'utilisateur le changera à sa première connexion. » ; en modification bouton « Réinitialiser le mot de passe » |
| 5 | Pied | « Annuler » ; « Créer le compte » (plein, icône personne +) ou « Enregistrer » |

Carte de profil :

| État | Rendu |
|---|---|
| Choisi, sans condition | fond vert très pâle, coche ; titre (« Gestionnaire de scolarité ») ; description grise (« Gère les dossiers de préinscription, les inscriptions administratives, les reçus de paiement et les fiches étudiants. ») ; champs « Valide du », « Au », « Périmètre (niveaux, spécialités, matières) » (« Tous niveaux · Toutes spécialités ») |
| Choisi, sous condition | fond or pâle, bordure or ; badges « Sera validé par le Doyen » et « Sous condition » ; mêmes champs ; champ obligatoire « Motif de la dérogation * » |
| Non choisi | cercle vide, titre, badge éventuel « Sera validé par le Doyen » (responsable des examens, secrétaire du jury), description |
| Incompatible | grisé, non cochable ; pastille « ⓘ Incompatible avec Opérateur de saisie des notes : la même personne verrait le matricule et la note » |

Descriptions des profils (catalogue, d'après V47) : Gestionnaire de scolarité « Gère les dossiers de préinscription, les inscriptions administratives, les reçus de paiement et les fiches étudiants. » ; Secrétaire du jury « Prépare les procès-verbaux de délibération, les listes du jury et les relevés de notes. » ; Responsable des examens « Supervise les sessions d'examens, le contrôle de l'anonymat et la publication des résultats. » ; Opérateur de saisie des en-têtes « Opérateur de saisie des en-têtes – relie numéro d'anonymat et matricule ; ne voit jamais les notes d'examen. » ; Opérateur de saisie des notes « Saisit les notes d'examen par numéro d'anonymat sans jamais accéder à l'identité des étudiants. ». Les descriptions viennent du serveur avec les profils ; le catalogue sert de repli.

| Champ | Validation | Message |
|---|---|---|
| Identifiant | 3 à 30 caractères, minuscules, chiffres, point ; unique ; jamais réutilisé | « Cet identifiant existe déjà. » ; 409 `IDENTIFIANT_DEJA_UTILISE` |
| Nom complet | obligatoire | — |
| Courriel | adresse valide ou vide | — |
| Téléphone | format +237 | — |
| Dates de validité | « Au » après « Valide du » | « La fin de validité doit suivre le début. » |
| Motif de la dérogation | obligatoire pour un cumul sous condition, 10 caractères au moins | « Le motif de la dérogation est obligatoire. » |

Après « Créer le compte » : fenêtre md « Mot de passe provisoire » affichée une seule fois : identifiant, mot de passe provisoire en grande police, bouton « Copier », bouton « Imprimer la fiche de remise » (impression navigateur d'une fiche : nom, identifiant, mot de passe provisoire, consigne de changement), bouton « J'ai remis le mot de passe » qui ferme définitivement (la valeur n'est conservée nulle part).

## 3. Fenêtre de détail d'un compte (maquette V52, `FenetreDetail` lg)

| Ordre | Élément | Détail exact |
|---|---|---|
| 1 | Titre | « Compte jc.mbarga » + badge d'état (« Actif », « Désactivé », « Bloqué jusqu'à 10:45 », « Supprimé ») |
| 2 | Onglets | « Informations et profils », « Historique du compte » |
| 3 | Carte « IDENTITÉ » | Identifiant, Nom, Courriel, Téléphone, Langue, Enseignant associé |
| 4 | Carte « CONNEXION ET SÉCURITÉ » | Dernière connexion ; Double authentification (« Activée » / « Non activée », phase ultérieure) |
| 5 | Carte « PROFILS, VALIDITÉ ET PÉRIMÈTRE » | une ligne par profil : « Opérateur de saisie des en-têtes — Du 01/10/2026 au 30/09/2027 · Périmètre : L1–L2 · SEG » |
| 6 | Carte « HISTORIQUE DU COMPTE » | Date, Événement (« Réinitialisation du mot de passe », « Réactivation du compte », « Désactivation temporaire », « Validation du Doyen », « Attribution / retrait de profils », « Création du compte »), Auteur, Motif |
| 7 | Pied selon l'état | voir tableau |

| État | Boutons à gauche | Boutons à droite |
|---|---|---|
| Actif | « Modifier », « Réinitialiser le mot de passe », « Débloquer » (or, seulement si bloqué) | « Désactiver » (contour), « Supprimer » (plein rouge) |
| Désactivé | — | « Activer » (plein vert), « Modifier », « Supprimer » |
| Supprimé | consultation seulement | — |
| Propre compte ou dernier administrateur actif | — | « Désactiver » et « Supprimer » grisés avec l'infobulle « Impossible sur votre propre compte. » ou « Impossible sur le dernier administrateur actif. » |

### 3.1 Confirmation de suppression (V52, bas)

`ConfirmationSensible` « Supprimer le compte jc.mbarga » : encart rouge « Ce compte a déjà servi (412 opérations au journal) : il sera marqué supprimé, sans retour possible. Son nom reste visible dans le journal et sur les documents qu'il a signés ; son courriel et son téléphone seront effacés. » (variante si jamais utilisé : « Ce compte n'a jamais servi : il sera effacé définitivement. ») ; « Motif * » ; « Ressaisissez l'identifiant pour confirmer * » ; pied « Annuler », « Supprimer définitivement » (rouge, actif seulement si l'identifiant ressaisi est exact et le motif rempli).

Désactiver et Activer : `ConfirmationSensible` avec motif obligatoire.

## 4. Actions et appels

| Action | Droit | Appel | Invalide |
|---|---|---|---|
| Créer | F-52 E | `POST /utilisateurs` → `{ compte, motDePasseProvisoire }` | `['utilisateurs']` |
| Modifier | F-52 E | `PATCH /utilisateurs/{id}` | `['utilisateurs']`, `['utilisateurs', id]` |
| Désactiver | F-52 E | `POST /utilisateurs/{id}/desactiver` `{ motif }` | idem |
| Activer | F-52 E | `POST /utilisateurs/{id}/activer` `{ motif }` | idem |
| Supprimer | F-52 E | `DELETE /utilisateurs/{id}` `{ motif, identifiantConfirme }` (route proposée, voir `contrats-api.md`) | idem |
| Réinitialiser le mot de passe | F-52 E | `POST /utilisateurs/{id}/mot-de-passe` → `{ motDePasseProvisoire }` | idem |
| Débloquer | F-52 E | `POST /utilisateurs/{id}/debloquer` | idem |
| Affecter, retirer un profil | F-53 E | `POST /utilisateurs/{id}/affectations` `{ profils: [{ code, du, au, perimetre, motifDerogation }] }` | idem |
| Valider un profil sensible | F-53 V (responsable de la faculté) | `POST /affectations-profils/{id}/valider` | idem, `['tableau-de-bord']` |

## 5. Journal (maquette V38) — `/administration/journal`

| Ordre | Élément | Détail exact |
|---|---|---|
| 1 | Fil d'Ariane et titre | « Accueil / Paramétrage / Journal » ; « Journal » ; à droite « Exporter » (plein, icône téléchargement ; Excel) |
| 2 | Carte de filtres | « Période » (plage de dates, « 01/02/2027 – 20/02/2027 »), « Utilisateur » (« Tous les utilisateurs »), « Type d'action » (« Toutes les actions »), « Objet » (texte « Matricule, reçu, matière… ») |
| 3 | Carte | en-tête « 🔒 Journal des opérations (lecture seule) » ; à droite « 7 entrées affichées » |
| 4 | Tableau | Date et heure, Utilisateur (vert), Action (badge coloré selon la famille : or « Note d'examen corrigée », rouge « Reçu annulé », vert « Matricule attribué », « Anonymat levé », « En-tête rattaché », rouge « Compte bloqué »), Objet, Ancienne valeur, Nouvelle valeur (rouge pour « Annulé », « Bloqué »), Motif |

Colonne « Adresse IP » de la fiche : dernière colonne, masquée par défaut, activable par le menu des colonnes. Filtre « Identifiant » de la fiche : champ « Objet » ci-dessus.

Responsable des examens : le serveur ne renvoie que les actions sur les sessions, épreuves, copies, notes, décisions et requêtes ; le filtre « Type d'action » ne propose que celles-ci.

Aucune action de modification ni de suppression (critère 4). Route `GET /journal?du=&au=&utilisateur=&action=&objet=&page=`.

## 6. Système — `/administration/systeme` (administrateur, non dessiné)

Carte « Sauvegarde » : dernière sauvegarde (date, taille, statut « Réussie » vert ou « Échouée » rouge) ; bouton « Sauvegarde manuelle maintenant » (`POST /sauvegardes`, tâche différée, barre d'avancement). Carte « Serveur » : espace disque libre (barre et pourcentage), version de l'application (`GET /sante`). Mention : « La restauration se fait en ligne de commande selon la procédure d'exploitation. ».

## 7. Critères d'acceptation et tests

| Identifiant | Critère | Niveau | Titre du test |
|---|---|---|---|
| CA-E20-01 | Opérateur de saisie des notes incompatible avec opérateur de saisie des en-têtes et avec responsable des examens : case grisée et message | Unitaire | « É-20 critère 1 — incompatibilités » |
| CA-E20-02 | Cumul gestionnaire de scolarité et responsable des examens : motif obligatoire | Unitaire | « É-20 critère 2 — cumul sous condition » |
| CA-E20-03 | L'administrateur n'a aucune entrée de menu vers les écrans de notes ; adresse → « Accès refusé » | Unitaire + fonctionnel | « É-20 critère 3 — administrateur sans notes » |
| CA-E20-04 | Journal sans action d'écriture | Unitaire | « É-20 critère 4 — journal en lecture » |
| CA-E20-05 | Profil fictif ajouté à la réponse de `GET /habilitations` : il apparaît dans la liste sans changer le code | Unitaire | « É-20 critère 5 — profils pilotés par le serveur » |
| CA-E20-06 | Désactiver : motif obligatoire, état mis à jour | Unitaire | « É-20 critère 6 — désactivation » |
| CA-E20-07 | Suppression : texte selon le compte (jamais servi ou déjà servi) ; bouton actif seulement après ressaisie exacte de l'identifiant | Unitaire | « É-20 critère 7 — suppression » |
| CA-E20-08 | Propre compte et dernier administrateur actif : boutons grisés avec raison | Unitaire | « É-20 critère 8 — garde-fous » |
| CA-E20-09 | Mot de passe provisoire affiché une seule fois ; absent de tout stockage | Unitaire | « É-20 critère 9 — mot de passe provisoire » |
| CA-E20-10 | Conformité à V37, V38, V47, V52 | Fonctionnel (comparaison visuelle) | « É-20 critère 10 — maquettes V37 V38 V47 V52 » |
| CA-E20-11 | Création de compte de bout en bout puis première connexion avec changement imposé | Fonctionnel `@fumee @phase1` | « É-20 critère 11 — création et première connexion » |
