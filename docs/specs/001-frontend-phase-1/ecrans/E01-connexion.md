# Fiche É-01 — Connexion

| Rubrique | Valeur |
|---|---|
| Routes | `/connexion` (publique) ; `/mot-de-passe` (changement obligatoire) |
| Profils | Tous |
| Fonctions | F-52 (côté utilisateur) |
| Source | Dossier de conception 0.36, Livre 5, É-01 (pages 127 à 130) |
| Maquettes | `maquettes/E01-V01-connexion.png` (retenue), `maquettes/E01-V02-premiere-connexion.png` |
| Interface de programmation | `GET /etablissement/entete-public`, `POST /auth/connexion`, `POST /auth/mot-de-passe`, `GET /moi` |
| Tâches | T100 à T119 |

## 1. Objectif

Authentifier un utilisateur nominatif et l'envoyer vers son tableau de bord.

## 2. Interface `/connexion` (maquette V01, reproduite à l'identique)

Écran partagé en deux, sans le gabarit `AppShell`.

### 2.1 Panneau gauche (environ 45 % de la largeur)

Fond vert forêt #1A4A2E légèrement translucide posé sur une photographie de forêt (fichier de l'application, `apps/web/public/images/connexion-foret.webp`, aucun appel à Internet).

| Ordre | Élément | Contenu (français) | Source |
|---|---|---|---|
| 1 | Bloc d'identité en haut à gauche | Logo de la Faculté sur pastille blanche ronde (120 pixels de rendu maximal, ici réduit dans le bloc) ; à droite sur trois lignes : « RÉPUBLIQUE DU CAMEROUN » (petites capitales), « Université d'Ebolowa » (gras), « Paix – Travail – Patrie » (italique) ; à droite, un filet or fin terminé par deux points | Logo et textes lus depuis `GET /etablissement/entete-public` |
| 2 | Badge | « Année académique 2026-2027 » (contour or, texte blanc) | `anneeCourante` de la même route |
| 3 | Titre | « Faculté des Sciences Économiques et de Gestion » (36 pixels, blanc, gras) | `nomFaculte` |
| 4 | Phrase de présentation | « Plateforme de gestion académique, des examens, des délibérations et des éditions officielles. » | catalogue `connexion.presentation` |
| 5 | Encart translucide de trois rubriques | icône toque + « Scolarité & maquettes LMD » / « Suivi des inscriptions, autorisations à composer et parcours. » ; icône copie + « Examens & anonymat » / « Saisie des notes de TD, contrôle et levée d'anonymat. » ; icône balance + « Jurys & actes officiels » / « Procès-verbaux, relevés de notes et listes du jury prêts à imprimer. » | catalogue `connexion.rubriques.*` |
| 6 | Pied, filet fin au-dessus | à gauche « Service des Examens • FSEG », à droite « BP 755 Ebolowa » | boîte postale lue depuis `coordonneesEntete` |

### 2.2 Partie droite

Photographie de forêt plein cadre.

| Ordre | Élément | Contenu |
|---|---|---|
| 1 | Sélecteur en haut à droite | « FR \| EN », langue active soulignée |
| 2 | Carte de connexion centrée verticalement | Largeur 420 pixels ; fond blanc à environ 15 % d'opacité avec flou d'arrière-plan (`backdrop-filter: blur`) ; filet or #C9A227 ; rayon 8 pixels |
| 2.1 | Surtitre | « ESPACE SÉCURISÉ » (or, petites capitales) |
| 2.2 | Titre | « Connexion à votre compte » (blanc, 18 pixels, gras) |
| 2.3 | Sous-titre | « Accès réservé au personnel administratif et aux membres du jury. » |
| 2.4 | Champ | libellé « Identifiant », champ avec icône personne à droite, texte indicatif « m.ndongo » |
| 2.5 | Champ | libellé « Mot de passe » à gauche et lien « Mot de passe oublié ? » (or) à droite sur la même ligne ; champ masqué avec bouton œil afficher ou masquer à droite |
| 2.6 | Bouton | « Se connecter → » pleine largeur, fond vert forêt, contour or |
| 3 | Pied centré en bas | « Université d'Ebolowa – Faculté des Sciences Économiques et de Gestion » |

Contraste du texte de la carte : au moins 4,5 pour 1 (vérifié par axe-core et par un test qui mesure le contraste sur le rendu de référence).

