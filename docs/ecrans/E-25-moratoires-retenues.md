# É-25 Moratoires et résultats retenus

- **Routes** : `/inscriptions/moratoires` ; `/sessions/:sessionId/retenues`
- **Profils** : GS (E saisie) ; RF (V validation, levée manuelle) ; RE (L) ; SJ (L)
- **Fonctions** : F-61, F-62, F-80
- **Règles** : RG-08, RG-09, RG-29, RG-30, RG-61
- **Objectif** : enregistrer les demandes de moratoire déposées à la scolarité, les faire valider ou refuser par le responsable de la faculté, et suivre les étudiants dont les résultats ne sont pas publiés (« étudiants à ne pas afficher »).

> Valeurs PROVISOIRES (Q24) : seuil de publication = droits annuels ; moratoire validé par RF.

## Onglet « Moratoires » (demandes, RG-61, 23/12/2026)
`TableauListe` : matricule, nom, formation, référence de la demande (`<sigle>-MOR-AAAA-NNNN`, ou référence de la décision pour un moratoire saisi avant le 23/12/2026) avec sa date, échéance, session couverte, montant à atteindre, statut (`En attente de validation` : sans effet ; `Actif` : validé ; `Régularisé`, `Expiré`, `Annulé`, `Refusé`), validé par. Le filtre de statut « En attente de validation » sert de file des demandes à traiter pour le responsable de la faculté. Bouton GS « Nouvelle demande » (fenêtre : étudiant, session couverte parmi les sessions de l'année non publiées, pièces présentes cochées dans la liste paramétrée, montant à atteindre prérempli avec les droits de l'année, échéance à venir, motif) ; la référence attribuée par le serveur s'affiche à l'enregistrement et en grand dans le détail, à recopier sur le dossier papier. Bouton « Pièces du dossier » : liste des pièces, ajout et désactivation par la scolarité (F-80 E), lecture pour les autres.

## Onglet « Résultats retenus » (par session publiée)
Liste interne : matricule, nom, formation, motif (`Non payé`, `Moratoire`), montant dû à la publication, montant payé depuis, statut (`Retenu`, `Levé le … (paiement)`, `Levé le … par …`). Bouton « Imprimer la liste des étudiants à ne pas afficher » (LISTE_RESULTATS_RETENUS, mention « USAGE INTERNE »).

## Actions
| Action | Profil | Effet |
| --- | --- | --- |
| Créer une demande | GS | référence attribuée, statut `EN_ATTENTE`, sans effet avant validation ; journal `MORATOIRE_DEMANDE` |
| Joindre une pièce à la demande | GS (F-61 E), demande en attente ou active | PDF, PNG ou JPEG (10 Mo au plus) ; jamais supprimée ; consultable par RF, RE et GS (F-61 L) ; journal `MORATOIRE_PIECE_JOINTE_DEPOSEE` |
| Paramétrer les pièces | GS (F-80 E) | ajout, modification, désactivation ; journal `PIECE_MORATOIRE_CREEE`, `PIECE_MORATOIRE_MODIFIEE` |
| Valider / refuser | RF (jamais l'auteur de la demande) | validation (motif obligatoire) : effet sur l'autorisation à composer (RG-08/09) pour le semestre de la session, journal `MORATOIRE_VALIDE` ; refus (motif obligatoire) : statut `REFUSE`, jamais d'effet, journal `MORATOIRE_REFUSE` |
| Annuler | RF | motif obligatoire |
| Lever une retenue | RF | motif obligatoire ; levée automatique sinon dès que le seuil est atteint (montant à atteindre de la demande validée de la session, à défaut le seuil de RG-30) |

## Critères d'acceptation
1. Exemple E21 de bout en bout (moratoire → composition → publication → retenue → paiement → levée).
2. Un étudiant retenu n'apparaît ni sur la liste publiée, ni sur son relevé, ni sur la liste des admis affichée ; il apparaît sur le PV du jury.
3. La levée automatique se produit dans la transaction d'enregistrement du reçu qui atteint le seuil.
4. Moratoire échu sans paiement → statut EXPIRE dès l'échéance passée (calculé à la lecture par le serveur, DA-65 ; badge « Expiré »), retenue maintenue.

## Réalisation de l'interface (12/12/2026)

Style v3 (15/12/2026, DA-53) : en-tête de page avec phrase-résumé, cartes, titres en serif, badges en pastilles, champs arrondis ; phrase-résumé (dossiers, en attente de validation) ; le tableau tient sans défilement : formation sous le nom, date sous la référence, valideur sous le statut ; colonne « Validation » seulement pour un compte qui peut valider (F-61 V).

Correctifs d'ergonomie (15/12/2026) : la date de la décision et l'échéance se saisissent en JJ/MM/AAAA ou au calendrier (`ChampDate`).

Interface branchée sur :

- `GET /moratoires` (`Moratoire[]`) ;
- `POST /inscriptions/{id}/moratoires` ;
- `POST /moratoires/{id}/valider|refuser|annuler`.

Écarts avec la fiche et les maquettes V23 et V24 :

- **Onglet « Résultats retenus » (V24)** : réalisé le 23/12/2026 sur `GET /retenues?annee=&statut=ACTIVE|LEVEE` (F-62 L ; onglet visible avec ce droit) et `POST /retenues/{id}/lever` (F-62 V, motif obligatoire dans la confirmation ; 409 `ETAT_INVALIDE` si déjà levée). Filtres : session (parmi celles des retenues listées, sans appel à `GET /sessions`) et statut (« Retenu » par défaut). Le montant payé depuis la publication n'est pas renvoyé et le bouton d'impression de la liste des étudiants à ne pas afficher n'est pas dans l'onglet (édition LISTE_RESULTATS_RETENUS par É-17).
- **Statut d'un moratoire non validé** : il s'appelle « En attente de validation ». Le responsable financier le valide ou le **refuse** (avec motif) ; une fois validé, il peut l'annuler (avec motif).
- **Liste** : elle n'est ni paginée ni exportée (pas d'impression ni d'export Excel côté serveur).
- **Détail** : la date de saisie n'est pas affichée, car le contrat `Moratoire` ne la renvoie pas.
- **Recherche de l'étudiant** : elle passe par `GET /etudiants?q=` (F-09 L) et ne garde que les étudiants inscrits pour l'année.

- **Pièces jointes de la demande (23/12/2026)** : dans le détail d'un moratoire, bloc « Pièces jointes » : liste des fichiers (nom, déposé par, date), chacun ouvert dans un nouvel onglet (`GET /moratoires/{id}/pieces-jointes/{pieceId}`, F-61 L) pour que le Doyen consulte le dossier avant de valider ou de refuser ; bouton « Joindre un fichier » (F-61 E, demande en attente ou active) : PDF, PNG ou JPEG de 10 Mo au plus, reconnu au contenu par le serveur (`POST /moratoires/{id}/pieces-jointes`, journal `MORATOIRE_PIECE_JOINTE_DEPOSEE`). Une pièce jointe n'est jamais supprimée : un fichier erroné se complète par un nouveau.

Pièces manquantes côté serveur :

- export et impression des moratoires.

## Recette du 28/12/2026 (point 6.4-b)

Le montant à atteindre ne dépasse pas les droits universitaires de l'année (RG-61) : 422 sur `montantAAtteindre`, message sous le champ.
