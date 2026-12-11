# Étude de l'existant

## Démarche et sources

L'étude décrit la façon dont la faculté travaille aujourd'hui, sans juger ni proposer : la critique fait l'objet du chapitre 4 et les besoins du chapitre 5. Elle suit la démarche classique d'une étude préalable : organisation des services, circulation de l'information (processus), documents en usage, outil informatique et infrastructure, volumes.

L'analyse s'appuie sur huit sources, dans cet ordre chronologique :

| Source | Date | Ce qu'elle apporte |
| --- | --- | --- |
| Séance de travail FSEG – CENADI/DEL et expression des besoins (L01) | 10/11/2026 | Besoins exprimés par la faculté, périmètre initial (notes, examens, éditions) |
| Questionnaire de validation (L08) et réponses de la FSEG | 16/11/2026, réponses le 02/12/2026 | Règles de calcul, organisation des examens, délibération, profils |
| Visite et audit technique (L03, L04) | 27/11/2026, rapport le 01/12/2026 | Fonctionnement réel de SYGETU, circuit des anonymats, notes prises sur place, état du serveur |
| Pièces remises par la FSEG | 01/12/2026 | Maquettes 2025-2026, registre Excel de préinscription, modèles de PV, en-têtes des documents |
| État des lieux et référentiel (L07) | 02/12/2026 | Organisation académique (cycles, niveaux, filières, spécialités), documents en usage |
| Questionnaire consolidé (L09) | 02/12/2026 | Questions encore ouvertes, regroupées et numérotées (Q1 à Q78) |
| Réponses de la FSEG au questionnaire et à l'état des lieux ; relevé de notes, profil académique, modèle de fichier de TD | 06/12/2026 | Préinscription en ligne, matricule, paiements, organisation de la CISI, documents délivrés aux étudiants (annexe A bis) |
| Remarques de la FSEG sur les éditions | 07/12/2026 | En-tête, signatures, mentions du relevé |

