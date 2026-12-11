## 0. Objet et synthèse

La présente note soumet à validation le plan de réalisation de l'application de gestion académique de la Faculté des Sciences Économiques et de Gestion (FSEG) de l'Université d'Ebolowa, en **trois phases**, et engage la première : la **mise en service de l'application pour la session normale du semestre 1 (fin janvier 2027)**.

Trois éléments fondent cet engagement :

- **L'analyse et la conception sont terminées** et validées avec la faculté : règles de gestion, modèle de données, écrans, éditions et grille de notation sont arrêtés. La phase 1 est une phase de **réalisation**, non d'étude.
- **Le travail se fait en continu avec les équipes métier de la FSEG**, qui valident chaque fonction au fur et à mesure, et non en fin de parcours.
- **Le développement est accéléré** par des outils de développement professionnels et une revue systématique du code par le chef de projet technique, sur un périmètre strictement limité aux examens du semestre 1.

L'objectif de la phase 1 n'est pas négociable : la session normale du semestre 1 sera traitée par la nouvelle application. Le délai ne sera tenu que si la faculté remet ses livrables aux dates fixées au § 2.3 ; ces dates sont des **points bloquants**.

## 1. Vue d'ensemble des trois phases

| Phase | Période | Contenu | Résultat |
| --- | --- | --- | --- |
| 1 — Mise en service (POC) | 10 décembre 2026 – 15 janvier 2027 ; exploitation pendant la session normale | Examens du semestre 1 : étudiants inscrits, autorisations à composer, notes de TD, anonymats, notes d'examen, PV des notes par matière | **Session normale du semestre 1 traitée par l'application** |
| 2 — Clôture du semestre 1 | Février – mars 2027 | Reprise des données de SYGETU ; PV du semestre 1 complétés automatiquement ; historique des redoublants ; rattrapage, délibération, relevés | **Semestre 1 clôturé** dans l'application |
| 3 — Application complète | Avril – juillet 2027 | Préinscription, inscription, paiements, frais médicaux ; second semestre et fin d'année ; infrastructure complète ; arrêt de SYGETU | **Rentrée 2027-2028** entièrement gérée par l'application |

Les phases 1 et 2 fonctionnent sur le **matériel existant de la faculté** : aucune acquisition n'est nécessaire pour démarrer. L'infrastructure définitive est installée en phase 3, dimensionnée sur les mesures réelles des deux premières phases. Le second semestre 2026-2027 est traité par l'application dans les mêmes conditions que le premier.

## 2. Phase 1 — Mise en service pour la session normale (10 décembre 2026 – 15 janvier 2027)

### 2.1 Périmètre

| N° | Fonction | Détail |
| --- | --- | --- |
| P1 | Paramétrage de l'année | Formations de la Licence 1 au Master 2, UE et matières du semestre 1 (codes, intitulés, crédits, pondération 70 % examen et 30 % TD, ou 100 % examen) ; enseignants et leur affectation à chaque matière (responsable, chargé de TD), validée par le responsable de la faculté |
| P2 | Étudiants inscrits | Chargement des étudiants **anciens et nouveaux** à partir du fichier Excel de la faculté (modèle CENADI à contrôles intégrés : reçus de paiement, moratoires) |
| P3 | Autorisés à composer | Calcul automatique : nouvel étudiant = 25 000 FCFA de droits + 11 000 FCFA de préinscription ; ancien = 25 000 FCFA + 3 000 FCFA de frais médicaux ; à défaut, moratoire écrit du Doyen ; listes par formation avec le motif de chaque refus |
| P4 | Notes de TD | Saisie à l'écran ou chargement du fichier Excel de la faculté (présence et participation sur 8, contrôle continu sur 12) |
| P5 | Anonymats et notes d'examen | **Saisie manuelle** des en-têtes de copies (anonymat et matricule), puis des notes par anonymat à partir des fiches de report ; listes de contrôle de la commission ; levée de l'anonymat |
| P6 | Calcul et PV | Notes finales par matière ; **PV des notes par matière**, avec l'UE de rattachement et l'enseignant responsable, à l'en-tête de la faculté et avec la grille de notation ; le regroupement par UE se fait dans le PV semestriel de synthèse (phase 2) |
| P7 | Sécurité et continuité | Comptes nominatifs, journal des opérations, sauvegarde quotidienne ; export Excel et PDF disponible à chaque étape |

**Exclus de la phase 1** : reprise de SYGETU et historique des redoublants, rattrapage et délibération, PV semestriels et annuels, relevés, préinscription et inscription, paiements au fil de l'eau, lecture automatique des copies et des fiches de report (phase 3). Toute demande nouvelle est reportée en phase 2 ou 3.