### 2.3 Champs

| Champ | Clé de traduction | Type | Obligatoire | Validation dans le navigateur | Message |
|---|---|---|---|---|---|
| Identifiant | `connexion.identifiant` | texte, `autocomplete="username"`, sans majuscule automatique | Oui | non vide après suppression des espaces | « Saisissez votre identifiant. » |
| Mot de passe | `connexion.motDePasse` | mot de passe, `autocomplete="current-password"`, bouton afficher ou masquer (`aria-pressed`) | Oui | non vide | « Saisissez votre mot de passe. » |

### 2.4 Actions

| Action | Déclencheur | Appel | Succès | Échecs |
|---|---|---|---|---|
| Se connecter | bouton ou Entrée dans un champ | `POST /auth/connexion` `{ identifiant, motDePasse }` | Le serveur pose le cookie HttpOnly ; l'interface appelle `GET /moi` ; applique la langue du compte ; va vers `retour` (si présent et interne) sinon `/` ; si `doitChangerMotDePasse` → `/mot-de-passe` | 401 `IDENTIFIANTS_INVALIDES` → bandeau erreur « Identifiant ou mot de passe incorrect. » ; 423 `COMPTE_BLOQUE` (paramètre `jusqua`) → « Compte temporairement bloqué après plusieurs essais. Réessayez après hh:mm. » ; 403 `COMPTE_DESACTIVE` → « Ce compte est désactivé. Contactez l'administrateur. » |
| Mot de passe oublié ? | lien | aucun | Bandeau d'information dans la carte : « Adressez-vous à l'administrateur de l'application. » | — |
| Afficher ou masquer | bouton œil | aucun | Bascule le type du champ ; le libellé accessible change (« Afficher le mot de passe » ou « Masquer le mot de passe ») | — |
| Changer de langue | FR ou EN | aucun avant connexion (préférence gardée en mémoire de session) | Textes de l'écran dans la langue choisie | — |

Pendant l'appel : bouton désactivé avec anneau de chargement ; double clic sans second appel.

Après un échec : le champ mot de passe est vidé, le focus revient sur lui ; l'identifiant est conservé.

### 2.5 Messages de session

| Situation | Message | Où |
|---|---|---|
| Arrivée après expiration (401 ailleurs) | « Votre session a expiré. Reconnectez-vous. » | bandeau d'information en haut de la carte (`/connexion?motif=expiree`) |
| Arrivée après déconnexion volontaire | aucun | — |

## 3. Interface `/mot-de-passe` (maquette V02, reproduite à l'identique)

Fond `surface`, carte blanche centrée d'environ 400 pixels.

| Ordre | Élément | Contenu |
|---|---|---|
| 1 | En haut à droite | Sélecteur « FR \| EN » |
| 2 | Ligne de logos | logo de l'université à gauche, logo de l'application (pictogramme bleu) à droite, tous deux lus depuis l'établissement |
| 3 | Titre | « Choisissez votre mot de passe » (vert forêt, gras) |
| 4 | Sous-titre | « Pour votre première connexion, vous devez choisir un nouveau mot de passe. » ; après une réinitialisation : « Votre mot de passe a été réinitialisé : choisissez-en un nouveau. » |
| 5 | Champ | « Nouveau mot de passe », bouton œil |
| 6 | Champ | « Confirmation », bouton œil |
| 7 | Liste de contrôle (fond gris clair) | quatre lignes avec pastille verte cochée quand la règle est remplie, grise sinon : « Au moins 10 caractères », « Au moins une lettre », « Au moins un chiffre », « Les deux saisies identiques » |
| 8 | Bouton | « Enregistrer » pleine largeur, vert forêt, désactivé tant qu'une règle n'est pas remplie |
| 9 | Pied | filet puis « Université d'Ebolowa – Faculté des Sciences Économiques et de Gestion » |

| Action | Appel | Succès | Échec |
|---|---|---|---|
| Enregistrer | `POST /auth/mot-de-passe` `{ nouveauMotDePasse, confirmation }` | `GET /moi` rafraîchi, puis `/` | 422 `MOT_DE_PASSE_FAIBLE` ou `MOT_DE_PASSE_IDENTIQUE` : message du serveur sous le champ |

