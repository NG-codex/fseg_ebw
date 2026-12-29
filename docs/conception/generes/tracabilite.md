<!-- Fichier généré par `pnpm docs:generer`. Ne pas modifier à la main. -->

# Matrice de traçabilité (générée)

Chaque fonction du cahier d'analyse est suivie jusqu'à ses écrans, aux règles de gestion que ces écrans appliquent, aux routes de l'API qui la portent et aux tests qui la vérifient : tests de recette TR (critères d'acceptation des écrans, Livre 10) et test d'habilitation TH. Une fonction sans écran ou sans route est signalée en fin de tableau.

| Fonction | Libellé | Profils | Écrans | Règles appliquées | Routes API | Tests |
| --- | --- | --- | --- | --- | --- | --- |
| F-01 | Gérer les années académiques | GS E, RE L, RF V | É-03 | RG-05, RG-32, RG-40, RG-41, RG-45 | 4 | TH-001 ; TR-03-01 à 11 |
| F-02 | Gérer la structure des formations | GS E, OSE L, OSN L, RE L, RF L | É-03 | RG-05, RG-32, RG-40, RG-41, RG-45 | 4 | TH-002 ; TR-03-01 à 11 |
| F-03 | Gérer les UE et matières | GS E, OSE L, OSN L, RE L, SJ L, ENS L, RF L | É-03, É-30 | RG-05, RG-31, RG-32, RG-39, RG-40, RG-41, RG-45, RG-53, RG-57 | 7 | TH-003 ; TR-03-01 à 11 ; TR-30-01 à 07 |
| F-04 | Dupliquer une maquette | GS E | É-03 | RG-05, RG-32, RG-40, RG-41, RG-45 | 1 | TH-004 ; TR-03-01 à 11 |
| F-05 | Paramétrer les règles d'évaluation | GS E, RE V, SJ L, RF L | É-04 | RG-02 | 3 | TH-005 ; TR-04-01 à 04 |
| F-06 | Importer la maquette depuis Excel | GS E | É-03, É-05 | RG-01, RG-05, RG-08, RG-18, RG-19, RG-20, RG-22, RG-26, RG-29, RG-32, RG-35, RG-40, RG-41, RG-42, RG-45, RG-52 | 1 | TH-006 ; TR-03-01 à 11 ; TR-05-01 à 10 |
| F-57 | Paramétrer l'identité de l'établissement | GS E, RE L, RF V | É-21, É-30 | RG-31, RG-39, RG-41, RG-53, RG-57 | 7 | TH-007 ; TR-21-01 à 11 ; TR-30-01 à 07 |
| F-68 | Relire et corriger les traductions (glossaire) | GS E, RF V, RE L | É-21 | RG-41, RG-57 | 2 | TH-008 ; TR-21-01 à 11 |
| F-63 | Saisir et contrôler les dossiers de préinscription | GS E, RE L, RF L | É-23 | RG-32, RG-34, RG-36, RG-37, RG-48, RG-49 | 10 | TH-009 ; TR-23-01 à 10 |
| F-64 | Valider un dossier et attribuer le matricule | GS E, RF L | É-23 | RG-32, RG-34, RG-36, RG-37, RG-48, RG-49 | 2 | TH-010 ; TR-23-01 à 10 |
| F-65 | Corriger l'identité d'un étudiant | GS E, RF V, RE L | É-24 | RG-35 | 4 | TH-011 ; TR-24-01 à 04 |
| F-69 | Bloquer ou débloquer un matricule | GS E, RF V, RE L | É-06 | RG-08, RG-30, RG-35, RG-43 | 1 | TH-012 ; TR-06-01 à 08 |
| F-66 | Gérer la campagne de préinscription | GS E, RF V | É-23 | RG-32, RG-34, RG-36, RG-37, RG-48, RG-49 | 3 | TH-013 ; TR-23-01 à 10 |
| F-07 | Importer les étudiants (reprise des données) | GS E | É-05 | RG-01, RG-08, RG-18, RG-19, RG-20, RG-22, RG-26, RG-29, RG-35, RG-42, RG-52 | 1 | TH-014 ; TR-05-01 à 10 |
| F-08 | Mettre à jour les étudiants | GS E | É-05, É-06 | RG-01, RG-08, RG-18, RG-19, RG-20, RG-22, RG-26, RG-29, RG-30, RG-35, RG-42, RG-43, RG-52 | 1 | TH-015 ; TR-05-01 à 10 ; TR-06-01 à 08 |
| F-08bis | Saisir un étudiant manquant (secours) | GS E, RE V, RF L | É-06 | RG-08, RG-30, RG-35, RG-43 | 1 | TH-016 ; TR-06-01 à 08 |
| F-09 | Rechercher et consulter un étudiant | GS L, OSE L, RE L, SJ L, ENS L, RF L | É-06 | RG-08, RG-30, RG-35, RG-43 | 2 | TH-017 ; TR-06-01 à 08 |
| F-58 | Gérer le programme d'une inscription (reprises, dettes, dispenses) | GS E, RE V, SJ L, RF L | É-05, É-22 | RG-01, RG-08, RG-18, RG-19, RG-20, RG-21, RG-22, RG-25, RG-26, RG-29, RG-35, RG-42, RG-52 | 7 | TH-018 ; TR-05-01 à 10 ; TR-22-01 à 08 |
| F-59 | Reprendre les acquis antérieurs (historique) | GS E, RE V, RF L | É-05, É-22 | RG-01, RG-08, RG-18, RG-19, RG-20, RG-21, RG-22, RG-25, RG-26, RG-29, RG-35, RG-42, RG-52 | 6 | TH-019 ; TR-05-01 à 10 ; TR-22-01 à 08 |
| F-60 | Consulter le parcours et les acquis d'un étudiant | GS L, RE L, SJ L, ENS L, RF L | É-22 | RG-19, RG-20, RG-21, RG-22, RG-25, RG-26 | 1 | TH-020 ; TR-22-01 à 08 |
| F-11 | Inscrire un étudiant pour l'année | GS E, RF L | É-07 | RG-08, RG-18, RG-24, RG-25, RG-29, RG-30, RG-37b, RG-42, RG-43, RG-52, RG-54, RG-55 | 2 | TH-021 ; TR-07-01 à 07 |
| F-12 | Enregistrer un reçu de paiement | GS E | É-07 | RG-08, RG-18, RG-24, RG-25, RG-29, RG-30, RG-37b, RG-42, RG-43, RG-52, RG-54, RG-55 | 1 | TH-022 ; TR-07-01 à 07 |
| F-13 | Corriger ou annuler un paiement | GS E, RF V | É-07 | RG-08, RG-18, RG-24, RG-25, RG-29, RG-30, RG-37b, RG-42, RG-43, RG-52, RG-54, RG-55 | 3 | TH-023 ; TR-07-01 à 07 |
| F-14 | Consulter la situation financière | GS L, RE L, RF L | É-07 | RG-08, RG-18, RG-24, RG-25, RG-29, RG-30, RG-37b, RG-42, RG-43, RG-52, RG-54, RG-55 | 1 | TH-024 ; TR-07-01 à 07 |
| F-15 | Produire les listes d'autorisation à composer | GS E, OSE L, RE L, RF L | É-08 | RG-08, RG-09, RG-29 | 1 | TH-025 ; TR-08-01 à 05 |
| F-61 | Créer une demande de moratoire, la valider ou la refuser | GS E, RF V, RE L | É-25 | RG-08, RG-09, RG-29, RG-30, RG-61 | 4 | TH-026 ; TR-25-01 à 04 |
| F-62 | Suivre et lever les résultats retenus | GS L, RE L, SJ L, RF V | É-25 | RG-08, RG-09, RG-29, RG-30, RG-61 | 2 | TH-027 ; TR-25-01 à 04 |
| F-16 | Saisir les notes de TD | OSE E, RE L, ENS E | É-09, É-30 | RG-01, RG-07, RG-31, RG-39, RG-40, RG-53, RG-57, RG-65 | 6 | TH-028 ; TR-09-01 à 07 ; TR-30-01 à 07 |
| F-17 | Importer les notes de TD depuis Excel | OSE E, RE L | É-05, É-09 | RG-01, RG-07, RG-08, RG-18, RG-19, RG-20, RG-22, RG-26, RG-29, RG-35, RG-40, RG-42, RG-52, RG-53, RG-65 | 1 | TH-029 ; TR-05-01 à 10 ; TR-09-01 à 07 |
| F-18 | Valider les notes de TD | RE V | É-09, É-30 | RG-01, RG-07, RG-31, RG-39, RG-40, RG-53, RG-57, RG-65 | 2 | TH-030 ; TR-09-01 à 07 ; TR-30-01 à 07 |
| F-19 | Imprimer les notes de TD | OSE E, RE L, ENS L | É-09 | RG-01, RG-07, RG-40, RG-53, RG-65 | 2 | TH-031 ; TR-09-01 à 07 |
| F-20 | Saisir les en-têtes de copies (anonymat + matricule) | OSE E, RE V | É-10, É-30 | RG-18, RG-19, RG-20, RG-31, RG-39, RG-49, RG-53, RG-56, RG-57, RG-58, RG-59 | 5 | TH-032 ; TR-10-01 à 15 ; TR-30-01 à 07 |
| F-21 | Générer les anonymats (non utilisé : anonymats au composteur, Q14) | RE E | É-10 | RG-18, RG-19, RG-20, RG-31, RG-39, RG-49, RG-53, RG-56, RG-58, RG-59 | — | TH-033 ; TR-10-01 à 15 |
| F-22 | Imprimer les listes anonymats-noms (contrôle) | OSE E, RE E | É-10 | RG-18, RG-19, RG-20, RG-31, RG-39, RG-49, RG-53, RG-56, RG-58, RG-59 | 1 | TH-034 ; TR-10-01 à 15 |
| F-23 | Saisir les notes d'examen | OSN E | É-11, É-30 | RG-31, RG-39, RG-49, RG-53, RG-57, RG-59, RG-65 | 2 | TH-035 ; TR-11-01 à 06 ; TR-30-01 à 07 |
| F-24 | Imprimer les listes de notes par anonymat | OSN E, RE L | É-11 | RG-49, RG-53, RG-59, RG-65 | 2 | TH-036 ; TR-11-01 à 06 |
| F-25 | Vérifier et corriger | OSE E, OSN E, RE V | É-12, É-30 | RG-31, RG-39, RG-53, RG-56, RG-57, RG-58, RG-60, RG-65 | 4 | TH-037 ; TR-12-01 à 05 ; TR-30-01 à 07 |
| F-26 | Lever l'anonymat | RE E | É-12 | RG-31, RG-53, RG-56, RG-58, RG-60, RG-65 | 1 | TH-038 ; TR-12-01 à 05 |
| F-27 | Calculer les notes finales | RE E, RF L | É-13 | RG-10, RG-12, RG-14, RG-19, RG-26, RG-30, RG-65 | 2 | TH-039 ; TR-13-01 à 04 |
| F-28 | Contrôler la complétude | OSE L, OSN L, RE E | É-13 | RG-10, RG-12, RG-14, RG-19, RG-26, RG-30, RG-65 | 4 | TH-040 ; TR-13-01 à 04 |
| F-76 | Ouvrir les sessions d'examen et en construire les épreuves | RE E, GS L, OSE L, OSN L, SJ L, RF L | É-13 | RG-10, RG-12, RG-14, RG-19, RG-26, RG-30, RG-65 | — | TH-041 ; TR-13-01 à 04 |
| F-29 | Imprimer les résultats par matière | GS L, RE E, SJ L, ENS L, RF L | É-14 | RG-05, RG-12, RG-27, RG-28, RG-30, RG-65 | 1 | TH-042 ; TR-14-01 à 06 |
| F-30 | Résultats par UE et semestre | RE L, SJ L, RF L | É-14 | RG-05, RG-12, RG-27, RG-28, RG-30, RG-65 | 2 | TH-043 ; TR-14-01 à 06 |
| F-31 | Admis au rattrapage | GS L, OSE L, RE L, ENS L, RF L | É-13 | RG-10, RG-12, RG-14, RG-19, RG-26, RG-30, RG-65 | 1 | TH-044 ; TR-13-01 à 04 |
| F-32 | Conduire la session de rattrapage | OSE E, OSN E, RE V | É-13 | RG-10, RG-12, RG-14, RG-19, RG-26, RG-30, RG-65 | 1 | TH-045 ; TR-13-01 à 04 |
| F-33 | Préparer la délibération (PV provisoire) | RE E, SJ L, RF L | É-13, É-15 | RG-10, RG-12, RG-13, RG-14, RG-19, RG-26, RG-28, RG-30, RG-65 | 1 | TH-046 ; TR-13-01 à 04 ; TR-15-01 à 09 |
| F-34 | Enregistrer les décisions collectives du jury | RE L, SJ E, RF L | É-13, É-15 | RG-10, RG-12, RG-13, RG-14, RG-19, RG-26, RG-28, RG-30, RG-65 | 5 | TH-047 ; TR-13-01 à 04 ; TR-15-01 à 09 |
| F-35 | Enregistrer les décisions individuelles du jury (désactivé : bornes seules, Q8) | RE L, SJ E, RF L | É-15 | RG-10, RG-13, RG-28 | — | TH-048 ; TR-15-01 à 09 |
| F-36 | Produire le PV définitif et verrouiller | RE V, SJ L, RF L | É-13, É-15, É-17 | RG-10, RG-12, RG-13, RG-14, RG-16, RG-19, RG-23, RG-26, RG-27, RG-28, RG-30, RG-38, RG-44, RG-54, RG-55, RG-60, RG-63, RG-64, RG-65 | 2 | TH-049 ; TR-13-01 à 04 ; TR-15-01 à 09 ; TR-17-01 à 11 |
| F-37 | Enregistrer une requête | GS E, RE L, RF L | É-16 | RG-15, RG-39 | 1 | TH-050 ; TR-16-01 à 03 |
| F-38 | Traiter une requête | RE V, RF L | É-16 | RG-15, RG-39 | 2 | TH-051 ; TR-16-01 à 03 |
| F-39 | Suivre les requêtes | GS L, RE L, RF L | É-16 | RG-15, RG-39 | 4 | TH-052 ; TR-16-01 à 03 |
| F-40 | Publier les résultats | RE E, RF V | É-13 | RG-10, RG-12, RG-14, RG-19, RG-26, RG-30, RG-65 | 4 | TH-053 ; TR-13-01 à 04 |
| F-78 | Rouvrir une session verrouillée (demande, puis réouverture ou refus) | RE E, RF V | É-13 | RG-10, RG-12, RG-14, RG-19, RG-26, RG-30, RG-65 | — | TH-054 ; TR-13-01 à 04 |
| F-41 | Éditer les PV | GS E, RE E, SJ E, ENS L, RF E | É-17 | RG-12, RG-16, RG-23, RG-26, RG-27, RG-28, RG-30, RG-38, RG-44, RG-54, RG-55, RG-60, RG-63, RG-64 | 2 | TH-055 ; TR-17-01 à 11 |
| F-42 | Éditer les documents étudiant | GS E, RE L, RF L | É-17 | RG-12, RG-16, RG-23, RG-26, RG-27, RG-28, RG-30, RG-38, RG-44, RG-54, RG-55, RG-60, RG-63, RG-64 | 1 | TH-056 ; TR-17-01 à 11 |
| F-43 | Éditer les listes | GS E, OSE L, RE E, ENS L, RF V | É-17 | RG-12, RG-16, RG-23, RG-26, RG-27, RG-28, RG-30, RG-38, RG-44, RG-54, RG-55, RG-60, RG-63, RG-64 | 7 | TH-057 ; TR-17-01 à 11 |
| F-44 | Produire en PDF et Excel | GS E, OSE E, OSN E, RE E, SJ E, ENS L, RF E | É-17 | RG-12, RG-16, RG-23, RG-26, RG-27, RG-28, RG-30, RG-38, RG-44, RG-54, RG-55, RG-60, RG-63, RG-64 | 4 | TH-058 ; TR-17-01 à 11 |
| F-45 | Statistiques des effectifs | GS E, RE L, RF L | É-18 | RG-28, RG-30 | 1 | TH-059 ; TR-18-01 à 06 |
| F-46 | Statistiques des résultats | GS E, RE E, SJ L, RF L | É-18 | RG-28, RG-30 | 1 | TH-060 ; TR-18-01 à 06 |
| F-47 | Statistiques des paiements (par niveau et globales, arriérés) | GS E, RF L | É-18 | RG-28, RG-30 | 1 | TH-061 ; TR-18-01 à 06 |
| F-48 | Exporter les statistiques | GS E, RE E, RF L | É-18 | RG-28, RG-30 | 1 | TH-062 ; TR-18-01 à 06 |
| F-70 | Consulter le tableau de bord de pilotage de la faculté | RF L | É-26 | RG-27, RG-29, RG-30, RG-40, RG-42, RG-44 | 2 | TH-063 ; TR-26-01 à 07 |
| F-71 | Paramétrer par modèle Excel (générer le classeur, le recharger) | GS E, ADM E, RE L, RF L | É-27 | RG-02, RG-05, RG-32, RG-40, RG-41, RG-45 | 3 | TH-064 ; TR-27-01 à 10 |
| F-72 | Préinscrire hors ligne et synchroniser (suspendue) | GS E, RF L | É-28 | RG-33, RG-34, RG-36, RG-37, RG-48 | 7 | TH-065 ; TR-28-01 à 08 |
| F-73 | Lire automatiquement la fiche et le dossier d'un candidat (phase 3) | GS E | É-29 | RG-07, RG-18, RG-34, RG-37, RG-39, RG-49 | 1 | TH-066 ; TR-29-01 à 08 |
| F-74 | Lire automatiquement les en-têtes de copies numérisés (phase 3) | OSE E, RE L | É-29 | RG-07, RG-18, RG-34, RG-37, RG-39, RG-49 | 1 | TH-067 ; TR-29-01 à 08 |
| F-75 | Lire automatiquement les fiches de report des notes (phase 3) | OSN E, RE L | É-29 | RG-07, RG-18, RG-34, RG-37, RG-39, RG-49 | 1 | TH-068 ; TR-29-01 à 08 |
| F-49 | Gérer les enseignants | GS E, RE L, RF L | É-19 | RG-40 | 2 | TH-069 ; TR-19-01 à 07 |
| F-50 | Gérer les salles | GS E, RE L, RF L | É-19 | RG-40 | 2 | TH-070 ; TR-19-01 à 07 |
| F-51 | Effectifs par enseignant | GS E, RE L, ENS L, RF L | É-19 | RG-40 | 1 | TH-071 ; TR-19-01 à 07 |
| F-67 | Affecter les enseignants aux matières | GS E, RF V, RE L, ENS L | É-19 | RG-40 | 6 | TH-072 ; TR-19-01 à 07 |
| F-52 | Gérer les comptes (créer, modifier, activer, désactiver, supprimer, réinitialiser le mot de passe) | ADM E | É-01, É-20, É-28 | RG-33, RG-34, RG-36, RG-37, RG-46, RG-48, RG-50 | 9 | TH-073 ; TR-01-01 à 06 ; TR-20-01 à 10 ; TR-28-01 à 08 |
| F-53 | Gérer les rôles | ADM E, RF V | É-20 | RG-46, RG-50 | 1 | TH-074 ; TR-20-01 à 10 |
| F-55 | Consulter le journal | ADM L, RE L, RF L | É-20 | RG-46, RG-50 | 2 | TH-075 ; TR-20-01 à 10 |
| F-56 | Sauvegarder et restaurer | ADM E | É-20 | RG-46, RG-50 | 1 | TH-076 ; TR-20-01 à 10 |
| F-77 | Demander la correction de la maquette ou de l'identité de l'établissement | RF E, GS L | É-30 | RG-31, RG-39, RG-53, RG-57 | — | TH-077 ; TR-30-01 à 07 |
| F-80 | Paramétrer les pièces du dossier de moratoire | GS E, RF L, RE L | É-25 | RG-08, RG-09, RG-29, RG-30, RG-61 | — | TH-078 ; TR-25-01 à 04 |

**Couverture** : fonctions rattachées à un écran 78 / 78 (100,0 %) ; fonctions portées par au moins une route du catalogue 74 / 78 (94,9 %) ; toutes les fonctions ont un test d'habilitation.

**Sans écran** : aucune.

**Sans route au catalogue** : F-76, F-78, F-77, F-80.

**Règles de gestion** : 66 règles ; 58 appliquées par au moins un écran ; les autres relèvent du moteur de calcul ou des éditions : RG-03, RG-04, RG-06, RG-11, RG-17, RG-23b, RG-47, RG-51.
