# É-07 Inscription et reçus de paiement

- **Route** : `/inscriptions` (liste) ; `/inscriptions/:id` (détail)
- **Profils** : GS (E) ; RF (V annulations, L) ; RE (L situation)
- **Fonctions** : F-11, F-12, F-13, F-14
- **Objectif** : enregistrer, à partir du reçu bancaire présenté par l'étudiant, chaque paiement de droits universitaires.

## Disposition
- Recherche rapide en haut : champ « Matricule ou nom » avec autocomplétion → ouvre le détail.
- **Détail** : carte identité (lecture), formation de l'année, encart « Situation » (droits universitaires : total payé, autorisé S1 oui/non, autorisé S2 oui/non — en texte, avec « par moratoire » le cas échéant ; **frais médicaux de l'année** : « Payés avec la préinscription », « Payés — reçu n° … » ou « Non payés », RG-52 ; résultats retenus en attente de paiement : liste des sessions concernées), lien « Moratoires » (É-25), tableau des paiements avec leur nature (droits universitaires, frais médicaux), bouton « Enregistrer un reçu » (nature à choisir ; frais médicaux de 3 000 FCFA pour un ancien étudiant), affiché seulement s'il reste quelque chose à payer par reçu : droits de l'année, arriéré ou frais médicaux.
- Si l'étudiant n'a pas d'inscription pour l'année : bouton « Inscrire pour 2026-2027 » (formation pré-remplie depuis l'import, statut NOUVEAU / REDOUBLANT / PASSAGE_CONDITIONNEL). Pour un redoublant ou un passage conditionnel : message « Programme à générer et à faire valider (É-22) » ; seuils de droits selon RG-24 ; alerte RG-25 si le nombre maximal de redoublements est dépassé.

## Historique et arriérés (RG-42, demande A3)
Onglet « Toutes les années » : une ligne par inscription (année, formation, droits dus, payé, solde) et le total des arriérés ; détail des reçus par année. Bandeau orange à l'inscription d'un étudiant qui a un arriéré. Les impayés antérieurs à l'application se reprennent par import (É-05, « Arriérés », DA-83) : ils apparaissent ici comme une inscription passée.

## Formulaire « Enregistrer un reçu » (modale)
| Champ | Règle |
| --- | --- |
| Tranche | entier ≥ 1, proposé = première tranche sans reçu valide |
| Montant (FCFA) | choisi parmi les montants permis par le jeu de règles, jamais saisi librement : 1re tranche (25 000), 2e tranche (25 000) ou totalité (50 000) des droits ; montant exact des frais médicaux (3 000) (RG-08, RG-52) |
| Date de paiement | ≤ aujourd'hui ; ≥ début de l'année académique − 60 jours |
| N° de reçu | obligatoire ; unique pour la banque (RG-18) |
| Banque | liste paramétrable (+ « Autre » avec saisie) |

## Actions
| Action | Profil | Effet |
| --- | --- | --- |
| Inscrire | GS | `POST /inscriptions` : crée `Inscription` dans une formation de l'année ouverte ; unique par étudiant et année (409 `DOUBLON`) ; journal `INSCRIPTION_CREEE` |
| Enregistrer un reçu | GS | `POST /inscriptions/{id}/paiements` ; journal `PAIEMENT_ENREGISTRE` ; situation recalculée ; si les droits valides atteignent le seuil de publication, levée des résultats retenus (`RETENUE_LEVEE`) et régularisation des moratoires validés (`MORATOIRE_REGULARISE`) dans la même transaction (RG-29, RG-30) |
| Certifier un reçu | GS | `POST /paiements/{id}/certifier` : date et nom de l'agent du service financier qui a certifié le reçu (RG-37b) ; une seule fois ; journal `PAIEMENT_CERTIFIE` |
| Demander l'annulation | GS | `POST /paiements/{id}/annuler`, motif obligatoire ; statut « annulation en attente » ; ne compte plus dans la situation qu'après validation ; journal `PAIEMENT_ANNULATION_DEMANDEE` |
| Valider l'annulation | RF | `POST /paiements/{id}/valider-annulation` : paiement ANNULE ; journal `PAIEMENT_ANNULE` ; jamais par l'auteur de la demande |
| Imprimer le reçu | GS | Dans le détail d'un reçu non annulé : `POST /editions` type `RECU_PAIEMENT` (F-42 E, F-44 E) ; reçu de la faculté toujours définitif, aperçu puis impression ou téléchargement |
| Certificat de scolarité | GS | Carte « Documents de l'étudiant » : `POST /editions` type `CERTIFICAT_SCOLARITE` ; permis si l'inscription est autorisée à composer au semestre 1 (RG-54), sinon bouton désactivé avec la raison |
| Relevé de notes | GS | Carte « Documents de l'étudiant » : `POST /editions` type `RELEVE_NOTES` ; permis si les droits de l'année sont soldés et les résultats non retenus (RG-55), sinon bouton désactivé avec le reste dû ; refus du serveur (résultats non calculés…) affiché dans la fenêtre |
| Refuser l'annulation | RF | `POST /paiements/{id}/refuser-annulation`, motif obligatoire : le reçu reste valide ; journal `PAIEMENT_ANNULATION_REFUSEE` |

## Messages
- « Le reçu n° 004512 de la banque UBA est déjà enregistré pour MBARGA Paul (matricule 26EM0412A), le 03/10/2026. »
- « Cet étudiant est déjà inscrit pour 2026-2027 en L1 Tronc commun. »

## Critères d'acceptation
1. Reçu en double (même banque, même numéro) refusé avec le nom de l'étudiant déjà concerné.
2. 25 000 payés → « Autorisé à composer au semestre 1 : oui ; semestre 2 : non » ; un reçu de 10 000, 30 000 ou 60 000 est refusé avec les montants permis (RG-08).
3. Un paiement annulé ne compte plus dans le total (E11) ; il reste visible, barré, avec motif.
4. Aucun bouton de suppression de paiement.
5. Saisie complète d'un reçu au clavier en moins de 30 secondes (Tab entre champs, Entrée pour valider).
6. Droits, arriérés et frais médicaux soldés → le bouton « Enregistrer un reçu » n'apparaît plus.
8. Un étudiant qui doit 25 000 FCFA sur 2026-2027 et s'inscrit en 2027-2028 voit l'arriéré sur sa situation ; un reçu imputé à 2026-2027 solde l'arriéré et lève la rétention de ses résultats de 2026-2027.

## Écarts (I1-09)
- **Situation** : `GET /inscriptions/{id}` (F-14) renvoie la situation de l'inscription (droits, frais de l'année, autorisations S1 / S2 avec leurs motifs, moratoires, résultats retenus non levés), les paiements de toutes les années et l'historique par année avec les arriérés (onglet « Toutes les années », RG-42). Un reçu s'impute à une année antérieure en l'enregistrant sur l'inscription de cette année-là.
- **Certification** (RG-37b) : il n'existe pas de profil « service financier » ; la scolarité (F-12 E) enregistre la date et le nom de l'agent qui a certifié le reçu. Action ajoutée à la fiche.
- **Refus d'une annulation** : ajouté (le responsable de la faculté peut ne pas valider) ; l'auteur d'une demande ne l'examine jamais lui-même, même s'il cumule les deux profils.
- **Frais médicaux** : un reçu FRAIS_MEDICAUX est refusé pour un nouvel étudiant (frais compris dans le bordereau de préinscription, RG-52) et quand les frais de l'année sont déjà payés ; l'annulation validée du seul reçu de frais remet les frais à « Non payés ».
- **Date de paiement** : la limite « début de l'année − 60 jours » est une règle de saisie de l'écran, écrite dans le service, et non un paramètre du jeu de règles.
- **Banque** : saisie libre (pas encore de liste paramétrable) ; l'unicité (banque, n° de reçu) ne tient pas compte des majuscules de la banque.
- **À venir** : message « Programme à générer et à faire valider (É-22) » et alerte RG-25 avec I1-12 ; critère 5 (saisie au clavier) relève de l'interface.

