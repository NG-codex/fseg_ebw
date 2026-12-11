## Catalogue des routes de l'API

Toutes les routes sont préfixées par `/api/v1`, échangent du JSON et déclarent leur droit (`@Droit`). La colonne « Droit » donne la fonction et le niveau requis (L lecture, E écriture, V validation). Les erreurs suivent la forme `{ code, message, champ?, params? }` : le `code` ne dépend pas de la langue ; le `message` est rédigé dans la langue de l'utilisateur (préférence du compte, sinon en-tête `Accept-Language`, sinon français). Les libellés du référentiel sont renvoyés avec leurs deux intitulés (`intitule`, `intituleEn`) ; l'interface choisit selon la langue. Ce catalogue est la cible ; la liste réellement implémentée est produite par `pnpm docs:generer` (annexe « Routes générées »).

**Codes d'erreur communs**

| HTTP | Code | Cas |
| --- | --- | --- |
| 400 | VALIDATION | Corps de requête invalide (schéma Zod) ; `champ` indique la donnée fautive |
| 401 | NON_AUTHENTIFIE | Session absente ou expirée |
| 403 | DROIT_INSUFFISANT | Fonction non permise au profil, ou hors périmètre |
| 404 | INTROUVABLE | Ressource inexistante ou invisible pour le profil |
| 409 | ETAT_SESSION_INVALIDE | Action interdite dans l'état de la session |
| 409 | VERSION_PERIMEE | Mise à jour sur une version qui a changé |
| 409 | DOUBLON | Contrainte d'unicité (reçu, matricule, code) |
| 422 | REGLE_METIER | Règle de gestion non respectée (message explicite) |
| 422 | MATIERE_ACQUISE | Saisie sur une matière déjà acquise par l'étudiant (RG-20) |
| 409 | RESPONSABLE_EXISTANT | La matière a déjà un responsable en cours (RG-40) |

### Établissement et paramétrage

| Méthode | Route | Objet | Droit |
| --- | --- | --- | --- |
| GET | `/etablissement` | Version en vigueur de l'identité | F-57 L |
| GET | `/etablissement/versions` | Historique des versions | F-57 L |
| POST | `/etablissement/versions` | Nouvelle version (brouillon) | F-57 E |
| POST | `/etablissement/versions/{id}/soumettre` | Soumettre | F-57 E |
| POST | `/etablissement/versions/{id}/valider` | Valider | F-57 V |
| POST | `/etablissement/logos` | Déposer un logo (contrôle de taille) | F-57 E |
| POST | `/traductions/proposer` | Traduire une liste de textes (glossaire, puis moteur local) ; renvoie traduction et origine, sans rien enregistrer | F-57 E ou F-03 E |
| GET | `/traductions?aRelire=` | Glossaire de traduction | F-68 L |
| PUT | `/traductions/{id}` | Corriger une traduction (entre au glossaire, origine SAISIE) | F-68 E |
| GET | `/annees` | Années académiques | F-01 L |
| POST | `/annees` | Créer une année | F-01 E |
| POST | `/annees/{id}/valider` | Valider l'ouverture | F-01 V |
| POST | `/annees/{id}/cloturer` | Clôturer | F-01 V |
| POST | `/annees/{id}/dupliquer` | Dupliquer la maquette d'une autre année | F-04 E |
| GET | `/formations?annee=` | Formations (niveau, filière, spécialité) | F-02 L |
| POST | `/formations` | Créer une formation | F-02 E |
| GET | `/specialites` | Spécialités par filière | F-02 L |
| GET | `/referentiel/cycles`, `/referentiel/niveaux`, `/referentiel/filieres`, `/referentiel/specialites` | Listes du référentiel pour les listes déroulantes : code, intitulés français et anglais, ordre et cycle (niveaux), filière (spécialités), ouverture (`actif`) | connecté |
| POST | `/specialites` | Créer une spécialité | F-02 E |
| GET | `/formations/{id}/ues` | UE et matières d'une formation | F-03 L |
| POST | `/formations/{id}/ues` | Créer une UE | F-03 E |
| PATCH | `/ues/{id}` | Modifier une UE | F-03 E |
| POST | `/ues/{id}/matieres` | Créer une matière (crédits, %EE/%TD/%TPE) | F-03 E |
| PATCH | `/matieres/{id}` | Modifier une matière | F-03 E |
| POST | `/formations/{id}/valider-maquette` | Contrôler crédits et pondérations | F-03 E |
| GET | `/jeux-regles?annee=` | Jeux de règles | F-05 L |
| POST | `/jeux-regles` | Nouvelle version des règles | F-05 E |
| POST | `/jeux-regles/{id}/valider` | Valider | F-05 V |

