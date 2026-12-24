# Écrans — cadre commun

Toutes les fiches `E-xx` suivent ce cadre. Lire ce fichier avant toute fiche.

## Mise en page globale (AppShell Mantine)

- **Menu latéral gauche** (248 px, dégradé de vert forêt, texte #DCE8E0, page en cours sur une pastille blanche, texte vert foncé, avec un filet or #C9A227 au bord du menu, sous-entrées comprises ; l'entrée parente d'une sous-entrée active passe en gras blanc avec son icône or) : en haut la faculté (logo sur pastille blanche, sigle) ; les entrées sont regroupées sous des titres (Scolarité, Examens, Paramétrage, Administration), avec leur icône. Elles sont filtrées selon les droits : une entrée n'apparaît que si l'utilisateur a au moins un droit sur une fonction de l'écran ; avec des droits de lecture seule, seulement si l'un de ses profils la cite dans `menu_lecture` de `docs/habilitations.yaml` (menu allégé, DA-79). La recherche rapide (Ctrl K) garde tous les écrans permis. Les titres de section sont en blanc vert à 80 % (lisibles sur le vert). En bas, le compte (initiales sur pastille or, nom, profils) ; son menu porte « Se déconnecter ». En fond du vert, de petits motifs ndop (ceux de l'écran de connexion, à moitié de leur taille, opacité 12 %), qui s'effacent vers le bas.
- **En-tête** (64 px, blanc) : année académique courante (sélecteur si plusieurs), session en cours (point or, « Session normale, semestre 1 : Saisie », étapes de son cycle en tirets), sélecteur de langue **FR | EN** à droite (bascule immédiate, sans rechargement ni perte de saisie, mémorisée dans le compte).
- **Lien d'évitement** : « Aller au contenu » (« Skip to content »), premier élément atteint par la touche Tab, caché jusqu'à ce qu'il reçoive le focus ; il mène au contenu de la page sans traverser le menu.
- **Zone principale** : titre de l'écran (h1), fil d'Ariane, puis contenu, sur toute la largeur et toute la hauteur sous l'en-tête ; marges qui croissent avec l'écran. Largeur minimale supportée : 1366 × 768.
- **Démarrage et connexion** : un écran de démarrage vert (logos, fil or) s'affiche pendant le chargement. Après la connexion, le panneau vert de la connexion se replie une fois en menu ; aucun mouvement si le poste demande moins d'animations.

## Identité visuelle

**Style des écrans (15/12/2026, DA-53)** : tous les écrans suivent le parcours « le fil de l'année » (proposition v3). Titre en serif et phrase qui résume l'état sous le titre ; cartes blanches à contour léger sur fond gris très clair ; titres de section et grands nombres en serif ; codes (matricules, anonymats, codes d'UE et de matière, numéros de reçu) en chasse fixe ; filtres dans la carte de la liste ; pages qui occupent toute la largeur ; pas de majuscules forcées ni de couleur seule pour un statut.

**Logo** : logo de la FSEG (médaillon de l'Université d'Ebolowa et de la faculté, pictogramme « FSEG », couronne de lauriers, devise « Inovare Futurum Facere »), fichier `docs/conception/modele/logo-fseg.png` (PNG à fond transparent). Dans l'application, le logo n'est jamais intégré au code : il est chargé dans les paramètres de l'établissement (É-21, `logoCentreChemin`) et lu depuis la version en vigueur. Sur le vert forêt (menu latéral, écran de connexion), il est posé sur une pastille blanche ronde, car ses lauriers verts et ses lettres grises se lisent mal sur fond foncé ; 40 px dans le menu, 46 px sur l'écran de connexion (avec le logo de l'université), 72 px sur l'écran de démarrage, et en-tête des documents à 2,5 cm de large. Les couleurs de l'interface restent celles du tableau ci-dessous : le vert des lauriers et l'or de la flèche s'accordent avec le vert forêt et l'or de la charte, sans servir de couleurs d'interface.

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
| `border-hairline` | #E0E2E0 ; lignes de tableau #EDEDEC | Contour de 1 px des cartes (anneau `--fseg-ombre-carte`), filets des tableaux. Ombre portée (`--fseg-ombre-haute`) réservée à la carte principale d'un écran, aux fenêtres, aux menus déroulants et à la carte de connexion. Dégradé seulement sur les surfaces vertes (démarrage, connexion, menu) |
| Polices (DA-53) | Atkinson Hyperlegible Next (texte : 16, 15, 14, 13 et 12 px ; chiffres tabulaires dans les tableaux) ; Source Serif 4 (titres d'écran, de section, grands nombres) ; Atkinson Hyperlegible Mono (codes, matricules) | Paquets `@fontsource` servis par l'application |
| Formes (DA-53) | rayon 10 px (champs, boutons), 14 px (cartes, fenêtres) ; badges en pastille ; champs à bord de 1,5 px ; grille de 8 px | Jetons `--fseg-radius-champ`, `--fseg-radius-carte` |

Les **documents imprimés** (PV, relevés, listes) restent en noir sur blanc : la charte ne s'applique qu'aux écrans.

## Composants partagés (`apps/web/src/components`)

| Composant | Rôle |
| --- | --- |
| `BadgeEtatSession` | Affiche l'état de session en texte + couleur (ex. « Saisie », « Publiée ») ; jamais la couleur seule |
| `SelecteurContexte` | Carte sous le titre des écrans de travail : recherche d'une UE ou d'une matière, listes en cascade, contexte choisi en pastilles (formation, semestre, UE, matière), session et contextes récents |
| `GrilleSaisie` | Grille TanStack Table éditable : Entrée = ligne suivante, Tab = colonne suivante, validation à la frappe, cellule en erreur encadrée ; au-dessus de la grille, toujours visibles, le message de la première erreur et l'état d'enregistrement « Enregistré à hh:mm » / « Enregistrement… » / « Échec de l'enregistrement — réessayer » (enregistrement automatique 800 ms après la dernière frappe) ; tant qu'une saisie n'est pas enregistrée (frappe en cours, enregistrement, échec, valeur invalide), quitter la page passe par `GardeSortie` ; texte des cellules en lecture dans la police du texte ; une colonne `code` (matricule, numéro d'anonymat) passe en chasse fixe |
| `GardeSortie` | Garde de sortie d'un écran de saisie : tant que des saisies ne sont pas enregistrées, aller vers une autre page (menu, lien, changement de contexte dans l'adresse) ouvre « Quitter sans enregistrer ? » avec « Rester sur la page », « Quitter sans enregistrer » et « Enregistrer et continuer » (le nombre de valeurs invalides, qui ne seront pas enregistrées, est rappelé) ; fermer ou recharger l'onglet déclenche l'avertissement du navigateur |
| `ChampDate` | Champ de date des formulaires : saisie JJ/MM/AAAA dans les deux langues (texte d'aide « JJ/MM/AAAA » / « DD/MM/YYYY ») ou calendrier (noms des jours et des mois dans la langue du compte, semaine commençant le lundi) ; valeur gardée en date ISO ; remplace le champ de date du navigateur, dont le format suit le navigateur et non l'interface |
| `FenetreDetail` | **Fenêtre modale de consultation d'un élément** (règle 9) : valeurs en lecture, onglets si besoin, actions permises dans le pied ; bascule en mode formulaire sur « Modifier » |
| `PanneauLateral` | **Panneau latéral de consultation** (exception à la règle 9, fiche étudiant É-06) : carte relevée à droite de la liste, qui garde ses colonnes d'identification (460 px, collée en haut pendant le défilement) ; nom du panneau en petit, bouton Fermer, Échap ferme, une autre ligne remplace le contenu ; actions permises en pied ; sous 1100 px, posé sur la liste le long du bord droit |
| `FenetreFormulaire` | **Fenêtre modale de création ou de modification** (Mantine `Modal`, voir la règle 9) : titre (« Nouvel enseignant », « Modifier l'enseignant NGONO Paul »), formulaire, erreurs sous chaque champ, pied « Annuler » / bouton principal ; taille `md` (560 px), `lg` (800 px) ou plein écran selon la longueur du formulaire |
| `ConfirmationSensible` | Modale pour les actions irréversibles ou sensibles : rappel des conséquences, saisie du motif si exigé, case « J'ai compris », bouton rouge |
| `ChampMotif` | Zone de texte obligatoire (10 caractères min.) pour toute correction d'une valeur existante |
| `ActionDesactivee` | Bouton désactivé avec infobulle expliquant pourquoi (état de session, droit manquant) |
| `TableauListe` | Liste paginée (50 par page) dans une carte : titre en serif, filtres sur une ligne dans la carte (recherche d'abord), en-têtes clairs, tri, export Excel si droit F-44 ; option `dense` (marges de cellule réduites) pour une liste de nombreuses colonnes, comme le journal (É-20) ; les en-têtes de colonnes restent collés sous l'en-tête de l'application pendant le défilement ; au premier chargement, huit lignes grises sous les vrais en-têtes (pas de page « Chargement… ») ; à un changement de filtre ou de page, les lignes précédentes restent affichées, estompées, jusqu'à l'arrivée des suivantes |
| `AssistantImport` | Assistant 3 étapes réutilisé par E-03, E-05, E-09 |
| `PageHeader` | Titre de l'écran en serif, phrase-résumé sous le titre (`subtitle` : « 365 étudiants inscrits en 2026-2027. »), actions à droite ; chemin au-dessus du titre seulement pour une page ouverte depuis une autre (le menu marque déjà l'écran courant) ; les actions restent à droite même quand le titre ou la phrase est long |
| `RechercheRapide` | Bouton « Rechercher » de l'en-tête et raccourci Ctrl K : fenêtre qui trouve les écrans du menu permis au compte et, avec F-09 L, les étudiants (matricule ou nom, 2 caractères au moins, `GET /etudiants`, 6 au plus) ; flèches, Entrée, Échap ; aucune route nouvelle |
| Pastilles de contexte | Classes globales `fseg-puces` et `fseg-puce` (pilule blanche à contour léger, icône verte) : session, formation, matière ou barème au-dessus d'une grille de travail (É-09, É-10, É-11) |
| `StatusBadge` | Pastille de statut, toujours avec son texte |
| `FilAnnee`, `Ndop`, `EcranChargement` | Fil de l'année (mois, part écoulée, « Aujourd'hui »), motifs ndop des surfaces vertes, écran de démarrage (DA-53) |

**Maquettes des composants communs** (référence de structure ; l'aspect suit le parcours « le fil de l'année », DA-53, `docs/maquettes/propositions/parcours-v3.html`)

![Maquette V00 — menu latéral commun : rubriques et sous-rubriques de tous les écrans](../conception/images/divers/V00-menu-lateral.png)

![Maquette V45 — sélecteur de contexte en tête des écrans de travail (année, cycle, niveau, spécialité, semestre, session)](../conception/images/divers/V45-selecteur-contexte.png)

![Maquette V39 — confirmation d'une action sensible (saisie du mot PUBLIER)](../conception/images/divers/V39-confirmation-action-sensible.png)

![Maquette V40 — bandeaux d'état, accès refusé, état vide, indicateurs de chargement](../conception/images/divers/V40-messages-et-etats.png)

## Règles d'interface

1. Toute action dont l'état de session ne permet pas l'exécution est affichée désactivée avec sa raison, jamais cachée (sauf absence totale de droit : cachée).
2. Messages d'erreur dans la langue de l'utilisateur (français ou anglais), phrase complète, sans jargon (« Ce numéro de reçu est déjà enregistré pour la banque Afriland First Bank, le 12/10/2026. »).
3. Notifications : succès en vert (3 s), erreur en rouge (persistante jusqu'à fermeture).
4. Nombres au format de la langue : en français virgule décimale et espace pour les milliers (25 000 FCFA ; 11,50) ; en anglais point décimal et virgule pour les milliers (25,000 FCFA ; 11.50). La saisie accepte la virgule et le point dans les deux langues.
5. Dates au format JJ/MM/AAAA, à l'affichage comme à la saisie (`ChampDate` : JJ/MM/AAAA tapé ou calendrier), dans les deux langues ; jamais le champ de date du navigateur.
6. Toute liste vide affiche un message explicatif et, si possible, l'action pour la remplir.
7. Conflit de version (409 `VERSION_PERIMEE`) : message « Cette donnée a été modifiée par un autre utilisateur. Rechargez pour voir la version actuelle. » + bouton « Recharger ».
8. Bilinguisme : tous les libellés, boutons, infobulles, messages et listes de valeurs existent en français et en anglais. Les intitulés d'UE et de matières s'affichent dans la langue choisie, ou en français s'il n'existe pas d'intitulé anglais. Les fiches d'écran donnent les textes en français ; leur traduction anglaise est dans `en.json`.

9. **Toutes les opérations CRUD dans des fenêtres modales.** Créer, consulter le détail, modifier, supprimer (ou désactiver, annuler, valider, rejeter) un élément se fait **toujours** dans une fenêtre modale (`FenetreFormulaire`, `FenetreDetail`, `ConfirmationSensible`) ouverte par-dessus la liste, qui reste visible en fond, assombrie ; jamais dans une nouvelle page, un panneau latéral ou une boîte du navigateur. **Exception (15/12/2026, DA-53, décision de l'équipe de l'interface) :** la fiche étudiant (É-06) se consulte dans un panneau latéral (`PanneauLateral`) ouvert à droite de la liste, qui reste utilisable ; ses formulaires (coordonnées, correction d'identité) s'ouvrent toujours en fenêtre modale. La page d'un écran ne contient que la liste (filtres, recherche, tri, export, boutons d'action) ; tout ce qui porte sur **un** élément s'ouvre en fenêtre modale. Règles de la fenêtre :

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
