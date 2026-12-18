### Matrice de compatibilité des profils (mode STRICTE)

Cette matrice indique si une même personne peut cumuler deux profils. Elle protège l'intégrité des notes.

**Légende** : ✔ compatible ; ✖ incompatible ; △ compatible sous condition (voir tableau suivant).

| Profil | ADM | GS | OSE | OSN | RE | SJ | ENS | RF |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| ADM | — | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ | ✖ |
| GS | ✖ | — | ✔ | ✔ | △ | △ | ✔ | ✔ |
| OSE | ✖ | ✔ | — | ✖ | ✖ | △ | ✖ | ✔ |
| OSN | ✖ | ✔ | ✖ | — | ✖ | ✖ | ✖ | ✔ |
| RE | ✖ | △ | ✖ | ✖ | — | △ | △ | ✔ |
| SJ | ✖ | △ | △ | ✖ | △ | — | ✔ | ✔ |
| ENS | ✖ | ✔ | ✖ | ✖ | △ | ✔ | — | ✔ |
| RF | ✖ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | — |

**Justification des incompatibilités et des conditions**

| Cumul | Statut | Justification | Condition ou mesure compensatoire |
| --- | --- | --- | --- |
| ADM + tout profil métier | ✖ | L'administrateur crée les comptes et attribue les droits : cumulé à un profil métier, il pourrait s'octroyer l'accès aux notes | Dérogation temporaire possible au déploiement, approuvée par le responsable de la faculté et journalisée |
| OSE + OSN | ✖ | La même personne connaîtrait la correspondance anonymat-étudiant et saisirait les notes : l'anonymat ne protégerait plus rien | Aucune ; deux agents distincts sont indispensables (le serveur le vérifie aussi épreuve par épreuve) |
| OSE + RE, OSN + RE | ✖ | La même personne saisirait puis contrôlerait, lèverait l'anonymat et publierait | Aucune |
| OSN + SJ | ✖ | La personne qui saisit les notes enregistrerait aussi les décisions qui les modifient | Aucune |
| OSE + SJ | △ | L'opérateur des en-têtes ne saisit aucune note : il peut tenir le secrétariat du jury dans une petite équipe | Les décisions saisies sont conformes aux éléments de délibération signés, joints à la session |
| OSE + ENS, OSN + ENS | ✖ | Un enseignant saisirait des données d'examen, y compris celles de sa matière | Aucune |
| GS + RE | △ | Cumul acceptable dans une petite équipe | Paiements et notes journalisés séparément ; contrôle périodique du journal par le responsable de la faculté |
| GS + SJ | △ | Le gestionnaire de scolarité peut assurer le secrétariat du jury | Le PV définitif est signé par le président du jury |
| RE + SJ | △ | Le responsable des examens peut tenir le secrétariat du jury | Décisions contre-signées par le président du jury avant le verrouillage |
| RE + ENS | △ | Le responsable des examens est souvent un enseignant | Il ne valide ni ne traite les requêtes de ses propres matières |

L'application refuse techniquement un cumul incompatible (✖) et signale tout cumul sous condition (△) à l'administrateur et au responsable de la faculté.

**Équipe réduite (retour de la FSEG du 06/12/2026)** : la cellule informatique effectue tous les travaux, sans séparation entre ses agents (H4), et trouve les profils lourds pour un travail rapide (H7). La matrice ci-dessus reste celle du mode `STRICTE`. Pour la FSEG, le mode **`EQUIPE_REDUITE`** est proposé (RG-50) :

- un profil composé « Agent CISI » (GS, OSE, OSN, RE, SJ) s'attribue en une fois, à la création du compte (H1) ;
- les cumuls ✖ sont permis, journalisés et signalés au responsable de la faculté ;
- un seul contrôle reste bloquant : sur une même épreuve, la personne qui a saisi les en-têtes (anonymat ↔ matricule) ne saisit pas les notes ;
- le double pointage par la commission de contrôle désignée par le Doyen, extérieure à la cellule, reste obligatoire avant la levée de l'anonymat ;
- chaque PV et chaque fiche de contrôle porte « saisi par / contrôlé par » ; le tableau de bord du Doyen liste les épreuves saisies et contrôlées par la même personne.

L'administrateur système garde une dérogation temporaire, approuvée par le responsable de la faculté et journalisée, s'il cumule un profil métier (cas du chef de la cellule).

**Mise en œuvre (I1-04)** : la matrice, les conditions, le mode de séparation, le profil composé et la liste des profils à valider sont lus dans `docs/habilitations.yaml` (`incompatibilites`, `sous_condition`, `separation`, `validation_affectation`) ; aucun code ne cite un profil. À chaque attribution (`POST /utilisateurs/{id}/affectations` ou création du compte) : profil inconnu refusé ; cumul ✖ refusé en mode `STRICTE` (409 `PROFILS_INCOMPATIBLES`, avec un message propre à la paire quand le catalogue en prévoit un, par exemple OSE + OSN), permis et journalisé (`CUMUL_SIGNALE`) en mode `EQUIPE_REDUITE` ; cumul △ accepté seulement avec un motif de dérogation, journalisé ; les cumuls internes au profil composé en sont dispensés. Les affectations en attente de validation, avec dérogation ou en cumul ✖ sont listées pour le responsable de la faculté (`GET /affectations-profils`). La dérogation temporaire de l'administrateur cumulant un profil métier est refusée en mode `STRICTE` ; en mode `EQUIPE_REDUITE`, tout cumul ✖ impliquant un profil de `separation.approbation_rf` (ADM) exige un motif et l'affectation reste sans effet (`validation_requise`) tant que le responsable de la faculté ne l'a pas validée (`POST /affectations-profils/{id}/valider`, qui ne valide jamais un profil attribué à lui-même). Quel que soit le mode, nul ne s'attribue un profil, par la route comme par le classeur de paramétrage (409 `PROPRE_COMPTE`, `bloquant_toujours : attribution_a_soi_meme`). Le périmètre propre à une affectation (champ `perimetre`) n'est appliqué par aucun service : il est refusé (422) jusqu'à ce que la FSEG en fixe les dimensions.
