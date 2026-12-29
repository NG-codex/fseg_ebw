<!-- Fichier généré par `pnpm docs:generer`. Ne pas modifier à la main. -->

# Habilitations (générées depuis docs/habilitations.yaml)

Les profils sont des propositions soumises à la FSEG (H7).

| Code | Profil |
| --- | --- |
| ADM | Administrateur système |
| GS | Gestionnaire de scolarité |
| OSE | Opérateur de saisie des en-têtes et des notes de TD |
| OSN | Opérateur de saisie des notes d'examen |
| RE | Responsable des examens |
| SJ | Secrétaire du jury |
| ENS | Enseignant |
| RF | Responsable de la faculté |

Légende des droits : **E** = exécute (crée, saisit, importe, modifie ou lance l'édition) ; **V** = valide (approuve ce qu'un autre profil a préparé : l'opération n'a d'effet qu'après cette validation ; verrouille ou décide) ; **L** = lecture seule (consulte, imprime et exporte ce qui est affiché) ; case vide = aucun accès (l'action n'apparaît pas à l'écran et le serveur répond 403).

| Fonction | Libellé | ADM | GS | OSE | OSN | RE | SJ | ENS | RF |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| F-01 | Gérer les années académiques |  | E |  |  | L |  |  | V |
| F-02 | Gérer la structure des formations |  | E | L | L | L |  |  | L |
| F-03 | Gérer les UE et matières |  | E | L | L | L | L | L | L |
| F-04 | Dupliquer une maquette |  | E |  |  |  |  |  |  |
| F-05 | Paramétrer les règles d'évaluation |  | E |  |  | V | L |  | L |
| F-06 | Importer la maquette depuis Excel |  | E |  |  |  |  |  |  |
| F-57 | Paramétrer l'identité de l'établissement |  | E |  |  | L |  |  | V |
| F-68 | Relire et corriger les traductions (glossaire) |  | E |  |  | L |  |  | V |
| F-63 | Saisir et contrôler les dossiers de préinscription |  | E |  |  | L |  |  | L |
| F-64 | Valider un dossier et attribuer le matricule |  | E |  |  |  |  |  | L |
| F-65 | Corriger l'identité d'un étudiant |  | E |  |  | L |  |  | V |
| F-69 | Bloquer ou débloquer un matricule |  | E |  |  | L |  |  | V |
| F-66 | Gérer la campagne de préinscription |  | E |  |  |  |  |  | V |
| F-07 | Importer les étudiants (reprise des données) |  | E |  |  |  |  |  |  |
| F-08 | Mettre à jour les étudiants |  | E |  |  |  |  |  |  |
| F-08bis | Saisir un étudiant manquant (secours) |  | E |  |  | V |  |  | L |
| F-09 | Rechercher et consulter un étudiant |  | L | L |  | L | L | L | L |
| F-58 | Gérer le programme d'une inscription (reprises, dettes, dispenses) |  | E |  |  | V | L |  | L |
| F-59 | Reprendre les acquis antérieurs (historique) |  | E |  |  | V |  |  | L |
| F-60 | Consulter le parcours et les acquis d'un étudiant |  | L |  |  | L | L | L | L |
| F-11 | Inscrire un étudiant pour l'année |  | E |  |  |  |  |  | L |
| F-12 | Enregistrer un reçu de paiement |  | E |  |  |  |  |  |  |
| F-13 | Corriger ou annuler un paiement |  | E |  |  |  |  |  | V |
| F-14 | Consulter la situation financière |  | L |  |  | L |  |  | L |
| F-15 | Produire les listes d'autorisation à composer |  | E | L |  | L |  |  | L |
| F-61 | Créer une demande de moratoire, la valider ou la refuser |  | E |  |  | L |  |  | V |
| F-62 | Suivre et lever les résultats retenus |  | L |  |  | L | L |  | V |
| F-16 | Saisir les notes de TD |  |  | E |  | L |  | E |  |
| F-17 | Importer les notes de TD depuis Excel |  |  | E |  | L |  |  |  |
| F-18 | Valider les notes de TD |  |  |  |  | V |  |  |  |
| F-19 | Imprimer les notes de TD |  |  | E |  | L |  | L |  |
| F-20 | Saisir les en-têtes de copies (anonymat + matricule) |  |  | E |  | V |  |  |  |
| F-21 | Générer les anonymats (non utilisé : anonymats au composteur, Q14) |  |  |  |  | E |  |  |  |
| F-22 | Imprimer les listes anonymats-noms (contrôle) |  |  | E |  | E |  |  |  |
| F-23 | Saisir les notes d'examen |  |  |  | E |  |  |  |  |
| F-24 | Imprimer les listes de notes par anonymat |  |  |  | E | L |  |  |  |
| F-25 | Vérifier et corriger |  |  | E | E | V |  |  |  |
| F-26 | Lever l'anonymat |  |  |  |  | E |  |  |  |
| F-27 | Calculer les notes finales |  |  |  |  | E |  |  | L |
| F-28 | Contrôler la complétude |  |  | L | L | E |  |  |  |
| F-76 | Ouvrir les sessions d'examen et en construire les épreuves |  | L | L | L | E | L |  | L |
| F-29 | Imprimer les résultats par matière |  | L |  |  | E | L | L | L |
| F-30 | Résultats par UE et semestre |  |  |  |  | L | L |  | L |
| F-31 | Admis au rattrapage |  | L | L |  | L |  | L | L |
| F-32 | Conduire la session de rattrapage |  |  | E | E | V |  |  |  |
| F-33 | Préparer la délibération (PV provisoire) |  |  |  |  | E | L |  | L |
| F-34 | Enregistrer les décisions collectives du jury |  |  |  |  | L | E |  | L |
| F-35 | Enregistrer les décisions individuelles du jury (désactivé : bornes seules, Q8) |  |  |  |  | L | E |  | L |
| F-36 | Produire le PV définitif et verrouiller |  |  |  |  | V | L |  | L |
| F-37 | Enregistrer une requête |  | E |  |  | L |  |  | L |
| F-38 | Traiter une requête |  |  |  |  | V |  |  | L |
| F-39 | Suivre les requêtes |  | L |  |  | L |  |  | L |
| F-40 | Publier les résultats |  |  |  |  | E |  |  | V |
| F-78 | Rouvrir une session verrouillée (demande, puis réouverture ou refus) |  |  |  |  | E |  |  | V |
| F-41 | Éditer les PV |  | E |  |  | E | E | L | E |
| F-42 | Éditer les documents étudiant |  | E |  |  | L |  |  | L |
| F-43 | Éditer les listes |  | E | L |  | E |  | L | V |
| F-44 | Produire en PDF et Excel |  | E | E | E | E | E | L | E |
| F-45 | Statistiques des effectifs |  | E |  |  | L |  |  | L |
| F-46 | Statistiques des résultats |  | E |  |  | E | L |  | L |
| F-47 | Statistiques des paiements (par niveau et globales, arriérés) |  | E |  |  |  |  |  | L |
| F-48 | Exporter les statistiques |  | E |  |  | E |  |  | L |
| F-70 | Consulter le tableau de bord de pilotage de la faculté |  |  |  |  |  |  |  | L |
| F-71 | Paramétrer par modèle Excel (générer le classeur, le recharger) | E | E |  |  | L |  |  | L |
| F-72 | Préinscrire hors ligne et synchroniser (suspendue) |  | E |  |  |  |  |  | L |
| F-73 | Lire automatiquement la fiche et le dossier d'un candidat (phase 3) |  | E |  |  |  |  |  |  |
| F-74 | Lire automatiquement les en-têtes de copies numérisés (phase 3) |  |  | E |  | L |  |  |  |
| F-75 | Lire automatiquement les fiches de report des notes (phase 3) |  |  |  | E | L |  |  |  |
| F-49 | Gérer les enseignants |  | E |  |  | L |  |  | L |
| F-50 | Gérer les salles |  | E |  |  | L |  |  | L |
| F-51 | Effectifs par enseignant |  | E |  |  | L |  | L | L |
| F-67 | Affecter les enseignants aux matières |  | E |  |  | L |  | L | V |
| F-52 | Gérer les comptes (créer, modifier, activer, désactiver, supprimer, réinitialiser le mot de passe) | E |  |  |  |  |  |  |  |
| F-53 | Gérer les rôles | E |  |  |  |  |  |  | V |
| F-55 | Consulter le journal | L |  |  |  | L |  |  | L |
| F-56 | Sauvegarder et restaurer | E |  |  |  |  |  |  |  |
| F-77 | Demander la correction de la maquette ou de l'identité de l'établissement |  | L |  |  |  |  |  | E |
| F-80 | Paramétrer les pièces du dossier de moratoire |  | E |  |  | L |  |  | L |

**Incompatibilités** : ADM + GS ; ADM + OSE ; ADM + OSN ; ADM + RE ; ADM + SJ ; ADM + ENS ; ADM + RF ; OSE + OSN ; OSE + RE ; OSN + RE ; OSN + SJ ; OSE + ENS ; OSN + ENS

**Sous condition** :

- GS + RE : Contrôle périodique du journal par RF
- OSE + SJ : Ne saisit aucune note ; décisions conformes aux éléments de délibération signés
- GS + SJ : PV définitif signé par le président du jury
- RE + SJ : Décisions contre-signées par le président du jury avant verrouillage
- RE + ENS : Pas de validation ni de requête sur ses propres matières
- GS + RF : Ne valide pas ce qu'il a lui-même saisi (quatre yeux)

**Quatre yeux** (validation refusée à l'auteur de ce qui est validé, quel que soit le mode) : F-01, F-05, F-08bis, F-13, F-18, F-20, F-25, F-53, F-57, F-58, F-59, F-61, F-43, F-67, F-78