### Préinscription et étudiants

| Méthode | Route | Objet | Droit |
| --- | --- | --- | --- |
| GET | `/preinscription/campagnes` | Campagnes | F-66 L |
| POST | `/preinscription/campagnes` | Créer une campagne | F-66 E |
| POST | `/preinscription/campagnes/{id}/ouvrir` | Ouvrir | F-66 V |
| GET | `/preinscription/dossiers` | Liste filtrée | F-63 L |
| POST | `/preinscription/dossiers` | Créer un dossier (brouillon) | F-63 E |
| PATCH | `/preinscription/dossiers/{id}` | Modifier | F-63 E |
| POST | `/preinscription/dossiers/{id}/soumettre` | Soumettre | F-63 E |
| POST | `/preinscription/dossiers/{id}/pieces` | Déposer une pièce (reçu : banque, n°, date, montant) | F-63 E |
| PATCH | `/preinscription/pieces/{id}` | Déclarer conforme ou non | F-63 E |
| GET | `/preinscription/preinscrits?campagne=&niveau=&specialite=&inscrit=` | Étudiants préinscrits (dossiers validés) et état d'inscription | F-63 L |
| GET | `/preinscription/dossiers/{id}/doublons` | Doublons possibles (RG-36) | F-63 L |
| POST | `/preinscription/dossiers/{id}/incomplet` | Déclarer incomplet (motif) | F-63 E |
| POST | `/preinscription/dossiers/{id}/rejeter` | Rejeter (motif) | F-63 E |
| POST | `/preinscription/dossiers/{id}/valider` | Valider et attribuer le matricule (RG-34) | F-64 E |
| POST | `/preinscription/dossiers/{id}/rattacher` | Rattacher à un étudiant existant | F-64 E |
| GET | `/etudiants?q=` | Recherche (sans accents ni casse) | F-09 L |
| GET | `/etudiants/{id}` | Fiche | F-09 L |
| GET | `/etudiants/{id}/corrections` | Historique des corrections | F-65 L |
| POST | `/etudiants/{id}/corrections` | Demander une correction | F-65 E |
| POST | `/corrections/{id}/valider` | Valider | F-65 V |
| POST | `/corrections/{id}/rejeter` | Rejeter (motif) | F-65 V |
| POST | `/etudiants/secours` | Saisie de secours | F-08bis E |
| PATCH | `/etudiants/{id}` | Mise à jour des données non identitaires (adresse, téléphone, courriel) ; l'identité passe par une correction (RG-35) | F-08 E |
| POST | `/etudiants/{id}/blocages` | Bloquer un matricule (motif) ; `PATCH /blocages/{id}` pour débloquer (évolution ultérieure, RG-43) | F-69 E, F-69 V |
| GET | `/etudiants/{id}/acquis` | Acquis (parcours) | F-60 L |
| POST | `/etudiants/{id}/acquis` | Acquis historique | F-59 E |
| POST | `/acquis/{id}/valider` | Valider un acquis historique | F-59 V |
| POST | `/acquis/{id}/annuler` | Annuler un acquis (motif) | F-59 V |

### Inscriptions, paiements, moratoires, parcours

| Méthode | Route | Objet | Droit |
| --- | --- | --- | --- |
| POST | `/inscriptions` | Inscrire pour l'année | F-11 E |
| GET | `/inscriptions/{id}` | Inscription et situation | F-14 L |
| POST | `/inscriptions/{id}/paiements` | Enregistrer un reçu | F-12 E |
| POST | `/paiements/{id}/annuler` | Demander l'annulation (motif) | F-13 E |
| POST | `/paiements/{id}/valider-annulation` | Valider l'annulation | F-13 V |
| GET | `/autorisations?semestre=&formation=` | Autorisés / non autorisés | F-15 L |
| POST | `/inscriptions/{id}/moratoires` | Enregistrer un moratoire | F-61 E |
| POST | `/moratoires/{id}/valider` | Valider | F-61 V |
| POST | `/moratoires/{id}/annuler` | Annuler (motif) | F-61 V |
| GET | `/inscriptions/{id}/programme` | Programme de l'année | F-58 L |
| POST | `/inscriptions/{id}/programme/generer` | Générer (RG-19) | F-58 E |
| POST | `/inscriptions/{id}/programme/lignes` | Ajouter une dette | F-58 E |
| POST | `/inscriptions/{id}/programme/valider` | Valider le programme | F-58 V |
| POST | `/inscriptions/{id}/programme/rouvrir` | Rouvrir un programme validé (motif) ; refusé dès qu'une copie existe | F-58 V |
| POST | `/lignes-programme/{id}/retirer` | Retirer (ANNULER) ou dispenser (DISPENSER) une ligne d'un programme non validé (motif) | F-58 E |
| POST | `/programmes/generer` | Générer les programmes d'une formation ou d'une année | F-58 E |

