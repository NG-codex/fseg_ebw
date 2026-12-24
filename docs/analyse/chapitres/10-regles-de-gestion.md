# Règles de gestion

Les règles de gestion disent ce que la faculté applique, en langage métier. Chacune garde le même numéro dans le dossier de conception, qui précise comment l'application la met en œuvre (paramètres, contrôles, cas limites, exemples de test). Le statut indique si la règle est **confirmée** par la FSEG, **proposée** par le CENADI et à valider, **à confirmer** sur un point précis, **bloquée** en attendant une réponse, ou **suspendue**.

## Comprendre le calcul

<!-- inclure: comprendre-calcul -->

## Organisation académique et paramétrage

| N° | Règle | Phase | Statut |
| --- | --- | --- | --- |
| RG-32 | Une formation se définit par l'année, le cycle, le niveau, la filière et, à partir de la Licence 3, la spécialité. La Licence 1 et la Licence 2 forment un tronc commun, de code SEG. Le Doctorat existe dans l'organisation mais n'est géré qu'après les consignes de l'université. | 1 | Confirmée ; liste officielle des spécialités et consignes sur le Doctorat attendues (Q80, Q28) |
| RG-40 | Chaque matière a un enseignant responsable pour l'année, et éventuellement des co-intervenants et des chargés de TD. Un remplacement en cours d'année clôt l'affectation précédente sans l'effacer. L'affectation est proposée par la scolarité et validée par le responsable de la faculté. | 1 | Proposée (Q62) |
| RG-41 | Les textes que la faculté paramètre (en-tête des documents, intitulés) se saisissent dans une seule langue ; leur traduction s'affiche aussitôt et peut être corrigée. | Ultérieure | Proposée, évolution ultérieure (Q63) |
| RG-45 | Le paramétrage d'une année peut se faire par un classeur Excel rempli puis rechargé : les mêmes contrôles qu'à l'écran s'appliquent ; une seule erreur empêche tout le chargement ; rien n'est supprimé par fichier. | 1 | Proposée |

## Préinscription, matricule et identité

