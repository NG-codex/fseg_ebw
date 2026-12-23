### 7.1 Gardes et effets de chaque transition

Le tableau des états permis par action est dans les règles de gestion (Livre 4, « États de session ») ; il est appliqué par le fichier `sessions.etats.ts`. Le tableau ci-dessous précise, pour chaque transition, ce que le serveur vérifie avant de l'accepter (garde) et ce qu'il fait en l'acceptant (effets). Toutes les transitions prennent le verrou consultatif de la session (§ 3.4), relisent l'état dans la transaction et écrivent le journal dans la même transaction.

| Transition | Route | Droit | Garde (sinon 409) | Effets |
| --- | --- | --- | --- | --- |
| OUVERTE → SAISIE | automatique au premier en-tête de copie (`POST /epreuves/{id}/copies`) | F-20 E | Session OUVERTE (verrou partagé : deux premiers en-têtes simultanés ne font qu'une transition) | État SAISIE ; les notes deviennent saisissables |
| SAISIE → CONTROLEE | `POST /sessions/{id}/controler` (`epreuveId` facultatif : une épreuve ou toutes) | F-25 V | Pour chaque épreuve visée : fins de saisie des en-têtes et des notes enregistrées (RG-53), une note ou ABSENT sur chaque copie non annulée, nombre de présents saisi et égal au nombre de copies non annulées (RG-56) (sinon 409 `SAISIE_INCOMPLETE`, avec la liste et les motifs) | Épreuves contrôlées (saisie close) ; état CONTROLEE quand toutes les épreuves le sont |
| CONTROLEE → SAISIE | `POST /sessions/{id}/renvoyer-saisie` (`epreuveId` facultatif) | F-25 V | Motif saisi ; au moins une épreuve contrôlée | Saisies rouvertes pour les épreuves désignées ; toute note ou association modifiée ensuite efface la fin de saisie et le pointage correspondants |
| CONTROLEE → ANONYMAT_LEVE | `POST /sessions/{id}/lever-anonymat` `{ motif, confirmation: 'LEVER' }` | F-26 E | Pour chaque épreuve : les deux pointages de la commission (RG-31), sinon 409 `CONTROLE_MANQUANT` avec la liste | Toutes les épreuves levées ensemble ; rapprochement par épreuve (rattachées, au matricule inconnu) ; la correspondance reste servie au seul droit F-20 V |
| ANONYMAT_LEVE → CALCULEE ; CALCULEE → CALCULEE (recalcul) | `POST /sessions/{id}/calculer` | F-27 E | Jeu de règles validé en vigueur ; aucune anomalie bloquante (note manquante, hors barème, programme non validé), sinon 409 `CALCUL_IMPOSSIBLE` avec la liste et rien n'est enregistré | `ExecutionCalcul` numérotée (référence `CALC-<année>-S<n><N\|R>-<numéro>`, empreintes SHA-256 des entrées et des sorties, statistiques, classement, admis au rattrapage, acquis à créer) et ses résultats, en ajout seul ; l'exécution précédente est conservée ; jeu de règles figé ; journal `CALCUL_EXECUTE` |
| PUBLIEE (normale) → création de la session de rattrapage | `POST /sessions/{id}/rattrapage` | F-32 V | Session normale publiée ; au moins un admis au rattrapage dans la dernière exécution | Session RATTRAPAGE (OUVERTE) et une épreuve par code des seules matières qui ont un admis ; journal `SESSION_RATTRAPAGE_CREEE` |
| CALCULEE → PV_PROVISOIRE | `POST /editions` (PV provisoire) | F-33 E | Session de rattrapage (RG-10) | PV provisoire en filigrane ; fiches de délibération par tranches (RG-28) |
| PV_PROVISOIRE → DELIBEREE | `POST /sessions/{id}/deliberer` | F-34 E | Référence des éléments de délibération signés et fichier numérisé déposés | Décisions figées ; recalcul avec les décisions ; PV définitif possible |
| CALCULEE → PUBLIEE (normale) ; DELIBEREE → PUBLIEE (rattrapage) | `POST /sessions/{id}/publier` | F-40 V (RF), en une seule étape (DA-63) ; la préparation par RE (F-40 E) est à venir | Motif obligatoire ; version lue | Retenues créées dans la même transaction (RG-30 : seuil du moratoire validé de la session, sinon `retenue.seuilPublication`), journal `RETENUES_CREEES` ; date limite des requêtes : à venir |
| PUBLIEE → PUBLIEE | `POST /requetes/{id}/traiter` (fondée) | F-38 V | Date limite des requêtes non dépassée | Nouvelle version de la note ; recalcul ; documents concernés « remplacés » ; liste additive (§ 7.3) |
| PUBLIEE → VERROUILLEE | `POST /sessions/{id}/verrouiller` | F-36 V | Date limite des requêtes dépassée ; aucune requête en cours | Acquis créés (RG-26) ; plus aucune écriture |
| VERROUILLEE → DELIBEREE | `POST /sessions/{id}/rouvrir` | F-36 V | Motif obligatoire ; validation de RF | Acquis de la session annulés avec le motif ; ils seront recréés au nouveau verrouillage |

Les numéros de fonctions sont ceux du cahier d'analyse ; la matrice des droits fait foi.

### 7.2 Session normale et session de rattrapage

| Point | Session normale | Session de rattrapage |
| --- | --- | --- |
| Création | Avec le semestre, à l'ouverture de l'année | Par `POST /sessions/{id}/rattrapage` depuis la session normale publiée |
| Étudiants concernés | Toutes les inscriptions autorisées du semestre | Les admis au rattrapage, matière par matière (RG-11) |
| Épreuves | Toutes les matières du programme | Seulement les matières ayant au moins un admis au rattrapage |
| Note retenue | Note d'examen | La note de rattrapage remplace la note d'examen ; la note de TD est conservée (RG-11) |
| Délibération | Non (CALCULEE → PUBLIEE) | Oui, par bornes collectives par matière (RG-10, RG-13) |
| Documents | Résultats de session normale, liste du rattrapage | PV provisoire, fiches de délibération, PV définitif, PV de synthèse |

### 7.3 Recalcul après une requête

Le recalcul est toujours **complet** sur la session : le moteur est rapide à l'échelle d'une faculté et un recalcul partiel risquerait d'oublier une propagation (matière → UE → semestre → année → décision). Ce qui est ciblé, c'est la comparaison et ses conséquences.

```text
procédure traiterRequeteFondee(requete, nouvelleNote):
    transaction:
        verrou consultatif(session)
        exiger session.etat = PUBLIEE et maintenant ≤ session.dateLimiteRequetes
        créer NoteExamen(version + 1, valeur = nouvelleNote, motif = requete.reference)
        requete.statut ← FONDEE ; journal REQUETE_FONDEE
    avant ← dernière ExecutionCalcul de la session
    apres ← calculerSession(session)                      # séquence de calcul, décisions comprises
    differences ← comparer(avant.resultats, apres.resultats) par (inscription, niveau, référence)
    pour chaque inscription i touchée par differences:
        pour chaque DocumentEdite définitif d contenant i et non remplacé:
            d.remplaceParId ← nouvelle édition à produire ; signaler à RE
        si statut(i) passe de NON_VALIDE à VALIDE au niveau de la décision du jury:
            ajouter i à la ListeJury ADDITIVE_APRES_REQUETES (brouillon)
    retourner differences                                  # affichées à RE avant fermeture de la requête
```

Après le verrouillage, une requête ne peut plus être traitée sans réouverture (VERROUILLEE → DELIBEREE, motif et validation de RF).

### 7.4 Ce qui reste modifiable dans chaque état

| Donnée | OUVERTE à CONTROLEE | ANONYMAT_LEVE à DELIBEREE | PUBLIEE | VERROUILLEE |
| --- | --- | --- | --- | --- |
| En-têtes de copies | Saisie, correction motivée | Correction motivée par RE seulement | Non | Non |
| Notes d'examen | Saisie (SAISIE), correction motivée | Correction motivée par RE, puis recalcul | Par requête fondée seulement | Non |
| Notes de TD | Saisie, validation | Correction motivée par RE, puis recalcul | Par requête fondée seulement | Non |
| Décisions du jury | — | Saisie (PV_PROVISOIRE, DELIBEREE) | Non | Non (sauf réouverture) |
| Paiements et retenues | Oui | Oui | Oui : un paiement lève les retenues | Oui : un paiement lève les retenues |
| Documents | Listes de contrôle | PV provisoire | PV définitif, relevés | Rééditions à l'identique |