### 2.2 Calendrier et points de contrôle

| Période | Travaux | Point de contrôle |
| --- | --- | --- |
| 10 – 18 décembre 2026 | Socle (comptes, journal, sauvegarde), paramétrage (maquettes, enseignants et affectations), chargement des étudiants et des paiements, calcul des autorisés | **18/12** : import et listes des autorisés opérationnels sur données fictives |
| 21 – 31 décembre 2026 | Notes de TD, anonymats, saisie des notes, listes de contrôle, levée de l'anonymat, calcul, PV des notes par matière ; tests internes | **31/12** : circuit complet de bout en bout ; modèle de PV validé par la faculté |
| 4 – 8 janvier 2027 | Installation à la faculté, chargement des données réelles, vérification des listes par la scolarité, comptes des agents | **8/01** : données réelles chargées, listes des autorisés validées |
| 11 – 15 janvier 2027 | **Recette** : déroulé complet sur une épreuve réelle d'une session passée, résultats rapprochés de ceux de SYGETU ; formation des agents ; corrections | **15/01** : procès-verbal de recette, mise en service |
| Fin janvier – mi-février 2027 | Exploitation de la session normale, avec assistance sur place | PV des notes de la session normale |

Chaque point de contrôle fait l'objet d'un compte rendu au Directeur. Un point non atteint est signalé le jour même, avec la mesure de rattrapage retenue.

### 2.3 Livrables de la FSEG : points bloquants

| Date limite | Livrable de la FSEG | Effet d'un retard |
| --- | --- | --- |
| 11 décembre 2026 | Désignation du référent de la cellule informatique et d'un interlocuteur de la scolarité | Aucune validation métier possible en cours de développement |
| 18 décembre 2026 | Maquettes du semestre 1 confirmées (UE, matières, crédits, pondérations) et liste des enseignants avec, pour chaque matière, le responsable et le chargé de TD | Paramétrage et calcul des PV bloqués |
| 21 décembre 2026 | Fichier des étudiants inscrits, complet, sur le modèle fourni (paiements et moratoires compris) | Listes des autorisés à composer impossibles |
| 31 décembre 2026 | Validation du modèle de PV des notes par matière et des listes des autorisés, sur données fictives | Corrections reportées sur la semaine de recette |
| 4 janvier 2027 | PC dédié (distinct de celui de SYGETU) branché sur l'onduleur, accès administrateur, disque externe | Installation décalée d'autant |
| Avant la levée d'anonymat de chaque matière | Notes de TD (saisie ou fichier Excel) | PV de la matière bloqué |

Chaque jour de retard sur ces livrables est un jour retiré à la recette. Il est demandé au Directeur d'obtenir du Doyen l'engagement formel de la faculté sur ces dates.

### 2.4 Mesures produites pour la suite

La phase 1 fournit, sur une session réelle, les mesures qui dimensionnent les phases 2 et 3 :

| Mesure | Utilisation |
| --- | --- |
| Étudiants, épreuves, copies et notes saisies ; volume de la base | Serveur, stockage et sauvegardes |
| Temps de saisie par épreuve, postes utilisés en même temps | Nombre de postes et réseau |
| Incidents, corrections de saisie, demandes d'assistance | Formation et accompagnement |

## 3. Phase 2 — Clôture du semestre 1 (février et mars 2027)

### 3.1 Périmètre

| N° | Fonction | Détail |
| --- | --- | --- |
| C1 | Reprise des données de SYGETU | Étudiants, inscriptions, notes et matières validées des années antérieures, avec contrôle des écarts |
| C2 | PV du semestre 1 complétés | Intégration automatique, sans ressaisie, des matières déjà validées et des notes antérieures |
| C3 | Redoublants | Toutes leurs notes retrouvées : matières acquises, à reprendre, dues d'un niveau inférieur |
| C4 | Clôture du semestre 1 | Rattrapage, statistiques de délibération, décisions du jury par bornes, PV semestriels de synthèse (résultats regroupés par UE), publication |
| C5 | Documents | Relevés de notes et profils académiques |
| C6 | Équipement | PC de la phase 1 ; sauvegarde quotidienne et copie hebdomadaire hors du local |

### 3.2 Calendrier

| Période | Travaux | Jalon |
| --- | --- | --- |
| Février 2027 | Reprise de SYGETU et rapprochement ; complément des PV du semestre 1 | Historique repris et vérifié |
| Mars 2027 | Rattrapage, délibération, relevés et profils | **Semestre 1 clôturé** (fin mars 2027) |

## 4. Phase 3 — Application complète et migration achevée (avril à juillet 2027)

### 4.1 Périmètre