| N° | Règle | Phase | Statut |
| --- | --- | --- | --- |
| RG-33 | Le candidat se préinscrit en ligne sur le site de l'université ; la plateforme ne transmet pas de données à la faculté, mais la fiche de préinscription de chaque candidat est **téléchargeable en fichier numérique** depuis le site. Dans un premier temps, l'application reprend ce fichier : elle le conserve dans le dossier et en lit les informations directement dans son texte, sans reconnaissance de caractères ; sur la fiche papier, le code QR peut aussi être lu à la douchette. L'agent vérifie et confirme (saisie manuelle toujours possible). Le numéro de dossier de l'université (UEB-AAAA-NNNNNN) est conservé : une même candidature ne peut pas être reprise deux fois. La reprise se fait **candidature par candidature** : la faculté ne dispose pas d'un fichier complet des préinscrits. Un module de connexion à l'interface de programmation (API) de la plateforme est préparé : dès que l'université en donne l'accès, les données des candidats de la FSEG sont reçues directement, sans fichier. Sans toutes ses pièces fondamentales, un dossier est mis de côté ; il peut être validé s'il ne manque que des pièces complémentaires. Les dossiers de Master et de transfert passent par une commission désignée par le Doyen. Un ancien étudiant se réinscrit sans préinscription. Aucun dossier n'est supprimé. | 3 | Confirmée (06 et 08/12/2026) ; API de l'université à obtenir (Q84) |
| RG-34 | Le chef du bureau des inscriptions valide le dossier ; l'application calcule alors le matricule, aujourd'hui produit à la main : deux chiffres de l'année d'entrée, « EM », un numéro sur quatre chiffres, la lettre du niveau d'entrée (A pour L1, B pour L2, D pour L3, C pour M1, E pour M2). Un matricule n'est jamais modifié ni réattribué. | 3 | Confirmée ; numérotation par niveau et lettre du Doctorat à confirmer (Q82) |
| RG-35 | Une erreur d'identité se corrige dans le fichier tant qu'il n'est pas importé ; ensuite, sur présentation d'une pièce légale, sous le contrôle du chef de la cellule informatique, avec validation et historique. Le matricule ne se corrige pas. | 1 | Confirmée |
| RG-36 | Deux dossiers ou étudiants de mêmes nom, prénoms et date de naissance sont signalés comme doublon possible : il faut confirmer qu'il s'agit de deux personnes différentes. | 3 | Confirmée |
| RG-37 | Le bordereau de préinscription (11 000 FCFA, toute agence CCA Bank : 6 000 de préinscription et 5 000 de frais médicaux) est distinct des droits universitaires ; un bordereau ne sert qu'une fois. | 3 | Confirmée |
| RG-37b | Le service financier de la FSEG vérifie manuellement chaque reçu présenté par l'étudiant et le certifie (signature du responsable et cachet) ; la banque transmet ses relevés de versements quand la faculté le demande. L'application enregistre la certification, refuse un numéro de reçu déjà utilisé, signale les reçus non encore certifiés et permet de rapprocher les reçus enregistrés d'un relevé obtenu de la banque. | 3 | Confirmée (06/12/2026) |
| RG-52 | Les frais médicaux sont dus chaque année. Le nouvel étudiant ne paie que 11 000 FCFA à la préinscription, dont 6 000 de frais de préinscription et 5 000 de frais médicaux. L'ancien étudiant (redoublant, admis au niveau supérieur, réinscrit) paie 3 000 FCFA de frais médicaux à son inscription, avec le quitus qu'il télécharge depuis son compte sur la plateforme de l'université ; son reçu est enregistré à part. Sans ces frais, l'étudiant n'est pas autorisé à composer, sauf moratoire (RG-08). La situation financière de chaque étudiant indique le statut de ses frais médicaux de l'année : payés avec la préinscription, payés à l'inscription (reçu) ou non payés. | 1 | Confirmée (08/12/2026) |
| RG-43 | La cellule informatique peut bloquer un étudiant sur décision motivée : il ne peut plus être inscrit ni recevoir de document ; ses notes sont conservées. | Ultérieure | Proposée (Q65) |
| RG-48 | Préinscription hors ligne sur des portables, pour les sites éloignés. | Suspendue | Suspendue : la préinscription se fait en ligne (Q30) |

## Inscription, paiements et autorisation à composer

| N° | Règle | Phase | Statut |
| --- | --- | --- | --- |
| RG-08 | Les droits universitaires (50 000 FCFA) se paient à la banque en une fois ou en deux tranches de 25 000 FCFA ; un reçu d'un autre montant est refusé ; chaque reçu ne sert qu'une fois. Pour composer au premier semestre, un **nouvel étudiant** doit avoir payé au moins 25 000 FCFA de droits universitaires **et** les 11 000 FCFA de préinscription ; un **ancien étudiant**, au moins 25 000 FCFA de droits universitaires **et** les 3 000 FCFA de frais médicaux. Sinon, il lui faut un moratoire. Un total de droits supérieur à ceux de l'année est signalé. | 1 | Confirmée (08/12/2026) |
| RG-09 | Pour composer au second semestre, l'étudiant doit avoir payé la totalité des droits universitaires, 50 000 FCFA, et ses frais de préinscription (nouveau) ou ses frais médicaux (ancien), ou avoir un moratoire. | 3 | Confirmée ; frais de préinscription ou médicaux au second semestre : déduit de la règle du premier |
| RG-24 | Les redoublants paient les mêmes droits, avec les mêmes seuils. | 1 | Confirmée |
| RG-29 | Le Doyen accorde un moratoire par une autorisation écrite et signée, qui fixe une période de règlement : l'étudiant compose, mais ses résultats ne sont pas publiés tant qu'il n'a pas payé. | 1 | Confirmée |
| RG-30 | Les résultats d'un étudiant qui n'a pas payé la totalité de ses droits sont calculés et délibérés comme les autres, figurent sur les PV du jury, mais ne sont ni affichés ni portés sur un relevé ; ils sont publiés dès que les droits sont payés. | 2 | Confirmée |
| RG-42 | Les paiements restent consultables sur toutes les années ; un solde impayé est reporté comme arriéré ; son paiement ultérieur libère les résultats de l'année concernée. L'arriéré est signalé, il ne bloque pas la réinscription. Les impayés antérieurs à l'application sont repris par import. | 3 | Proposée (Q66) |
| RG-54 | Le certificat de scolarité de l'année est délivré à un étudiant inscrit autorisé à composer au semestre 1 (première tranche et frais de l'année payés, ou moratoire) ; il est toujours définitif et signé par le Doyen. | 1 | Proposée (Q88) |
| RG-55 | Le relevé de notes de l'année n'est délivré qu'une fois les droits universitaires de l'année entièrement payés et les résultats non retenus ; il s'imprime pour un étudiant ou pour tout un niveau (une page par étudiant), et reste provisoire tant que les résultats ne sont pas publiés. | 1 | Proposée (Q89) |

