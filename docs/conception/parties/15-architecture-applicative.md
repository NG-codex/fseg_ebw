### 3.1 Vue en composants

Le diagramme suivant montre les composants logiciels, leurs interfaces et leurs dépendances. Une flèche pointillée signifie « utilise » ; aucune dépendance ne remonte d'une couche basse vers une couche haute.

```plantuml
@startuml
skinparam shadowing false
skinparam defaultFontName Arial
skinparam defaultFontSize 12
skinparam componentBackgroundColor #F7F7F7
skinparam componentBorderColor #1A4A2E
skinparam packageBorderColor #595959
skinparam nodesep 25
skinparam ranksep 35

package "Navigateur (apps/web)" as WEB {
  [Pages par écran É-xx] as PAGES
  [Composants partagés\n(grilles, fenêtres modales)] as COMP
  [Accès aux données\n(TanStack Query)] as QUERY
}
package "Partagé (packages/contrats)" as PART {
  [Schémas Zod, types,\ncatalogues fr / en] as ZOD
}
package "Serveur d'application (apps/api)" as API {
  [Pipeline HTTP\n(session, droits, validation, erreurs)] as HTTP
  [Modules métier\n(un dossier par module)] as METIER
  [Éditions\n(gabarits + Chromium)] as EDIT
  [Imports, exports\n(ExcelJS)] as IMP
  [Travailleur des\ntâches différées] as WORKER
  [Audit\n(journal chaîné)] as AUDIT
  [Accès aux données\n(Prisma)] as PRISMA
}
package "Moteur (packages/calcul)" as MOT {
  [Fonctions pures\nRG-01 à RG-30] as CALC
}
database "PostgreSQL 16" as PG
[Traduction locale\n(LibreTranslate)] as TRAD

PAGES -down-> COMP
PAGES -down-> QUERY
QUERY .right.> ZOD
QUERY -down-> HTTP : HTTPS /api/v1
HTTP .right.> ZOD
HTTP -down-> METIER
METIER -down-> AUDIT
METIER -down-> PRISMA
METIER .right.> CALC
METIER .left.> TRAD
EDIT -down-> METIER
IMP -down-> METIER
WORKER -right-> EDIT
WORKER -right-> IMP
AUDIT -down-> PRISMA
PRISMA -down-> PG
@enduml
```

### 3.2 Organisation interne d'un module du serveur

Chaque module métier de `apps/api/src/<module>/` a la même anatomie, pour qu'un développeur qui en connaît un les connaisse tous.

| Fichier | Rôle | Règle |
| --- | --- | --- |
| `<module>.controller.ts` | Routes HTTP du module, décorées par `@Droit('F-xx', droit)` (droit E, V ou L) | Aucune logique métier ; appelle un seul service par route |
| `<module>.service.ts` | Cas d'utilisation : contrôles métier, transaction, appel du moteur, journal | Toute écriture passe par `prisma.$transaction` avec le journal dans la même transaction |
| `<module>.requetes.ts` | Requêtes Prisma propres au module (lecture et écriture de ses tables) | Seul fichier du module qui touche ses tables ; les autres modules passent par son service |
| `<module>.etats.ts` | États permis pour chaque action (machine d'états de la session, du dossier, de l'affectation…) | Une action hors état lève `ETAT_SESSION_INVALIDE` ou `ETAT_INVALIDE` (409) |
| `dto/` | Schémas Zod importés de `packages/contrats` | Le même schéma valide le formulaire dans le navigateur et la requête dans l'API |
| `<module>.spec.ts` | Tests unitaires du service ; tests d'habilitation des routes | Une route sans test d'habilitation fait échouer l'intégration continue |

**Dépendances entre modules** (le sens de la flèche est « peut appeler le service de ») :