### Évaluations et sessions

| Méthode | Route | Objet | Droit |
| --- | --- | --- | --- |
| GET | `/notes-td?annee=&semestre=&formation=` | Matières avec TD, compteurs et état (ENS : ses matières) | F-16 L |
| GET | `/matieres/{id}/notes-td` | Grille des notes de TD (bandeau, droits du compte, raisons de non-validation) | F-16 L |
| GET | `/matieres/{id}/notes-td/{inscriptionId}/historique` | Versions d'une ligne (auteurs, motifs) | F-16 L |
| PUT | `/matieres/{id}/notes-td/{inscriptionId}` | Saisir ou corriger (nouvelle version ; motif pour modifier une valeur saisie) | F-16 E |
| POST | `/matieres/{id}/notes-td/{inscriptionId}/corriger` | Corriger après validation (motif) | F-18 V |
| POST | `/matieres/{id}/notes-td/terminer` | Terminer la saisie (RG-53) | F-16 E |
| POST | `/matieres/{id}/notes-td/valider` | Valider les notes de TD | F-18 V |
| GET | `/sessions?annee=` | Sessions | F-27 L |
| GET | `/sessions/{id}` | État, frise, complétude | F-28 L |
| GET | `/sessions/{id}/epreuves` | Épreuves | F-20 L |
| POST | `/epreuves/{id}/copies` | Associer un anonymat (ou un intervalle) | F-20 E |
| POST | `/copies/{id}/annuler` | Annuler une association (motif) | F-20 V |
| GET | `/epreuves/{id}/copies` | Copies : anonymat et indicateur « a une note » pour OSN ; derniers en-têtes saisis par lui-même pour OSE ; correspondance complète pour RE | F-20 L, F-23 E |
| PUT | `/copies/{id}/note` | Saisir ou corriger une note d'examen | F-23 E |
| POST | `/epreuves/{id}/pointage-associations` | Pointage (RG-31) | F-25 E |
| POST | `/epreuves/{id}/pointage-notes` | Pointage contre la fiche de report | F-25 V |
| POST | `/sessions/{id}/controler` | Marquer contrôlée | F-25 V |
| POST | `/sessions/{id}/renvoyer-saisie` | Renvoyer en saisie des épreuves désignées (motif) ; leurs pointages sont annulés | F-25 V |
| POST | `/sessions/{id}/lever-anonymat` | Lever l'anonymat | F-26 E |
| POST | `/sessions/{id}/calculer` | Lancer le calcul (synchrone) : 409 `CALCUL_IMPOSSIBLE` avec la liste des anomalies bloquantes, rien n'est enregistré ; sinon exécution et résultats, renvoie le suivi | F-27 E |
| GET | `/sessions/{id}/suivi` | Suivi de la session (É-13) : complétude par épreuve, dernière exécution du calcul (référence, empreintes, version des règles, anomalies non bloquantes), historique des exécutions, synthèse par matière, admis au rattrapage par matière | F-28 L |
| GET | `/sessions/{id}/resultats?formation=&ue=&matiere=` | Résultats par matière de la dernière exécution (TD, examen, finale, délibérée, décision, statut, crédits, cote, mention, « (R) », retenue) et statistiques du moteur ; périmètre ENS : ses matières | F-29 L |
| GET | `/sessions/{id}/resultats/ue?formation=&ue=` | Résultats par UE et semestre d'une formation (moyennes, matières compensées, crédits, MGP, rang) | F-30 L |
| GET | `/sessions/{id}/admis-rattrapage` | Étudiants admis au rattrapage, par matière | F-31 L |
| POST | `/sessions/{id}/rattrapage` | Créer la session de rattrapage depuis la session normale publiée, avec les seules épreuves des matières qui ont un admis | F-32 V |
| GET | `/sessions/{id}/statistiques-tranches` | Fiches de délibération (RG-28) | F-33 L |
| POST | `/sessions/{id}/decisions` | Enregistrer une décision du jury | F-34 E |
| POST | `/decisions/{id}/annuler` | Annuler une décision (motif) | F-34 E |
| POST | `/sessions/{id}/deliberer` | Clore la délibération | F-34 E |
| POST | `/sessions/{id}/publier` | Publier (crée les retenues, RG-30) | F-40 E |
| POST | `/sessions/{id}/verrouiller` | Verrouiller | F-36 V |
| POST | `/sessions/{id}/rouvrir` | Rouvrir (motif) | F-36 V |
| GET | `/sessions/{id}/retenues` | Résultats retenus | F-62 L |
| POST | `/retenues/{id}/lever` | Lever une retenue (motif) | F-62 V |

