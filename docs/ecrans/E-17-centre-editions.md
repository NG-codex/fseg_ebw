# É-17 Centre des éditions

- **Route** : `/editions`
- **Profils** : selon le document (voir tableau)
- **Fonctions** : F-41 (PV), F-42 (documents étudiant), F-43 (listes), F-44 (PDF et Excel), F-36 (PV définitif)
- **Objectif** : produire tous les documents en un seul endroit, avec en-tête et cartouche automatiques.

## Disposition
- Gauche : catalogue des documents groupés (Procès-verbaux, Documents étudiant, Listes, Statistiques), filtré par droits.
- Centre : formulaire de paramètres du document choisi (année, session, formation, UE, matière, étudiant…), case « Édition définitive » (PV et relevés seulement, RE).
- Droite : aperçu de la première page (PDF) avant téléchargement.
- Bas : « Mes dernières éditions » (date, document, paramètres, lien de téléchargement).
- En haut à droite : champ « Vérifier un document » : on saisit la référence imprimée en pied de page d'un document définitif ; l'écran affiche le type, les paramètres, la date d'édition, l'auteur et l'empreinte du PDF archivé, et permet de rouvrir ce PDF pour le comparer au papier présenté (menace M-06).

## Catalogue
| Document | Type | Profil qui édite | Paramètres | Formats |
| --- | --- | --- | --- | --- |
| Liste des étudiants | LISTE_ETUDIANTS | GS | année, niveau, filière | PDF, Excel |
| Liste des paiements | LISTE_PAIEMENTS | GS (F-47 E ; lue au droit F-14 L : GS, RE, RF) ; phase 3 | année, niveau, filière, période, banque | PDF, Excel |
| Autorisés à composer | LISTE_AUTORISES | GS | semestre, niveau, filière | PDF, Excel |
| Notes de TD | NOTES_TD | OSE | matière | PDF |
| Liste d'anonymats | LISTE_ANONYMATS | RE | épreuve | PDF (confidentiel) |
| Liste de notes par anonymat | LISTE_NOTES_ANONYMAT | OSN | épreuve | PDF |
| Feuille de présence (décisions du 18/12/2026 et du 23/12/2026) | FEUILLE_PRESENCE | GS, RE | session, épreuve (la matière), formation (facultative : à défaut, toutes les formations de la matière), salle (facultative, imprimée seulement) ; colonnes N°, matricule, noms et prénoms, formation, signature à la remise, observations ; session normale : tous les inscrits de la matière, « Non autorisé à composer » en observation ; rattrapage : admis au rattrapage autorisés seulement | PDF, Excel |
| Résultats par matière (PV des notes) | RESULTATS_MATIERE | RE, GS, SJ, RF (F-41 E) ; ENS lit ses matières | session, matière ou UE | PDF, Excel |
| PV des notes de TD | PV_NOTES_TD | RE, GS, SJ, RF (F-41 E) ; ENS lit ses matières | matière, UE, ou formation et semestre | PDF, Excel |
| PV par formation (décision du 23/12/2026) | PV_RECAPITULATIF | RE, GS, SJ, RF (F-41 E) ; aucune lecture par l'enseignant (le PV porte d'autres matières que les siennes) | année (facultative, pour le choix), session, formation ; une ligne par étudiant : moyenne de chaque UE du semestre, moyenne du semestre, crédits acquis, décision, mention ; refusé s'il est incomplet (409 `PV_INCOMPLET`, RG-63) ; définitif après délibération ou publication | PDF, Excel |
| Admis au rattrapage | ADMIS_RATTRAPAGE | RE, GS | session, formation | PDF, Excel |
| PV par UE | PV_UE | RE | session, UE | PDF |
| PV récapitulatif | PV_RECAPITULATIF | RE | session, formation | PDF, Excel |
| PV de synthèse semestrielle | PV_SYNTHESE_SEMESTRIELLE | RE | semestre, formation | PDF, Excel |
| PV de synthèse générale | PV_SYNTHESE_GENERALE | RE | année, formation | PDF, Excel |
| Liste des admis | LISTE_ADMIS | RE, GS | année, formation | PDF, Excel |
| Liste des redoublants | LISTE_REDOUBLANTS | RE, GS | année, niveau, matière | PDF, Excel |
| Liste des dettes | LISTE_DETTES | GS, RE | année, niveau, filière | PDF, Excel |
| Programme d'un étudiant | PROGRAMME_ETUDIANT | GS | étudiant, année | PDF |
| Résultats retenus (« étudiants à ne pas afficher ») | LISTE_RESULTATS_RETENUS | RE, GS | session | PDF, Excel (USAGE INTERNE) |
| Moratoires | LISTE_MORATOIRES | GS | année, statut | PDF, Excel |
| Fiche de préinscription | FICHE_PREINSCRIPTION | GS | dossier | PDF |
| Dossiers de préinscription | LISTE_DOSSIERS_PREINSCRIPTION | GS | campagne, statut, niveau, filière | PDF, Excel |
| Étudiants préinscrits | LISTE_PREINSCRITS | GS ; RF, RE en lecture | campagne, niveau, spécialité, sexe, état d'inscription | PDF, Excel |
| Classement par ordre de mérite | CLASSEMENT | RE | session ou année, formation | PDF, Excel |
| Relevé de notes | RELEVE_NOTES | GS | étudiant (depuis É-07) ; ou année, niveau, spécialité (en masse : une page par étudiant aux droits soldés, RG-55) | PDF |
| Reçu de paiement | RECU_PAIEMENT | GS | paiement (depuis É-07 seulement, toujours définitif) | PDF |
| Certificat de scolarité | CERTIFICAT_SCOLARITE | GS | inscription (depuis É-07 seulement, toujours définitif, RG-54) | PDF |
| Profil académique | PROFIL_ACADEMIQUE | GS | étudiant | PDF |
| Liste des matières | LISTE_MATIERES | GS | année, formation, semestre | PDF, Excel |
| Grille des modules | GRILLE_MODULES | GS | année, formation | PDF |
| Tableaux statistiques | STATISTIQUES | GS, RE | voir É-18 | PDF, Excel |