| N° | Fonction | Détail |
| --- | --- | --- |
| A1 | Préinscription | Reprise **candidature par candidature** à partir de la fiche téléchargée sur le site de l'université (ou de son code QR lu à la douchette) ; vérification par l'agent ; contrôle des pièces ; matricule attribué automatiquement |
| A1 bis | Connexion à la plateforme de l'université | Module de connexion à l'interface de programmation (API) de la plateforme de préinscription, testé sur un simulateur et activé dès l'accès accordé ; la reprise par fiche reste disponible |
| A2 | Inscription annuelle | Niveau, statut et programme de chaque étudiant |
| A3 | Paiements | Droits universitaires et frais médicaux saisis au fil de l'eau ; situation financière de chaque étudiant |
| A4 | Second semestre et fin d'année | Sessions du semestre 2, PV annuels, listes des admis, passage au niveau supérieur |
| A5 | Migration | Arrêt de SYGETU après vérification ; archivage de sa base |
| A6 | Infrastructure | Serveur dédié avec onduleur, postes de saisie, câblage et réseau, stockage et sauvegarde ; ancien poste de SYGETU mis à niveau en serveur de secours |
| A7 | Formation et documentation | Formation par profil ; guides d'utilisation et d'exploitation |
| A8 | Lecture automatique | Reconnaissance de l'imprimé (OCR) et de l'écriture manuscrite (HTR) sur les en-têtes de copies et les fiches de report ; valeurs proposées et confirmées par l'agent ; activation épreuve par épreuve après essai validé par la faculté |

### 4.2 Calendrier

| Période | Travaux | Jalon |
| --- | --- | --- |
| Avril – mai 2027 | Préinscription, inscription, paiements ; acquisitions, installation du serveur, câblage | Fonctions de rentrée prêtes |
| Juin – juillet 2027 | Second semestre et fin d'année ; migration ; formation | **Application prête pour la rentrée 2027-2028** |

## 5. Moyens nécessaires

### 5.1 Équipe

| Membre | Rôle | Phases |
| --- | --- | --- |
| M. YOUMBA (CENADI) | Supervision des équipes techniques | 1, 2, 3 |
| M. BOKENGUE Jeannot Constant, ingénieur système Linux et développeur (CENADI / DEL) | Chef de projet technique : architecture, développement, revue du code, installation, administration | 1, 2, 3 |
| Deux développeurs d’appui | Développement (interfaces, éditions, imports), tests, reprise de SYGETU, documentation | 1, 2, 3 |
| Référent de la cellule informatique (FSEG) | Validation métier continue, tests, exploitation au quotidien | 1, 2, 3 |
| Chef du bureau des inscriptions (FSEG) | Fichier des étudiants, validation des listes et des dossiers | 1, 3 |
| Commission de contrôle et jury (FSEG) | Contrôle des anonymats, délibération | 1, 2, 3 |

### 5.2 Constat de l'audit du serveur actuel

L'audit du 27 novembre 2026 a établi que SYGETU est hébergé sur un **poste de bureau HP 290 G4** (Core i5-10400, **4 Go de mémoire**, **un seul disque**), sous **Windows Server 2012 R2**, sans correctifs de sécurité ; la seule sauvegarde date de février 2025 et se trouve sur ce même disque. Ce poste ne peut pas accueillir la nouvelle application et doit faire tourner SYGETU jusqu'à la reprise de ses données. Les phases 1 et 2 utilisent donc **un autre PC de la faculté**. Après l'arrêt de SYGETU, le poste est mis à niveau (16 Go, deux SSD en miroir, Linux) et devient **serveur de secours**.

### 5.3 Estimation des coûts d'équipement

Ordres de grandeur toutes taxes comprises, relevés en décembre 2026 (revendeurs en zone FCFA ; prix européens majorés de 50 % pour le serveur et le stockage réseau), à remplacer par des devis. Hors coûts internes.

