# É-10 Saisie des en-têtes de copies (anonymats)

- **Route** : `/sessions/:sessionId/epreuves/:epreuveId/anonymats`
- **Profils** : OSE — opérateur de saisie des en-têtes (E) ; OSN n'a aucun accès à cet écran ; RE (V, E génération, E impression)
- **Fonctions** : F-20, F-21, F-22
- **Objectif** : enregistrer, à partir des en-têtes détachés des feuilles de composition, la correspondance entre le numéro d'anonymat et l'étudiant.

> **Principe** : chaque feuille de composition porte un **en-tête** sur lequel l'étudiant écrit son matricule et ses noms et prénoms, à côté d'un numéro d'anonymat **identique** à celui du corps de la copie. Après l'épreuve, l'en-tête est détaché : le corps de la copie part à la correction avec le seul numéro d'anonymat ; les en-têtes sont saisis ici. La saisie des notes (É-11) se fait ensuite sur le corps de la copie, par anonymat.

## Disposition
- `BandeauContexte` + `BadgeEtatSession` (OUVERTE ou SAISIE requis).
- **Saisie d'un en-tête** (mode clavier) : n° d'anonymat → Entrée → matricule → Entrée ; l'application affiche aussitôt les noms et prénoms correspondant au matricule pour que l'opérateur les compare à ceux écrits sur l'en-tête, puis passe à l'en-tête suivant. Contrôles immédiats (RG-39) : **refus** si l'anonymat est déjà saisi ou si l'étudiant a déjà un anonymat pour l'épreuve ; **enregistrement avec signalement** si l'étudiant n'est pas autorisé à composer (badge orange « Composé sans autorisation — résultats retenus jusqu'à régularisation »), si le matricule est inconnu (badge rouge « Matricule inconnu — en-tête placé dans la liste des en-têtes non rattachés ») ou si l'anonymat est hors de l'intervalle. Les erreurs de frappe sur le matricule sont détectées immédiatement : le nom affiché ne correspond pas à l'en-tête, ou aucun nom n'apparaît.
- Gauche (recherche) : champ « Matricule ou nom de l'étudiant » (autocomplétion sur les inscrits **dont le programme contient cette matière, non dispensée, et est validé** — RG-19 ; inclut les redoublants et les étudiants d'autres niveaux qui la doivent en dette ; les non-autorisés apparaissent avec le badge « Non autorisé », RG-39), champ « N° d'anonymat », bouton « Associer ». Mode clavier : matricule → Entrée → numéro → Entrée → ligne suivante.
- Droite : tableau des associations déjà faites (n° d'anonymat, matricule, nom) — visible **seulement** par RE ; OSE voit uniquement « n° d'anonymat attribué à un étudiant » et le compteur.
- Compteurs : « 142 autorisés · 128 copies associées ».
- **Plage de numéros de l'épreuve** (reprise de l'écran 401 de SYGETU) : premier et dernier numéro des cahiers tamponnés au composteur → effectif calculé ; option « Générale » (toute la matière) ou « Par spécialité ». La plage ne sert qu'à signaler un numéro saisi hors plage : les numéros ne sont jamais attribués ni générés par l'application (Q14).
- **Pointage des associations** (RG-31) : bouton « Imprimer la liste de contrôle (anonymat + matricule + nom) », puis « Associations pointées » (OSE) ; confidentiel.
- Correction d'une association : **annulation motivée et journalisée** (RE), jamais de suppression ; les boutons « Supprimer » de SYGETU n'ont pas d'équivalent.
- OSE et RE : bouton « Imprimer la liste anonymats-noms » (F-22, confidentielle). Pas de génération de numéros (F-21 non utilisée, Q14).

## Règles
- Numéro unique dans l'épreuve ; un étudiant une seule copie par épreuve (RG-18).
- Non autorisé à composer : en-tête **enregistré et signalé** (RG-39) ; la note sera saisie et calculée, les résultats retenus jusqu'à régularisation.
- Une association erronée se corrige par RE uniquement, avant toute note sur la copie ; motif et journal.