## Règles d'édition
- En-tête : bloc commun alimenté par la version en vigueur d'`Etablissement` (jamais dans le gabarit).
- Cartouche des PV et résultats : année, semestre, session, cycle, niveau, filière, UE (code, intitulé, crédits), matières (code, intitulé, coefficient), enseignants, statut PROVISOIRE/DÉFINITIF, date du jury, effectifs et taux de réussite, date d'édition, référence d'exécution de calcul, version d'en-tête, « Page x sur y », zones de signature selon `Etablissement.signataires`. PDF du PV des notes par matière (14/12/2026) : cartouche de la maquette `PV-notes-matiere` ; le statut se lit au filigrane « PROVISOIRE » et la référence du calcul en pied de page ; le cartouche complet reste dans l'export Excel.
- Matières reprises et dettes : sur le PV du niveau de la matière, mention `redoublement.mentionPv` après le nom (RG-23) ; ligne de légende en bas du PV (« (R) : matière reprise »).
- Bas de chaque PV : répartition des notes par tranches et indicateurs (RG-28) ; colonne « Grade » (lettre, RG-27) seulement si le barème est défini.
- Documents **publiés** (résultats affichés, relevés, liste des admis affichée, classement) : les étudiants à résultats retenus sont exclus (RG-30) ; une ligne de bas de page indique « n résultats non publiés ». Le PV du jury les contient.
- PROVISOIRE : filigrane en diagonale portant le sigle de la faculté (« FSEG », tiré de l'établissement, É-21), décision du 14/12/2026 qui remplace le filigrane « PROVISOIRE » ; l'aperçu d'É-21 garde « APERÇU ».
- DÉFINITIF : seulement si la session est DELIBEREE, PUBLIEE ou VERROUILLEE ; enregistré dans `DocumentEdite` avec empreinte SHA-256 ; une réédition crée un nouveau document, l'ancien reste archivé.
- Documents longs (> 20 pages) générés en tâche de fond avec barre d'avancement ; notification à la fin.
- Catalogue et demande limités aux types de la phase livrée (`PHASE_LIVREE`) : la liste des paiements (phase 3) n'apparaît pas et sa demande est refusée (« type indisponible ») avant.
- Documents récents et consultation (18/12/2026) : un document se lit par son auteur, ou au droit L de la fonction de lecture du type dans le périmètre du profil : l'enseignant ne voit et ne télécharge que les PV des notes de ses matières (d'une UE : toutes ses matières), les notes de TD de ses matières et les listes d'étudiants dont chaque formation contient une de ses matières ; les autres sont absents de la liste et refusés (403). La liste des paiements ne se lit qu'au droit F-14 L (GS, RE, RF). Feuille de présence (document d'une épreuve) : lisible par l'enseignant seulement si toutes les matières de ce code au semestre de la session sont les siennes.

## Réalisation des listes de contrôle (I2-09, 12/12/2026)
- NOTES_TD (F-19 E, paramètre `matiere`), LISTE_ANONYMATS (F-22 E et F-20 V, `epreuve`, confidentielle), LISTE_NOTES_ANONYMAT (F-24 E ou F-25 V, `epreuve`) : PDF, toujours définitives (`definitiveImposee` au catalogue, référence CTL), réimpressions numérotées (DA-47). Écart : listes définitives alors que la case est réservée aux PV et relevés.

## Critères d'acceptation
1. Changer le logo dans É-21 → la prochaine édition porte le nouveau logo ; un PV définitif archivé avant garde l'ancien.
2. Un PV par UE porte tous les éléments du cartouche, contrôlés sur le jeu de recette.
3. Un profil ne voit dans le catalogue que les documents qu'il peut éditer.
4. Édition définitive refusée sur une session CALCULEE (sauf SN S1 publiée).
5. PV récapitulatif d'un niveau de 500 étudiants généré en moins d'une minute.
6. Un étudiant à résultats retenus est absent du relevé et de la liste des admis affichée, présent sur le PV du jury et sur LISTE_RESULTATS_RETENUS.
7. Le pied d'un PV par UE comporte la répartition par tranches dont les effectifs totalisent les présents.
8. Le lancement d'une édition propose la langue (français, anglais ou bilingue selon le type, Q59) ; le même PV édité en français puis en anglais a les mêmes données, seuls les libellés changent.
9. Les listes classées par ordre de mérite proposent l'ordre décroissant (par défaut) ou croissant ; les ex aequo partagent le rang et sont triés par ordre alphabétique (E30).
10. Une matière recomposée en rattrapage porte « (R) » sur la liste des résultats, le relevé de notes et le profil académique (E28).
11. La vérification d'une référence de document définitif retrouve le PDF archivé et son empreinte ; une référence inconnue affiche « Aucun document édité sous cette référence. » ; chaque vérification est journalisée.

## Réalisation de l'interface (12/12/2026)

Style v3 (15/12/2026, DA-53) : en-tête de page avec phrase-résumé, cartes, titres en serif, badges en pastilles, champs arrondis ; phrase-résumé (documents autorisés) ; colonnes rééquilibrées, « Générer le PDF » sur toute une ligne ; empreinte en chasse fixe.

Écran `/editions` branché sur `GET /editions/catalogue` (documents permis au compte, libellés et paramètres servis), `POST /editions` (202, tâche différée suivie par `GET /taches/{id}` toutes les 2 s), `GET /editions/{id}/fichier`, `GET /editions?auteur=moi&limite=10` (documents récents) et `GET /editions/verification?reference=…`. L'année de l'en-tête est proposée par défaut ; seuls les paramètres déclarés sont envoyés.

Écarts avec la fiche, la maquette et le serveur :
- Phase 1 : sept types de documents servis ; les groupes « Documents étudiant » et « Fiches du jury » n'apparaissent pas.
- Le catalogue ne porte pas l'orientation : le badge « Portrait / Paysage » de l'aperçu est retiré.
- Une édition ne porte pas de libellé lisible de ses paramètres : l'interface nomme l'année, la session, le semestre et les dates, et omet les autres identifiants.
- Aucun paramètre de type étudiant : la recherche d'étudiant de la maquette est retirée.
- Les documents par épreuve demandent une session que le catalogue ne déclare pas : un choix de session auxiliaire, non envoyé, filtre les épreuves (`GET /sessions/{id}/epreuves`, F-28).

## Documents de l'étudiant (16/12/2026)

Le catalogue gagne le groupe « Documents de l'étudiant » avec le relevé de notes en masse : année, niveau (obligatoire) et spécialité ; une note rappelle que seuls les étudiants aux droits universitaires de l'année entièrement payés et aux résultats calculés et non retenus sont imprimés (RG-55). Le relevé est provisoire (filigrane) tant que les sessions de l'année ne sont pas publiées ; le définitif est refusé avant. Le reçu de paiement et le certificat de scolarité ne figurent pas au catalogue : ils se demandent depuis la situation de l'étudiant (É-07).

## PV refusé (23/12/2026, RG-63, RG-64)

Un PV des notes incomplet est refusé par le serveur (409 `PV_INCOMPLET`) : l'aperçu affiche à la place la liste de ce qui manque, une ligne par matière et par motif (saisie non terminée, copies sans note, anonymat non levé, notes de TD manquantes ou non validées) et, le cas échéant, « Les résultats de la session ne sont pas encore calculés ».

## Jury de synthèse et listes signées (23/12/2026, RG-44, W-09, DA-75)

Page « Jury de synthèse » (`/jurys`, menu Examens, droit F-43 L ; `apps/web/src/pages/e17-jury-synthese/`) :
- **Jurys de l'année** : intitulé, portée (passage d'un niveau, diplomation d'un cycle), formations, date du jury, nombre de listes ; « Créer un jury » avec F-41 E (portée, formations d'un même niveau, session d'examen de référence, date du jury, date de la session d'examen, intitulé, président).
- **Listes d'un jury** : numéro, nature, statut (brouillon, à valider, signée et figée), date, nombre d'étudiants ; aperçu des lignes (rang, noms et prénoms, matricule, % CAP, moyenne /20, mention ; ni moyenne /4 ni cote) et des retraits ; nombre d'étudiants écartés pour résultats retenus.
- **Actions** (F-43 E) : établir la liste initiale ; une fois l'initiale signée, liste additive après requêtes ou liste rectificative (motif obligatoire ; la rectificative nomme la liste signée qu'elle corrige) ; actualiser un brouillon ; éditer le document du jury en PDF ou en Excel (type `LISTE_JURY`, provisoire avec filigrane) ; déposer le PDF signé, qui fige la liste ; télécharger le PDF signé (F-43 L). « Valider » une rectificative avec F-43 V (Doyen), confirmation sensible avec motif.

Écarts : la formule de déclaration n'est pas encore paramétrable par portée dans É-21 (texte des catalogues de traduction) ; la liste additive après régularisation (paiements tardifs) est refusée tant que Q74 n'est pas tranchée ; la règle de passage et de diplomation (100 % des crédits capitalisés) est provisoire (Q7) ; pas de test d'écran Vitest dédié.