## Parcours : redoublants, acquis et matières dues

| N° | Règle | Phase | Statut |
| --- | --- | --- | --- |
| RG-19 | Chaque inscription a son programme : les matières de la formation, moins celles déjà acquises pour un redoublant, plus les matières dues d'un niveau inférieur pour un étudiant admis avec dettes. Les listes, les épreuves et les PV partent de ce programme. | 2 | Confirmée (Q16 ; Q17 : dettes admises seulement de la L1 vers la L2) |
| RG-20 | Une matière validée l'est une fois pour toutes : sa note ne peut plus être modifiée, ni par une nouvelle note, ni par le rattrapage, ni par le jury. Le redoublant garde ses UE validées et les matières validées de ses UE non validées. | 2 | Confirmée |
| RG-21 | Le redoublant refait les TD de la matière qu'il reprend. | 2 | Confirmée |
| RG-22 | Un étudiant peut passer au niveau supérieur avec des matières dues, selon les critères du jury ; la limite par niveau n'est pas fixée : en attendant, le passage avec dettes est enregistré à la main ou par un fichier recopié du PV, puis validé. | 2 | Confirmée dans son principe ; limite à fournir (Q7, Q17-bis) |
| RG-23 | Une matière reprise figure dans les résultats de l'année en cours, sans mention particulière ; les PV de synthèse rappellent les matières validées les années précédentes. Une matière due d'un niveau inférieur figure sur le PV du niveau d'inscription, dans une partie séparée, hors des moyennes. | 2 | Confirmée pour les reprises ; à confirmer pour les dettes (Q19-bis) |
| RG-25 | Il n'y a pas de nombre maximal de redoublements. | 2 | Confirmée |
| RG-26 | À la clôture d'une session, chaque matière ou UE validée devient un acquis définitif. Les acquis antérieurs à l'application sont repris avec la référence de leur PV. | 2 | Confirmée |
| RG-47 | Un redoublant appartient au niveau où il est inscrit et figure dans ses listes et ses PV ; un étudiant en dette figure dans une section à part des PV de la matière due, sans compter dans les effectifs ni les statistiques de ce niveau. | 2 | Proposée |

## Évaluation et calcul des notes