## Critères d'acceptation
1. OSE ne peut à aucun moment obtenir la correspondance numéro ↔ étudiant (ni à l'écran, ni par l'API `GET /epreuves/{id}/copies`, qui ne renvoie que `numeroAnonymat` et `aNote` pour OSE).
2. Numéro en double refusé : « Le numéro 0457 est déjà attribué dans cette épreuve. »
3. Étudiant non autorisé : en-tête **accepté**, copie marquée « composé sans autorisation » ; sa note est saisie et calculée, ses résultats sont retenus à la publication et publiés automatiquement dès que le paiement atteint le seuil.
7. Matricule inconnu : en-tête enregistré avec le matricule tel qu'écrit, visible dans « En-têtes non rattachés » (RE, GS) ; rattachement ultérieur par RE avec motif ; jamais sur un document publié.
8. L'utilisateur qui a saisi les en-têtes d'une épreuve ne peut pas en saisir les notes (message explicite).
9. OSE voit le nom de l'en-tête en cours de saisie, mais pas la liste cumulée des correspondances (réservée à RE).
4. La liste imprimée porte la mention « CONFIDENTIEL — Responsable des examens ».
5. Intervalle 0401–0542 → effectif 142 ; un numéro de l'intervalle déjà pris est signalé avant enregistrement.
6. Aucune route DELETE sur les copies : une association annulée reste visible par RE avec motif et auteur.
10. Un utilisateur titulaire du profil OSN reçoit 403 sur cet écran et sur `POST /epreuves/{id}/copies`, même par l'URL.
11. « Terminer la saisie » de l'épreuve ouvre l'impression de la liste anonymats – matricules – noms (E-05, « CONFIDENTIEL ») ; la saisie n'est close qu'après génération du PDF ; toute réimpression est journalisée (RG-53).
12. Une copie sur trente n'est rattachée à aucun étudiant et un seul inscrit attendu n'a pas d'en-tête : cet étudiant est proposé par son nom sur la carte « Cohérence des effectifs » et présélectionné dans la fenêtre de rattachement (RG-58).
13. Deux copies ou plus sans étudiant, ou plusieurs inscrits sans en-tête pour une copie : personne n'est proposé ; le responsable des examens choisit l'étudiant de chaque copie dans la liste des inscrits sans en-tête, avec un motif (RG-58).
14. Plus de présents que de solvables, ou plus de copies que de présents : une alerte donne les nombres et la conduite à tenir ; rien n'est bloqué au-delà de RG-56.
15. La liste des étudiants sans en-tête ne montre aucun numéro d'anonymat, et l'ouvrir ne lit pas la correspondance.