## Réalisation de l'interface (12/12/2026)

Style v3 (15/12/2026, DA-53) : en-tête de page avec phrase-résumé, cartes, titres en serif, badges en pastilles, champs arrondis ; phrase-résumé : l'aide tant qu'aucun étudiant n'est choisi, puis « versé sur dû » de l'année ; nom et grands montants en serif ; numéros de reçu en chasse fixe.

Correctifs d'ergonomie (15/12/2026) : la date de paiement du reçu se saisit en JJ/MM/AAAA ou au calendrier (`ChampDate`), bornée par les dates de l'année.

Interface branchée sur :

- `GET /inscriptions/{id}` (`SituationFinanciere`) ;
- `POST /inscriptions` ;
- `POST /inscriptions/{id}/paiements` ;
- `POST /paiements/{id}/annuler` et `POST /paiements/{id}/valider-annulation`.

Écarts avec la fiche et les maquettes V20 et V21 :

- **Recherche** : elle passe par `GET /etudiants?q=` (F-09 L), car il n'existe pas de recherche dédiée aux inscriptions. Un compte sans F-09 ne peut pas chercher.
- **Inscription** : la formation et le statut sont choisis par l'agent. Le serveur ne propose ni formation, ni statut, ni alerte d'arriéré ou de redoublement avant l'inscription.
- **Carte d'identité** : la date d'inscription remplace la date de naissance et le téléphone, que la situation ne renvoie pas.
- **Banque** : il n'y a pas de liste des banques sur le serveur. Le formulaire propose les banques déjà utilisées sur les reçus de l'étudiant, la plus récente d'abord, plus « Autre ».
- **Montants** (24/12/2026) : le serveur renvoie les montants permis (`droits.montantsRecu`, `historique[].montantsRecu`, `fraisAnnee.montantRecu`) ; l'écran n'offre que ceux-là. Si les reçus déjà enregistrés ne correspondent à aucune tranche, la fenêtre demande d'annuler d'abord le reçu erroné.
- **Résultats retenus** : seul leur nombre est affiché (session non détaillée).
- **Bandeau « programme à valider »** : il est lu sur `GET /inscriptions/{id}/programme` (F-58).
- **Refus d'une annulation** : `POST /paiements/{id}/refuser-annulation` et la certification d'un reçu (`POST /paiements/{id}/certifier`) existent côté serveur mais ne sont pas encore proposés à l'écran.

