### Matrice de compatibilité des profils (mode STRICTE)

Cette matrice indique si une même personne peut cumuler deux profils. Elle protège l'intégrité des notes.

**Légende** : ✔ compatible ; ✖ incompatible ; △ compatible sous condition (voir tableau suivant).

| Profil | ADM | GS | OSE | OSN | RE | SJ | ENS | RF |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| ADM | — | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ |
| GS | ✖ | — | ✔ | ✔ | △ | △ | ✔ | △ |
| OSE | ✖ | ✔ | — | ✖ | ✖ | △ | ✖ | ✔ |
| OSN | ✖ | ✔ | ✖ | — | ✖ | ✖ | ✖ | ✔ |
| RE | ✖ | △ | ✖ | ✖ | — | △ | △ | ✔ |
| SJ | ✖ | △ | △ | ✖ | △ | — | ✔ | ✔ |
| ENS | ✖ | ✔ | ✖ | ✖ | △ | ✔ | — | ✔ |
| RF | ✖ | △ | ✔ | ✔ | ✔ | ✔ | ✔ | — |

**Justification des incompatibilités et des conditions**

| Cumul | Statut | Justification | Condition ou mesure compensatoire |
| --- | --- | --- | --- |
| ADM + tout profil métier | ✖ | L'administrateur crée les comptes et attribue les droits : cumulé à un profil métier, il pourrait s'octroyer l'accès aux notes | Dérogation temporaire possible au déploiement, approuvée par le responsable de la faculté et journalisée |
| OSE + OSN | ✖ | La même personne connaîtrait la correspondance anonymat-étudiant et saisirait les notes : l'anonymat ne protégerait plus rien | Aucune ; deux agents distincts sont indispensables (le serveur le vérifie aussi épreuve par épreuve) |
| OSE + RE, OSN + RE | ✖ | La même personne saisirait puis contrôlerait, lèverait l'anonymat et publierait | Aucune |
| OSN + SJ | ✖ | La personne qui saisit les notes enregistrerait aussi les décisions qui les modifient | Aucune |
| OSE + SJ | △ | L'opérateur des en-têtes ne saisit aucune note : il peut tenir le secrétariat du jury dans une petite équipe | Les décisions saisies sont conformes aux éléments de délibération signés, joints à la session |
| OSE + ENS, OSN + ENS | ✖ | Un enseignant saisirait des données d'examen, y compris celles de sa matière | Aucune |
| GS + RE | △ | Cumul acceptable dans une petite équipe | Paiements et notes journalisés séparément ; contrôle périodique du journal par le responsable de la faculté |
| GS + SJ | △ | Le gestionnaire de scolarité peut assurer le secrétariat du jury | Le PV définitif est signé par le président du jury |
| RE + SJ | △ | Le responsable des examens peut tenir le secrétariat du jury | Décisions contre-signées par le président du jury avant le verrouillage |
| RE + ENS | △ | Le responsable des examens est souvent un enseignant | Il ne valide ni ne traite les requêtes de ses propres matières |
| GS + RF | △ | La scolarité saisit ce que le responsable de la faculté valide (paiements annulés F-13, moratoires F-61, identité de l'établissement F-57, affectations F-67, corrections d'identité F-65, campagne F-66, blocages F-69) | Il ne valide jamais ce qu'il a lui-même saisi (règle des quatre yeux, contrôlée par le serveur) |

L'application refuse techniquement un cumul incompatible (✖) et signale tout cumul sous condition (△) à l'administrateur et au responsable de la faculté.

**Équipe réduite (retour de la FSEG du 06/12/2026)** : la cellule informatique effectue tous les travaux, sans séparation entre ses agents (H4), et trouve les profils lourds pour un travail rapide (H7). La matrice ci-dessus reste celle du mode `STRICTE`. Pour la FSEG, le mode **`EQUIPE_REDUITE`** est proposé (RG-50) :

