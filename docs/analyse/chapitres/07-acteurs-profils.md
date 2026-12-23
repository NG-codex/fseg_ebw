# Acteurs et profils d'utilisateurs

## Profils des acteurs utilisateurs

Les profils sont des propositions soumises à la FSEG ; ils peuvent être modifiés ou complétés sans développement. Leurs droits fonction par fonction sont donnés plus bas, dans la matrice rôle × fonction.

### Acteur A1 — Administrateur système (ADM)

| Rubrique | Description |
| --- | --- |
| Qui | CISI ; CENADI pendant le déploiement |
| Mission | Gérer les comptes et les profils, surveiller les sauvegardes et le journal, exploiter le serveur |
| Actions principales | Créer, désactiver, réactiver, supprimer un compte ; affecter les profils ; réinitialiser un mot de passe ; débloquer un compte ; consulter le journal ; lancer et vérifier les sauvegardes |
| Ne peut pas | Voir ou modifier une note, un paiement ou un dossier d'étudiant |
| Besoins clés | Gestion simple des comptes ; alertes sur les sauvegardes ; journal consultable par utilisateur et par période |
| Cas d'utilisation | UC-09, UC-10 |

### Acteur A2 — Gestionnaire de scolarité (GS)

| Rubrique | Description |
| --- | --- |
| Qui | CISI et bureau des inscriptions, transferts et statistiques |
| Mission | Préparer l'année, accueillir les candidats, inscrire les étudiants, suivre les paiements, éditer les documents de scolarité |
| Actions principales | Paramétrage de l'année et des maquettes ; affectations des enseignants ; préinscription et matricule ; inscriptions ; reçus ; moratoires ; programmes ; corrections d'identité ; éditions et statistiques |
| Ne peut pas | Saisir des notes d'examen ; lever l'anonymat ; publier des résultats |
| Besoins clés | Saisie rapide au guichet ; contrôle automatique des doublons et des reçus ; listes prêtes à imprimer |
| Cas d'utilisation | UC-01, UC-02, UC-11, UC-12, UC-13, UC-16, UC-17, UC-18, UC-21 |

### Acteur A3 — Opérateur de saisie des en-têtes (OSE)

| Rubrique | Description |
| --- | --- |
| Qui | Agent de la CISI |
| Mission | Saisir le lien entre numéro d'anonymat et matricule à partir des en-têtes détachés ; saisir les notes de TD |
| Actions principales | Saisie des en-têtes par épreuve ; impression de la liste anonymats-noms pour la commission ; saisie des notes de TD |
| Ne peut pas | Voir ou saisir une note d'examen ; cumuler le profil OSN |
| Besoins clés | Saisie au clavier sans souris ; contrôle immédiat du matricule (inscrit, autorisé) |
| Cas d'utilisation | UC-03, UC-14, UC-22 |

### Acteur A4 — Opérateur de saisie des notes (OSN)

| Rubrique | Description |
| --- | --- |
| Qui | Autre agent de la CISI |
| Mission | Saisir les notes d'examen par numéro d'anonymat, depuis les fiches de report, sans connaître l'identité des étudiants |
| Actions principales | Saisie des notes par épreuve ; impression de la liste anonymats-notes |
| Ne peut pas | Voir une identité avant la levée de l'anonymat ; cumuler les profils OSE ou RE |
| Besoins clés | Grille de saisie rapide ; signalement immédiat d'un numéro hors plage |
| Cas d'utilisation | UC-04, UC-22 |

### Acteur A5 — Responsable des examens (RE)

| Rubrique | Description |
| --- | --- |
| Qui | Commission désignée par le Doyen, avec la CISI |
| Mission | Conduire les sessions : contrôler les saisies, lever l'anonymat, calculer, publier, traiter les requêtes |
| Actions principales | Validation des notes de TD ; double contrôle ; levée de l'anonymat ; calcul ; préparation de la délibération ; publication ; requêtes ; PV |
| Ne peut pas | Saisir les notes d'examen (séparation des tâches) |
| Besoins clés | Tableau de suivi de la session ; blocage tant qu'un contrôle manque ; recalcul fiable après requête |
| Cas d'utilisation | UC-05, UC-06, UC-07, UC-08, UC-15, UC-19 |

### Acteur A6 — Secrétaire du jury (SJ)

| Rubrique | Description |
| --- | --- |
| Qui | Agent de la CISI |
| Mission | Enregistrer les décisions du jury pendant la séance |
| Actions principales | Saisie des bornes par matière ; date et composition du jury de synthèse ; éléments signés |
| Besoins clés | Écran lisible en projection ; effet de chaque borne visible avant validation |
| Cas d'utilisation | UC-06, UC-19 |

