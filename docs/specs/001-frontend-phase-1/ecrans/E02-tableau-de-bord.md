# Fiche É-02 — Tableau de bord

| Rubrique | Valeur |
|---|---|
| Route | `/` |
| Profils | Tous ; contenu selon les profils cumulés |
| Fonctions | Lecture agrégée ; « Lancer le calcul » relève de F-27 |
| Source | Dossier de conception 0.36, Livre 5, É-02 (pages 130 à 133) |
| Maquettes | `maquettes/E02-V03-tableau-de-bord.png` (français), `maquettes/E02-V41-tableau-de-bord-anglais.png` (anglais) |
| Interface de programmation | `GET /tableau-de-bord?annee=` (route proposée, voir `contrats-api.md`), `GET /sessions?annee=` |
| Tâches | T120 à T134 |

## 1. Objectif

Montrer d'abord ce qui attend une action de l'utilisateur.

## 2. Interface (maquettes V03 et V41)

Gabarit commun (fiche CC). Zone principale, de haut en bas :

| Ordre | Élément | Détail exact |
|---|---|---|
| 1 | Fil d'Ariane | « Accueil / Tableau de bord » (anglais « Home / Dashboard ») |
| 2 | Ligne de titre | À gauche, `h1` « Tableau de bord ». À droite, texte secondaire : en français « Bonjour **M. Ndongo** – Responsable des examens » (nom en gras, profils séparés par « · ») ; en anglais, la maquette V41 montre à la place une ligne d'indicateurs « 1,248 students · Latest course average: **11.50** (Analyse économique I) » |
| 3 | Sous-titre | « À faire » (« To do »), 18 pixels, gras |
| 4 | Rangée de cartes « À faire » | Jusqu'à 4 cartes par ligne, largeur égale, retour à la ligne au-delà. Chaque carte : grand nombre (36 pixels, vert forêt, chiffres tabulaires), libellé dessous (« épreuves à contrôler »), filet, lien « Ouvrir → » (« Open → »). Toute la carte est cliquable |
| 5 | En-tête de section | À gauche « Sessions 2026-2027 » (18 pixels, gras). À droite trois boutons : « Imprimer » (icône imprimante, contour), « Exporter Excel » (icône téléchargement, contour), « Lancer le calcul » (plein vert forêt, seulement pour un profil qui a F-27 E) |
| 6 | Tableau des sessions | Colonnes : Semestre (gras), Type (« Session normale », « Rattrapage »), État (`BadgeEtatSession`), Progression (barre vert forêt de 80 pixels + pourcentage), Action (bouton contour « Consulter » si la session est publiée ou verrouillée, « Ouvrir » sinon), aligné à droite |

Arrangement de la ligne de titre retenu pour les deux langues (pour rester fidèle aux deux maquettes) : à droite du titre, le message d'accueil ; sous le message, pour le gestionnaire de scolarité et le responsable des examens, la ligne d'indicateurs (« 1 248 étudiants · Dernière moyenne de matière : 11,50 (Analyse économique I) »). Question QW-02 ci-dessous.

## 3. Cartes « À faire » de la phase 1

Chaque carte vient de la réponse du serveur : `{ code, nombre, lien, filtres }`. L'interface n'en calcule aucune. Une carte à 0 n'est pas affichée.

| Code de carte | Profil | Libellé français (singulier / pluriel) | Libellé anglais | Lien et filtres |
|---|---|---|---|---|
| `IMPORTS_A_VALIDER` | Gestionnaire de scolarité | « import à valider » / « imports à valider » | « Import to validate » / « Imports to validate » | `/imports?statut=ANALYSE&auteur=moi` |
| `ETUDIANTS_SECOURS` | Gestionnaire de scolarité | « étudiant de secours non confirmé » / « étudiants de secours non confirmés » | « Emergency student not confirmed » / … | `/etudiants?secours=non-confirme` |
| `EPREUVES_SANS_ENTETE` | Opérateur de saisie des en-têtes | « épreuve avec des étudiants sans en-tête » / « épreuves avec des étudiants sans en-tête » | « Paper with students lacking a header » / … | `/sessions/:id/epreuves/:id/anonymats` (la plus ancienne) ou liste |
| `NOTES_TD_MANQUANTES` | Opérateur de saisie des en-têtes | « matière : notes de TD manquantes » / « matières : notes de TD manquantes » | « Course: tutorial marks missing » / … | `/evaluations/td?manquantes=1` |
| `COPIES_SANS_NOTE` | Opérateur de saisie des notes | « copie sans note » / « copies sans note » | « Copy without marks » / « Copies without marks » | `/sessions/:id/epreuves/:id/notes?sansNote=1` |
| `EPREUVES_A_CONTROLER` | Responsable des examens | « épreuve à contrôler » / « épreuves à contrôler » | « Paper to check » / … | `/sessions/:id/controle` |
| `NOTES_TD_A_VALIDER` | Responsable des examens | « matière : notes de TD à valider » / « matières : notes de TD à valider » | « Course: tutorial marks to validate » / … | `/evaluations/td?aValider=1` |
| `SESSIONS_PRETES_CALCUL` | Responsable des examens | « session prête pour le calcul » / « sessions prêtes pour le calcul » | « Session ready for calculation » / … | `/sessions/:id` |
| `VALIDATIONS_EN_ATTENTE` | Responsable de la faculté | « validation en attente » / « validations en attente » (détail en infobulle : règles, en-tête, affectations, profils, moratoires, année) | « Pending approval » / … | écran concerné ; plusieurs types → liste dans une fenêtre md |
| `SAUVEGARDE` | Administrateur système | carte d'état : « Dernière sauvegarde : 10/12/2026 02:00 · 1,2 Go · Réussie » et « Espace disque libre : 63 % » | — | `/administration/systeme` |

