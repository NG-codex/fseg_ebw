## Fiches des cas d'utilisation principaux

Les diagrammes ci-dessus montrent qui fait quoi. Les fiches ci-dessous décrivent, pour les huit cas qui portent l'essentiel du risque métier, le déroulement pas à pas : préconditions, scénario nominal, variantes, postconditions. Chaque fiche renvoie aux règles, aux écrans et aux tests. Les huit fiches, enchaînées, forment aussi le scénario de recette de bout en bout (dossier de conception, Livre 10) : une année fictive est déroulée de la préinscription à la liste du jury.

### UC-01 Préinscrire un candidat et attribuer son matricule

| Rubrique | Contenu |
| --- | --- |
| Acteur principal | Gestionnaire de scolarité (GS) |
| Acteurs secondaires | Responsable de la faculté (RF), qui ouvre la campagne |
| Préconditions | Campagne de préinscription ouverte pour le niveau demandé (RG-33) ; le candidat présente ses pièces et le reçu bancaire |
| Fonctions, écrans | F-63, F-64, F-66 ; É-23 |
| Règles | RG-33, RG-34, RG-36, RG-37 |

**Scénario nominal**

1. Le GS crée un dossier et saisit l'identité du candidat, son diplôme d'accès et la formation demandée.
2. L'application recherche les doublons (même nom et prénoms, même date de naissance) parmi les étudiants et les dossiers ; aucun n'est trouvé.
3. Le GS coche les pièces présentées et saisit le reçu bancaire (banque, numéro, date, montant).
4. L'application vérifie que ce reçu n'a jamais servi (RG-37) et que le montant est celui de la campagne.
5. Le GS soumet le dossier, le contrôle, puis le valide.
6. Dans une seule transaction, l'application calcule le matricule (format de la campagne, compteur verrouillé), crée la fiche étudiant et journalise l'opération (RG-34).
7. Le GS imprime la fiche de préinscription et la remet au candidat.

**Variantes**

- 2a. Un doublon possible est trouvé : l'application l'affiche ; le GS rattache le dossier à l'étudiant existant ou confirme qu'il s'agit d'une autre personne, avec un motif.
- 4a. Le reçu a déjà servi : le dossier ne peut pas être soumis ; message « Ce numéro de reçu est déjà enregistré pour la banque … le … ».
- 5a. Une pièce obligatoire manque : le dossier passe à INCOMPLET ; le candidat revient la compléter.
- 5b. Le dossier est rejeté, avec un motif ; aucun matricule n'est attribué.

**Postconditions** : l'étudiant existe avec un matricule définitif, jamais réattribué ; le dossier est VALIDE ; le reçu ne peut plus resservir.

### UC-02 Inscrire un étudiant et enregistrer ses paiements