### Acteur A7 — Enseignant (ENS)

| Rubrique | Description |
| --- | --- |
| Qui | Enseignants de la FSEG, selon leurs affectations validées |
| Mission | Suivre les effectifs et les résultats de ses matières |
| Actions principales | Consultation de ses matières, effectifs et résultats publiés |
| Ne peut pas | Saisir ou modifier une note (les notes passent par la fiche de report et la CISI) |
| Cas d'utilisation | UC-09, UC-12 (consultation) |

### Acteur A8 — Responsable de la faculté (RF)

| Rubrique | Description |
| --- | --- |
| Qui | Doyen, qui consulte tout ; chef de la cellule informatique, qui valide les opérations sensibles (réponse du 06/12/2026) |
| Mission | Valider les opérations sensibles, piloter la faculté |
| Actions principales | Validation des règles, des maquettes, des affectations, des moratoires, des corrections d'identité, des blocages, des profils sensibles, des publications ; tableau de bord de pilotage |
| Besoins clés | Vue d'ensemble sur un écran ; opérations en attente de validation mises en évidence |
| Cas d'utilisation | UC-07, UC-17, UC-18, UC-20 |

Les membres du jury et de la commission de contrôle n'ont pas de compte : ils travaillent sur les documents imprimés par l'application. Les étudiants n'ont pas d'accès direct à l'application.

## Principes fondateurs du modèle de contrôle d'accès

L'accès repose sur des profils attribués à des comptes nominatifs, selon sept principes.

1. **Moindre privilège** : chaque utilisateur n'a que les droits nécessaires à sa mission.
2. **Comptes nominatifs** : un compte par personne, jamais partagé ; toute action est attribuable à son auteur.
3. **Séparation des tâches** : celui qui relie anonymat et matricule ne saisit pas les notes ; celui qui saisit une note n'est pas celui qui la contrôle, lève l'anonymat ou publie (matrice de compatibilité ci-dessous).
4. **Périmètre** : un profil peut être limité à certains niveaux, filières, matières ou sessions, et à une période (titulaires désignés à la configuration des sessions, H1).
5. **Hiérarchie** : les droits sont attribués par l'administrateur sur décision de la hiérarchie ; l'attribution des profils sensibles est validée par le responsable de la faculté.
6. **Traçabilité** : toute attribution ou retrait de profil, comme toute opération sensible, est journalisé, dans un journal chaîné qui rend visible toute modification faite hors de l'application.
7. **Authentification renforcée** (proposée, Q75) : pour les profils qui valident et publient (RE, RF, ADM), un code à usage unique donné par une application d'authentification sur téléphone, en plus du mot de passe ; il fonctionne sans Internet.

## Catalogue des rôles

Les profils ci-dessous sont des propositions ; la FSEG peut en modifier, en regrouper ou en ajouter sans modification du programme. Les membres du jury et la commission de contrôle n'ont pas de compte : ils travaillent sur papier.

| Code | Profil | Titulaire pressenti (à confirmer) |
| --- | --- | --- |
| ADM | Administrateur système | Cellule informatique et systèmes d'information (CISI) ; CENADI pendant le déploiement |
| GS | Gestionnaire de scolarité | CISI et bureau des inscriptions, transferts et statistiques (B-ITS) |
| OSE | Opérateur de saisie des en-têtes (saisie nominative) | CISI, agents désignés (saisie nominative) |
| OSN | Opérateur de saisie des notes (saisie anonyme) | CISI, autres agents désignés (saisie anonyme) |
| RE | Responsable des examens | Commission désignée par le Doyen, avec la CISI |
| SJ | Secrétaire du jury | CISI (réponse H3 du 02/12/2026) |
| ENS | Enseignant | Enseignants de la FSEG, limités à leurs matières, en consultation |
| RF | Responsable de la faculté | Doyen ; chef de la cellule informatique |

**Légende des droits**

