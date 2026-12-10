# Contrats d'interface de programmation consommés par le frontend de la phase 1

| Élément | Valeur |
|---|---|
| Source de référence | Dossier de conception détaillée 0.36, Livre 8 « Interface de programmation » (pages 293 à 303) ; Livre 7 « Données » ; fiches d'écran de ce dossier |
| Emplacement des schémas | `packages/contrats/src/` (schémas Zod partagés avec le serveur) ; le frontend n'écrit aucun type d'échange à la main |
| Serveur fictif | `apps/web/src/mocks/handlers/` (Mock Service Worker), un fichier par ressource ; chaque gestionnaire valide sa réponse avec le schéma Zod avant de la renvoyer |
| Tâches | T050 à T099 (couche d'accès aux données, schémas, serveur fictif) |

## 1. Conventions communes

| Sujet | Règle | Source |
|---|---|---|
| Préfixe | toutes les routes sont préfixées par `/api/v1` ; le client `apps/web/src/api/client.ts` l'ajoute | Livre 8 |
| Format | JSON en entrée et en sortie ; fichiers en `multipart/form-data` (imports, logos) ; téléchargements en flux binaire | Livre 8 |
| Authentification | cookie de session `HttpOnly`, `Secure`, `SameSite=Strict`, posé par `POST /auth/connexion` ; le frontend n'a jamais accès au jeton ; toute requête part avec `credentials: 'include'` | É-01, menace M-02 |
| Expiration | 30 minutes d'inactivité ; une réponse 401 `NON_AUTHENTIFIE` renvoie vers `/connexion?retour=<adresse>&motif=expiree` | É-01 |
| Langue | le serveur rédige `message` dans la langue du compte, sinon d'après `Accept-Language` ; le client envoie `Accept-Language` égal à la langue de l'interface | Livre 8 |
| Libellés du référentiel | renvoyés avec deux intitulés `intitule` et `intituleEn` ; l'interface choisit selon la langue, avec repli sur `intitule` si `intituleEn` est vide | Livre 8, Q60 |
| Décimaux | les notes, crédits et montants circulent en **chaînes** décimales (`"11.95"`) pour éviter les erreurs d'arrondi ; l'affichage met une virgule et deux décimales | Livre 7 (type `Decimal`) |
| Dates | ISO 8601 (`2027-02-18T14:18:00+01:00`) ; affichage `JJ/MM/AAAA` et `hh:mm`, fuseau Africa/Douala | — |
| Concurrence | chaque ressource modifiable porte `version` (entier) ; une écriture envoie la version lue ; si elle a changé : 409 `VERSION_PERIMEE`, l'interface recharge la ligne et affiche « Cette donnée a été modifiée par un autre utilisateur. Elle a été rechargée. » | Livre 8 |
| Motif | toute action sensible envoie `motif` (10 caractères au moins), saisi dans `ConfirmationSensible` | règles d'interface du Livre 5 |
| Pagination | listes longues : paramètres `page` (à partir de 1), `taille` (50 par défaut), `tri` (`champ:asc` ou `champ:desc`) ; réponse `{ elements: T[], total: number, page: number, taille: number }` | proposition, question QA-01 |
| Tâches différées | une édition, un import, un calcul ou une sauvegarde renvoie `202 { tacheId }` ; l'interface interroge `GET /taches/{id}` toutes les 2 secondes tant que l'état vaut `EN_ATTENTE` ou `EN_COURS` | Livre 8 |
| Droits | chaque route déclare sa fonction et son niveau (L lecture, E écriture, V validation) ; le frontend cache ou désactive selon `GET /moi`, mais le serveur reste seul juge | constitution, article 2 |

### 1.1 Forme des erreurs et traitement dans l'interface

Schéma `ErreurApi = { code: string, message: string, champ?: string, params?: Record<string, unknown> }`.

| HTTP | Code | Traitement dans l'interface |
|---|---|---|
| 400 | `VALIDATION` | message sous le champ `champ` du formulaire ; sinon bandeau d'erreur de la fenêtre |
| 401 | `NON_AUTHENTIFIE` | vidage du cache TanStack Query, redirection vers `/connexion?retour=…&motif=expiree` |
| 403 | `DROIT_INSUFFISANT` | page « Accès refusé » pour une lecture ; notification d'erreur pour une action |
| 404 | `INTROUVABLE` | page « Introuvable » avec lien de retour |
| 409 | `ETAT_SESSION_INVALIDE` | notification avec le message du serveur ; invalidation de `['sessions', sessionId]` pour rafraîchir le badge d'état |
| 409 | `VERSION_PERIMEE` | rechargement de la ressource, message ci-dessus |
| 409 | `DOUBLON` | message sous le champ concerné |
| 409 | `RESPONSABLE_EXISTANT` | message dans la fenêtre d'affectation (É-19) |
| 422 | `REGLE_METIER` | message du serveur, tel quel, dans la fenêtre ou en notification |
| 422 | `MATIERE_ACQUISE` | cellule de grille en erreur avec le message du serveur |
| 5xx ou réseau | — | bandeau « Le serveur ne répond pas. Vos saisies non enregistrées sont conservées sur ce poste. » ; nouvel essai automatique pour les lectures (3 fois), jamais pour les écritures |

## 2. Catalogue des routes utilisées en phase 1

Colonne « Origine » : **Catalogue** = route du Livre 8 ; **Proposée** = route déduite d'une maquette ou d'un critère, absente du Livre 8, à confirmer par l'équipe serveur (liste en § 4).

### 2.1 Authentification et compte connecté

| Méthode et route | Droit | Écrans | Clé de requête | Invalide après succès | Origine |
|---|---|---|---|---|---|
| `POST /auth/connexion` `{ identifiant, motDePasse }` | public | É-01 | — | toutes (cache vidé puis `['moi']` chargé) | Catalogue |
| `POST /auth/deconnexion` | connecté | cadre commun | — | cache vidé | Catalogue |
| `POST /auth/mot-de-passe` `{ nouveauMotDePasse, confirmation }` | connecté | É-01 (V02) | — | `['moi']` | Catalogue |
| `GET /moi` → `Moi` | connecté | toutes | `['moi']` | — | Catalogue |
| `PATCH /moi/langue` `{ langue: 'fr' \| 'en' }` | connecté | cadre commun | — | `['moi']` puis toutes les clés (libellés du serveur) | Catalogue |
| `GET /etablissement/entete-public` | public | É-01 | `['etablissement', 'entete-public']` | — | Proposée |

### 2.2 Tableau de bord et contexte

| Méthode et route | Droit | Écrans | Clé | Invalide après succès | Origine |
|---|---|---|---|---|---|
| `GET /tableau-de-bord?annee=` | connecté (cartes filtrées par profil) | É-02 | `['tableau-de-bord', anneeId]` (rafraîchie toutes les 60 secondes) | — | Proposée |
| `GET /annees` | F-01 L | É-03, sélecteur de contexte | `['annees']` | — | Catalogue |
| `GET /formations?annee=` | F-02 L | É-03, sélecteur | `['formations', anneeId]` | — | Catalogue |
| `GET /formations/{id}/ues` | F-03 L | É-03, sélecteur, É-17 | `['formations', formationId, 'ues']` | — | Catalogue |
| `GET /sessions?annee=` | F-27 L | É-02, É-13, sélecteur | `['sessions', anneeId]` | — | Catalogue |
| `GET /sessions/{id}` | F-28 L | É-13, badge d'état partout | `['sessions', sessionId]` | — | Catalogue |
| `GET /taches/{id}` | droit de la fonction qui a lancé la tâche | É-05, É-08, É-13, É-17, É-20, É-27 | `['taches', id]` | à la fin : clé de la ressource produite | Catalogue |

### 2.3 Paramétrage de l'année (É-03, É-04, É-21, É-27)

| Méthode et route | Droit | Écran | Clé | Invalide | Origine |
|---|---|---|---|---|---|
| `POST /annees` | F-01 E | É-03 | — | `['annees']` | Catalogue |
| `POST /annees/{id}/valider` `{ motif? }` | F-01 V | É-03 | — | `['annees']` | Catalogue |
| `POST /annees/{id}/cloturer` `{ motif }` | F-01 V | É-03 | — | `['annees']` | Catalogue |
| `POST /formations` | F-02 E | É-03 | — | `['formations', anneeId]` | Catalogue |
| `POST /formations/{id}/ues` | F-03 E | É-03 | — | `['formations', formationId, 'ues']` | Catalogue |
| `PATCH /ues/{id}` `{ …, version }` | F-03 E | É-03 | — | idem | Catalogue |
| `POST /ues/{id}/matieres` | F-03 E | É-03 | — | idem | Catalogue |
| `PATCH /matieres/{id}` `{ …, version }` | F-03 E | É-03 | — | idem | Catalogue |
| `POST /formations/{id}/valider-maquette` | F-03 E | É-03 | — | idem, `['formations', anneeId]` | Catalogue |
| `GET /formations/{id}/maquette` | F-03 L | édition G1 | `['maquette', formationId]` | — | Proposée (peut être remplacée par `GET /formations/{id}/ues`, question QA-02) |
| `GET /jeux-regles?annee=` | F-05 L | É-04 | `['jeux-regles', anneeId]` | — | Catalogue |
| `POST /jeux-regles` | F-05 E | É-04 | — | `['jeux-regles', anneeId]` | Catalogue |
| `PATCH /jeux-regles/{id}` | F-05 E | É-04 | — | idem | Proposée |
| `POST /jeux-regles/{id}/soumettre` | F-05 E | É-04 | — | idem | Proposée |
| `POST /jeux-regles/{id}/valider` | F-05 V | É-04 | — | idem | Catalogue |
| `POST /jeux-regles/tester` | F-05 E | É-04 (simulateur « Tester ») | — | — | Proposée |
| `GET /jeux-regles/schema` | F-05 L | É-04 | `['jeux-regles', 'schema']` | — | Proposée |
| `GET /etablissement` | F-57 L | É-21 | `['etablissement']` | — | Catalogue |
| `GET /etablissement/versions` | F-57 L | É-21 | `['etablissement', 'versions']` | — | Catalogue |
| `POST /etablissement/versions` | F-57 E | É-21 | — | `['etablissement', 'versions']` | Catalogue |
| `POST /etablissement/versions/{id}/soumettre` | F-57 E | É-21 | — | idem | Catalogue |
| `POST /etablissement/versions/{id}/valider` | F-57 V | É-21 | — | idem, `['etablissement']`, `['etablissement', 'entete-public']` | Catalogue |
| `POST /etablissement/logos` (fichier) | F-57 E | É-21 | — | `['etablissement', 'versions']` | Catalogue |
| `POST /etablissement/apercu` | F-57 E | É-21 (aperçu de l'en-tête) | — | — | Proposée |
| `GET /parametrage/modele?annee=&contenu=VIDE\|ACTUEL&feuilles=&langue=` | F-71 E ou L | É-27 | — (téléchargement) | — | Catalogue |

### 2.4 Imports (É-05, É-27)

| Méthode et route | Droit | Écran | Clé | Invalide | Origine |
|---|---|---|---|---|---|
| `GET /imports?type=&statut=` | F-06, F-10, F-17, F-71 L | É-05, É-27 | `['imports', filtres]` | — | Proposée |
| `GET /imports/modeles/{type}` | même droit | É-05 | — (téléchargement) | — | Proposée |
| `POST /imports` (fichier, `type`, `anneeId`, `sessionId?`) → `202 { lotId, tacheId }` | même droit | É-05, É-27 | — | `['imports']` | Catalogue |
| `GET /imports/{id}` | même droit | É-05 | `['imports', lotId]` | — | Proposée |
| `POST /imports/{id}/correspondance` | même droit | É-05 | — | `['imports', lotId]` | Catalogue |
| `POST /imports/{id}/executer` | même droit | É-05, É-27 | — | `['imports']` et, selon le type : `['etudiants']`, `['notes-td', matiereId]`, `['formations']`, `['autorisations']` | Catalogue |
| `POST /imports/{id}/abandonner` | même droit | É-05, É-27 | — | `['imports']` | Proposée |
| `GET /imports/{id}/rejets.xlsx` | même droit | É-05 | — | — | Proposée |
| `GET /imports/{id}/rapport` | F-71 E ou L | É-27 | — | — | Catalogue |

### 2.5 Étudiants, autorisations et moratoires (É-06, É-08, É-25)

| Méthode et route | Droit | Écran | Clé | Invalide | Origine |
|---|---|---|---|---|---|
| `GET /etudiants?q=&annee=&niveau=&specialite=&statut=&sexe=&nationalite=&secours=&page=&tri=` | F-09 L | É-06 | `['etudiants', filtres]` | — | Catalogue |
| `GET /etudiants/{id}` | F-09 L | É-06 | `['etudiants', id]` | — | Catalogue |
| `PATCH /etudiants/{id}` (coordonnées, `version`) | F-08 E | É-06 (V49) | — | `['etudiants', id]`, `['etudiants']` | Catalogue |
| `POST /etudiants/secours` | F-08 E | É-06 (V49) | — | `['etudiants']` | Catalogue |
| `GET /journal?objet=ETUDIANT&id=` | F-55 L | É-06 (historique) | `['etudiants', id, 'historique']` | — | Catalogue |
| `GET /autorisations?annee=&semestre=&formation=` | F-15 L | É-08 | `['autorisations', anneeId, semestre, formationId]` | — | Catalogue |
| `GET /autorisations/export.xlsx?…` | F-44 E | É-08 | — | — | Proposée |
| `GET /moratoires?annee=&statut=` | F-61 L | É-25 | `['moratoires', filtres]` | — | Proposée |
| `POST /inscriptions/{id}/moratoires` | F-61 E | É-25 | — | `['moratoires']`, `['autorisations']` | Catalogue |
| `POST /moratoires/{id}/valider` | F-61 V | É-25 | — | idem | Catalogue |
| `POST /moratoires/{id}/refuser` `{ motif }` | F-61 V | É-25 | — | idem | Proposée |
| `POST /moratoires/{id}/annuler` `{ motif }` | F-61 V | É-25 | — | idem | Catalogue |

### 2.6 Évaluations de la session (É-09 à É-14)

| Méthode et route | Droit | Écran | Clé | Invalide | Origine |
|---|---|---|---|---|---|
| `GET /matieres/{id}/notes-td` | F-16 L | É-09 | `['notes-td', matiereId]` | — | Catalogue |
| `PUT /matieres/{id}/notes-td/{inscriptionId}` `{ presence, controleContinu, version, motif? }` | F-16 E | É-09 | — | ligne mise à jour dans `['notes-td', matiereId]` (mise à jour optimiste puis confirmation) | Catalogue |
| `GET /matieres/{id}/notes-td/{inscriptionId}/versions` | F-16 L | É-09 (historique d'une cellule) | `['notes-td', matiereId, inscriptionId, 'versions']` | — | Proposée |
| `POST /matieres/{id}/notes-td/valider` | F-18 V | É-09 | — | `['notes-td', matiereId]`, `['sessions', sessionId]` | Catalogue |
| `GET /sessions/{id}/epreuves` | F-20 L | É-10, É-11, É-12 | `['sessions', sessionId, 'epreuves']` | — | Catalogue |
| `GET /epreuves/{id}/copies` (vue des en-têtes, responsable des examens : avec identité) | F-20 L | É-10 | `['epreuves', id, 'copies']` | — | Catalogue |
| `GET /epreuves/{id}/copies?vue=notes` → `CopieAnonyme[]` | F-23 L | É-11 | `['epreuves', id, 'notes']` | — | Catalogue (paramètre `vue` proposé) |
| `GET /epreuves/{id}/inscrits?matricule=` | F-20 E | É-10 | `['epreuves', id, 'inscrits', matricule]` (sans cache) | — | Proposée |
| `POST /epreuves/{id}/copies` `{ numeroAnonymat, matricule }` | F-20 E | É-10 | — | `['epreuves', id, 'copies']`, `['epreuves', id, 'compteurs']` | Catalogue |
| `PUT /epreuves/{id}/intervalle` `{ debut, fin }` | F-20 E | É-10 | — | `['epreuves', id]` | Proposée |
| `POST /copies/{id}/annuler` `{ motif }` | F-20 V | É-10 | — | `['epreuves', epreuveId, 'copies']` | Catalogue |
| `POST /copies/{id}/rattacher` `{ inscriptionId, motif }` | F-20 V | É-10 | — | idem | Proposée |
| `PUT /copies/{id}/note` `{ note, absent, version, motif? }` | F-23 E | É-11, É-12 (correction par le responsable des examens) | — | ligne dans `['epreuves', epreuveId, 'notes']` | Catalogue |
| `POST /epreuves/{id}/pointage-associations` | F-25 E | É-10, É-12 | — | `['sessions', sessionId, 'controle']` | Catalogue |
| `POST /epreuves/{id}/pointage-notes` | F-25 V | É-12 | — | idem | Catalogue |
| `POST /sessions/{id}/controler` | F-25 V | É-12 | — | `['sessions', sessionId]`, `['sessions', anneeId]`, `['tableau-de-bord']` | Catalogue |
| `POST /sessions/{id}/renvoyer-saisie` `{ motif }` | F-25 V | É-12 | — | idem | Catalogue |
| `POST /sessions/{id}/lever-anonymat` `{ motif, confirmation: 'LEVER' }` | F-26 E | É-12 | — | idem, `['epreuves']` | Catalogue |
| `POST /sessions` | F-27 E | É-13 | — | `['sessions', anneeId]` | Proposée (absente du Livre 8 : la création de la session normale n'y figure pas, question QA-03) |
| `POST /sessions/{id}/calculer` → `202 { tacheId }` | F-27 E | É-13 | — | `['sessions', sessionId]`, `['sessions', sessionId, 'resultats']`, `['tableau-de-bord']` | Catalogue |
| `GET /sessions/{id}/resultats?formation=&ue=&matiere=` | F-29 L | É-14 | `['sessions', sessionId, 'resultats', filtres]` | — | Catalogue |
| `GET /sessions/{id}/resultats/export.xlsx?matiere=` | F-44 E | É-14 | — | — | Proposée |

### 2.7 Éditions (É-17, fiches d'édition)

| Méthode et route | Droit | Écran | Clé | Invalide | Origine |
|---|---|---|---|---|---|
| `GET /editions/catalogue` | F-44 L | É-17 | `['editions', 'catalogue']` | — | Catalogue |
| `POST /editions` `{ type, parametres, langue, definitive?, format }` → `202 { editionId, tacheId }` | selon le type : F-19, F-22, F-24, F-41, F-42 ou F-43 E | É-08, É-09, É-10, É-11, É-14, É-17, É-25, É-03 | — | `['editions', 'recentes']` | Catalogue |
| `GET /editions/{id}` | F-44 L | É-17 | `['editions', id]` | — | Catalogue |
| `GET /editions?auteur=moi&limite=10` | F-44 L | É-17 (« Mes dernières éditions ») | `['editions', 'recentes']` | — | Proposée |
| `GET /editions/{id}/fichier` | F-44 L | É-17 et boutons d'impression | — (téléchargement) | — | Proposée |
| `GET /editions/{id}/apercu.png` | F-44 L | É-17 (aperçu) | — | — | Proposée |
| `GET /editions/verification?reference=` | F-44 L | É-17 (« Vérifier un document ») | `['editions', 'verification', reference]` | — | Catalogue |

### 2.8 Enseignants et affectations (É-19)

| Méthode et route | Droit | Écran | Clé | Invalide | Origine |
|---|---|---|---|---|---|
| `GET /enseignants?q=&actif=` | F-49 L | É-19 | `['enseignants', filtres]` | — | Catalogue |
| `GET /enseignants/{id}` | F-49 L | É-19 | `['enseignants', id]` | — | Proposée |
| `POST /enseignants` | F-49 E | É-19 (V48) | — | `['enseignants']` | Catalogue |
| `GET /affectations?annee=&formation=&ue=` | F-67 L | É-19 | `['affectations', filtres]` | — | Catalogue |
| `POST /affectations` | F-67 E | É-19 | — | `['affectations']`, `['formations', formationId, 'ues']` | Catalogue |
| `POST /affectations/valider` `{ ids, decision, motif? }` | F-67 V | É-19 | — | idem | Catalogue |
| `POST /affectations/{id}/cloturer` | F-67 E | É-19 | — | idem | Catalogue |
| `POST /affectations/{id}/annuler` `{ motif }` | F-67 E | É-19 | — | idem | Catalogue |
| `POST /affectations/reprendre` | F-67 E | É-19 | — | idem | Catalogue |
| `POST /utilisateurs/demandes` | F-49 E | É-19 (demande de compte pour un enseignant) | — | — | Proposée |

### 2.9 Comptes, journal et système (É-20)

| Méthode et route | Droit | Écran | Clé | Invalide | Origine |
|---|---|---|---|---|---|
| `GET /utilisateurs?q=&profil=&statut=` | F-52 L | É-20 | `['utilisateurs', filtres]` | — | Catalogue |
| `GET /utilisateurs/{id}` | F-52 L | É-20 (V52) | `['utilisateurs', id]` | — | Proposée |
| `POST /utilisateurs` | F-52 E | É-20 (V47) | — | `['utilisateurs']` | Catalogue |
| `PATCH /utilisateurs/{id}` | F-52 E | É-20 | — | `['utilisateurs', id]`, `['utilisateurs']` | Catalogue |
| `DELETE /utilisateurs/{id}` `{ motif }` | F-52 E | É-20 | — | `['utilisateurs']` | Catalogue |
| `POST /utilisateurs/{id}/desactiver` `{ motif }` | F-52 E | É-20 | — | idem | Catalogue |
| `POST /utilisateurs/{id}/activer` | F-52 E | É-20 | — | idem | Catalogue |
| `POST /utilisateurs/{id}/mot-de-passe` | F-52 E | É-20 | — | — | Catalogue |
| `POST /utilisateurs/{id}/debloquer` | F-52 E | É-20 | — | `['utilisateurs', id]` | Catalogue |
| `POST /utilisateurs/{id}/affectations` `{ profil, perimetre, motif? }` | F-53 E | É-20 | — | `['utilisateurs', id]` | Catalogue |
| `POST /affectations-profils/{id}/valider` | F-53 V | É-20 (cumul sous condition) | — | idem | Proposée |
| `GET /habilitations` | F-53 L | É-20 | `['habilitations']` | — | Proposée |
| `GET /journal?du=&au=&utilisateur=&action=&objet=&page=` | F-55 L | É-20 (V38) | `['journal', filtres]` | — | Catalogue |
| `POST /sauvegardes` → `202 { tacheId }` | F-56 E | É-20 (page système) | — | `['sante']` | Catalogue |
| `GET /sante` | public | É-20 (page système) | `['sante']` | — | Catalogue |

## 3. Schémas Zod principaux (`packages/contrats`)

Les formes ci-dessous fixent ce que le frontend lit. Les noms de champs suivent le Livre 7 ; un champ marqué « proposé » est à confirmer.

```ts
// Compte connecté
Moi = z.object({
  id: z.string().uuid(),
  nom: z.string(), prenoms: z.string(),
  langue: z.enum(['fr', 'en']),
  doitChangerMotDePasse: z.boolean(),
  profils: z.array(z.object({
    code: z.enum(['ADM', 'GS', 'OSE', 'OSN', 'RE', 'SJ', 'ENS', 'RF']),
    libelle: z.string(), libelleEn: z.string(),
    perimetre: z.object({ formations: z.array(z.string()).optional() }).optional(),
  })),
  droits: z.record(z.string() /* F-xx */, z.array(z.enum(['L', 'E', 'V']))),
  phaseLivree: z.number().int().min(1).max(3), // proposé : masque les entrées des phases suivantes
});

EtatSession = z.enum(['OUVERTE', 'SAISIE', 'CONTROLEE', 'ANONYMAT_LEVE', 'CALCULEE',
  'PV_PROVISOIRE', 'DELIBEREE', 'PUBLIEE', 'VERROUILLEE']);

Session = z.object({
  id: z.string(), anneeId: z.string(), semestre: z.union([z.literal(1), z.literal(2)]),
  type: z.enum(['NORMALE', 'RATTRAPAGE']), etat: EtatSession, version: z.number().int(),
  frise: z.array(z.object({ etat: EtatSession, date: z.string().nullable(), par: z.string().nullable() })),
});

Tache = z.object({
  id: z.string(), etat: z.enum(['EN_ATTENTE', 'EN_COURS', 'TERMINEE', 'ECHEC']),
  pourcentage: z.number().min(0).max(100),
  resultat: z.unknown().optional(), erreur: ErreurApi.optional(),
});

// Saisie des notes par anonymat : aucune identité, schéma strict
CopieAnonyme = z.object({
  id: z.string(), numeroAnonymat: z.string().regex(/^\d{4}$/),
  note: z.string().nullable(), absent: z.boolean(), version: z.number().int(),
}).strict();

LigneNoteTd = z.object({
  inscriptionId: z.string(), matricule: z.string(), nom: z.string(), prenoms: z.string(),
  presence: z.string().nullable(), controleContinu: z.string().nullable(),
  total: z.string().nullable(), version: z.number().int(),
  etat: z.enum(['VIDE', 'SAISIE', 'ERREUR', 'MATIERE_ACQUISE']),
});

Edition = z.object({
  id: z.string(), type: TypeDocument, parametres: z.record(z.unknown()),
  langue: z.enum(['fr', 'en', 'bilingue']), definitive: z.boolean(),
  statut: z.enum(['PROVISOIRE', 'DEFINITIVE', 'INTERNE']),
  reference: z.string().nullable(), empreinte: z.string().nullable(),
  creeLe: z.string(), tacheId: z.string().nullable(),
});

ErreurApi = z.object({ code: z.string(), message: z.string(),
  champ: z.string().optional(), params: z.record(z.unknown()).optional() });

Page = <T>(element: T) => z.object({ elements: z.array(element), total: z.number().int(),
  page: z.number().int(), taille: z.number().int() });
```

Les formes propres à chaque écran (tableau de bord, maquette, résultats, autorisations, moratoires, comptes, établissement, imports) sont décrites dans la section « Données » ou « Actions » de chaque fiche ; elles deviennent un schéma de `packages/contrats/src/<ressource>.ts` lors des tâches T050 à T099.

## 4. Routes proposées à faire confirmer par l'équipe serveur

| Route | Pourquoi le frontend en a besoin | Écran |
|---|---|---|
| `GET /etablissement/entete-public` | afficher le bloc d'identité sur la page de connexion, avant authentification | É-01 |
| `GET /tableau-de-bord?annee=` | une seule requête pour les cartes du profil (sinon une requête par carte) | É-02 |
| `GET /formations/{id}/maquette` | aperçu du cartouche du procès-verbal (peut être `GET /formations/{id}/ues`) | G1 |
| `PATCH /jeux-regles/{id}`, `POST /jeux-regles/{id}/soumettre` | brouillon et circuit de validation montrés par la maquette V09 | É-04 |
| `POST /jeux-regles/tester`, `GET /jeux-regles/schema` | simulateur « Tester » et listes de valeurs permises | É-04 |
| `POST /etablissement/apercu` | aperçu de l'en-tête avant soumission | É-21 |
| `GET /imports`, `GET /imports/{id}`, `GET /imports/modeles/{type}`, `GET /imports/{id}/rejets.xlsx`, `POST /imports/{id}/abandonner` | historique, reprise, modèle et rejets de l'assistant | É-05, É-27 |
| `GET /autorisations/export.xlsx` | bouton « Exporter (Excel) » | É-08 |
| `GET /moratoires`, `POST /moratoires/{id}/refuser` | tableau des moratoires et refus par le Doyen | É-25 |
| `GET /matieres/{id}/notes-td/{inscriptionId}/versions` | historique d'une cellule | É-09 |
| `GET /epreuves/{id}/inscrits?matricule=` | encart d'identification pendant la saisie des en-têtes | É-10 |
| `PUT /epreuves/{id}/intervalle`, `POST /copies/{id}/rattacher` | intervalle de numéros d'anonymat ; rattachement d'un en-tête | É-10 |
| `POST /sessions` | création de la session normale par le responsable des examens | É-13 |
| `GET /sessions/{id}/resultats/export.xlsx` | export des résultats | É-14 |
| `GET /editions`, `GET /editions/{id}/fichier`, `GET /editions/{id}/apercu.png` | « Mes dernières éditions », téléchargement, aperçu | É-17 |
| `GET /enseignants/{id}`, `POST /utilisateurs/demandes` | fiche d'un enseignant ; demande de compte | É-19 |
| `GET /utilisateurs/{id}`, `POST /affectations-profils/{id}/valider`, `GET /habilitations` | détail d'un compte ; cumul sous condition ; libellés des profils | É-20 |
| type de document `LISTE_EN_TETES_NON_RATTACHES` | impression interne des en-têtes non rattachés (question QW-09) | É-10 |

## 5. Questions ouvertes

| Identifiant | Question | Hypothèse retenue |
|---|---|---|
| QA-01 | Forme de la pagination (le Livre 8 n'en parle pas) | `{ elements, total, page, taille }` |
| QA-02 | Route de la maquette d'une formation pour l'aperçu du procès-verbal | réutiliser `GET /formations/{id}/ues` |
| QA-03 | Qui crée la session normale et par quelle route ? | `POST /sessions` par le responsable des examens |
| QA-04 | `GET /moi` renvoie-t-il la phase livrée (`PHASE_LIVREE` de l'intégration continue) pour masquer les entrées des phases suivantes ? | oui, champ `phaseLivree` |