Pièces manquantes côté serveur :

- recherche d'inscriptions ;
- proposition d'inscription ;
- liste des banques.

## Documents de l'étudiant (16/12/2026)

Demande des utilisateurs : imprimer le reçu d'un paiement, le certificat de scolarité et le relevé de notes depuis la situation de l'étudiant. Une carte « Documents de l'étudiant » sous l'identité et la situation porte « Certificat de scolarité » et « Relevé de notes » ; le détail d'un reçu porte « Imprimer le reçu ». Ces actions n'apparaissent qu'avec F-42 E et F-44 E. Chacune ouvre une fenêtre (`?document=CERTIFICAT_SCOLARITE`, `RELEVE_NOTES` ou `recu-<paiement>`) qui fait produire le PDF par le serveur (barre d'avancement), l'affiche en entier, puis « Imprimer » ou « Télécharger ». Le document est dans la langue de l'interface. Les conditions de RG-54 et RG-55 sont rappelées par les boutons désactivés et vérifiées de nouveau par le serveur, qui donne sa raison dans la fenêtre.

## Recette du 28/12/2026 (points 5.7-a, 8.9-a)

- `/inscriptions?annulation=EN_ATTENTE` (lien « À faire » du responsable de la faculté) affiche les demandes d'annulation de reçu en attente (`GET /paiements/annulations`, F-13 V) : reçu, étudiant, montant, date et auteur de la demande, motif. Une ligne ouvre le reçu de l'étudiant, où l'annulation se valide ou se refuse avec un motif.
- La fenêtre « Inscrire » rappelle, avant l'enregistrement, la dernière année de l'étudiant (formation, statut, crédits obtenus, décision du jury, présence sur une liste d'admis signée) et son arriéré (`GET /inscriptions/rappel/{etudiantId}`, F-11 E). Simple rappel : le choix reste libre, un matricule bloqué reste refusé (RG-43).
