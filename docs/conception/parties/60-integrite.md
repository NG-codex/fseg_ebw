## Contraintes d'intégrité en base

Le schéma Prisma ne sait pas exprimer toutes les règles ; les contraintes ci-dessous sont ajoutées en SQL dans les migrations. Elles protègent les données même si un défaut de code les contournait.

| N° | Table | Contrainte | Règle |
| --- | --- | --- | --- |
| C1 | paiement | `CHECK (montant > 0)` | F-12 |
| C2 | paiement | Unique (banque, numero_recu) | F-12 |
| C3 | piece_dossier | Index unique partiel (banque, numero_recu) WHERE numero_recu IS NOT NULL AND NOT annulee | RG-37 |
| C4 | matiere | `CHECK (poids_ee + poids_td + poids_tpe = 100)` et chaque poids entre 0 et 100 (`matiere_poids_c4`) | RG-02 |
| C5 | matiere, ue | `CHECK (credits > 0)` (`matiere_credits_c5`, `ue_credits_c5`) ; `ue.semestre` dans (1, 2) | RG-05 |
| C6 | note_td, copie | `CHECK (note BETWEEN 0 AND 20)` (`note_td_c6` : présence, contrôle continu et note de TD, chacun nul ou entre 0 et 20) ; présence ≤ 8, contrôle continu ≤ 12 (ou ≤ 20 en CC_SEUL, contrôle applicatif) | RG-01 |
| C7 | formation | Index unique partiel (annee, niveau, filiere) WHERE specialite_id IS NULL (`formation_sans_specialite_c7`) | RG-32 |
| C8 | etablissement | Index unique partiel `etablissement_une_en_vigueur` (en_vigueur) WHERE en_vigueur (migration `comptes_etablissement`) | É-21 |
| C9 | journal_audit | Rôle applicatif sans droit UPDATE ni DELETE ; table en ajout seul | Invariant 2 |
| C10 | note_td, copie, paiement, decision_jury, acquis, ligne_programme, dossier_preinscription, requete, notification, notification_lecture, piece_jointe_moratoire | Aucune route DELETE ; rôle applicatif sans DELETE sur ces tables | Invariant 1 |
| C11 | etudiant | Unique (matricule) ; déclencheur refusant toute modification du matricule | RG-34 |
| C12 | compteur_matricule | Mise à jour uniquement par `SELECT … FOR UPDATE` dans la transaction de validation | RG-34 |
| C13 | decision_jury | `CHECK (borne_inferieure <= borne_superieure)` ; `note_attribuee` obligatoire sauf portée CREDITS_ANNUELS, où `credits_attribues` est obligatoire | RG-13 |
| C14 | retenue_resultats | Unique (inscription, session) | RG-30 |
| C15 | moratoire | `CHECK (echeance > date_decision)` | RG-29 |
| C16 | inscription | Unique (etudiant, annee) | F-11 |
| C17 | journal_audit | Chaînage par empreinte : chaque ligne porte `empreinte_precedente` (empreinte de la ligne d'identifiant immédiatement inférieur) et `empreinte` = SHA-256 de l'empreinte précédente et du contenu canonique de la ligne ; écriture sérialisée par `pg_advisory_xact_lock` dans la transaction ; unicité de `empreinte` | DA-20 |
| C18 | affectation_enseignement | Index unique partiel (matiere_id) WHERE role = 'RESPONSABLE' AND statut = 'VALIDEE' AND date_fin IS NULL (`affectation_responsable_unique`) : un seul responsable validé en cours par matière ; l'API répond 409 `RESPONSABLE_EXISTANT` | RG-40 |

**Rôles PostgreSQL**

| Rôle | Usage | Droits |
| --- | --- | --- |
| `fseg_admin` | Migrations Prisma (`DATABASE_URL`) | Propriétaire des bases et du schéma ; CREATEDB pour la base fantôme de `prisma migrate dev` ; jamais superutilisateur |
| `fseg_app` | Application (`DATABASE_URL_APP`) | SELECT, INSERT, UPDATE, DELETE sur les tables créées par les migrations (privilèges par défaut), sauf : sur `journal_audit`, SELECT et INSERT seulement (C9 ; la lecture sert au chaînage et à la consultation F-55) ; sur les tables de C10, ni DELETE ni TRUNCATE ; aucun droit de créer ou modifier la structure |
| `fseg_sauvegarde` | Sauvegarde (tâche R-03) | Lecture seule, utilisé par `pg_dump` |
| `fseg_lecture` | Statistiques et contrôles ponctuels (tâche R-03) | Lecture seule, sans les tables d'identité si non nécessaire |

`fseg_admin` et `fseg_app` sont créés par `scripts/sql/roles.sql`, joué par `envsetting.sh` sur un poste et par `scripts/ci/preparer-base-test.sh` en intégration continue ; les retraits de C9 et C10 et la contrainte C1 sont faits par la première migration (`prisma/migrations/20261211025425_initial/`) ; C4, C5, C7 et C18 par la migration `20261212100000_maquette_regles_enseignants`, vérifiées par les tests de l'API (une pondération à 150 % ou des crédits nuls écrits directement en base sont refusés). Les tests d'intégration (`apps/api/test/base/droits-base.spec.ts`) exécutent, avec le rôle `fseg_app`, un UPDATE et un DELETE sur `journal_audit` et un DELETE sur chaque table de C10 : tous doivent échouer ; ils vérifient aussi qu'un paiement de montant nul ou négatif est refusé.

**Chaînage du journal (DA-20)**

Les droits PostgreSQL empêchent l'application de modifier le journal, mais pas un administrateur de la base. Le chaînage rend toute modification visible, même faite directement en base :

1. **Écriture** (`apps/api/src/audit/`) : dans la transaction de l'opération, le service d'audit prend un verrou (`SELECT pg_advisory_xact_lock(<clé du journal>)`), lit l'empreinte de la dernière ligne, réserve l'identifiant de la nouvelle ligne (`nextval` de la séquence, sous le verrou), puis calcule `empreinte = SHA-256` du **tableau JSON** `[empreintePrecedente, id, date, utilisateurId, action, objet, objetId, ancienneValeur, nouvelleValeur, motif]` et insère la ligne. Le tableau JSON lève toute ambiguïté de séparateur ; une valeur absente vaut `null` ; la date est au format ISO 8601 à la milliseconde (précision de la colonne) ; les valeurs JSON sont normalisées comme à leur relecture en base (dates en chaînes, décimaux en chaînes) puis leurs clés triées à toute profondeur, pour qu'un recalcul donne toujours le même résultat. L'adresse IP et le poste ne sont pas couverts par l'empreinte. Test : vingt écritures simultanées restent chaînées ; une ligne modifiée ou supprimée est détectée.
2. **Vérification** : chaque nuit, après la sauvegarde, une tâche recalcule toute la chaîne (ou depuis le dernier point vérifié) ; le résultat est écrit dans le registre d'exploitation et affiché sur le tableau de bord de l'administrateur. La vérification est aussi lançable à la demande depuis É-20 (« Vérifier l'intégrité du journal », F-55).
3. **Ancrage** : chaque nuit, l'empreinte de la dernière ligne et son identifiant sont copiés dans le fichier de sauvegarde et dans le registre d'exploitation (hors de la base). Une réécriture complète de la chaîne par quelqu'un qui aurait accès à la base ne correspond plus aux empreintes ancrées.
4. **Rupture** : une ligne dont l'empreinte recalculée diffère, une ligne manquante ou une empreinte ancrée introuvable déclenchent l'alerte et la procédure RB-05 (Livre 12).
