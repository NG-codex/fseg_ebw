# É-07 Inscription et reçus de paiement

- **Route** : `/inscriptions` (liste) ; `/inscriptions/:id` (détail)
- **Profils** : GS (E) ; RF (V annulations, L) ; RE (L situation)
- **Fonctions** : F-11, F-12, F-13, F-14
- **Objectif** : enregistrer, à partir du reçu bancaire présenté par l'étudiant, chaque paiement de droits universitaires.

## Disposition
- Recherche rapide en haut : champ « Matricule ou nom » avec autocomplétion → ouvre le détail.
- **Détail** : carte identité (lecture), formation de l'année, encart « Situation » (droits universitaires : total payé, autorisé S1 oui/non, autorisé S2 oui/non — en texte, avec « par moratoire » le cas échéant ; **frais médicaux de l'année** : « Payés avec la préinscription », « Payés — reçu n° … » ou « Non payés », RG-52 ; résultats retenus en attente de paiement : liste des sessions concernées), lien « Moratoires » (É-25), tableau des paiements avec leur nature (droits universitaires, frais médicaux), bouton « Enregistrer un reçu » (nature à choisir ; frais médicaux proposés à 3 000 FCFA pour un ancien étudiant).
- Si l'étudiant n'a pas d'inscription pour l'année : bouton « Inscrire pour 2026-2027 » (formation pré-remplie depuis l'import, statut NOUVEAU / REDOUBLANT / PASSAGE_CONDITIONNEL). Pour un redoublant ou un passage conditionnel : message « Programme à générer et à faire valider (É-22) » ; seuils de droits selon RG-24 ; alerte RG-25 si le nombre maximal de redoublements est dépassé.

## Historique et arriérés (RG-42, demande A3)
Onglet « Toutes les années » : une ligne par inscription (année, formation, droits dus, payé, solde) et le total des arriérés ; détail des reçus par année. Bandeau orange à l'inscription d'un étudiant qui a un arriéré.

## Formulaire « Enregistrer un reçu » (modale)
| Champ | Règle |
| --- | --- |
| Tranche | entier ≥ 1, proposé = dernière tranche + 1 |
| Montant (FCFA) | entier > 0 |
| Date de paiement | ≤ aujourd'hui ; ≥ début de l'année académique − 60 jours |
| N° de reçu | obligatoire ; unique pour la banque (RG-18) |
| Banque | liste paramétrable (+ « Autre » avec saisie) |

## Actions
| Action | Profil | Effet |
| --- | --- | --- |
| Inscrire | GS | crée `Inscription` ; unique par étudiant et année |
| Enregistrer un reçu | GS | `POST /inscriptions/{id}/paiements` ; journal `PAIEMENT_ENREGISTRE` ; situation recalculée |
| Demander l'annulation | GS | motif obligatoire ; statut « annulation en attente » ; ne compte plus dans la situation qu'après validation |
| Valider l'annulation | RF | paiement ANNULE ; journal `PAIEMENT_ANNULE` |

## Messages
- « Le reçu n° 004512 de la banque UBA est déjà enregistré pour MBARGA Paul (matricule 26EM0412A), le 03/10/2026. »
- « Cet étudiant est déjà inscrit pour 2026-2027 en L1 Tronc commun. »

## Critères d'acceptation
1. Reçu en double (même banque, même numéro) refusé avec le nom de l'étudiant déjà concerné.
2. 15 000 + 10 000 → « Autorisé à composer au semestre 1 : oui ; semestre 2 : non » (E10).
3. Un paiement annulé ne compte plus dans le total (E11) ; il reste visible, barré, avec motif.
4. Aucun bouton de suppression de paiement.
5. Saisie complète d'un reçu au clavier en moins de 30 secondes (Tab entre champs, Entrée pour valider).
8. Un étudiant qui doit 25 000 FCFA sur 2026-2027 et s'inscrit en 2027-2028 voit l'arriéré sur sa situation ; un reçu imputé à 2026-2027 solde l'arriéré et lève la rétention de ses résultats de 2026-2027.