| Code | Signification |
| --- | --- |
| E | Exécute : crée, saisit, importe, modifie ou édite |
| V | Valide : approuve, verrouille ou décide |
| L | Lecture seule : consulte et imprime |
| (E) | Droit prévu mais désactivé par paramètre (saisie des notes de TD par l'enseignant, Q13) |
| — | Aucun accès |

## Matrice rôle × fonction

La matrice est générée depuis le fichier `docs/habilitations.yaml` du dépôt, qui est aussi la source des contrôles d'accès du programme et des tests d'habilitation : le document et l'application ne peuvent pas diverger.

<!-- inclure: habilitations -->

## Séparation des tâches

Certaines tâches ne devraient pas être tenues par la même personne, parce que l'une contrôle l'autre :

- celui qui relie un numéro d'anonymat à un étudiant ne devrait pas saisir les notes de la même épreuve, sinon l'anonymat ne protège plus rien ;
- celui qui saisit les notes ne devrait ni les contrôler, ni lever l'anonymat, ni enregistrer les décisions du jury qui les modifient ;
- un enseignant ne saisit pas les notes d'examen ;
- celui qui crée les comptes et attribue les droits ne devrait pas s'en servir pour accéder aux notes.

La FSEG indique que le personnel de la cellule informatique effectue tous les travaux, sans répartition entre ses agents, et trouve les profils proposés lourds pour un travail rapide (réponses H1, H4, H7 du 06/12/2026). La solution retenue en tient compte (règle RG-50) :

- un profil « Agent CISI », qui regroupe les tâches de la cellule, s'attribue à la création du compte : l'administrateur coche expressément les rôles qui entrent dans ses attributions ;
- les cumuls de profils incompatibles sont signalés dès la saisie et restent sans effet tant que le Doyen ne les a pas validés expressément, avec un motif obligatoire ; il peut aussi les refuser (demande de l'utilisateur du 23/12/2026, à confirmer par la FSEG) ;
- **un seul contrôle reste impératif** : sur une même épreuve, la personne qui a saisi les en-têtes (anonymat et matricule) ne saisit pas les notes ; avec trois agents, il suffit de se répartir les épreuves ;
- le double pointage par la commission de contrôle, extérieure à la cellule, reste obligatoire avant la levée de l'anonymat ;
- chaque document de contrôle et chaque PV indique qui a saisi et qui a contrôlé.

Une séparation plus stricte, profil par profil, reste possible si la faculté renforce son équipe ; la matrice détaillée des compatibilités figure dans le dossier de conception.

## Accès aux données sensibles et périmètres

| Donnée | Accès autorisé | Règle |
| --- | --- | --- |
| Correspondance anonymat – étudiant | RE (listes complètes) ; OSE (seulement l'en-tête qu'il saisit) | Jamais accessible à OSN ; listes « anonymats-noms » confidentielles |
| Notes avant levée d'anonymat | OSN (saisie), RE | Aucun nom affiché pendant la saisie ; OSE n'y a jamais accès |
| Notes d'origine et notes délibérées | RE, SJ, RF | Les deux valeurs sont conservées ; seule la note délibérée figure sur les documents publiés |
| Paiements | GS, RF ; RE en lecture | Aucune suppression ; annulation motivée et validée |
| Données personnelles des étudiants | Profils métier en lecture, sauf OSN | Exports nominatifs réservés à GS, RE et RF |
| En-têtes non rattachés (matricule inconnu) | RE, GS | Liste interne consultée lors des requêtes, jamais publiée |
| Journal des opérations | ADM, RF ; RE pour les opérations d'examen | Non modifiable, y compris par l'administrateur |

**Périmètres**

- **Enseignant** : ses matières (affectations validées en cours), en consultation.
- **Opérateurs de saisie** : peuvent être limités à des niveaux, filières ou sessions, et à une période.
- **Secrétaire du jury** : sessions de son jury.
- **Année clôturée** : lecture seule pour tous les profils.

## Politique de gestion des comptes

| Règle | Contenu |
| --- | --- |
| Création | Par l'administrateur (ADM), sur décision de la hiérarchie ; compte nominatif, identifiant unique ; mot de passe provisoire à changer à la première connexion |
| Profils | Un ou plusieurs profils, chacun avec un périmètre et une période de validité ; les profils sensibles (RE, SJ, RF) sont validés par le responsable de la faculté ; les paires incompatibles sont refusées |
| Mot de passe | Conservé sous forme chiffrée irréversible ; longueur et complexité minimales paramétrées ; réinitialisation par l'ADM seulement (pas de libre-service) |
| Échecs de connexion | Cinq échecs consécutifs bloquent le compte 15 minutes ; l'ADM peut débloquer avant |
| Inactivité | Session fermée après une durée d'inactivité paramétrée |
| Désactivation | Motif obligatoire ; sessions fermées ; profils et historique conservés ; réactivation possible avec motif (RG-46) |
| Suppression | Motif et ressaisie de l'identifiant ; effacement définitif si le compte n'a jamais servi, sinon suppression logique (nom conservé dans le journal et sur les documents signés, coordonnées effacées) (RG-46) |
| Revue des comptes (proposée) | L'ADM présente chaque début de semestre la liste des comptes actifs et de leurs profils au responsable de la faculté |
| Authentification renforcée | Code à usage unique proposé pour RE, RF et ADM (Q75) |
