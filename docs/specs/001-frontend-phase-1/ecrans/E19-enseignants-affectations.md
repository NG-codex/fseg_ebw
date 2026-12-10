# Fiche É-19 — Enseignants et affectation des enseignements

| Rubrique | Valeur |
|---|---|
| Routes | `/referentiels/enseignants` (fenêtres `?detail=<id>`, `?nouveau=1`, `?modifier=<id>`) ; `/referentiels/enseignants/affectations?annee=&cycle=&niveau=&specialite=&ue=&vue=matiere\|enseignant` ; `/referentiels/salles` (phase 3, non construite) |
| Profils et droits | Gestionnaire de scolarité (Écriture) ; responsable de la faculté (Validation des affectations) ; responsable des examens (Lecture) ; enseignant (Lecture de sa propre fiche et de ses affectations) |
| Fonctions | F-49, F-67 en phase 1 ; F-51 (effectifs) en phase 2 ; F-50 (salles) en phase 3 |
| Règles | RG-40 (un seul responsable en cours par matière ; affectation jamais supprimée) |
| Source | Dossier de conception 0.36, Livre 5, É-19 (pages 171 à 175) |
| Maquettes | `maquettes/E19-V10-enseignants.png`, `maquettes/E19-V43-affectations.png` (contient aussi V11 Salles, phase 3), `maquettes/E19-V48-fenetre-enseignant.png` |
| Tâches | T490 à T524 |

## 1. Liste des enseignants (maquette V10)

| Ordre | Élément | Détail exact |
|---|---|---|
| 1 | Fil d'Ariane | « Accueil / Paramétrage / Enseignants » |
| 2 | Titre et boutons | « Enseignants » ; à droite « Imprimer » (contour), « Exporter Excel » (contour), « Nouvel enseignant » (plein, icône personne +) |
| 3 | Carte de recherche | champ « Rechercher par nom, grade, département ou matière… » ; à droite « 42 enseignants · 38 actifs » |
| 4 | Tableau | colonnes : Nom et prénoms (« NGONO Paul »), Grade, Département, Matières de l'année (nombre), Volume horaire (« 96 h »), Compte (badge « Oui » vert ou « Non » or : compte utilisateur lié), Statut (badge « Actif » vert ou « Désactivé » rouge) |

Colonne « Effectif total » de la fiche : phase 2 (F-51) ; affichée si le serveur la renvoie.

### 1.1 Fenêtre de détail (V10, `FenetreDetail` lg, `?detail=<id>`)

| Élément | Détail exact |
|---|---|
| Titre | « NGONO Paul » + badge « Actif » ; dessous « Maître de conférences · Sciences Économiques · ENS-0142 » ; croix |
| Encart gris | quatre colonnes : Téléphone (« +237 677 42 18 09 »), Courriel, Compte utilisateur (« Oui (ngono.p) » en vert), Volume horaire total (« 96 h ») |
| Section | « Charge de l'enseignant · Année 2026-2027 » ; à droite « Total annuel : 96 h · 320 étudiants » |
| Tableau | Matière (« ECO3211 · Économie du développement », vert), Formation (« Licence 3 AED »), Rôle (badge « Resp. » or, « TD » gris), Groupe de TD (« Groupe A » ou « — »), Volume horaire (« 36 h »), Effectif (« 112 ») |
| Pied | « Fermer » ; à droite « Imprimer la charge » (contour) et « Modifier » (plein ; gestionnaire de scolarité) |

### 1.2 Fenêtre de création ou de modification (V48, `FenetreFormulaire` lg)

| Ordre | Élément | Détail exact |
|---|---|---|
| 1 | Titre | icône personne + « Nouvel enseignant » (ou « Modifier l'enseignant NGONO Paul ») |
| 2 | Bandeau de doublon | avertissement « ⚠ Un enseignant NGONO Paul existe déjà (ENS-0098). Est-ce la même personne ? » avec lien « Voir ENS-0098 » à droite ; affiché dès que nom et prénoms correspondent (`GET /enseignants?nom=&prenoms=`, 400 millisecondes après la frappe), non bloquant |
| 3 | Ligne 1 | « Identifiant de l'enseignant * » (« ENS-0142 »), « Nom * », « Prénoms * » |
| 4 | Ligne 2 | « Grade » (liste), « Département » (liste) |
| 5 | Ligne 3 | « Téléphone », « Courriel », interrupteur « Actif » |
| 6 | Encart « Compte utilisateur » | « Compte lié : **ngono.p** (ou Aucun compte) » ; bouton contour « Demander la création d'un compte » (ouvre É-20 pré-rempli pour l'administrateur : `POST /utilisateurs/demandes`) |
| 7 | Onglets | « Fiche » et « Affectations (en modification · lecture seule) » ; tableau Année, Matière, Formation, Rôle, Groupe, Volume, État (badge « Validée » ou « Proposée ») |
| 8 | Information | « ⓘ Un enseignant qui a des affectations ne peut pas être supprimé ; désactivez-le après avoir clôturé ses affectations. » |
| 9 | Pied | « Annuler », « Enregistrer » (icône disquette) |