| Module | Peut appeler |
| --- | --- |
| `preinscription` | `parametrage`, `etudiants`, `audit` |
| `inscriptions` | `parametrage`, `etudiants`, `parcours`, `audit` |
| `parcours` | `parametrage`, `inscriptions` (lecture), `audit` |
| `evaluations` | `sessions`, `parcours` (lecture), `audit` |
| `sessions` | `evaluations` (lecture), moteur de calcul, `audit` |
| `deliberations`, `requetes` | `sessions`, moteur de calcul, `audit` |
| `editions`, `statistiques` | tous les modules, en lecture seule, par leurs services |
| `imports` | le module cible de l'import (`etudiants`, `evaluations`, `parametrage`) |
| `audit` | aucun (module feuille) |

Ces règles sont vérifiées à chaque intégration par un contrôle des dépendances (dependency-cruiser) : un import interdit fait échouer la construction.

### 3.3 Traitement d'une requête d'écriture

Toutes les écritures suivent le même chemin ; l'exemple est l'enregistrement d'une note d'examen par l'opérateur des notes.

```mermaid
sequenceDiagram
  autonumber
  participant N as Navigateur
  participant X as Nginx
  participant G as Pipeline HTTP
  participant S as Service evaluations
  participant B as PostgreSQL
  N->>X: PUT /api/v1/copies/{id}/note { note, version }
  X->>G: requête (HTTPS terminé, taille ≤ 20 Mo)
  G->>G: session valide ? compte ACTIF ? (sinon 401)
  G->>G: droit F-23 E dans le périmètre ? (sinon 403)
  G->>G: schéma Zod (sinon 400 VALIDATION, champ en erreur)
  G->>S: enregistrerNote(copie, note, version, contexte)
  S->>B: BEGIN
  S->>B: lire épreuve et session (état SAISIE ou CONTROLEE ?)
  S->>B: insérer NoteExamen version n+1 (contrôle de version)
  S->>B: insérer JournalAudit chaîné (même transaction)
  S->>B: COMMIT
  S-->>G: copie mise à jour (sans identité)
  G-->>N: 200 { copie, version }
  Note over S,B: Toute erreur annule la transaction : ni note ni journal
```

Le contexte de la requête (utilisateur, profil actif, poste, langue, identifiant de corrélation) est porté par un stockage local à la requête (`AsyncLocalStorage`) ; le service d'audit le lit sans qu'on ait à le passer de fonction en fonction.

### 3.4 Transactions, concurrence et verrous

Plusieurs agents travaillent en même temps, surtout en période d'examens. Chaque situation de concurrence a un mécanisme précis :

| Situation | Risque | Mécanisme | Effet pour l'utilisateur |
| --- | --- | --- | --- |
| Deux agents modifient le même élément (dossier, matière, compte) | Écraser la modification de l'autre | Verrou optimiste : chaque élément porte `version` ; la mise à jour échoue si la version a changé | Message « Cet élément a été modifié par X à 10 h 42 » ; la fenêtre propose de recharger sans perdre la saisie |
| Attribution du matricule | Deux matricules identiques | Ligne `CompteurMatricule` verrouillée (`SELECT … FOR UPDATE`) dans la transaction de validation (algorithme A8) | Aucun ; l'attente dure quelques millisecondes |
| Saisie des en-têtes d'une même épreuve par deux postes | Même anonymat ou même matricule associés deux fois | Contraintes uniques en base (épreuve + anonymat ; épreuve + inscription) | Message immédiat sur la ligne en conflit |
| Calcul d'une session | Deux calculs simultanés, résultats mélangés | Verrou consultatif PostgreSQL par session (`pg_advisory_xact_lock`) ; une seule `ExecutionCalcul` à la fois | « Un calcul est déjà en cours, lancé par X » |
| Changement d'état d'une session (levée, publication, verrouillage) | Action sur une session dont l'état vient de changer | Même verrou consultatif + relecture de l'état dans la transaction | Message expliquant l'état actuel |
| Enregistrement d'un reçu bancaire | Même reçu utilisé deux fois | Contrainte unique (banque + numéro) | « Ce reçu est déjà enregistré pour l'étudiant … » |
| Synchronisation hors ligne et remises (suspendue) | Envoi répété après une coupure | Idempotence : `idLocal` unique, `PUT` des remises rejouable sans effet de bord | Aucun |

