# É-23 Préinscription

- **Routes** : `/preinscription/campagnes` ; `/preinscription/dossiers` (liste des dossiers) ; `/preinscription/preinscrits` (liste des étudiants préinscrits) ; `/preinscription/dossiers/nouveau` ; `/preinscription/dossiers/:id`
- **Profils** : GS (E saisie, contrôle, validation, campagne) ; RF (V ouverture de campagne, L) ; RE (L)
- **Fonctions** : F-63, F-64, F-66
- **Règles** : RG-32 à RG-36
- **Objectif** : créer et contrôler les dossiers des candidats, puis attribuer le matricule et créer la fiche étudiant.

> Périmètre ajouté le 27/11/2026, révisé le 08/12/2026. La préinscription se fait en ligne sur le site de l'université ; la faculté reprend, **candidat par candidat**, le **fichier numérique de sa fiche de préinscription, téléchargé depuis le site** (aucune numérisation, pas de fichier complet des préinscrits), lecture du texte du fichier (sans OCR) ou du **code QR de la fiche papier à la douchette**, proposée champ par champ avec le numéro de dossier de l'université, vérification et confirmation par l'agent (canal FICHE_NUMERIQUE, 82-B.5) ; saisie manuelle toujours possible. La réception par l'API de l'université (canal API_UNIVERSITE) viendra plus tard (82-C).

## Campagne (une par année)
Formulaire : dates d'ouverture et de fermeture, niveaux/filières/spécialités ouverts, pièces exigées (type, libellé, obligatoire), gabarit du matricule avec aperçu (« 26EM0001A »). Ouverture validée par RF. Hors des dates, aucun nouveau dossier.

## Liste des dossiers
`TableauListe` : n° de dossier, noms et prénoms, date de naissance, niveau et filière demandés, statut, pièces (« 4/5 »), badge « Doublon possible », date. Filtres : statut, niveau, filière, doublons.

