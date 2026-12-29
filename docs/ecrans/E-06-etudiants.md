# É-06 Liste et fiche étudiant

- **Routes** : `/etudiants` (liste) ; `/etudiants/:id` (fiche) ; `/etudiants/nouveau-secours`
- **Profils** : GS, OSE, RE, SJ, RF (L) ; ENS (L, ses matières) ; GS (E secours), RE (V secours)
- **Fonctions** : F-08, F-08 bis, F-09, F-10, F-69
- **Objectif** : retrouver un étudiant et voir son parcours ; saisir exceptionnellement un étudiant manquant.

## Liste
`TableauListe` : matricule, noms et prénoms, sexe, âge (calculé), niveau, filière, statut d'inscription, badge « Secours non confirmé » le cas échéant. Recherche plein texte (matricule, nom, prénom), filtres niveau / filière / sexe / nationalité. ENS : uniquement les étudiants inscrits à ses matières, c'est-à-dire dont le programme de l'année porte une de ses matières sur une ligne non annulée et non dispensée (dette d'un niveau inférieur comprise) ; une inscription dans la formation ne suffit pas.

## Fiche (lecture seule)
Ouverte dans une grande fenêtre (80 % de l'écran, la liste reste visible derrière ; DA-55, 23/12/2026, qui remplace le panneau latéral de DA-53), depuis la liste des étudiants (adresse `/etudiants?detail=<id>`), depuis É-07 (bouton « Fiche de l'étudiant »), É-14 et É-25 (clic sur le nom ; adresse `?fiche=<matricule>`). Onglets en haut, en ligne ; « Précédent » et « Suivant » passent à l'étudiant voisin dans la liste de l'écran sans fermer la fenêtre ; Échap ou « Fermer » la referme. Modifications comme avant (coordonnées en fenêtre `md`). Onglets supplémentaires (23/12/2026) : **Moratoires** (F-61 L, toutes années), **Requêtes** (F-39 L), **Documents édités** (F-42 L : reçus, certificats, relevés, à télécharger), **Autorisations à composer** (avec F-14 : par semestre de l'année en cours, décision, droits payés, seuil, motif). Onglets :
1. **Identité** : tous les champs (issus du dossier de préinscription validé, ou de l'import de reprise) ; lien vers le dossier de préinscription (É-23) ; bouton « Demander une correction » (GS, ouvre É-24) ; historique des corrections validées.
2. **Inscriptions** : par année, formation, statut (Nouveau, Redoublant, Passage conditionnel) ; lien « Parcours et programme » vers É-22.
3. **Paiements** : tranches, montants, reçus, statut ; total et autorisation S1/S2 (RG-08/09). Masqué pour OSE, SJ, ENS.
4. **Notes et résultats** : par session, matière : TD, examen, finale, délibérée, statut. Masqué pour OSE.
5. **Requêtes**.

## Coordonnées (F-08)
Onglet « Coordonnées » de la fiche (maquette V49) : téléphone, courriel, adresse, personne à prévenir et son téléphone, modifiables par GS via le bouton « Modifier les coordonnées », qui ouvre une fenêtre modale `md` (journalisé) ; les champs d'identité restent en lecture, avec le bouton « Demander une correction ».

## Saisie de secours (F-08 bis)
Fenêtre modale plein écran à étapes (Identité › Origine et diplôme › Formation et motif), règle 9 du gabarit.
Formulaire identique aux champs d'import ; matricule obligatoire et unique ; motif obligatoire (« Absent du fichier du 12/10/2026 »). Enregistrement → `origine = SECOURS`, `confirmeParImport = false`, en attente de validation RE ; badge visible partout jusqu'à confirmation par un import.

## Blocage d'un matricule (F-69, RG-43)
Sur la fiche : bouton « Bloquer » (GS : motif*, référence de la décision) puis validation par RF ; bandeau rouge « Matricule bloqué depuis le … — motif » ; bouton « Débloquer » (motif*). Onglet « Historique des blocages ».

## Critères d'acceptation
1. Recherche « mbarga » trouve tous les étudiants dont le nom ou prénom contient « Mbarga », sans tenir compte des accents ni de la casse.
2. OSE ne voit ni l'onglet Paiements ni l'onglet Notes et résultats.
3. ENS ne voit que les étudiants de ses matières.
4. Aucune modification directe d'identité : la seule voie est la demande de correction (É-24, RG-35) ; le matricule n'est jamais modifiable.
5. Étudiant de secours confirmé par un import ultérieur → badge disparu, journal `ETUDIANT_SECOURS_CONFIRME`.
6. Un étudiant bloqué (blocage validé) ne peut être ni inscrit ni rattaché à un en-tête de copie : message « Matricule 26EM0137A bloqué depuis le 12/01/2027 : opération impossible. » ; ses notes et résultats existants restent consultables.
7. Bloquer puis débloquer laisse deux lignes dans l'historique et deux entrées au journal.
8. OSN n'a accès ni à la liste ni aux fiches des étudiants (403).

## Réalisation de l'interface (12/12/2026)

Style v3 (15/12/2026, DA-53) : en-tête de page avec phrase-résumé, cartes, titres en serif, badges en pastilles, champs arrondis ; phrase-résumé (« N étudiants inscrits en … ») ; filtres dans la carte, sur une ligne (recherche, niveaux en barre segmentée, spécialité, statut, sexe, année) ; matricules en chasse fixe, NOM en gras ; fiche en panneau latéral à droite de la liste (la liste garde matricule, nom, formation et statut ; les filtres passent sur deux lignes), onglets en pastilles, nom en serif, onglet « Parcours et acquis » en frise verticale (l'année en cours en or) ; saisie de secours élargie.

Interface branchée sur `GET/PATCH /etudiants`, `POST /etudiants/secours` et `POST /etudiants/{id}/valider-secours` ; elle reste vide sans serveur.

Écarts avec la fiche et les maquettes V16, V17 et V49 :

- **Liste** :
  - Elle filtre par spécialité ; le choix « tronc commun » envoie `specialite=-`. Le serveur n'offre pas de filtre par filière.
  - Sans droit de lecture des formations (F-02 L : secrétaire du jury, enseignant), aucun appel à `GET /formations` (il serait refusé) : les niveaux viennent du référentiel commun (`GET /referentiel/niveaux`, tout compte connecté) et le filtre par spécialité est masqué. Sans droit de lecture des années (F-01 L), le sélecteur d'année montre l'année ouverte servie par le tableau de bord, en lecture seule. Le sélecteur d'année porte un libellé visible « Année » (23/12/2026).
  - La colonne de paiement s'affiche quand le serveur la renvoie (F-14) : « À jour », ou le reste dû (« Reste 25 000 FCFA ») avec, au survol, « Payé 25 000 FCFA sur 50 000 FCFA ». La liste garde ses lignes, estompées, pendant le chargement de la page suivante ou d'une recherche.
  - L'âge est calculé par le serveur.
- **Fiche** :
  - Le contrat n'a pas encore de schéma pour la fiche : le type `FicheEtudiant` de `apps/web/src/api/etudiants.ts` suit le service.
  - Il n'y a pas de photo ni de lien vers le dossier de préinscription, car la fiche ne les renvoie pas.
  - Les onglets Paiements et Notes et résultats n'apparaissent que si le serveur les renvoie (F-14, F-60).
  - L'onglet Notes et résultats (23/12/2026, DA-68) est servi par `GET /etudiants/{id}/resultats` (F-60 L) : par année et par session, les résultats de la dernière exécution du calcul (matières : TD, examen, note finale, note délibérée, crédits, résultat ; puis UE, semestre et année : moyenne, crédits, mention, résultat), les notes d'examen dont l'anonymat est levé, puis les notes de TD de l'année, versions courantes seulement. Une session sous retenue active (RG-30) porte le badge « Résultats retenus » et un bandeau (motif, reste dû) ; la fiche étant une consultation interne, les résultats retenus restent visibles avec le droit de suivre les retenues (F-62 L) et sont masqués sans lui (enseignant). L'enseignant ne voit que ses matières, sans les lignes d'UE, de semestre et d'année.
  - L'onglet Requêtes est servi par `GET /etudiants/{id}/requetes` (23/12/2026).
  - L'historique montre l'origine, les inscriptions et la validation de secours, sans date de création ; depuis le 23/12/2026 (DA-68), aussi les blocages et déblocages du matricule (F-69 L : motif, référence de la décision, auteur) et les corrections d'identité (F-65 L : demandée, validée ou refusée, champ, ancienne et nouvelle valeur, motif, auteur), lus dans leurs tables.
- **Blocage d'un matricule (F-69, RG-43)** et **demande de correction (F-65)** : les boutons sont masqués, faute de routes d'écriture ; l'historique les montre dès qu'ils existent en base.
- **Saisie de secours** :
  - Elle suit `SaisieSecoursSchema` : ni mention du diplôme, ni courriel, ni statut d'inscription.
  - Le matricule est contrôlé par `GET /etudiants?matricule=`.
  - La validation de la saisie de secours (F-08 bis V) est un bouton de la fiche.

Pièces manquantes côté serveur :

- schéma de la fiche dans `@fseg/contrats` ;
- routes des blocages, des corrections d'identité par étudiant et des requêtes par étudiant ;
- photo et lien vers le dossier de préinscription.

## Recette du 28/12/2026 (points 10.8-a, 10.8-b, 10.8-c)

- Saisie de secours : naissance au moins 14 ans avant la date du jour (`AGE_MINIMAL_SECOURS`, faute de frappe sinon) ; année du baccalauréat entre l'année de naissance et l'année en cours ; contrôlés par le schéma partagé, à l'écran et au serveur.
- Une fiche de secours validée par le responsable des examens affiche « Secours – validée, en attente de l'import » et un bandeau qui le dit ; la liste accepte `secours=A_VALIDER` (lien du tableau de bord).
- En-tête de la liste : « 15 étudiants, dont 4 inscrits en 2027-2028 » (`GET /etudiants` sert `inscrits`).
