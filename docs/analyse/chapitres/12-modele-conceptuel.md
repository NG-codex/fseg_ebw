# Modèle conceptuel des données

## Objet et lecture du modèle du domaine

Le modèle du domaine décrit les **notions métier** de la faculté et leurs liens, telles que la scolarité et les jurys les emploient. Il ne décrit ni tables, ni colonnes techniques, ni clés : c'est le rôle du dictionnaire des tables du dossier de conception (Livre 7), qui le traduit en schéma de base de données. Chaque notion porte ici ses informations essentielles et ses règles ; les multiplicités se lisent ainsi : « 1 » exactement un, « 0..1 » au plus un, « * » zéro ou plusieurs, « 1..* » au moins un.

Le modèle est découpé en quatre vues : l'organisation académique, l'étudiant et son parcours, l'évaluation et les résultats, les acteurs et la traçabilité.

## Vue 1 — Organisation académique

```mermaid
classDiagram
  class AnneeAcademique {
    libellé : 2026-2027
    statut : préparée, ouverte, clôturée
  }
  class JeuDeRegles {
    version
    barèmes, seuils, arrondi
    droits universitaires
    statut : brouillon, validé
  }
  class Cycle {
    Licence, Master
  }
  class Niveau {
    1 à 5
  }
  class Filiere {
    tronc commun, Économie, Gestion
  }
  class Specialite {
    option
  }
  class Formation {
    cycle + niveau + filière + spécialité
  }
  class UE {
    code, intitulé
    crédits = somme des matières
    semestre
  }
  class Matiere {
    code, intitulé FR et EN
    crédits
    pondération examen / TD / TPE
  }
  class Enseignant {
    nom, grade, département
  }
  class Affectation {
    rôle : responsable, co-intervenant, TD
    période, motif de fin
  }
  AnneeAcademique "1" -- "1..*" JeuDeRegles : versions
  AnneeAcademique "1" -- "*" Formation : maquette de l'année
  Cycle "1" -- "*" Niveau
  Niveau "1" -- "*" Filiere
  Filiere "1" -- "*" Specialite
  Formation "*" -- "1" Specialite
  Formation "1" -- "1..*" UE
  UE "1" -- "1..*" Matiere
  Matiere "1" -- "1..*" Affectation
  Enseignant "1" -- "*" Affectation
```

| Notion | Définition | Règles principales |
| --- | --- | --- |
| Année académique | Période de travail (par exemple 2026-2027) ; une seule ouverte à la saisie à la fois | F-01 ; clôture irréversible sauf réouverture motivée |
| Jeu de règles | Paramètres de calcul et de paiement d'une année, versionnés et validés par RF | RG-02 à RG-05, RG-08, RG-09, RG-27, RG-28 |
| Formation | Combinaison cycle, niveau, filière et spécialité pour une année (par exemple Licence 3 Gestion, option Comptabilité) | RG-32 |
| UE | Unité d'enseignement ; regroupe au moins une matière ; ses crédits sont la somme de ceux de ses matières ; c'est l'UE qui se valide | RG-05 |
| Matière | Enseignement évalué ; porte ses crédits et sa pondération examen / TD / TPE ; une matière peut être commune à plusieurs spécialités | RG-02, RG-03 |
| Affectation | Lien entre un enseignant et une matière pour une période, avec un rôle ; jamais supprimée, clôturée en cas de remplacement | RG-40 |

## Vue 2 — Étudiant et parcours

```mermaid
classDiagram
  class Campagne {
    dates, niveaux ouverts
    pièces exigées, frais
    modèle de matricule
  }
  class DossierPreinscription {
    identité, diplôme d'accès
    formation demandée
    statut : brouillon … validé, rejeté
    canal : guichet, hors ligne
  }
  class RecuBancaire {
    banque, numéro, date, montant
  }
  class Etudiant {
    matricule unique, jamais réattribué
    identité
    blocage éventuel
  }
  class Inscription {
    année, formation
    statut : nouveau, redoublant, passage conditionnel
  }
  class LigneDeProgramme {
    matière
    nature : de l'année, à reprendre, due (dette)
  }
  class Acquis {
    matière ou UE validée définitivement
  }
  class Paiement {
    tranche, montant, reçu, statut
  }
  class Moratoire {
    décision du Doyen, échéance, semestres
  }
  class CorrectionIdentite {
    champ, ancienne et nouvelle valeur, justificatif
  }
  Campagne "1" -- "*" DossierPreinscription
  DossierPreinscription "1" -- "1" RecuBancaire
  DossierPreinscription "0..1" -- "0..1" Etudiant : validé → matricule
  Etudiant "1" -- "*" Inscription
  Inscription "1" -- "1..*" LigneDeProgramme
  Etudiant "1" -- "*" Acquis
  Inscription "1" -- "*" Paiement
  Inscription "1" -- "*" Moratoire
  Etudiant "1" -- "*" CorrectionIdentite
```