Niveau d'isolation : `READ COMMITTED` (valeur par défaut de PostgreSQL) ; les cas sensibles ci-dessus reposent sur des verrous explicites et des contraintes, pas sur un niveau d'isolation plus strict qui provoquerait des échecs aléatoires.

### 3.5 Gestion des erreurs

Le serveur ne renvoie jamais de pile d'appels ni de message technique. Toute erreur a la forme `{ code, message, champ?, params?, correlation, categorie, reessayable }` ; `code` est stable et sert aux tests et au journal, `message` est traduit dans la langue de l'utilisateur, `categorie` (tirée du statut) et `reessayable` guident l'affichage sans connaître chaque code ; `champ` est toujours un nom de champ de l'API, jamais une colonne de la base. La liste complète des codes, avec statut, catégorie et caractère réessayable, est en partie 70 (« Format des erreurs »).

| Code | HTTP | Cas typique | Comportement de l'interface |
| --- | --- | --- | --- |
| `VALIDATION` | 400 | Champ obligatoire vide, format ou borne non respecté | Message sous le champ concerné, la fenêtre reste ouverte |
| `NON_AUTHENTIFIE` | 401 | Session expirée, identifiant ou mot de passe faux (message neutre) | Retour à la connexion, puis à la page demandée |
| `COMPTE_INACTIF` | 403 | Compte désactivé ou supprimé | « Ce compte n'est pas actif ; adressez-vous à l'administrateur » |
| `DROIT_INSUFFISANT` | 403 | Fonction non permise au profil ou hors périmètre | Message « Vous n'avez pas le droit de … » ; journalisé |
| `INTROUVABLE` | 404 | Élément supprimé logiquement ou identifiant faux | Message et retour à la liste |
| `VERSION_PERIMEE` | 409 | Modification concurrente | Proposition de recharger |
| `ETAT_SESSION_INVALIDE`, `ETAT_INVALIDE` | 409 | Action interdite dans l'état actuel (note après publication…) | Message donnant l'état et l'action attendue |
| `DOUBLON` | 409 | Reçu, matricule, code ou association déjà existant | Message citant l'élément existant |
| `PROFILS_INCOMPATIBLES` | 409 | Cumul interdit (OSE et OSN…) | Message citant la règle |
| `CONTROLE_MANQUANT` | 409 | Levée d'anonymat sans double contrôle, publication sans PV définitif | Liste des contrôles manquants |
| `FICHIER_INVALIDE` | 422 | Classeur au mauvais modèle, colonnes absentes | Rapport d'analyse |
| `TROP_VOLUMINEUX` | 413 | Fichier au-delà de la limite | Message avec la taille maximale |
| `TROP_DE_TENTATIVES` | 429 | Échecs de connexion répétés | Heure de déblocage |
| `CONFLIT_CONCURRENT` | 409 | Deux écritures simultanées sur les mêmes données (conflit d'écriture, interblocage) | Rien n'est enregistré ; l'utilisateur (ou l'interface, une fois) renvoie la demande |
| `REFERENCE_INVALIDE` | 409 | Élément lié disparu entre l'affichage et l'envoi | Proposition de recharger |
| `SERVICE_INDISPONIBLE` | 503 | Base injoignable, connexion coupée, serveur surchargé | « Réessayez dans quelques instants » ; rien n'est enregistré |
| `ERREUR_INTERNE` | 500 | Défaut imprévu | « Une erreur est survenue (référence 7F3A…) » ; la référence permet à l'administrateur de retrouver la trace technique |