## Liste des étudiants préinscrits
Vue des dossiers **validés** d'une campagne, c'est-à-dire des candidats qui ont reçu leur matricule. Elle sert à suivre leur passage à l'inscription administrative et à produire la liste officielle des préinscrits.
- **Compteurs** : préinscrits, dont inscrits pour l'année et non encore inscrits ; répartition par niveau, spécialité et sexe.
- **`TableauListe`** : matricule, noms et prénoms, sexe, date et lieu de naissance, niveau et spécialité, diplôme d'accès, date de validation, état d'inscription (« Non inscrit » / « Inscrit le JJ/MM/AAAA »), badge « Correction d'identité en cours ».
- **Filtres** : campagne, niveau, filière, spécialité, sexe, état d'inscription, période de validation ; recherche par matricule ou nom (sans accents ni casse).
- **Actions** : ouvrir le dossier ; réimprimer la fiche de préinscription ; « Inscrire » (ouvre É-07 sur l'étudiant, si non inscrit) ; imprimer la liste des préinscrits (LISTE_PREINSCRITS, PDF avec en-tête, tri par niveau puis par nom) ; exporter en Excel.
- **Profils** : GS (E) ; RF, RE (L).

## Dossier (saisie au guichet en un seul écran, au clavier)
Fenêtre modale plein écran (règle 9 du gabarit), ouverte par « Nouveau dossier » ou depuis la liste ; tous les champs restent sur une seule vue et se parcourent au clavier.
1. **Identité** : noms*, prénoms*, date* et lieu* de naissance, sexe*, nationalité*, région, département, téléphone, courriel, photo.
2. **Diplôme d'accès** : diplôme (ex. « BAC C », « BAC FIG »), année d'obtention, mention, ou diplôme d'accès (Master, équivalence) — mêmes champs que le registre Excel actuel (« MODÈLE FICHIER PRÉINSCRIPTION »).
3. **Choix** : niveau*, filière*, spécialité (si niveau ≥ 3).
4. **Pièces** : pour chaque pièce exigée : dépôt du fichier (PDF ou image, 5 Mo max), case « Conforme », remarque. Pièces proposées par défaut (liste à confirmer, Q32) : formulaire de préinscription, acte de naissance, carte d'identité, diplôme ou attestation du BAC, relevé de notes du BAC, diplôme d'accès (Master), photos, **reçu de paiement délivré par la banque**. Pour le reçu : banque, n° de reçu, date et montant, contrôlés selon RG-37 (« Ce reçu a déjà été utilisé pour le dossier P26-0412. »).
5. **Décision** : boutons selon le statut (tableau ci-dessous).

Pendant la saisie, la recherche de doublons (RG-36) affiche en encart les étudiants ou dossiers proches (« MBARGA Paul, né le 12/03/2007 — matricule 25EM0412A »).

## Actions
| Action | Profil | Condition | Effet |
| --- | --- | --- | --- |
| Enregistrer le brouillon | GS | campagne ouverte | statut BROUILLON |
| Soumettre | GS | champs obligatoires remplis | SOUMIS ; n° de dossier attribué |
| Déclarer incomplet | GS | SOUMIS | INCOMPLET + motif ; liste des pièces manquantes imprimable |
| Rejeter | GS | SOUMIS ou INCOMPLET | REJETE + motif (`ConfirmationSensible`) |
| Valider et attribuer le matricule | GS | SOUMIS, pièces obligatoires conformes, doublon traité | RG-34 : matricule, `Etudiant`, journal `DOSSIER_VALIDE` ; édition proposée de la fiche de préinscription |
| Rattacher à un étudiant existant | GS | doublon confirmé | dossier VALIDE lié à l'étudiant existant, sans nouveau matricule |
| Éditer la fiche de préinscription | GS | VALIDE | PDF FICHE_PREINSCRIPTION avec en-tête paramétré, photo, matricule |

## Messages
- « Matricule 26EM0137A attribué à NGONO Marie. »
- « Validation impossible : pièce « Relevé de notes du BAC » non conforme. »
- « Doublon possible avec ABENA Jean (matricule 25EM0098A, né le 04/05/2006). Confirmez qu'il s'agit d'une autre personne ou rattachez le dossier. »

## Critères d'acceptation
1. Deux validations simultanées ne produisent jamais le même matricule (test de concurrence sur 50 validations parallèles).
2. Le matricule suit le gabarit de la campagne ; aucun numéro réutilisé, même après rejet ou annulation.
3. Un dossier REJETE ou INCOMPLET garde son motif et son historique ; aucune route DELETE.
4. Dossier avec doublon possible : validation refusée tant que GS n'a pas confirmé (motif) ou rattaché.
5. L'étudiant créé apparaît dans É-06 et peut être inscrit (É-07) immédiatement.
6. Saisie complète d'un dossier sans souris en moins de 3 minutes (hors numérisation des pièces).
7. Un bordereau déjà utilisé pour un autre dossier est refusé ; la validation du dossier ne crée aucun paiement de droits universitaires (RG-37).
8. La liste des préinscrits ne contient que les dossiers VALIDE de la campagne ; un dossier rattaché à un étudiant existant y figure avec le matricule de cet étudiant.
9. Après l'inscription d'un préinscrit (É-07), son état passe à « Inscrit le … » sans rechargement manuel ; le filtre « Non inscrit » permet de relancer les candidats qui ne se sont pas inscrits.
10. L'édition LISTE_PREINSCRITS reproduit exactement les filtres de l'écran et totalise les effectifs par niveau et spécialité.

## Évolutions (Q77 suspendue ; Q78 en phase 3)
- Filtre « Origine » de la liste des dossiers : Guichet, Hors ligne (avec le portable et le site), et filtre « En conflit » pour les dossiers synchronisés dont un contrôle a échoué au retour (É-28, RG-48).
- Dans la saisie d'un dossier, panneau « Lire le dossier numérique » : dépôt des pièces numérisées du candidat, valeurs proposées à vérifier (É-29, F-73, RG-49).