| N° | Règle | Phase | Statut |
| --- | --- | --- | --- |
| RG-01 | La note de TD est la somme de la présence et participation (sur 8) et du contrôle continu (sur 12). Pour une matière sans séances de TD, la note de TD est attribuée directement sur 20. | 1 | Confirmée |
| RG-02 | La note finale d'une matière pondère la note d'examen et la note de TD selon la maquette (70 % et 30 %, ou 100 % examen). Les travaux personnels ne sont pas utilisés. | 1 | Confirmée |
| RG-03 | Une matière à 100 % examen n'a pas de note de TD : sa note finale est la note d'examen. | 1 | Confirmée |
| RG-04 | Les notes finales et les moyennes sont arrondies à deux décimales, au plus proche, seulement à la fin du calcul. | 1 | Confirmée |
| RG-05 | La validation se fait par UE. La moyenne d'une UE pondère les notes de ses matières par leurs crédits ; à 10 sur 20 ou plus, l'UE est validée et toutes ses matières sont acquises, même celles sous 10 (compensation). Sinon, seules les matières à 10 ou plus sont acquises. | 2 | Confirmée |
| RG-06 | Une matière est validée (V), non validée (NV, à rattraper) ou l'étudiant est absent : un absent n'a pas de note, et non zéro ; sa matière est à rattraper. | 1 | Confirmée ; absence au rattrapage à confirmer (Q4-bis) |
| RG-07 | Les notes d'examen se saisissent uniquement par numéro d'anonymat ; l'identité n'est révélée qu'après le contrôle des notes. Les notes de TD sont nominatives. | 1 | Confirmée |
| RG-18 | Un matricule, un reçu bancaire, un numéro d'anonymat dans une épreuve, une copie par étudiant et par épreuve : chacun est unique. | 1 | Confirmée |
| RG-27 | Toute note ou moyenne sur 20 reçoit une cote (A+ à F), des points (de 0 à 4) et une mention (Excellent, Très bien, Bien, Assez-bien, Passable, Insuffisant, Échec) selon la grille de notation et d'appréciation : par exemple 13 à 13,99 → B, 3 points, Assez-bien ; 10 à 10,99 → C, 2 points, Passable. La moyenne pondérée sur 4 d'un semestre ou d'une année est la moyenne des points de ses UE pondérée par leurs crédits. Le relevé de notes imprime les cotes, les points, la moyenne pondérée sur 4 et la mention ; les PV impriment la cote et la mention. | 1 | Confirmée (grille du 08/12/2026 ; modèle de PV avec cotes validé) ; échec en dessous de 7 sur 20, borne paramétrable |
| RG-51 | Les notes de TD d'une matière peuvent être remises sur un fichier Excel pré-rempli (modèle proposé par la FSEG) puis importées, avec les mêmes contrôles qu'à la saisie. | 1 | Proposée |

## Examens et contrôle des notes

| N° | Règle | Phase | Statut |
| --- | --- | --- | --- |
| RG-31 | Avant la levée de l'anonymat d'une épreuve, la commission de contrôle pointe la liste « anonymats – matricules – noms », puis la liste « anonymats – notes » contre la fiche de report signée de l'enseignant ; un écart se corrige avec un motif. Les numéros d'anonymat sont attribués par matière, par spécialité pour une matière commune ; ils sont tamponnés au composteur juste après l'épreuve, à l'insu des candidats, sans étiquettes. | 1 | Confirmée |
| RG-39 | Le numéro d'anonymat est saisi deux fois : avec le matricule, depuis l'en-tête de la copie, puis avec la note, depuis la copie corrigée ; les deux saisies se rapprochent par ce numéro. Une copie d'un étudiant non autorisé ou d'un matricule inconnu est enregistrée et signalée, jamais rejetée. | 1 | Confirmée |
| RG-53 | Toute saisie se termine par l'impression de sa liste : liste des notes de TD de la matière (signée par l'enseignant), liste anonymats – noms de l'épreuve (confidentielle, remise au responsable des examens et à la commission), liste anonymats – notes de l'épreuve (pointée contre la fiche de report). La saisie n'est close qu'une fois la liste imprimée ; une correction ultérieure rouvre la saisie et impose une nouvelle impression. | 1 | Confirmée (10/12/2026) |
| RG-50 | La personne qui a saisi les en-têtes d'une épreuve ne saisit pas les notes de cette épreuve. Les autres cumuls de tâches sont permis dans la cellule informatique, enregistrés et signalés au responsable de la faculté. Les rôles de l'Agent CISI se choisissent un par un ; un cumul incompatible reste sans effet jusqu'à la validation expresse et motivée du Doyen, qui peut aussi le refuser (23/12/2026). | 1 | Proposée (Q86) |
| RG-49 | La lecture automatique des documents (dossiers, en-têtes, fiches de report) s'ajoute à la saisie manuelle sans la remplacer ; tout ce qui est lu est vérifié par un agent avant d'être enregistré. | 3 | Proposée, phase 3 (Q78) |

### Grille de notation et d'appréciation

