## Reprise des données

Trois sources alimentent la nouvelle application à sa mise en service : les maquettes officielles, le registre de préinscription tenu sous Excel, et la base de l'application actuelle SYGETU. Chaque reprise passe par l'assistant d'import (É-05) : aperçu, correspondance des colonnes, contrôle ligne à ligne, écriture en une seule transaction et rapport.

### R1. Maquettes officielles

Source : les relevés « Spécialité / Niveau » remis par la FSEG (dix formations pour 2025-2026), extraits dans `docs/referentiel/maquettes-2025-2026.json`.

| Champ du document | Champ de l'application |
| --- | --- |
| Spécialité | `Specialite.libelle` (filière déduite) |
| Niveau (LICENCE1, LICENCE 2, 3 ; Master « 1 ») | `Niveau` (L1, L2, L3, M1) |
| Code et intitulé de l'UE, « Nbre Crédits » | `Ue.code`, `Ue.intitule`, `Ue.credits` |
| CODE, LIBELLÉ de la matière | `Matiere.code`, `Matiere.intitule` |
| %EE, %TD, %TPE | `Matiere.poidsEe`, `poidsTd`, `poidsTpe` (vide = 0) |
| CRÉDIT | `Matiere.credits` |

Contrôles à la reprise : somme des crédits par UE (écart réel sur TDV3412 en L3 MSO : 5 déclarés, 7 dans les matières), somme des pondérations, code d'UE identique à un code de matière (COF4421 en M1 CCA), semestre de chaque UE (non indiqué dans les documents : Q54).

### R2. Registre de préinscription (Excel)

Source : « MODÈLE FICHIER PRÉINSCRIPTION » (une feuille, une ligne par étudiant).

| Colonne Excel | Champ | Traitement |
| --- | --- | --- |
| N° | — | Ignoré |
| MATRICULE | `Etudiant.matricule` | Format `AAEMNNNNX` contrôlé ; le compteur de l'année reprend au plus grand numéro importé |
| NOM(S) ET PRÉNOM(S) | `noms`, `prenoms` | Séparés : mots en capitales = noms, le reste = prénoms ; cas ambigus listés pour vérification |
| DATE DE NAISSANCE | `dateNaissance` | Date Excel ou JJ/MM/AAAA |
| LIEU DE NAISSANCE | `lieuNaissance` | — |
| AGE | — | Recalculé ; écart signalé |
| SEXE | `sexe` | M / F |
| NATIONALITÉ | `nationalite` | Liste normalisée (« Camerounaise ») |
| RÉGION D'ORIGINE, DÉPARTEMENT D'ORIGINE | `region`, `departement` | Référentiel des régions et départements |
| DIPLÔME | `natureBac` | « BAC C », « BAC FIG »… |
| ANNÉE | `anneeBac` | — |
| TÉLÉPHONE | `telephone` | Espaces retirés |
| D.U1, Reçu DU1, DATE | `Paiement` tranche 1 | Créé si le montant est renseigné ; unicité du reçu |
| D.U2, Reçu DU2, DATE | `Paiement` tranche 2 | Idem |
| TOTAL D.U | — | Contrôle : égal à D.U1 + D.U2 |
| SPÉCIALITÉ | `Inscription.formation` | Correspondance avec la maquette de l'année |
| STATUT (ajoutée au registre) | `Inscription.statut` | Nouveau, redoublant ou passage conditionnel ; vide pour un ancien matricule : « nouveau », signalé |
| OBSERVATIONS | Note libre de l'inscription | — |

### R3. Base de l'application actuelle (SYGETU)

Source : la sauvegarde SQL Server `SYGETU_DB` (fichier `BackupEbolowa.bak` du 08/02/2025, puis une sauvegarde récente à faire, mesure M1 du rapport d'audit), restaurée sur une machine de travail avec l'autorisation écrite de la FSEG.

Démarche :

1. Restaurer la base sur une instance SQL Server Express de travail, hors du serveur de la FSEG.
2. Produire l'inventaire : tables, nombre de lignes, années présentes, codes (cycles LIC/MAS/DOC, niveaux, spécialités, UE, matières).
3. Établir la table de correspondance des codes SYGETU vers les codes de la nouvelle application (identiques autant que possible).
4. Exporter en CSV les étudiants, les inscriptions et les résultats délibérés par année.
5. Importer les étudiants (R2 si plus complet), puis les acquis historiques (type ACQUIS_HISTORIQUES) avec la référence du PV d'origine ; validation par le responsable des examens.
6. Rejouer un semestre complet dans la nouvelle application et comparer ligne à ligne avec le PV officiel (critère de recette CA-01).

La base Access `NOUVEAU1415` est inventoriée de la même façon ; sa reprise dépend de son contenu (années 2014-2015 probables).

### R4. Ordre de reprise et contrôles de bout en bout

| Étape | Données | Contrôle de fin |
| --- | --- | --- |
| 1 | Établissement, années, cycles, niveaux, filières, spécialités | Comptes de lignes identiques à l'inventaire |
| 2 | Maquettes (R1) | 60 crédits par formation, écarts documentés |
| 3 | Étudiants et inscriptions (R2, R3) | Aucun matricule en double ; effectif par formation identique au registre |
| 4 | Paiements (R2) | Total des D.U par formation identique au registre |
| 5 | Acquis et dettes (R3, ou PV papier recopiés dans le modèle, V ou NV) ; validation des acquis par RE | Total de crédits par étudiant identique aux PV |
| 5 bis | Arriérés : années dues créées avec leurs formations, puis fichier « Arriérés » | Total des restes dus identique à la liste des impayés |
| 6 | Programmes : génération, dettes importées à l'étape 5 ou ajoutées à la main (É-22), validation RE | Aucun redoublant ni passage conditionnel sans programme validé |
| 7 | Rejeu d'un semestre | Zéro écart avec le PV officiel |