Les anomalies du moteur de calcul (`NOTE_MANQUANTE`, `REGLE_NON_DEFINIE`, `PROGRAMME_NON_VALIDE`…) ne sont pas des erreurs HTTP : le calcul renvoie 200 avec la liste des anomalies, bloquantes ou non, affichée dans l'écran de calcul (É-13).

### 3.6 Organisation de l'interface web

| Élément | Organisation |
| --- | --- |
| Routes | Une route par écran (`/sessions/:id/notes` pour É-11…), chargée à la demande (découpage du code par écran) ; un garde de route masque les écrans non permis au profil actif |
| Gabarit | Menu latéral construit à partir des droits renvoyés par `GET /moi`, jamais à partir d'une liste de profils écrite dans le code |
| Données du serveur | TanStack Query : une clé par ressource (`['sessions', id, 'copies']`), invalidation ciblée après chaque écriture ; aucune donnée métier dupliquée dans un état global |
| Fenêtres modales | État reflété dans l'adresse (`?detail=42`, `?nouveau=1`) : rafraîchir ou partager le lien rouvre la fenêtre (règle 9 du cadre commun des écrans) |
| Formulaires | Mantine Form avec le schéma Zod de `packages/contrats` : mêmes règles qu'au serveur, messages traduits ; garde « modifications non enregistrées » |
| Grilles de saisie en masse | TanStack Table virtualisée (plusieurs centaines de lignes sans ralentir) ; Entrée passe à la ligne suivante, Tab au champ suivant ; enregistrement ligne par ligne avec un indicateur (en cours, enregistré, erreur) ; une ligne en erreur reste éditable sans bloquer les autres |
| Erreurs | Erreur de champ sous le champ ; erreur d'état ou de concurrence en haut de la fenêtre ; erreur interne en notification avec sa référence |
| Langue | react-i18next ; changement de langue sans recharger la page ; formats de nombres et de dates selon la langue |
| Accessibilité | Navigation complète au clavier, focus visible, contrastes de la charte, libellés associés à chaque champ |

### 3.7 Langues et textes bilingues

| Texte | Source | Langue affichée |
| --- | --- | --- |
| Interface (boutons, titres, messages) | Catalogues `fr.json` et `en.json` de `packages/contrats` | Langue choisie par l'utilisateur |
| Messages d'erreur de l'API | Mêmes catalogues, par le code d'erreur | Langue du compte, sinon `Accept-Language`, sinon français |
| Référentiel (cycles, niveaux, UE, matières) | Deux colonnes en base (`libelleFr`, `libelleEn`) ; table `Traduction` pour l'origine (glossaire, moteur, saisie) | Langue de l'utilisateur ; à défaut, la langue d'origine |
| Documents (PV, relevés) | Gabarits bilingues par construction ; libellés des catalogues | Selon le type de document (Q59) |
| Données saisies (noms, motifs) | Telles que saisies | Jamais traduites |

Un contrôle de l'intégration continue vérifie que chaque clé existe dans les deux catalogues.

### 3.8 Production des éditions PDF

1. **Demande** : l'utilisateur choisit le document et ses paramètres ; pour un grand document (PV d'un niveau, relevés d'une promotion), une `TacheDifferee` est créée et l'écran affiche l'avancement.
2. **Données** : le service `editions` lit les données par les services des modules, après le filtre des résultats retenus (invariant 14) ; il calcule le cartouche (effectifs, statistiques, références).
3. **Gabarit** : gabarit HTML sans logique de calcul (`gabarits/<type>.html`) ; en-tête et pied de page injectés depuis la version en vigueur de l'établissement ; feuille de style d'impression A4 (marges, saut de page, répétition des en-têtes de tableau).
4. **Rendu** : Chromium sans interface (Playwright) imprime en PDF ; un navigateur est gardé ouvert et réutilisé, une page par document.
5. **Archivage** : pour un document définitif, référence unique (`FSEG-PV-2026-0142`), empreinte SHA-256 du PDF, fichier rangé sous `/var/lib/fseg/editions/AAAA/MM/` et ligne `DocumentEdite` ; un document provisoire porte une référence `FSEG-PROV-AAAA-NNNN` et la mention « DOCUMENT PROVISOIRE », et n'est pas archivé (DA-82).
6. **Vérification** : la référence imprimée en pied de page se saisit dans É-17 pour retrouver le document et vérifier qu'il est toujours à jour.

