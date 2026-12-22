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

## Écarts (I2-04, 12/12/2026)
- Plage : `PUT /epreuves/{id}/intervalle` `{ debut, fin, formationId? }` (F-20 E, contrat de l'interface) ; une plage par formation remplace la plage générale pour les étudiants de cette formation (matière commune, RG-31). Numéros à quatre chiffres (A CONFIRMER, Q14).
- Refusés en plus de RG-39 : matière acquise (422 `MATIERE_ACQUISE`, RG-20), matière hors du programme de l'étudiant et programme non validé (422). Un matricule sans étudiant, ou d'un étudiant non inscrit cette année, est enregistré « matricule inconnu ».
- L'auteur des notes d'une épreuve ne peut pas en saisir les en-têtes (séparation dans les deux sens, 403 `SEPARATION_ANONYMAT`) ; la vue complète consultée avant la levée est journalisée et interdit ensuite à son lecteur la saisie des notes de l'épreuve.
- « Associations pointées » : F-25 E (OSE ou OSN, contrat de l'interface), après « Terminer la saisie » des en-têtes.
- Critère 11 (RG-53) : « Terminer la saisie » (`POST /epreuves/{id}/terminer-en-tetes`) enregistre la clôture et commande, dans la même transaction, la liste E-05 (LISTE_ANONYMATS, toujours définitive) ; le PDF est produit par la file des tâches (`listesControle.enTetes` de l'épreuve : édition, tâche, fichier prêt) ; la clôture n'attend pas le PDF. La liste n'est téléchargée qu'au droit F-20 V (RE), même par l'opérateur qui l'a commandée (critère 1, DA-42, DA-47). Toute nouvelle édition porte « Réimpression n° k » et est journalisée. Un en-tête saisi, annulé ou rattaché ensuite rouvre la saisie et efface le pointage des associations.
- Critère 4 : la liste porte « CONFIDENTIEL — Responsable des examens », le cartouche complet, la fin de saisie et « saisi par » ; « Imprimer la liste anonymats-noms » = `POST /editions` `{ type: 'LISTE_ANONYMATS', parametres: { epreuve } }`, réservé à F-22 E et F-20 V (OSE ne l'a pas).

## Nombre de présents (RG-56, 18/12/2026)
- Carte « Présents » : l'opérateur saisit le nombre de présents relevé sur la feuille d'émargement (ou le PV de surveillance) et sa référence facultative : `PUT /epreuves/{id}/presents` `{ nombre, reference?, version? }` (F-20 E ; OSN : 403). L'épreuve renvoie `presents: { nombre, reference, saisiPar, saisiLe } | null` et, dans `compteurs`, `presents` et `ecart` (copies non annulées − présents ; `null` tant que le nombre n'est pas saisi).
- **Écart bloquant** (décision du chef de produit du 18/12/2026) : « Terminer la saisie » est refusé sans nombre de présents (422 `erreurs.epreuve.presentsNonSaisis`, champ `nombrePresents`) ou si l'écart n'est pas nul (422 `erreurs.epreuve.ecartPresentsCopies`, paramètres `presents`, `copies`, `ecart`). L'opérateur vérifie alors les en-têtes saisis (oubli, double saisie à faire annuler par RE) ou le nombre relevé.
- Un nombre modifié après « Terminer la saisie » rouvre la saisie et efface le pointage des associations, comme un en-tête. Refusé une fois l'épreuve contrôlée (409 `erreurs.epreuve.controlee`).
- La liste E-05 porte en résumé « Présents : n — copies : n — écart : n ».

## Phase 3 (Q78)
En complément de la saisie manuelle, qui reste le mode normal et inchangé : mode « Lecture » (**phase 3**, absent du POC) : dépôt d’un lot d'en-têtes numérisés, valeurs proposées (anonymat, matricule) à vérifier à côté des images, confirmation, puis enregistrement par la saisie habituelle (É-29, F-74, RG-49). Le mode manuel reste toujours disponible.

## Réalisation de l'interface (12/12/2026)

Style v3 (15/12/2026, DA-53) : en-tête de page avec phrase-résumé, cartes, titres en serif, badges en pastilles, champs arrondis ; puces de contexte de l'épreuve (aussi sur É-11) ; phrase-résumé avec les compteurs ; anomalies et derniers en-têtes en cartes ; anonymat et matricule en chasse fixe.

Correctifs d'ergonomie (15/12/2026) : l'état d'enregistrement et la première erreur passent au-dessus de la grille ; quitter l'écran avec des en-têtes non enregistrés demande confirmation (`GardeSortie`).

Écran `apps/web/src/pages/e10-en-tetes` (routes `/evaluations/en-tetes` et `/sessions/:sessionId/epreuves/:epreuveId/anonymats`), branché sur `GET /sessions/{id}/epreuves`, `GET /epreuves/{id}/copies`, `GET /epreuves/{id}/inscrits`, `POST /epreuves/{id}/copies`, `PUT /epreuves/{id}/intervalle`, `POST …/terminer-en-tetes`, `POST …/pointage-associations`, `POST /copies/{id}/annuler` et `POST /copies/{id}/rattacher`. En aperçu, l'écran s'affiche vide.

- **Correspondance à la demande** : le droit de contrôle (F-20 V) affiche les associations par un bouton « Afficher les associations ». Chaque lecture est journalisée par le serveur et écarte son lecteur des notes de l'épreuve (RG-39). L'opérateur ne reçoit que les numéros (vue masquée) et garde ses cinq derniers en-têtes sur le poste, sans identité.
- **Épreuve choisie dans le sélecteur** : une épreuve porte le code de sa matière, pas son identifiant ; la matière choisie est retrouvée par son code dans la maquette.
- **Intervalle** : général ou par formation de l'épreuve (et non par spécialité), un `PUT …/intervalle` par plage, numéros de quatre chiffres.
- **Anomalies** : les nombres viennent des compteurs de l'épreuve. Les étudiants sans en-tête sont comptés comme « inscrits moins en-têtes rattachés ». **Manque du serveur** : aucune route ne sert la liste des étudiants sans en-tête, ce bouton reste désactivé. Les listes « sans autorisation » et « non rattachés » sont construites à partir de la correspondance, pour le droit de contrôle seulement.
- **Rattachement** : la route attend l'inscription. Celle-ci est retrouvée par matricule dans `GET /autorisations` (F-15 L), car `GET /epreuves/{id}/inscrits` ne la donne pas et n'est ouverte qu'à F-20 E. **À prévoir côté serveur** : un rattachement par matricule.
- **Liste confidentielle** : elle n'est imprimable qu'avec F-22 E **et** F-20 V (catalogue des éditions) ; la dernière liste commandée par « Terminer la saisie » se télécharge depuis la carte.
- **Séparation des tâches** : l'épreuve n'indique pas qui a saisi quoi ; le refus du serveur (`SEPARATION_ANONYMAT`) s'affiche sous la carte de saisie.

## Réalisation de l'interface : présents, feuille de présence, demande de correction (22/12/2026)
- **Puce « copies / présents »** dans le bandeau de l'épreuve, toujours visible : verte quand l'écart est nul, rouge avec l'écart signé sinon, « non saisi » tant que le nombre manque.
- **Carte « Présents à l'épreuve »** en tête de la colonne de droite : nombre, référence, auteur et date de la saisie, badge de l'écart, rappel que l'écart bloque la fin de saisie. « Saisir » (ou « Modifier ») ouvre une fenêtre : nombre entier, référence facultative ; après « Terminer la saisie », un avertissement rappelle que modifier le nombre rouvre la saisie. Le bouton est soumis à F-20 E et à l'état de la session, comme la saisie des en-têtes.
- **« Terminer la saisie »** est désactivé avec la raison (nombre non saisi, ou copies et présents différents) ; le refus 422 du serveur reste affiché s'il survient.
- **« Imprimer la feuille de présence »** : `POST /editions` `FEUILLE_PRESENCE` (session et épreuve, PDF, langue de l'interface, provisoire), puis téléchargement ; montré seulement si le catalogue des éditions du compte offre ce type.
- **« Demander une correction »** (objet « En-tête de copie », É-30) dans l'en-tête de page, une fois la saisie terminée, l'épreuve contrôlée ou l'anonymat levé : copie désignée par son numéro d'anonymat, matricule à rattacher ou numéro d'anonymat à retenir, motif.