| Champ | Validation | Message |
|---|---|---|
| Identifiant | forme ENS-NNNN, unique | « L'identifiant doit avoir la forme ENS-0142. » ; « L'identifiant ENS-0142 est déjà utilisé. » |
| Nom | obligatoire, majuscules forcées | — |
| Prénoms | obligatoire | — |
| Téléphone | format +237 | « Numéro de téléphone invalide. » |
| Courriel | adresse valide ou vide | « Adresse de courriel invalide. » |
| Actif → inactif | refusé si des affectations sont en cours | « Clôturez d'abord les affectations en cours de cet enseignant. » |

## 2. Affectation des enseignements (maquette V43)

### 2.1 En-tête et filtres

| Ordre | Élément | Détail exact |
|---|---|---|
| 1 | Fil d'Ariane | « Accueil / Paramétrage / Enseignants / Affectation des enseignements » |
| 2 | Titre | « Affectation des enseignements » |
| 3 | Barre de boutons | « Reprendre les affectations de 2025-2026 » (contour, icône historique ; gestionnaire de scolarité) ; « Imprimer la répartition des enseignements » (contour ; édition G-ENS, évolution ultérieure : désactivé avec la raison) ; « Exporter Excel » (contour) ; « Valider la sélection » (plein ; responsable de la faculté ; agit sur les lignes cochées) |
| 4 | Carte de filtres | « Année », « Cycle », « Niveau », « Spécialité » (« CCA – Comptabilité contrôle audit »), « UE » (« Toutes ») ; ligne de synthèse « 24 matières · 21 avec responsable · **3 sans responsable** (badge or) · 5 affectations à valider » |
| 5 | Contrôle segmenté (fiche) | « Par matière \| Par enseignant » au-dessus du tableau |

### 2.2 Tableau « Par matière » (gauche, environ 65 %)

Lignes de groupe par unité d'enseignement (fond vert pâle) : « UE ECO325 – Gestion d'entreprise et entrepreneuriat · 6 crédits · Semestre 6 ».

Colonnes : case à cocher (responsable de la faculté), Matière (code vert et intitulé sur deux lignes), Cr. (crédits), Responsable (nom, ou badge or « Sans responsable »), Autres intervenants (pastilles grises « TD groupe A · M. Eyenga », vertes « Co-intervenant · Dr. Ateba », ou « Aucun »), État (badge « Proposée » or ou « Validée » vert), Action (bouton « Affecter » ; plein sur la ligne sélectionnée, contour sinon).

### 2.3 Panneau « Affecter un enseignant » (droite, environ 35 %)

La maquette V43 place ce formulaire dans un panneau à droite de la page ; le texte de la fiche parle d'une fenêtre modale md. **Choix retenu, fidèle à la maquette** : panneau à droite, ouvert par « Affecter », état dans l'adresse (`?affecter=<matiereId>`). Question QW-06.

| Ordre | Élément | Détail exact |
|---|---|---|
| 1 | Titre | « Affecter un enseignant » ; dessous « ECO3251 · Entrepreneuriat et création d'entreprise » (gras) et « Licence 3 CCA · 3 crédits · UE ECO325 » |
| 2 | Champ | « Enseignant » : recherche sans accents (« Dr. Ateba Paul — Chargé de Cours (Sc. Gestion) ») |
| 3 | Champ | « Rôle » (« Responsable », « Co-intervenant », « Chargé de TD ») |
| 4 | Bandeau d'erreur (si rôle Responsable et responsable existant) | « ⓘ Cette matière a déjà un responsable (M. ATANGANA, depuis le 01/10/2026). Clôturez son affectation pour le remplacer. » |
| 5 | Ligne | « Groupe de TD » (liste « Tous (CM) », « Groupe A »…), « Volume horaire » (« 36 h ») |
| 6 | Champ | « Date de début » (date) |
| 7 | Case | « Affecter aussi dans les 4 autres spécialités de L3 qui ont cette matière » ; dessous la liste « AED, EMI, IES, MSO » ; cochée par défaut si la matière existe ailleurs |
| 8 | Pied | « Annuler », « Enregistrer l'affectation » (plein) |

