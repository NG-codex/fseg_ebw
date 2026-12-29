<!-- Fichier généré par `pnpm docs:generer`. Ne pas modifier à la main. -->

# Modèle de données (généré depuis prisma/schema.prisma)

Ce dictionnaire décrit les **tables réelles** de la base PostgreSQL. Pour chaque table : ses colonnes, sa **clé primaire (PK)**, ses **clés étrangères (FK)** avec la table et la colonne qu'elles désignent, ses contraintes d'unicité et ses relations.

**Comment lire une relation.** Une relation « un à plusieurs » est portée par une clé étrangère dans la table du côté « plusieurs ». Exemple : une UE contient une ou plusieurs matières ; la table `Matiere` a une colonne `ueId`, clé étrangère vers `Ue.id`. Dans le schéma Prisma, la ligne `matieres Matiere[]` de `Ue` n'est pas une colonne : c'est un **champ de navigation** qui permet au code de lire les matières d'une UE ; il n'existe pas dans la base. Ces champs figurent ici dans la rubrique « Relations », jamais parmi les colonnes.

Les tables sont regroupées par domaine ; chaque domaine commence par un diagramme entité-association où figurent les clés primaires et étrangères (les tables d'un autre domaine y apparaissent sans attribut).

## Établissement, année et référentiel académique

```mermaid
erDiagram
  Etablissement {
    string id PK
    string renvoiDemandeId FK
  }
  Traduction {
    string id PK
  }
  AnneeAcademique {
    string id PK
  }
  JeuRegles {
    string id PK
    string anneeId FK
  }
  Cycle {
    string id PK
  }
  Niveau {
    string id PK
    string cycleId FK
  }
  Filiere {
    string id PK
  }
  Specialite {
    string id PK
    string filiereId FK
  }
  Formation {
    string id PK
    string anneeId FK
    string niveauId FK
    string filiereId FK
    string specialiteId FK
  }
  Ue {
    string id PK
    string formationId FK
  }
  Matiere {
    string id PK
    string ueId FK
  }
  Enseignant {
    string id PK
  }
  AffectationEnseignement {
    string id PK
    string matiereId FK
    string enseignantId FK
  }
  Salle {
    string id PK
  }
  DemandeCorrection |o--o{ Etablissement : "renvoiDemandeId"
  AnneeAcademique ||--o{ JeuRegles : "anneeId"
  Cycle ||--o{ Niveau : "cycleId"
  Filiere ||--o{ Specialite : "filiereId"
  AnneeAcademique ||--o{ Formation : "anneeId"
  Niveau ||--o{ Formation : "niveauId"
  Filiere ||--o{ Formation : "filiereId"
  Specialite |o--o{ Formation : "specialiteId"
  Formation ||--o{ Ue : "formationId"
  Ue ||--o{ Matiere : "ueId"
  Matiere ||--o{ AffectationEnseignement : "matiereId"
  Enseignant ||--o{ AffectationEnseignement : "enseignantId"
```

### Table Etablissement

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| numero | INTEGER |  | oui |  | numéro de la version de l'identité (1, 2, 3…), affiché dans l'historique |
| version | INTEGER |  | oui | 1 | contrôle de concurrence (invariant 10) |
| statut | énumération StatutEtablissement |  | oui | BROUILLON | État de la ligne ; valeurs : BROUILLON, SOUMISE, VALIDEE |
| nomUniversiteFr | TEXT |  | oui |  |  |
| nomUniversiteEn | TEXT |  | oui |  |  |
| nomFaculteFr | TEXT |  | oui |  |  |
| nomFaculteEn | TEXT |  | oui |  |  |
| sigleUniversite | TEXT |  | oui |  |  |
| sigleFaculte | TEXT |  | oui |  |  |
| langueSaisie | énumération Langue |  | oui | FR | valeurs : FR, EN |
| lignesEnteteFr | JSONB |  | oui |  | string[] : ex. « RÉPUBLIQUE DU CAMEROUN », « Paix – Travail – Patrie », « UNIVERSITÉ D'EBOLOWA » |
| lignesEnteteEn | JSONB |  | oui |  | string[] : traduction ligne à ligne (ex. « REPUBLIC OF CAMEROON », « Peace – Work – Fatherland ») |
| origineTraductions | JSONB |  | oui |  | { [indexLigne]: OrigineTraduction } : montre dans l'aperçu ce qui vient du glossaire, du moteur ou d'une correction |
| disposition | énumération DispositionEntete |  | oui | TEXTE_LOGO_TEXTE | valeurs : TEXTE_LOGO_TEXTE, LOGO_TEXTE_LOGO |
| logoCentreChemin | TEXT |  | non |  | disposition TEXTE_LOGO_TEXTE |
| logoCentreSecondChemin | TEXT |  | non |  | second logo, sous le premier (optionnel) : université en haut, faculté en dessous (consigne du 23/12/2026) |
| coordonneesEntete | TEXT |  | non |  | ligne sous l'en-tête : « BP 118 Ebolowa \| Tél. … \| Email : … » |
| logoGaucheChemin | TEXT |  | non |  | disposition LOGO_TEXTE_LOGO |
| logoDroitChemin | TEXT |  | non |  |  |
| adresse | TEXT |  | non |  |  |
| contacts | TEXT |  | non |  |  |
| signataires | JSONB |  | oui |  | { [typeDocument]: { qualite: string, qualiteEn: string, nom: string \| null }[] } (ordre d'impression) |
| lignesPiedFr | JSONB |  | oui |  | string[] : ex. « BP 1234 Ebolowa – Tél. … – fseg@univ-ebolowa.cm » |
| lignesPiedEn | JSONB |  | oui |  | string[] |
| dispositionPied | énumération DispositionPied |  | oui | DEUX_COLONNES | valeurs : DEUX_COLONNES, CENTREE |
| mentionsPiedParType | JSONB |  | oui |  | { [typeDocument]: { fr: string, en: string } } : ex. RELEVE_NOTES → « Il n'est délivré qu'un seul exemplaire… » |
| elementsPied | JSONB |  | oui |  | { pagination, dateEdition, referenceCalcul, versionEntete, empreinte : { actif: booléen, position: GAUCHE \| CENTRE \| DROITE } } |
| dateEffet | TIMESTAMP |  | oui |  |  |
| enVigueur | BOOLEAN |  | oui | false | une seule ligne true (contrôle applicatif + index partiel en migration) |
| soumiseLe | TIMESTAMP |  | non |  |  |
| renvoiDemandeId | TEXT | FK → DemandeCorrection.id | non |  | Référence vers la table DemandeCorrection |
| valideParId | TEXT |  | non |  | Utilisateur qui a validé |
| valideLe | TIMESTAMP |  | non |  | Date de la validation |
| creeParId | TEXT |  | oui |  |  |
| creeLe | TIMESTAMP |  | oui | date et heure courantes | Date et heure de création |

**Contraintes d'unicité** : unicité (numero).

**Relations** : appartient à **DemandeCorrection** (plusieurs Etablissement pour un DemandeCorrection) par la clé étrangère `renvoiDemandeId` ; est référencée par **DocumentEdite** (un Etablissement pour plusieurs DocumentEdite) par `DocumentEdite.etablissementId`.

### Table Traduction

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| langueSource | énumération Langue |  | oui |  | valeurs : FR, EN |
| texteSource | TEXT |  | oui |  |  |
| cleSource | TEXT |  | oui |  | texte source normalisé (minuscules, sans accents, espaces réduits) : clé de recherche |
| langueCible | énumération Langue |  | oui |  | valeurs : FR, EN |
| texteCible | TEXT |  | oui |  |  |
| origine | énumération OrigineTraduction |  | oui |  | valeurs : GLOSSAIRE, MOTEUR, SAISIE |
| verifiee | BOOLEAN |  | oui | false | relue par un utilisateur |
| modifieParId | TEXT |  | non |  |  |
| modifieLe | TIMESTAMP |  | oui | date et heure courantes | Date et heure de la dernière modification |

**Contraintes d'unicité** : unicité (langueSource, cleSource, langueCible).

### Table AnneeAcademique

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| libelle | TEXT | unique | oui |  | "2026-2027" |
| dateDebut | TIMESTAMP |  | oui |  | Début de validité |
| dateFin | TIMESTAMP |  | oui |  | Fin de validité |
| statut | énumération StatutAnnee |  | oui | OUVERTE | POST /annees crée l'année EN_PREPARATION ; une seule année OUVERTE à la fois ; valeurs : EN_PREPARATION, OUVERTE, CLOTUREE |
| version | INTEGER |  | oui | 1 | Numéro de version de la ligne (contrôle des modifications simultanées : 409 VERSION_PERIMEE) |
| valideParId | TEXT |  | non |  | Utilisateur qui a validé |
| valideLe | TIMESTAMP |  | non |  | Date de la validation |
| clotureParId | TEXT |  | non |  |  |
| clotureLe | TIMESTAMP |  | non |  |  |
| motifCloture | TEXT |  | non |  |  |
| creeLe | TIMESTAMP |  | oui | date et heure courantes | Date et heure de création |

**Relations** : est référencée par **JeuRegles** (un AnneeAcademique pour plusieurs JeuRegles) par `JeuRegles.anneeId` ; est référencée par **Formation** (un AnneeAcademique pour plusieurs Formation) par `Formation.anneeId` ; est référencée par **Session** (un AnneeAcademique pour plusieurs Session) par `Session.anneeId` ; est référencée par **Jury** (un AnneeAcademique pour plusieurs Jury) par `Jury.anneeId` ; est référencée par **CampagnePreinscription** (un AnneeAcademique pour plusieurs CampagnePreinscription) par `CampagnePreinscription.anneeId`.

### Table JeuRegles

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| anneeId | TEXT | FK → AnneeAcademique.id | oui |  | Référence vers la table AnneeAcademique |
| version | INTEGER |  | oui |  | numéro de la version du jeu dans l'année (1, 2…), affiché « v2026.1 » |
| parametres | JSONB |  | oui |  | validé par le schéma Zod `JeuReglesSchema` (packages/contrats) |
| dateEffet | TIMESTAMP |  | oui |  |  |
| fige | BOOLEAN |  | oui | false | true dès la première note saisie |
| statut | énumération StatutJeuRegles |  | oui | BROUILLON | circuit É-04 : brouillon (GS) → en attente → validée (RE) ; valeurs : BROUILLON, EN_ATTENTE, VALIDE |
| revision | INTEGER |  | oui | 1 | concurrence (invariant 10) : `version` étant le numéro du jeu, l'API expose ce compteur sous le nom `version` |
| soumisParId | TEXT |  | non |  |  |
| soumisLe | TIMESTAMP |  | non |  |  |
| valideParId | TEXT |  | non |  | Utilisateur qui a validé |
| valideLe | TIMESTAMP |  | non |  | Date de la validation |
| creeParId | TEXT |  | oui |  |  |
| creeLe | TIMESTAMP |  | oui | date et heure courantes | Date et heure de création |

**Contraintes d'unicité** : unicité (anneeId, version).

**Relations** : appartient à **AnneeAcademique** (plusieurs JeuRegles pour un AnneeAcademique) par la clé étrangère `anneeId` ; est référencée par **ExecutionCalcul** (un JeuRegles pour plusieurs ExecutionCalcul) par `ExecutionCalcul.jeuReglesId`.

### Table Cycle

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| code | TEXT | unique | oui |  | LIC, MAS, DOC |
| libelle | TEXT |  | oui |  | Libellé en français |
| libelleEn | TEXT |  | non |  | intitulé anglais (interface bilingue) ; à défaut, le français s'affiche |
| actif | BOOLEAN |  | oui | true | false = cycle paramétré mais fermé (Doctorat, Q28) : ni formation ni inscription |

**Relations** : est référencée par **Niveau** (un Cycle pour plusieurs Niveau) par `Niveau.cycleId`.

### Table Niveau

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| code | TEXT | unique | oui |  | L1, L2, L3, M1, M2 |
| libelle | TEXT |  | oui |  | Libellé en français |
| libelleEn | TEXT |  | non |  | Libellé en anglais |
| ordre | INTEGER |  | oui |  | Ordre d'affichage ou d'application |
| cycleId | TEXT | FK → Cycle.id | oui |  | Référence vers la table Cycle |

**Relations** : appartient à **Cycle** (plusieurs Niveau pour un Cycle) par la clé étrangère `cycleId` ; est référencée par **Formation** (un Niveau pour plusieurs Formation) par `Formation.niveauId`.

### Table Filiere

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| code | TEXT | unique | oui |  | TC (tronc commun), GES, ECO, ... — codes repris de SYGETU (ex. SEG) |
| libelle | TEXT |  | oui |  | Libellé en français |
| libelleEn | TEXT |  | non |  | Libellé en anglais |

**Relations** : est référencée par **Specialite** (un Filiere pour plusieurs Specialite) par `Specialite.filiereId` ; est référencée par **Formation** (un Filiere pour plusieurs Formation) par `Formation.filiereId`.

### Table Specialite

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| filiereId | TEXT | FK → Filiere.id | oui |  | Référence vers la table Filiere |
| code | TEXT | unique | oui |  | Code métier, stable d'une année à l'autre |
| libelle | TEXT |  | oui |  | Libellé en français |
| libelleEn | TEXT |  | non |  | Libellé en anglais |
| actif | BOOLEAN |  | oui | true | Faux = élément désactivé (jamais supprimé) |

**Relations** : appartient à **Filiere** (plusieurs Specialite pour un Filiere) par la clé étrangère `filiereId` ; est référencée par **Formation** (un Specialite pour plusieurs Formation) par `Formation.specialiteId` (facultative).

### Table Formation

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| anneeId | TEXT | FK → AnneeAcademique.id | oui |  | Référence vers la table AnneeAcademique |
| niveauId | TEXT | FK → Niveau.id | oui |  | Référence vers la table Niveau |
| filiereId | TEXT | FK → Filiere.id | oui |  | Référence vers la table Filiere |
| specialiteId | TEXT | FK → Specialite.id | non |  | null pour le tronc commun et les niveaux sans option (RG-32) |
| version | INTEGER |  | oui | 1 | Numéro de version de la ligne (contrôle des modifications simultanées : 409 VERSION_PERIMEE) |
| maquetteValideeLe | TIMESTAMP |  | non |  |  |
| maquetteValideeParId | TEXT |  | non |  |  |

**Contraintes d'unicité** : unicité (anneeId, niveauId, filiereId, specialiteId).

**Relations** : appartient à **AnneeAcademique** (plusieurs Formation pour un AnneeAcademique) par la clé étrangère `anneeId` ; appartient à **Niveau** (plusieurs Formation pour un Niveau) par la clé étrangère `niveauId` ; appartient à **Filiere** (plusieurs Formation pour un Filiere) par la clé étrangère `filiereId` ; appartient à **Specialite** (plusieurs Formation pour un Specialite) par la clé étrangère `specialiteId` ; est référencée par **Ue** (un Formation pour plusieurs Ue) par `Ue.formationId` ; est référencée par **Inscription** (un Formation pour plusieurs Inscription) par `Inscription.formationId`.

### Table Ue

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| formationId | TEXT | FK → Formation.id | oui |  | Référence vers la table Formation |
| code | TEXT |  | oui |  | Code métier, stable d'une année à l'autre |
| intitule | TEXT |  | oui |  | Intitulé en français |
| intituleEn | TEXT |  | non |  | intitulé anglais (Q60) |
| semestre | INTEGER |  | oui |  | 1 ou 2 |
| credits | NUMERIC(5,2) |  | oui |  | > 0 (C5) ; doit égaler la somme des crédits des matières (RG-05, contrôlé à la validation) |
| version | INTEGER |  | oui | 1 | Numéro de version de la ligne (contrôle des modifications simultanées : 409 VERSION_PERIMEE) |

**Contraintes d'unicité** : unicité (formationId, code).

**Relations** : appartient à **Formation** (plusieurs Ue pour un Formation) par la clé étrangère `formationId` ; est référencée par **Matiere** (un Ue pour plusieurs Matiere) par `Matiere.ueId` ; est référencée par **Acquis** (un Ue pour plusieurs Acquis) par `Acquis.ueId` (facultative).

### Table Matiere

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| ueId | TEXT | FK → Ue.id | oui |  | Référence vers la table Ue |
| code | TEXT |  | oui |  | Code métier, stable d'une année à l'autre |
| intitule | TEXT |  | oui |  | Intitulé en français |
| intituleEn | TEXT |  | non |  | intitulé anglais (Q60) |
| credits | NUMERIC(5,2) |  | oui |  | la matière porte des crédits ; ceux de l'UE en sont la somme (RG-05, Q25) |
| coefficient | NUMERIC(5,2) |  | non |  | conservé pour la reprise de SYGETU ; non utilisé si jeuRegles.ponderationUe = CREDITS |
| avecTd | BOOLEAN |  | oui | true | = poidsTd > 0 |
| modeTd | énumération ModeTd |  | oui | PRESENCE_ET_CC | valeurs : PRESENCE_ET_CC, CC_SEUL |
| poidsEe | INTEGER |  | oui | 70 |  |
| poidsTd | INTEGER |  | oui | 30 |  |
| poidsTpe | INTEGER |  | oui | 0 | travaux personnels de l'étudiant : prévu par la maquette, vide en 2025-2026 (Q53) |
| version | INTEGER |  | oui | 1 | Numéro de version de la ligne (contrôle des modifications simultanées : 409 VERSION_PERIMEE) |

**Contraintes d'unicité** : unicité (ueId, code).

**Relations** : appartient à **Ue** (plusieurs Matiere pour un Ue) par la clé étrangère `ueId` ; est référencée par **AffectationEnseignement** (un Matiere pour plusieurs AffectationEnseignement) par `AffectationEnseignement.matiereId` ; est référencée par **LigneProgramme** (un Matiere pour plusieurs LigneProgramme) par `LigneProgramme.matiereId` ; est référencée par **Acquis** (un Matiere pour plusieurs Acquis) par `Acquis.matiereId` (facultative) ; est référencée par **NoteTd** (un Matiere pour plusieurs NoteTd) par `NoteTd.matiereId` ; est référencée par **SaisieTd** (un Matiere pour plusieurs SaisieTd) par `SaisieTd.matiereId` ; est référencée par **Epreuve** (un Matiere pour plusieurs Epreuve) par `Epreuve.matiereId` ; est référencée par **DemandeCorrection** (un Matiere pour plusieurs DemandeCorrection) par `DemandeCorrection.matiereId` (facultative).

### Table Enseignant

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| code | TEXT | unique | oui |  | identifiant interne de l'enseignant (ex. ENS-0142) : clé du modèle Excel de paramétrage (RG-45) |
| courriel | TEXT |  | non |  |  |
| telephone | TEXT |  | non |  |  |
| nom | TEXT |  | oui |  | Nom |
| prenoms | TEXT |  | oui |  | Prénoms |
| grade | TEXT |  | non |  |  |
| departement | TEXT |  | non |  |  |
| contact | TEXT |  | non |  |  |
| actif | BOOLEAN |  | oui | true | un enseignant qui a des affectations n'est jamais supprimé, il est désactivé |
| utilisateurId | TEXT | unique | non |  | compte du profil ENS : son périmètre = ses affectations actives |
| version | INTEGER |  | oui | 1 | Numéro de version de la ligne (contrôle des modifications simultanées : 409 VERSION_PERIMEE) |
| creeLe | TIMESTAMP |  | oui | date et heure courantes | Date et heure de création |

**Relations** : est référencée par **AffectationEnseignement** (un Enseignant pour plusieurs AffectationEnseignement) par `AffectationEnseignement.enseignantId`.

### Table AffectationEnseignement

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| matiereId | TEXT | FK → Matiere.id | oui |  | Référence vers la table Matiere |
| enseignantId | TEXT | FK → Enseignant.id | oui |  | Référence vers la table Enseignant |
| role | énumération RoleEnseignant |  | oui |  | valeurs : RESPONSABLE, CO_INTERVENANT, CHARGE_TD |
| groupeTd | TEXT |  | non |  | groupe de TD pris en charge, si la matière en a plusieurs (Q62) |
| volumeHoraire | NUMERIC(6,2) |  | non |  |  |
| dateDebut | TIMESTAMP |  | oui |  | Début de validité |
| dateFin | TIMESTAMP |  | non |  | remplacement en cours d'année : on clôture et on crée une nouvelle affectation |
| statut | énumération StatutAffectation |  | oui | PROPOSEE | État de la ligne ; valeurs : PROPOSEE, VALIDEE, CLOTUREE, ANNULEE |
| motif | TEXT |  | non |  | obligatoire pour une clôture ou une annulation |
| version | INTEGER |  | oui | 1 | Numéro de version de la ligne (contrôle des modifications simultanées : 409 VERSION_PERIMEE) |
| creeParId | TEXT |  | oui |  |  |
| valideParId | TEXT |  | non |  | Utilisateur qui a validé |
| creeLe | TIMESTAMP |  | oui | date et heure courantes | Date et heure de création |

**Index** : (enseignantId) ; (matiereId).

**Relations** : appartient à **Matiere** (plusieurs AffectationEnseignement pour un Matiere) par la clé étrangère `matiereId` ; appartient à **Enseignant** (plusieurs AffectationEnseignement pour un Enseignant) par la clé étrangère `enseignantId`.

### Table Salle

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| nom | TEXT | unique | oui |  | Nom |
| capacite | INTEGER |  | oui |  |  |

**Relations** : est référencée par **Epreuve** (un Salle pour plusieurs Epreuve) par `Epreuve.salleId` (facultative).

## Préinscription et étudiants

```mermaid
erDiagram
  CampagnePreinscription {
    string id PK
    string anneeId FK
  }
  DossierPreinscription {
    string id PK
    string campagneId FK
    string posteId FK
    string etudiantId FK
  }
  PieceDossier {
    string id PK
    string dossierId FK
  }
  CompteurMatricule {
    string id PK
  }
  Etudiant {
    string id PK
  }
  CorrectionIdentite {
    string id PK
    string etudiantId FK
  }
  BlocageEtudiant {
    string id PK
    string etudiantId FK
  }
  AnneeAcademique ||--o{ CampagnePreinscription : "anneeId"
  CampagnePreinscription ||--o{ DossierPreinscription : "campagneId"
  PosteHorsLigne |o--o{ DossierPreinscription : "posteId"
  Etudiant |o--o{ DossierPreinscription : "etudiantId"
  DossierPreinscription ||--o{ PieceDossier : "dossierId"
  Etudiant ||--o{ CorrectionIdentite : "etudiantId"
  Etudiant ||--o{ BlocageEtudiant : "etudiantId"
```

### Table CampagnePreinscription

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| anneeId | TEXT | FK → AnneeAcademique.id | oui |  | Référence vers la table AnneeAcademique |
| dateOuverture | TIMESTAMP |  | oui |  |  |
| dateFermeture | TIMESTAMP |  | oui |  |  |
| niveauxOuverts | JSONB |  | oui |  | [{ niveauId, filiereId, specialiteId? }] |
| piecesExigees | JSONB |  | oui |  | [{ type, libelle, obligatoire, fondamentale }] : sans pièce fondamentale, dossier INCOMPLET ; pièces complémentaires « à compléter » (Q41) |
| formatMatricule | TEXT |  | oui |  | gabarit, ex. "{AA}EM{NNNN}{X}" observé (26EM0001A) ; {AA} = 2 chiffres de l'année, {NNNN} = compteur, {X} = lettre du niveau d'entrée (A L1, B L2, D L3, C M1, E M2 ; RG-34) |
| ouverte | BOOLEAN |  | oui | false |  |
| creeParId | TEXT |  | oui |  |  |
| creeLe | TIMESTAMP |  | oui | date et heure courantes | Date et heure de création |

**Contraintes d'unicité** : unicité (anneeId).

**Relations** : appartient à **AnneeAcademique** (plusieurs CampagnePreinscription pour un AnneeAcademique) par la clé étrangère `anneeId` ; est référencée par **DossierPreinscription** (un CampagnePreinscription pour plusieurs DossierPreinscription) par `DossierPreinscription.campagneId`.

### Table DossierPreinscription

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| referenceExterne | TEXT | unique | non |  | numéro de dossier de la plateforme de l'université (UEB-AAAA-NNNNNN), lu sur la fiche (82-B.5) ou reçu par l'API (82-C) |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| numero | TEXT | unique | oui |  | n° de dossier remis au candidat |
| campagneId | TEXT | FK → CampagnePreinscription.id | oui |  | Référence vers la table CampagnePreinscription |
| canal | énumération CanalPreinscription |  | oui | FICHE_NUMERIQUE | valeurs : GUICHET, FICHE_NUMERIQUE, API_UNIVERSITE, HORS_LIGNE |
| idLocal | TEXT | unique | non |  | UUID créé sur le portable hors ligne : rend l'envoi idempotent (RG-48) |
| numeroDepot | TEXT |  | non |  | numéro du récépissé provisoire, ex. HL-03-0147 |
| posteId | TEXT | FK → PosteHorsLigne.id | non |  | portable enrôlé qui a saisi le dossier hors ligne |
| siteSaisie | TEXT |  | non |  | lieu de saisie hors ligne (ex. Lycée de Sangmélima) |
| saisiLe | TIMESTAMP |  | non |  | date et heure de saisie sur le portable |
| conflitSynchro | TEXT |  | non |  | motif du conflit détecté au retour (doublon possible, reçu déjà utilisé…) |
| rendezVousLe | TIMESTAMP |  | non |  | date du rendez-vous de retrait de la fiche, imprimée sur le récépissé (RG-48) |
| rendezVousLieu | TEXT |  | non |  |  |
| ficheRemiseLe | TIMESTAMP |  | non |  | remise de la fiche de préinscription au candidat |
| ficheRemiseParId | TEXT |  | non |  |  |
| noms | TEXT |  | oui |  |  |
| prenoms | TEXT |  | oui |  | Prénoms |
| dateNaissance | TIMESTAMP |  | oui |  |  |
| lieuNaissance | TEXT |  | oui |  |  |
| sexe | TEXT |  | oui |  |  |
| nationalite | TEXT |  | oui |  |  |
| region | TEXT |  | non |  |  |
| departement | TEXT |  | non |  |  |
| telephone | TEXT |  | non |  |  |
| email | TEXT |  | non |  |  |
| natureBac | TEXT |  | non |  |  |
| anneeBac | INTEGER |  | non |  |  |
| mentionBac | TEXT |  | non |  |  |
| diplomeAcces | TEXT |  | non |  | pour une entrée en Master ou par équivalence |
| niveauDemandeId | TEXT |  | oui |  |  |
| filiereDemandeeId | TEXT |  | oui |  |  |
| specialiteDemandeeId | TEXT |  | non |  |  |
| statut | énumération StatutDossier |  | oui | BROUILLON | État de la ligne ; valeurs : IMPORTE, BROUILLON, SOUMIS, INCOMPLET, EN_COMMISSION, VALIDE, REJETE |
| motifStatut | TEXT |  | non |  | obligatoire pour INCOMPLET, EN_COMMISSION ou REJETE |
| doublonPossibleAvecId | TEXT |  | non |  | étudiant ou dossier suspecté identique (RG-36) |
| etudiantId | TEXT | FK → Etudiant.id | non |  | renseigné à la validation (RG-34) |
| saisiParId | TEXT |  | oui |  |  |
| valideParId | TEXT |  | non |  | Utilisateur qui a validé |
| valideLe | TIMESTAMP |  | non |  | Date de la validation |
| version | INTEGER |  | oui | 1 | Numéro de version de la ligne (contrôle des modifications simultanées : 409 VERSION_PERIMEE) |
| creeLe | TIMESTAMP |  | oui | date et heure courantes | Date et heure de création |
| modifieLe | TIMESTAMP |  | oui |  | Date et heure de la dernière modification |

**Relations** : appartient à **CampagnePreinscription** (plusieurs DossierPreinscription pour un CampagnePreinscription) par la clé étrangère `campagneId` ; appartient à **PosteHorsLigne** (plusieurs DossierPreinscription pour un PosteHorsLigne) par la clé étrangère `posteId` ; appartient à **Etudiant** (plusieurs DossierPreinscription pour un Etudiant) par la clé étrangère `etudiantId` ; est référencée par **PieceDossier** (un DossierPreinscription pour plusieurs PieceDossier) par `PieceDossier.dossierId`.

### Table PieceDossier

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| dossierId | TEXT | FK → DossierPreinscription.id | oui |  | Référence vers la table DossierPreinscription |
| type | TEXT |  | oui |  | type défini dans CampagnePreinscription.piecesExigees ; FICHE_PREINSCRIPTION = fichier téléchargé depuis le site de préinscription, source de la lecture (RG-33) |
| fichierChemin | TEXT |  | oui |  | Chemin du fichier archivé sur le serveur |
| empreinte | TEXT |  | oui |  | SHA-256 |
| conforme | BOOLEAN |  | non |  | null = non contrôlée |
| remarque | TEXT |  | non |  |  |
| numeroRecu | TEXT |  | non |  |  |
| banque | TEXT |  | non |  |  |
| montant | INTEGER |  | non |  | FCFA |
| datePaiement | TIMESTAMP |  | non |  |  |
| deposeParId | TEXT |  | oui |  |  |
| deposeLe | TIMESTAMP |  | oui | date et heure courantes |  |
| annulee | BOOLEAN |  | oui | false |  |

**Relations** : appartient à **DossierPreinscription** (plusieurs PieceDossier pour un DossierPreinscription) par la clé étrangère `dossierId`.

### Table CompteurMatricule

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| cle | TEXT | unique | oui |  | préfixe résolu du gabarit, ex. "26EM" |
| dernier | INTEGER |  | oui | 0 |  |

### Table Etudiant

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| matricule | TEXT | unique | oui |  | Matricule de l'étudiant (unique, jamais modifié) |
| noms | TEXT |  | oui |  |  |
| prenoms | TEXT |  | oui |  | Prénoms |
| dateNaissance | TIMESTAMP |  | oui |  |  |
| lieuNaissance | TEXT |  | oui |  |  |
| sexe | TEXT |  | oui |  | "M" \| "F" |
| nationalite | TEXT |  | oui |  |  |
| region | TEXT |  | non |  |  |
| departement | TEXT |  | non |  |  |
| natureBac | TEXT |  | non |  |  |
| anneeBac | INTEGER |  | non |  |  |
| mentionBac | TEXT |  | non |  |  |
| telephone | TEXT |  | non |  |  |
| email | TEXT |  | non |  |  |
| photoChemin | TEXT |  | non |  |  |
| adresse | TEXT |  | non |  |  |
| personneAPrevenir | TEXT |  | non |  |  |
| telephonePrevenir | TEXT |  | non |  |  |
| motifSecours | TEXT |  | non |  |  |
| secoursValideParId | TEXT |  | non |  |  |
| secoursValideLe | TIMESTAMP |  | non |  |  |
| origine | énumération OrigineEtudiant |  | oui | PREINSCRIPTION | valeurs : PREINSCRIPTION, IMPORT, SECOURS |
| confirmeParImport | BOOLEAN |  | oui | true | false pour une saisie de secours non encore confirmée (F-08 bis) |
| version | INTEGER |  | oui | 1 | +1 à chaque correction d'identité validée (RG-35) |
| bloque | BOOLEAN |  | oui | false | RG-43 : vrai tant qu'un blocage VALIDE n'est pas levé |
| creeLe | TIMESTAMP |  | oui | date et heure courantes | Date et heure de création |
| modifieLe | TIMESTAMP |  | oui |  | Date et heure de la dernière modification |

**Relations** : est référencée par **BlocageEtudiant** (un Etudiant pour plusieurs BlocageEtudiant) par `BlocageEtudiant.etudiantId` ; est référencée par **Inscription** (un Etudiant pour plusieurs Inscription) par `Inscription.etudiantId` ; est référencée par **Acquis** (un Etudiant pour plusieurs Acquis) par `Acquis.etudiantId` ; est référencée par **DossierPreinscription** (un Etudiant pour plusieurs DossierPreinscription) par `DossierPreinscription.etudiantId` (facultative) ; est référencée par **CorrectionIdentite** (un Etudiant pour plusieurs CorrectionIdentite) par `CorrectionIdentite.etudiantId`.

### Table CorrectionIdentite

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| etudiantId | TEXT | FK → Etudiant.id | oui |  | Référence vers la table Etudiant |
| champ | TEXT |  | oui |  | noms, prenoms, dateNaissance, lieuNaissance, sexe, nationalite… |
| ancienneValeur | TEXT |  | oui |  |  |
| nouvelleValeur | TEXT |  | oui |  |  |
| motif | TEXT |  | oui |  | Motif saisi par l'utilisateur (obligatoire pour une correction ou une annulation) |
| justificatifChemin | TEXT |  | non |  | pièce justificative (acte de naissance, relevé du BAC…) |
| statut | énumération StatutCorrection |  | oui | DEMANDEE | État de la ligne ; valeurs : DEMANDEE, VALIDEE, REJETEE |
| demandeParId | TEXT |  | oui |  |  |
| traiteParId | TEXT |  | non |  |  |
| traiteLe | TIMESTAMP |  | non |  |  |
| motifRejet | TEXT |  | non |  |  |
| creeLe | TIMESTAMP |  | oui | date et heure courantes | Date et heure de création |

**Relations** : appartient à **Etudiant** (plusieurs CorrectionIdentite pour un Etudiant) par la clé étrangère `etudiantId`.

### Table BlocageEtudiant

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| etudiantId | TEXT | FK → Etudiant.id | oui |  | Référence vers la table Etudiant |
| motif | TEXT |  | oui |  | Motif saisi par l'utilisateur (obligatoire pour une correction ou une annulation) |
| referenceDecision | TEXT |  | non |  |  |
| bloqueParId | TEXT |  | oui |  |  |
| bloqueLe | TIMESTAMP |  | oui | date et heure courantes |  |
| valideParId | TEXT |  | non |  | RF |
| levee | BOOLEAN |  | oui | false |  |
| motifLevee | TEXT |  | non |  |  |
| leveParId | TEXT |  | non |  |  |
| leveLe | TIMESTAMP |  | non |  |  |

**Relations** : appartient à **Etudiant** (plusieurs BlocageEtudiant pour un Etudiant) par la clé étrangère `etudiantId`.

## Inscriptions, programmes et paiements

```mermaid
erDiagram
  Inscription {
    string id PK
    string etudiantId FK
    string formationId FK
  }
  LigneProgramme {
    string id PK
    string inscriptionId FK
    string matiereId FK
    string acquisId FK
  }
  Acquis {
    string id PK
    string etudiantId FK
    string matiereId FK
    string ueId FK
  }
  Paiement {
    string id PK
    string inscriptionId FK
  }
  Moratoire {
    string id PK
    string inscriptionId FK
    string sessionId FK
  }
  RetenueResultats {
    string id PK
    string inscriptionId FK
  }
  Etudiant ||--o{ Inscription : "etudiantId"
  Formation ||--o{ Inscription : "formationId"
  Inscription ||--o{ LigneProgramme : "inscriptionId"
  Matiere ||--o{ LigneProgramme : "matiereId"
  Acquis |o--o{ LigneProgramme : "acquisId"
  Etudiant ||--o{ Acquis : "etudiantId"
  Matiere |o--o{ Acquis : "matiereId"
  Ue |o--o{ Acquis : "ueId"
  Inscription ||--o{ Paiement : "inscriptionId"
  Inscription ||--o{ Moratoire : "inscriptionId"
  Session |o--o{ Moratoire : "sessionId"
  Inscription ||--o{ RetenueResultats : "inscriptionId"
```

### Table Inscription

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| fraisMedicaux | énumération StatutFraisMedicaux |  | oui | NON_PAYES | RG-52 ; tenu à jour à la validation du dossier ou à l'enregistrement du reçu ; valeurs : PAYES_PREINSCRIPTION, PAYES, NON_PAYES |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| etudiantId | TEXT | FK → Etudiant.id | oui |  | Référence vers la table Etudiant |
| formationId | TEXT | FK → Formation.id | oui |  | Référence vers la table Formation |
| anneeLibelle | TEXT |  | oui |  | dénormalisé pour l'unicité (étudiant, année) |
| statut | énumération StatutInscription |  | oui | NOUVEAU | État de la ligne ; valeurs : NOUVEAU, REDOUBLANT, PASSAGE_CONDITIONNEL |
| date | TIMESTAMP |  | oui | date et heure courantes | Date de l'opération |
| programmeValideParId | TEXT |  | non |  | RE valide le programme d'un REDOUBLANT ou PASSAGE_CONDITIONNEL (F-58) |
| programmeValideLe | TIMESTAMP |  | non |  |  |

**Contraintes d'unicité** : unicité (etudiantId, anneeLibelle).

**Relations** : appartient à **Etudiant** (plusieurs Inscription pour un Etudiant) par la clé étrangère `etudiantId` ; appartient à **Formation** (plusieurs Inscription pour un Formation) par la clé étrangère `formationId` ; est référencée par **LigneProgramme** (un Inscription pour plusieurs LigneProgramme) par `LigneProgramme.inscriptionId` ; est référencée par **Paiement** (un Inscription pour plusieurs Paiement) par `Paiement.inscriptionId` ; est référencée par **NoteTd** (un Inscription pour plusieurs NoteTd) par `NoteTd.inscriptionId` ; est référencée par **Copie** (un Inscription pour plusieurs Copie) par `Copie.inscriptionId` (facultative) ; est référencée par **Resultat** (un Inscription pour plusieurs Resultat) par `Resultat.inscriptionId` ; est référencée par **DecisionJury** (un Inscription pour plusieurs DecisionJury) par `DecisionJury.inscriptionId` (facultative) ; est référencée par **Requete** (un Inscription pour plusieurs Requete) par `Requete.inscriptionId` ; est référencée par **DemandeCorrection** (un Inscription pour plusieurs DemandeCorrection) par `DemandeCorrection.inscriptionId` (facultative) ; est référencée par **Moratoire** (un Inscription pour plusieurs Moratoire) par `Moratoire.inscriptionId` ; est référencée par **RetenueResultats** (un Inscription pour plusieurs RetenueResultats) par `RetenueResultats.inscriptionId`.

### Table LigneProgramme

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| inscriptionId | TEXT | FK → Inscription.id | oui |  | Référence vers la table Inscription |
| matiereId | TEXT | FK → Matiere.id | oui |  | matière de la maquette de l'année en cours (pour une DETTE : du niveau inférieur) |
| type | énumération TypeLigneProgramme |  | oui |  | valeurs : COURANTE, REPRISE, DETTE |
| dispensee | BOOLEAN |  | oui | false | true = acquise, non recomposée ; la note acquise est reprise (RG-20) |
| acquisId | TEXT | FK → Acquis.id | non |  | acquis qui justifie la dispense |
| noteTdReportee | NUMERIC(5,2) |  | non |  | note de TD de l'année précédente si conservée (RG-21) |
| motif | TEXT |  | non |  | obligatoire pour une ligne ajoutée ou retirée à la main |
| referencePv | TEXT |  | non |  | DETTE (RG-22) : référence du PV qui a fixé la dette |
| annulee | BOOLEAN |  | oui | false |  |
| creeParId | TEXT |  | oui |  |  |
| creeLe | TIMESTAMP |  | oui | date et heure courantes | Date et heure de création |

**Contraintes d'unicité** : unicité (inscriptionId, matiereId).

**Relations** : appartient à **Inscription** (plusieurs LigneProgramme pour un Inscription) par la clé étrangère `inscriptionId` ; appartient à **Matiere** (plusieurs LigneProgramme pour un Matiere) par la clé étrangère `matiereId` ; appartient à **Acquis** (plusieurs LigneProgramme pour un Acquis) par la clé étrangère `acquisId`.

### Table Acquis

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| etudiantId | TEXT | FK → Etudiant.id | oui |  | Référence vers la table Etudiant |
| niveau | énumération NiveauAcquis |  | oui |  | valeurs : MATIERE, UE |
| code | TEXT |  | oui |  | code de la matière ou de l'UE (stable d'une année à l'autre) |
| matiereId | TEXT | FK → Matiere.id | non |  | référence dans la maquette de l'année d'acquisition, si connue |
| ueId | TEXT | FK → Ue.id | non |  | Référence vers la table Ue |
| anneeLibelle | TEXT |  | oui |  | année d'acquisition |
| noteFinale | NUMERIC(5,2) |  | non |  | note retenue (délibérée si décision du jury) |
| noteTd | NUMERIC(5,2) |  | non |  | pour une éventuelle conservation du TD (RG-21) |
| creditsAcquis | NUMERIC(5,2) |  | non |  |  |
| origine | énumération OrigineAcquis |  | oui |  | valeurs : CALCUL, HISTORIQUE |
| resultatId | TEXT |  | non |  | résultat d'origine si CALCUL |
| lotImportId | TEXT |  | non |  | lot d'import si HISTORIQUE importé |
| referencePv | TEXT |  | non |  | référence du PV papier si HISTORIQUE |
| valideParId | TEXT |  | non |  | RE, obligatoire pour HISTORIQUE avant usage |
| annule | BOOLEAN |  | oui | false |  |
| motifAnnulation | TEXT |  | non |  |  |
| creeParId | TEXT |  | oui |  |  |
| creeLe | TIMESTAMP |  | oui | date et heure courantes | Date et heure de création |

**Index** : (etudiantId, niveau, code).

**Relations** : appartient à **Etudiant** (plusieurs Acquis pour un Etudiant) par la clé étrangère `etudiantId` ; appartient à **Matiere** (plusieurs Acquis pour un Matiere) par la clé étrangère `matiereId` ; appartient à **Ue** (plusieurs Acquis pour un Ue) par la clé étrangère `ueId` ; est référencée par **LigneProgramme** (un Acquis pour plusieurs LigneProgramme) par `LigneProgramme.acquisId` (facultative).

### Table Paiement

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| inscriptionId | TEXT | FK → Inscription.id | oui |  | Référence vers la table Inscription |
| nature | énumération NaturePaiement |  | oui | DROITS_UNIVERSITAIRES | RG-08 ou RG-52 ; autorisation = droits ≥ seuil ET frais de l'année payés (préinscription ou frais médicaux), ou moratoire ; valeurs : DROITS_UNIVERSITAIRES, FRAIS_MEDICAUX |
| tranche | INTEGER |  | oui |  | 1 ou 2 ; 1 aussi pour un paiement en une fois du montant total (RG-08) |
| montant | INTEGER |  | oui |  | FCFA, > 0 (contrainte CHECK en migration) |
| datePaiement | TIMESTAMP |  | oui |  |  |
| numeroRecu | TEXT |  | oui |  |  |
| banque | TEXT |  | oui |  |  |
| statut | énumération StatutPaiement |  | oui | VALIDE | État de la ligne ; valeurs : VALIDE, ANNULE |
| codeQr | TEXT | unique | non |  | facultatif : contenu du code QR du reçu, s'il en porte un (RG-37b) |
| certifieLe | TIMESTAMP |  | non |  | certification par le service financier (Q47) |
| certifieParNom | TEXT |  | non |  |  |
| certifieSaisiParId | TEXT |  | non |  | compte qui a enregistré la certification |
| motifDepassement | TEXT |  | non |  | RG-08 : droits au-delà du total annuel, enregistrés avec un motif |
| motifAnnulation | TEXT |  | non |  |  |
| annuleParId | TEXT |  | non |  | auteur de la demande d'annulation |
| annulationDemandeeLe | TIMESTAMP |  | non |  | non nul = demande en attente de validation |
| valideAnnulationParId | TEXT |  | non |  |  |
| annulationValideeLe | TIMESTAMP |  | non |  |  |
| motifRefusAnnulation | TEXT |  | non |  |  |
| annulationRefuseeParId | TEXT |  | non |  |  |
| annulationRefuseeLe | TIMESTAMP |  | non |  |  |
| saisiParId | TEXT |  | oui |  |  |
| creeLe | TIMESTAMP |  | oui | date et heure courantes | Date et heure de création |
| version | INTEGER |  | oui | 1 | invariant 10 : 409 VERSION_PERIMEE sur une version périmée |

**Contraintes d'unicité** : unicité (banque, numeroRecu).

**Relations** : appartient à **Inscription** (plusieurs Paiement pour un Inscription) par la clé étrangère `inscriptionId`.

### Table Moratoire

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| inscriptionId | TEXT | FK → Inscription.id | oui |  | Référence vers la table Inscription |
| reference | TEXT | unique | non |  | SIGLE-MOR-AAAA-NNNN, attribuée à la création, jamais réattribuée (RG-61) |
| sessionId | TEXT | FK → Session.id | non |  | session couverte (RG-61) ; nulle pour un moratoire ancien |
| pieces | JSONB |  | non |  | pièces cochées à la demande : [{ id, libelle, libelleEn }] (copie du référentiel) |
| montantAAtteindre | INTEGER |  | non |  | FCFA : seuil de publication de l'étudiant (RG-61) |
| referenceDecision | TEXT |  | non |  | moratoire ancien : référence de la décision du Doyen |
| dateDecision | TIMESTAMP |  | non |  | moratoire ancien : date de la décision |
| echeance | TIMESTAMP |  | oui |  | date limite de régularisation |
| montantDiffere | INTEGER |  | non |  | FCFA (moratoire ancien) |
| semestres | INTEGER |  | oui |  | semestres couverts : celui de la session (RG-61), ou [1], [2], [1, 2] (ancien) |
| motif | TEXT |  | non |  | motif de la demande |
| statut | énumération StatutMoratoire |  | oui | ACTIF | État de la ligne ; valeurs : ACTIF, REGULARISE, EXPIRE, ANNULE, REFUSE |
| saisiParId | TEXT |  | oui |  | GS |
| valideParId | TEXT |  | non |  | RF : obligatoire avant effet |
| valideLe | TIMESTAMP |  | non |  | Date de la validation |
| motifValidation | TEXT |  | non |  | motif de la décision de validation (RG-61) |
| motifStatut | TEXT |  | non |  |  |
| statutParId | TEXT |  | non |  |  |
| statutLe | TIMESTAMP |  | non |  |  |
| version | INTEGER |  | oui | 1 | invariant 10 : 409 VERSION_PERIMEE sur une version périmée |
| creeLe | TIMESTAMP |  | oui | date et heure courantes | Date et heure de création |

**Contraintes d'unicité** : unicité (inscriptionId, referenceDecision).

**Relations** : appartient à **Inscription** (plusieurs Moratoire pour un Inscription) par la clé étrangère `inscriptionId` ; appartient à **Session** (plusieurs Moratoire pour un Session) par la clé étrangère `sessionId` ; est référencée par **PieceJointeMoratoire** (un Moratoire pour plusieurs PieceJointeMoratoire) par `PieceJointeMoratoire.moratoireId`.

### Table RetenueResultats

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| inscriptionId | TEXT | FK → Inscription.id | oui |  | Référence vers la table Inscription |
| sessionId | TEXT |  | oui |  |  |
| motif | énumération MotifRetenue |  | oui |  | Motif saisi par l'utilisateur (obligatoire pour une correction ou une annulation) ; valeurs : NON_PAYE, MORATOIRE |
| montantDu | INTEGER |  | non |  | FCFA restant à payer au moment de la publication |
| creeLe | TIMESTAMP |  | oui | date et heure courantes | Date et heure de création |
| leveeLe | TIMESTAMP |  | non |  |  |
| leveeParId | TEXT |  | non |  | null = levée automatique au paiement |
| motifLevee | TEXT |  | non |  |  |

**Contraintes d'unicité** : unicité (inscriptionId, sessionId).

**Relations** : appartient à **Inscription** (plusieurs RetenueResultats pour un Inscription) par la clé étrangère `inscriptionId`.

## Examens, résultats, jury et requêtes

```mermaid
erDiagram
  Session {
    string id PK
    string anneeId FK
  }
  NoteTd {
    string id PK
    string inscriptionId FK
    string matiereId FK
  }
  Epreuve {
    string id PK
    string matiereId FK
    string sessionId FK
    string salleId FK
  }
  Copie {
    string id PK
    string epreuveId FK
    string inscriptionId FK
  }
  NoteExamen {
    string id PK
    string copieId FK
  }
  ExecutionCalcul {
    string id PK
    string sessionId FK
    string jeuReglesId FK
  }
  Resultat {
    string id PK
    string inscriptionId FK
    string sessionId FK
    string executionId FK
    string decisionId FK
  }
  DecisionJury {
    string id PK
    string sessionId FK
    string inscriptionId FK
  }
  Jury {
    string id PK
    string anneeId FK
    string sessionId FK
  }
  ListeJury {
    string id PK
    string juryId FK
  }
  Requete {
    string id PK
    string inscriptionId FK
    string sessionId FK
  }
  AnneeAcademique ||--o{ Session : "anneeId"
  Inscription ||--o{ NoteTd : "inscriptionId"
  Matiere ||--o{ NoteTd : "matiereId"
  Matiere ||--o{ Epreuve : "matiereId"
  Session ||--o{ Epreuve : "sessionId"
  Salle |o--o{ Epreuve : "salleId"
  Epreuve ||--o{ Copie : "epreuveId"
  Inscription |o--o{ Copie : "inscriptionId"
  Copie ||--o{ NoteExamen : "copieId"
  Session ||--o{ ExecutionCalcul : "sessionId"
  JeuRegles ||--o{ ExecutionCalcul : "jeuReglesId"
  Inscription ||--o{ Resultat : "inscriptionId"
  Session ||--o{ Resultat : "sessionId"
  ExecutionCalcul ||--o{ Resultat : "executionId"
  DecisionJury |o--o{ Resultat : "decisionId"
  Session ||--o{ DecisionJury : "sessionId"
  Inscription |o--o{ DecisionJury : "inscriptionId"
  AnneeAcademique ||--o{ Jury : "anneeId"
  Session |o--o{ Jury : "sessionId"
  Jury ||--o{ ListeJury : "juryId"
  Inscription ||--o{ Requete : "inscriptionId"
  Session ||--o{ Requete : "sessionId"
```

### Table Session

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| anneeId | TEXT | FK → AnneeAcademique.id | oui |  | Référence vers la table AnneeAcademique |
| semestre | INTEGER |  | oui |  | 1 ou 2 |
| type | énumération TypeSession |  | oui |  | valeurs : NORMALE, RATTRAPAGE |
| etat | énumération EtatSession |  | oui | OUVERTE | valeurs : OUVERTE, SAISIE, CONTROLEE, ANONYMAT_LEVE, CALCULEE, PV_PROVISOIRE, DELIBEREE, PUBLIEE, VERROUILLEE |
| modeCalcul | énumération ModeCalcul |  | oui | PONDERE | valeurs : PONDERE, SIMPLE |
| version | INTEGER |  | oui | 1 | Numéro de version de la ligne (contrôle des modifications simultanées : 409 VERSION_PERIMEE) |
| dateLimiteRequetes | TIMESTAMP |  | non |  |  |
| referenceElementsDeliberation | TEXT |  | non |  |  |
| elementsDeliberationChemin | TEXT |  | non |  |  |
| elementsDeliberationEmpreinte | TEXT |  | non |  | SHA-256 du PDF déposé (W-07 étape 4, DA-75) |
| elementsDeliberationDeposeLe | TIMESTAMP |  | non |  |  |
| elementsDeliberationDeposeParId | TEXT |  | non |  |  |

**Contraintes d'unicité** : unicité (anneeId, semestre, type).

**Relations** : appartient à **AnneeAcademique** (plusieurs Session pour un AnneeAcademique) par la clé étrangère `anneeId` ; est référencée par **HistoriqueEtatSession** (un Session pour plusieurs HistoriqueEtatSession) par `HistoriqueEtatSession.sessionId` ; est référencée par **Epreuve** (un Session pour plusieurs Epreuve) par `Epreuve.sessionId` ; est référencée par **ExecutionCalcul** (un Session pour plusieurs ExecutionCalcul) par `ExecutionCalcul.sessionId` ; est référencée par **Resultat** (un Session pour plusieurs Resultat) par `Resultat.sessionId` ; est référencée par **DecisionJury** (un Session pour plusieurs DecisionJury) par `DecisionJury.sessionId` ; est référencée par **Jury** (un Session pour plusieurs Jury) par `Jury.sessionId` (facultative) ; est référencée par **Requete** (un Session pour plusieurs Requete) par `Requete.sessionId` ; est référencée par **DemandeCorrection** (un Session pour plusieurs DemandeCorrection) par `DemandeCorrection.sessionId` (facultative) ; est référencée par **Moratoire** (un Session pour plusieurs Moratoire) par `Moratoire.sessionId` (facultative).

### Table NoteTd

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| inscriptionId | TEXT | FK → Inscription.id | oui |  | Référence vers la table Inscription |
| matiereId | TEXT | FK → Matiere.id | oui |  | Référence vers la table Matiere |
| version | INTEGER |  | oui |  | Numéro de version de la ligne (contrôle des modifications simultanées : 409 VERSION_PERIMEE) |
| presenceParticipation | NUMERIC(4,2) |  | non |  | 0 à presenceMax (8) ; toujours nul en CC_SEUL |
| controleContinu | NUMERIC(4,2) |  | non |  | 0 à controleContinuMax (12), ou ccSeulMax (20) en CC_SEUL |
| total | NUMERIC(5,2) |  | non |  | note de TD calculée (RG-01) ; nulle tant que la ligne est incomplète |
| motif | TEXT |  | non |  | obligatoire pour une correction (valeur déjà saisie modifiée) |
| validee | BOOLEAN |  | oui | false |  |
| valideeParId | TEXT |  | non |  |  |
| auteurId | TEXT |  | oui |  | Utilisateur qui a fait l'opération |
| lotImportId | TEXT |  | non |  |  |
| creeLe | TIMESTAMP |  | oui | date et heure courantes | Date et heure de création |

**Contraintes d'unicité** : unicité (inscriptionId, matiereId, version).

**Index** : (matiereId).

**Relations** : appartient à **Inscription** (plusieurs NoteTd pour un Inscription) par la clé étrangère `inscriptionId` ; appartient à **Matiere** (plusieurs NoteTd pour un Matiere) par la clé étrangère `matiereId`.

### Table Epreuve

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| matiereId | TEXT | FK → Matiere.id | oui |  | Référence vers la table Matiere |
| codeMatiere | TEXT |  | oui |  | code commun aux matières de l'épreuve (RG-20 : stable) |
| sessionId | TEXT | FK → Session.id | oui |  | Référence vers la table Session |
| date | TIMESTAMP |  | non |  | Date de l'opération |
| salleId | TEXT | FK → Salle.id | non |  | Référence vers la table Salle |
| intervalles | JSONB |  | oui | "[]" |  |
| enTetesTerminesLe | TIMESTAMP |  | non |  |  |
| enTetesTerminesParId | TEXT |  | non |  |  |
| notesTermineesLe | TIMESTAMP |  | non |  |  |
| notesTermineesParId | TEXT |  | non |  |  |
| notesValidees | BOOLEAN |  | oui | false | épreuve contrôlée (É-12) |
| notesValideesParId | TEXT |  | non |  |  |
| notesValideesLe | TIMESTAMP |  | non |  |  |
| anonymatLeve | BOOLEAN |  | oui | false |  |
| associationsPointeesParId | TEXT |  | non |  | liste anonymat + nom + matricule vérifiée |
| associationsPointeesLe | TIMESTAMP |  | non |  |  |
| referencePointageAssociations | TEXT |  | non |  | référence de la commission de contrôle |
| notesPointeesParId | TEXT |  | non |  | notes saisies pointées contre la fiche de report de l'enseignant |
| notesPointeesLe | TIMESTAMP |  | non |  |  |
| referenceFicheReport | TEXT |  | non |  | référence de la fiche de report signée par l'enseignant |
| nombrePresents | INTEGER |  | non |  |  |
| referencePresents | TEXT |  | non |  |  |
| presentsSaisisParId | TEXT |  | non |  |  |
| presentsSaisisLe | TIMESTAMP |  | non |  |  |
| anonymatLeveLe | TIMESTAMP |  | non |  |  |
| anonymatLeveParId | TEXT |  | non |  |  |
| motifLevee | TEXT |  | non |  |  |
| alertesLevee | JSONB |  | oui | "[]" |  |
| version | INTEGER |  | oui | 1 | Numéro de version de la ligne (contrôle des modifications simultanées : 409 VERSION_PERIMEE) |

**Contraintes d'unicité** : unicité (matiereId, sessionId) ; unicité (sessionId, codeMatiere).

**Relations** : appartient à **Matiere** (plusieurs Epreuve pour un Matiere) par la clé étrangère `matiereId` ; appartient à **Session** (plusieurs Epreuve pour un Session) par la clé étrangère `sessionId` ; appartient à **Salle** (plusieurs Epreuve pour un Salle) par la clé étrangère `salleId` ; est référencée par **Copie** (un Epreuve pour plusieurs Copie) par `Copie.epreuveId` ; est référencée par **DemandeCorrection** (un Epreuve pour plusieurs DemandeCorrection) par `DemandeCorrection.epreuveId` (facultative).

### Table Copie

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| epreuveId | TEXT | FK → Epreuve.id | oui |  | Référence vers la table Epreuve |
| inscriptionId | TEXT | FK → Inscription.id | non |  | null tant que le matricule saisi sur l'en-tête n'est pas reconnu (RG-39) |
| numeroAnonymat | TEXT |  | oui |  |  |
| matriculeSaisi | TEXT |  | oui |  | tel qu'écrit sur l'en-tête de la feuille de composition |
| origine | énumération OrigineSaisie |  | oui | SAISIE | saisie à la main ou lecture automatique confirmée (RG-49) ; valeurs : SAISIE, LECTURE_CONFIRMEE, LECTURE_CORRIGEE |
| champLuId | TEXT |  | non |  | valeur lue sur l'image de l'en-tête, si origine LECTURE_* |
| rattachement | énumération StatutRattachement |  | oui | RATTACHEE | valeurs : RATTACHEE, MATRICULE_INCONNU |
| composeSansAutorisation | BOOLEAN |  | oui | false | étudiant non autorisé (paiement) : copie acceptée, résultats retenus (RG-30) |
| annulee | BOOLEAN |  | oui | false |  |
| motifAnnulation | TEXT |  | non |  |  |
| annuleeParId | TEXT |  | non |  |  |
| annuleeLe | TIMESTAMP |  | non |  |  |
| rattacheeParId | TEXT |  | non |  |  |
| rattacheeLe | TIMESTAMP |  | non |  |  |
| motifRattachement | TEXT |  | non |  |  |
| creeParId | TEXT |  | oui |  |  |
| creeLe | TIMESTAMP |  | oui | date et heure courantes | Date et heure de création |
| version | INTEGER |  | oui | 1 | Numéro de version de la ligne (contrôle des modifications simultanées : 409 VERSION_PERIMEE) |

**Index** : (epreuveId, numeroAnonymat) ; (epreuveId, inscriptionId).

**Relations** : appartient à **Epreuve** (plusieurs Copie pour un Epreuve) par la clé étrangère `epreuveId` ; appartient à **Inscription** (plusieurs Copie pour un Inscription) par la clé étrangère `inscriptionId` ; est référencée par **NoteExamen** (un Copie pour plusieurs NoteExamen) par `NoteExamen.copieId` ; est référencée par **DemandeCorrection** (un Copie pour plusieurs DemandeCorrection) par `DemandeCorrection.copieId` (facultative).

### Table NoteExamen

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| copieId | TEXT | FK → Copie.id | oui |  | Référence vers la table Copie |
| version | INTEGER |  | oui |  | Numéro de version de la ligne (contrôle des modifications simultanées : 409 VERSION_PERIMEE) |
| presence | énumération StatutPresence |  | oui | PRESENT | valeurs : PRESENT, ABSENT |
| note | NUMERIC(4,2) |  | non |  | null si ABSENT |
| motif | TEXT |  | non |  | obligatoire si version > 1 |
| origine | énumération OrigineSaisie |  | oui | SAISIE | saisie à la main ou lecture automatique confirmée (RG-49) ; valeurs : SAISIE, LECTURE_CONFIRMEE, LECTURE_CORRIGEE |
| champLuId | TEXT |  | non |  | valeur lue sur la fiche de report, si origine LECTURE_* |
| auteurId | TEXT |  | oui |  | Utilisateur qui a fait l'opération |
| creeLe | TIMESTAMP |  | oui | date et heure courantes | Date et heure de création |

**Contraintes d'unicité** : unicité (copieId, version).

**Relations** : appartient à **Copie** (plusieurs NoteExamen pour un Copie) par la clé étrangère `copieId`.

### Table ExecutionCalcul

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| sessionId | TEXT | FK → Session.id | oui |  | Référence vers la table Session |
| numero | INTEGER |  | oui |  | rang de l'exécution dans la session (1, 2…) : la plus haute fait foi, les précédentes sont conservées |
| reference | TEXT | unique | oui |  | CALC-<année>-S<semestre><N\|R>-<numéro> : référence du calcul imprimée sur les documents |
| jeuReglesId | TEXT | FK → JeuRegles.id | oui |  | Référence vers la table JeuRegles |
| empreinteEntrees | TEXT |  | oui |  | SHA-256 des données d'entrée normalisées (moteur, A1) |
| empreinteSorties | TEXT |  | oui |  | SHA-256 de la sérialisation canonique des sorties du moteur |
| anomalies | JSONB |  | oui |  | liste renvoyée par le moteur (non bloquantes), complétée par le service (en-têtes non rattachés, copies absentes) |
| statistiques | JSONB |  | oui |  |  |
| classement | JSONB |  | oui |  |  |
| admisRattrapage | JSONB |  | oui |  |  |
| acquisACreer | JSONB |  | oui |  |  |
| lanceParId | TEXT |  | oui |  |  |
| creeLe | TIMESTAMP |  | oui | date et heure courantes | Date et heure de création |

**Contraintes d'unicité** : unicité (sessionId, numero).

**Relations** : appartient à **Session** (plusieurs ExecutionCalcul pour un Session) par la clé étrangère `sessionId` ; appartient à **JeuRegles** (plusieurs ExecutionCalcul pour un JeuRegles) par la clé étrangère `jeuReglesId` ; est référencée par **Resultat** (un ExecutionCalcul pour plusieurs Resultat) par `Resultat.executionId`.

### Table Resultat

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| inscriptionId | TEXT | FK → Inscription.id | oui |  | Référence vers la table Inscription |
| sessionId | TEXT | FK → Session.id | oui |  | Référence vers la table Session |
| executionId | TEXT | FK → ExecutionCalcul.id | oui |  | Référence vers la table ExecutionCalcul |
| niveau | énumération NiveauResultat |  | oui |  | valeurs : MATIERE, UE, SEMESTRE, ANNEE |
| referenceId | TEXT |  | oui |  | id de la matière, de l'UE, ou "S1"/"S2"/"ANNEE" |
| ueId | TEXT |  | non |  | matière : UE de rattachement |
| typeLigne | énumération TypeLigneProgramme |  | non |  | matière : ligne du programme (COURANTE, REPRISE, DETTE) ; valeurs : COURANTE, REPRISE, DETTE |
| dispensee | BOOLEAN |  | oui | false | matière acquise reprise telle quelle (RG-20) |
| noteTd | NUMERIC(5,2) |  | non |  |  |
| noteTpe | NUMERIC(5,2) |  | non |  |  |
| noteExamen | NUMERIC(5,2) |  | non |  |  |
| noteExamenDeliberee | NUMERIC(5,2) |  | non |  | décision NOTE_EXAMEN (RG-13) |
| noteCalculee | NUMERIC(5,2) |  | non |  |  |
| noteDeliberee | NUMERIC(5,2) |  | non |  |  |
| decisionId | TEXT | FK → DecisionJury.id | non |  | Référence vers la table DecisionJury |
| statut | énumération StatutResultat |  | non |  | null pour le bilan de l'année (passage RG-12 non défini, Q7) ; valeurs : VALIDE, NON_VALIDE, ABSENT, INCOMPLET |
| acquisition | énumération Acquisition |  | non |  | matière (ou UE) acquise : par la note, par compensation, par dispense, par le jury ; valeurs : NOTE, COMPENSATION, DISPENSE, DECISION_JURY |
| credits | NUMERIC(5,2) |  | non |  | crédits de la matière, de l'UE ou du semestre |
| creditsCalcules | NUMERIC(5,2) |  | non |  | année : crédits avant décision du jury |
| creditsAcquis | NUMERIC(5,2) |  | non |  |  |
| lettre | TEXT |  | non |  | cote de la moyenne (A+ à F) selon la grille de notation (RG-27) |
| points | NUMERIC(3,2) |  | non |  | grade points de la cote (0 à 4), pour la moyenne pondérée sur 4 |
| mention | TEXT |  | non |  | mention de la grille (EXCELLENT … ECHEC) |
| mentionEn | TEXT |  | non |  | mention de la grille en anglais |
| mentionRattrapage | TEXT |  | non |  | « (R) » : matière recomposée en rattrapage (RG-23b) |
| mgp | NUMERIC(3,2) |  | non |  | moyenne pondérée sur 4, au niveau semestre, année ou cycle |

**Contraintes d'unicité** : unicité (inscriptionId, sessionId, niveau, referenceId, executionId).

**Index** : (executionId, niveau, referenceId).

**Relations** : appartient à **Inscription** (plusieurs Resultat pour un Inscription) par la clé étrangère `inscriptionId` ; appartient à **Session** (plusieurs Resultat pour un Session) par la clé étrangère `sessionId` ; appartient à **ExecutionCalcul** (plusieurs Resultat pour un ExecutionCalcul) par la clé étrangère `executionId` ; appartient à **DecisionJury** (plusieurs Resultat pour un DecisionJury) par la clé étrangère `decisionId`.

### Table DecisionJury

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| sessionId | TEXT | FK → Session.id | oui |  | Référence vers la table Session |
| type | énumération TypeDecision |  | oui |  | valeurs : COLLECTIVE, INDIVIDUELLE |
| portee | énumération PorteeDecision |  | oui |  | valeurs : NOTE_EXAMEN, MATIERE, UE, SEMESTRE, CREDITS_ANNUELS |
| referenceId | TEXT |  | oui |  | matière, UE ou semestre concerné |
| borneInferieure | NUMERIC(4,2) |  | non |  | décision collective |
| borneSuperieure | NUMERIC(4,2) |  | non |  |  |
| noteAttribuee | NUMERIC(4,2) |  | non |  | null pour une décision CREDITS_ANNUELS |
| creditsAttribues | INTEGER |  | non |  | CREDITS_ANNUELS : crédits accordés (ex. 60) ; bornes = crédits |
| inscriptionId | TEXT | FK → Inscription.id | non |  | décision individuelle |
| motif | TEXT |  | oui |  | Motif saisi par l'utilisateur (obligatoire pour une correction ou une annulation) |
| dateJury | TIMESTAMP |  | oui |  |  |
| ordre | INTEGER |  | oui |  | ordre d'application |
| statut | énumération StatutDecision |  | oui | ACTIVE | État de la ligne ; valeurs : ACTIVE, ANNULEE |
| saisieParId | TEXT |  | oui |  |  |
| creeLe | TIMESTAMP |  | oui | date et heure courantes | Date et heure de création |

**Relations** : appartient à **Session** (plusieurs DecisionJury pour un Session) par la clé étrangère `sessionId` ; appartient à **Inscription** (plusieurs DecisionJury pour un Inscription) par la clé étrangère `inscriptionId` ; est référencée par **Resultat** (un DecisionJury pour plusieurs Resultat) par `Resultat.decisionId` (facultative).

### Table Jury

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| anneeId | TEXT | FK → AnneeAcademique.id | oui |  | Référence vers la table AnneeAcademique |
| portee | énumération PorteeJury |  | oui |  | NIVEAU (passage) ou CYCLE (diplomation) ; valeurs : NIVEAU, CYCLE |
| cycleId | TEXT |  | oui |  |  |
| niveauId | TEXT |  | non |  | dernier niveau du cycle pour une diplomation (L3, M2) |
| formationIds | JSONB |  | oui |  | string[] : formations (spécialités) couvertes |
| intitule | TEXT |  | oui |  | ex. « Jury de synthèse de Licence académique L3 » |
| dateJury | TIMESTAMP |  | oui |  | « en date du 17 septembre 2026 » |
| dateSessionExamen | TIMESTAMP |  | oui |  | « session d'examen du 31 juillet 2026 » |
| sessionId | TEXT | FK → Session.id | non |  | session d'examen de référence (DA-75) |
| presidentNom | TEXT |  | non |  |  |
| creeParId | TEXT |  | oui |  |  |
| creeLe | TIMESTAMP |  | oui | date et heure courantes | Date et heure de création |

**Relations** : appartient à **AnneeAcademique** (plusieurs Jury pour un AnneeAcademique) par la clé étrangère `anneeId` ; appartient à **Session** (plusieurs Jury pour un Session) par la clé étrangère `sessionId` ; est référencée par **ListeJury** (un Jury pour plusieurs ListeJury) par `ListeJury.juryId`.

### Table ListeJury

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| juryId | TEXT | FK → Jury.id | oui |  | Référence vers la table Jury |
| nature | énumération NatureListeJury |  | oui |  | valeurs : INITIALE, ADDITIVE_APRES_REQUETES, ADDITIVE_APRES_REGULARISATION, RECTIFICATIVE |
| numero | INTEGER |  | oui |  | 1 pour la liste initiale, puis 2, 3… pour les listes additives |
| dateListe | TIMESTAMP |  | oui |  |  |
| listePrecedenteId | TEXT |  | non |  |  |
| contenu | JSONB |  | oui |  | instantané figé : rang, matricule, noms, %CAP, moyenne /20, mention |
| statut | énumération StatutListeJury |  | oui | BROUILLON | État de la ligne ; valeurs : BROUILLON, SIGNEE |
| documentId | TEXT |  | non |  | PDF signé archivé (DocumentEdite) |
| motif | TEXT |  | non |  | obligatoire pour une liste additive ou rectificative (requêtes, régularisations) |
| valideParId | TEXT |  | non |  | Utilisateur qui a validé |
| valideLe | TIMESTAMP |  | non |  | Date de la validation |
| motifValidation | TEXT |  | non |  |  |
| signeeParId | TEXT |  | non |  |  |
| signeeLe | TIMESTAMP |  | non |  |  |
| creeParId | TEXT |  | oui |  |  |
| creeLe | TIMESTAMP |  | oui | date et heure courantes | Date et heure de création |

**Contraintes d'unicité** : unicité (juryId, numero).

**Relations** : appartient à **Jury** (plusieurs ListeJury pour un Jury) par la clé étrangère `juryId`.

### Table Requete

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| numero | TEXT | unique | non |  | REQ-AAAA-NNNN, attribué à l'enregistrement (É-16) |
| version | INTEGER |  | oui | 1 | Numéro de version de la ligne (contrôle des modifications simultanées : 409 VERSION_PERIMEE) |
| inscriptionId | TEXT | FK → Inscription.id | oui |  | Référence vers la table Inscription |
| sessionId | TEXT | FK → Session.id | oui |  | Référence vers la table Session |
| matiereId | TEXT |  | oui |  |  |
| motif | TEXT |  | oui |  | Motif saisi par l'utilisateur (obligatoire pour une correction ou une annulation) |
| pieceJointeChemin | TEXT |  | non |  |  |
| statut | énumération StatutRequete |  | oui | RECUE | État de la ligne ; valeurs : RECUE, EN_COURS, FONDEE, NON_FONDEE |
| decisionMotif | TEXT |  | non |  |  |
| nouvelleNote | NUMERIC(4,2) |  | non |  |  |
| noteExamenId | TEXT |  | non |  |  |
| executionId | TEXT |  | non |  |  |
| recueParId | TEXT |  | oui |  |  |
| traiteeParId | TEXT |  | non |  |  |
| recueLe | TIMESTAMP |  | oui | date et heure courantes |  |
| traiteeLe | TIMESTAMP |  | non |  |  |

**Relations** : appartient à **Inscription** (plusieurs Requete pour un Inscription) par la clé étrangère `inscriptionId` ; appartient à **Session** (plusieurs Requete pour un Session) par la clé étrangère `sessionId`.

## Comptes, journal, imports et éditions

```mermaid
erDiagram
  Utilisateur {
    string id PK
  }
  AffectationRole {
    string id PK
    string utilisateurId FK
  }
  JournalAudit {
    bigint id PK
  }
  LotImport {
    string id PK
  }
  DocumentEdite {
    string id PK
    string etablissementId FK
  }
  Utilisateur ||--o{ AffectationRole : "utilisateurId"
  Etablissement ||--o{ DocumentEdite : "etablissementId"
```

### Table Utilisateur

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| identifiant | TEXT | unique | oui |  |  |
| nom | TEXT |  | oui |  | nom de famille (contrat de l'interface, modèle Excel de paramétrage É-27) |
| prenoms | TEXT |  | oui | "" | Prénoms |
| courriel | TEXT |  | non |  |  |
| telephone | TEXT |  | non |  |  |
| motDePasseHash | TEXT |  | oui |  | argon2id |
| statut | énumération StatutCompte |  | oui | ACTIF | cycle de vie du compte (RG-46) ; valeurs : ACTIF, DESACTIVE, SUPPRIME |
| statutMotif | TEXT |  | non |  | motif de la dernière désactivation, réactivation ou suppression |
| statutLe | TIMESTAMP |  | non |  | date du dernier changement de statut |
| statutParId | TEXT |  | non |  | administrateur qui a changé le statut |
| derniereConnexion | TIMESTAMP |  | non |  | dernière connexion réussie ; null = compte jamais utilisé |
| echecsConnexion | INTEGER |  | oui | 0 |  |
| bloqueJusqua | TIMESTAMP |  | non |  |  |
| doitChangerMotDePasse | BOOLEAN |  | oui | true |  |
| langue | énumération Langue |  | oui | FR | langue d'interface choisie (sélecteur FR \| EN) ; valeurs : FR, EN |
| secretTotp | TEXT |  | non |  | double authentification (Q75) : secret chiffré, renseigné à l'activation |
| totpActif | BOOLEAN |  | oui | false |  |
| creeLe | TIMESTAMP |  | oui | date et heure courantes | Date et heure de création |
| version | INTEGER |  | oui | 1 | contrôle de concurrence (invariant 10) |

**Relations** : est référencée par **SessionConnexion** (un Utilisateur pour plusieurs SessionConnexion) par `SessionConnexion.utilisateurId` ; est référencée par **AffectationRole** (un Utilisateur pour plusieurs AffectationRole) par `AffectationRole.utilisateurId`.

### Table AffectationRole

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| utilisateurId | TEXT | FK → Utilisateur.id | oui |  | Référence vers la table Utilisateur |
| profil | TEXT |  | oui |  | code défini dans docs/habilitations.yaml (ADM, GS, OSE, OSN, RE, SJ, ENS, RF… ou profil ajouté par la FSEG) |
| perimetre | JSONB |  | non |  | { niveaux?: string[], filieres?: string[], matieres?: string[], sessions?: string[] } |
| derogation | TEXT |  | non |  | motif si cumul « sous condition » accepté |
| valideDu | TIMESTAMP |  | non |  | titulaires désignés à la configuration des sessions (H1) : affectation datée |
| valideAu | TIMESTAMP |  | non |  |  |
| valideParId | TEXT |  | non |  | RF pour les profils de validation_affectation (RE, SJ) : sans effet tant qu'il est vide |
| valideLe | TIMESTAMP |  | non |  | Date de la validation |
| validationRequise | BOOLEAN |  | oui | false |  |
| motifValidation | TEXT |  | non |  |  |
| actif | BOOLEAN |  | oui | true | false = profil retiré ou refusé par RF (jamais supprimé) |
| creeLe | TIMESTAMP |  | oui | date et heure courantes | Date et heure de création |

**Contraintes d'unicité** : unicité (utilisateurId, profil).

**Relations** : appartient à **Utilisateur** (plusieurs AffectationRole pour un Utilisateur) par la clé étrangère `utilisateurId`.

### Table JournalAudit

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | BIGINT | PK | oui | auto-incrément | Identifiant technique de la ligne |
| date | TIMESTAMP |  | oui | date et heure courantes | Date de l'opération |
| utilisateurId | TEXT |  | non |  |  |
| action | TEXT |  | oui |  | ex. NOTE_EXAMEN_CORRIGEE, SESSION_PUBLIEE, PAIEMENT_ANNULE |
| objet | TEXT |  | oui |  | nom de l'entité |
| objetId | TEXT |  | oui |  |  |
| ancienneValeur | JSONB |  | non |  |  |
| nouvelleValeur | JSONB |  | non |  |  |
| motif | TEXT |  | non |  | Motif saisi par l'utilisateur (obligatoire pour une correction ou une annulation) |
| adresseIp | TEXT |  | non |  |  |
| poste | TEXT |  | non |  | nom du poste de travail, s'il est connu |
| empreintePrecedente | CHAR(64) |  | oui |  | empreinte de la ligne précédente ; 64 zéros pour la première (DA-20) |
| empreinte | CHAR(64) | unique | oui |  | SHA-256 de empreintePrecedente + contenu canonique de la ligne |

**Index** : (objet, objetId) ; (utilisateurId, date).

### Table LotImport

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| type | énumération TypeImport |  | oui |  | valeurs : ETUDIANTS, NOTES_TD, MAQUETTE, ACQUIS_HISTORIQUES, ARRIERES, PARAMETRAGE |
| fichierChemin | TEXT |  | oui |  | Chemin du fichier archivé sur le serveur |
| nomFichier | TEXT |  | oui |  |  |
| mappingColonnes | JSONB |  | oui |  |  |
| statut | énumération StatutImport |  | oui | ANALYSE | État de la ligne ; valeurs : ANALYSE, VALIDE, ABANDONNE |
| lignesAcceptees | INTEGER |  | oui | 0 |  |
| lignesRejetees | INTEGER |  | oui | 0 |  |
| rapport | JSONB |  | oui |  | lignes rejetées + motifs, différences ; pour PARAMETRAGE : par feuille |
| anneeId | TEXT |  | non |  | PARAMETRAGE : année paramétrée |
| matiereId | TEXT |  | non |  | NOTES_TD : matière dont le fichier porte les notes |
| versionModele | TEXT |  | non |  | PARAMETRAGE : version du modèle de classeur (contrôle de structure) |
| empreinteFichier | TEXT |  | non |  | SHA-256 du fichier chargé, archivé avec son rapport |
| auteurId | TEXT |  | oui |  | Utilisateur qui a fait l'opération |
| creeLe | TIMESTAMP |  | oui | date et heure courantes | Date et heure de création |
| valideLe | TIMESTAMP |  | non |  | Date de la validation |

### Table DocumentEdite

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| type | énumération TypeDocument |  | oui |  | valeurs : LISTE_ETUDIANTS, LISTE_PAIEMENTS, LISTE_AUTORISES, NOTES_TD, LISTE_ANONYMATS, LISTE_NOTES_ANONYMAT, RESULTATS_MATIERE, ADMIS_RATTRAPAGE, PV_UE, PV_RECAPITULATIF, PV_SYNTHESE_SEMESTRIELLE, PV_SYNTHESE_GENERALE, PV_RECAPITULATIF_CYCLE, LISTE_JURY, LISTE_ADMIS, LISTE_REDOUBLANTS, LISTE_DETTES, LISTE_RESULTATS_RETENUS, LISTE_MORATOIRES, FICHE_PREINSCRIPTION, LISTE_DOSSIERS_PREINSCRIPTION, LISTE_PREINSCRITS, PROGRAMME_ETUDIANT, CLASSEMENT, RELEVE_NOTES, RECU_PAIEMENT, CERTIFICAT_SCOLARITE, PROFIL_ACADEMIQUE, LISTE_MATIERES, GRILLE_MODULES, STATISTIQUES, SYNTHESE_PILOTAGE, FEUILLE_PRESENCE, PV_NOTES_TD |
| parametres | JSONB |  | oui |  | filtres utilisés (session, formation, UE…) |
| definitif | BOOLEAN |  | oui | false |  |
| langue | énumération Langue |  | non |  | langue d'édition ; null = document bilingue (Q59) ; valeurs : FR, EN |
| format | énumération FormatEdition |  | oui | PDF | valeurs : PDF, XLSX |
| reference | TEXT | unique | non |  | SIGLE-CODE-AAAA-NNNN (définitif) ou SIGLE-PROV-AAAA-NNNN (provisoire), imprimée avec le statut (DA-82) |
| tacheId | TEXT |  | non |  | tâche différée qui produit le fichier |
| executionId | TEXT |  | non |  |  |
| etablissementId | TEXT | FK → Etablissement.id | oui |  | version de l'en-tête utilisée (É-21 critère 2) |
| fichierChemin | TEXT |  | non |  | null tant que la tâche n'a pas produit le fichier |
| empreinte | TEXT |  | non |  | SHA-256 du fichier produit |
| remplaceParId | TEXT |  | non |  | document édité qui le remplace après un recalcul (requête fondée, § 7.3) |
| editeParId | TEXT |  | oui |  |  |
| editeLe | TIMESTAMP |  | oui | date et heure courantes |  |

**Index** : (editeParId, editeLe).

**Relations** : appartient à **Etablissement** (plusieurs DocumentEdite pour un Etablissement) par la clé étrangère `etablissementId`.

## Autres tables

```mermaid
erDiagram
  HistoriqueEtatSession {
    string id PK
    string sessionId FK
  }
  SaisieTd {
    string id PK
    string matiereId FK
  }
  DemandeCorrection {
    string id PK
    string sessionId FK
    string epreuveId FK
    string copieId FK
    string matiereId FK
    string inscriptionId FK
  }
  SessionConnexion {
    string id PK
    string utilisateurId FK
  }
  TacheDifferee {
    string id PK
  }
  PieceJointeMoratoire {
    string id PK
    string moratoireId FK
  }
  PieceMoratoire {
    string id PK
  }
  DemandePublication {
    string id PK
  }
  DemandeReouverture {
    string id PK
  }
  PosteHorsLigne {
    string id PK
  }
  LotSynchronisation {
    string id PK
    string posteId FK
  }
  LotLecture {
    string id PK
  }
  ChampLu {
    string id PK
    string lotId FK
  }
  Notification {
    string id PK
  }
  NotificationLecture {
    string id PK
    string notificationId FK
  }
  Session ||--o{ HistoriqueEtatSession : "sessionId"
  Matiere ||--o| SaisieTd : "matiereId"
  Session |o--o{ DemandeCorrection : "sessionId"
  Epreuve |o--o{ DemandeCorrection : "epreuveId"
  Copie |o--o{ DemandeCorrection : "copieId"
  Matiere |o--o{ DemandeCorrection : "matiereId"
  Inscription |o--o{ DemandeCorrection : "inscriptionId"
  Utilisateur ||--o{ SessionConnexion : "utilisateurId"
  Moratoire ||--o{ PieceJointeMoratoire : "moratoireId"
  PosteHorsLigne ||--o{ LotSynchronisation : "posteId"
  LotLecture ||--o{ ChampLu : "lotId"
  Notification ||--o{ NotificationLecture : "notificationId"
```

### Table HistoriqueEtatSession

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| sessionId | TEXT | FK → Session.id | oui |  | Référence vers la table Session |
| etatAvant | énumération EtatSession |  | non |  | valeurs : OUVERTE, SAISIE, CONTROLEE, ANONYMAT_LEVE, CALCULEE, PV_PROVISOIRE, DELIBEREE, PUBLIEE, VERROUILLEE |
| etat | énumération EtatSession |  | oui |  | valeurs : OUVERTE, SAISIE, CONTROLEE, ANONYMAT_LEVE, CALCULEE, PV_PROVISOIRE, DELIBEREE, PUBLIEE, VERROUILLEE |
| action | TEXT |  | oui |  | action de la table des états (sessions.etats.ts) : CREER, SAISIR_EN_TETE, CONTROLER… |
| motif | TEXT |  | non |  | Motif saisi par l'utilisateur (obligatoire pour une correction ou une annulation) |
| parId | TEXT |  | oui |  |  |
| le | TIMESTAMP |  | oui | date et heure courantes |  |

**Index** : (sessionId, le).

**Relations** : appartient à **Session** (plusieurs HistoriqueEtatSession pour un Session) par la clé étrangère `sessionId`.

### Table SaisieTd

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| matiereId | TEXT | FK → Matiere.id, unique | oui |  | Référence vers la table Matiere |
| termineeLe | TIMESTAMP |  | non |  |  |
| termineeParId | TEXT |  | non |  |  |
| valideeLe | TIMESTAMP |  | non |  |  |
| valideeParId | TEXT |  | non |  |  |
| version | INTEGER |  | oui | 1 | Numéro de version de la ligne (contrôle des modifications simultanées : 409 VERSION_PERIMEE) |

**Relations** : appartient à **Matiere** (plusieurs SaisieTd pour un Matiere) par la clé étrangère `matiereId`.

### Table DemandeCorrection

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| numero | TEXT | unique | oui |  | DC-AAAA-NNNN, attribué sous verrou consultatif |
| objet | énumération ObjetDemandeCorrection |  | oui |  | valeurs : EN_TETE, NOTE_EXAMEN, NOTE_TD, MAQUETTE, ETABLISSEMENT |
| sessionId | TEXT | FK → Session.id | non |  | session de l'épreuve, ou session normale du semestre (TD) |
| epreuveId | TEXT | FK → Epreuve.id | non |  | Référence vers la table Epreuve |
| copieId | TEXT | FK → Copie.id | non |  | Référence vers la table Copie |
| matiereId | TEXT | FK → Matiere.id | non |  | Référence vers la table Matiere |
| inscriptionId | TEXT | FK → Inscription.id | non |  | NOTE_TD seulement ; jamais pour une note d'examen |
| cible | TEXT |  | non |  | MAQUETTE, ETABLISSEMENT : ce qui est à corriger (« UE ECO101 – intitulé ») |
| valeurActuelle | JSONB |  | non |  | relevée par le serveur au dépôt |
| valeurProposee | JSONB |  | oui |  |  |
| motif | TEXT |  | oui |  | Motif saisi par l'utilisateur (obligatoire pour une correction ou une annulation) |
| pieceReference | TEXT |  | non |  |  |
| statut | énumération StatutDemandeCorrection |  | oui | EN_ATTENTE | État de la ligne ; valeurs : EN_ATTENTE, APPLIQUEE, TRAITEE, REFUSEE, ANNULEE |
| recalculRequis | BOOLEAN |  | oui | false | appliquée après le calcul de la session |
| demandeParId | TEXT |  | oui |  |  |
| demandeLe | TIMESTAMP |  | oui | date et heure courantes |  |
| traiteParId | TEXT |  | non |  |  |
| traiteLe | TIMESTAMP |  | non |  |  |
| motifDecision | TEXT |  | non |  |  |
| version | INTEGER |  | oui | 1 | Numéro de version de la ligne (contrôle des modifications simultanées : 409 VERSION_PERIMEE) |

**Index** : (statut, objet) ; (demandeParId) ; (epreuveId) ; (matiereId).

**Relations** : appartient à **Session** (plusieurs DemandeCorrection pour un Session) par la clé étrangère `sessionId` ; appartient à **Epreuve** (plusieurs DemandeCorrection pour un Epreuve) par la clé étrangère `epreuveId` ; appartient à **Copie** (plusieurs DemandeCorrection pour un Copie) par la clé étrangère `copieId` ; appartient à **Matiere** (plusieurs DemandeCorrection pour un Matiere) par la clé étrangère `matiereId` ; appartient à **Inscription** (plusieurs DemandeCorrection pour un Inscription) par la clé étrangère `inscriptionId` ; est référencée par **Etablissement** (un DemandeCorrection pour plusieurs Etablissement) par `Etablissement.renvoiDemandeId` (facultative).

### Table SessionConnexion

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| utilisateurId | TEXT | FK → Utilisateur.id | oui |  | Référence vers la table Utilisateur |
| empreinteJeton | CHAR(64) | unique | oui |  |  |
| creeLe | TIMESTAMP |  | oui | date et heure courantes | Date et heure de création |
| derniereActivite | TIMESTAMP |  | oui | date et heure courantes |  |
| fermeeLe | TIMESTAMP |  | non |  |  |
| motifFermeture | TEXT |  | non |  | DECONNEXION, EXPIRATION, COMPTE_DESACTIVE… |
| adresseIp | TEXT |  | non |  |  |

**Index** : (utilisateurId).

**Relations** : appartient à **Utilisateur** (plusieurs SessionConnexion pour un Utilisateur) par la clé étrangère `utilisateurId`.

### Table TacheDifferee

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| type | TEXT |  | oui |  | EDITION_PV, EDITION_RELEVES, IMPORT_APPLIQUER, CALCUL_SESSION, GENERATION_PAQUET_RETOUR… |
| parametres | JSONB |  | oui |  | Paramètres au format JSON |
| statut | énumération StatutTache |  | oui | EN_ATTENTE | État de la ligne ; valeurs : EN_ATTENTE, EN_COURS, TERMINEE, ECHOUEE, ANNULEE |
| priorite | INTEGER |  | oui | 5 | 1 = la plus haute |
| tentatives | INTEGER |  | oui | 0 | 3 au plus, puis ECHOUEE |
| avancement | INTEGER |  | oui | 0 | pourcentage affiché à l'écran |
| resultat | JSONB |  | non |  | par exemple { documentId } ou { lotImportId } |
| erreur | TEXT |  | non |  | JSON { code, cle, params } : code d'erreur stable, message traduit à la lecture |
| fonction | TEXT |  | non |  | fonction F-xx de habilitations.yaml : qui la détient peut suivre la tâche (en plus du demandeur) |
| demandeParId | TEXT |  | oui |  |  |
| creeLe | TIMESTAMP |  | oui | date et heure courantes | Date et heure de création |
| debuteLe | TIMESTAMP |  | non |  |  |
| termineLe | TIMESTAMP |  | non |  |  |

**Index** : (statut, priorite, creeLe).

### Table PieceJointeMoratoire

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| moratoireId | TEXT | FK → Moratoire.id | oui |  | Référence vers la table Moratoire |
| nomFichier | TEXT |  | oui |  | nom d'origine, affiché seulement |
| typeMime | TEXT |  | oui |  | application/pdf, image/png ou image/jpeg, reconnu au contenu du fichier |
| taille | INTEGER |  | oui |  | octets |
| fichierChemin | TEXT |  | oui |  | Chemin du fichier archivé sur le serveur |
| empreinte | TEXT |  | oui |  | SHA-256 du fichier |
| deposeParId | TEXT |  | oui |  |  |
| deposeLe | TIMESTAMP |  | oui | date et heure courantes |  |

**Index** : (moratoireId).

**Relations** : appartient à **Moratoire** (plusieurs PieceJointeMoratoire pour un Moratoire) par la clé étrangère `moratoireId`.

### Table PieceMoratoire

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| libelle | TEXT |  | oui |  | Libellé en français |
| libelleEn | TEXT |  | non |  | Libellé en anglais |
| ordre | INTEGER |  | oui | 0 | Ordre d'affichage ou d'application |
| active | BOOLEAN |  | oui | true |  |
| version | INTEGER |  | oui | 1 | Numéro de version de la ligne (contrôle des modifications simultanées : 409 VERSION_PERIMEE) |
| creeParId | TEXT |  | oui |  |  |
| creeLe | TIMESTAMP |  | oui | date et heure courantes | Date et heure de création |

### Table DemandePublication

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| sessionId | TEXT |  | oui |  |  |
| statut | énumération StatutDemandePublication |  | oui | EN_ATTENTE | État de la ligne ; valeurs : EN_ATTENTE, VALIDEE, REFUSEE |
| motif | TEXT |  | oui |  | Motif saisi par l'utilisateur (obligatoire pour une correction ou une annulation) |
| demandeParId | TEXT |  | oui |  |  |
| demandeLe | TIMESTAMP |  | oui | date et heure courantes |  |
| decisionParId | TEXT |  | non |  |  |
| decisionLe | TIMESTAMP |  | non |  |  |
| motifDecision | TEXT |  | non |  |  |

**Index** : (sessionId).

### Table DemandeReouverture

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| sessionId | TEXT |  | oui |  |  |
| statut | énumération StatutDemandePublication |  | oui | EN_ATTENTE | État de la ligne ; valeurs : EN_ATTENTE, VALIDEE, REFUSEE |
| motif | TEXT |  | oui |  | Motif saisi par l'utilisateur (obligatoire pour une correction ou une annulation) |
| demandeParId | TEXT |  | oui |  |  |
| demandeLe | TIMESTAMP |  | oui | date et heure courantes |  |
| decisionParId | TEXT |  | non |  |  |
| decisionLe | TIMESTAMP |  | non |  |  |
| motifDecision | TEXT |  | non |  |  |

**Index** : (sessionId).

### Table PosteHorsLigne

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| code | TEXT | unique | oui |  | n° court imprimé dans les numéros de dépôt (ex. HL-03) |
| libelle | TEXT |  | oui |  | ex. « Portable scolarité n° 3 » |
| agents | TEXT |  | oui |  | identifiants des comptes autorisés à l'utiliser hors ligne |
| enroleLe | TIMESTAMP |  | oui | date et heure courantes |  |
| enroleParId | TEXT |  | oui |  |  |
| valideJusqua | TIMESTAMP |  | oui |  | fin d'autorisation du portable |
| revoqueLe | TIMESTAMP |  | non |  | révocation : effacement des données à la prochaine connexion |
| motifRevocation | TEXT |  | non |  |  |
| derniereSynchro | TIMESTAMP |  | non |  |  |

**Relations** : est référencée par **DossierPreinscription** (un PosteHorsLigne pour plusieurs DossierPreinscription) par `DossierPreinscription.posteId` (facultative) ; est référencée par **LotSynchronisation** (un PosteHorsLigne pour plusieurs LotSynchronisation) par `LotSynchronisation.posteId`.

### Table LotSynchronisation

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| posteId | TEXT | FK → PosteHorsLigne.id | oui |  | Référence vers la table PosteHorsLigne |
| agentId | TEXT |  | oui |  |  |
| debut | TIMESTAMP |  | oui | date et heure courantes |  |
| fin | TIMESTAMP |  | non |  |  |
| recus | INTEGER |  | oui | 0 |  |
| acceptes | INTEGER |  | oui | 0 |  |
| enConflit | INTEGER |  | oui | 0 |  |
| refuses | INTEGER |  | oui | 0 |  |
| rapport | JSONB |  | oui |  | résultat dossier par dossier (idLocal, numéro de dépôt, résultat, motif) |

**Relations** : appartient à **PosteHorsLigne** (plusieurs LotSynchronisation pour un PosteHorsLigne) par la clé étrangère `posteId`.

### Table LotLecture

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| usage | énumération UsageLecture |  | oui |  | valeurs : DOSSIER_CANDIDAT, EN_TETES, FICHE_REPORT |
| epreuveId | TEXT |  | non |  | en-têtes et fiches de report |
| dossierId | TEXT |  | non |  | dossier du candidat |
| fichierChemin | TEXT |  | oui |  | PDF ou images déposés, stockage protégé |
| empreinte | TEXT |  | oui |  | SHA-256 du fichier |
| statut | énumération StatutLotLecture |  | oui | LECTURE_EN_COURS | État de la ligne ; valeurs : LECTURE_EN_COURS, A_VERIFIER, CONFIRME, ABANDONNE |
| pages | INTEGER |  | oui |  |  |
| auteurId | TEXT |  | oui |  | Utilisateur qui a fait l'opération |
| creeLe | TIMESTAMP |  | oui | date et heure courantes | Date et heure de création |

**Relations** : est référencée par **ChampLu** (un LotLecture pour plusieurs ChampLu) par `ChampLu.lotId`.

### Table ChampLu

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| lotId | TEXT | FK → LotLecture.id | oui |  | Référence vers la table LotLecture |
| page | INTEGER |  | oui |  |  |
| zone | JSONB |  | oui |  | rectangle lu sur l'image : x, y, largeur, hauteur |
| cible | TEXT |  | oui |  | ce que représente la valeur : numeroAnonymat, matricule, note, noms, dateNaissance, piece… |
| valeurProposee | TEXT |  | non |  | null = illisible |
| confiance | NUMERIC(4,3) |  | oui |  |  |
| alerte | TEXT |  | non |  | contrôle métier en échec (matricule inconnu, note hors bornes…) |
| valeurRetenue | TEXT |  | non |  |  |
| confirmeParId | TEXT |  | non |  |  |
| confirmeLe | TIMESTAMP |  | non |  |  |

**Relations** : appartient à **LotLecture** (plusieurs ChampLu pour un LotLecture) par la clé étrangère `lotId`.

### Table Notification

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| destinataireId | TEXT |  | non |  |  |
| fonction | TEXT |  | non |  | droit destinataire (F-xx), avec niveau |
| niveau | TEXT |  | non |  | E, V ou L |
| type | TEXT |  | oui |  | EN_TETES_VALIDES, NOTES_VALIDEES, SAISIE_RENVOYEE, ANONYMAT_LEVE |
| cle | TEXT |  | oui |  | clé du message dans fr.json / en.json |
| params | JSONB |  | oui | "{}" |  |
| lien | TEXT |  | non |  | chemin de l'écran concerné dans l'interface |
| creeLe | TIMESTAMP |  | oui | date et heure courantes | Date et heure de création |
| creeParId | TEXT |  | non |  | auteur de l'événement : ne reçoit pas sa propre notification |

**Index** : (destinataireId) ; (fonction, niveau).

**Relations** : est référencée par **NotificationLecture** (un Notification pour plusieurs NotificationLecture) par `NotificationLecture.notificationId`.

### Table NotificationLecture

| Colonne | Type SQL | Clé | Obligatoire | Valeur par défaut | Description |
| --- | --- | --- | --- | --- | --- |
| id | UUID (texte) | PK | oui | UUID généré | Identifiant technique de la ligne |
| notificationId | TEXT | FK → Notification.id | oui |  | Référence vers la table Notification |
| utilisateurId | TEXT |  | oui |  |  |
| luLe | TIMESTAMP |  | oui | date et heure courantes |  |

**Contraintes d'unicité** : unicité (notificationId, utilisateurId).

**Relations** : appartient à **Notification** (plusieurs NotificationLecture pour un Notification) par la clé étrangère `notificationId`.

## Énumérations

| Énumération | Valeurs |
| --- | --- |
| Langue | FR, EN |
| RoleEnseignant | RESPONSABLE, CO_INTERVENANT, CHARGE_TD |
| StatutAffectation | PROPOSEE, VALIDEE, CLOTUREE, ANNULEE |
| OrigineTraduction | GLOSSAIRE, MOTEUR, SAISIE |
| DispositionEntete | TEXTE_LOGO_TEXTE, LOGO_TEXTE_LOGO |
| DispositionPied | DEUX_COLONNES, CENTREE |
| StatutEtablissement | BROUILLON, SOUMISE, VALIDEE |
| PorteeJury | NIVEAU, CYCLE |
| NatureListeJury | INITIALE, ADDITIVE_APRES_REQUETES, ADDITIVE_APRES_REGULARISATION, RECTIFICATIVE |
| StatutListeJury | BROUILLON, SIGNEE |
| StatutAnnee | EN_PREPARATION, OUVERTE, CLOTUREE |
| StatutJeuRegles | BROUILLON, EN_ATTENTE, VALIDE |
| TypeSession | NORMALE, RATTRAPAGE |
| EtatSession | OUVERTE, SAISIE, CONTROLEE, ANONYMAT_LEVE, CALCULEE, PV_PROVISOIRE, DELIBEREE, PUBLIEE, VERROUILLEE |
| StatutInscription | NOUVEAU, REDOUBLANT, PASSAGE_CONDITIONNEL |
| TypeLigneProgramme | COURANTE, REPRISE, DETTE |
| NiveauAcquis | MATIERE, UE |
| OrigineAcquis | CALCUL, HISTORIQUE |
| OrigineEtudiant | PREINSCRIPTION, IMPORT, SECOURS |
| ModeTd | PRESENCE_ET_CC, CC_SEUL |
| StatutMoratoire | ACTIF, REGULARISE, EXPIRE, ANNULE, REFUSE |
| StatutRattachement | RATTACHEE, MATRICULE_INCONNU |
| MotifRetenue | NON_PAYE, MORATOIRE |
| NaturePaiement | DROITS_UNIVERSITAIRES, FRAIS_MEDICAUX |
| StatutFraisMedicaux | PAYES_PREINSCRIPTION, PAYES, NON_PAYES |
| CanalPreinscription | GUICHET, FICHE_NUMERIQUE, API_UNIVERSITE, HORS_LIGNE |
| StatutDossier | IMPORTE, BROUILLON, SOUMIS, INCOMPLET, EN_COMMISSION, VALIDE, REJETE |
| StatutCorrection | DEMANDEE, VALIDEE, REJETEE |
| StatutPaiement | VALIDE, ANNULE |
| StatutPresence | PRESENT, ABSENT |
| StatutResultat | VALIDE, NON_VALIDE, ABSENT, INCOMPLET |
| NiveauResultat | MATIERE, UE, SEMESTRE, ANNEE |
| Acquisition | NOTE, COMPENSATION, DISPENSE, DECISION_JURY |
| TypeDecision | COLLECTIVE, INDIVIDUELLE |
| PorteeDecision | NOTE_EXAMEN, MATIERE, UE, SEMESTRE, CREDITS_ANNUELS |
| StatutDecision | ACTIVE, ANNULEE |
| StatutRequete | RECUE, EN_COURS, FONDEE, NON_FONDEE |
| TypeImport | ETUDIANTS, NOTES_TD, MAQUETTE, ACQUIS_HISTORIQUES, ARRIERES, PARAMETRAGE |
| StatutImport | ANALYSE, VALIDE, ABANDONNE |
| TypeDocument | LISTE_ETUDIANTS, LISTE_PAIEMENTS, LISTE_AUTORISES, NOTES_TD, LISTE_ANONYMATS, LISTE_NOTES_ANONYMAT, RESULTATS_MATIERE, ADMIS_RATTRAPAGE, PV_UE, PV_RECAPITULATIF, PV_SYNTHESE_SEMESTRIELLE, PV_SYNTHESE_GENERALE, PV_RECAPITULATIF_CYCLE, LISTE_JURY, LISTE_ADMIS, LISTE_REDOUBLANTS, LISTE_DETTES, LISTE_RESULTATS_RETENUS, LISTE_MORATOIRES, FICHE_PREINSCRIPTION, LISTE_DOSSIERS_PREINSCRIPTION, LISTE_PREINSCRITS, PROGRAMME_ETUDIANT, CLASSEMENT, RELEVE_NOTES, RECU_PAIEMENT, CERTIFICAT_SCOLARITE, PROFIL_ACADEMIQUE, LISTE_MATIERES, GRILLE_MODULES, STATISTIQUES, SYNTHESE_PILOTAGE, FEUILLE_PRESENCE, PV_NOTES_TD |
| ModeCalcul | PONDERE, SIMPLE |
| ObjetDemandeCorrection | EN_TETE, NOTE_EXAMEN, NOTE_TD, MAQUETTE, ETABLISSEMENT |
| StatutDemandeCorrection | EN_ATTENTE, APPLIQUEE, TRAITEE, REFUSEE, ANNULEE |
| StatutCompte | ACTIF, DESACTIVE, SUPPRIME |
| FormatEdition | PDF, XLSX |
| StatutTache | EN_ATTENTE, EN_COURS, TERMINEE, ECHOUEE, ANNULEE |
| StatutDemandePublication | EN_ATTENTE, VALIDEE, REFUSEE |
| OrigineSaisie | SAISIE, LECTURE_CONFIRMEE, LECTURE_CORRIGEE |
| UsageLecture | DOSSIER_CANDIDAT, EN_TETES, FICHE_REPORT |
| StatutLotLecture | LECTURE_EN_COURS, A_VERIFIER, CONFIRME, ABANDONNE |
