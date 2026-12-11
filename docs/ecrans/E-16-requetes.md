# É-16 Requêtes

- **Route** : `/requetes`
- **Profils** : GS (E enregistrement) ; RE (V traitement) ; RF (L)
- **Fonctions** : F-37, F-38, F-39
- **Objectif** : enregistrer les réclamations des étudiants après publication et les traiter de façon traçable.

## Disposition
- `TableauListe` : n°, date, matricule, nom, session, matière, motif (extrait), statut, délai restant.
- Filtres : session, statut, matière.
- Bouton GS « Nouvelle requête » (modale) ; clic sur une ligne → fenêtre modale de traitement `lg` (RE), règle 9 du gabarit.

## Enregistrement (GS)
Étudiant (recherche), session (publiée uniquement), matière, motif (obligatoire), pièce jointe (PDF ou image, 5 Mo max). Refus si la date limite de la session est dépassée (message avec la date).

## Traitement (RE)
Affiche : notes TD et examen avec historique, et la liste interne « En-têtes non rattachés » de la session (anonymat, matricule tel qu'écrit, note) pour retrouver une copie dont le matricule a été mal écrit (rattachement avec motif, RG-39), n° d'anonymat de la copie (RE), décisions du jury appliquées. Décision : « Fondée » (saisie de la nouvelle note TD ou examen + motif) ou « Non fondée » (motif). Fondée → nouvelle version de note (motif = « Requête n° … »), recalcul automatique, journal.

Conflit d'intérêt : un RE qui est aussi enseignant de la matière ne peut pas traiter la requête (bouton désactivé : « Vous êtes enseignant de cette matière ; un autre responsable doit traiter cette requête. »).

## Critères d'acceptation
1. Requête fondée → nouvelle note visible dans É-14 et sur les éditions suivantes ; PV déjà édités inchangés (archives).
2. Requête hors délai refusée.
3. Historique complet visible : réception, traitement, ancienne et nouvelle note, auteurs.
