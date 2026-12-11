# Écrans — cadre commun

Toutes les fiches `E-xx` suivent ce cadre. Lire ce fichier avant toute fiche.

## Mise en page globale (AppShell Mantine)

- **Menu latéral gauche** (240 px, vert forêt #1A4A2E, texte #DCE8E0, rubrique active sur #25633E avec un filet or #C9A227) : entrées filtrées selon les profils de l'utilisateur ; une entrée n'apparaît que si l'utilisateur a au moins un droit sur une fonction de l'écran.
- **En-tête** (64 px) : nom de l'application, année académique courante (sélecteur si plusieurs), sélecteur de langue **FR | EN** (bascule immédiate, sans rechargement ni perte de saisie, mémorisée dans le compte), nom de l'utilisateur et ses profils, bouton « Se déconnecter ».
- **Zone principale** : titre de l'écran (h1), fil d'Ariane, puis contenu. Largeur minimale supportée : 1366 × 768.

## Identité visuelle

**Logo** : logo de la FSEG (médaillon de l'Université d'Ebolowa et de la faculté, pictogramme « FSEG », couronne de lauriers, devise « Inovare Futurum Facere »), fichier `docs/conception/modele/logo-fseg.png` (PNG à fond transparent). Dans l'application, le logo n'est jamais intégré au code : il est chargé dans les paramètres de l'établissement (É-21, `logoCentreChemin`) et lu depuis la version en vigueur. Sur le vert forêt (menu latéral, écran de connexion), il est posé sur une pastille blanche ronde, car ses lauriers verts et ses lettres grises se lisent mal sur fond foncé ; taille minimale 32 px dans le menu replié, 64 px dans le menu déplié, 120 px sur l'écran de connexion et en-tête des documents à 2,5 cm de large. Les couleurs de l'interface restent celles du tableau ci-dessous : le vert des lauriers et l'or de la flèche s'accordent avec le vert forêt et l'or de la charte, sans servir de couleurs d'interface.

La charte de l'application est celle du **système de design retenu dans Stitch** (`docs/maquettes/stitch/design-system-stitch.md`), qui reprend la palette du portail officiel de l'Université d'Ebolowa. Elle remplace la première charte, tirée des seules couleurs du logo (version 0.5 du dossier). Les jetons ci-dessous sont la référence du thème Mantine (`apps/web/src/theme.ts`) ; aucune couleur n'est écrite en dur dans un composant.

| Jeton | Valeur | Usage |
| --- | --- | --- |
| `primary` | #1A4A2E (survol #143B24) | Menu latéral, boutons principaux, titres, état « validé » |
| `primary-container` | #E9F2EC (texte #1A4A2E) | Fonds de succès et d'information, ligne sélectionnée |
| `nav-active-bg` | #25633E (texte #FFFFFF) | Rubrique active du menu |
| `nav-text` | #DCE8E0 | Texte du menu latéral |
| `gold-accent` | #C9A227 | Filets d'accentuation fins, onglet actif, icônes clés, valeur déduite automatiquement ; jamais pour du texte courant |
| `warning-bg` / texte / bordure | #FBF6E6 / #6E560B / #C9A227 | Avertissements, « À confirmer » |
| `danger` | #A33A2B (fond #FBECE9, texte #7D281C) | Erreurs et actions irréversibles, toujours avec un libellé |
| `surface` | #F7F7F7 ; cartes #FFFFFF | Fond des pages ; cartes |
| `on-surface` | #1A1A1A ; secondaire #595959 | Texte |
| `border-hairline` | #E0E2E0 ; lignes de tableau #EDEDEC | Bordures de 1 px ; aucune ombre portée ni dégradé |
| Police | Public Sans (36, 24, 18, 16, 14, 13 et 12 px ; chiffres tabulaires dans les tableaux) | Toute l'interface |
| Formes | rayon 8 px (cartes, champs, boutons) ; 6 px (badges) ; grille de 8 px | |

Les **documents imprimés** (PV, relevés, listes) restent en noir sur blanc : la charte ne s'applique qu'aux écrans.

## Composants partagés (`apps/web/src/components`)

| Composant | Rôle |
| --- | --- |
| `BadgeEtatSession` | Affiche l'état de session en texte + couleur (ex. « Saisie », « Publiée ») ; jamais la couleur seule |
| `BandeauContexte` | Ligne sous le titre : année, semestre, session, formation, matière selon l'écran |
| `GrilleSaisie` | Grille TanStack Table éditable : Entrée = ligne suivante, Tab = colonne suivante, validation à la frappe, cellule en erreur encadrée + message sous la grille, enregistrement automatique 800 ms après la dernière frappe avec indicateur « Enregistré à hh:mm » / « Enregistrement… » / « Erreur — réessayer » |
| `FenetreDetail` | **Fenêtre modale de consultation d'un élément** (règle 9) : valeurs en lecture, onglets si besoin, actions permises dans le pied ; bascule en mode formulaire sur « Modifier » |
| `FenetreFormulaire` | **Fenêtre modale de création ou de modification** (Mantine `Modal`, voir la règle 9) : titre (« Nouvel enseignant », « Modifier l'enseignant NGONO Paul »), formulaire, erreurs sous chaque champ, pied « Annuler » / bouton principal ; taille `md` (560 px), `lg` (800 px) ou plein écran selon la longueur du formulaire |
| `ConfirmationSensible` | Modale pour les actions irréversibles ou sensibles : rappel des conséquences, saisie du motif si exigé, case « J'ai compris », bouton rouge |
| `ChampMotif` | Zone de texte obligatoire (10 caractères min.) pour toute correction d'une valeur existante |
| `ActionDesactivee` | Bouton désactivé avec infobulle expliquant pourquoi (état de session, droit manquant) |
| `TableauListe` | Liste paginée (50 par page), tri, filtres, export Excel si droit F-44 |
| `AssistantImport` | Assistant 3 étapes réutilisé par E-03, E-05, E-09 |

**Maquettes des composants communs**

![Maquette V00 — menu latéral commun : rubriques et sous-rubriques de tous les écrans](../conception/images/divers/V00-menu-lateral.png)

![Maquette V45 — sélecteur de contexte en tête des écrans de travail (année, cycle, niveau, spécialité, semestre, session)](../conception/images/divers/V45-selecteur-contexte.png)

![Maquette V39 — confirmation d'une action sensible (saisie du mot PUBLIER)](../conception/images/divers/V39-confirmation-action-sensible.png)

![Maquette V40 — bandeaux d'état, accès refusé, état vide, indicateurs de chargement](../conception/images/divers/V40-messages-et-etats.png)

## Règles d'interface

1. Toute action dont l'état de session ne permet pas l'exécution est affichée désactivée avec sa raison, jamais cachée (sauf absence totale de droit : cachée).
2. Messages d'erreur dans la langue de l'utilisateur (français ou anglais), phrase complète, sans jargon (« Ce numéro de reçu est déjà enregistré pour la banque Afriland First Bank, le 12/10/2026. »).
3. Notifications : succès en vert (3 s), erreur en rouge (persistante jusqu'à fermeture).
4. Nombres au format de la langue : en français virgule décimale et espace pour les milliers (25 000 FCFA ; 11,50) ; en anglais point décimal et virgule pour les milliers (25,000 FCFA ; 11.50). La saisie accepte la virgule et le point dans les deux langues.
5. Dates au format JJ/MM/AAAA.
6. Toute liste vide affiche un message explicatif et, si possible, l'action pour la remplir.
7. Conflit de version (409 `VERSION_PERIMEE`) : message « Cette donnée a été modifiée par un autre utilisateur. Rechargez pour voir la version actuelle. » + bouton « Recharger ».
8. Bilinguisme : tous les libellés, boutons, infobulles, messages et listes de valeurs existent en français et en anglais. Les intitulés d'UE et de matières s'affichent dans la langue choisie, ou en français s'il n'existe pas d'intitulé anglais. Les fiches d'écran donnent les textes en français ; leur traduction anglaise est dans `en.json`.

9. **Toutes les opérations CRUD dans des fenêtres modales.** Créer, consulter le détail, modifier, supprimer (ou désactiver, annuler, valider, rejeter) un élément se fait **toujours** dans une fenêtre modale (`FenetreFormulaire`, `FenetreDetail`, `ConfirmationSensible`) ouverte par-dessus la liste, qui reste visible en fond, assombrie ; jamais dans une nouvelle page, un panneau latéral ou une boîte du navigateur. La page d'un écran ne contient que la liste (filtres, recherche, tri, export, boutons d'action) ; tout ce qui porte sur **un** élément s'ouvre en fenêtre modale. Règles de la fenêtre :

- **taille** : `md` (560 px) jusqu'à 8 champs (salle, moratoire, reçu, coordonnées) ; `lg` (800 px) au-delà, avec des blocs titrés (compte utilisateur, enseignant, matière) ; **plein écran** pour les formulaires longs à plusieurs étapes et les détails riches à onglets (dossier de préinscription, fiche étudiant, saisie de secours), avec un indicateur d'étapes ou des onglets en haut ;
- **consultation (Read)** : `FenetreDetail` en lecture, avec dans son pied les actions permises sur l'élément (« Modifier », « Désactiver », « Supprimer »…) ; « Modifier » bascule la même fenêtre en mode formulaire, sans en ouvrir une seconde ; une confirmation (`ConfirmationSensible`) peut s'ouvrir par-dessus, jamais une troisième fenêtre ;
- **adresse** : la fenêtre ouverte est reflétée dans l'adresse (`/comptes?detail=42`, `/enseignants?nouveau=1`) ; un lien partagé, un rafraîchissement ou le bouton « Précédent » rouvre ou ferme la bonne fenêtre ;
- **focus** placé sur le premier champ ; tabulation enfermée dans la fenêtre ; Échap ou « Annuler » ferment ; si des champs ont été modifiés, une confirmation « Abandonner les modifications ? » s'affiche avant de fermer ; un clic en dehors de la fenêtre ne la ferme pas ;
- **validation** au fil de la saisie et à l'enregistrement, message sous chaque champ fautif ; erreur du serveur (doublon, conflit de version) affichée en haut de la fenêtre, sans perdre la saisie ;
- **après enregistrement** : fermeture, notification verte, ligne créée ou modifiée mise en évidence 3 secondes dans la liste ;
- **suppression, désactivation et toute action irréversible** : fenêtre de confirmation dédiée (`ConfirmationSensible`), plus petite, avec l'effet annoncé, le motif si exigé et le bouton rouge ;
- **seule exception, les grilles de saisie en masse** (notes de TD É-09, en-têtes É-10, notes d'examen É-11, et leur mode « Lecture » É-29) : la saisie de dizaines de lignes au clavier se fait dans la grille de la page ; mais la **correction d'une valeur déjà enregistrée** (avec motif) et l'**historique d'une ligne** s'ouvrent en fenêtre modale.

**Fenêtres modales par écran** (référence pour le développement et les maquettes) :

| Écran | Élément | Créer | Consulter | Modifier | Supprimer, désactiver, autres actions |
| --- | --- | --- | --- | --- | --- |
| É-03 | Formation, UE, matière | `lg` | `lg` | `lg` | Supprimer (si non utilisée) ; dupliquer la maquette |
| É-04 | Jeu de règles, règle | `lg` | `lg` | `lg` | Archiver ; « Tester une règle » (`md`) |
| É-06 | Étudiant | Saisie de secours (plein écran) | Fiche à onglets (plein écran) | Coordonnées (`md`) | Bloquer, débloquer le matricule ; demander une correction (ouvre É-24) |
| É-07 | Inscription, reçu | Reçu (`md`) | `md` | `md` (motif) | Annuler un reçu (motif) |
| É-08 | Autorisation | — | `md` | Dérogation (`md`, motif) | Retirer (motif) |
| É-12 | Levée d'anonymat | — | — | — | Lever l'anonymat (`ConfirmationSensible`) |
| É-15 | Décision du jury | — | Dossier de l'étudiant (`lg`) | Décision (`md`, motif) | Clore la séance (`ConfirmationSensible`) |
| É-16 | Requête | `md` | Traitement (`lg`) | `md` | Déclarer fondée, non fondée (motif) |
| É-17 | Signataire, édition | Signataire (`md`) | Aperçu (plein écran) | `md` | Retirer un signataire |
| É-19 | Enseignant, affectation, salle | `lg` / `md` / `md` | `lg` / `md` / `md` | idem | Désactiver un enseignant ; remplacer, annuler une affectation (motif) ; supprimer une salle |
| É-20 | Compte, profil | Compte (`lg`) | Compte (`lg`) | `lg` | Activer, désactiver, supprimer, réinitialiser le mot de passe, débloquer ; affecter, retirer un profil (`md`) |
| É-21 | Paramètres, glossaire | Terme (`md`) | — | Bloc de paramètres (`md`), terme (`md`) | Supprimer un terme |
| É-22 | Programme de l'étudiant | — | Programme (plein écran) | Ligne du programme (`md`, motif) | Valider le programme |
| É-23 | Campagne, dossier | Dossier (plein écran, au clavier) ; campagne (`lg`) | Dossier (plein écran) | idem | Valider, rejeter, annuler le dossier (motif) ; clore la campagne |
| É-24 | Correction d'identité | `md` | Comparaison avant / après (`lg`) | — | Valider, rejeter (motif) |
| É-25 | Moratoire, résultat retenu | `md` | `md` | `md` | Annuler, régulariser (motif) |
| É-28 | Portable, paquet de retour | Enrôler (`md`) | `md` | `md` | Révoquer ; préparer le paquet (`md`) |

## Gabarit d'une fiche

Chaque fiche contient : **Route**, **Profils**, **Fonctions**, **Objectif**, **Disposition**, **Données**, **Champs et validations**, **Actions**, **États et conditions**, **Messages**, **Critères d'acceptation**.
