# É-25 Moratoires et résultats retenus

- **Routes** : `/inscriptions/moratoires` ; `/sessions/:sessionId/retenues`
- **Profils** : GS (E saisie) ; RF (V validation, levée manuelle) ; RE (L) ; SJ (L)
- **Fonctions** : F-61, F-62
- **Règles** : RG-08, RG-09, RG-29, RG-30
- **Objectif** : enregistrer les moratoires accordés par le Doyen et suivre les étudiants dont les résultats ne sont pas publiés (« étudiants à ne pas afficher »).

> Valeurs PROVISOIRES (Q24) : seuil de publication = droits annuels ; moratoire validé par RF.

## Onglet « Moratoires »
`TableauListe` : matricule, nom, formation, référence de la décision, date, échéance, semestres couverts, montant différé, statut (`En attente de validation` : saisi, sans effet ; `Actif` : validé ; `Régularisé`, `Expiré`, `Annulé`, `Refusé`), validé par. Bouton GS « Nouveau moratoire » (modale : étudiant, référence, date de décision, échéance, semestres, montant différé, motif, pièce jointe facultative).

## Onglet « Résultats retenus » (par session publiée)
Liste interne : matricule, nom, formation, motif (`Non payé`, `Moratoire`), montant dû à la publication, montant payé depuis, statut (`Retenu`, `Levé le … (paiement)`, `Levé le … par …`). Bouton « Imprimer la liste des étudiants à ne pas afficher » (LISTE_RESULTATS_RETENUS, mention « USAGE INTERNE »).

## Actions
| Action | Profil | Effet |
| --- | --- | --- |
| Enregistrer un moratoire | GS | statut ACTIF, sans effet avant validation ; journal `MORATOIRE_SAISI` |
| Valider / refuser | RF | validation : effet sur l'autorisation à composer (RG-08/09), journal `MORATOIRE_VALIDE` ; refus (motif obligatoire) : statut `REFUSE`, jamais d'effet, journal `MORATOIRE_REFUSE` |
| Annuler | RF | motif obligatoire |
| Lever une retenue | RF | motif obligatoire ; levée automatique sinon dès que le seuil est atteint |

## Critères d'acceptation
1. Exemple E21 de bout en bout (moratoire → composition → publication → retenue → paiement → levée).
2. Un étudiant retenu n'apparaît ni sur la liste publiée, ni sur son relevé, ni sur la liste des admis affichée ; il apparaît sur le PV du jury.
3. La levée automatique se produit dans la transaction d'enregistrement du reçu qui atteint le seuil.
4. Moratoire échu sans paiement → statut EXPIRE à la date d'échéance (tâche quotidienne), retenue maintenue.
