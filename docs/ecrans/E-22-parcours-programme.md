# É-22 Parcours, acquis et programme de l'étudiant

- **Routes** : `/etudiants/:id/parcours` (un étudiant) ; `/parcours?niveau=` (redoublants et dettes de l'année, **niveau par niveau**)
- **Profils** : GS (E) ; RE (V) ; SJ, RF (L) ; ENS (L, ses matières)
- **Fonctions** : F-58, F-59, F-60
- **Règles** : RG-19 à RG-26 (`docs/regles-de-gestion.md`)
- **Objectif** : savoir, pour chaque étudiant, ce qu'il a déjà acquis et ce qu'il doit composer cette année, et le faire valider avant les examens.

> Les règles de ce module sont PROVISOIRES (questionnaire Q16 à Q21). Tout comportement dépend de `JeuRegles.parametres.redoublement` et `.dettes` ; rien n'est codé en dur.

## Liste `/parcours` : un onglet par niveau

Les redoublants et les dettes se gèrent **niveau par niveau**, jamais dans une liste mélangée. L'écran a un onglet par niveau de l'année (Licence 1, Licence 2, Licence 3, Master 1, Master 2), chacun avec ses compteurs (« L1 · 86 redoublants · 41 dettes · 12 programmes à valider »). Dans l'onglet d'un niveau, trois tableaux séparés, chacun avec son titre et son effectif :

1. **Redoublants du niveau** : étudiants inscrits **à ce niveau** avec le statut `Redoublant` ; colonnes : matricule, nom, filière et spécialité, nombre de redoublements (alerte RG-25 au-delà du maximum), matières reprises, matières dispensées (acquises), état du programme (`À générer`, `À valider`, `Validé`).
2. **Dettes dans ce niveau** : étudiants inscrits **au niveau supérieur** (passage conditionnel) qui doivent encore des matières **de ce niveau** ; colonnes : matricule, nom, niveau d'inscription (« inscrit en Licence 2 »), matières dues de ce niveau (codes), état du programme. Ils composent ces matières avec les étudiants de ce niveau et figurent sur les PV de ce niveau, dans une section à part (critère 4).
3. **Passages conditionnels vers le niveau supérieur** : étudiants de ce niveau l'an dernier, admis à passer avec des dettes ; rappel du nombre de dettes et de la limite (RG-22).

Filtres dans chaque onglet : filière, spécialité, état du programme. Boutons de l'onglet : « Générer les programmes du niveau » (GS) ; « Valider les programmes du niveau » (RE : liste à cocher des programmes complets, validation groupée, motif facultatif) ; « Imprimer la liste du niveau » (PDF, trois sections).

## Fiche `/etudiants/:id/parcours`
1. **Acquis** (toutes années) : tableau par année : niveau (UE / matière), code, intitulé, note retenue, crédits, origine (`Calcul` / `Historique` + référence du PV), validé par. Acquis annulé : barré avec motif.
2. **Programme de l'année, regroupé par niveau** : un bloc par niveau des matières, du niveau d'inscription au niveau le plus bas :
   - bloc « Licence 2 · niveau d'inscription » : matières `Courante` et `Reprise`, puis les matières dispensées (« Acquise à 12,00 en 2025-2026 », verrouillées) ;
   - bloc « Licence 1 · dettes » (s'il y a des dettes) : matières `Dette`, avec la référence du PV qui les a fixées et la mention qui sera portée sur le PV de Licence 1 ;
   chaque bloc a son sous-total (« L2 : 8 matières à composer, 4 dispenses · L1 : 1 dette ») ; colonnes : code, intitulé, UE, semestre, crédits, type, TD reporté (selon RG-21). Encart de synthèse en tête : statut de l'étudiant (« Redoublant de Licence 2 », « Inscrit en Licence 2, passage conditionnel avec 1 dette de Licence 1 »).
3. **Historique** des modifications du programme (journal filtré).

## Actions
| Action | Profil | Condition | Effet |
| --- | --- | --- | --- |
| Générer le programme | GS | inscription sans programme ou programme non validé | applique RG-19/RG-20 ; journal `PROGRAMME_GENERE` |
| Ajouter une dette | GS | statut `PASSAGE_CONDITIONNEL` | matière du niveau inférieur + motif + référence du PV ; contrôle `dettes.maxUe/maxCredits` (RG-22) |
| Retirer ou dispenser une ligne | GS | programme non validé | `ChampMotif` obligatoire ; ligne `annulee` ou `dispensee`, jamais supprimée |
| Valider le programme | RE | programme complet (refusé s'il ne contient que des dettes) | `programmeValideParId` ; nécessaire pour composer (E17) |
| Rouvrir le programme | RE | aucune copie encore créée pour les lignes concernées | `ConfirmationSensible` + motif |
| Saisir un acquis historique | GS | — | formulaire : niveau, code, année, note, crédits, référence du PV ; en attente de validation RE |
| Importer des acquis et des dettes | GS | — | via É-05, type `ACQUIS_HISTORIQUES` ; résultat NV : dette d'un passage conditionnel |
| Valider les acquis d'un PV | RE, jamais l'auteur de l'import | des acquis importés sont en attente | tous les acquis de l'année et de la référence du PV ; journal `ACQUIS_VALIDE` par acquis |
| Valider / annuler un acquis historique | RE | — | motif obligatoire pour l'annulation |

## Messages
- « Programme non validé : MBARGA Paul ne peut pas recevoir de numéro d'anonymat tant que le responsable des examens n'a pas validé son programme. »
- « Dette refusée : la limite de 2 UE non validées autorisées pour un passage conditionnel est atteinte. »
- « Aucun acquis trouvé pour le code ECO101 : vérifier que le code de la matière n'a pas changé entre les deux années. »

## Critères d'acceptation
1. Exemples E13 à E17 de `regles-de-gestion.md` vérifiés de bout en bout (programme → anonymat → calcul → PV).
2. Changer `conserveAcquis` dans le jeu de règles puis régénérer un programme non validé change les dispenses (E13 → E14).
3. Un étudiant à programme non validé n'apparaît pas dans la recherche d'É-10 (anonymats).
4. Une ligne DETTE apparaît sur le PV du niveau de la matière, dans une section « Étudiants en dette inscrits au niveau supérieur », avec la mention paramétrée, et pas dans les moyennes du niveau d'inscription ; un redoublant figure sur les listes, PV et statistiques de son seul niveau d'inscription.
7. L'onglet d'un niveau ne montre que les redoublants inscrits à ce niveau et les dettes portant sur des matières de ce niveau ; aucune liste ne mélange les niveaux.
8. La validation groupée des programmes d'un niveau ne valide que les programmes complets cochés ; chacun est journalisé.
5. Aucune suppression physique : retrait = `annulee`, avec motif et journal.
6. ENS ne voit que les lignes de ses matières.

## Réalisation (I1-12)
- Routes : `GET /inscriptions/{id}/programme` (F-58 L), `POST /inscriptions/{id}/programme/generer` et `POST /programmes/generer` (F-58 E), `POST /inscriptions/{id}/programme/lignes` (dette, F-58 E), `POST /lignes-programme/{id}/retirer` (mode ANNULER ou DISPENSER, F-58 E), `POST /inscriptions/{id}/programme/valider` et `/rouvrir` (F-58 V) ; `GET /etudiants/{id}/acquis` (F-60 L), `POST /etudiants/{id}/acquis` (F-59 E), `POST /acquis/{id}/valider` et `/annuler` (F-59 V).
- Chaque ligne porte son niveau (regroupement par niveau de la fiche), l'acquis qui justifie une dispense, la note de TD reportée et, pour une dette, la référence du PV ; le programme porte le nombre de redoublements au même niveau et l'alerte RG-25.
- Non livrés : validation groupée en un appel (un appel par programme). Voir le journal du 12/12/2026.
- **Liste `/parcours?niveau=` et son impression (23/12/2026)** : `GET /parcours?niveau=<code ou id>&annee=` (F-58 L ; sans niveau, le premier de l'année ; niveau inconnu : 404) renvoie les niveaux de l'année, les compteurs (redoublants, dettes, passages, programmes à valider), les limites des dettes du jeu de règles (RG-22) et les trois sections, sans aucune note : (1) redoublants inscrits à ce niveau : matières reprises (lignes REPRISE ni annulées ni dispensées), matières dispensées, nombre de redoublements (inscriptions antérieures au même niveau) avec l'alerte RG-25 au-delà de `redoublementsMax`, état du programme (`À générer` sans ligne, `À valider`, `Validé`) ; (2) dettes dans ce niveau : inscriptions de l'année qui ont une ligne DETTE non annulée sur une matière de ce niveau, avec les seuls codes de ce niveau ; (3) passages conditionnels vers le niveau supérieur : inscrits PASSAGE_CONDITIONNEL d'un niveau supérieur du même cycle venus de ce niveau (niveau de leur dernière inscription antérieure, à défaut le niveau immédiatement inférieur du cycle : choix provisoire), avec le nombre, les UE et les crédits de leurs dettes. `GET /parcours/impression?niveau=&annee=&langue=` (F-58 L) rend la même liste en PDF A4 paysage (gabarit commun des listes, en-tête et pied de l'établissement en vigueur, DA-78), non archivé.
- **Import des acquis historiques (23/12/2026)** : par É-05, type `ACQUIS_HISTORIQUES` (F-59 E) ; chaque acquis importé est « en attente de validation » et se valide ou s'annule ici par le responsable des examens (F-59 V) : un par un sur la fiche, ou **par PV** (24/12/2026, DA-84) dans le tableau « Acquis importés à valider » en tête de `/parcours`, affiché seulement au droit F-59 V et s'il reste des acquis en attente. Depuis le 24/12/2026, une matière NV du même fichier devient une dette (DA-83), validée avec le programme.

## Réalisation de l'interface (12/12/2026)

Style v3 (15/12/2026, DA-53) : en-tête de page avec phrase-résumé, cartes, titres en serif, badges en pastilles, champs arrondis ; résumé dans la phrase sous le titre ; acquis en frise (l'année en cours en or, puis les années passées avec leurs UE) ; synthèse du programme en carte avec badge d'état ; codes en chasse fixe.

Interface branchée sur :

- `GET /inscriptions/{id}/programme` ;
- les actions `generer`, `valider`, `rouvrir` et `lignes` du programme ;
- `POST /lignes-programme/{id}/retirer` ;
- `GET/POST /etudiants/{id}/acquis` et `POST /acquis/{id}/valider|annuler`. L'acquis d'une matière sert le code de son UE (`codeUe`) : ses crédits ne s'ajoutent pas à ceux de l'UE acquise la même année.

L'écran s'ouvre sur `/etudiants/:id/parcours?inscription=<id>`.

Écarts avec la fiche et les maquettes V25, V26 et V53 :

- **Vue par niveau (V25, V53, `/parcours`)** : réalisée le 23/12/2026 (menu Scolarité, F-58) : un onglet par niveau qui a au moins une formation dans l'année, trois tableaux titrés avec leur effectif, lien de chaque ligne vers la fiche du parcours, bouton « Imprimer la liste du niveau » (PDF). Écarts : les compteurs sont dans la phrase sous le titre et l'effectif de chaque tableau, pas dans le libellé des onglets ; filtres filière et état du programme seulement (pas de spécialité) ; « Générer les programmes du niveau » est livré le 24/12/2026 (F-58 E, année non clôturée ; programmes validés inchangés) ; pas de « Valider les programmes du niveau » (pas de validation groupée au serveur, critère 8).
- **Historique du programme** : il est retiré, faute de route.
- **Validation** : elle est envoyée sans motif, car la route n'en prend pas. La réouverture exige un motif.
- **Acquis** :
  - Ils sont groupés par année : UE acquises, puis matières. Le serveur ne donne ni l'UE d'une matière acquise, ni le niveau ou le parcours de l'année.
  - L'intitulé est affiché tel que le serveur le renvoie, sans traduction ; pour une année antérieure, c'est celui du même code dans la maquette la plus récente.
- **Dettes** : la limite du jeu de règles n'est pas affichée. Elle est contrôlée par le serveur à l'enregistrement.

Pièces manquantes côté serveur :

- validation groupée et historique du programme ;
- UE de la matière acquise et limite des dettes dans le programme.