Garde : tant que `moi.doitChangerMotDePasse` vaut vrai, toute route sauf `/mot-de-passe` et la déconnexion redirige vers `/mot-de-passe`.

## 4. Double authentification

Hors phase 1 (question Q75 ouverte). La route `/connexion/code` est réservée ; rien n'est construit.

## 5. Sécurité dans le navigateur

- Le mot de passe n'est jamais stocké (ni `localStorage`, ni `sessionStorage`, ni adresse, ni journal de la console).
- Le paramètre `retour` n'est suivi que s'il commence par `/` et pas par `//` (protection contre la redirection ouverte).
- Aucune donnée de l'utilisateur n'est conservée dans le navigateur après « Se déconnecter » : le cache TanStack Query est vidé.

## 6. Critères d'acceptation et tests

| Identifiant | Critère (dossier) | Ce que l'interface doit montrer | Niveau | Titre du test |
|---|---|---|---|---|
| CA-E01-01 | Identifiants valides → tableau de bord | Arrivée sur `/`, titre « Tableau de bord » | Fonctionnel `@fumee @phase1` | « É-01 critère 1 — connexion réussie » |
| CA-E01-02 | Mauvais mot de passe → message générique | « Identifiant ou mot de passe incorrect. », champ mot de passe vidé | Unitaire + fonctionnel | « É-01 critère 2 — message générique » |
| CA-E01-03 | 5e échec → blocage 15 minutes | Message avec l'heure de fin au format de la langue | Unitaire | « É-01 critère 3 — compte bloqué » |
| CA-E01-04 | Première connexion → changement imposé | Toute adresse renvoie vers `/mot-de-passe` | Fonctionnel | « É-01 critère 4 — changement imposé » |
| CA-E01-05 | Mot de passe jamais renvoyé ni journalisé | Aucun stockage, aucune adresse, aucune trace console | Unitaire | « É-01 critère 5 — mot de passe non conservé » |
| CA-E01-06 | FR \| EN avant connexion ; langue du compte après | Bascule visible ; après connexion, langue de `moi.langue` | Fonctionnel | « É-01 critère 6 — langue » |
| CA-E01-07 | Conformité à V01 | Ordre et textes de la section 2 ; capture de référence | Fonctionnel (comparaison visuelle) | « É-01 critère 7 — conformité maquette V01 » |
| CA-E01-08 | Conformité à V02 | Liste de contrôle des quatre règles, bouton inactif tant qu'une règle manque | Unitaire | « É-01 critère 8 — règles du mot de passe » |
| CA-E01-09 | Contraste | axe-core sans erreur de contraste sur `/connexion` | Fonctionnel | « É-01 critère 9 — contraste de la carte » |
| CA-E01-10 | Redirection sûre | `?retour=//site.externe` ignoré | Unitaire | « É-01 critère 10 — retour interne seulement » |

## 7. Clés de traduction à créer

`connexion.surtitre`, `connexion.titre`, `connexion.sousTitre`, `connexion.identifiant`, `connexion.motDePasse`, `connexion.motDePasseOublie`, `connexion.motDePasseOublieAide`, `connexion.seConnecter`, `connexion.afficherMotDePasse`, `connexion.masquerMotDePasse`, `connexion.presentation`, `connexion.rubriques.scolarite.titre`, `connexion.rubriques.scolarite.texte`, `connexion.rubriques.examens.titre`, `connexion.rubriques.examens.texte`, `connexion.rubriques.jurys.titre`, `connexion.rubriques.jurys.texte`, `connexion.piedService`, `connexion.anneeAcademique`, `motDePasse.titre`, `motDePasse.sousTitrePremiere`, `motDePasse.sousTitreReinitialisation`, `motDePasse.nouveau`, `motDePasse.confirmation`, `motDePasse.regle.longueur`, `motDePasse.regle.lettre`, `motDePasse.regle.chiffre`, `motDePasse.regle.identiques`, `motDePasse.enregistrer`, `erreurs.IDENTIFIANTS_INVALIDES`, `erreurs.COMPTE_BLOQUE`, `erreurs.COMPTE_DESACTIVE`, `erreurs.SESSION_EXPIREE`, `erreurs.MOT_DE_PASSE_FAIBLE`, `erreurs.MOT_DE_PASSE_IDENTIQUE`.