| Champ | Obligatoire | Validation | Message |
|---|---|---|---|
| Enseignant | Oui | enseignant actif | « Choisissez un enseignant actif. » |
| Rôle | Oui | — | — |
| Volume horaire | Non | entier de 0 à 400 | « Volume horaire invalide. » |
| Date de début | Oui | dans l'année | « La date doit être comprise dans l'année académique. » |

### 2.4 Actions sur les affectations

| Action | Droit | Condition | Appel | Effet |
|---|---|---|---|---|
| Proposer (Enregistrer l'affectation) | F-67 E | — | `POST /affectations` `{ matiereId, enseignantId, role, groupeTd, volumeHoraire, dateDebut, etendreAuxSpecialites }` | lignes « Proposée » (une par formation si la case est cochée ; notification « 5 affectations proposées. ») |
| Valider la sélection | F-67 V | lignes « Proposée » cochées | `POST /affectations/valider` `{ ids, decision: 'VALIDER' }` | « Validée » |
| Refuser en lot | F-67 V | idem | `ConfirmationSensible` avec motif → `POST /affectations/valider` `{ ids, decision: 'REFUSER', motif }` | lignes retirées de l'état proposé |
| Remplacer | F-67 E | affectation validée en cours | fenêtre md : date de fin, `ChampMotif`, puis nouveau panneau d'affectation → `POST /affectations/{id}/cloturer` puis `POST /affectations` | ancienne clôturée, nouvelle proposée |
| Annuler | F-67 E | affectation proposée ou en cours | fenêtre md `ChampMotif` → `POST /affectations/{id}/annuler` | annulée, visible dans l'historique |
| Reprendre les affectations de l'année précédente | F-67 E | maquette de l'année présente | `ConfirmationSensible` → `POST /affectations/reprendre` `{ anneeSource, anneeCible }` | toutes « Proposée » |

Aucune action de suppression.

### 2.5 Vue « Par enseignant »

Tableau : Enseignant, Matières (nombre), Rôles, Volume horaire, Effectifs (phase 2) ; clic → fenêtre de détail de la section 1.1.

## 3. Données

| Clé | Route |
|---|---|
| `['enseignants', filtres]` | `GET /enseignants?q=&actif=` |
| `['enseignants', id]` | `GET /enseignants/{id}` (avec charge de l'année) |
| `['affectations', filtres]` | `GET /affectations?annee=&formation=&ue=` |

Invalidations : toute écriture sur les affectations invalide `['affectations']`, `['enseignants']`, `['formations', formationId, 'ues']` (le responsable s'affiche dans É-03) et `['tableau-de-bord']`.

## 4. Critères d'acceptation et tests

| Identifiant | Critère | Niveau | Titre du test |
|---|---|---|---|
| CA-E19-02 | L'enseignant ne voit que sa fiche | Unitaire + fonctionnel | « É-19 critère 2 — fiche de l'enseignant » |
| CA-E19-03 | Second responsable : message du serveur affiché dans le panneau | Unitaire | « É-19 critère 3 — responsable existant » |
| CA-E19-04 | Après clôture d'une affectation de chargé de TD, la matière disparaît de É-09 pour l'enseignant | Fonctionnel sur le vrai serveur | « É-19 critère 4 — périmètre après clôture » |
| CA-E19-05 | Case cochée sur ECO3251 : 5 affectations, une par formation | Unitaire (corps de la requête) + fonctionnel | « É-19 critère 5 — affectation étendue » |
| CA-E19-07 | « 3 matières sans responsable » signalé dans É-03, sans bloquer | Unitaire | « É-19 critère 7 — signal dans la maquette » |
| CA-E19-08 | Conformité à V10, V43, V48 | Fonctionnel (comparaison visuelle) | « É-19 critère 8 — maquettes V10 V43 V48 » |
| CA-E19-09 | Doublon nom et prénoms signalé sans bloquer | Unitaire | « É-19 critère 9 — doublon » |
| CA-E19-10 | Désactiver un enseignant avec affectations en cours refusé | Unitaire | « É-19 critère 10 — désactivation » |

Les critères 1 (effectifs) et 6 (responsable imprimé sur le procès-verbal selon la date) relèvent de la phase 2 et de l'édition.

## 5. Questions ouvertes

| Identifiant | Question |
|---|---|
| QW-06 | V43 montre le formulaire d'affectation dans un panneau à droite, alors que la règle 9 du cadre commun interdit les panneaux latéraux et que la fiche parle d'une fenêtre md. Hypothèse : panneau, comme la maquette |