| Note /20 | Cote | Points | Mention |
| --- | --- | --- | --- |
| 18 – 20 | A+ | 4,00 | Excellent / Excellent |
| 16 – 17,99 | A | 3,80 | Très bien / Very good |
| 15 – 15,99 | A- | 3,70 | Bien / Good |
| 14 – 14,99 | B+ | 3,30 | Bien / Good |
| 13 – 13,99 | B | 3,00 | Assez-bien / Fairly good |
| 12 – 12,99 | B- | 2,70 | Assez-bien / Fairly good |
| 11 – 11,99 | C+ | 2,30 | Passable / Average |
| 10 – 10,99 | C | 2,00 | Passable / Average |
| 9 – 9,99 | C- | 1,70 | Insuffisant / Poor |
| 8 – 8,99 | D+ | 1,30 | Insuffisant / Poor |
| 7 – 7,99 | D | 1,00 | Insuffisant / Poor |
| 6 – 6,99 | E | 0,00 | Échec / Failed |
| 0 – 5,99 | F | 0,00 | Échec / Failed |

## Rattrapage, délibération et résultats

| N° | Règle | Phase | Statut |
| --- | --- | --- | --- |
| RG-10 | Le jury ne délibère qu'après la session de rattrapage de chaque semestre ; les résultats des sessions normales sont publiés sans délibération. | 2 | Confirmée |
| RG-11 | Tout étudiant qui n'a pas validé une matière d'une UE non validée la recompose au rattrapage ; la note de rattrapage remplace la note d'examen, la note de TD est conservée. | 2 | Confirmée ; cas d'une note de rattrapage plus basse à confirmer (Q6-bis) |
| RG-12 | Les règles de capitalisation, de compensation entre UE et de passage au niveau supérieur sont celles du texte en vigueur. | 2 | Bloquée : texte attendu (Q7) |
| RG-13 | Le jury délibère par bornes collectives : par exemple, toutes les notes d'examen d'une matière comprises entre 8 inclus et 10 exclu sont portées à 10, ou tous les étudiants d'une formation ayant entre 45 et 50 crédits dans l'année sont portés à 60 ; une décision sur la moyenne du semestre vise aussi une formation. La valeur calculée est conservée à côté de la valeur délibérée. | 2 | Confirmée |
| RG-28 | Le jury dispose, avant de délibérer, de la répartition des notes d'examen par tranches de 2 points pour chaque matière, et de la répartition des crédits annuels par tranches. | 2 | Confirmée |
| RG-14 | Une fois les résultats publiés, aucune note ne change sans réouverture motivée de la session. | 2 | Confirmée |
| RG-15 | Une requête fondée crée une nouvelle version de la note, avec la référence de la requête, et les résultats sont recalculés. | 2 | Confirmée |
| RG-16 | Le résultat de l'année réunit les deux semestres, après rattrapage et délibération ; c'est le PV annuel qui porte la décision. | 3 | Confirmée |
| RG-17 | Dans un classement par ordre de mérite, les ex aequo ont le même rang et sont listés par ordre alphabétique. | 2 | Confirmée |
| RG-23b | La mention « R » signale, sur les listes, les relevés et le profil académique, une note obtenue en session de rattrapage. | 2 | Confirmée |
| RG-38 | La liste des admis de Licence 3 récapitule les trois années : moyenne, crédits et année d'obtention de chacune, total des crédits sur 180 et moyenne générale. Les niveaux 1 et 2 ont un autre modèle. | 3 | Confirmée pour le niveau 3 ; modèle L1-L2 à fournir (Q79) |
| RG-44 | Les admis d'un niveau et les diplômés d'un cycle sont déclarés par un jury de synthèse, à sa propre date ; une liste signée ne change plus : un étudiant admis après une requête figure sur une liste additive, une erreur se corrige par une liste rectificative. | 3 | Proposée (Q73, Q74) |

## Comptes et utilisateurs

| N° | Règle | Phase | Statut |
| --- | --- | --- | --- |
| RG-46 | Un compte peut être désactivé puis réactivé, avec un motif. Un compte qui n'a jamais servi peut être supprimé ; un compte qui a servi n'est jamais effacé, parce que son nom figure dans le journal et sur des documents signés : il est seulement fermé. Personne ne peut désactiver ni supprimer son propre compte. | 1 | Proposée |