Réalisation (I1-10) : toute édition, même courte, passe par une tâche différée (`POST /editions` → 202) ; les gabarits sont du HTML sans logique (DA-39) ; un document provisoire est rangé sous `editions/provisoires/` pour être téléchargé, avec sa référence `PROV` mais sans journal (DA-82) ; l'empreinte d'un document définitif ne peut pas s'imprimer dans le document lui-même : elle se lit par la vérification de sa référence.

Objectif de performance : PV d'un niveau calculé et édité en moins d'une minute (ENF-07), mesuré à chaque incrément sur le jeu de recette.

### 3.9 Tâches différées

Les traitements longs (éditions volumineuses, application d'un import, calcul d'une session, paquet de retour hors ligne) passent par la table `TacheDifferee`, sans serveur de files supplémentaire.

| Point | Disposition |
| --- | --- |
| Prise des tâches | Un travailleur intégré à l'API prend la tâche `EN_ATTENTE` la plus prioritaire avec `SELECT … FOR UPDATE SKIP LOCKED` ; deux tâches au plus en parallèle |
| Avancement | Champ `avancement` mis à jour par étapes ; l'écran l'interroge toutes les deux secondes par `GET /taches/{id}` |
| Échec | Trois tentatives, puis `ECHOUEE` avec le code d'erreur ; l'utilisateur voit le motif et peut relancer |
| Redémarrage | Au démarrage de l'API, les tâches restées `EN_COURS` repassent `EN_ATTENTE` |
| Conservation | Tâches terminées purgées après 30 jours ; les documents produits restent archivés |
| Réalisation (I1-10, DA-40) | `apps/api/src/taches/` : prise par `UPDATE … WHERE id = (SELECT … FOR UPDATE SKIP LOCKED)` ; une erreur métier (4xx) échoue dès la première tentative ; la tâche s'exécute au nom du demandeur ; `GET /taches/{id}` réservé au demandeur et aux détenteurs de la fonction de la tâche (`tache_differee.fonction`) ; variables `TACHES_ACTIVES` (faux par défaut sous `NODE_ENV=test`), `TACHES_PARALLELES` (2), `TACHES_INTERVALLE_MS` (1000) |

### 3.10 Stockage des fichiers et configuration

**Fichiers** (hors de la base, sur les disques en miroir du serveur, sauvegardés avec elle) :

```text
/var/lib/fseg/
  editions/AAAA/MM/      PDF définitifs archivés (nom = identifiant du DocumentEdite)
  pieces/                pièces numérisées des dossiers de préinscription et justificatifs de correction
  imports/               fichiers Excel déposés (lots d'import), avec leur rapport
  etablissement/         logos et versions de l'en-tête
  lecture/               lots numérisés (phase 3), purgés après confirmation selon Q76
```

Chaque fichier est nommé par un identifiant, jamais par un nom d'étudiant ; le chemin et l'empreinte sont en base. Le serveur web ne sert jamais ces dossiers directement : un fichier se télécharge par une route de l'API qui vérifie le droit.

**Configuration** : variables d'environnement lues au démarrage et validées par un schéma (l'API refuse de démarrer si une variable manque) : `DATABASE_URL`, `SECRET_SESSION`, `CHEMIN_STOCKAGE`, `URL_TRADUCTION`, `DUREE_INACTIVITE_MINUTES`, `TAILLE_MAX_FICHIER_MO`, `LANGUE_PAR_DEFAUT`. Le fichier `.env` de production appartient à root, droits 600, hors du dépôt de code ; aucun secret n'est écrit dans le code ni dans les images Docker.