| Notion | Définition | Règles principales |
| --- | --- | --- |
| Campagne de préinscription | Période d'accueil des candidats pour une année, avec ses niveaux, ses pièces et son modèle de matricule | RG-33 |
| Dossier de préinscription | Demande d'un candidat ; devient un étudiant à sa validation | RG-33, RG-34, RG-36, RG-48 |
| Reçu bancaire | Preuve de paiement (frais de préinscription ou droits universitaires) ; un même numéro ne sert qu'une fois par banque | RG-18, RG-37 |
| Étudiant | Personne identifiée par son matricule, attribué une seule fois et jamais réattribué | RG-34, RG-35, RG-43 |
| Inscription | Rattachement d'un étudiant à une formation pour une année, avec un statut | F-11 ; RG-24, RG-25 |
| Ligne de programme | Matière que l'étudiant doit composer cette année : de l'année, à reprendre (redoublant) ou due d'un niveau inférieur (dette) | RG-19, RG-21, RG-22, RG-47 |
| Acquis | Matière ou UE validée ; définitive | RG-20, RG-26 |
| Paiement | Tranche de droits universitaires enregistrée à partir d'un reçu ; jamais supprimée, annulée avec motif | RG-08, RG-09, RG-42 |
| Moratoire | Délai de paiement accordé par le Doyen : l'étudiant compose, ses résultats sont retenus jusqu'au paiement | RG-29, RG-30 |

## Vue 3 — Évaluation et résultats

```mermaid
classDiagram
  class Session {
    semestre, type : normale ou rattrapage
    statut : ouverte … publiée, verrouillée
  }
  class Epreuve {
    matière, date, plage d'anonymats
  }
  class Copie {
    numéro d'anonymat (composteur)
    matricule lu sur l'en-tête
  }
  class NoteExamen {
    valeur, version, motif
  }
  class NoteTD {
    présence /8, contrôle continu /12
  }
  class Resultat {
    note finale de matière
    moyenne et lettre d'UE
    statut : validé, non validé, absent
  }
  class Jury {
    date, composition
  }
  class DecisionJury {
    matière, bornes, note attribuée
  }
  class Requete {
    motif, décision, nouvelle note
  }
  class DocumentEdite {
    type, paramètres, référence unique
  }
  Session "1" -- "*" Epreuve
  Epreuve "1" -- "*" Copie
  Copie "1" -- "0..1" NoteExamen
  Copie "*" -- "1" Inscription : après levée de l'anonymat
  Inscription "1" -- "*" NoteTD
  Inscription "1" -- "*" Resultat
  Session "1" -- "*" Resultat
  Jury "1" -- "*" DecisionJury
  DecisionJury "*" -- "1" Session
  Requete "*" -- "1" Resultat
  Session "1" -- "*" DocumentEdite
```

| Notion | Définition | Règles principales |
| --- | --- | --- |
| Session | Période d'examens d'un semestre (normale ou rattrapage) ; seule la session de rattrapage est délibérée | RG-10, RG-11, RG-14 |
| Épreuve | Examen d'une matière dans une session, avec sa plage de numéros d'anonymat | RG-18 |
| Copie | Cahier d'examen identifié par son numéro d'anonymat ; l'en-tête détaché porte le matricule | RG-07, RG-31, RG-39 |
| Note d'examen | Note saisie par anonymat, sans voir l'identité ; chaque correction crée une version | RG-07, RG-14, RG-15 |
| Note de TD | Note saisie nominativement : présence et participation plus contrôle continu | RG-01, RG-21 |
| Résultat | Note finale de matière, moyenne et lettre d'UE, statut ; calculé, jamais saisi | RG-02 à RG-06, RG-27 |
| Décision du jury | Borne collective appliquée matière par matière après le rattrapage | RG-13 |
| Requête | Réclamation d'un étudiant après publication | RG-15 |
| Document édité | PV, relevé ou liste produit par l'application, avec une référence vérifiable | RG-16, RG-17, RG-38, RG-44 |

## Vue 4 — Acteurs et traçabilité

```mermaid
classDiagram
  class Utilisateur {
    identifiant
    statut : actif, désactivé, supprimé
  }
  class Profil {
    ADM, GS, OSE, OSN, RE, SJ, ENS, RF
  }
  class AffectationProfil {
    périmètre, période de validité
  }
  class OperationJournalisee {
    auteur, profil, date, poste
    ancienne et nouvelle valeur, motif
    empreinte chaînée
  }
  Utilisateur "1" -- "*" AffectationProfil
  Profil "1" -- "*" AffectationProfil
  Utilisateur "0..1" -- "0..1" Enseignant
  Utilisateur "1" -- "*" OperationJournalisee
```