## Écarts (I2-04, 12/12/2026)
- Plage : `PUT /epreuves/{id}/intervalle` `{ debut, fin, formationId? }` (F-20 E, contrat de l'interface) ; une plage par formation remplace la plage générale pour les étudiants de cette formation (matière commune, RG-31). Numéros à quatre chiffres (A CONFIRMER, Q14).
- Refusés en plus de RG-39 : matière acquise (422 `MATIERE_ACQUISE`, RG-20), matière hors du programme de l'étudiant et programme non validé (422). Un matricule sans étudiant, ou d'un étudiant non inscrit cette année, est enregistré « matricule inconnu ».
- L'auteur des notes d'une épreuve ne peut pas en saisir les en-têtes (séparation dans les deux sens, 403 `SEPARATION_ANONYMAT`) ; la vue complète consultée avant la levée est journalisée et interdit ensuite à son lecteur la saisie des notes de l'épreuve.
- « Associations pointées » : F-25 E (OSE ou OSN, contrat de l'interface), après « Terminer la saisie » des en-têtes.
- Critère 11 (RG-53) : « Terminer la saisie » (`POST /epreuves/{id}/terminer-en-tetes`) enregistre la clôture et commande, dans la même transaction, la liste E-05 (LISTE_ANONYMATS, toujours définitive) ; le PDF est produit par la file des tâches (`listesControle.enTetes` de l'épreuve : édition, tâche, fichier prêt) ; la clôture n'attend pas le PDF. La liste n'est téléchargée qu'au droit F-20 V (RE), même par l'opérateur qui l'a commandée (critère 1, DA-42, DA-47). Toute nouvelle édition porte « Réimpression n° k » et est journalisée. Un en-tête saisi, annulé ou rattaché ensuite rouvre la saisie et efface le pointage des associations.
- Critère 4 : la liste porte « CONFIDENTIEL — Responsable des examens », le cartouche complet, la fin de saisie et « saisi par » ; « Imprimer la liste anonymats-noms » = `POST /editions` `{ type: 'LISTE_ANONYMATS', parametres: { epreuve } }`, réservé à F-22 E et F-20 V (OSE ne l'a pas).

## Nombre de présents (RG-56, 18/12/2026)
- Carte « Cohérence des effectifs » (RG-58, section suivante), bouton « Saisir le nombre de présents » : l'opérateur saisit le nombre de présents relevé sur la feuille d'émargement (ou le PV de surveillance) et sa référence facultative : `PUT /epreuves/{id}/presents` `{ nombre, reference?, version? }` (F-20 E ; OSN : 403). L'épreuve renvoie `presents: { nombre, reference, saisiPar, saisiLe } | null` et, dans `compteurs`, `presents` et `ecart` (copies non annulées − présents ; `null` tant que le nombre n'est pas saisi).
- **Émargés d'abord, écart en alerte** (décision de l'utilisateur du 23/12/2026, RG-59, RG-56) : le nombre d'émargés se saisit avant tout en-tête ; tant qu'il manque, la saisie des en-têtes est désactivée avec la raison (le serveur refuse : 422 `erreurs.epreuve.presentsAvantEnTete`). « Terminer la saisie » n'est refusé que sans nombre (422 `erreurs.epreuve.presentsNonSaisis`) ; un écart avec les copies est une alerte. Après la validation, le nombre ne se corrige plus qu'après un renvoi en saisie par le responsable des examens (409 `erreurs.epreuve.presentsValides`).
- Un nombre modifié après « Terminer la saisie » rouvre la saisie et efface le pointage des associations, comme un en-tête. Refusé une fois l'épreuve contrôlée (409 `erreurs.epreuve.controlee`).
- La liste E-05 porte en résumé « Présents : n — copies : n — écart : n ».

## Cohérence des effectifs (RG-58, 22/12/2026)
- Carte « Cohérence des effectifs », au-dessus des anomalies, pour les comptes qui lisent la complétude (F-28 L, droit déjà demandé par la liste des épreuves de l'écran) : `GET /epreuves/{id}/coherence`. Cinq lignes : inscrits (attendus à l'épreuve, ceux de la feuille de présence), solvables (autorisés à composer), présents (RG-56 ; « à saisir » tant que le nombre manque), copies (en-têtes saisis, non annulés), en-têtes rattachés (copies dont l'étudiant est connu). Chaque ligne porte l'état de son contrôle (« Conforme », « Alerte », « En attente ») ; le titre de la carte porte le bilan (« n alertes », « Présents à saisir » ou « Tout est conforme »).
- Une alerte par contrôle en défaut, avec les nombres et la conduite à tenir : plus de présents que de solvables (un étudiant non autorisé était en salle, ou le nombre est à vérifier : avertissement) ; plus de copies que de présents (en-tête saisi deux fois ou par erreur, à faire annuler par le responsable des examens, ou nombre à corriger) ; copies sans étudiant (matricule inconnu). **Aucun nouveau blocage** : seuls les refus de RG-56 s'appliquent à « Terminer la saisie ».
- Suite proposée pour une copie sans étudiant, ou pour un en-tête qui reste à saisir d'après le nombre de présents :
  - **Proposition** : un seul élément à identifier, un seul inscrit attendu sans en-tête et pas plus de copies que de présents. L'étudiant est nommé (nom, matricule, formation, et « non autorisé à composer » s'il y a lieu). L'opérateur lit la proposition ; le responsable des examens vérifie sur la copie et la feuille de présence, puis rattache.
  - **À trancher par le responsable des examens** : deux copies ou plus sans étudiant, ou plusieurs inscrits sans en-tête pour une copie (les nombres sont rappelés) ; ou aucun candidat, tous les inscrits attendus ayant déjà leur en-tête (étudiant non attendu à l'épreuve, ou en-tête saisi deux fois).
- Nombre d'émargés : boutons « Saisir le nombre d'émargés » et « Modifier le nombre d'émargés » de la carte (F-20 E), fenêtre reflétée dans l'adresse (`?presents`) : nombre entier, référence facultative de la feuille de présence ou du procès-verbal. Le bouton est désactivé, avec sa raison, quand la session ne permet plus la saisie et, depuis le 23/12/2026, dès que la saisie des en-têtes est validée (« Saisie validée : le nombre d'émargés ne se corrige plus », RG-59 ; le serveur refuse avec 409 `presentsValides`) ; l'ancien avertissement « un nombre modifié après Terminer la saisie la rouvre » est retiré. La carte rappelle qui a saisi le nombre, quand, et sa référence. Vocabulaire (23/12/2026) : les textes des écrans É-10 et É-12 disent « émargés » (en anglais « signatures ») pour le nombre relevé sur la feuille d'émargement, comme la décision de la faculté.
- « Étudiants sans en-tête (n) » : liste servie par `GET /epreuves/{id}/sans-en-tete` (F-20 L : opérateur des en-têtes et responsable des examens) : matricule, nom, formation, autorisation à composer ; jamais de numéro d'anonymat ; l'ouvrir ne lit pas la correspondance. Le nombre affiché est celui des inscrits attendus sans en-tête rattaché : il suit la feuille de présence, session de rattrapage comprise. La liste est refusée avant la levée d'anonymat à qui a saisi des notes de l'épreuve (403 `SEPARATION_ANONYMAT`) ; la proposition s'affiche alors sans nom.
- Rattachement (F-20 V) : la fenêtre « Rattacher l'en-tête » propose les inscrits attendus sans en-tête (nom, matricule, formation, mention « Non autorisé(e) à composer ») ; l'étudiant proposé est présélectionné, sinon le responsable des examens choisit ; « Un autre étudiant (saisir son matricule) » reste possible pour un étudiant qui n'était pas attendu. Le motif est toujours saisi par le responsable, jamais prérempli. `POST /copies/{id}/rattacher` reçoit l'inscription choisie ; contrôles du serveur et quatre yeux inchangés.
- En-tête manquant ou illisible : la copie se saisit quand même, avec son numéro et le matricule tel qu'il est écrit (« INCONNU » s'il n'y en a pas) ; elle rejoint les en-têtes non rattachés et entre dans l'identification ci-dessus.

## Phase 3 (Q78)
En complément de la saisie manuelle, qui reste le mode normal et inchangé : mode « Lecture » (**phase 3**, absent du POC) : dépôt d’un lot d'en-têtes numérisés, valeurs proposées (anonymat, matricule) à vérifier à côté des images, confirmation, puis enregistrement par la saisie habituelle (É-29, F-74, RG-49). Le mode manuel reste toujours disponible.

## Réalisation de l'interface (12/12/2026)

Style v3 (15/12/2026, DA-53) : en-tête de page avec phrase-résumé, cartes, titres en serif, badges en pastilles, champs arrondis ; puces de contexte de l'épreuve (aussi sur É-11) ; phrase-résumé avec les compteurs ; anomalies et derniers en-têtes en cartes ; anonymat et matricule en chasse fixe.

Correctifs d'ergonomie (15/12/2026) : l'état d'enregistrement et la première erreur passent au-dessus de la grille ; quitter l'écran avec des en-têtes non enregistrés demande confirmation (`GardeSortie`).

Écran `apps/web/src/pages/e10-en-tetes` (routes `/evaluations/en-tetes` et `/sessions/:sessionId/epreuves/:epreuveId/anonymats`), branché sur `GET /sessions/{id}/epreuves`, `GET /epreuves/{id}/copies`, `GET /epreuves/{id}/inscrits`, `POST /epreuves/{id}/copies`, `PUT /epreuves/{id}/intervalle`, `PUT /epreuves/{id}/presents`, `GET /epreuves/{id}/coherence`, `GET /epreuves/{id}/sans-en-tete`, `POST …/terminer-en-tetes`, `POST …/pointage-associations`, `POST /copies/{id}/annuler` et `POST /copies/{id}/rattacher`. En aperçu, l'écran s'affiche vide.

- **Correspondance à la demande** : le droit de contrôle (F-20 V) affiche les associations par un bouton « Afficher les associations ». Chaque lecture est journalisée par le serveur et écarte son lecteur des notes de l'épreuve (RG-39). L'opérateur ne reçoit que les numéros (vue masquée) et garde ses cinq derniers en-têtes sur le poste, sans identité.
- **Épreuve choisie dans le sélecteur** : une épreuve porte le code de sa matière, pas son identifiant ; la matière choisie est retrouvée par son code dans la maquette.
- **Intervalle** : général ou par formation de l'épreuve (et non par spécialité), un `PUT …/intervalle` par plage, numéros de quatre chiffres.
- **Anomalies** : les nombres viennent des compteurs de l'épreuve ; celui des étudiants sans en-tête vient de la cohérence des effectifs quand elle est lue (RG-58), sinon de « inscrits moins en-têtes rattachés ». La liste des étudiants sans en-tête est servie par `GET /epreuves/{id}/sans-en-tete` (F-20 L). Les listes « sans autorisation » et « non rattachés » sont construites à partir de la correspondance, pour le droit de contrôle seulement.
- **Rattachement** : la route attend l'inscription. Elle est donnée par la liste des inscrits sans en-tête quand le responsable des examens y choisit l'étudiant (RG-58) ; pour « un autre étudiant », elle est retrouvée par matricule dans `GET /autorisations` (F-15 L), car `GET /epreuves/{id}/inscrits` ne la donne pas et n'est ouverte qu'à F-20 E. **À prévoir côté serveur** : un rattachement par matricule.
- **Liste confidentielle** : elle n'est imprimable qu'avec F-22 E **et** F-20 V (catalogue des éditions) ; la dernière liste commandée par « Terminer la saisie » se télécharge depuis la carte.
- **Séparation des tâches** : l'épreuve n'indique pas qui a saisi quoi ; le refus du serveur (`SEPARATION_ANONYMAT`) s'affiche sous la carte de saisie.

## Réalisation de l'interface : présents, feuille de présence, demande de correction (22/12/2026)
- **Puce « copies / présents »** dans le bandeau de l'épreuve, toujours visible : verte quand l'écart est nul, rouge avec l'écart signé sinon, « non saisi » tant que le nombre manque.
- **Saisie du nombre de présents** : dans la carte « Cohérence des effectifs » (RG-58), qui l'a reprise ; il n'y a pas de carte distincte des présents.
- **« Terminer la saisie »** est désactivé avec la raison (nombre non saisi, ou copies et présents différents) ; le refus 422 du serveur reste affiché s'il survient.
- **« Imprimer la feuille de présence »**, dans les actions de l'écran (même bouton dans le détail d'une épreuve d'É-12) : `POST /editions` `FEUILLE_PRESENCE` (session et épreuve, PDF, langue de l'interface, provisoire), puis téléchargement ; montré seulement si le catalogue des éditions du compte offre ce type.
- **« Demander une correction »** (objet « En-tête de copie », É-30) dans l'en-tête de page, une fois la saisie terminée, l'épreuve contrôlée ou l'anonymat levé : copie désignée par son numéro d'anonymat, matricule à rattacher ou numéro d'anonymat à retenir, motif.