| Phase | Élément | Qté | Prix unitaire (FCFA) | Total (FCFA) |
| --- | --- | --- | --- | --- |
| 1 et 2 | PC, postes et onduleur existants de la faculté | — | Existant | 0 |
| 1 et 2 | Disque externe de sauvegarde 1 To (si absent) | 1 | 40 000 – 50 000 | 0 – 50 000 |
| | **Sous-total phases 1 et 2** | | | **0 – 50 000** |
| 3 | **Option A** : serveur tour d'entrée de gamme (Xeon, 16 Go, deux disques en miroir, garantie) | 1 | 1 800 000 – 2 500 000 | 1 800 000 – 2 500 000 |
| 3 | **Option B** (économique) : poste de bureau récent dédié (Core i5, 16 Go, deux SSD en miroir) | 1 | 600 000 – 750 000 | 600 000 – 750 000 |
| 3 | Onduleur Smart-UPS 1 500 VA pour le serveur | 1 | 425 000 – 530 000 | 425 000 – 530 000 |
| 3 | Disques de sauvegarde en rotation, conservés hors du local | 2 | 40 000 – 50 000 | 80 000 – 100 000 |
| 3 | Mise à niveau du HP 290 G4 (2 × 8 Go, 2 SSD de 500 Go) | 1 lot | 210 000 – 230 000 | 210 000 – 230 000 |
| 3 | Postes de saisie (remplacement, ou réparation si possible) | 4 | 500 000 – 550 000 | 2 000 000 – 2 200 000 |
| 3 | Commutateur 24 ports Gigabit | 1 | 65 000 – 70 000 | 65 000 – 70 000 |
| 3 | Câblage réseau (prise, câble, pose) | 6 points | 30 000 – 50 000 | 180 000 – 300 000 |
| 3 | Stockage de sauvegarde en réseau (NAS 2 baies, 2 × 4 To) | 1 | 450 000 – 650 000 | 450 000 – 650 000 |
| 3 | Lecteurs de codes QR (douchettes) | 2 | 30 000 – 60 000 | 60 000 – 120 000 |
| | **Sous-total phase 3** (option A / option B) | | | **5 270 000 – 6 700 000 / 4 070 000 – 4 950 000** |
| | **Total des trois phases** (option A / option B) | | | **5 270 000 – 6 750 000 / 4 070 000 – 5 000 000** |

Références : onduleur APC Smart-UPS C 1 500 VA (425 000 FCFA, Douala) ; serveur Dell PowerEdge T150 (environ 1 940 € HT) ; NAS Synology DS224+ (environ 425 €). La ligne des postes de saisie est la plus incertaine et baisse fortement si les postes actuels se réparent. Ces acquisitions ne sont pas soumises à décision à ce stade : elles seront proposées après la mise en production effective de l'application, sur la base des mesures des phases 1 et 2, avec le choix entre les options A et B.

Cette prévision des acquisitions pourra être revue à la hausse si les besoins de montée en charge de l'infrastructure augmentent (effectifs, nombre de postes, extension à d'autres sites ou facultés). L'application est **évolutive** : la même version fonctionne sur un PC, sur un serveur dédié ou sur plusieurs serveurs, sans modification ; seule l'infrastructure s'adapte à la charge, et l'investissement peut donc être engagé par étapes.

### 5.4 Déplacements à Ebolowa

| Période | Objet | Durée |
| --- | --- | --- |
| Semaine du 4 janvier 2027 | Installation, chargement des données réelles | 3 jours |
| Semaine du 11 janvier 2027 | Recette, formation, mise en service | 3 jours |
| Fin janvier 2027 | Assistance pendant la session normale | 3 jours |
| Février – mars 2027 | Reprise des données, délibération | 2 séjours de 3 jours |
| Avril – juillet 2027 | Préinscription, serveur et réseau, formation, migration | 3 séjours de 3 jours |

Le budget fait l'objet de documents distincts (CENADI/DEL/FSEG/PB/2026-01 et son complément C1).

## 6. Risques et levée des blocages

| Risque | Levée du blocage |
| --- | --- |
| Livrables de la FSEG en retard ou incomplets | Dates bloquantes (§ 2.3) engagées par le Doyen ; modèles Excel à contrôles intégrés ; développement poursuivi sur données fictives ; alerte au Directeur le jour même |
| Délai court, période de fêtes comprise | Conception stabilisée ; périmètre gelé ; outils de développement professionnels et revue du code ; points de contrôle des 18/12, 31/12 et 8/01 |
| Équipe réduite | Répartition par modules entre les trois développeurs ; point hebdomadaire avec le superviseur des équipes techniques ; code versionné et revu |
| Écart de résultats avec les pratiques actuelles | Recette sur une épreuve réelle rapprochée de SYGETU ; validation continue par la scolarité et la cellule informatique |
| Incident technique pendant la session | Sauvegarde quotidienne et copie hors du local ; réinstallation documentée sur un second PC de la faculté ; exports Excel et PDF à chaque étape ; assistance sur place |
| Perte de la base SYGETU avant sa reprise | Copie de la base hors du poste dès la semaine du 4 janvier |
| Accès à l'API de l'université tardif ou refusé | Reprise par fiche ; module de connexion prêt et testé sur simulateur |
| Texte réglementaire du passage au niveau supérieur demandé, non encore fourni par la faculté | Sans effet sur la phase 1 ; à obtenir avant la clôture du semestre 1 |
