# É-06 Liste et fiche étudiant

- **Routes** : `/etudiants` (liste) ; `/etudiants/:id` (fiche) ; `/etudiants/nouveau-secours`
- **Profils** : GS, OSE, RE, SJ, RF (L) ; ENS (L, ses matières) ; GS (E secours), RE (V secours)
- **Fonctions** : F-08, F-08 bis, F-09, F-10, F-69
- **Objectif** : retrouver un étudiant et voir son parcours ; saisir exceptionnellement un étudiant manquant.

## Liste
`TableauListe` : matricule, noms et prénoms, sexe, âge (calculé), niveau, filière, statut d'inscription, badge « Secours non confirmé » le cas échéant. Recherche plein texte (matricule, nom, prénom), filtres niveau / filière / sexe / nationalité. ENS : uniquement les étudiants inscrits à ses matières.

## Fiche (lecture seule)
Ouverte depuis la liste dans une fenêtre modale plein écran (`FenetreDetail`, adresse `/etudiants?detail=<id>`), règle 9 du gabarit. Onglets :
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