Cartes des phases suivantes (requêtes, dossiers de préinscription, programmes, sessions en procès-verbal provisoire) : le serveur ne les renvoie pas en phase 1 ; l'interface affiche toute carte reçue avec un code inconnu sous la forme générique « nombre + libellé fourni par le serveur », pour ne pas exiger de nouvelle version de l'interface.

Les maquettes montrent « requêtes à traiter » et « Imports to validate » pour illustrer : les cartes réelles dépendent du profil.

## 4. États

| État | Rendu |
|---|---|
| Chargement | quatre cartes squelettes et trois lignes squelettes |
| Aucune carte | carte unique `EtatVide` : « Rien en attente pour vous. » |
| Aucune session | ligne vide du tableau : « Aucune session ouverte pour 2026-2027. » ; pour le responsable des examens, bouton « Ouvrir une session » (`/sessions?nouveau=1`) si F-27 E |
| Erreur | bandeau erreur et bouton « Réessayer » ; les cartes déjà reçues restent |

## 5. Actions

| Action | Profil | Condition | Effet | Invalide |
|---|---|---|---|---|
| Cliquer une carte | tous | — | navigation vers le lien avec les filtres | — |
| Imprimer | tous | — | impression du tableau des sessions (feuille de style d'impression, noir sur blanc) | — |
| Exporter Excel | droit F-44 | — | fichier « sessions-2026-2027.xlsx » généré dans le navigateur à partir des lignes affichées | — |
| Lancer le calcul | droit F-27 E | au moins une session à l'état Anonymat levé ou Calculée | fenêtre md « Choisir la session à calculer » listant ces sessions, puis navigation vers `/sessions/:id?calculer=1` | — |
| Ouvrir / Consulter | tous | — | `/sessions/:id` | — |

## 6. Données

| Clé de cache | Route | Rafraîchissement |
|---|---|---|
| `['tableau-de-bord', anneeId]` | `GET /tableau-de-bord?annee=` | à l'arrivée sur la page et toutes les 60 secondes tant que la page est visible |
| `['sessions', anneeId]` | `GET /sessions?annee=` | à l'arrivée ; invalidé par toute transition de session |

Le pourcentage de progression vient du serveur (`progression`, entier de 0 à 100).

## 7. Critères d'acceptation et tests

| Identifiant | Critère | Niveau | Titre du test |
|---|---|---|---|
| CA-E02-01 | Un utilisateur ne voit que les cartes de ses profils | Unitaire (rendu de la réponse) + fonctionnel par profil | « É-02 critère 1 — cartes du profil » |
| CA-E02-02 | Chaque compteur est celui du serveur | Unitaire | « É-02 critère 2 — compteurs du serveur » |
| CA-E02-03 | Carte à 0 non affichée ; sans carte « Rien en attente pour vous. » | Unitaire | « É-02 critère 3 — carte vide » |
| CA-E02-04 | Chargement inférieur à 2 secondes sur le jeu de démonstration | Fonctionnel | « É-02 critère 4 — temps de chargement » |
| CA-E02-05 | Conformité aux maquettes V03 et V41 (ordre, libellés français et anglais, boutons de section) | Fonctionnel (comparaison visuelle) | « É-02 critère 5 — maquettes V03 et V41 » |
| CA-E02-06 | « Lancer le calcul » absent sans F-27 E | Unitaire | « É-02 critère 6 — bouton de calcul selon le droit » |
| CA-E02-07 | Une carte d'un code inconnu s'affiche sous forme générique | Unitaire | « É-02 critère 7 — carte inconnue » |

## 8. Questions ouvertes

| Identifiant | Question | Hypothèse |
|---|---|---|
| QW-02 | Les maquettes française et anglaise diffèrent à droite du titre (accueil ou indicateurs). Faut-il les deux ? | Les deux : accueil, puis indicateurs dessous pour le gestionnaire de scolarité et le responsable des examens |
| QW-03 | « Lancer le calcul » depuis le tableau de bord : la fiche ne le décrit pas, la maquette le montre | Bouton présent pour F-27 E, qui mène à É-13 |
