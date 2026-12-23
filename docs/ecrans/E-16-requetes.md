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

## État de réalisation (23/12/2026)
- Servi par l'API : `POST /requetes` (F-37 E), `GET /requetes` et `GET /requetes/{id}` (F-39 L, filtres session, matière, inscription, statut), `POST /requetes/{id}/traiter` (F-38 V, décision « Fondée » ou « Non fondée », motif obligatoire, version). Numéro `REQ-AAAA-NNNN`. Date limite : celle de la session, sinon date de publication + `delaiRequetesJours` du jeu de règles ; hors délai, refus avec la date (critère 2).
- Pas encore livré : l'écran lui-même ; la pièce jointe ; le conflit d'intérêt (RE enseignant de la matière) ; l'affichage des notes et des en-têtes non rattachés au traitement ; l'écriture de la nouvelle version de note et le recalcul d'une requête fondée (critère 1) : la décision et la note proposée sont enregistrées, la note n'est pas encore modifiée.
