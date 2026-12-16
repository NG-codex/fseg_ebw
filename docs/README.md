# Documentation de spécification

Référence : cahier d'analyse CENADI/DEL/FSEG/CA/2026-01 (il remplace le cahier des charges et la matrice des rôles) ; dossier de conception CENADI/DEL/FSEG/DC/2026-01.

## Contenu

| Fichier | Contenu |
| --- | --- |
| `regles-de-gestion.md` | Règles de calcul, jeu de règles par défaut, états de session, exemples chiffrés |
| `habilitations.yaml` | Droits par fonction (F-xx) et profil, incompatibilités, périmètres |
| `ecrans/E-01…E-22` | Une fiche par écran |
| `plan-increments.md` | Ordre de développement, tâches, critères d'acceptation |
| `../prisma/schema.prisma` | Modèle de données |
| `conception/` | Dossier de conception vivant, journal des modifications, décisions, parties générées |
| `../scripts/docs/` | Génération et vérification de la documentation (`pnpm docs:generer`, `docs:verifier`, `docs:analyse`, `docs:dossier`) |
| `analyse/` | Cahier d'analyse (ISO/IEC/IEEE 29148) : `cahier-analyse.md` (fiche, historique), `chapitres/` (un fichier par chapitre), `parties/` (fiches des cas d'utilisation, processus), `uml/` (cas d'utilisation, états, activités) ; exporté par `pnpm docs:analyse` |

## Profils

Ces sept profils sont des **propositions soumises à la validation de la FSEG** (questionnaire, H7), qui peut les modifier, les regrouper ou en ajouter. Le code ne doit donc jamais supposer une liste figée : les profils, leurs droits et leurs incompatibilités se lisent dans `habilitations.yaml` ; ajouter un profil = modifier ce fichier, sans migration ni changement de code (voir `GUIDE-DEVELOPPEMENT.md`, invariant 11).

| Code | Profil |
| --- | --- |
| ADM | Administrateur système — comptes, sauvegardes, journal ; aucun accès aux notes |
| GS | Gestionnaire de scolarité — paramétrage, étudiants, reçus, listes, statistiques |
| OSE | Opérateur de saisie des en-têtes — saisie nominative : en-têtes de copies (anonymat + matricule), notes de TD ; ne voit jamais les notes d'examen |
| OSN | Opérateur de saisie des notes — saisie anonyme : notes d'examen par anonymat ; ne voit jamais l'identité des étudiants ; incompatible avec OSE |
| RE | Responsable des examens — contrôle, levée d'anonymat, PV, verrouillage, publication |
| SJ | Secrétaire du jury — saisie des décisions du jury |
| ENS | Enseignant — consultation des résultats et effectifs de ses matières ; ne saisit ni n'édite rien (Q13 : la cellule informatique saisit les notes de TD) |
| RF | Responsable de la faculté — consultation, validations importantes |

## Glossaire

| Terme | Définition |
| --- | --- |
| Anonymat | Numéro attribué à une copie pour masquer l'identité pendant la correction |
| CC | Contrôle continu (sur 12) |
| DU | Droits universitaires, payés en banque ; reçu présenté à la faculté |
| Délibération | Séance où le jury arrête les résultats ; décisions collectives (bornes) ou individuelles |
| Acquis | Matière ou UE validée, conservée d'une année sur l'autre (capitalisation) |
| Dette | Matière ou UE non validée d'un niveau inférieur, à reprendre par un étudiant admis au niveau supérieur (passage conditionnel) |
| Formation | Couple niveau + filière pour une année (la maquette) |
| Programme | Liste des matières qu'un étudiant compose réellement dans l'année (courantes, reprises, dettes, dispenses) |
| Matricule | Identifiant unique de l'étudiant, attribué par l'application à la validation du dossier de préinscription (RG-34) ; jamais modifié |
| Moratoire | Délai de paiement accordé par le Doyen : l'étudiant compose, mais ses résultats restent retenus jusqu'au paiement (RG-29, RG-30) |
| Préinscription | Dossier du candidat (identité, diplôme, pièces) contrôlé par la scolarité avant attribution du matricule |
| Résultats retenus | Résultats calculés mais non publiés faute de paiement (« étudiants à ne pas afficher ») |
| Spécialité | Option d'une filière, à partir du niveau 3 (ex. SEG dans SYGETU) |
| Grade | Lettre attribuée à une moyenne d'UE selon le barème de la faculté (RG-27) |
| PV | Procès-verbal de résultats |
| Requête | Réclamation d'un étudiant sur une note après publication |
| SN / SR | Session normale / session de rattrapage |
| UE | Unité d'enseignement, regroupant des matières |
| Affectation | Rattachement d'un enseignant à une matière d'une année, avec un rôle : responsable (titulaire), co-intervenant, chargé de TD (RG-40) |
| Glossaire de traduction | Traductions français / anglais mémorisées par l'application et réutilisées partout (RG-41) |

## Questions ouvertes (valeurs provisoires dans le code)

| Q | Sujet | Valeur provisoire |
| --- | --- | --- |
| Q1 | Matière sans TD | **CONFIRMÉ** par les maquettes : 100 % EE → note finale = note d'examen |
| Q2 | Arrondi | **CONFIRMÉ** le 02/12/2026 : deux décimales |
| Q3 | Seuil de validation | **CONFIRMÉ** le 02/12/2026 : 10/20 pour la matière et l'UE |
| Q4 | Statuts et absence | **CONFIRMÉ** le 02/12/2026 : V (matière classée), NV (à rattraper), absent = note vide (RG-06) ; reste : absence en rattrapage |
| Q5 | Seuil DU semestre 2 | **CONFIRMÉ** le 02/12/2026 : 50 000 FCFA cumulés ; étudiants sous moratoire : composent, notes non affichées tant qu'ils ne sont pas en règle (RG-29, RG-30) |
| Q6 | Rattrapage | **CONFIRMÉ** le 02/12/2026 : matières non validées en SN ; note SR remplace l'examen ; TD conservé |
| Q7 | Capitalisation, passage | NON IMPLÉMENTÉ — texte en vigueur « à produire » (02/12/2026), en attente du Doyen |
| Q8 | Délibération | **CONFIRMÉ** le 02/12/2026 : bornes collectives, au niveau de la matière, uniquement après le rattrapage d'un semestre (RG-10, RG-13) ; crédits annuels à confirmer (Q8-bis) |
| Q10 | Ex aequo | **CONFIRMÉ** le 02/12/2026 : même rang, listés par ordre alphabétique (RG-17) |
| Q11 | Fichier étudiants | **CONFIRMÉ** : travail directement dans l'application (préinscription intégrée) ; import Excel par vague réservé à la reprise de SYGETU |
| Q12 | Fichier TD | **Modèle proposé par la FSEG** (06/12/2026) : N°, matricule, noms, niveau, spécialité, matière, PP/8, CC/12, TD/20 ; fichier pré-rempli par matière et import (RG-51) |
| Q13 | Saisie TD par enseignants | **NON** (02/12/2026) : la cellule informatique saisit les notes de TD, pour la maîtrise des données et l'archivage ; `saisieTdParEnseignant = false` ; mention des « enseignants moniteurs » dans le tableau des profils à clarifier (Q13-bis) |
| Q14 | Anonymats | **CONFIRMÉ** le 02/12/2026 : attribués manuellement au composteur **juste après l'épreuve, à l'insu des candidats** (précision du 08/12/2026), puis saisis |
| Q16 | Acquis du redoublant | **CONFIRMÉ** le 27/11 et le 02/12/2026 : UE validées + matières validées conservées (`UE_ET_MATIERE`) |
| Q17 | Dettes (passage conditionnel) | **Oui** (02/12/2026), selon le niveau et les critères de délibération ; limite par niveau à fournir (Q17-bis) ; saisie manuelle par GS, validée par RE |
| Q18 | TD d'une matière reprise | **CONFIRMÉ** le 02/12/2026 : TD refait |
| Q19 | Matières reprises | **CONFIRMÉ** le 02/12/2026 : PV du niveau d'inscription (année en cours), PV de synthèse avec rappel des matières validées l'année précédente ; pas de mention (RG-23) |
| Q20 | Droits des redoublants | **CONFIRMÉ** le 02/12/2026 : mêmes droits et mêmes seuils |
| Q21 | Nombre maximal de redoublements | **CONFIRMÉ** le 02/12/2026 : aucun |
| H7 | Profils | « Conviennent dans la forme, lourds pour un travail rapide » (06/12/2026) ; la CISI fait tous les travaux sans séparation (H4) ; accès attribués à la création des comptes (H1) → mode `EQUIPE_REDUITE` et profil composé « Agent CISI » (RG-50, PROPOSÉE, Q86) |
| Q9 | Mention « (R) » | **CONFIRMÉ** le 02/12/2026 : matière recomposée en session de rattrapage, portée sur les listes de résultats, relevés et profil académique (RG-23b) |
| H3 | Saisie des décisions du jury | **CONFIRMÉ** : cellule informatique (CISI) |
| H5 | Validation d'une annulation de reçu | « Autre responsable : CISI / B-ITS » (02/12/2026) : qui saisit, qui valide — à préciser |
| H6 | Approbation du président du jury | **CONFIRMÉ** le 02/12/2026 : la signature suffit ; éléments de délibération signés archivés sur la session (RG-10) |
| A1 | Génération des matricules | Par la cellule informatique (RG-34) |
| A2 | Blocage / déblocage des matricules | RG-43 PROPOSÉE ; cas et effets à préciser (Q65) |
| A3 | Étudiants insolvables qui reviennent | Historique des paiements sur toutes les années, arriérés reportés (RG-42 PROPOSÉE, Q66) |
| A4 | Paiements par niveau et globaux | Statistiques des paiements et tableau de bord du Doyen (F-47) |
| A5 | Listes par ordre croissant de mérite | Ordre croissant ou décroissant au choix à l'édition (RG-17) |
| Q22 | Barème des lettres | **Reçu** le 08/12/2026 : grille de notation et d'appréciation (cotes A+ à F, points 0 à 4, mentions bilingues) ; RG-27. Reste à confirmer la limite de l'échec (7 ou 8 sur 20) et l'usage de cette grille à l'Université d'Ebolowa (Q22-bis) |
| Q23 | Tranches statistiques | **CONFIRMÉ** : tranches de 2 points (notes), tranches de crédits 0-15 … 60 |
| Q24 | Moratoire, seuil de publication | **CONFIRMÉ** le 06/12/2026 : autorisation écrite et signée du Doyen, avec une période de règlement ; 25 000 FCFA (S1), 50 000 FCFA (S2) ; publication quand les droits annuels sont soldés |
| Q25 | Crédits | Moyenne d'UE pondérée par les crédits des matières ; crédits UE = somme |
| Q26 | TD sans présences | **CONFIRMÉ** le 06/12/2026 : matières sans séances de TD, note de TD notée directement sur 20 (`CC_SEUL`) |
| Q27 | Traitements sanctionnés | **Sans objet** (06/12/2026) : option de SYGETU jamais utilisée ; non reprise |
| Q28 | Doctorat | Doctorat **ouvert** à la FSEG (4 doctorants en 2025-2026) ; gestion dans l'application en attente des consignes de l'université : cycle DOC paramétrable, désactivé |
| Q29 | Filières et spécialités | Codes de SYGETU ; tronc commun L1-L2 : **SEG** (et non SEGA) ; liste officielle des départements et spécialités par cycle annoncée (Q80) |
| Q30 | Mode de préinscription | **CONFIRMÉ** : en ligne sur le site de l'université ; la FSEG reprend à la main les données du dossier physique et produit le matricule à la main ; la fiche est téléchargeable en fichier numérique (08/12/2026) → fichier repris et lu par l'application (version 1.0), puis réception par l'API de l'université quand ce sera possible (Q84) |
| Q31 | Format du matricule | **CONFIRMÉ** : `AAEMNNNNX`, EM = Economics Management, X = niveau d'entrée (A L1, B L2, D L3, C M1, E M2) (RG-34) |
| Q32 | Pièces, frais | Reçu bancaire de **11 000 FCFA** de frais de préinscription (compte du Rectorat, CCA Bank Ebolowa), distinct des D.U |
| Q33 | Ancien système de préinscription | Remplacé pour la FSEG ; import conservé pour la reprise |
| Q34 | Libellés du double contrôle | Comme RG-31 |

| Q35–Q44, Q49 | Processus actuel de préinscription | **Répondu** le 06/12/2026 : enrôlement sur des sites par la scolarité et des volontaires ; contrôle par le bureau des inscriptions puis la CISI ; une seule vague, dates fixées par le Recteur ; ~290 L1, 6 L2, 20 L3, 21 M1 cette année (en cours) ; pièces fondamentales / complémentaires ; Master et transferts en commission ; réinscription sans préinscription ; remis au candidat : reçu, fiche de préinscription, fiche de visite médicale ; identité corrigée sur pièce légale sous contrôle du chef CISI (RG-33 à RG-35) |
| Q45–Q48 | Reçu bancaire de préinscription | **CONFIRMÉ** : 11 000 FCFA (6 000 de préinscription + 5 000 de frais médicaux), toute agence CCA Bank ; reçu vérifié manuellement par le service financier de la FSEG et certifié ; relevés de la banque sur demande (RG-37, RG-37b, RG-52) |
| Q50–Q52 | Portail en ligne, validation, documents | Portail : celui de l'université (Q30) ; validation par le chef du bureau des inscriptions, transferts et statistiques (Q51) ; fiche de préinscription |
| Q53 | TPE (travaux personnels) | **CONFIRMÉ** le 06/12/2026 : non utilisés ; 70 % examen + 30 % TD ; poids TPE = 0 |
| Q54 | Répartition des UE par semestre | Les maquettes fournies listent 60 crédits par formation sans semestre : à préciser |
| Q55 | Écart TDV3412 (L3 MSO) | UE à 5 crédits, matières à 3 + 4 = 7 : à corriger par la FSEG |
| Q56 | Matricule | **CONFIRMÉ** : EM = Economics Management ; lettre du niveau d'entrée A, B, D, C, E (L1, L2, L3, M1, M2) |
| Q57 | Codes | COF4421 est à la fois code d'UE et de matière (M1 CCA) : à confirmer |
| Q58 | Matière commune à plusieurs spécialités | Mêmes crédits et même pondération partout (vrai dans les maquettes 2025-2026) ; le modèle accepte des valeurs différentes, car chaque matière est rattachée à l'UE d'une formation |
| Q59 | Langue des documents | Relevés et attestations bilingues ; PV, listes et fiches de délibération dans la langue choisie à l'édition, français par défaut : à valider par type de document |
| Q60 | Intitulés anglais | Qui fournit l'intitulé anglais des UE, matières, filières et spécialités (maquette officielle bilingue ?) ; à défaut, intitulé français affiché |
| Q61 | Langue des étudiants anglophones | Faut-il enregistrer la langue de l'étudiant à la préinscription, pour éditer ses relevés dans sa langue ? Provisoire : non |
| Q62 | Affectation des enseignants | Qui affecte (scolarité, chef de département) et qui valide (Doyen) ; plusieurs enseignants par matière (CM, TD, groupes) ; l'enseignant saisit-il ses notes de TD (Q13) ? Provisoire : GS propose, RF valide ; un responsable par matière |
| Q64 | Commission de contrôle | Les listes anonymats-noms et anonymats-notes sont vérifiées sur papier par une commission désignée par le Doyen ; la commission a-t-elle besoin d'un accès en lecture ? Provisoire : non |
| Q65 | Blocage d'un matricule | Dans quels cas, avec quels effets, qui décide ? (RG-43) |
| Q66 | Arriérés | Un étudiant avec arriéré peut-il se réinscrire, composer, obtenir ses documents ? (RG-42) |
| Q67 | Imputation d'un paiement tardif | Choix de l'année par l'agent à l'enregistrement du reçu (RG-42) |
| Q70 | Autorité d'attribution du matricule | **Répondu** (06/12/2026) : la FSEG attribue le matricule (cellule informatique, après validation par le chef du bureau des inscriptions) |
| Q19-bis | PV des matières dues | PV du niveau d'inscription, partie « Matières dues » (RG-23), PROVISOIRE |
| Q72 | Moyenne pondérée sur 4 (MGP) et cotes | Décision du 03/12/2026 **levée** le 08/12/2026 : la grille de notation s'applique ; cotes et mentions sur les PV, cotes, points, MGP et mention sur le relevé (RG-27) |
| Q73 | Listes des admis | Émises par le jury de synthèse (en-tête du jury, président du jury) pour le passage et pour la diplomation ? Provisoire : oui |
| Q74 | Liste additive après régularisation | Un étudiant aux résultats retenus qui paie après la liste initiale figure-t-il sur une liste additive ? Provisoire : oui |
| Q75 | Double authentification | Exiger un code à usage unique (application d'authentification sur téléphone, fonctionne sans Internet) pour les profils RE, RF et ADM ? Provisoire : proposée, désactivable par paramètre |
| Q76 | Données personnelles | Durées de conservation des pièces de préinscription, du journal et des sauvegardes ; formalités éventuelles auprès de l'autorité de protection des données (loi n° 2024/017) ; à fixer par le service juridique de l'Université |
| Q77 | Préinscription hors ligne | **Sans objet** depuis la réponse à Q30 (préinscription en ligne sur le site de l'université) : F-72 et RG-48 retirés du périmètre |
| Q79 | Liste des admis L1 et L2 | Modèle différent de celui du niveau 3, à fournir (C22) |
| Q80 | Départements et spécialités | Liste par cycle annoncée par la FSEG (C03, C04) |
| Q82 | Compteur du matricule | Un compteur par année et par lettre de niveau (déduit des exemples) ; lettre du Doctorat |
| Q84 | API de la plateforme de préinscription de l'université | Existence, documentation, mode d'accès, champs et fréquence ; contact avec les services informatiques de l'université |
| Q85 | Signatures du PV récapitulatif du cycle | Gardées « Membres du jury », « Vice-Doyen » et cachet jusqu'à réponse |
| Q86 | Séparation en équipe réduite | Mode `EQUIPE_REDUITE` proposé : un seul contrôle bloquant (en-têtes et notes d'une même épreuve par deux personnes) ; à valider |
| Q87 | Frais médicaux | **CONFIRMÉ** le 08/12/2026 : nouveau = 11 000 FCFA à la préinscription (dont 5 000 de frais médicaux) ; ancien = 3 000 FCFA avec le quitus de son compte ; **conditions pour composer** : 25 000 + 11 000 (nouveau) ou 25 000 + 3 000 (ancien), sinon moratoire (RG-08, RG-52) |
| Q88 | Certificat de scolarité | Condition de délivrance : inscription de l'année autorisée à composer au semestre 1 (première tranche et frais de l'année payés, ou moratoire) ? Signataire : le Doyen ? Provisoire : oui aux deux (RG-54) |
| Q89 | Relevé de notes | Délivré seulement après paiement complet des droits universitaires de l'année, y compris en impression en masse par niveau ? Que porter tant que la moyenne annuelle et la décision du jury (Q7) ne sont pas produites ? Provisoire : solde complet exigé ; relevé sans moyenne annuelle ni décision, avec les crédits acquis sur l'année (RG-55) |
| Q78 | Lecture automatique | Retenir la lecture automatique (dossiers des candidats, en-têtes, fiches de report) ? Adopter la fiche de report pré-imprimée (G11) ? Confirmer le modèle de cahier d'examen utilisé (pour délimiter les zones de lecture des en-têtes) ? Acquérir un scanner à chargeur ? Fournir un lot de documents d'une session passée pour le pilote ? |
| Q63 | Traduction automatique | Saisie de l'en-tête et des intitulés dans une seule langue, traduction proposée automatiquement et relue : à valider ; liste des lignes d'en-tête officielles à fournir |

Les questions Q22 à Q34 viennent du rapport d'audit et de visite CENADI/DEL/FSEG/RAT/2026-01 (visite du 27/11/2026) ; Q35 à Q52 du questionnaire complémentaire CENADI/DEL/FSEG/QV/2026-02. Les réponses au questionnaire de validation QV/2026-01 sont arrivées le 02/12/2026 (Mme NDJENG, chef du bureau des inscriptions, transferts et statistiques, et M. OBOUGOU ATANGANA, CISI) ; toutes les questions encore ouvertes sont regroupées dans le questionnaire consolidé CENADI/DEL/FSEG/QC/2026-01, seul document de questions à jour.

## Documentation de conception

Le dossier de conception vit dans `docs/conception/` et **évolue avec le code** (voir `GUIDE-DEVELOPPEMENT.md`, « Documentation vivante »). Le fichier `docs/conception/journal-des-modifications.md` retrace chaque évolution ; `docs/conception/generes/` est reconstruit par `pnpm docs:generer`.
