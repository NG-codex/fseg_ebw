## Contraintes d'intégrité en base

Le schéma Prisma ne sait pas exprimer toutes les règles ; les contraintes ci-dessous sont ajoutées en SQL dans les migrations. Elles protègent les données même si un défaut de code les contournait.

| N° | Table | Contrainte | Règle |
| --- | --- | --- | --- |
| C1 | paiement | `CHECK (montant > 0)` | F-12 |
| C2 | paiement | Unique (banque, numero_recu) | F-12 |
| C3 | piece_dossier | Index unique partiel (banque, numero_recu) WHERE numero_recu IS NOT NULL AND NOT annulee | RG-37 |
| C4 | matiere | `CHECK (poids_ee + poids_td + poids_tpe = 100)` et chaque poids entre 0 et 100 | RG-02 |
| C5 | matiere | `CHECK (credits > 0)` | RG-05 |
| C6 | note_td, copie | `CHECK (note BETWEEN 0 AND 20)` ; présence ≤ 8, contrôle continu ≤ 12 (ou ≤ 20 en CC_SEUL, contrôle applicatif) | RG-01 |
| C7 | formation | Index unique partiel (annee, niveau, filiere) WHERE specialite_id IS NULL | RG-32 |
| C8 | etablissement | Index unique partiel WHERE en_vigueur | É-21 |
| C9 | journal_audit | Rôle applicatif sans droit UPDATE ni DELETE ; table en ajout seul | Invariant 2 |
| C10 | note_td, copie, paiement, decision_jury, acquis, ligne_programme, dossier_preinscription | Aucune route DELETE ; rôle applicatif sans DELETE sur ces tables | Invariant 1 |
| C11 | etudiant | Unique (matricule) ; déclencheur refusant toute modification du matricule | RG-34 |
| C12 | compteur_matricule | Mise à jour uniquement par `SELECT … FOR UPDATE` dans la transaction de validation | RG-34 |
| C13 | decision_jury | `CHECK (borne_inferieure <= borne_superieure)` ; `note_attribuee` obligatoire sauf portée CREDITS_ANNUELS, où `credits_attribues` est obligatoire | RG-13 |
| C14 | retenue_resultats | Unique (inscription, session) | RG-30 |
| C15 | moratoire | `CHECK (echeance > date_decision)` | RG-29 |
| C16 | inscription | Unique (etudiant, annee) | F-11 |
| C17 | journal_audit | Chaînage par empreinte : chaque ligne porte `empreinte_precedente` (empreinte de la ligne d'identifiant immédiatement inférieur) et `empreinte` = SHA-256 de l'empreinte précédente et du contenu canonique de la ligne ; écriture sérialisée par `pg_advisory_xact_lock` dans la transaction ; unicité de `empreinte` | DA-20 |

**Rôles PostgreSQL**

| Rôle | Usage | Droits |
| --- | --- | --- |
| `fseg_migrations` | Migrations Prisma | Propriétaire du schéma |
| `fseg_app` | Application | SELECT, INSERT, UPDATE sur les tables métier ; INSERT seul sur `journal_audit` ; aucun DELETE sur les tables de C10 |
| `fseg_sauvegarde` | Sauvegarde | Lecture seule, utilisé par `pg_dump` |
| `fseg_lecture` | Statistiques et contrôles ponctuels | Lecture seule, sans les tables d'identité si non nécessaire |

Les tests d'intégration exécutent un UPDATE sur `journal_audit` et un DELETE sur `paiement` avec le rôle `fseg_app` : les deux doivent échouer.

**Chaînage du journal (DA-20)**

Les droits PostgreSQL empêchent l'application de modifier le journal, mais pas un administrateur de la base. Le chaînage rend toute modification visible, même faite directement en base :

1. **Écriture** : dans la transaction de l'opération, le service d'audit prend un verrou (`SELECT pg_advisory_xact_lock(<clé du journal>)`), lit l'empreinte de la dernière ligne, calcule `empreinte = SHA-256(empreintePrecedente | id | date ISO 8601 | utilisateurId | action | objet | objetId | JSON canonique de ancienneValeur | JSON canonique de nouvelleValeur | motif)` et insère la ligne. Le JSON canonique trie les clés et n'a pas d'espaces, pour qu'un recalcul donne toujours le même résultat.
2. **Vérification** : chaque nuit, après la sauvegarde, une tâche recalcule toute la chaîne (ou depuis le dernier point vérifié) ; le résultat est écrit dans le registre d'exploitation et affiché sur le tableau de bord de l'administrateur. La vérification est aussi lançable à la demande depuis É-20 (« Vérifier l'intégrité du journal », F-55).
3. **Ancrage** : chaque nuit, l'empreinte de la dernière ligne et son identifiant sont copiés dans le fichier de sauvegarde et dans le registre d'exploitation (hors de la base). Une réécriture complète de la chaîne par quelqu'un qui aurait accès à la base ne correspond plus aux empreintes ancrées.
4. **Rupture** : une ligne dont l'empreinte recalculée diffère, une ligne manquante ou une empreinte ancrée introuvable déclenchent l'alerte et la procédure RB-05 (Livre 12).