### Requêtes, éditions, statistiques

| Méthode | Route | Objet | Droit |
| --- | --- | --- | --- |
| POST | `/requetes` | Enregistrer une requête | F-37 E |
| GET | `/requetes` | Suivi | F-39 L |
| POST | `/requetes/{id}/traiter` | Décision et nouvelle note | F-38 V |
| GET | `/editions/catalogue` | Documents permis au profil | F-44 L |
| GET | `/taches/{id}` | Avancement d'une tâche différée (édition, import, calcul, paquet de retour) lancée par l'utilisateur : statut, pourcentage, résultat ou erreur | Droit de la fonction qui a lancé la tâche |
| POST | `/editions` | Lancer une édition (type, paramètres, langue, définitive) | selon le type : F-41, F-42 ou F-43 E ; listes de travail : F-19 (notes de TD), F-22 (anonymats-noms), F-24 (notes par anonymat) |
| GET | `/editions/{id}` | État et téléchargement | F-44 L |
| GET | `/editions/verification?reference=` | Retrouver un document définitif par sa référence : type, paramètres, date, auteur, empreinte du PDF archivé | F-44 L |
| POST | `/audit/verification` | Recalculer le chaînage du journal (C17) et renvoyer le premier écart trouvé | F-55 L |
| GET | `/statistiques/effectifs` | Effectifs | F-45 L |
| GET | `/statistiques/resultats` | Résultats | F-46 L |
| GET | `/statistiques/paiements` | Paiements | F-47 L |
| GET | `/statistiques/{onglet}/export` | Export Excel d'un onglet | F-48 E |
| GET | `/pilotage?annee=&cycle=&niveau=&specialite=&comparer=` | Tableau de bord de pilotage (É-26) : tous les agrégats de l'année, sans donnée nominative, calculés puis gardés 5 minutes | F-70 L |
| POST | `/pilotage/synthese` | Synthèse de pilotage en PDF (`SYNTHESE_PILOTAGE`) ou en Excel | F-70 L |

### Imports, référentiels, administration