- un profil composé « Agent CISI » (GS, OSE, OSN, RE, SJ) s'attribue en une fois, à la création du compte (H1) ;
- les cumuls ✖ sont permis, journalisés et signalés au responsable de la faculté ;
- deux contrôles restent bloquants : sur une même épreuve, la personne qui a saisi les en-têtes (anonymat ↔ matricule) ne saisit pas les notes ; et personne ne valide ce qu'il a lui-même saisi (règle des quatre yeux, ci-dessous) ;
- le double pointage par la commission de contrôle désignée par le Doyen, extérieure à la cellule, reste obligatoire avant la levée de l'anonymat ; il est enregistré par une autre personne que l'auteur de la saisie pointée (associations : ni auteur d'un en-tête ni de la fin de saisie, et lecteur des associations F-20 L ; notes : personne n'ayant saisi aucune note de l'épreuve) ;
- chaque PV et chaque fiche de contrôle porte « saisi par / contrôlé par » ; le tableau de bord du Doyen liste les épreuves saisies et contrôlées par la même personne.

L'administrateur système garde une dérogation temporaire, approuvée par le responsable de la faculté et journalisée, s'il cumule un profil métier (cas du chef de la cellule).

**Mise en œuvre (I1-04)** : la matrice, les conditions, le mode de séparation, le profil composé et la liste des profils à valider sont lus dans `docs/habilitations.yaml` (`incompatibilites`, `sous_condition`, `separation`, `validation_affectation`) ; aucun code ne cite un profil. À chaque attribution (`POST /utilisateurs/{id}/affectations` ou création du compte) : profil inconnu refusé ; cumul ✖ refusé en mode `STRICTE` (409 `PROFILS_INCOMPATIBLES`, avec un message propre à la paire quand le catalogue en prévoit un, par exemple OSE + OSN), permis et journalisé (`CUMUL_SIGNALE`) en mode `EQUIPE_REDUITE` ; cumul △ accepté seulement avec un motif de dérogation, journalisé ; les cumuls internes au profil composé en sont dispensés. Les affectations en attente de validation, avec dérogation ou en cumul ✖ sont listées pour le responsable de la faculté (`GET /affectations-profils`). La dérogation temporaire de l'administrateur cumulant un profil métier est refusée en mode `STRICTE` ; en mode `EQUIPE_REDUITE`, tout cumul ✖ impliquant un profil de `separation.approbation_rf` (ADM) exige un motif et l'affectation reste sans effet (`validation_requise`) tant que le responsable de la faculté ne l'a pas validée (`POST /affectations-profils/{id}/valider`, qui ne valide jamais un profil attribué à lui-même). Quel que soit le mode, nul ne s'attribue un profil, par la route comme par le classeur de paramétrage (409 `PROPRE_COMPTE`, `bloquant_toujours : attribution_a_soi_meme`). Le périmètre propre à une affectation (champ `perimetre`) n'est appliqué par aucun service : il est refusé (422) jusqu'à ce que la FSEG en fixe les dimensions.

**Règle des quatre yeux (18/12/2026)** : en mode `EQUIPE_REDUITE`, avec le profil composé « Agent CISI » ou un cumul GS + RE ou GS + RF, un même compte détient le droit d'exécuter (E) et celui de valider (V) une fonction : il pourrait créer puis valider lui-même. Quel que soit le mode, **personne ne valide ce qu'il a lui-même saisi**. Les fonctions concernées sont listées dans `docs/habilitations.yaml` (clé `quatre_yeux`, contrôlée au démarrage : fonction connue, accordant un droit V) ; le serveur refuse l'opération V à l'auteur de ce qu'elle vise par 422 `REGLE_METIER`, clé `erreurs.validation.memeAuteur` (paramètre `fonction`) ; aucun code ne cite un profil. L'auteur retenu pour chaque route :

| Route (droit) | Auteur(s) refusé(s) | Source |
| --- | --- | --- |
| `POST /annees/{id}/valider` (F-01 V) | celui qui a créé l'année | journal (`ANNEE_CREEE`) |
| `POST /jeux-regles/{id}/valider` (F-05 V) | créateur, auteurs des modifications, celui qui a soumis | `creeParId`, `soumisParId`, journal (`JEU_REGLES_MODIFIE`) |
| `POST /etudiants/{id}/valider-secours` (F-08 bis V) | celui qui a fait la saisie de secours | journal (`ETUDIANT_SECOURS_SAISI`) |
| `POST /paiements/{id}/valider-annulation`, `…/refuser-annulation` (F-13 V) | celui qui a demandé l'annulation | `annuleParId` (message propre `erreurs.paiement.memeAuteur`) |
| `POST /matieres/{id}/notes-td/valider` (F-18 V) | l'auteur de l'une des notes validées (version courante de chaque ligne) | `note_td.auteurId` |
| `POST /matieres/{id}/notes-td/{inscriptionId}/corriger` (F-18 V) | l'auteur de la version courante de la note corrigée | `note_td.auteurId` |
| `POST /copies/{id}/annuler`, `…/rattacher` (F-20 V) | celui qui a saisi l'en-tête | `copie.creeParId` |
| `POST /epreuves/{id}/pointage-notes`, `POST /sessions/{id}/controler` (F-25 V) | l'auteur d'une note de l'épreuve ou de sa fin de saisie | `note_examen.auteurId`, `epreuve.notesTermineesParId` |
| `POST /affectations-profils/{id}/valider` (F-53 V) | celui qui a attribué le profil (en plus du bénéficiaire, déjà refusé) | journal (`PROFIL_ATTRIBUE`) |
| `POST /etablissement/versions/{id}/valider` (F-57 V) | créateur, auteurs des modifications, celui qui a soumis | `creeParId`, journal (`ETABLISSEMENT_BROUILLON_MODIFIE`, `ETABLISSEMENT_SOUMIS`) |
| `POST /inscriptions/{id}/programme/valider` (F-58 V) | l'auteur d'une ligne (génération, dette) ou d'un retrait ou d'une dispense | `ligne_programme.creeParId`, journal (`PROGRAMME_LIGNE_RETIREE`, `PROGRAMME_LIGNE_DISPENSEE`) |
| `POST /acquis/{id}/valider`, `…/annuler` (F-59 V) | celui qui a saisi l'acquis historique | `acquis.creeParId` |
| `POST /moratoires/{id}/valider`, `…/refuser`, `…/annuler` (F-61 V) | celui qui a saisi le moratoire | `moratoire.saisiParId` |
| `POST /affectations/valider` (F-67 V, validation ou refus) | celui qui a proposé l'affectation | `affectation_enseignement.creeParId` |
| `POST /demandes-correction/{id}/appliquer`, `…/traiter`, `…/refuser` (droit de traitement de l'objet, RG-57) | le demandeur ; l'auteur de la donnée corrigée : en-tête (`copie.creeParId`), note d'examen ou de TD (auteur de la version courante) | `demande_correction.demandeParId`, `copie.creeParId`, `note_examen.auteurId`, `note_td.auteurId` |

Les demandes de correction appliquent la règle pour tous leurs objets, quelle que soit la liste `quatre_yeux` (le droit de traitement de la maquette, F-03 E, et de l'établissement, F-57 E, n'est pas un droit V). Quand l'objet ne garde pas son auteur, le journal d'audit (chaîné, en ajout seul) le donne : aucune colonne n'est ajoutée. Ne sont pas soumises à la règle, faute d'objet saisi par quelqu'un : `POST /annees/{id}/cloturer` (F-01 V, l'année se clôt quand toutes ses sessions sont verrouillées), `POST /sessions/{id}/rattrapage` (F-32 V, session créée par le calcul) ; ni les retours en arrière qui imposent une nouvelle validation par un autre : `POST /inscriptions/{id}/programme/rouvrir` (F-58 V), `POST /sessions/{id}/renvoyer-saisie` (F-25 V). Un acquis calculé (origine `CALCUL`) n'a pas d'auteur au sens de la règle. Les fonctions F-36, F-38, F-40, F-62, F-65, F-66, F-68 et F-69 ont un droit V sans route de validation à ce jour : elles seront ajoutées à la liste avec leur route.

**Dérogation du Doyen (DA-64, 23/12/2026)** : en `EQUIPE_REDUITE`, le paramètre `separation.approbation_rf` vaut `TOUS` : tout cumul incompatible, y compris entre les rôles choisis de l'Agent CISI, met les profils attribués de la paire en attente (`affectation_role.validation_requise`) ; ils n'ont aucun effet (connexion, garde des droits) tant que le Doyen (RF, F-53 V) ne les a pas validés par `POST /affectations-profils/{id}/valider` avec un motif obligatoire (`motif_validation`), ou refusés par `POST /affectations-profils/{id}/refuser` avec un motif (`actif = false`, journal `PROFIL_REFUSE`). Un profil déjà détenu garde son effet. Une liste de profils (`[ADM]`) limite la validation aux cumuls qui en comprennent un. Les rôles de l'Agent CISI se choisissent un par un (`AffectationDemande.profils`, au moins un) ; sans choix (paramétrage par fichier), tous sont attribués. Règle des quatre yeux : ni le titulaire ni l'auteur de l'attribution ne valident ou ne refusent.
