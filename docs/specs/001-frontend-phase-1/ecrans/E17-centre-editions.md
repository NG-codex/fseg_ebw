# Fiche É-17 — Centre des éditions

| Rubrique | Valeur |
|---|---|
| Route | `/editions?document=<TYPE>&…paramètres` ; vérification `?verifier=<reference>` |
| Profils et droits | Selon le document (catalogue ci-dessous) |
| Fonctions | F-41 (procès-verbal des notes par matière), F-43 (listes), F-44 (PDF et Excel) en phase 1 ; F-36, F-42 en phase 2 |
| Source | Dossier de conception 0.36, Livre 5, É-17 (pages 166 à 171) |
| Maquette | `maquettes/E17-V35-centre-editions.png` |
| Fiches des documents | `editions/*.md` |
| Tâches | T460 à T489 |

## 1. Objectif

Produire tous les documents en un seul endroit, avec en-tête et cartouche automatiques.

## 2. Interface (maquette V35)

| Ordre | Zone | Détail exact |
|---|---|---|
| 1 | Fil d'Ariane, titre | « Accueil / Éditions » ; « Éditions » ; en haut à droite champ « Vérifier un document » (icône loupe, texte indicatif « Référence imprimée, ex. FSEG-PV-2026-0142 ») — demandé par la fiche, non dessiné |
| 2 | Colonne gauche « Catalogue » (environ 25 %) | groupes avec titre gris : « Procès-verbaux » (« PV des notes », « PV semestriel de synthèse », « PV annuel de synthèse ») ; « Documents étudiant » (« Relevé de notes », « Fiche de préinscription ») ; « Listes » (« Autorisés », « Admis », « Liste des admis Licence », « Dettes », « Résultats retenus ») ; « Fiches du jury » (« Délibération note d'examen », « Statistiques annuelles des crédits »). Élément choisi sur fond vert pâle |
| 3 | Colonne centrale « Paramètres » | en-tête « Paramètres » + badge du document (« PV des notes ») ; champs selon le document (V35 : « Année académique », « Session » (« Normale – Semestre 1 »), « Formation » (« L1 SEG – Sciences éco. et gestion »), « Matière » (« MAE1406 – Macroéconomie »)) ; carte « Édition définitive » (case, « Retire la mention « PROVISOIRE » et horodate le document officiel. ») ; en bas « Générer le PDF » (plein) et « Imprimer » (contour) |
| 4 | Colonne droite « Aperçu · Page 1 » | badge du format (« A4 Paysage » ou « A4 Portrait ») ; image de la première page renvoyée par le serveur (`GET /editions/{id}/apercu.png`), mise à jour après « Générer le PDF » |
| 5 | Carte « Mes dernières éditions » (pleine largeur) | à droite « 4 documents récents » ; colonnes Document, Paramètres (« 2026-2027 · Normale S1 · L1 SEG · MAE1406 Macroéconomie »), Statut (badge « Provisoire » or, « Définitive » vert, « Interne » gris), Généré le (« 20/02/2027 à 14:18 »), Action (« ⤓ Télécharger PDF ») |

### 2.1 Catalogue de la phase 1

Le catalogue affiché vient de `GET /editions/catalogue` (filtré par droits sur le serveur). Les entrées des phases suivantes ne sont pas renvoyées en phase 1. Phase 1 :

| Libellé dans le catalogue | Groupe | Type | Profil qui édite | Paramètres | Formats | Fiche |
|---|---|---|---|---|---|---|
| PV des notes | Procès-verbaux | RESULTATS_MATIERE (gabarit G1) | Responsable des examens | année, session, formation, unité ou matière, langue, définitive | PDF, Excel | `editions/G1-pv-notes-matiere.md` |
| Liste des étudiants | Listes | LISTE_ETUDIANTS | Gestionnaire de scolarité | année, niveau, filière | PDF, Excel | `editions/listes-phase1.md` |
| Autorisés | Listes | LISTE_AUTORISES | Gestionnaire de scolarité | semestre, niveau, filière | PDF, Excel | idem |
| Moratoires | Listes | LISTE_MORATOIRES | Gestionnaire de scolarité | année, statut | PDF, Excel | idem (sous réserve de la question QW-08) |
| Notes de TD | Listes | NOTES_TD | Opérateur de saisie des en-têtes | matière | PDF | idem |
| Liste d'anonymats | Listes | LISTE_ANONYMATS | Responsable des examens | épreuve | PDF (confidentiel) | idem |
| Liste de notes par anonymat | Listes | LISTE_NOTES_ANONYMAT | Opérateur de saisie des notes | épreuve | PDF | idem |
| Liste des matières | Listes | LISTE_MATIERES | Gestionnaire de scolarité | année, formation, semestre | PDF, Excel | idem |

La liste des matières est bien en phase 1 (cahier d'analyse 0.27, édition E-18, colonne Phase « 1 ») : la question QW-04 est close. La liste des paiements (LISTE_PAIEMENTS, édition E-02) est classée en phase 3 par le cahier d'analyse, bien que le plan de réalisation du dossier de conception (tâche I1-10) en prépare le gabarit dès l'incrément 1 : elle n'est pas proposée en phase 1. La liste interne « En-têtes non rattachés » (édition E-26, phase 1) n'a pas de type de document dans le dossier de conception : elle s'imprime depuis l'écran É-10 (voir `editions/listes-phase1.md`, question QW-09).

## 3. Champs du formulaire de paramètres

Chaque type déclare ses paramètres dans la réponse du catalogue (`parametres: { nom, type, obligatoire, source }[]`). L'interface construit le formulaire à partir de cette déclaration ; les listes se remplissent depuis les routes du référentiel (`source`). Toujours présents : « Langue » (français, anglais, bilingue selon `languesPermises`) ; « Édition définitive » seulement si le type le permet et que l'utilisateur a le droit de validation.

« Édition définitive » : désactivée avec la raison tant que la session n'est pas dans un état qui la permet (« L'édition définitive exige une session délibérée, publiée ou verrouillée. ») — en phase 1, la session normale du semestre 1 publiée directement depuis Calculée est l'exception (RG-10, phase 2) : la case reste donc désactivée en phase 1, sauf décision contraire (question QW-05).

## 4. Actions

| Action | Appel | Effet |
|---|---|---|
| Générer le PDF | `POST /editions` `{ type, parametres, langue, definitif }` → `{ id, tacheId? }` | document court : aperçu et téléchargement immédiats ; document long (plus de 20 pages) : `Avancement` (« Génération du PV provisoire… 68 % ») par `GET /taches/{id}` toutes les 2 secondes, puis notification |
| Imprimer | même génération puis ouverture du PDF dans un nouvel onglet pour l'impression du navigateur | — |
| Télécharger (Mes dernières éditions) | `GET /editions/{id}/fichier` | téléchargement |
| Exporter Excel (types qui le permettent) | `POST /editions` avec `format: 'XLSX'` | téléchargement |
| Vérifier un document | `GET /editions/verification?reference=` | fenêtre md : type, paramètres, date d'édition, auteur, empreinte SHA-256 (64 caractères, copiable), bouton « Ouvrir le PDF archivé » ; référence inconnue : « Aucun document édité sous cette référence. » |

## 5. Données

| Clé | Route |
|---|---|
| `['editions', 'catalogue']` | `GET /editions/catalogue` |
| `['editions', 'recentes']` | `GET /editions?auteur=moi&limite=10` |
| `['taches', id]` | `GET /taches/{id}` (rafraîchie toutes les 2 secondes tant que l'état est EN_ATTENTE ou EN_COURS) |

## 6. Critères d'acceptation et tests

| Identifiant | Critère | Niveau | Titre du test |
|---|---|---|---|
| CA-E17-03 | Un profil ne voit que les documents qu'il peut éditer | Unitaire (rendu du catalogue) + fonctionnel par profil | « É-17 critère 3 — catalogue filtré » |
| CA-E17-04 | « Édition définitive » désactivée avec la raison selon l'état | Unitaire | « É-17 critère 4 — édition définitive » |
| CA-E17-08 | Le lancement propose la langue | Unitaire | « É-17 critère 8 — langue » |
| CA-E17-11 | Référence inconnue : « Aucun document édité sous cette référence. » ; référence connue : empreinte affichée | Unitaire | « É-17 critère 11 — vérification » |
| CA-E17-12 | Conformité à V35 (trois colonnes, catalogue groupé, aperçu, dernières éditions) | Fonctionnel (comparaison visuelle) | « É-17 critère 12 — maquette V35 » |
| CA-E17-13 | Document long : barre d'avancement puis notification | Unitaire | « É-17 critère 13 — tâche différée » |
| CA-E17-14 | Le formulaire de paramètres est construit depuis la déclaration du catalogue | Unitaire | « É-17 critère 14 — paramètres déclarés » |

## 7. Questions ouvertes

| Identifiant | Question |
|---|---|
| QW-04 | Close : la liste des matières est en phase 1 (édition E-18 du cahier d'analyse). |
| QW-08 | La liste des moratoires (LISTE_MORATOIRES) figure au catalogue du dossier de conception mais pas au tableau des éditions du cahier d'analyse : est-elle livrée en phase 1 avec l'onglet Moratoires de l'écran É-25 ? Hypothèse : oui. |
| QW-05 | En phase 1, le procès-verbal des notes par matière peut-il être édité en définitif (la publication relève de la phase 2) ? Hypothèse : provisoire seulement, la recette du 15/01/2027 portant sur un rapprochement avec SYGETU |