| Notion | Définition | Règles principales |
| --- | --- | --- |
| Utilisateur | Personne qui se connecte ; son compte peut être activé, désactivé ou supprimé | RG-46 |
| Profil | Ensemble de droits ; certains profils sont incompatibles chez une même personne | Chapitre 6 |
| Affectation de profil | Profil donné à un utilisateur, avec un périmètre (niveaux, matières) et une période | F-53 |
| Opération journalisée | Trace de toute écriture : qui, quand, quoi, avant, après, pourquoi ; le journal ne peut pas être modifié sans que cela se voie | F-54 |

## Données manipulées et leurs sources

Vue métier des données ; le modèle détaillé figure dans le dossier de conception (Livre 7).

| Entité | Attributs principaux | Source |
| --- | --- | --- |
| Établissement | Noms, sigles, en-tête français et anglais, logo, signataires, version | Saisie (F-57) |
| Année académique, jeu de règles | Libellé, dates, statut ; paramètres de calcul versionnés | Saisie |
| Cycle, niveau, filière, spécialité | Code, libellé (français, anglais) | Saisie |
| UE, matière | Code, intitulé (français, anglais), crédits, pondération, mode de TD | Saisie ou import |
| Enseignant, affectation | Identité, grade, département ; matière, rôle, période | Saisie |
| Campagne et dossier de préinscription, pièce | Dates, pièces exigées ; identité, diplôme, choix, statut ; pièce, n° de bordereau, banque, montant | Import de la plateforme de préinscription ; saisie en secours |
| Étudiant | Matricule, noms et prénoms, date et lieu de naissance, sexe, nationalité, région, département, BAC, contacts ; blocage éventuel | Préinscription (reprise par import pour l'existant) |
| Correction d'identité | Champ, ancienne et nouvelle valeur, motif, justificatif, validation | Saisie |
| Inscription annuelle, programme | Étudiant, formation, statut (nouveau, redoublant, passage avec matières dues) ; matières courantes, reprises, dues | Saisie et calcul |
| Acquis | Matière ou UE validée, note, crédits, année d'obtention | Calcul ou reprise |
| Paiement, moratoire, résultats retenus | Reçu (banque, numéro, montant, date, année d'imputation) ; décision du Doyen, échéance ; motif, levée | Saisie et calcul |
| Session, épreuve | Année, semestre, type, état ; matière, date, pointages | Saisie |
| Note de TD | Présence et participation, contrôle continu, version | Saisie |
| Copie, note d'examen | Anonymat, matricule saisi, rattachement ; note, statut, version | Saisie |
| Résultat, décision du jury | Note calculée et délibérée, statut, crédits ; bornes, portée, éléments signés | Calcul ; saisie jury |
| Requête | Étudiant, matière, session, motif, décision, nouvelle note | Saisie |
| Utilisateur, profil | Identifiant, langue, profils, périmètre, période | Saisie |
| Journal | Utilisateur, date, action, objet, ancienne et nouvelle valeur | Automatique |

Les données des étudiants et leurs notes sont des données personnelles : accès limité aux profils habilités, exports nominatifs réservés, conservation selon les règles de l'université.

## Cycles de vie des notions principales

Les diagrammes d'états ci-dessous donnent les états successifs des notions qui ont un cycle de vie, et les opérations qui les font passer d'un état à l'autre. Le cycle de vie d'un compte utilisateur est donné par RG-46 (chapitre 10).

<!-- inclure: diagramme 40, 41, 42 -->

## Règles de qualité des données

| Règle | Contenu | Référence |
| --- | --- | --- |
| Unicité | Matricule ; couple (banque, numéro de reçu) ; couple (épreuve, numéro d'anonymat) ; couple (épreuve, inscription) ; code d'UE et de matière dans une maquette | RG-18 |
| Matricule | Attribué une seule fois, selon le modèle de la campagne, jamais modifié ni réattribué | RG-34 |
| Notes | Bornes contrôlées à la saisie (présence ≤ 8, contrôle continu ≤ 12, examen ≤ 20) ; arrondi appliqué seulement aux notes finales et aux moyennes | RG-01, RG-04 |
| Cohérence de la maquette | Crédits d'une UE égaux à la somme de ceux de ses matières ; pondérations totalisant 100 % | RG-02, RG-05 |
| Doublons de personnes | Même nom et prénoms, même date de naissance : signalés avant toute validation | RG-36 |
| Historique | Aucune suppression physique de note, de paiement ou de décision ; chaque correction crée une version motivée | ENF-04 |
| Imports | Aperçu, rejet motivé ligne par ligne, application tout ou rien | RG-45 |
| Langue | Intitulés et textes paramétrés en français et en anglais ; traduction relue | RG-41 |
