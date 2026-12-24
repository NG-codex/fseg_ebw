# É-21 Paramètres de l'établissement

- **Route** : `/parametrage/etablissement`
- **Profils** : GS (E) ; RF (V) ; RE (L)
- **Fonctions** : F-57, F-68
- **Objectif** : définir une fois l'identité qui apparaît sur tous les documents : en-tête, pied de page, logos, signataires.

## Disposition
- Gauche : formulaire.
- Droite : **aperçu en direct** de l'en-tête et du cartouche sur une page de PV fictive (gabarit PV_UE avec données d'exemple).
- Bas : historique des versions (version, date d'effet, auteur, validé par, « Voir »).
- Aperçu : `POST /etablissement/apercu` (brouillon en cours et type de document) renvoie en phase 1 les **données** de l'aperçu (en-tête, signataires, pied de page et mention du type, éléments automatiques actifs et leur position) ; l'image rendue vient de `POST /etablissement/apercu/rendu?format=png|pdf` (même corps, F-57 L) : PNG de la première page ou PDF A4 d'une page d'exemple (gabarit des listes en attendant le gabarit PV), avec l'en-tête, le cartouche, les signataires et le pied du type choisi, filigrane « APERÇU ».

## Champs
| Champ | Règle |
| --- | --- |
| Langue de saisie | français (par défaut) ou anglais : les textes se saisissent dans cette langue, l'autre est traduite automatiquement (RG-41) |
| Nom de l'université, nom de la faculté | obligatoires, dans la langue de saisie ; traduction affichée aussitôt à côté, corrigeable |
| Sigles université / faculté | obligatoires, majuscules (non traduits) |
| Lignes d'en-tête | 1 à 8 lignes dans la langue de saisie, casse conservée, 80 caractères au plus par ligne, chaque ligne avec sa traduction (même nombre de lignes dans les deux langues). Exemple constaté : « RÉPUBLIQUE DU CAMEROUN », « Paix – Travail – Patrie », « UNIVERSITÉ D'EBOLOWA », « FACULTÉ DES SCIENCES ÉCONOMIQUES ET DE GESTION ». En face de chaque ligne, sa traduction (« REPUBLIC OF CAMEROON », « Peace – Work – Fatherland », « THE UNIVERSITY OF EBOLOWA », « FACULTY OF ECONOMICS AND MANAGEMENT ») avec une pastille d'origine : « Glossaire », « Traduction automatique — à relire » ou « Corrigée » ; bouton « Corriger » sur chaque ligne |
| Disposition | « Français à gauche · logo au centre · anglais à droite » (par défaut, modèle des documents de la faculté) ou « logo · texte · logo » |
| Logo central (ou logos gauche et droit selon la disposition) | PNG ou JPG, 2 Mo max, 300 × 300 px min (format et dimensions contrôlés par le serveur sur le contenu du fichier, `POST /etablissement/logos`) ; aperçu ; recadrage carré proposé ; servi sans connexion (page de connexion) |
| Second logo central (facultatif) | Imprimé sous le premier, au centre de l'en-tête (consigne du 23/12/2026 : université en haut, faculté en dessous) ; laisser vide pour un seul logo |
| Ligne de coordonnées | Imprimée sous l'en-tête : « BP 118 Ebolowa \| Tél. … \| Email : … » |
| Pied de page commun | 0 à 3 lignes dans la langue de saisie (adresse, boîte postale, téléphone, courriel, site), traduites automatiquement comme l'en-tête ; même disposition (français à gauche, anglais à droite) ou une seule ligne centrée |
| Mentions de pied par type de document | pour chaque type (PV des notes, PV de synthèse, relevé, attestation, listes…) : une mention facultative, en deux langues ; ex. relevé : « Il n'est délivré qu'un seul exemplaire du présent relevé. Toute rature ou surcharge l'annule. » |
| Éléments automatiques du pied | cases à cocher et position : pagination « Page x/y », date d'édition, référence de l'exécution de calcul, version de l'en-tête, empreinte du document définitif |
| Signataires par type de document | pour chaque type de PV et relevé : liste ordonnée de (qualité*, qualité en anglais*, nom), 6 au plus ; ex. PV_UE : « Le Président du jury », « Le Doyen » ; la qualité sera traduite automatiquement comme l'en-tête (« The Dean ») ; saisie à la main en phase 1 |
| Date d'effet | ≥ aujourd'hui |

## Onglet « Glossaire de traduction » (F-68)
Liste des traductions mémorisées : texte source, langue, traduction, origine, relue (oui / non), modifiée par, le. Filtres « À relire », « Corrigées ». Correction en ligne ; aucune suppression (une traduction se remplace). Sert aussi aux intitulés d'UE et de matières (É-03).

## Actions
| Action | Profil | Effet |
| --- | --- | --- |
| Enregistrer le brouillon | GS | nouvelle version non en vigueur (`POST /etablissement/versions`) ; un brouillon se modifie par `PATCH` avec le contenu complet du formulaire et la version lue |
| Soumettre | GS | en attente de validation |
| Valider | RF | devient la version en vigueur à la date d'effet (aussitôt si elle est arrivée, sinon à la première consultation qui la suit) ; l'ancienne reste dans l'historique ; un avertissement rappelle les lignes « Traduction automatique — à relire » (non bloquant) |
| Demander une correction | RF (F-77 E), motif obligatoire | demande de correction de l'établissement (É-30, RG-57) ; si une version attend la validation, elle redevient aussitôt un brouillon que la scolarité corrige puis soumet de nouveau ; un bandeau au-dessus du formulaire montre le numéro de la demande, son motif, son auteur et sa date, avec le lien « Voir la demande » ; journal `ETABLISSEMENT_RENVOYE`. Aucun bouton « Renvoyer en brouillon » |
| Corriger une traduction | GS | met à jour la ligne et le glossaire (F-68) ; la correction sert ensuite partout |

## Critères d'acceptation
1. Aucune édition ne contient d'en-tête écrit dans un gabarit : tous les documents changent après validation d'une nouvelle version (test sur 3 types de documents).
2. Un PV définitif archivé garde la version d'en-tête utilisée à son édition (`DocumentEdite.etablissementId`).
3. Logo de 150 × 150 px refusé avec le message « Image trop petite : 300 × 300 pixels minimum pour une impression nette. ».
4. Le texte n'est jamais coupé dans l'aperçu pour 8 lignes d'en-tête de 60 caractères.
*Les critères 5, 6 et 8 relèvent d'une évolution ultérieure (traduction automatique) ; d'ici là, la colonne anglaise se saisit à la main.*
5. En saisissant « RÉPUBLIQUE DU CAMEROUN », l'aperçu affiche aussitôt « REPUBLIC OF CAMEROON » dans la colonne de droite, avec la pastille « Glossaire » ; sans Internet.
6. Une ligne inconnue du glossaire est traduite par le moteur local (pastille « à relire ») ; si le moteur est arrêté, la ligne est recopiée et marquée « À traduire », sans bloquer l'enregistrement.
7. Disposition par défaut : colonne française à gauche, logo au centre, colonne anglaise à droite ; identique sur l'aperçu et sur un PV édité.
8. Avec la langue de saisie « anglais », la colonne française est produite par traduction et reste à gauche.
9. Le pied de page n'est jamais écrit dans un gabarit : modifier une ligne du pied commun ou la mention d'un type de document change toutes les éditions suivantes de ce type ; un document définitif déjà archivé garde son pied d'origine.
10. L'aperçu montre le pied de page du type de document choisi dans une liste (PV des notes, relevé…), avec ses éléments automatiques.
11. Une version soumise erronée n'oblige pas le Doyen à la valider : sa demande de correction la renvoie en brouillon ; la scolarité voit la demande dans « Demandes de correction », « Ouvrir l'établissement » la mène au brouillon, modifiable, avec le motif en bandeau ; elle corrige, soumet de nouveau et marque la demande traitée ; aucun document ne change entre-temps. Sans version soumise, la demande ne change aucune version.

## Réalisation de l'interface (12/12/2026)

Style v3 (15/12/2026, DA-53) : en-tête de page avec phrase-résumé, cartes, titres en serif, badges en pastilles, champs arrondis ; phrase-résumé (version en vigueur, en cours ou première) à la place de la ligne de version ; lignes traduites et aperçu au style commun.

Écran porté sur `/etablissement/versions` (liste, création, `PATCH`, `soumettre`, `valider`), `/etablissement/logos` (dépôt), lecture publique du logo déposé et `/etablissement/entete-public` (en-tête de l'écran de connexion et du menu). Écarts :

- **Onglet « Glossaire de traduction » (F-68)**, pastilles d'origine (glossaire, moteur, saisie) et « Corriger » : absents, le serveur n'a pas de module `traductions` (version 1.1). Les deux langues se saisissent à la main.
- **Aperçu** en direct construit dans l'interface à partir de la saisie en cours (critère 5 : aussitôt, sans aller-retour). Depuis le 14/12/2026, le bouton « Aperçu imprimé » sous l'aperçu ouvre la page d'exemple rendue par le serveur à partir du brouillon en cours : image de `POST /etablissement/apercu/rendu?format=png`, téléchargement du PDF A4 (`format=pdf`), et données que le serveur imprime pour le type choisi (`POST /etablissement/apercu` : signataires, mention et éléments automatiques du pied).
- **Contrôles des logos** (format, taille, dimensions) et de la date d'effet faits par le serveur ; l'interface affiche son message. Seul le contrôle « date d'effet passée » est aussi fait avant l'envoi.
- Statut affiché : Brouillon, Soumise, Validée, En vigueur, Remplacée (une version validée antérieure à celle en vigueur).
- Disposition du pied : « Deux colonnes » ou « Centrée ».

## Documents de l'étudiant (16/12/2026)

Les types « Certificat de scolarité » et « Reçu de paiement » s'ajoutent aux signataires et aux mentions de pied de page. Sans signataire paramétré, le certificat et le relevé sont signés « Le Doyen » et le reçu « Le service de la scolarité » (textes du catalogue).
