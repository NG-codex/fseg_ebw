<!-- Fichier généré par `pnpm docs:generer`. Ne pas modifier à la main. -->

# Routes de l'API (générées depuis apps/api/src/**/*.controller.ts)

| Méthode | Route | Droits | Fichier |
| --- | --- | --- | --- |
| GET | `/api/v1/affectations-profils` | F-53 (L) | apps/api/src/comptes/comptes.controller.ts |
| DELETE | `/api/v1/affectations-profils/:id` | F-53 (E) | apps/api/src/comptes/comptes.controller.ts |
| POST | `/api/v1/affectations-profils/:id/valider` | F-53 (V) | apps/api/src/comptes/comptes.controller.ts |
| GET | `/api/v1/annees` | F-01 (L) | apps/api/src/parametrage/annees.controller.ts |
| POST | `/api/v1/annees` | F-01 (E) | apps/api/src/parametrage/annees.controller.ts |
| POST | `/api/v1/annees/:id/cloturer` | F-01 (V) | apps/api/src/parametrage/annees.controller.ts |
| POST | `/api/v1/annees/:id/dupliquer` | F-04 (E) | apps/api/src/parametrage/annees.controller.ts |
| POST | `/api/v1/annees/:id/valider` | F-01 (V) | apps/api/src/parametrage/annees.controller.ts |
| POST | `/api/v1/audit/verification` | F-55 (L) | apps/api/src/audit/journal.controller.ts |
| POST | `/api/v1/auth/connexion` | public (sans connexion) | apps/api/src/auth/auth.controller.ts |
| POST | `/api/v1/auth/deconnexion` | connecté (tout profil) | apps/api/src/auth/auth.controller.ts |
| POST | `/api/v1/auth/mot-de-passe` | connecté (tout profil) | apps/api/src/auth/auth.controller.ts |
| GET | `/api/v1/enseignants` | F-49 (L) | apps/api/src/enseignants/enseignants.controller.ts |
| GET | `/api/v1/enseignants` | F-67 (L) | apps/api/src/enseignants/enseignants.controller.ts |
| POST | `/api/v1/enseignants` | F-49 (E) | apps/api/src/enseignants/enseignants.controller.ts |
| POST | `/api/v1/enseignants` | F-67 (E) | apps/api/src/enseignants/enseignants.controller.ts |
| GET | `/api/v1/enseignants/:id` | F-49 (L) | apps/api/src/enseignants/enseignants.controller.ts |
| PATCH | `/api/v1/enseignants/:id` | F-49 (E) | apps/api/src/enseignants/enseignants.controller.ts |
| POST | `/api/v1/enseignants/:id/annuler` | F-67 (E) | apps/api/src/enseignants/enseignants.controller.ts |
| POST | `/api/v1/enseignants/:id/cloturer` | F-67 (E) | apps/api/src/enseignants/enseignants.controller.ts |
| POST | `/api/v1/enseignants/reprendre` | F-67 (E) | apps/api/src/enseignants/enseignants.controller.ts |
| POST | `/api/v1/enseignants/valider` | F-67 (V) | apps/api/src/enseignants/enseignants.controller.ts |
| GET | `/api/v1/etablissement` | F-57 (L) | apps/api/src/etablissement/etablissement.controller.ts |
| POST | `/api/v1/etablissement/apercu` | F-57 (L) | apps/api/src/etablissement/etablissement.controller.ts |
| GET | `/api/v1/etablissement/entete-public` | public (sans connexion) | apps/api/src/etablissement/etablissement.controller.ts |
| POST | `/api/v1/etablissement/logos` | F-57 (E) | apps/api/src/etablissement/etablissement.controller.ts |
| GET | `/api/v1/etablissement/logos/:fichier` | public (sans connexion) | apps/api/src/etablissement/etablissement.controller.ts |
| GET | `/api/v1/etablissement/versions` | F-57 (L) | apps/api/src/etablissement/etablissement.controller.ts |
| POST | `/api/v1/etablissement/versions` | F-57 (E) | apps/api/src/etablissement/etablissement.controller.ts |
| PATCH | `/api/v1/etablissement/versions/:id` | F-57 (E) | apps/api/src/etablissement/etablissement.controller.ts |
| POST | `/api/v1/etablissement/versions/:id/soumettre` | F-57 (E) | apps/api/src/etablissement/etablissement.controller.ts |
| POST | `/api/v1/etablissement/versions/:id/valider` | F-57 (V) | apps/api/src/etablissement/etablissement.controller.ts |
| GET | `/api/v1/formations` | F-02 (L) | apps/api/src/parametrage/maquette.controller.ts |
| POST | `/api/v1/formations` | F-02 (E) | apps/api/src/parametrage/maquette.controller.ts |
| GET | `/api/v1/formations/:id/maquette` | F-03 (L) | apps/api/src/parametrage/maquette.controller.ts |
| GET | `/api/v1/formations/:id/ues` | F-03 (L) | apps/api/src/parametrage/maquette.controller.ts |
| POST | `/api/v1/formations/:id/ues` | F-03 (E) | apps/api/src/parametrage/maquette.controller.ts |
| POST | `/api/v1/formations/:id/valider-maquette` | F-03 (E) | apps/api/src/parametrage/maquette.controller.ts |
| GET | `/api/v1/habilitations` | F-53 (L) | apps/api/src/comptes/comptes.controller.ts |
| GET | `/api/v1/jeux-regles` | F-05 (L) | apps/api/src/parametrage/jeux-regles.controller.ts |
| POST | `/api/v1/jeux-regles` | F-05 (E) | apps/api/src/parametrage/jeux-regles.controller.ts |
| PATCH | `/api/v1/jeux-regles/:id` | F-05 (E) | apps/api/src/parametrage/jeux-regles.controller.ts |
| POST | `/api/v1/jeux-regles/:id/soumettre` | F-05 (E) | apps/api/src/parametrage/jeux-regles.controller.ts |
| POST | `/api/v1/jeux-regles/:id/valider` | F-05 (V) | apps/api/src/parametrage/jeux-regles.controller.ts |
| GET | `/api/v1/jeux-regles/schema` | F-05 (L) | apps/api/src/parametrage/jeux-regles.controller.ts |
| POST | `/api/v1/jeux-regles/tester` | F-05 (L) | apps/api/src/parametrage/jeux-regles.controller.ts |
| GET | `/api/v1/journal` | F-55 (L) | apps/api/src/audit/journal.controller.ts |
| PATCH | `/api/v1/matieres/:id` | F-03 (E) | apps/api/src/parametrage/maquette.controller.ts |
| GET | `/api/v1/moi` | connecté (tout profil) | apps/api/src/auth/auth.controller.ts |
| PATCH | `/api/v1/moi/langue` | connecté (tout profil) | apps/api/src/auth/auth.controller.ts |
| GET | `/api/v1/sante` | public (sans connexion) | apps/api/src/sante/sante.controller.ts |
| PATCH | `/api/v1/ues/:id` | F-03 (E) | apps/api/src/parametrage/maquette.controller.ts |
| POST | `/api/v1/ues/:id/matieres` | F-03 (E) | apps/api/src/parametrage/maquette.controller.ts |
| GET | `/api/v1/utilisateurs` | F-52 (L) | apps/api/src/comptes/comptes.controller.ts |
| POST | `/api/v1/utilisateurs` | F-52 (E) | apps/api/src/comptes/comptes.controller.ts |
| DELETE | `/api/v1/utilisateurs/:id` | F-52 (E) | apps/api/src/comptes/comptes.controller.ts |
| GET | `/api/v1/utilisateurs/:id` | F-52 (L) | apps/api/src/comptes/comptes.controller.ts |
| PATCH | `/api/v1/utilisateurs/:id` | F-52 (E) | apps/api/src/comptes/comptes.controller.ts |
| POST | `/api/v1/utilisateurs/:id/activer` | F-52 (E) | apps/api/src/comptes/comptes.controller.ts |
| POST | `/api/v1/utilisateurs/:id/affectations` | F-53 (E) | apps/api/src/comptes/comptes.controller.ts |
| POST | `/api/v1/utilisateurs/:id/debloquer` | F-52 (E) | apps/api/src/comptes/comptes.controller.ts |
| POST | `/api/v1/utilisateurs/:id/desactiver` | F-52 (E) | apps/api/src/comptes/comptes.controller.ts |
| POST | `/api/v1/utilisateurs/:id/mot-de-passe` | F-52 (E) | apps/api/src/comptes/comptes.controller.ts |