Chaque règle de gestion indique son origine (réponse de la FSEG, note prise sur place, choix de conception) et son statut (confirmée, à confirmer, bloquée en attente d'une réponse). Une règle bloquée n'est jamais inventée : le calcul concerné renvoie l'anomalie « règle non définie ».

## Organisation des services concernés

| Service ou instance | Rôle dans la gestion académique aujourd'hui |
| --- | --- |
| Doyen | Consulte tout ; désigne la commission de contrôle et les commissions d'étude des dossiers (Master, transferts) ; accorde les moratoires par écrit ; signe le relevé de notes |
| Bureau des inscriptions, transferts et statistiques | Contrôle la conformité des dossiers de préinscription, valide le dossier avant l'attribution du matricule, tient le registre Excel, suit les paiements des droits universitaires et produit les statistiques |
| Cellule informatique et systèmes d'information (CISI) | Reprend à la main, dans le registre, les informations des dossiers physiques et produit le matricule à la main ; valide les opérations sensibles ; paramètre SYGETU ; saisit les notes de TD, les en-têtes de copies et les notes d'examen ; corrige les écarts ; lance les calculs ; saisit les décisions du jury ; édite les documents. Son personnel effectue tous ces travaux, sans répartition des tâches entre agents |
| Commission de contrôle | Enseignants et moniteurs désignés par le Doyen : vérifie sur papier les listes d'anonymats avant la levée de l'anonymat |
| Enseignants | Font passer les TD et le contrôle continu, corrigent les copies anonymes, reportent les notes sur une fiche signée |
| Jury | Délibère après la session de rattrapage, par matière, puis en fin d'année sur les crédits ; décide le passage et la diplomation |
| Service financier de la FSEG | Vérifie manuellement le reçu présenté par l'étudiant et le certifie (signature du responsable et cachet) |
| Rectorat, service des diplômes, direction des affaires académiques | Fixent les dates de préinscription, hébergent la plateforme de préinscription en ligne, visent les relevés de notes |
| Banques (CCA Bank et autres) | Encaissent les frais de préinscription, les frais médicaux et les droits universitaires, délivrent les reçus et transmettent leurs relevés de versements quand la faculté le demande |

## Processus actuels

Les processus sont décrits tels qu'ils ont été observés lors de la visite du 27/11/2026 et rapportés par la FSEG dans ses réponses des 02 et 06/12/2026.

### Vue d'ensemble d'une année académique

```mermaid
flowchart LR
  subgraph S1["Avant les examens"]
    direction TB
    A["Préinscription en ligne<br/>(site de l'université)"] --> B["Dossier physique au Décanat<br/>reprise et matricule à la main"]
    B --> C["Inscription manuelle<br/>droits payés à la banque"]
    C --> D["Liste des autorisés<br/>(fichier Excel)"]
    D --> E["TD et contrôle continu<br/>(plateforme séparée)"]
  end
  subgraph S2["Chaque semestre"]
    direction TB
    F["Session normale<br/>anonymats tamponnés après chaque épreuve"] --> G["Saisie dans SYGETU<br/>en-têtes puis notes"]
    G --> H["Contrôle par la commission<br/>levée de l'anonymat"]
    H --> I["Résultats publiés<br/>sans délibération"]
    I --> J["Rattrapage<br/>même chaîne"]
    J --> K["Délibération par matière<br/>PV semestriel"]
  end
  subgraph S3["Fin d'année"]
    direction TB
    L["PV annuel<br/>décision"] --> M["Statistiques des crédits<br/>décision du jury"]
    M --> N["Listes des admis<br/>relevés, profils"]
  end
  E --> F
  K --> L
```

### P-01 Préinscription et attribution du matricule

1. Le Recteur fixe les dates de la campagne ; il n'y a qu'une vague par année académique.
2. Le candidat remplit sa demande en ligne, sur le site officiel de l'université. Sur des sites d'enrôlement, les agents de la scolarité, aidés d'étudiants volontaires, accompagnent les candidats.
3. Le nouveau candidat paie à la banque (CCA Bank, compte « Rectorat et services communs », motif « PREINSCRIPTION » suivi de son nom) **11 000 FCFA, et rien d'autre** : 6 000 FCFA de préinscription et 5 000 FCFA de frais médicaux. Un ancien étudiant, qui a déjà un matricule, télécharge depuis son compte sur la plateforme le quitus des frais médicaux de 3 000 FCFA et les paie à la banque.
4. La plateforme produit un **fichier PDF de cinq pages** (D-04), que le candidat imprime : fiche de préinscription avec son numéro de dossier (UEB-2026-005940 par exemple) et un code QR, récépissé de dépôt, fiches du centre médico-social, quitus de paiement. Le dossier physique (fiche et pièces) est acheminé au Décanat. Le fichier reste **téléchargeable depuis le site de préinscription** ; mais la plateforme ne transmet aucune donnée structurée à la faculté, qui exploite le dossier papier.
5. Les dossiers papier sont contrôlés au Décanat. Le bureau des inscriptions vérifie leur conformité aux pièces demandées : si les pièces fondamentales sont présentes, le dossier avance et les pièces manquantes sont relevées pour être complétées plus tard ; sinon, le dossier est mis de côté.
6. Les dossiers de Master et de transfert sont étudiés par une commission désignée par le Doyen.
7. Le chef du bureau des inscriptions valide le dossier. La cellule informatique **reprend à la main**, dans le registre Excel, les informations du dossier physique, puis **produit le matricule à la main**, de la forme 26EM0001A : deux chiffres de l'année d'entrée, « EM » (Economics Management), un numéro sur quatre chiffres, et une lettre qui désigne le niveau d'entrée (A pour la L1, B pour la L2, D pour la L3, C pour le M1, E pour le M2).
8. Le candidat repart avec son reçu de paiement, un exemplaire de sa fiche de préinscription et la fiche de visite médicale du centre médico-social de l'université.
9. Le registre Excel des préinscrits (document D-01) est ainsi tenu à la main, dossier par dossier.

Un ancien étudiant qui se réinscrit ne repasse pas par la préinscription : il garde son matricule et paie ses droits universitaires.

### P-02 Inscription et paiement des droits universitaires

1. L'inscription de l'année est **manuelle et n'est pas annuelle** au sens d'un enregistrement : SYGETU ne connaît que la fiche de l'étudiant, sans son niveau ni son statut de l'année (nouveau, redoublant, avec matières dues).
2. L'étudiant paie les droits universitaires, 50 000 FCFA, à la banque, en une fois ou en deux tranches, et présente son reçu. Un ancien étudiant (redoublant ou passé au niveau supérieur) paie en plus, à son inscription, **3 000 FCFA de frais médicaux**, avec le quitus téléchargé depuis son compte sur la plateforme de l'université ; le nouvel étudiant les a déjà payés avec sa préinscription (5 000 FCFA).
3. Le service financier de la FSEG vérifie manuellement le reçu présenté par l'étudiant, puis le certifie (signature du responsable et cachet). En cas de doute, la faculté peut demander à la banque ses relevés de versements, que la banque transmet sur demande.
4. La scolarité reporte le paiement dans un fichier Excel (colonnes D.U, numéro de reçu, date).
5. La liste des étudiants autorisés à composer est établie à partir de ce fichier. Pour le premier semestre, un **nouvel étudiant** doit avoir payé au moins 25 000 FCFA de droits universitaires **et** les 11 000 FCFA de préinscription ; un **ancien étudiant**, au moins 25 000 FCFA de droits universitaires **et** les 3 000 FCFA de frais médicaux. À défaut, il lui faut un moratoire. Pour le second semestre, les droits universitaires doivent être payés en totalité (50 000 FCFA).
6. Le Doyen peut accorder un moratoire, par une autorisation écrite et signée qui fixe une période de règlement : l'étudiant compose, mais ses résultats ne sont affichés qu'une fois ses droits payés ; il figure sur la liste des « étudiants à ne pas afficher ».

### P-03 Paramétrage de l'année dans SYGETU

La cellule informatique saisit dans SYGETU (menu 001) les cycles, niveaux, spécialités, UE et matières, à partir des maquettes de formation remises par la faculté (document D-05) : pour chaque matière, le code, l'intitulé, les crédits et la pondération (examen, TD, travaux personnels). En 2025-2026, toutes les matières sont à 70 % examen et 30 % TD, ou à 100 % examen ; les travaux personnels ne sont pas utilisés.

### P-04 Travaux dirigés

Les notes de TD sont tenues sur une plateforme séparée : présence et participation sur 8, contrôle continu sur 12, soit une note sur 20. Pour une matière sans séances de TD, la note de TD est attribuée directement sur 20. La cellule informatique saisit ensuite ces notes dans SYGETU (écrans 409 et 411). La scolarité n'a jamais vu le format d'export de cette plateforme.

### P-05 Examens : anonymat, saisie et contrôle

```mermaid
flowchart TB
  A["Juste après l'épreuve, hors de la présence des candidats :<br/>anonymat tamponné au composteur sur l'en-tête et sur le cahier"] --> B["En-têtes détachés<br/>(anonymat + matricule + nom)"]
  A --> C["Copies anonymes<br/>remises à l'enseignant"]
  B --> D["CISI : saisie anonymat ↔ matricule<br/>(SYGETU, écran 401)"]
  C --> E["Enseignant : correction<br/>notes reportées sur une fiche signée"]
  E --> F["CISI : saisie des notes par anonymat<br/>(écran 402)"]
  D --> G["Commission : pointage de la liste<br/>anonymats – matricules – noms"]
  F --> H["Commission : pointage de la liste<br/>anonymats – notes contre la fiche de report"]
  G --> I["CISI : correction des écarts"]
  H --> I
  I --> J["Levée de l'anonymat<br/>calcul des notes finales (écran 406)"]
```

1. Les intervalles de numéros d'anonymat sont attribués par matière ; pour une matière commune à plusieurs spécialités, par spécialité. Un étudiant a un numéro différent dans chaque matière.
2. **Juste après l'épreuve**, une fois les copies ramassées et à l'insu des candidats, le numéro est tamponné au composteur sur l'en-tête détachable de la feuille et sur le cahier de composition ; l'en-tête est ensuite détaché. La faculté n'imprime pas ses copies et juge trop lourde l'impression d'étiquettes pour de grands effectifs.
3. Les en-têtes sont saisis dans SYGETU (écran 401) ; les copies anonymes sont corrigées par l'enseignant, qui reporte les notes sur une fiche signée ; la cellule saisit les notes par numéro d'anonymat (écran 402).
4. La commission de contrôle pointe sur papier la liste « anonymats – matricules – noms » (D-07), puis la liste « anonymats – notes » contre la fiche de report (D-08) ; la cellule corrige les écarts.
5. L'anonymat est levé, les notes finales sont calculées (écran 406).

### P-06 Résultats, rattrapage et délibération

1. Les résultats de la session normale sont publiés **sans délibération**, au premier comme au second semestre.
2. Tout étudiant qui n'a pas validé une matière la recompose en session de rattrapage ; la note de rattrapage remplace la note d'examen, la note de TD est conservée ; la même chaîne d'anonymat et de contrôle s'applique.
3. Après le rattrapage, le jury délibère **par matière**, sur la fiche de délibération (D-11) : il fixe des bornes collectives sur la note d'examen, par exemple « 08 ≤ x < 10 ⇒ ramener à 10/20 ». La cellule applique ces critères, puis les résultats sont réimprimés ; les éléments signés de la délibération sont conservés.
4. Le PV semestriel (D-12) récapitule les résultats du semestre.

### P-07 Fin d'année, passage et diplomation

1. Le PV annuel (D-14) rassemble les deux semestres et porte la décision de fin d'année.
2. Le jury s'appuie sur les statistiques annuelles des crédits (D-13) et peut relever les crédits d'une tranche, par exemple « [45 - 50[ ramener à 60 ».
3. Un étudiant peut passer au niveau supérieur avec des crédits à rattraper, selon les critères du jury ; le texte qui fixe ces règles n'a pas encore été fourni (Q7).
4. Une matière validée l'est définitivement ; le redoublant ne reprend que les matières non validées, et refait leurs TD.
5. En fin de Licence 3, la liste des admis (D-15) récapitule les trois années.

### P-08 Éditions et documents délivrés

Les PV, listes et relevés sont produits par SYGETU, mais leur mise en page est verrouillée par le prestataire de l'application : la faculté ne peut ni les modifier ni en créer de nouveaux. Le relevé de notes (D-16) porte les griffes du chef du service des diplômes et du directeur des affaires académiques, et la signature du Doyen. Le profil académique (D-17) récapitule tout le parcours de l'étudiant.

### P-09 Corrections d'identité

Avant l'import dans SYGETU, une erreur d'identité se corrige directement dans le fichier Excel. Ensuite, elle se corrige dans l'application (menu 004) lorsque l'étudiant la constate et présente une pièce légale (carte nationale d'identité, acte de naissance), sous le contrôle du chef de la cellule informatique ; aucun circuit de validation ni historique n'est tenu.

## Documents en usage

Chaque document a été étudié à partir d'un exemplaire réel remis par la faculté (photographies du 01/12/2026, relevé et profil académique du 06/12/2026). Ils sont reproduits ci-dessous ; **les noms, matricules, dates et lieux de naissance des étudiants, ainsi que les signatures manuscrites, ont été masqués**. Les nouveaux modèles proposés figurent dans le dossier de conception (Livre 6).

### Inventaire

| N° | Document | Émetteur | Destinataire | Fréquence | Support |
| --- | --- | --- | --- | --- | --- |
| D-01 | Registre des préinscrits | Bureau des inscriptions | Scolarité, CISI | Campagne annuelle | Excel |
| D-02 | Bordereau de préinscription (11 000 FCFA : 6 000 de préinscription et 5 000 de frais médicaux) | Banque | Candidat, dossier | Par candidat | Papier |
| D-03 | Reçu de droits universitaires ou de frais médicaux (anciens étudiants, 3 000 FCFA) | Banque | Étudiant, service financier, scolarité | Par paiement | Papier, certifié par le service financier |
| D-04 | Fiche de préinscription (fichier de cinq pages : fiche, récépissé, fiches médicales, quitus) | Plateforme de l'université | Candidat, dossier physique, scolarité, centre médico-social, DAF, banque | Par candidat | PDF téléchargeable, imprimé |
| D-05 | Maquette de formation | Faculté | CISI | Annuelle, par formation | PDF |
| D-06 | Autorisation de moratoire | Doyen | Étudiant, scolarité | Au cas par cas | Lettre signée |
| D-07 | Liste de contrôle des associations (anonymats – matricules – noms) | CISI | Commission de contrôle | Par épreuve | SYGETU, papier |
| D-08 | Liste de contrôle des notes (anonymats – notes) | CISI | Commission de contrôle | Par épreuve | SYGETU, papier |
| D-09 | Fiche de report des notes | Enseignant | CISI, commission | Par épreuve | Papier signé |
| D-10 | Procès-verbal des notes d'une matière | CISI | Jury, archives | Par matière et par session | SYGETU, papier |
| D-11 | Fiche de délibération (note d'examen) | CISI | Jury | Par matière, après le rattrapage | SYGETU, papier |
| D-12 | PV semestriel de synthèse | CISI | Jury, archives | Par formation et par semestre | SYGETU, papier |
| D-13 | Statistiques annuelles des crédits | CISI | Jury | Par formation, en fin d'année | SYGETU, papier |
| D-14 | PV annuel de synthèse | CISI | Jury, archives | Par formation, en fin d'année | SYGETU, papier |
| D-15 | Liste des admis de Licence (fin de cycle) | CISI | Jury, affichage | Fin de Licence 3 | SYGETU, papier |
| D-16 | Relevé de notes | CISI | Étudiant | Par étudiant et par année | SYGETU, papier |
| D-17 | Profil académique | CISI | Étudiant, commissions | À la demande | SYGETU, papier |
| D-18 | Liste des étudiants à ne pas afficher | Scolarité | CISI | Chaque publication | Papier |

### D-01 Registre des préinscrits

Classeur Excel d'une feuille, rempli à la main par la cellule informatique à partir des dossiers physiques, une ligne par candidat : numéro, matricule, noms et prénoms, date et lieu de naissance, âge, sexe, nationalité, région et département d'origine, diplôme et année d'obtention, téléphone, spécialité, observations. Il contient aussi des colonnes de droits universitaires (D.U1, D.U2), qui relèvent de l'inscription et non de la préinscription. Aucun contrôle de saisie : formats de dates libres, doublons possibles, matricule produit et saisi à la main. Les informations que le candidat a déjà saisies en ligne sont ainsi ressaisies une seconde fois.



### D-02 Bordereau de préinscription

Bordereau de versement espèces de CCA Bank, « exemplaire client » : numéro et date du versement ; client « Rectorat et services communs », agence, compte, caissier, caisse ; billetage ; remettant, pièce, motif « PREINSCRIPTION » suivi du nom du candidat ; montant net 11 000 XAF, frais de timbre, montant versé ; code QR ; cachet et visa de la banque. C'est la seule pièce qui prouve le paiement des 11 000 FCFA (6 000 de préinscription et 5 000 de frais médicaux).

![Figure — Bordereau de versement CCA Bank pour la préinscription (données du remettant et code QR masqués)](../images/existant/doc-bordereau.jpg)

### D-04 Fiche de préinscription (fichier de la plateforme de l'université)

Exemplaire étudié : fichier téléchargé le 08/12/2026 depuis le site de préinscription de l'université, pour un candidat de test en Licence 1 à la FSEG. C'est un PDF de cinq pages, généré par la plateforme, **dont le texte est sélectionnable** : ses informations peuvent être lues directement, sans reconnaissance de caractères.

| Page | Contenu |
| --- | --- |
| 1 — Fiche de préinscription | En-tête bilingue de l'université (sans la faculté), emplacement de la photo, **numéro de dossier** (UEB-2026-005940), **code QR**, année académique. Rubriques bilingues : formation choisie (faculté ou école, type de formation, niveau LMD, trois choix de filière, diplôme d'admission, série, moyenne, mention, année d'obtention, statut) ; état civil (nom, prénoms, date et lieu de naissance, sexe, handicap, nationalité, première langue, statut matrimonial, statut socio-professionnel) ; contact et origine (téléphone, courriel, adresse, département, commune, région d'origine ; nom, téléphone et profession du père, de la mère, du tuteur) ; informations diverses (sport, art, certificat médical). Déclaration sur l'honneur, signatures de l'administration et du candidat. En bas, **récépissé de dépôt** détachable : code, nom, filière, établissement, niveau, agence de paiement, numéro de transaction (à compléter), numéro du compte bancaire, second code QR |
| 2 — Fiche CMS | Pour le centre médico-social : identité, contacts, personne à contacter en cas d'urgence |
| 3 — Fiche médicale | Antécédents, examen physique, diagnostic, conclusion, à remplir par le médecin |
| 4 — Quitus des droits de préinscription | Quatre coupons détachables (étudiant, DAF, scolarité, banque) : numéro de dossier, identité, filière, niveau, **11 000 FCFA, paiement unique**, compte CCA Bank, date de paiement |
| 5 — Quitus des frais de visite médicale | Quatre coupons (étudiant, DAF, scolarité, banque) : **3 000 FCFA**, même compte. Ce quitus est générique : il concerne les anciens étudiants, qui le téléchargent depuis leur compte ; le nouveau candidat ne paie que les 11 000 FCFA (précision du 08/12/2026) |

**Code QR de la fiche.** Il contient en clair : numéro de dossier, nom et prénoms, date de naissance, sexe, établissement (FSEG), niveau, premier et deuxième choix de filière, courriel, téléphone. Il est donc lisible avec une douchette sur la fiche papier du dossier physique, sans le fichier.

Observations : le numéro de dossier (UEB-AAAA-NNNNNN) identifie la candidature de façon unique et peut servir de référence dans l'application ; les informations du candidat sont aujourd'hui ressaisies à la main alors qu'elles existent déjà sous forme numérique ; la fiche recueille des données qui ne servent pas à la gestion académique (profession des parents, sport, art) et des données sensibles (handicap, informations médicales). Le fichier joint tous les quitus, même ceux qui ne concernent pas le candidat (celui de 3 000 FCFA est destiné aux anciens étudiants), ce qui peut induire en erreur.

![Figure — Fiche de préinscription produite par la plateforme de l'université, page 1 (candidat de test ; données personnelles et codes QR masqués)](../images/existant/doc-fiche-preinscription.png)

### D-05 Maquette de formation

Un PDF par formation (L1, L2, chaque spécialité de L3 et de M1), généré par SYGETU : pour chaque UE, ses matières avec code, intitulé, crédits et pourcentages examen, TD et travaux personnels ; 60 crédits par formation et par an. Le semestre de chaque UE n'y figure pas ; on y relève deux incohérences (une UE de 5 crédits dont les matières totalisent 7, un même code pour une UE et l'une de ses matières).

### D-07 et D-08 Listes de contrôle

La liste des associations donne, pour une épreuve, le numéro d'anonymat, le matricule et le nom, triés par anonymat ; elle est confidentielle. La liste des notes donne le numéro d'anonymat et la note. La commission les pointe à la main ; le résultat du pointage n'est enregistré nulle part.

### D-10 Procès-verbal des notes d'une matière

Exemplaire étudié : Licence 1, matière IDR1403 « Introduction au droit », semestre 2, session de rattrapage, 2025-2026.

| Rubrique | Contenu observé |
| --- | --- |
| En-tête | « UNIVERSITE D'EBOLOWA – FACULTE DES SCIENCES ECONOMIQUES ET DE GESTION », en français seulement, sans logo ; date d'édition en haut à droite |
| Titre et cartouche | « PROCES VERBAL DES NOTES » ; cycle, spécialité, niveau, année académique ; matière (code et intitulé), crédit, semestre, session |
| Colonnes | N°, matricule, noms et prénoms, anonymat, note d'examen /20, note de TD /20, moyenne /20, crédit, décision (VA, NV), mention |
| Format | A4 portrait, plusieurs pages |
| Signatures | Signatures manuscrites apposées dans les marges, en haut et en bas, sans zone prévue ; cachet de la faculté |

Observations : un PV par matière ; les redoublants et les étudiants en dette d'un niveau inférieur sont mêlés aux autres sans distinction ; aucune zone de signature n'est prévue, les signataires signent où ils trouvent de la place ; la colonne de TD est vide pour une matière évaluée à 100 % par l'examen.

![Figure — PV des notes d'une matière produit par SYGETU (Licence 1, IDR1403, rattrapage ; identités et signatures masquées)](../images/existant/doc-pv-notes.jpg)

### D-11 Fiche de délibération et D-13 statistiques annuelles des crédits

La fiche de délibération (exemplaire : Licence 2, « Comptabilité générale II », 43 étudiants) répartit les notes d'examen d'une matière en tranches de 2 points, de [18 - 20[ à [0 - 2[, avec l'effectif, le pourcentage, l'effectif cumulé et le pourcentage cumulé ; le jury y écrit à la main sa décision. Les statistiques annuelles des crédits (exemplaire : Licence 1, 302 étudiants) répartissent les étudiants par tranches de crédits acquis, de [60 - 60] à [00 - 15[, avec les mêmes colonnes. Dans les deux cas, la décision manuscrite du jury est ensuite appliquée à la main par la cellule.

![Figure — Fiche de délibération sur la note d'examen (Licence 2, CGE2402) : la décision du jury est écrite à la main, « 08 ≤ x < 10 ⇒ ramener à 10/20 »](../images/existant/doc-fiche-deliberation.jpg)

![Figure — Statistiques annuelles des crédits (Licence 1, 302 étudiants) : la décision du jury est écrite à la main, « [45 – 50[ ramener à 60 »](../images/existant/doc-stats-credits.jpg)

### D-12 PV semestriel de synthèse

Exemplaire étudié : Master 2, « Ingénierie économique et financière internationale », semestre 3, 2025-2026, deux pages en paysage. En-tête « UNIVERSITE D'EBOLOWA – FACULTE DES SCIENCES ECONOMIQUES ET DE GESTION », en français seulement. Une légende en tête liste les UE (code, intitulé, crédits) et leurs matières ; le titre « PROCES VERBAL SEMESTRIEL DE SYNTHESE DE RESULTATS » est suivi de la date d'édition et d'une ligne de cartouche (cycle, spécialité, niveau, semestre, année académique). Le tableau donne pour chaque étudiant la note de chaque matière, regroupées par UE, les crédits acquis par UE (« Cred ») et le total des crédits du semestre (« T.C »). Pas de moyenne du semestre ni de décision. Signatures manuscrites des membres du jury dans les marges, en haut et en bas ; cachet du Vice-Doyen chargé de la scolarité et du suivi des étudiants.

![Figure — PV semestriel de synthèse produit par SYGETU (Master 2, semestre 3 ; identités et signatures masquées)](../images/existant/doc-pv-semestriel.jpg)

### D-14 PV annuel de synthèse

Exemplaire étudié : Licence 2, « Sciences économiques et gestion », 2025-2026. Pour chaque semestre : moyenne, crédits et pourcentage ; puis moyenne et crédits annuels, mention et **décision de fin d'année** (admis, admis avec matières dues, redouble). Signatures : comme le PV semestriel.

Comme le PV semestriel, il porte en tête la légende des UE, puis les signatures manuscrites des membres du jury et le cachet, sans zone prévue.

![Figure — PV annuel de synthèse produit par SYGETU (Licence 2 ; identités et signatures masquées)](../images/existant/doc-pv-annuel.jpg)

### D-15 Liste des admis de Licence

Exemplaire étudié : Licence 3, « Analyse économique et décentralisation », 2025-2026. Colonnes : N°, matricule, noms et prénoms, date et lieu de naissance, total des crédits (sur 180), moyenne générale, puis pour chaque année (L1, L2, L3) la moyenne, les crédits et l'année académique d'obtention. Cette présentation est propre au niveau 3 ; les niveaux 1 et 2 ont un autre modèle, non encore fourni.

Titre « LISTE DES ADMIS – LICENCE », date d'édition, cartouche (spécialité, niveau, année académique) ; signatures manuscrites des membres du jury sous le tableau et cachet du Doyen.

![Figure — Liste des admis de Licence produite par SYGETU (Licence 3 ; identités et signatures masquées)](../images/existant/doc-liste-admis.jpg)

### D-16 Relevé de notes

Exemplaire étudié : Master 1, « Entrepreneuriat et management de l'innovation », 2025-2026 (relevé produit par SYGETU, remis le 06/12/2026).

| Rubrique | Contenu observé |
| --- | --- |
| En-tête | Bilingue (« RELEVE DE NOTES / TRANSCRIPT ») ; numéro de relevé |
| Identité | Matricule, noms et prénoms, date et lieu de naissance, cycle, spécialité, année académique, niveau |
| Tableau | Une ligne par UE : code, intitulé, moyenne, lettre (B, B-, C…), crédits, points (3 ; 2,7 ; 2…) ; dessous, une ligne par matière : code, intitulé, note, crédits, semestre et session (« 1N », « 2N »), année civile |
| Pied | Total des crédits, moyenne générale /20, mention bilingue (« ASSEZ-BIEN / FAIRLY GOOD »), décision bilingue (« ADMIS(E) / PASSED »), moyenne générale pondérée sur 4 |
| Signatures | « Ebolowa, le / the » ; « Le Doyen / The Dean » ; griffes du chef du service des diplômes et du directeur des affaires académiques apposées à la main |

Observations : le haut de la page est laissé vide, sans en-tête ni logo (le relevé est vraisemblablement imprimé sur un papier à en-tête préimprimé, à confirmer) ; seul « Ebolowa, le / the — Le Doyen / The Dean » figure en bas ; les moyennes sont exactes (la moyenne générale est celle des UE, la moyenne sur 4 celle des points pondérée par les crédits) ; une matière compensée dans une UE validée n'affiche pas de crédits, alors que l'UE en rapporte tous ; les caractères accentués sont mal imprimés (« PrÈnoms », « N∞ ») et certains libellés sont coupés ; l'année affichée est l'année civile et non l'année académique ; une faute de saisie d'un intitulé de matière apparaît telle quelle. La cote et les points imprimés (B = 3 points, B- = 2,7, C = 2) sont ceux de la grille de notation et d'appréciation transmise le 08/12/2026 (chapitre 10).

![Figure — Relevé de notes produit par SYGETU (Master 1 ; identité masquée)](../images/existant/doc-releve-notes.png)

### D-17 Profil académique

Exemplaire étudié : étudiante de Licence 2, parcours de 2023-2024 à 2025-2026, deux pages.

| Rubrique | Contenu observé |
| --- | --- |
| En-tête | « UNIVERSITE D'EBOLOWA – FACULTE DES SCIENCES ECONOMIQUES ET DE GESTION – PROFIL ACADEMIQUE », sans logo ni version anglaise |
| Identité | Matricule, noms et prénoms, date et lieu de naissance |
| Tableau | Une ligne par matière, triée par code : code, intitulé, moyenne, spécialité, niveau, session (N ou R), année académique |

Observations : les matières ne sont pas regroupées par UE, ce qui rend le profil difficile à lire pour l'étudiant (demande A1 de la FSEG) ; les crédits annoncés dans l'en-tête de colonne ne sont pas imprimés ; rien ne distingue une matière validée d'une matière non validée ; après un changement de maquette, une même matière apparaît deux fois, sous son ancien et son nouveau code, avec la même note ; les intitulés longs sont tronqués ; un redoublement n'est visible qu'en comparant les années.

![Figure — Profil académique produit par SYGETU, page 1 (Licence 2 ; identité masquée)](../images/existant/doc-profil-academique.png)

## Outil informatique actuel : SYGETU

SYGETU est un client lourd WinDev 16 installé sur le serveur de la faculté, avec une base SQL Server (SYGETU_DB). Il couvre déjà le circuit paramétrage → étudiants → examens → éditions, avec un contrôle d'accès par menus.

| Menu SYGETU | Fonctions | Reprise dans la nouvelle application |
| --- | --- | --- |
| 001 Paramétrage | Cycles, niveaux, spécialités, UE, matières | É-03, É-04, É-21, É-27 ; codes repris tels quels |
| 002 Étudiants | Fiches des étudiants seulement : **aucune inscription annuelle** n'y est enregistrée (inscription manuelle) | É-06, É-07, É-22, É-23 ; inscription annuelle créée dans l'application |
| 003 Examens | 401 saisie anonymats/matricules, 402 saisie des notes d'examen, 404 traitements, 405 saisie des notes de CC, 406 calcul des notes finales, 407 traitements sanctionnés (jamais utilisés par la FSEG), 408 anonymat par matière, 409 saisie des notes de TD, 411 saisie des notes de TD sans présences | É-09, É-10, É-11, É-12, É-13 |
| 004 Modifications | Corrections diverses | Corrections motivées et validées (É-24, fenêtres de correction avec motif) |
| 005 Éditions | PV, listes, relevés | É-17 (éditions paramétrées, référencées et vérifiables) |
| 006 Habilitations | Accès par menus | É-20 (profils, périmètres, incompatibilités, cycle de vie des comptes) |

**Captures de l'application existante** (visite du 27/11/2026)

À la connexion, SYGETU n'affiche que les menus autorisés pour l'utilisateur ; c'est le seul contrôle d'accès, menu par menu, sans profil ni séparation des tâches.

![Figure — SYGETU : menus autorisés après connexion (001 à 006)](../images/existant/sygetu-menus-autorises.jpg)

Le menu « Examens et autres évaluations » regroupe toute la chaîne des notes : anonymats, notes d'examen, de contrôle continu et de TD, calcul et traitements.

![Figure — SYGETU : menu 003 « Examens et autres évaluations » (écrans 401 à 411)](../images/existant/sygetu-menu-examens.jpg)

L'écran 401 relie, épreuve par épreuve, le numéro d'anonymat au matricule. L'épreuve se choisit par cycle, niveau, matière, spécialité, UE, opération, session et semestre ; les codes de SYGETU (LIC, LIC1, POE1401, APE140, SEG) seront repris tels quels.

![Figure — SYGETU, écran 401 : choix de l'épreuve (Licence 1, matière POE1401 « Analyse économique I », UE APE140, session normale, semestre 2)](../images/existant/sygetu-401-selection-epreuve.jpg)

La liste des cycles de SYGETU comprend le Doctorat. Il est ouvert à la FSEG (4 doctorants en 2025-2026) mais ses étudiants ne sont pas gérés dans SYGETU ; sa gestion dans la nouvelle application attend les consignes de l'université (Q28).

![Figure — SYGETU, écran 401 : liste de choix des cycles (Licence, Master, Doctorat)](../images/existant/sygetu-401-liste-cycles.jpg)

Sur le même écran, trois boutons rouges suppriment des associations anonymat-matricule (une association, les anciennes associations ou tout un intervalle) sans demander de motif ni laisser de trace visible : c'est le constat C2 du chapitre 4, à l'origine de la règle « aucune suppression, toute correction motivée et journalisée ».

![Figure — SYGETU, écran 401 : saisie des anonymats et boutons de suppression « Supprimer Indiv. », « Supprimer Anc. Ano. », « Supprimer Intervalle »](../images/existant/sygetu-401-saisie-anonymats.jpg)

## Infrastructure

Le serveur qui héberge SYGETU et sa base est un poste de bureau, sous un système qui ne reçoit plus de correctifs de sécurité, avec 4 Go de mémoire pour le serveur de base de données et l'application (risques RX2 et RX5 ci-dessous).

![Figure — Serveur actuel : poste HP 290 G4 Microtower, processeur Intel Core i5-10400, 4 Go de mémoire, Windows Server 2012 R2 Standard (relevé du 27/11/2026)](../images/existant/serveur-dxdiag.jpg)

Toutes les données tiennent sur un disque unique de 930 Go, dont 64,4 Go utilisés : l'espace ne manque pas, mais une panne de ce disque emporterait l'application, la base et la seule sauvegarde trouvée (risque RX1).

![Figure — Serveur actuel : disque C, 930 Go, 64,4 Go utilisés](../images/existant/serveur-disque-c.jpg)

## Volumes et calendrier

| Élément | Valeur connue | Source |
| --- | --- | --- |
| Formations décrites par les maquettes 2025-2026 | 10 (Licence 1, 2 et 3 ; Master 1) ; Master 2 à compléter | Maquettes du 01/12/2026 |
| Matières par formation et par an | 12 à 17 ; 60 crédits | Maquettes 2025-2026 |
| Effectif de la Licence 1 en 2025-2026 | 302 étudiants | Statistiques annuelles des crédits (D-13) |
| Préinscriptions 2026-2027 (en cours) | Environ 290 en L1, 6 en L2, 20 en L3, 21 en M1 ; M2 et Doctorat en attente | Réponse de la FSEG du 06/12/2026 (Q38) |
| Doctorat | Ouvert, 4 doctorants en 2025-2026, non gérés dans SYGETU | Réponse du 06/12/2026 (C01) |
| Sessions par an | 2 semestres × 2 sessions (normale, rattrapage) | Visite du 27/11/2026 |
| Délibérations | Après chaque session de rattrapage, puis en fin d'année | Réponse du 02/12/2026 (Q8) |
| Session normale du premier semestre 2026-2027 | Fin janvier 2027 | Chef de projet |
| Postes de travail | Un seul poste pleinement opérationnel relevé par la note de cadrage | Note de cadrage |