| Méthode | Route | Objet | Droit |
| --- | --- | --- | --- |
| POST | `/imports` | Déposer un fichier (type) et obtenir l'aperçu | F-06, F-07, F-17 ou F-59 E |
| POST | `/imports/{id}/correspondance` | Associer les colonnes | même droit |
| POST | `/imports/{id}/executer` | Importer les lignes valides (transaction) | même droit |
| GET | `/parametrage/modele?annee=&contenu=VIDE\|ACTUEL&feuilles=&langue=` | Générer le classeur de paramétrage (É-27, RG-45) ; journal `MODELE_PARAMETRAGE_GENERE` | F-71 L |
| POST | `/imports` (type `PARAMETRAGE`) | Analyser un classeur de paramétrage rempli : rapport par feuille, sans écriture | F-71 E |
| GET | `/imports/{id}/rapport` | Classeur d'origine avec la colonne « Résultat de l'analyse » | droit du type du lot (F-71 L) |
| GET | `/enseignants`, `/salles` | Référentiels | F-49 L, F-50 L |
| GET | `/affectations?annee=&formation=&enseignant=` | Affectations des enseignants aux matières | F-67 L |
| GET | `/enseignants/{id}/effectifs` | Effectifs et volume horaire d'un enseignant | F-51 L |
| POST | `/affectations` | Proposer une affectation (option : toutes les formations ayant ce code de matière) | F-67 E |
| POST | `/affectations/valider` | Valider ou refuser un lot d'affectations | F-67 V |
| POST | `/affectations/{id}/cloturer` | Clôturer (date de fin, motif) pour un remplacement | F-67 E |
| POST | `/affectations/{id}/annuler` | Annuler (motif) | F-67 E |
| POST | `/affectations/reprendre` | Reprendre les affectations de l'année précédente (proposées) | F-67 E |
| POST | `/enseignants`, `/salles` | Créer | F-49 E, F-50 E |
| GET | `/utilisateurs` | Comptes | F-52 L |
| POST | `/utilisateurs` | Créer un compte (statut ACTIF, mot de passe provisoire renvoyé une seule fois) | F-52 E |
| PATCH | `/utilisateurs/{id}` | Modifier l'identité d'un compte (nom, courriel, téléphone, langue, enseignant associé) | F-52 E |
| POST | `/utilisateurs/{id}/desactiver` | Désactiver (motif) : connexion impossible, sessions fermées, profils conservés (RG-46) | F-52 E |
| POST | `/utilisateurs/{id}/activer` | Réactiver un compte désactivé (motif) | F-52 E |
| DELETE | `/utilisateurs/{id}` | Supprimer (motif, confirmation par l'identifiant) : définitive si le compte n'a jamais servi, sinon suppression logique irréversible (RG-46) ; refus 409 `DERNIER_ADMINISTRATEUR` ou `PROPRE_COMPTE` | F-52 E |
| POST | `/utilisateurs/{id}/mot-de-passe` | Réinitialiser le mot de passe (provisoire, affiché une fois) | F-52 E |
| POST | `/utilisateurs/{id}/debloquer` | Lever un blocage après échecs de connexion | F-52 E |
| POST | `/utilisateurs/{id}/affectations` | Affecter un profil (incompatibilités) | F-53 E |
| GET | `/journal` | Journal d'audit filtré | F-55 L |
| POST | `/sauvegardes` | Sauvegarde à la demande | F-56 E |
| GET | `/sante` | Point de santé sans authentification : statut, base, stockage, traduction, version (aucune donnée métier) | — |
| GET | `/moi` | Compte connecté : nom, profils, droits, langue | connecté |
| GET | `/tableau-de-bord?annee=` | Tableau de bord (É-02) : bandeau, cartes « À faire » des droits de l'utilisateur (DA-49), sessions de l'année, indicateurs clés (F-47 L) ; aucune identité d'étudiant | connecté |
| PATCH | `/moi/langue` | Changer la langue d'interface (FR, EN) | connecté |
| POST | `/auth/connexion`, `/auth/deconnexion`, `/auth/mot-de-passe` | Authentification | public / connecté |

### Évolutions : lecture automatique (phase 3) et préinscription hors ligne (suspendue)

| Méthode | Route | Objet | Droit |
| --- | --- | --- | --- |
| GET | `/hors-ligne/paquet` | Paquet de campagne chiffré pour le portable (formations, pièces, montants, index anti-doublon réduit, date de fin) | F-72 E |
| POST | `/hors-ligne/synchronisations` | Ouvrir une synchronisation (portable, agent) | F-72 E |
| PUT | `/hors-ligne/dossiers/{idLocal}` | Envoyer un dossier et ses images (idempotent sur `idLocal`) ; réponse : accepté, en conflit (motif) ou refusé | F-72 E |
| POST | `/hors-ligne/synchronisations/{id}/terminer` | Clore et obtenir le rapport ; accusés de réception pour l'effacement local | F-72 E |
| POST | `/hors-ligne/paquets-retour` | Préparer le paquet de retour d'un site (fiches des dossiers validés, liste de remise, dossiers non validés) | F-72 E |
| GET | `/hors-ligne/paquets-retour/{id}` | Télécharger le paquet de retour sur le portable (chiffré) ou en PDF à imprimer | F-72 E |
| PUT | `/hors-ligne/remises/{dossierId}` | Enregistrer la remise d'une fiche au rendez-vous (date, agent ; idempotent) | F-72 E |
| GET, POST | `/administration/portables` | Lister, enrôler un portable | F-52 L, F-52 E |
| POST | `/administration/portables/{id}/revoquer` | Révoquer (motif) : effacement à la prochaine connexion | F-52 E |
| POST | `/lecture/lots` | Déposer un PDF ou des images (usage, épreuve ou dossier) ; lecture lancée en tâche de fond | F-73, F-74 ou F-75 E selon l'usage |
| GET | `/lecture/lots/{id}` | Avancement, valeurs proposées, confiances, alertes | même droit |
| GET | `/lecture/lots/{id}/pages/{n}` | Image d'une page (jamais servie à un autre profil que celui de l'usage) | même droit |
| POST | `/lecture/lots/{id}/confirmer` | Confirmer ou corriger des valeurs ; enregistrement par la route de saisie habituelle (dossier, association d'en-tête, note) | même droit, plus le droit de la saisie remplacée |
| GET | `/editions/fiche-report?epreuve=` | Fiche de report pré-imprimée de l'épreuve (G11), avec code QR | F-24 E |

