# É-03 Maquette de l'année : formations, UE, matières

- **Route** : `/parametrage/maquette`
- **Profils** : GS (E) ; OSE, OSN, RE, SJ, ENS, RF (L)
- **Fonctions** : F-01, F-02, F-03, F-04, F-06
- **Objectif** : définir pour une année les formations (niveau × filière × spécialité, RG-32), leurs UE par semestre et leurs matières (code, intitulé, **crédits**, mode de TD).

## Disposition
- Haut : sélecteur d'année + boutons « Nouvelle année » (F-01), « Dupliquer depuis… » (F-04), « Importer depuis Excel » (F-06, ouvre `AssistantImport`).
- Gauche (300 px) : arbre Cycle → Niveau → Filière → Spécialité (formations de l'année). Niveau 1 : filière Tronc commun sans spécialité.
- Droite : pour la formation sélectionnée, deux onglets « Semestre 1 » / « Semestre 2 » ; chaque onglet liste les UE (cartes repliables) et, dans chaque UE, le tableau des matières.

## Champs et validations
**Année** : libellé `AAAA-AAAA` (années consécutives), date de début < date de fin ; unique. Statuts : EN_PREPARATION (« en attente de validation »), OUVERTE (une seule à la fois), CLOTUREE.
**Formation** : niveau, filière ; unique par année. L1 et L2 utilisent la filière « Tronc commun » par défaut.
**UE** : code (unique dans la formation, majuscules, chiffres ou tiret, 2–12 caractères), intitulé, intitulé anglais (proposé automatiquement à la saisie de l'intitulé, corrigeable — RG-41), semestre (1/2), crédits (> 0, 2 décimales).
**Matière** : code (unique dans l'UE), intitulé, intitulé anglais (proposé automatiquement, corrigeable — RG-41), **crédits** (> 0), **%EE / %TD / %TPE** (entiers, somme = 100 ; « avec TD » = %TD > 0), mode de TD. Les enseignants ne se saisissent pas ici : ils sont affectés dans É-19 (RG-40) ; la maquette affiche le responsable de chaque matière et signale les matières sans responsable. Présentation calquée sur la maquette officielle : « CODE · LIBELLÉ · %EE · %TD · %TPE · CRÉDIT », UE en tête de bloc avec « Nbre crédits ».

## Actions
| Action | Profil | Condition | Effet |
| --- | --- | --- | --- |
| Nouvelle année | GS | — | crée l'année EN_PREPARATION (« en attente de validation ») ; RF la valide (`POST /annees/{id}/valider`, F-01 V) : elle devient OUVERTE, refusé tant qu'une autre année est ouverte |
| Clôturer l'année | RF (F-01 V), motif | toutes les sessions VERROUILLEE | année en lecture seule ; `ConfirmationSensible` |
| Dupliquer depuis une année | GS | année cible sans formation | copie formations, UE, matières (pas les étudiants ni les notes), codes conservés ; aperçu (`apercu: true`) avant validation ; option : proposer les affectations en cours (PROPOSEE) |
| Ajouter / modifier UE ou matière | GS | aucune note saisie dans le semestre pour les crédits, pondérations, mode de TD, code et semestre (RG-45 § 6) ; l'intitulé reste modifiable | le retrait n'est pas proposé par l'API (aucune suppression) |
| Valider la maquette | GS | — | refus si une UE est sans matière ; écarts de crédits (RG-05) renvoyés et bloquants ; matières sans responsable signalées sans bloquer |
| Importer | GS | — | voir É-05 (type MAQUETTE) ; les maquettes 2025-2026 fournies sont dans `docs/referentiel/maquettes-2025-2026.json` |

## États et conditions
- Année CLOTUREE → tout en lecture seule.
- Dès qu'une note existe dans un semestre de l'année, crédits, pondérations, mode de TD, code et semestre de ses UE et matières ne changent plus (RG-45 § 6, refus 422 ; afficher `ActionDesactivee` avec la raison) ; la réponse de `GET /formations/{id}/ues` porte `verrouillee` par UE.
- Lecture : `GET /formations` relève de F-02 (sans SJ ni ENS dans `habilitations.yaml`) ; l'arbre d'une formation (`GET /formations/{id}/ues`) relève de F-03 (SJ et ENS en lecture).

## Messages
- « Le code UE-ECO101 existe déjà dans cette formation. »
- « Cette matière a déjà des notes : elle ne peut pas être supprimée. »

## Critères d'acceptation
1. Créer L1 Tronc commun 2026-2027 avec 2 UE au S1 et 3 matières chacune ; affichage conforme.
2. Duplication 2026-2027 → 2027-2028 : mêmes UE et matières, aucune note copiée.
3. Code en double refusé avec message.
4. Profil ENS : écran visible en lecture seule, aucun bouton d'écriture.
5. Toute écriture journalisée (`MAQUETTE_MODIFIEE`).
6. UE dont les crédits diffèrent de la somme des crédits de ses matières : avertissement bloquant à la validation de la maquette (« UE ECO110 : 6 crédits déclarés, 5 crédits de matières. »), RG-05.
7. Une UE sans matière est refusée (« Une UE contient au moins une matière. »).
8. Une formation L3 Gestion avec deux spécialités crée deux formations distinctes, chacune avec sa maquette.
9. Import des 10 maquettes 2025-2026 : 60 crédits par formation ; l'UE TDV3412 (L3 MSO) est signalée : 5 crédits déclarés pour 7 crédits de matières (écart réel des documents fournis, Q55).
10. %EE + %TD + %TPE ≠ 100 refusé : « Les pourcentages de MAT1402 totalisent 90 % au lieu de 100 %. »
11. (Évolution ultérieure) La saisie de l'intitulé « Introduction au droit » propose aussitôt « Introduction to Law » dans le champ anglais ; une correction de l'intitulé anglais est reprise pour toute matière de même intitulé ; l'intitulé anglais s'affiche dans l'interface et sur les documents édités en anglais.

## Réalisation de l'interface (12/12/2026)

Style v3 (15/12/2026, DA-53) : en-tête de page avec phrase-résumé, cartes, titres en serif, badges en pastilles, champs arrondis ; phrase-résumé sous le titre (formations de l'année, UE, matières et crédits de la formation choisie) ; codes d'UE, de matière et de branche en chasse fixe ; intitulé de l'UE en serif avec « crédits · semestre » et son badge ; contour doré des UE incohérentes rétabli ; vue Années : phrase « N années, l'année ouverte ».

Écran porté sur les routes du module `parametrage` (`/annees` et ses actions `valider`, `cloturer`, `dupliquer` ; `/formations`, `/formations/{id}/ues`, `/ues/{id}`, `/ues/{id}/matieres`, `/matieres/{id}`, `/formations/{id}/valider-maquette`). Écarts avec la fiche et les maquettes V06 à V08 :

- **Impression et export** (année, maquette) : retirés, le serveur n'a pas de route d'export pour ces vues.
- **Suppression d'une UE ou d'une matière** : retirée, le serveur n'a pas de route DELETE. Quand des notes existent (`verrouillee`), le semestre et les crédits d'une UE, les crédits, pondérations et mode de TD d'une matière ne sont plus modifiables (bandeau d'explication) ; le code ne se modifie jamais.
- **« Importer une maquette »** : le serveur n'a pas encore de type d'import MAQUETTE (F-06) ; le bouton mène au paramétrage par fichier Excel (É-27, droit F-71 E), qui porte les feuilles Formations, UE et Matières.
- Cohérence des crédits, nombre de matières sans responsable et contrôle de la maquette lus du serveur (`coherente`, `creditsMatieres`, `ValidationMaquette`), jamais recalculés dans l'interface.
- Formations créées par codes (niveau, filière, spécialité) ; les listes viennent du référentiel.
- Sans année choisie (aperçu), l'écran affiche l'état vide « Aucune année académique choisie ».

## Recette du 28/12/2026 (point 8.6-a)

Création d'une année : l'année « AAAA-BBBB » commence en AAAA et finit en BBBB (schéma partagé, message sous la date), et ne chevauche aucune autre année (409 `DOUBLON`, champ `dateDebut`, « Ces dates chevauchent celles de l'année … »). Le contrôle de chevauchement ne porte pas encore sur l'import du classeur de paramétrage (É-27).
