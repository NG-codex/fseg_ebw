# Exigences fonctionnelles

## Convention rédactionnelle des exigences

Chaque exigence fonctionnelle porte un identifiant **F-xx** stable (les numéros ne sont jamais réattribués : une fonction abandonnée reste listée avec la mention « non utilisée »), un libellé à l'infinitif, une description, les profils concernés avec leur droit, une priorité et la version de livraison. chaque fonction porte un identifiant (F-xx), chaque règle de gestion un identifiant (RG-xx). Priorité : M (indispensable), S (souhaitable), C (complémentaire). Dans la colonne des profils, la lettre entre parenthèses est le droit du profil : **E** = exécute (crée, saisit, importe, modifie ou lance l'édition) ; **V** = valide (approuve ce qu'un autre profil a préparé, l'opération n'a d'effet qu'après) ; **L** = lecture seule (consulte, imprime, exporte). La lettre **R** n'est pas un droit : dans la matrice RACI de la note de cadrage, elle signifie « réalise », et « (R) » sur une note désigne une matière recomposée en session de rattrapage. Colonne « Phase » : phase de réalisation où la fonction devient disponible (1 : mise en service pour la session normale du semestre 1 ; 2 : clôture du semestre 1 ; 3 : application complète) ; « Ultérieure » : évolution après la phase 3 ; une fonction livrée en deux temps porte les deux phases. Les questions encore ouvertes sont classées par échéance à l’annexe A.

Les fonctions sont regroupées par module. La colonne « Acteurs » donne les profils qui exécutent (E) ou valident (V) ; les droits de lecture figurent dans la matrice rôle × fonction (chapitre 7). Les fonctions F-10 (calcul de l'âge) et F-54 (journalisation) sont automatiques.

<!-- inclure: synthese-exigences -->

## Exigences fonctionnelles du module M1 — Administration, sécurité et journal

| ID | Fonction | Description et contrôles | Acteurs | Prio. | Phase |
| --- | --- | --- | --- | --- | --- |
| F-52 | Gérer les comptes | Création, modification, activation, désactivation (réactivable), suppression, réinitialisation de mot de passe, déblocage ; un compte nominatif par personne. Un compte jamais utilisé est effacé ; un compte qui a déjà servi est marqué supprimé, sans retour possible, son nom restant dans le journal (RG-46) | ADM (E) | M | 1 |
| F-53 | Gérer les rôles | Attribution des profils et, si nécessaire, restriction par niveau ou filière | ADM (E), RF (V) | M | 1 |
| F-55 | Consulter le journal | Recherche par utilisateur, période, étudiant ou matière | — | M | 1 |
| F-56 | Sauvegarder et restaurer | Sauvegarde automatique quotidienne, sauvegarde manuelle avant chaque délibération, procédure de restauration | ADM (E) | M | 1 |

| ID | Fonction | Description et contrôles | Acteurs | Prio. | Phase |
| --- | --- | --- | --- | --- | --- |
| F-10 | Calculer l’âge | Âge calculé automatiquement à partir de la date de naissance, à une date de référence paramétrable | Système | M | 3 |
| F-54 | Journaliser les opérations | Trace de toute création, modification, suppression, import, délibération et publication : auteur, date, ancienne et nouvelle valeur | Système | M | 1 |

## Exigences fonctionnelles du module M2 — Paramétrage académique et référentiels

### Paramétrage académique

| ID | Fonction | Description et contrôles | Acteurs | Prio. | Phase |
| --- | --- | --- | --- | --- | --- |
| F-01 | Gérer les années académiques | Créer, ouvrir et clôturer une année ; une seule année ouverte à la fois pour la saisie ; une année clôturée est consultable mais non modifiable | GS (E), RF (V) | M | 1 |
| F-02 | Gérer la structure des formations | Créer cycles, niveaux, filières et spécialisations ; rattacher chaque niveau à un cycle | GS (E) | M | 1 |
| F-03 | Gérer les UE et matières | Créer les UE et leurs matières par formation et semestre : code unique, intitulé (français, anglais), crédits de chaque matière, pondération examen / TD / TPE, mode de TD ; contrôle des 60 crédits annuels | GS (E) | M | 1 |
| F-04 | Dupliquer une maquette | Reprendre la maquette d'une année sur l'année suivante, puis l'ajuster | GS (E) | S | 3 |
| F-05 | Paramétrer les règles d'évaluation | Barèmes de TD, arrondi, seuils de validation et de DU, statuts, délibération, tranches statistiques ; toute modification est historisée et ne s'applique qu'aux calculs suivants | GS (E), RE (V) | M | 1 |
| F-06 | Importer la maquette depuis Excel | Charger UE et matières depuis un modèle Excel fourni, avec rapport d'erreurs | GS (E) | S | 1 |
| F-57 | Paramétrer l'identité de l'établissement | Paramétrer l'identité de l'établissement : noms, sigles, en-tête des documents (colonne française, logo, colonne anglaise), signataires par type de document ; versions datées, validées par le responsable de la faculté ; une demande de correction du responsable de la faculté (F-77) renvoie en brouillon une version soumise | GS (E), RF (V) | M | 1 |
| F-68 | Relire et corriger les traductions (glossaire) | Relire et corriger les traductions anglaises proposées automatiquement (en-tête, intitulés) ; une correction sert partout | GS (E), RF (V) | S | Ultérieure |
| F-71 | Paramétrer par modèle Excel | Générer un classeur Excel de paramétrage (vide ou pré-rempli avec le paramétrage de l'année) couvrant établissement, signataires, année, cycles, niveaux, filières, spécialités, formations, UE, matières, règles, enseignants, affectations, salles, campagne de préinscription et comptes ; le faire remplir hors de l'application ; le recharger : analyse feuille par feuille (créations, modifications, désactivations, erreurs) sans rien écrire, puis application en une seule fois, avec les mêmes contrôles et les mêmes validations qu'à l'écran | GS (E), ADM (E, comptes seulement), RE (L), RF (L) | M | 1 |

### Référentiels

| ID | Fonction | Description et contrôles | Acteurs | Prio. | Phase |
| --- | --- | --- | --- | --- | --- |
| F-49 | Gérer les enseignants | Nom, grade, département, contact ; affectation aux matières | GS (E) | M | 1 |
| F-50 | Gérer les salles | Nom, capacité ; affectation aux épreuves | GS (E) | C | 3 |
| F-51 | Effectifs par enseignant | Nombre d'étudiants par enseignant et par matière | GS (E) | C | 2 |
| F-67 | Affecter les enseignants aux matières | Affecter les enseignants aux matières de l'année (responsable, co-intervenants, chargés de TD) ; validation par le responsable de la faculté ; nom du responsable sur les PV et sur la liste des notes de TD | GS (E), RF (V) | M | 1 |

## Exigences fonctionnelles du module M3 — Préinscription et dossier étudiant

| ID | Fonction | Description et contrôles | Acteurs | Prio. | Phase |
| --- | --- | --- | --- | --- | --- |
| F-63 | Saisir et contrôler les dossiers de préinscription | Reprendre le dossier **candidature par candidature**, à partir du **fichier numérique de la fiche de préinscription du candidat, téléchargé depuis le site de préinscription** (la faculté ne dispose pas d'un fichier complet des préinscrits), ou du code QR de sa fiche papier lu à la douchette ; le conserver dans le dossier et en proposer les informations (texte du fichier ou lecture automatique), vérifiées et confirmées par l'agent ; saisie manuelle toujours possible ; reprise du registre Excel en cours ; **à terme, recevoir les préinscrits directement de la plateforme de l'université par son API** (Q84). Puis contrôler chaque dossier : pièces fondamentales et complémentaires, bordereau de 11 000 FCFA (numéro unique, certification du service financier), détection des doublons ; saisie manuelle d'un dossier en secours ; dossiers de Master et de transfert soumis à la commission désignée par le Doyen | GS (E) | M | 3 |
| F-64 | Valider un dossier et attribuer le matricule | Valider le dossier (chef du bureau des inscriptions, transferts et statistiques) ; l'application calcule alors le matricule `AAEMNNNNX`, lettre du niveau d'entrée, qui n'est plus produit à la main (une seule fois, jamais modifié) ; impression de la fiche de préinscription ; liste des étudiants préinscrits avec leur état d'inscription (édition E-28) | GS (E) | M | 3 |
| F-65 | Corriger l'identité d'un étudiant | Corriger l'identité d'un étudiant par une demande motivée, sur présentation d'une pièce légale (carte nationale d'identité, acte de naissance), sous le contrôle du chef de la cellule informatique et validée par le responsable de la faculté ; historique conservé | GS (E), RF (V) | M | 2 |
| F-69 | Bloquer ou débloquer un matricule | Bloquer ou débloquer un matricule, avec motif et référence de la décision, validé par le responsable de la faculté (cas et effets à confirmer, Q65) | GS (E), RF (V) | S | Ultérieure |
| F-66 | Gérer la campagne de préinscription | Ouvrir une campagne de préinscription : dates, niveaux ouverts, pièces exigées, modèle de matricule | GS (E), RF (V) | M | 3 |
| F-07 | Importer les étudiants (reprise des données) | Reprendre les étudiants de SYGETU par import Excel ou CSV contrôlé (aperçu, rejets motivés), avec le statut de l'inscription (nouveau, redoublant, passage conditionnel) ; reprendre aussi les droits impayés d'années antérieures (arriérés) ; en exploitation normale, la fiche étudiant naît de la préinscription (F-64) | GS (E) | M | 1 |
| F-08 | Mettre à jour les étudiants | Mettre à jour les informations non identitaires d'une fiche (contacts, photo) ; les champs d'identité ne changent que par une correction validée (F-65) | GS (E) | M | 1 |
| F-08bis | Saisir un étudiant manquant (secours) | Créer en urgence une fiche étudiant absente (hors préinscription), confirmée ensuite par le responsable des examens | GS (E), RE (V) | S | 1.0 |
| F-09 | Rechercher et consulter un étudiant | Recherche par matricule, nom ou prénom ; fiche en lecture seule avec inscriptions, paiements, notes et résultats | — | M | 1 |

## Exigences fonctionnelles du module M4 — Inscriptions, paiements et parcours

### Inscriptions et paiements

| ID | Fonction | Description et contrôles | Acteurs | Prio. | Phase |
| --- | --- | --- | --- | --- | --- |
| F-11 | Inscrire un étudiant pour l'année | Inscrire l'étudiant pour l'année dans une formation (niveau, filière, spécialité), avec son statut (nouveau, redoublant, passage avec matières dues) ; une seule inscription par étudiant et par année ; matricule bloqué refusé | GS (E) | M | 1 |
| F-12 | Enregistrer un reçu de paiement | Saisir la nature (droits universitaires ou frais médicaux), la tranche, le montant, la date de paiement, le n° de reçu et la banque à partir du reçu présenté ; n° de reçu unique par banque ; montant strictement positif | GS (E) | M | 1 (fichier) ; 3 |
| F-13 | Corriger ou annuler un paiement | Correction ou annulation motivée, historisée avec l'auteur et la date ; aucune suppression physique | GS (E), RF (V) | M | 3 |
| F-14 | Consulter la situation financière | Par étudiant : droits universitaires (total payé, reste à payer, statut d'autorisation par semestre) et **statut des frais médicaux de l'année** (payés avec la préinscription, payés à l'inscription avec le n° de reçu, ou non payés) ; listes des étudiants dont les frais médicaux ne sont pas payés | — | M | 3 |
| F-15 | Produire les listes d'autorisation à composer | Liste par niveau et filière des étudiants autorisés, et liste des non autorisés avec le motif (droits universitaires insuffisants, préinscription ou frais médicaux non payés), selon RG-08, RG-09 et RG-52 | GS (E) | M | 1 |
| F-61 | Enregistrer un moratoire accordé par le Doyen | Enregistrer un moratoire accordé par le Doyen (référence, échéance, semestres) : l'étudiant compose, ses résultats restent retenus jusqu'au paiement | GS (E), RF (V) | M | 1 |
| F-62 | Suivre et lever les résultats retenus | Suivre les résultats retenus pour défaut de paiement et les lever au paiement ou sur décision | RF (V) | M | 2 |

### Parcours, acquis, redoublants et dettes (Q16 à Q21)

| ID | Fonction | Description et contrôles | Acteurs | Prio. | Phase |
| --- | --- | --- | --- | --- | --- |
| F-58 | Gérer le programme d'une inscription (reprises, dettes, dispenses) | Établir le programme de chaque inscription : matières de l'année, matières reprises (redoublants), matières dues d'un niveau inférieur, dispenses ; validé avant la composition | GS (E), RE (V) | M | 2 |
| F-59 | Reprendre les acquis antérieurs (historique) | Reprendre les acquis antérieurs (matières et UE déjà validées avant la mise en service) et, sur le même fichier recopié du PV, les matières dues d'un passage conditionnel, validés PV par PV par le responsable des examens | GS (E), RE (V) | M | 2 |
| F-60 | Consulter le parcours et les acquis d'un étudiant | Consulter le parcours d'un étudiant : acquis, matières à reprendre, années | — | M | 2 |

## Exigences fonctionnelles du module M5 — Notes de travaux dirigés

| ID | Fonction | Description et contrôles | Acteurs | Prio. | Phase |
| --- | --- | --- | --- | --- | --- |
| F-16 | Saisir les notes de TD | Saisir dans l'application les notes de TD (présence et participation /8, contrôle continu /12, ou contrôle continu seul /20) ; saisie par la cellule informatique (réponse Q13) ; correction par nouvelle version motivée | OSE (E), ENS (E) | M | 1 |
| F-17 | Importer les notes de TD depuis Excel | Produire pour chaque matière le fichier Excel de notes de TD pré-rempli (modèle proposé par la FSEG : matricule, noms, niveau, spécialité, matière, PP/8, CC/12, TD/20) et l'importer, avec contrôles et rapport d'erreurs (RG-51) | OSE (E) | C | 1 |
| F-18 | Valider les notes de TD | Le responsable des examens valide les notes d'une matière ; après validation, toute modification est tracée et motivée | RE (V) | M | 1 |
| F-19 | Imprimer les notes de TD | Liste par matière, imprimée à la fin de chaque saisie (RG-53), pour vérification et signature de l'enseignant ; fiche de notation vide à remplir à la main avant la saisie (OSE, ENS pour ses matières) | OSE (E) | M | 1 |

## Exigences fonctionnelles du module M6 — Examens : en-têtes, notes et anonymat

| ID | Fonction | Description et contrôles | Acteurs | Prio. | Phase |
| --- | --- | --- | --- | --- | --- |
| F-20 | Saisir les en-têtes de copies (anonymat + matricule) | Saisir l'en-tête détaché de chaque copie : numéro d'anonymat tamponné au composteur et matricule ; le nom s'affiche pour contrôle ; non-autorisés et matricules inconnus enregistrés et signalés (RG-39) | OSE (E), RE (V) | M | 1 |
| F-21 | Générer les anonymats (non utilisé : anonymats au composteur, Q14) | Non utilisée : les anonymats sont tamponnés au composteur (réponse Q14) ; conservée désactivée | RE (E) | C | Désactivée |
| F-22 | Imprimer les listes anonymats-noms (contrôle) | Imprimer, à la fin de la saisie des en-têtes de chaque épreuve (RG-53), la liste confidentielle anonymat + matricule + nom, vérifiée par la commission de contrôle | OSE (E), RE (E) | M | 1 |
| F-23 | Saisir les notes d'examen | Saisir les notes d'examen par numéro d'anonymat, depuis les fiches de report, sans jamais voir l'identité (opérateur des notes) | OSN (E) | M | 1 |
| F-24 | Imprimer les listes de notes par anonymat | Liste anonymat + note de l'épreuve, imprimée à la fin de chaque saisie des notes (RG-53), pour contrôle contre la fiche de report et les copies | OSN (E) | M | 1 |
| F-25 | Vérifier et corriger | Comparaison des listes d'anonymats et de notes ; signalement des anonymats sans note et des notes sans anonymat ; correction motivée et tracée | OSE (E), OSN (E), RE (V) | M | 1 |
| F-26 | Lever l'anonymat | Après validation des notes d'une matière, rapprochement automatique anonymat → étudiant | RE (E) | M | 1 |

## Exigences fonctionnelles du module M7 — Résultats, délibération et requêtes

### Calcul et résultats SN

| ID | Fonction | Description et contrôles | Acteurs | Prio. | Phase |
| --- | --- | --- | --- | --- | --- |
| F-27 | Calculer les notes finales | Application de RG-01 à RG-05 ; détermination du statut de chaque étudiant par matière | RE (E) | M | 1 |
| F-28 | Contrôler la complétude | Blocage du calcul tant qu'une note de TD ou d'examen manque sans statut justificatif ; liste des manques | RE (E) | M | 1 |
| F-29 | Imprimer les résultats par matière | Édition PDF par matière : matricule, nom, note de TD, note d'examen, note finale, statut | RE (E) | M | 1 |
| F-30 | Résultats par UE et semestre | Agrégation des matières en UE et en semestre selon les règles de capitalisation et de compensation (à confirmer, RG-12) | — | M | 2 |
| F-31 | Admis au rattrapage | Liste par matière des étudiants devant composer en session de rattrapage, selon RG-11 | — | M | 2 |

### Rattrapage et délibération

| ID | Fonction | Description et contrôles | Acteurs | Prio. | Phase |
| --- | --- | --- | --- | --- | --- |
| F-32 | Conduire la session de rattrapage | Mêmes fonctions que la session normale (F-20 à F-29), limitées aux étudiants concernés | OSE (E), OSN (E), RE (V) | M | 2 |
| F-33 | Préparer la délibération (PV provisoire) | Édition du PV provisoire (notes calculées, sans aucune décision) et des tableaux d'aide au jury : répartition des notes proches du seuil (par exemple entre 9 et 9,99), taux de réussite, liste des cas limites | RE (E) | M | 2 |
| F-34 | Enregistrer les décisions collectives du jury | Saisir les bornes arrêtées par le jury, matière par matière, après la session de rattrapage (« [8 - 10[ ramener à 10 ») ; aperçu de l'effet ; éléments de délibération signés joints | SJ (E) | M | 2 |
| F-35 | Enregistrer les décisions individuelles du jury (désactivé : bornes seules, Q8) | Désactivée : le jury délibère par bornes collectives seulement (réponse Q8) ; réactivable par paramètre | SJ (E) | C | Désactivée |
| F-36 | Produire le PV définitif et verrouiller | Édition du PV définitif portant la mention des décisions et la date du jury, pour signature ; verrouillage des notes ; la réouverture relève de F-78 | RE (V) | M | 2 |
| F-78 | Rouvrir une session verrouillée | Réouverture en deux étapes (quatre yeux) : le responsable des examens la demande avec un motif, le responsable de la faculté rouvre ou refuse avec un motif, jamais sur sa propre demande ; la session revient à « Délibérée » (rattrapage) ou à « Calculée » (session normale, sans délibération) ; les acquis de la session sont annulés, jamais supprimés ; refusée dans une année clôturée | RE (E), RF (V) | M | 2 |

### Requêtes et publication

| ID | Fonction | Description et contrôles | Acteurs | Prio. | Phase |
| --- | --- | --- | --- | --- | --- |
| F-37 | Enregistrer une requête | Saisie de la réclamation d'un étudiant : matière, session, motif, date, pièce jointe éventuelle ; délai de dépôt paramétrable | GS (E) | M | 2 |
| F-38 | Traiter une requête | Décision (fondée, non fondée), nouvelle note le cas échéant, recalcul automatique des résultats concernés, historique conservé | RE (V) | M | 2 |
| F-39 | Suivre les requêtes | Liste des requêtes par statut (reçue, en cours, traitée) et par matière | — | S | 2 |
| F-40 | Publier les résultats | Marquage officiel d'une session comme publiée ; édition des listes d'affichage ; date de publication enregistrée | RE (E), RF (V) | M | 2 |

## Exigences fonctionnelles du module M8 — Éditions, statistiques et pilotage

### Éditions

| ID | Fonction | Description et contrôles | Acteurs | Prio. | Phase |
| --- | --- | --- | --- | --- | --- |
| F-41 | Éditer les PV | PV par UE, PV récapitulatif, PV de synthèse semestrielle et PV de synthèse générale (semestre 1 + semestre 2), avec statistiques en pied de document | RE (E) | M | 1 (PV des notes) ; 2 |
| F-42 | Éditer les documents étudiant | Reçu de la faculté pour un paiement enregistré, certificat de scolarité (RG-54), relevé de notes d'un étudiant ou de tout un niveau, après solde des droits universitaires (RG-55), et profil académique (récapitulatif du parcours) ; aperçu à l'écran avant impression | GS (E) | M | 1 (reçu, certificat, relevé) ; 2 |
| F-43 | Éditer les listes | Étudiants par niveau et filière, admis, redoublants par niveau et par matière, matières, paiements, classement par ordre de mérite, grille des modules | GS (E), RE (E) | M | 1 (autorisés, contrôle) ; 2 |
| F-44 | Produire en PDF et Excel | Tout document affichable à l'écran, imprimable en PDF et, pour les listes, exportable en Excel ; aucune édition ne dépend d'un intervenant extérieur | GS (E), OSE (E), OSN (E), RE (E), SJ (E) | M | 1 |

### Statistiques

| ID | Fonction | Description et contrôles | Acteurs | Prio. | Phase |
| --- | --- | --- | --- | --- | --- |
| F-45 | Statistiques des effectifs | Répartition des inscrits par niveau, filière, genre, région, âge et nationalité | GS (E) | M | 2 |
| F-46 | Statistiques des résultats | Nombre d'admis et taux de réussite par matière, UE, niveau, filière, genre, région, âge et nationalité | GS (E), RE (E) | M | 2 |
| F-47 | Statistiques des paiements (par niveau et globales, arriérés) | Paiements par niveau et globaux (attendu, payé, reste), arriérés des années antérieures, tableau de bord du Doyen | GS (E) | M | 2 |
| F-48 | Exporter les statistiques | Export Excel et PDF des tableaux | GS (E), RE (E) | M | 2 |
| F-70 | Consulter le tableau de bord de pilotage de la faculté | Page d'accueil du Doyen : sur un seul écran, toutes les statistiques de l'année (préinscription, effectifs, paiements et arriérés, avancement des examens, résultats et crédits validés, jury et diplômés, requêtes, enseignements, évolution sur cinq ans), avec la comparaison à l'année précédente ; agrégats seulement, sans nom ni matricule ; synthèse imprimable | RF (L) | M | 3 |

## Exigences fonctionnelles du module M9 — Lecture automatique (phase 3)

Ces fonctions s'ajoutent aux autres sans en remplacer aucune ; elles sont réalisées en phase 3 (F-72 est suspendue). En particulier, la lecture automatique (F-73 à F-75) est un mode supplémentaire des écrans de saisie, désactivé par défaut : la saisie manuelle, ses contrôles et le double contrôle de la commission restent inchangés et toujours disponibles, et l'application fonctionne entièrement sans elle.

| ID | Fonction | Description | Profils | Prio. | Version |
| --- | --- | --- | --- | --- | --- |
| F-72 | Préinscrire hors ligne et synchroniser (suspendue) | Sur un site éloigné sans réseau, saisir des dossiers de préinscription sur un portable de la faculté enrôlé (application web progressive, données chiffrées), remettre un récépissé provisoire avec un numéro de dépôt (pas de matricule) et un rendez-vous de retrait, puis téléverser les dossiers au retour sur le réseau local ; le serveur refait tous les contrôles et signale les conflits (doublon, reçu déjà utilisé) ; après validation, il génère les fiches de préinscription avec matricule et une liste de remise, que l'agent emporte et remet aux candidats au rendez-vous, contre signature | GS (E), RF (L) ; ADM enrôle et révoque les portables | S | Suspendue |
| F-73 | Lire automatiquement la fiche de préinscription et le dossier numérique d'un candidat | Lire le texte du fichier PDF de la fiche de préinscription téléchargé depuis le site de l'université (sans reconnaissance de caractères), ou son code QR à la douchette sur la fiche papier, et proposer l'identité, le diplôme, la formation demandée et le numéro de dossier de l'université ; l'agent vérifie chaque valeur à côté du document et confirme ; le fichier reste dans le dossier. Évolution ultérieure : reconnaître aussi les autres pièces (diplôme, acte de naissance) | GS (E) | M | 3 |
| F-74 | Lire automatiquement les en-têtes de copies | Lire, sur les en-têtes des cahiers d'examen tels qu'ils sont (cahiers achetés, non redessinables), le numéro d'anonymat tamponné au composteur et le matricule écrit à la main, en le comparant aux seuls matricules des inscrits de l'épreuve (nom écrit comme second indice, trois candidats proposés en cas de doute) ; vérification et confirmation par l'opérateur des en-têtes | OSE (E), RE (L) | S | 3 |
| F-75 | Lire automatiquement les fiches de report des notes | Lire les notes écrites à la main sur la fiche de report pré-imprimée par l'application (numéros d'anonymat imprimés, cases, code QR) ; vérification et confirmation par l'opérateur des notes ; le pointage par la commission reste obligatoire | OSN (E), RE (L) | S | 3 |

## Exigences d'édition

Toutes les éditions sont affichées à l'écran, imprimables en PDF et, pour les listes, exportables en Excel. Leur mise en page reproduit les modèles fournis par la FSEG (01/12/2026, relevé et profil académique du 06/12/2026) et les décisions de la faculté du 07 et du 08/12/2026 ; seul le modèle de la liste des admis de L1 et L2 reste attendu (Q79). La colonne Phase indique quand chaque édition est disponible.

| N° | Édition | Contenu principal | Filtres | Format | Phase |
| --- | --- | --- | --- | --- | --- |
| E-01 | Liste des étudiants | Matricule, noms et prénoms, sexe, date de naissance, filière | Année, niveau, filière | PDF, Excel | 1 |
| E-02 | Liste des paiements | Matricule, nom, tranches, montants, dates, n° de reçu, banque, totaux | Année, niveau, filière, période, banque | PDF, Excel | 3 |
| E-03 | Liste des étudiants autorisés à composer | Étudiants remplissant RG-08 ou RG-09, ou sous moratoire ; liste complémentaire des non autorisés | Semestre, niveau, filière | PDF, Excel | 1 |
| E-04 | Notes de TD par matière | En-tête : UE, matière, enseignant responsable et chargé de TD ; matricule, nom, présence et participation, CC, total ; signature de l'enseignant | Matière | PDF | 1 |
| E-05 | Liste anonymats-noms | Anonymat, matricule, nom (confidentielle), pour la commission de contrôle | Matière, session | PDF | 1 |
| E-06 | Liste anonymats-notes | Anonymat, note d'examen, pour la commission de contrôle | Matière, session | PDF | 1 |
| E-07 | PV des notes d'une matière | Un PV par matière de l'UE : matricule, nom, anonymat, notes d'examen et de TD, note finale, crédits, décision, mention (R), répartition par tranches ; format portrait ; sans zone de signature ni de date | Matière (ou UE : un PV par matière), session | PDF, Excel | 1 |
| E-08 | Liste des admis au rattrapage | Étudiants par matière | Semestre, niveau, filière | PDF, Excel | 2 |
| E-09 | PV par UE | Regroupé dans le PV semestriel de synthèse (décision du 10/12/2026). Résultats des étudiants dans les matières de l'UE, résultat de l'UE, statistiques | UE, session | PDF | 2 |
| E-10 | PV récapitulatif (PV par formation) | Ensemble des UE d'un niveau et d'une filière, résultat par étudiant (moyenne de chaque UE, moyenne du semestre, crédits acquis, décision et mention du moteur), effectif et nombre de semestres validés ; refusé tant qu'il est incomplet (RG-63) | Formation (niveau, filière, spécialité), session | PDF, Excel | 1 (décision de l'utilisateur du 23/12/2026) |
| E-11 | PV semestriel de synthèse | Résultats définitifs du semestre après rattrapage et délibération : notes par matière, crédits acquis par UE, moyenne du semestre, total et pourcentage des crédits du semestre ; pas de décision ; signé par les membres du jury seuls | Semestre, niveau, filière | PDF, Excel | 2 |
| E-12 | PV annuel de synthèse | Les deux semestres : moyenne, crédits et pourcentage par semestre, moyenne et crédits annuels, mention ; c'est ce PV qui porte la décision de fin d'année ; signé par les membres du jury seuls | Année, niveau, filière | PDF, Excel | 3 |
| E-13 | Listes du jury de synthèse | Admis d'un niveau (passage) ou diplômés d'un cycle, par ordre de mérite : matricule, nom, pourcentage de crédits capitalisés, moyenne sur 20, mention ; en-tête du jury (date du jury, date de la session) ; liste initiale, additive après requêtes ou régularisation, rectificative (RG-44) | Année, niveau ou cycle, spécialité | PDF, Excel | 3 |
| E-14 | Liste des redoublants et des étudiants avec matières dues | Étudiants et matières à reprendre | Niveau, matière | PDF, Excel | 2 |
| E-15 | Classement par ordre de mérite | Rang, matricule, nom, moyenne ; ex aequo au même rang, par ordre alphabétique ; ordre croissant ou décroissant | Niveau, filière, session | PDF, Excel | 2 |
| E-16 | Relevé de notes | Délivré après paiement complet des droits universitaires de l'année (RG-55), pour un étudiant ou pour tout un niveau en une fois ; notes par matière et UE, crédits, moyenne, décision ; pour chaque matière, la session où la note a été obtenue (N normale, R rattrapage) et sa date (mois et année) ; bilingue (Q59) ; griffes du chef du service des diplômes (en haut à gauche) et du directeur des affaires académiques (en haut à droite) ; en bas, la seule signature du Doyen | Étudiant, année | PDF | 2 |
| E-30 | Reçu de paiement | Reçu de la faculté pour un reçu bancaire enregistré : étudiant, formation, nature, tranche, banque, n° du reçu, date et montant, droits payés sur l'année et reste à payer, enregistrement et certification ; signature de la scolarité | Paiement | PDF | 1 |
| E-31 | Certificat de scolarité | Atteste l'inscription régulière de l'étudiant dans sa formation pour l'année ; délivré dès que l'étudiant est autorisé à composer au semestre 1 (RG-54) ; signé par le Doyen | Inscription | PDF | 1 |
| E-17 | Profil académique | Récapitulatif du parcours de l'étudiant sur toutes ses années ; matières **regroupées par UE (module)**, pour une lecture plus facile (demande A1 du 06/12/2026) ; pour chaque matière : moyenne, crédits, session (N ou R), année | Étudiant | PDF | 2 |
| E-18 | Liste des matières | Code, intitulé, UE, crédits, enseignant | Niveau, filière, semestre | PDF, Excel | 1 |
| E-19 | Grille des modules | Maquette complète d'un niveau : UE, matières, crédits | Niveau, filière | PDF | 2 |
| E-20 | Tableaux statistiques | Effectifs, admis, taux de réussite par genre, région, âge, nationalité ; paiements par niveau et globaux, arriérés | Année, niveau, filière, session | PDF, Excel | 2 |
| E-21 | Fiche de préinscription | Identité, formation choisie, pièces, matricule attribué | Dossier | PDF | 3 |
| E-22 | Liste des dossiers de préinscription | Dossiers par statut (soumis, incomplet, validé, rejeté) | Campagne, statut | PDF, Excel | 3 |
| E-23 | Fiche de délibération par matière | Tranches de 2 points, effectifs, pourcentages cumulés | Matière, session | PDF | 2 |
| E-24 | Statistiques annuelles des crédits | Tranches de crédits (0 à 60), effectifs | Niveau, année | PDF | 3 |
| E-25 | Liste des résultats retenus (interne) | Étudiants dont les résultats sont retenus, motif, montant dû | Session | PDF, Excel | 2 |
| E-26 | En-têtes non rattachés (interne) | Anonymats saisis avec un matricule inconnu, consultés lors des requêtes, jamais publiés | Épreuve | PDF | 1 |
| E-27 | Répartition des enseignements | Matières, responsables, chargés de TD, volumes horaires (évolution ultérieure) | Niveau, département | PDF, Excel | Ultérieure |
| E-29 | PV récapitulatif du cycle | Pour chaque étudiant de dernière année : moyenne, crédits et année d'obtention de chaque année du cycle, total des crédits, moyenne et mention du cycle, décision | Cycle, spécialité, promotion | PDF, Excel | 3 |
| E-30 | Synthèse de pilotage (interne) | Tableau de bord du Doyen imprimé : agrégats de l'année, comparaison à l'année précédente, sans donnée nominative | Année, cycle, niveau, spécialité | PDF, Excel | 3 |
| E-28 | Liste des étudiants préinscrits | Matricule, noms et prénoms, sexe, date de naissance, niveau et spécialité, date de validation, état d'inscription ; totaux par niveau et spécialité | Campagne, niveau, spécialité, sexe, état d'inscription | PDF, Excel | 3 |

Les documents officiels sont imprimés en noir sur blanc. Ils portent l'en-tête paramétré (colonne française, logo de l'université au centre et celui de la faculté en dessous, colonne anglaise, ligne de coordonnées ; modèle des documents de préinscription de la FSEG du 08/12/2026), la date d'édition, le pied de page paramétré (lignes communes, mention propre au type de document, pagination, référence) et les zones de signature paramétrées par type de document : le PV des notes d'une matière ne porte ni signature ni date ; les PV semestriel et annuel portent la seule zone « Les membres du jury » ; le PV du cycle porte « Les membres du jury » et « Le Vice-Doyen chargé de la scolarité », avec le cachet ; les listes du jury portent « Les membres du jury » et « Le Président du jury » ; le relevé de notes porte en haut les griffes du chef du service des diplômes (à gauche) et du directeur des affaires académiques (à droite), et en bas la seule signature du Doyen. Les PV découlent les uns des autres (notes des matières → semestre → année → cycle) et leur cartouche s'adapte au niveau. Chaque document porte sa référence et la mention « DOCUMENT PROVISOIRE » ou « DOCUMENT DÉFINITIF », y compris en Excel. Un document définitif édité est archivé avec sa référence et son empreinte, ne change plus, et peut être vérifié par sa référence.
