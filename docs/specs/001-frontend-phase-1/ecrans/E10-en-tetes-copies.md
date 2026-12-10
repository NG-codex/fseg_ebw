# Fiche É-10 — Saisie des en-têtes de copies (anonymats)

| Rubrique | Valeur |
|---|---|
| Route | `/sessions/:sessionId/epreuves/:epreuveId/anonymats` ; panneaux `?panneau=sans-entete\|sans-autorisation\|non-rattaches` |
| Profils et droits | Opérateur de saisie des en-têtes (Écriture) ; responsable des examens (Validation, Écriture de l'impression) ; opérateur de saisie des notes : aucun accès |
| Fonctions | F-20, F-22 (F-21 « Générer les anonymats » désactivée : anonymats au composteur, question Q14) |
| Règles | RG-07, RG-18 (un numéro unique, une copie par étudiant), RG-19 (programme), RG-31 (double pointage), RG-39 (non-autorisés et matricules inconnus enregistrés) |
| Source | Dossier de conception 0.36, Livre 5, É-10 (pages 152 à 155) |
| Maquette | `maquettes/E10-V28-en-tetes.png` (dessinée pour le responsable des examens) |
| Documents produits | Liste de contrôle anonymat + matricule + nom ; LISTE_ANONYMATS (confidentielle) |
| Tâches | T325 à T359 |

## 1. Principe

Chaque feuille de composition porte un en-tête (matricule, noms et prénoms) à côté d'un numéro d'anonymat identique à celui du corps de la copie. Après l'épreuve, l'en-tête est détaché ; le corps part à la correction avec le seul numéro. Ici on saisit les en-têtes : numéro → matricule.

## 2. Interface (maquette V28)

### 2.1 En-tête de page

| Ordre | Élément | Détail exact |
|---|---|---|
| 1 | Fil d'Ariane | « Accueil / Sessions d'examen / Saisie des en-têtes de copies » |
| 2 | Titre | « Saisie des en-têtes de copies » |
| 3 | Carte de contexte | listes compactes sur une ligne : Cycle (« LIC – Licence »), Niveau (« LIC1 – Licence 1 »), Spécialité (« SEG – Sciences… »), UE (« APE1402 – A… »), Matière (« POE1401 – A… »), Session (« Normale »), Semestre (« 2 ») ; à droite badge vert contour « Intervalle : 0401 à 0702 » et dessous « 302 autorisés · 187 en-têtes saisis · 115 restants » ; `BadgeEtatSession` (Ouverte ou Saisie requis) |

### 2.2 Colonne gauche — carte de saisie

| Ordre | Élément | Détail exact |
|---|---|---|
| 1 | En-tête de carte | icône + « En-tête de copie · POE1401 – Analyse économique I » ; à droite « Saisie rapide au clavier » |
| 2 | Champs | « N° d'anonymat » (grand champ, police 20 pixels, chiffres tabulaires, focus initial, bordure vert foncé) ; « Matricule » (grand champ, gras) |
| 3 | Encart d'identification | fond vert pâle : « Étudiant identifié (comparer au nom manuscrit sur la copie) » puis « NGONO Marie – Licence 1 SEG » (gras, 18 pixels) ; à droite badge « ✓ Autorisée à composer » ou badge orange « Non autorisé » |
| 4 | Aide | « Appuyez sur Entrée pour enregistrer et passer à l'en-tête suivant. » |
| 5 | Bouton | « ← Enregistrer et passer à l'en-tête suivant (Entrée) » (plein) |

Sous la carte, pile de bandeaux de retour (le plus récent en haut, trois au plus) :

| Cas | Bandeau | Texte exact |
|---|---|---|
| Numéro déjà saisi | erreur (refus) | « Refus : Anonymat 0588 déjà saisi » |
| Étudiant ayant déjà un numéro | erreur (refus) | « Refus : Cet étudiant a déjà l'anonymat 0412 pour cette épreuve » |
| Non autorisé | avertissement (enregistré) | « Étudiant non autorisé à composer : copie enregistrée, résultats retenus jusqu'au paiement » |
| Matricule inconnu | erreur pâle (enregistré) | « Matricule 26EM0731A inconnu : en-tête placé dans les en-têtes non rattachés » |
| Hors intervalle | avertissement (enregistré après confirmation) | « Le numéro 0803 est hors de l'intervalle 0401 à 0702. Confirmez avec Entrée ou corrigez. » |

### 2.3 Tableau « 5 derniers en-têtes saisis » (sous la colonne gauche)

En-tête « 5 derniers en-têtes saisis » ; à droite « Annulation avec motif obligatoire (aucune suppression) ». Colonnes : Anonymat (vert), Matricule, Nom (« Matricule inconnu » en gris italique le cas échéant), Signalement (badge « Non rattaché » rouge, « Non autorisé » or, ou « — »), Action (« Annuler », contour rouge, responsable des examens seulement).

**Règle de séparation (critères 1 et 6)** : ce tableau, qui relie numéro et étudiant, n'est rendu que pour un utilisateur qui a F-20 V (responsable des examens). Pour l'opérateur de saisie des en-têtes, il est remplacé par une carte « Derniers numéros attribués » à une seule colonne (Anonymat) et le compteur. La réponse du serveur pour l'opérateur ne contient d'ailleurs que `numeroAnonymat` et `aNote`.

### 2.4 Colonne droite

Carte « Anomalies et restes à saisir », trois lignes cliquables (chevron) qui ouvrent chacune une fenêtre lg :

| Ligne | Style | Contenu de la fenêtre | Visible pour |
|---|---|---|---|
| « Étudiants sans en-tête (115) » | neutre | liste des inscrits du programme sans copie : matricule, nom, autorisé oui ou non | opérateur et responsable des examens |
| « Composés sans autorisation (4) » | or | liste : anonymat, matricule, nom, reste à payer | responsable des examens ; l'opérateur voit seulement le nombre |
| « En-têtes non rattachés (2) » | rouge | liste : anonymat, matricule tel qu'écrit ; action « Rattacher » (responsable des examens, avec motif) | responsable des examens et gestionnaire de scolarité |

Carte « Liste de contrôle » : en-tête avec badge rouge contour « 🔒 CONFIDENTIEL » ; bouton plein « Imprimer la liste de contrôle anonymat + matricule + nom » ; bouton contour « Associations pointées » (case de pointage RG-31, F-25 E, ouvre une confirmation qui enregistre date et auteur ; une fois pointé, le bouton devient « ✓ Associations pointées le 12/12/2026 par M. Ondoa »).

### 2.5 Plage de numéros (repris de l'écran 401 de SYGETU)

Dans la carte de contexte, bouton « Définir l'intervalle » (responsable des examens) ouvrant une fenêtre md : « Premier numéro », « Dernier numéro », effectif calculé affiché (« Effectif : 142 »), option « Générale » ou « Par spécialité ». La plage sert seulement à signaler un numéro hors plage ; l'application ne génère aucun numéro.

## 3. Mode clavier (séquence exacte)

1. Focus dans « N° d'anonymat ». L'opérateur tape le numéro, Entrée.
2. Le serveur est interrogé (`GET /epreuves/{id}/copies?numero=`) : si le numéro existe, bandeau de refus, le champ reste sélectionné.
3. Focus dans « Matricule ». L'opérateur tape, Entrée.
4. L'interface appelle `GET /epreuves/{id}/inscrits?matricule=` et affiche l'encart d'identification (nom, niveau, autorisation) ou « Aucun étudiant ne correspond à ce matricule. ».
5. Entrée à nouveau : `POST /epreuves/{id}/copies` `{ numeroAnonymat, matricule }` ; réponse : copie créée et signalements ; bandeau de retour ; champs vidés ; focus dans « N° d'anonymat ».

Variante « recherche » (fiche, colonne gauche) : champ « Matricule ou nom de l'étudiant » avec autocomplétion sur les inscrits dont le programme contient la matière (non-autorisés avec badge « Non autorisé »), champ « N° d'anonymat », bouton « Associer ». Séquence : matricule → Entrée → numéro → Entrée. Bascule entre les deux variantes par un contrôle segmenté « Numéro d'abord | Étudiant d'abord » au-dessus de la carte (préférence mémorisée).

## 4. Actions

| Action | Droit | Condition | Appel | Effet | Invalide |
|---|---|---|---|---|---|
| Enregistrer un en-tête | F-20 E | session Ouverte ou Saisie | `POST /epreuves/{id}/copies` | copie créée | `['epreuves', id, 'copies']`, `['epreuves', id, 'compteurs']` |
| Annuler une association | F-20 V | aucune note sur la copie | `ConfirmationSensible` avec motif → `POST /copies/{id}/annuler` | ligne barrée, motif et auteur visibles | idem |
| Rattacher un en-tête non rattaché | F-20 V | — | fenêtre md : étudiant + motif → `POST /copies/{id}/rattacher` | signalement levé | idem |
| Imprimer la liste de contrôle | F-22 E | — | `POST /editions` `{ type: 'LISTE_ANONYMATS', parametres: { epreuveId } }` | PDF portant « CONFIDENTIEL — Responsable des examens » | — |
| Associations pointées | F-25 E | toutes les copies saisies | `POST /epreuves/{id}/pointage-associations` | date et auteur affichés | `['sessions', sessionId, 'controle']` |
| Définir l'intervalle | F-20 V | — | `PUT /epreuves/{id}/intervalle` | badge mis à jour | `['epreuves', id]` |

Aucune action « Supprimer » n'existe (critère 9).

## 5. Messages particuliers

- L'utilisateur qui a saisi des en-têtes de cette épreuve et qui ouvre la saisie des notes de la même épreuve (É-11) reçoit, sur É-11, la page « Vous avez saisi les en-têtes de cette épreuve : vous ne pouvez pas en saisir les notes (séparation anonymat / notes). » (critère 5 ; réponse 403 `SEPARATION_ANONYMAT`).

## 6. Critères d'acceptation et tests

| Identifiant | Critère | Niveau | Titre du test |
|---|---|---|---|
| CA-E10-01 | Opérateur : aucune correspondance numéro ↔ étudiant hors de l'en-tête en cours (réponse et rendu) | Unitaire (schéma de réponse de l'opérateur) + fonctionnel | « É-10 critère 1 — séparation pour l'opérateur » |
| CA-E10-02 | Numéro en double : « Le numéro 0457 est déjà attribué dans cette épreuve. » (ou le bandeau de refus de V28) | Unitaire | « É-10 critère 2 — numéro en double » |
| CA-E10-03 | Non autorisé : en-tête accepté, signalement orange | Unitaire | « É-10 critère 3 — non autorisé » |
| CA-E10-04 | Matricule inconnu : accepté, visible dans « En-têtes non rattachés » | Unitaire + fonctionnel | « É-10 critère 4 — matricule inconnu » |
| CA-E10-05 | Saisisseur des en-têtes bloqué sur la saisie des notes de la même épreuve | Fonctionnel | « É-10 critère 5 — séparation des saisies » |
| CA-E10-06 | Opérateur : voit le nom de l'en-tête en cours, pas la liste cumulée | Unitaire | « É-10 critère 6 — liste réservée » |
| CA-E10-07 | Liste imprimée confidentielle | Unitaire (paramètres) + édition | « É-10 critère 7 — mention confidentielle » |
| CA-E10-08 | Intervalle 0401–0542 : effectif 142 | Unitaire | « É-10 critère 8 — intervalle » |
| CA-E10-09 | Aucune suppression ; annulation visible avec motif et auteur | Unitaire | « É-10 critère 9 — annulation tracée » |
| CA-E10-10 | Opérateur de saisie des notes : « Accès refusé », même par l'adresse | Unitaire + fonctionnel | « É-10 critère 10 — accès refusé » |
| CA-E10-11 | Séquence clavier complète (numéro, Entrée, matricule, Entrée, Entrée) sans souris, 20 en-têtes | Fonctionnel `@phase1` | « É-10 critère 11 — saisie au clavier » |
| CA-E10-12 | Conformité à V28 (vue du responsable des examens) | Fonctionnel (comparaison visuelle) | « É-10 critère 12 — maquette V28 » |
