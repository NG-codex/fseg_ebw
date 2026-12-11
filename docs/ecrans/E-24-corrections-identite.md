# É-24 Corrections d'identité

- **Route** : `/etudiants/corrections`
- **Profils** : GS (E demande) ; RF (V validation) ; RE (L)
- **Fonctions** : F-65
- **Règles** : RG-35
- **Objectif** : corriger une donnée d'identité (orthographe du nom, date ou lieu de naissance…) de façon motivée et traçable.

## Disposition
- Liste des demandes : date, matricule, nom, champ, ancienne valeur, nouvelle valeur, motif, justificatif, statut, traité par.
- Modale « Nouvelle demande » (depuis É-06 ou ici) : champ à corriger (liste fermée, sans le matricule), nouvelle valeur, motif*, justificatif (PDF ou image).
- Clic sur une demande → fenêtre modale `lg` (règle 9 du gabarit) pour RF : comparaison avant/après, justificatif en aperçu, boutons « Valider » / « Rejeter » (motif).

## Critères d'acceptation
1. Après validation, l'étudiant porte la nouvelle valeur, `version + 1`, journal `IDENTITE_CORRIGEE` avec ancienne et nouvelle valeur.
2. Un relevé déjà édité garde l'ancienne valeur ; une réédition porte la nouvelle.
3. Une demande sur le matricule est impossible.
4. GS ne peut pas valider sa propre demande.
