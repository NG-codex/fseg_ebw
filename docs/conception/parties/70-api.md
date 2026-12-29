## Catalogue des routes de l'API

Toutes les routes sont préfixées par `/api/v1`, échangent du JSON et déclarent leur droit (`@Droit`). La colonne « Droit » donne la fonction et le niveau requis (L lecture, E écriture, V validation). Les erreurs suivent la forme décrite ci-dessous (« Format des erreurs »). Les libellés du référentiel sont renvoyés avec leurs deux intitulés (`intitule`, `intituleEn`) ; l'interface choisit selon la langue. Ce catalogue est la cible ; la liste réellement implémentée est produite par `pnpm docs:generer` (annexe « Routes générées »).

### Format des erreurs

Toute réponse d'erreur (statut 4xx ou 5xx) a la forme suivante (schéma `ErreurApiSchema` de `packages/contrats/src/commun.ts`) :

| Champ | Toujours présent | Contenu |
| --- | --- | --- |
| `code` | oui | Code stable, en majuscules, indépendant de la langue (liste ci-dessous) ; c'est lui que l'interface et les tests comparent |
| `message` | oui | Texte prêt à afficher, dans la langue de l'utilisateur (préférence du compte, sinon en-tête `Accept-Language`, sinon français) ; clé `erreurs.api.<CODE>` du catalogue, ou une clé plus précise |
| `champ` | non | Nom du champ de la requête en cause, tel qu'il figure dans le contrat (`numeroRecu`, `profil`, `problemes.0.note`…) : jamais un nom de table ni de colonne. Absent pour une erreur du serveur |
| `params` | non | Valeurs reprises dans le message (élément existant, état attendu…) ; pour `VALIDATION`, `params.problemes` liste chaque problème `{ champ, message }`. Pour `ERREUR_INTERNE`, seulement `{ correlation }` |
| `correlation` | oui | Identifiant de la requête (aussi dans l'en-tête `X-Correlation-Id`), à communiquer à l'administrateur : il retrouve la ligne du journal technique |
| `categorie` | oui (depuis le 18/12/2026) | Famille de l'erreur, tirée du seul statut HTTP : `validation` (400, 405, 406, 413, 415, autre 4xx), `authentification` (401), `autorisation` (403), `introuvable` (404), `conflit` (409), `regle_metier` (422), `technique` (429 et 5xx) |
| `reessayable` | oui (depuis le 18/12/2026) | `true` si la même requête, renvoyée telle quelle un peu plus tard, peut réussir : `CONFLIT_CONCURRENT`, `SERVICE_INDISPONIBLE`, `TROP_DE_TENTATIVES`. `VERSION_PERIMEE` vaut `false` : il faut d'abord recharger la donnée, puis refaire la modification |

Ni pile d'appels, ni requête SQL, ni nom de contrainte, ni valeur reçue ne figurent dans la réponse : ils ne vont qu'au journal technique (masqués en production, partie 96). `categorie` et `reessayable` ont été ajoutés sans rien retirer : un client qui les ignore continue de fonctionner (ils sont facultatifs dans le schéma partagé).

Conduite conseillée à l'interface, par catégorie : `validation` → message sous `champ` (ou en tête du formulaire), la fenêtre reste ouverte ; `authentification` → retour à la connexion puis à la page demandée ; `autorisation` → message « accès refusé », sans nouvel essai ; `introuvable` → message et retour à la liste ; `conflit` → message, puis rechargement de la donnée (sauf `reessayable` : un nouvel envoi, au plus une fois automatiquement) ; `regle_metier` → message tel quel ; `technique` → message avec la corrélation (500) ou invitation à réessayer (429, 503).

**Codes d'erreur**

| HTTP | Code | Catégorie | Réessayable | Cas |
| --- | --- | --- | --- | --- |
| 400 | VALIDATION | validation | non | Corps, paramètres ou JSON invalides (schéma Zod) ; `champ` indique la donnée fautive, `params.problemes` la liste |
| 400 (ou autre 4xx) | REQUETE_INVALIDE | validation | non | Statut 4xx sans code propre (rare : erreur de l'interface plutôt que de l'utilisateur) |
| 401 | NON_AUTHENTIFIE | authentification | non | Session absente ou expirée |
| 401 | IDENTIFIANTS_INVALIDES | authentification | non | Identifiant ou mot de passe incorrect (message neutre) |
| 403 | COMPTE_INACTIF | autorisation | non | Compte désactivé |
| 403 | DROIT_INSUFFISANT | autorisation | non | Fonction non permise au profil, ou hors périmètre |
| 403 | MOT_DE_PASSE_A_CHANGER | autorisation | non | Mot de passe provisoire à changer d'abord |
| 403 | ORIGINE_REFUSEE | autorisation | non | Écriture venue d'une autre origine que l'application (DA-29) |
| 403 | SEPARATION_ANONYMAT | autorisation | non | Saisie des en-têtes et des notes par la même personne (RG-39) |
| 404 | INTROUVABLE | introuvable | non | Ressource ou route inexistante, ou invisible pour le profil |
| 405 | METHODE_NON_PERMISE | validation | non | Méthode HTTP non prévue pour cette route |
| 406 | FORMAT_NON_ACCEPTABLE | validation | non | Format de réponse demandé (`Accept`) indisponible |
| 409 | VERSION_PERIMEE | conflit | non | Mise à jour sur une version qui a changé : recharger, puis refaire la modification |
| 409 | ETAT_INVALIDE | conflit | non | Action interdite dans l'état actuel de l'élément |
| 409 | ETAT_SESSION_INVALIDE | conflit | non | Action interdite dans l'état de la session |
| 409 | DOUBLON | conflit | non | Unicité violée (reçu, matricule, code…) ; `champ` = champ public en cause, absent si la contrainte est technique (table `contraintes-uniques.ts`) |
| 409 | RESPONSABLE_EXISTANT | conflit | non | La matière a déjà un responsable en cours (RG-40) |
| 409 | IDENTIFIANT_DEJA_UTILISE | conflit | non | Identifiant de compte existant ou déjà utilisé (RG-46) |
| 409 | PROFILS_INCOMPATIBLES | conflit | non | Cumul de profils interdit |
| 409 | DERNIER_ADMINISTRATEUR | conflit | non | Action impossible sur le dernier administrateur actif |
| 409 | PROPRE_COMPTE | conflit | non | Action impossible sur son propre compte |
| 409 | SAISIE_INCOMPLETE | conflit | non | Contrôle impossible : épreuves incomplètes |
| 409 | PV_INCOMPLET | conflit | non | PV des notes refusé : notes, levée de l'anonymat ou calcul manquants (RG-63), notes de TD non saisies ou non validées (RG-64) ; `params.manques` liste ce qui manque |
| 409 | CONTROLE_MANQUANT | conflit | non | Levée d'anonymat sans double pointage |
| 409 | CALCUL_IMPOSSIBLE | conflit | non | Anomalies bloquantes du calcul ; rien n'est enregistré |
| 409 | CONFLIT | conflit | non | Conflit signalé par le cadre (statut 409 sans code propre) |
| 409 | CONFLIT_CONCURRENT | conflit | **oui** | Deux écritures simultanées sur les mêmes données (conflit d'écriture ou interblocage PostgreSQL, Prisma P2034) ; la transaction est annulée en entier, rien n'est enregistré |
| 409 | REFERENCE_INVALIDE | conflit | non | Élément lié inexistant ou disparu entre l'affichage et l'envoi (clé étrangère, Prisma P2003) ; recharger |
| 413 | TROP_VOLUMINEUX | validation | non | Fichier ou corps au-delà de la limite |
| 415 | TYPE_NON_SUPPORTE | validation | non | Type de contenu ou jeu de caractères du corps non pris en charge |
| 422 | REGLE_METIER | regle_metier | non | Règle de gestion non respectée (message explicite, clé précise) |
| 422 | MATIERE_ACQUISE | regle_metier | non | Saisie sur une matière déjà acquise par l'étudiant (RG-20) |
| 429 | TROP_DE_TENTATIVES | technique | **oui** | Trop de tentatives (connexion) : patienter avant de réessayer |
| 500 | ERREUR_INTERNE | technique | non | Défaut imprévu ; le message et `params` ne portent que la corrélation |
| 503 | SERVICE_INDISPONIBLE | technique | **oui** | Base injoignable, connexion coupée, trop de connexions, pool saturé, transaction expirée (Prisma P1001, P1002, P1008, P1017, P2024, P2028, codes PostgreSQL 08xxx, 57P01-57P03, 53300) ; rien n'est enregistré |

Choix : une transaction expirée ou impossible à ouvrir à temps (P2028) donne 503 et non 409 : elle est annulée en entier et vient de la charge du serveur, pas d'un conflit avec les données d'un autre utilisateur. Une clé étrangère violée (P2003) donne 409 et non 422 : ce n'est pas une règle de gestion mais un état des données qui a changé. Les erreurs de configuration de la base (identifiants refusés, base absente : P1000, P1003, P1010) restent des `ERREUR_INTERNE` : seul l'administrateur peut les corriger.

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
| GET | `/etudiants?q=` | Recherche (sans accents ni casse) ; périmètre ENS : étudiants dont le programme porte une de ses matières | F-09 L |
| GET | `/etudiants/{id}` | Fiche ; hors du périmètre ENS : 404 | F-09 L |
| GET | `/etudiants/{id}/requetes` | Requêtes de l'étudiant, toutes sessions (onglet Requêtes de la fiche, DA-55) | F-39 L |
| GET | `/etudiants/{id}/corrections` | Historique des corrections | F-65 L |
| POST | `/etudiants/{id}/corrections` | Demander une correction | F-65 E |
| POST | `/corrections/{id}/valider` | Valider | F-65 V |
| POST | `/corrections/{id}/rejeter` | Rejeter (motif) | F-65 V |
| POST | `/etudiants/secours` | Saisie de secours | F-08bis E |
| PATCH | `/etudiants/{id}` | Mise à jour des données non identitaires (adresse, téléphone, courriel) ; l'identité passe par une correction (RG-35) | F-08 E |
| POST | `/etudiants/{id}/blocages` | Bloquer un matricule (motif) ; `PATCH /blocages/{id}` pour débloquer (évolution ultérieure, RG-43) | F-69 E, F-69 V |
| GET | `/etudiants/{id}/acquis` | Acquis (parcours) ; périmètre ENS : étudiant de ses matières (sinon 404), acquis de même code que ses matières ; `codeUe` : UE de la matière, si elle est connue | F-60 L |
| POST | `/etudiants/{id}/acquis` | Acquis historique | F-59 E |
| GET | `/acquis/a-valider` | Acquis historiques en attente, regroupés par année et référence du PV | F-59 L |
| POST | `/acquis/valider` | Valider tous les acquis en attente d'un PV `{ anneeLibelle, referencePv }` ; 409 si rien n'est en attente | F-59 V |
| POST | `/acquis/{id}/valider` | Valider un acquis historique | F-59 V |
| POST | `/acquis/{id}/annuler` | Annuler un acquis (motif) | F-59 V |

### Inscriptions, paiements, moratoires, parcours

| Méthode | Route | Objet | Droit |
| --- | --- | --- | --- |
| POST | `/inscriptions` | Inscrire pour l'année | F-11 E |
| GET | `/inscriptions/{id}` | Inscription et situation | F-14 L |
| GET | `/inscriptions/rappel/{etudiantId}` | Rappel de la fenêtre d'inscription : dernière année (formation, statut, crédits, décision du jury, liste d'admis signée) et arriéré | F-11 E |
| GET | `/paiements/annulations` | Reçus dont l'annulation attend la décision, les plus anciens d'abord | F-13 V |
| POST | `/inscriptions/{id}/paiements` | Enregistrer un reçu ; montant exact d'une tranche, de la totalité ou des frais médicaux, sinon 422 (RG-08, RG-52) | F-12 E |
| POST | `/paiements/{id}/annuler` | Demander l'annulation (motif) | F-13 E |
| POST | `/paiements/{id}/valider-annulation` | Valider l'annulation | F-13 V |
| GET | `/autorisations?semestre=&formation=` | Autorisés / non autorisés | F-15 L |
| GET | `/moratoires?etudiant=` | Moratoires d'un étudiant, toutes années (fiche, DA-55) ; sans `etudiant` : ceux de l'année | F-61 L |
| POST | `/inscriptions/{id}/moratoires` | Enregistrer un moratoire | F-61 E |
| POST | `/moratoires/{id}/valider` | Valider | F-61 V |
| POST | `/moratoires/{id}/annuler` | Annuler (motif) | F-61 V |
| GET | `/inscriptions/{id}/programme` | Programme de l'année | F-58 L |
| POST | `/inscriptions/{id}/programme/generer` | Générer (RG-19) | F-58 E |
| POST | `/inscriptions/{id}/programme/lignes` | Ajouter une dette | F-58 E |
| POST | `/inscriptions/{id}/programme/valider` | Valider le programme | F-58 V |
| POST | `/inscriptions/{id}/programme/rouvrir` | Rouvrir un programme validé (motif) ; refusé dès qu'une copie existe | F-58 V |
| POST | `/lignes-programme/{id}/retirer` | Retirer (ANNULER) ou dispenser (DISPENSER) une ligne d'un programme non validé (motif) | F-58 E |
| POST | `/programmes/generer` | Générer les programmes d'une formation, d'un niveau (`niveau` avec `annee`) ou d'une année | F-58 E |

### Évaluations et sessions

| Méthode | Route | Objet | Droit |
| --- | --- | --- | --- |
| GET | `/notes-td?annee=&semestre=&formation=` | Matières avec TD, compteurs et état (ENS : ses matières) | F-16 L |
| GET | `/matieres/{id}/notes-td` | Grille des notes de TD (bandeau, droits du compte, raisons de non-validation) | F-16 L |
| GET | `/matieres/{id}/notes-td/fiche?langue=` | Fiche de notation à remplir à la main (PDF, cases vides) ; ENS : ses matières | F-19 L |
| GET | `/matieres/{id}/notes-td/{inscriptionId}/historique` | Versions d'une ligne (auteurs, motifs) | F-16 L |
| PUT | `/matieres/{id}/notes-td` | Saisir plusieurs lignes en une transaction (`lignes[]`, tout ou rien, version contrôlée par ligne ; l'erreur d'une ligne nomme son matricule) | F-16 E |
| PUT | `/matieres/{id}/notes-td/{inscriptionId}` | Saisir ou corriger (nouvelle version ; motif pour modifier une valeur saisie) | F-16 E |
| POST | `/matieres/{id}/notes-td/{inscriptionId}/corriger` | Corriger après validation (motif) | F-18 V |
| POST | `/matieres/{id}/notes-td/terminer` | Terminer la saisie (RG-53) | F-16 E |
| POST | `/matieres/{id}/notes-td/valider` | Valider les notes de TD | F-18 V |
| GET | `/sessions?annee=` | Sessions | F-27 L |
| GET | `/sessions/{id}` | État, frise, complétude | F-28 L |
| GET | `/sessions/{id}/epreuves` | Épreuves | F-20 L |
| GET | `/sessions/{id}/coherence` | Cohérence des effectifs de chaque épreuve de la session (RG-58) : inscrits, solvables, présents, copies, en-têtes rattachés, quatre contrôles et suite à donner aux copies sans étudiant ; nombres et codes seulement | F-28 L |
| GET | `/epreuves/{id}/coherence` | Cohérence des effectifs d'une épreuve (RG-58), même forme | F-28 L |
| GET | `/epreuves/{id}/sans-en-tete` | Inscrits attendus sans en-tête rattaché (RG-58) : identité, formation, autorisation à composer ; jamais de numéro d'anonymat ; 403 `SEPARATION_ANONYMAT` avant la levée d'anonymat pour qui a saisi des notes de l'épreuve | F-20 L |
| POST | `/epreuves/{id}/copies` | Associer un anonymat (ou un intervalle) | F-20 E |
| POST | `/copies/{id}/annuler` | Annuler une association (motif) | F-20 V |
| GET | `/epreuves/{id}/copies` | Copies : anonymat et indicateur « a une note » pour OSN ; derniers en-têtes saisis par lui-même pour OSE ; correspondance complète pour RE | F-20 L, F-23 E |
| PUT | `/copies/{id}/note` | Saisir ou corriger une note d'examen | F-23 E |
| POST | `/epreuves/{id}/pointage-associations` | Pointage (RG-31) | F-25 E |
| POST | `/epreuves/{id}/pointage-notes` | Pointage contre la fiche de report | F-25 V |
| POST | `/sessions/{id}/controler` | Marquer contrôlée | F-25 V |
| POST | `/sessions/{id}/renvoyer-saisie` | Renvoyer en saisie des épreuves désignées (motif) ; leurs pointages sont annulés | F-25 V |
| POST | `/sessions/{id}/lever-anonymat` | Lever l'anonymat | F-26 E |
| POST | `/demandes-correction` | Déposer une demande de correction (RG-57) : `EN_TETE`, `NOTE_EXAMEN`, `NOTE_TD`, `MAQUETTE`, `ETABLISSEMENT` (renvoie en brouillon la version soumise de l'établissement) | Connecté ; droit de dépôt de l'objet (`demandes_correction`) |
| GET | `/demandes-correction?statut=&objet=&epreuve=&matiere=&mien=` | Demandes déposées par le compte et celles dont il traite l'objet (séparation RG-39 avant la levée) | Connecté |
| GET | `/demandes-correction/{id}` | Une demande (mêmes règles de visibilité) | Connecté |
| POST | `/demandes-correction/{id}/appliquer` | Appliquer une demande d'en-tête ou de note (une transaction) | Connecté ; droit de traitement de l'objet |
| POST | `/demandes-correction/{id}/traiter` | Marquer traitée une demande de maquette ou d'établissement | Connecté ; droit de traitement de l'objet |
| POST | `/demandes-correction/{id}/refuser` | Refuser (motif) | Connecté ; droit de traitement de l'objet |
| POST | `/demandes-correction/{id}/annuler` | Annuler sa propre demande en attente | Connecté ; demandeur |
| POST | `/sessions/{id}/calculer` | Lancer le calcul (synchrone) : 409 `CALCUL_IMPOSSIBLE` avec la liste des anomalies bloquantes, rien n'est enregistré ; sinon exécution et résultats, renvoie le suivi | F-27 E |
| GET | `/sessions/{id}/suivi` | Suivi de la session (É-13) : complétude par épreuve, dernière exécution du calcul (référence, empreintes, version des règles, anomalies non bloquantes), historique des exécutions, synthèse par matière, admis au rattrapage par matière | F-28 L |
| GET | `/sessions/{id}/resultats?formation=&ue=&matiere=` | Résultats par matière de la dernière exécution (TD, examen, finale, délibérée, décision, statut, crédits, cote, mention, « (R) », retenue) et statistiques du moteur ; périmètre ENS : ses matières | F-29 L |
| GET | `/sessions/{id}/resultats/ue?formation=&ue=` | Résultats par UE et semestre d'une formation (moyennes, matières compensées, crédits, MGP, rang) | F-30 L |
| GET | `/sessions/{id}/resultats/credits?formation=` | Statistiques annuelles des crédits d'une formation (RG-28 : tranches, effectif, %, cumul, taux) de la dernière exécution ; `statistique: null` en semestre 1, avant le calcul ou pour un calcul antérieur au 23/12/2026 (É-15) | F-30 L |
| GET | `/sessions/{id}/admis-rattrapage` | Étudiants admis au rattrapage, par matière | F-31 L |
| POST | `/sessions/{id}/rattrapage` | Créer la session de rattrapage depuis la session normale publiée, avec les seules épreuves des matières qui ont un admis | F-32 V |
| GET | `/sessions/{id}/statistiques-tranches` | Fiches de délibération (RG-28) | F-33 L |
| POST | `/sessions/{id}/decisions` | Enregistrer une décision du jury ; la référence désigne, dans l'année de la session, la matière (NOTE_EXAMEN, MATIERE), l'UE (UE) ou la formation (SEMESTRE, CREDITS_ANNUELS), sinon 422 ; CREDITS_ANNUELS en session du semestre 2 seulement (422) | F-34 E |
| POST | `/decisions/{id}/annuler` | Annuler une décision (motif) | F-34 E |
| POST | `/sessions/{id}/deliberer` | Clore la délibération | F-34 E |
| POST | `/sessions/{id}/elements-deliberation` | Déposer une fois la référence et le PDF signé des éléments de délibération (multipart `reference`, `fichier`), session délibérée, publiée ou verrouillée (409 `ETAT_SESSION_INVALIDE` sinon, 409 `ETAT_INVALIDE` si déjà déposés) | F-34 E |
| GET | `/sessions/{id}/elements-deliberation`, `/sessions/{id}/elements-deliberation/fichier` | Éléments de délibération signés (référence, auteur, date, empreinte) et PDF | F-34 L |
| POST | `/sessions/{id}/publication/demande` | Demander la publication avec un motif, version lue ; une seule demande en attente (409 `ETAT_INVALIDE` sinon) | F-40 E |
| POST | `/sessions/{id}/publication/refus` | Refuser la demande en attente avec un motif ; la demande est close, la session inchangée | F-40 V |
| GET | `/sessions/{id}/publication/apercu` | Nombre de retenues par motif que la publication créerait (rien n'est écrit), demande en attente (auteur, date, motif) et dernière demande refusée (date, auteur, motif du refus) | F-40 L |
| POST | `/sessions/{id}/publier` | Publier avec un motif, sur une demande en attente (409 `ETAT_INVALIDE` sinon) ; crée les retenues et clôt la demande dans la même transaction (RG-30, DA-63) | F-40 V |
| POST | `/sessions/{id}/verrouiller` | Verrouiller ; refusé (422) tant qu'une requête de la session reste à traiter ou avant la date limite des requêtes | F-36 V |
| POST | `/sessions/{id}/rouvrir` | Rouvrir (motif) | F-36 V |
| GET | `/sessions/{id}/retenues` | Résultats retenus | F-62 L |
| POST | `/retenues/{id}/lever` | Lever une retenue (motif) | F-62 V |

### Requêtes, éditions, statistiques

| Méthode | Route | Objet | Droit |
| --- | --- | --- | --- |
| POST | `/requetes` | Enregistrer une requête : session « Publiée » (sinon 409 `ETAT_SESSION_INVALIDE`), inscription de l'année de la session, avant la date limite (date de la session, sinon publication + `delaiRequetesJours` ; sinon 422 avec la date) ; numéro `REQ-AAAA-NNNN` | F-37 E |
| GET | `/requetes?sessionId=&matiereId=&inscriptionId=&statut=` | Suivi (date limite de la session comprise) | F-39 L |
| GET | `/requetes/{id}` | Une requête, avec `correction` pour une requête fondée avec une note | F-39 L |
| POST | `/requetes/{id}/traiter` | Décision « Fondée » (note proposée) ou « Non fondée », motif obligatoire, version lue (409 `VERSION_PERIMEE`, déjà traitée : 409 `ETAT_INVALIDE`) ; session publiée seulement (409 `ETAT_SESSION_INVALIDE`) ; fondée avec une note : nouvelle version de la note d'examen et recalcul de la session dans la même transaction (RG-15 ; sans copie de l'étudiant ou note inchangée : 422 ; recalcul impossible : 409 `CALCUL_IMPOSSIBLE`, rien n'est écrit) ; la réponse porte `correction` (ancienne et nouvelle note, version, référence du recalcul, documents à rééditer) | F-38 V |
| GET | `/requetes/{id}` | Une requête | F-39 L |
| POST | `/requetes/{id}/traiter` | Décision « Fondée » (note proposée) ou « Non fondée », motif obligatoire, version lue (409 `VERSION_PERIMEE`, déjà traitée : 409 `ETAT_INVALIDE`) ; la nouvelle version de la note et le recalcul ne sont pas encore branchés | F-38 V |
| GET | `/jurys?annee=`, `/jurys/{id}` | Jurys de synthèse de l'année et leurs listes (RG-44, DA-75) | F-43 L |
| POST | `/jurys` | Créer un jury de synthèse (portée, formations d'un même niveau, session de référence, date du jury, date de la session, intitulé) | F-41 E |
| POST | `/jurys/{id}/listes` | Établir la liste initiale, additive après requêtes ou rectificative (motif obligatoire hors initiale ; un seul brouillon par jury, 409 `ETAT_INVALIDE` sinon) | F-43 E |
| POST | `/jurys/listes/{id}/actualiser` | Recalculer un brouillon depuis les résultats du moment | F-43 E |
| POST | `/jurys/listes/{id}/valider` | Valider une liste rectificative (motif ; autre compte que l'auteur) | F-43 V |
| POST | `/jurys/listes/{id}/signee` | Déposer le PDF signé (multipart `fichier`) : la liste devient SIGNEE et figée | F-43 E |
| GET | `/jurys/listes/{id}/signee` | PDF signé d'une liste | F-43 L |
| GET | `/editions/catalogue` | Documents permis au profil | F-44 L |
| GET | `/taches/{id}` | Avancement d'une tâche différée (édition, import, calcul, paquet de retour) lancée par l'utilisateur : statut, pourcentage, résultat ou erreur | Droit de la fonction qui a lancé la tâche |
| GET | `/editions?etudiant=` | Documents édités d'un étudiant (reçus, certificats, relevés ; fiche, DA-55), dans les droits de lecture de la liste | F-44 L |
| POST | `/editions` | Lancer une édition (type, paramètres, langue, définitive) | selon le type : F-41, F-42 ou F-43 E ; listes de travail : F-19 (notes de TD), F-22 (anonymats-noms), F-24 (notes par anonymat) |
| GET | `/editions/{id}` | État et téléchargement | F-44 L |
| GET | `/editions/verification?reference=` | Retrouver un document par sa référence, définitif ou provisoire : statut, type, paramètres, date, auteur, empreinte du PDF archivé | F-44 L |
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
| GET | `/journal` | Journal d'audit filtré ; `compte` : lignes du compte et de ses affectations de profils | F-55 L |
| POST | `/sauvegardes` | Sauvegarde à la demande | F-56 E |
| GET | `/sante` | Point de santé sans authentification : statut, base, stockage, traduction, version (aucune donnée métier) | — |
| GET | `/moi` | Compte connecté : nom, profils, droits, langue, entrées du menu montrées en lecture seule (`menuLecture`, DA-79) | connecté |
| GET | `/tableau-de-bord?annee=` | Tableau de bord (É-02) : bandeau, cartes « À faire » des droits de l'utilisateur (DA-49), sessions de l'année, indicateurs clés (F-47 L), « à qui le tour » (`aQuiLeTour` : étape et droit attendu de chaque épreuve en cours, profils qui portent ce droit ; F-20 E, F-23 E, F-25 V ou F-26 E, DA-72) ; aucune identité d'étudiant | connecté |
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