| Rubrique | Contenu |
| --- | --- |
| Acteur principal | GS |
| Acteurs secondaires | RF (annulation d'un reçu, moratoire) |
| Préconditions | Étudiant existant (UC-01 ou reprise) ; année ouverte ; maquette de la formation validée |
| Fonctions, écrans | F-11 à F-15, F-61 ; É-07, É-08, É-25 |
| Règles | RG-08, RG-09, RG-19, RG-24, RG-29, RG-42 |

**Scénario nominal**

1. Le GS inscrit l'étudiant pour l'année dans sa formation ; l'application génère son programme (matières à composer, RG-19).
2. Le GS enregistre chaque reçu de droits universitaires (banque, numéro, date, montant).
3. L'application recalcule la situation (payé, reste) et l'autorisation à composer de chaque semestre (RG-08, RG-09).
4. Avant chaque session, le GS édite la liste des autorisés à composer.

**Variantes**

- 1a. Redoublant ou étudiant avec dettes : le programme reprend les matières non acquises (RG-19 à RG-22) ; il est validé par RE.
- 2a. Reçu déjà enregistré : refus.
- 2b. Reçu erroné : le GS demande l'annulation, que RF valide ; le reçu reste visible, barré, avec le motif.
- 3a. Le Doyen accorde un moratoire : le GS l'enregistre, RF le valide ; l'étudiant est autorisé jusqu'à l'échéance (RG-29).

**Postconditions** : inscription unique pour l'année ; paiements tracés ; autorisations à jour.

### UC-03 Saisir les en-têtes de copies

| Rubrique | Contenu |
| --- | --- |
| Acteur principal | Opérateur de saisie des en-têtes (OSE) |
| Acteurs secondaires | RE (contrôle) |
| Préconditions | Session à l'état SAISIE ; épreuve créée ; en-têtes détachés des feuilles de composition, tamponnés au composteur |
| Fonctions, écrans | F-20, F-22 ; É-10 |
| Règles | RG-18, RG-30, RG-39 |

**Scénario nominal**

1. L'OSE choisit l'épreuve par le code de la matière (le contexte se remplit seul).
2. Pour chaque en-tête, il saisit le numéro d'anonymat puis le matricule ; le nom de l'étudiant s'affiche aussitôt pour contrôle visuel.
3. L'application enregistre l'association et passe à l'en-tête suivant.
4. En fin de lot, l'OSE consulte les compteurs (saisis, restants, anomalies).

**Variantes**

- 2a. Anonymat déjà saisi pour l'épreuve, ou étudiant ayant déjà un anonymat : refus, message explicite.
- 2b. Étudiant non autorisé à composer : l'en-tête est enregistré avec un signalement ; ses résultats seront retenus à la publication (RG-30).
- 2c. Matricule inconnu : l'en-tête est enregistré tel qu'écrit, dans la liste « En-têtes non rattachés », que la scolarité traite.

**Postconditions** : chaque copie est rattachée à une inscription ; l'OSE n'a jamais vu de note ; l'opérateur des notes n'a jamais vu de matricule.

### UC-04 Saisir les notes d'examen par anonymat

| Rubrique | Contenu |
| --- | --- |
| Acteur principal | Opérateur de saisie des notes (OSN) |
| Préconditions | Session à l'état SAISIE ; copies corrigées, notes reportées par l'enseignant sur la fiche de report signée |
| Fonctions, écrans | F-23, F-24 ; É-11 |
| Règles | RG-07, RG-39 |

**Scénario nominal**

1. L'OSN choisit l'épreuve ; la grille liste, triés, les numéros d'anonymat enregistrés à la saisie des en-têtes, sans aucune identité.
2. Pour chaque copie, il se place sur le numéro porté par la copie (« Aller au n° ») et saisit la note ; l'application contrôle la borne (0 à 20) et passe à la ligne suivante.
3. En fin de saisie, il imprime la liste « anonymat + note » pour le pointage.

**Variantes**

- 2a. La copie porte un numéro absent de la grille : l'OSN la met de côté et la signale au RE, qui fait vérifier les en-têtes (UC-03).
- 2b. Note hors bornes : refus, la saisie reste sur la ligne.
- 2c. Copie absente : statut « Absent ».

**Postconditions** : toutes les copies de l'épreuve ont une note ou un statut ; aucune identité n'a été servie à l'OSN.

### UC-05 Contrôler les saisies et lever l'anonymat

| Rubrique | Contenu |
| --- | --- |
| Acteur principal | Responsable des examens (RE) |
| Acteurs secondaires | Commission de contrôle (enseignants et moniteurs désignés par le Doyen), sur papier |
| Préconditions | En-têtes et notes saisis pour l'épreuve |
| Fonctions, écrans | F-25, F-26, F-27 ; É-12, É-13 |
| Règles | RG-07, RG-31 |

**Scénario nominal**

1. Le RE imprime la liste « anonymat + matricule + nom » ; la commission la pointe contre les en-têtes ; le RE enregistre le pointage avec la référence de la commission.
2. Le RE imprime la liste « anonymat + note » ; la commission la pointe contre la fiche de report signée par l'enseignant ; le RE enregistre le pointage.
3. Les deux pointages étant faits, le RE lève l'anonymat de l'épreuve.
4. Le RE lance le calcul des résultats de la session.

**Variantes**

- 1a, 2a. Écart constaté : l'opérateur concerné corrige par une nouvelle version de la note ou de l'association, avec motif ; le pointage est refait.
- 3a. Un pointage manque : la levée est refusée (RG-31).

**Postconditions** : l'anonymat est levé ; chaque correction est tracée ; les résultats calculés sont disponibles pour le jury.

### UC-06 Délibérer après le rattrapage

| Rubrique | Contenu |
| --- | --- |
| Acteur principal | Secrétaire du jury (SJ) |
| Acteurs secondaires | RE (PV définitif), président du jury (signature, hors application) |
| Préconditions | Session de rattrapage du semestre calculée (RG-10) ; PV provisoire et fiches de délibération édités |
| Fonctions, écrans | F-33, F-34, F-36 ; É-15 |
| Règles | RG-10, RG-11, RG-13, RG-28 |

**Scénario nominal**

1. Le SJ ouvre la séance du jury ; l'application affiche les résultats et les fiches de délibération par tranches (RG-28).
2. Le SJ saisit les décisions collectives décidées en séance, par matière (« 8 ≤ note d'examen < 10 → 10 ») et, le cas échéant, sur les crédits annuels.
3. L'application applique les décisions, recalcule et montre l'effet (nombre d'étudiants concernés, taux de réussite avant et après).
4. Le SJ joint les éléments de délibération signés (référence et fichier).
5. Le SJ marque la session délibérée ; le RE produit le PV définitif.

**Variantes**

- 2a. Une décision est annulée avant le PV définitif : elle reste visible, barrée, avec le motif.
- 5a. Le jury demande un nouvel examen : le PV reste provisoire.

**Postconditions** : valeurs calculées conservées, valeurs délibérées appliquées ; PV définitif archivé avec sa référence et son empreinte.

### UC-07 Publier les résultats et retenir ceux des étudiants non en règle

| Rubrique | Contenu |
| --- | --- |
| Acteur principal | RE |
| Acteurs secondaires | RF (validation de la publication, levée manuelle d'une retenue), GS (paiements) |
| Préconditions | Session de rattrapage DELIBEREE, ou session normale CALCULEE (publiable sans délibération, RG-10) |
| Fonctions, écrans | F-40, F-62 ; É-13, É-25, É-17 |
| Règles | RG-14, RG-30 |

**Scénario nominal**

1. Le RE demande la publication ; l'application affiche le nombre d'étudiants dont les résultats seront retenus et leurs motifs.
2. RF valide (confirmation saisie : « PUBLIER »).
3. L'application crée les retenues, publie les listes et rend les relevés éditables, sans les étudiants retenus.
4. Lorsqu'un étudiant retenu paie, la retenue est levée automatiquement ; ses résultats apparaissent sur les éditions suivantes et sur une liste additive si besoin (RG-44).

**Variantes**

- 2a. RF refuse : la session reste DELIBEREE.
- 4a. RF lève une retenue à titre exceptionnel, avec motif.

**Postconditions** : session PUBLIEE ; aucune note n'est plus modifiable sans réouverture motivée (RG-14).

### UC-08 Traiter une requête d'étudiant

| Rubrique | Contenu |
| --- | --- |
| Acteur principal | RE |
| Acteurs secondaires | GS (enregistrement), RF (suivi) |
| Préconditions | Session PUBLIEE ; requête déposée dans le délai |
| Fonctions, écrans | F-37, F-38, F-39 ; É-16 |
| Règles | RG-15, RG-44 |

**Scénario nominal**

1. Le GS enregistre la requête (étudiant, matière, motif, pièce jointe).
2. Le RE examine la copie et la fiche de report, puis déclare la requête fondée et saisit la note corrigée.
3. L'application crée une nouvelle version de la note (motif = référence de la requête), recalcule et signale les documents à rééditer.
4. Si l'étudiant devient admis, il figure sur la liste additive après requêtes du jury de synthèse (RG-44).

**Variantes**

- 2a. Requête non fondée : clôturée avec motif, sans effet sur les notes.
- 2b. Requête hors délai : refusée à l'enregistrement.

**Postconditions** : requête clôturée ; l'ancienne note reste visible dans l'historique ; documents concernés réédités.

## Fiches des autres cas d'utilisation

Les fiches qui suivent complètent les huit précédentes pour couvrir tous les profils : sécurité et comptes, paramétrage de l'année, enseignants, programmes individuels, notes de TD, calcul de la session normale, éditions, moratoires, identité, jury de synthèse, pilotage, puis la lecture automatique (phase 3) et la préinscription hors ligne (suspendue). Toutes les créations, consultations, modifications et suppressions d'un élément se font dans des fenêtres modales (règle 9 du cadre commun des écrans).

### UC-09 S'authentifier

| Rubrique | Contenu |
| --- | --- |
| Acteur principal | Tout utilisateur (ADM, GS, OSE, OSN, RE, SJ, ENS, RF) |
| Acteurs secondaires | — |
| Préconditions | Compte au statut ACTIF ; au moins un profil en cours de validité ; poste sur le réseau local de la faculté |
| Fonctions, écrans | F-52, F-54 ; É-01, É-02 |
| Règles | RG-46 ; principes de contrôle d'accès (chapitre 7) |

**Scénario nominal**

1. L'utilisateur saisit son identifiant et son mot de passe, choisit la langue (français ou anglais).
2. L'application vérifie le compte, le mot de passe et le statut ; elle remet à zéro le compteur d'échecs et journalise la connexion (date, poste).
3. Si le compte a plusieurs profils, l'utilisateur choisit celui avec lequel il travaille ; le menu ne montre que les fonctions de ce profil.
4. L'application affiche le tableau de bord du profil (É-02) ; pour RF, le tableau de bord de pilotage (É-26). Un compte du circuit des examens y voit d'abord « À qui le tour » : les épreuves qui attendent son rôle (émargés et en-têtes, notes, contrôle ou levée de l'anonymat), avec l'étape et le rôle attendu de chaque épreuve en cours (décision du 23/12/2026).

**Variantes**

- 2a. Identifiant ou mot de passe faux : message neutre « Identifiant ou mot de passe incorrect », sans dire lequel ; échec journalisé.
- 2b. Cinq échecs consécutifs : compte bloqué 15 minutes, message avec l'heure de fin du blocage ; l'ADM peut débloquer avant.
- 2c. Compte DESACTIVE ou SUPPRIME : connexion refusée, message « Ce compte n'est pas actif ; adressez-vous à l'administrateur ».
- 2d. Première connexion ou mot de passe réinitialisé : changement de mot de passe obligatoire avant tout accès (É-01, vue V02).
- 4a. Inactivité prolongée : session fermée, retour à É-01 avec la page demandée conservée.

**Postconditions** : session ouverte pour un profil ; toute opération ultérieure est attribuée à l'utilisateur et à ce profil dans le journal.

### UC-10 Gérer le cycle de vie d'un compte et ses profils

| Rubrique | Contenu |
| --- | --- |
| Acteur principal | Administrateur système (ADM) |
| Acteurs secondaires | RF (valide l'affectation des profils sensibles) |
| Préconditions | ADM connecté ; pour un enseignant, fiche enseignant existante (É-19) |
| Fonctions, écrans | F-52, F-53, F-55 ; É-20 |
| Règles | RG-46 ; séparation des tâches (chapitre 7) |

**Scénario nominal**

1. L'ADM ouvre la fenêtre « Nouveau compte » : identifiant, nom, courriel, téléphone, langue, enseignant associé le cas échéant.
2. Il affecte un ou plusieurs profils avec leur périmètre (niveaux, matières) et leurs dates de validité.
3. L'application contrôle les incompatibilités (par exemple OSE et OSN, OSN et RE) et refuse la paire interdite avec un message explicite.
4. Le compte est créé ACTIF avec un mot de passe provisoire, à changer à la première connexion ; l'opération est journalisée.
5. Plus tard, l'ADM désactive le compte (motif) au départ de la personne ; ses sessions sont fermées, ses profils et son historique conservés.

**Variantes**

- 2a. Profil sensible (RE, SJ, RF) : affectation en attente de validation par RF.
- 5a. Réactivation (motif) : le compte retrouve ses profils encore valides.
- 5b. Suppression (motif, ressaisie de l'identifiant) : effacement définitif si le compte n'a jamais servi ; sinon suppression logique, le nom restant visible dans le journal et sur les documents signés, courriel et téléphone effacés.
- 5c. Réinitialisation du mot de passe ou déblocage avant la fin des 15 minutes.

**Postconditions** : statut du compte (ACTIF, DESACTIVE, SUPPRIME) et profils à jour, chaque changement journalisé avec son motif.

### UC-11 Paramétrer l'année académique

| Rubrique | Contenu |
| --- | --- |
| Acteur principal | GS |
| Acteurs secondaires | RF (valide les règles d'évaluation et la maquette) ; ADM et RE (consultation du classeur) |
| Préconditions | Année précédente clôturée ou première année d'utilisation ; identité de l'établissement paramétrée (É-21) |
| Fonctions, écrans | F-01 à F-06, F-57, F-68, F-71 ; É-03, É-04, É-05, É-21, É-27 |
| Règles | RG-02 à RG-05, RG-32, RG-41, RG-45 |

**Scénario nominal**

1. Le GS crée l'année (par exemple 2026-2027) et duplique la maquette de l'année précédente.
2. Il ajuste les formations (cycle, niveau, filière, spécialité), les UE et leurs matières : code, intitulé, crédits, pondération examen / TD / TPE.
3. Il fixe les règles d'évaluation de l'année : barème des TD, arrondi, seuils de validation, droits universitaires, barème des lettres, tranches statistiques, sessions délibérées.
4. L'application contrôle la cohérence (crédits de l'UE = somme des crédits des matières, pondérations totalisant 100 %, codes uniques) et liste les anomalies.
5. RF valide les règles et la maquette ; l'année est ouverte à la saisie.

**Variantes**

- 1a. Paramétrage par classeur Excel (F-71, É-27) : le GS télécharge le classeur généré par l'application, le remplit hors ligne, le dépose ; l'application l'analyse sans rien écrire, affiche les erreurs ligne par ligne, puis applique tout ou rien après confirmation.
- 4a. Une anomalie bloquante subsiste : la validation par RF est impossible tant qu'elle n'est pas corrigée.
- 5a. Une règle validée doit changer en cours d'année : nouvelle version, motif, nouvelle validation ; les résultats déjà publiés ne changent pas.

**Postconditions** : maquette et règles de l'année validées, versionnées ; les calculs de l'année s'appuient exclusivement sur elles.

### UC-12 Affecter les enseignants aux matières

| Rubrique | Contenu |
| --- | --- |
| Acteur principal | GS |
| Acteurs secondaires | RF (valide) ; ENS (consulte ses matières) |
| Préconditions | Maquette de l'année validée ; enseignants enregistrés (F-49) |
| Fonctions, écrans | F-49, F-51, F-67 ; É-19 |
| Règles | RG-40 |

**Scénario nominal**

1. Le GS ouvre la matière dans la liste des affectations et, dans une fenêtre modale, propose un responsable, des co-intervenants et des chargés de TD (par groupe le cas échéant).
2. L'application vérifie qu'il n'y a qu'un responsable en cours et signale la charge horaire de l'enseignant.
3. RF valide les affectations proposées, en une fois pour une liste de matières.
4. L'enseignant voit désormais ses matières, leurs effectifs et leurs résultats (É-02, F-51).

**Variantes**

- 1a. Matière commune à plusieurs spécialités : une seule affectation vaut pour toutes.
- 3a. RF refuse (motif) : la proposition revient au GS.
- 4a. Remplacement en cours d'année : l'affectation est clôturée (date de fin, motif) et une nouvelle est créée ; l'ancienne n'est jamais supprimée.

**Postconditions** : chaque matière de l'année a un responsable validé ; l'historique des affectations est conservé.

### UC-13 Établir le programme d'un étudiant (redoublants et dettes)

| Rubrique | Contenu |
| --- | --- |
| Acteur principal | GS |
| Acteurs secondaires | RE (consultation) ; RF (dérogations) |
| Préconditions | Inscription de l'année enregistrée (UC-02) ; résultats de l'année précédente verrouillés ou acquis repris (F-59) |
| Fonctions, écrans | F-58, F-59, F-60 ; É-22 |
| Règles | RG-19 à RG-26, RG-47 |

**Scénario nominal**

1. L'application propose le programme de l'inscription à partir des acquis : matières de l'année, matières non validées à reprendre (redoublant), matières dues d'un niveau inférieur (dette).
2. Le GS contrôle le programme, niveau par niveau, et le valide.
3. Le redoublant figure dans la liste de son niveau, avec ses seules matières à reprendre ; ses acquis restent définitifs.
4. L'étudiant en dette compose la matière due avec le niveau de cette matière ; sur les documents de ce niveau, il figure dans une section à part et ne compte ni dans les moyennes ni dans les effectifs ; ses résultats remontent dans son niveau d'inscription.

**Variantes**

- 1a. Acquis antérieurs à la mise en service : repris par import contrôlé (F-59) avant le calcul du programme.
- 2a. Le GS modifie une ligne du programme (fenêtre modale, motif) ; la modification est journalisée.
- 3a. Nombre de redoublements atteint (RG-25) : signalé au GS pour décision de la faculté.

**Postconditions** : programme validé ; les listes d'appel, d'autorisation, d'épreuves et les PV de chaque niveau en découlent.

### UC-14 Saisir et valider les notes de TD

| Rubrique | Contenu |
| --- | --- |
| Acteur principal | Opérateur des en-têtes (OSE), qui saisit aussi les notes de TD |
| Acteurs secondaires | RE (valide) ; ENS (signe la liste imprimée) |
| Préconditions | Matière avec TD (pondération TD non nulle) ; programme des étudiants validé |
| Fonctions, écrans | F-16 à F-19 ; É-09 |
| Règles | RG-01, RG-03, RG-21 |

**Scénario nominal**

1. L'OSE ouvre la grille de la matière ; les étudiants concernés sont listés nominativement (les TD ne sont pas anonymes).
2. Il saisit, au clavier, la présence et participation (sur 8) et le contrôle continu (sur 12) ; l'application calcule la note de TD sur 20 et refuse toute valeur hors bornes.
3. Il imprime la liste ; l'enseignant la vérifie et la signe.
4. Le RE valide les notes de la matière ; elles sont verrouillées.

**Variantes**

- 1a. Import de secours depuis Excel (F-17) avec rapport d'erreurs, puis même vérification.
- 2a. Matière reprise par un redoublant : la note de TD antérieure est reprise selon RG-21.
- 4a. Correction après validation : fenêtre modale avec motif ; ancienne valeur conservée dans l'historique, nouvelle validation par RE.

**Postconditions** : notes de TD validées, prêtes pour le calcul de la note finale.

### UC-15 Calculer les résultats de la session normale

| Rubrique | Contenu |
| --- | --- |
| Acteur principal | Responsable des examens (RE) |
| Acteurs secondaires | GS (éditions) ; ENS (consultation) |
| Préconditions | Anonymat levé pour les matières concernées (UC-05) ; notes de TD validées |
| Fonctions, écrans | F-27 à F-31 ; É-13, É-14 |
| Règles | RG-02 à RG-06, RG-11, RG-27, RG-28 |

**Scénario nominal**

1. Le RE lance le contrôle de complétude : aucune note de TD ou d'examen ne manque sans statut justificatif.
2. Il lance le calcul : note finale de chaque matière, moyenne et validation de chaque UE (compensation entre matières d'une UE), lettre de l'UE, statut de chaque matière.
3. L'application établit la liste des étudiants admis au rattrapage, matière par matière (matières non validées d'une UE non validée).
4. Le RE consulte les résultats par matière et par UE, puis les fait publier sans délibération (la session normale n'est pas délibérée).

**Variantes**

- 1a. Des notes manquent : la liste des manques est affichée, le calcul est bloqué.
- 2a. Une règle n'est pas encore définie par la FSEG : le résultat concerné reste vide avec l'anomalie « règle non définie », jamais une valeur inventée.
- 4a. Une erreur est découverte avant publication : correction motivée, nouveau calcul ; les versions précédentes restent dans l'historique.

**Postconditions** : résultats de la session normale calculés et publiés ; liste du rattrapage disponible pour UC-03 à UC-06.

### UC-16 Éditer et vérifier un document officiel

| Rubrique | Contenu |
| --- | --- |
| Acteur principal | GS ou RE selon le document |
| Acteurs secondaires | RF et président du jury (signataires) ; tout agent qui vérifie un document présenté |
| Préconditions | Données de la session ou de l'année dans l'état requis (par exemple PV définitif : session délibérée et verrouillée) |
| Fonctions, écrans | F-41 à F-44 ; É-17 |
| Règles | RG-16, RG-17, RG-23, RG-27, RG-28, RG-38, RG-44 |

**Scénario nominal**

1. L'agent choisit le document (PV, relevé, liste, statistiques) et ses paramètres (année, niveau, formation, semestre, session).
2. L'application produit le document avec l'en-tête et le pied de page de l'établissement en vigueur, les signataires paramétrés, et une référence unique imprimée en pied de page.
3. L'agent l'imprime en PDF ou exporte la liste en Excel ; l'édition est journalisée.
4. Plus tard, un agent saisit la référence imprimée dans « Vérifier un document » : l'application affiche le type, les paramètres, la date et l'auteur de l'édition, et dit si le document est toujours conforme aux données.

**Variantes**

- 1a. Document de l'étudiant (reçu d'un paiement, certificat de scolarité, relevé de notes) : demandé depuis la situation de l'étudiant (É-07), aperçu à l'écran puis imprimé ; refusé avec sa raison si la condition de RG-54 ou de RG-55 n'est pas remplie. Le relevé s'imprime aussi en masse pour un niveau : seuls les étudiants aux droits universitaires de l'année entièrement payés y figurent, une page chacun.
- 2a. Document provisoire : filigrane « PROVISOIRE », pas de référence officielle.
- 4a. Les données ont changé depuis l'édition (requête fondée) : le document est signalé « remplacé », avec la référence du nouveau.

**Postconditions** : document édité et traçable ; aucune édition officielle hors de l'application.

### UC-17 Enregistrer un moratoire et lever des résultats retenus

| Rubrique | Contenu |
| --- | --- |
| Acteur principal | GS |
| Acteurs secondaires | RF (valide le moratoire et les levées exceptionnelles) ; RE |
| Préconditions | Inscription de l'année ; décision du Doyen (référence, échéance) |
| Fonctions, écrans | F-14, F-61, F-62 ; É-07, É-25 |
| Règles | RG-08, RG-09, RG-29, RG-30, RG-42 |

**Scénario nominal**

1. Le GS ouvre la fenêtre « Nouveau moratoire » : étudiant, référence de la décision, date, échéance, semestres couverts, montant différé.
2. RF valide ; l'étudiant devient autorisé à composer malgré le paiement incomplet.
3. À la publication, ses résultats sont calculés et délibérés, mais retenus : absents des listes affichées, présents dans la liste confidentielle des résultats retenus.
4. Quand l'étudiant présente son reçu de régularisation, le GS l'enregistre ; les résultats retenus sont levés et apparaissent dans les éditions.

**Variantes**

- 3a. Étudiant non en règle sans moratoire : même rétention des résultats.
- 4a. Échéance dépassée sans paiement : le moratoire passe à EXPIRE (dès le lendemain de l'échéance, sans action de l'utilisateur) ; les résultats restent retenus jusqu'au paiement ou à une levée exceptionnelle.
- 4b. Levée exceptionnelle sur décision de RF, avec motif obligatoire : la retenue est marquée levée (date, auteur, motif), jamais supprimée, et la levée est journalisée ; GS, RE et SJ suivent la liste des retenues actives et levées.

**Postconditions** : situation financière et rétention à jour ; arriérés reportés sur les années suivantes (RG-42).

### UC-18 Corriger une identité ou bloquer un matricule

| Rubrique | Contenu |
| --- | --- |
| Acteur principal | GS |
| Acteurs secondaires | RF (valide ou rejette) |
| Préconditions | Étudiant existant ; justificatif (acte de naissance, décision) |
| Fonctions, écrans | F-65, F-69 ; É-06, É-24 |
| Règles | RG-35, RG-43 |

**Scénario nominal**

1. Le GS ouvre la fiche de l'étudiant, puis « Demander une correction » : champ, nouvelle valeur, motif, justificatif numérisé.
2. RF ouvre la demande dans une fenêtre de comparaison avant / après et la valide.
3. L'application applique la correction, conserve l'ancienne valeur dans l'historique et signale les documents déjà édités qui portent l'ancienne valeur.

**Variantes**

- 2a. RF rejette (motif) : rien ne change.
- 1a. Blocage d'un matricule (fraude, décision disciplinaire) : motif et référence de la décision, validation par RF ; le matricule ne peut plus être inscrit ni recevoir de note ; déblocage selon le même circuit.

**Postconditions** : identité corrigée ou matricule bloqué, avec la trace complète de la décision.

### UC-19 Tenir le jury de synthèse de fin d'année

| Rubrique | Contenu |
| --- | --- |
| Acteur principal | RE |
| Acteurs secondaires | SJ (saisit les éléments du jury) ; RF et président du jury (signataires) |
| Préconditions | Sessions des deux semestres délibérées et verrouillées |
| Fonctions, écrans | F-36, F-41, F-43 ; É-15, É-17 |
| Règles | RG-16, RG-38, RG-44 |

**Scénario nominal**

1. Le RE produit le PV annuel de synthèse (semestre 1 + semestre 2).
2. Le SJ saisit la date du jury de synthèse et sa composition.
3. L'application établit la liste initiale des admis du niveau (jury de passage) ou des diplômés du cycle (jury de diplomation).
4. Les signataires signent ; la liste est éditée avec la référence du jury.

**Variantes**

- 4a. Une requête fondée rend un étudiant admis après le jury : il figure sur une liste additive après requêtes, sans réédition de la liste initiale.

**Postconditions** : listes du jury éditées, référencées, archivées ; l'année peut être clôturée (W-12).

### UC-20 Suivre le pilotage de la faculté

| Rubrique | Contenu |
| --- | --- |
| Acteur principal | Responsable de la faculté (RF : Doyen, chef de la cellule informatique) |
| Acteurs secondaires | — |
| Préconditions | RF connecté |
| Fonctions, écrans | F-45 à F-48, F-70 ; É-26, É-18 |
| Règles | RG-28, RG-47 |

**Scénario nominal**

1. À la connexion, RF arrive sur le tableau de bord de pilotage : effectifs, paiements et arriérés, avancement des sessions, taux de réussite, requêtes, opérations en attente de sa validation.
2. Il filtre par année, cycle, niveau, filière ou semestre ; les indicateurs se recalculent.
3. Il ouvre le détail d'un indicateur (fenêtre modale) ou l'écran de statistiques correspondant.
4. Il exporte la synthèse en PDF pour une réunion.

**Variantes**

- 1a. Une opération attend sa validation : il l'ouvre directement depuis la carte « À valider ».

**Postconditions** : aucune donnée modifiée ; la consultation et l'export sont journalisés.

### UC-21 Préinscrire hors ligne sur un site éloigné (suspendu)

| Rubrique | Contenu |
| --- | --- |
| Acteur principal | GS en mission sur un site éloigné |
| Acteurs secondaires | ADM (enrôle et révoque les portables) ; GS à la faculté (valide les dossiers) |
| Préconditions | Portable enrôlé, paquet de préparation chargé sur le réseau local (valable 14 jours) |
| Fonctions, écrans | F-72 ; É-28, É-23 |
| Règles | RG-33, RG-34, RG-36, RG-37, RG-48 |

**Scénario nominal**

1. Sur le site, sans réseau, l'agent saisit les dossiers sur le portable ; les données sont chiffrées sur le portable.
2. Il remet à chaque candidat un récépissé provisoire avec un numéro de dépôt et la date et le lieu du rendez-vous de retrait ; aucun matricule n'est attribué.
3. De retour sur le réseau local, il synchronise : le serveur refait tous les contrôles et signale les conflits.
4. À la faculté, le GS valide les dossiers sans conflit ; les matricules sont attribués un par un.
5. Le serveur génère le paquet de retour (fiches de préinscription avec matricule, liste de remise, dossiers non validés et leur motif) ; l'agent l'emporte et remet les fiches au rendez-vous, contre signature.

**Variantes**

- 3a. Conflit (doublon possible, reçu déjà utilisé) : dossier signalé dans É-23, traité comme en UC-01.
- 1a. Portable perdu : l'ADM le révoque ; ses données chiffrées sont inexploitables.

**Postconditions** : dossiers synchronisés, validés ou en attente ; remises enregistrées au retour suivant.

### UC-22 Vérifier une lecture automatique de documents (phase 3)

| Rubrique | Contenu |
| --- | --- |
| Acteur principal | Agent qui a le droit de faire la saisie correspondante : GS (dossiers), OSE (en-têtes), OSN (fiches de report) |
| Acteurs secondaires | RE (consultation) |
| Préconditions | Lecture activée pour cet usage par paramètre (désactivée par défaut) ; documents numérisés |
| Fonctions, écrans | F-73, F-74, F-75 ; É-29, É-10, É-11, É-23 |
| Règles | RG-49 |

**Scénario nominal**

1. Dans l'écran de saisie habituel, l'agent choisit « Lire des documents numérisés » et dépose le lot.
2. Le service local lit les documents et propose les valeurs avec leur niveau de confiance ; les valeurs douteuses sont signalées.
3. L'agent vérifie chaque proposition à côté de l'image, corrige si besoin et confirme.
4. Les valeurs confirmées sont enregistrées par la même route que la saisie manuelle, avec leur origine (lue confirmée ou lue corrigée).

**Variantes**

- 2a. En-tête dont le matricule est ambigu : trois candidats inscrits à l'épreuve sont proposés ; aucun n'est retenu sans clic.
- 2b. Service de lecture arrêté : l'agent saisit à la main, comme dans les phases 1 et 2.

**Postconditions** : valeurs enregistrées et tracées ; la saisie manuelle et le double contrôle restent inchangés.
