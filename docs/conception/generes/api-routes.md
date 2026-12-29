<!-- Fichier généré par `pnpm docs:generer`. Ne pas modifier à la main. -->

# Routes de l'API (générées depuis les @Controller de apps/api/src)

| Méthode | Route | Droits | Fichier |
| --- | --- | --- | --- |
| POST | `/api/v1/acquis/:id/annuler` | F-59 (V) | apps/api/src/parcours/programme.controller.ts |
| POST | `/api/v1/acquis/:id/valider` | F-59 (V) | apps/api/src/parcours/programme.controller.ts |
| GET | `/api/v1/acquis/a-valider` | F-59 (L) | apps/api/src/parcours/programme.controller.ts |
| POST | `/api/v1/acquis/valider` | F-59 (V) | apps/api/src/parcours/programme.controller.ts |
| GET | `/api/v1/affectations` | F-67 (L) | apps/api/src/enseignants/enseignants.controller.ts |
| POST | `/api/v1/affectations` | F-67 (E) | apps/api/src/enseignants/enseignants.controller.ts |
| GET | `/api/v1/affectations-profils` | F-53 (L) | apps/api/src/comptes/comptes.controller.ts |
| DELETE | `/api/v1/affectations-profils/:id` | F-53 (E) | apps/api/src/comptes/comptes.controller.ts |
| POST | `/api/v1/affectations-profils/:id/refuser` | F-53 (V) | apps/api/src/comptes/comptes.controller.ts |
| POST | `/api/v1/affectations-profils/:id/valider` | F-53 (V) | apps/api/src/comptes/comptes.controller.ts |
| POST | `/api/v1/affectations/:id/annuler` | F-67 (E) | apps/api/src/enseignants/enseignants.controller.ts |
| POST | `/api/v1/affectations/:id/cloturer` | F-67 (E) | apps/api/src/enseignants/enseignants.controller.ts |
| POST | `/api/v1/affectations/reprendre` | F-67 (E) | apps/api/src/enseignants/enseignants.controller.ts |
| POST | `/api/v1/affectations/valider` | F-67 (V) | apps/api/src/enseignants/enseignants.controller.ts |
| GET | `/api/v1/annees` | F-01 (L) | apps/api/src/parametrage/annees.controller.ts |
| POST | `/api/v1/annees` | F-01 (E) | apps/api/src/parametrage/annees.controller.ts |
| POST | `/api/v1/annees/:id/cloturer` | F-01 (V) | apps/api/src/parametrage/annees.controller.ts |
| POST | `/api/v1/annees/:id/dupliquer` | F-04 (E) | apps/api/src/parametrage/annees.controller.ts |
| POST | `/api/v1/annees/:id/valider` | F-01 (V) | apps/api/src/parametrage/annees.controller.ts |
| POST | `/api/v1/audit/verification` | F-55 (L) | apps/api/src/audit/journal.controller.ts |
| POST | `/api/v1/auth/connexion` | public (sans connexion) | apps/api/src/auth/auth.controller.ts |
| POST | `/api/v1/auth/deconnexion` | connecté (tout profil) | apps/api/src/auth/auth.controller.ts |
| POST | `/api/v1/auth/mot-de-passe` | connecté (tout profil) | apps/api/src/auth/auth.controller.ts |
| GET | `/api/v1/autorisations` | F-15 (L) | apps/api/src/inscriptions/inscriptions.module.ts |
| GET | `/api/v1/autorisations/export.xlsx` | F-15 (L) | apps/api/src/inscriptions/inscriptions.module.ts |
| POST | `/api/v1/copies/:id/annuler` | F-20 (V) | apps/api/src/evaluations/copies.controller.ts |
| PUT | `/api/v1/copies/:id/note` | F-23 (E) | apps/api/src/evaluations/copies.controller.ts |
| POST | `/api/v1/copies/:id/rattacher` | F-20 (V) | apps/api/src/evaluations/copies.controller.ts |
| GET | `/api/v1/demandes-correction` | connecté (tout profil) | apps/api/src/demandes-correction/demandes-correction.controller.ts |
| POST | `/api/v1/demandes-correction` | connecté (tout profil) | apps/api/src/demandes-correction/demandes-correction.controller.ts |
| GET | `/api/v1/demandes-correction/:id` | connecté (tout profil) | apps/api/src/demandes-correction/demandes-correction.controller.ts |
| POST | `/api/v1/demandes-correction/:id/annuler` | connecté (tout profil) | apps/api/src/demandes-correction/demandes-correction.controller.ts |
| POST | `/api/v1/demandes-correction/:id/appliquer` | connecté (tout profil) | apps/api/src/demandes-correction/demandes-correction.controller.ts |
| POST | `/api/v1/demandes-correction/:id/refuser` | connecté (tout profil) | apps/api/src/demandes-correction/demandes-correction.controller.ts |
| POST | `/api/v1/demandes-correction/:id/traiter` | connecté (tout profil) | apps/api/src/demandes-correction/demandes-correction.controller.ts |
| GET | `/api/v1/editions` | F-44 (L) | apps/api/src/editions/editions.controller.ts |
| POST | `/api/v1/editions` | connecté (tout profil) | apps/api/src/editions/editions.controller.ts |
| GET | `/api/v1/editions/:id` | F-44 (L) | apps/api/src/editions/editions.controller.ts |
| GET | `/api/v1/editions/:id/fichier` | F-44 (L) | apps/api/src/editions/editions.controller.ts |
| GET | `/api/v1/editions/catalogue` | F-44 (L) | apps/api/src/editions/editions.controller.ts |
| GET | `/api/v1/editions/verification` | F-44 (L) | apps/api/src/editions/editions.controller.ts |
| GET | `/api/v1/enseignants` | F-49 (L) | apps/api/src/enseignants/enseignants.controller.ts |
| POST | `/api/v1/enseignants` | F-49 (E) | apps/api/src/enseignants/enseignants.controller.ts |
| GET | `/api/v1/enseignants/:id` | F-49 (L) | apps/api/src/enseignants/enseignants.controller.ts |
| PATCH | `/api/v1/enseignants/:id` | F-49 (E) | apps/api/src/enseignants/enseignants.controller.ts |
| GET | `/api/v1/epreuves/:id` | F-28 (L) | apps/api/src/evaluations/epreuves.controller.ts |
| GET | `/api/v1/epreuves/:id/coherence` | F-28 (L) | apps/api/src/evaluations/epreuves.controller.ts |
| GET | `/api/v1/epreuves/:id/copies` | F-20 (L) | apps/api/src/evaluations/epreuves.controller.ts |
| POST | `/api/v1/epreuves/:id/copies` | F-20 (E) | apps/api/src/evaluations/epreuves.controller.ts |
| GET | `/api/v1/epreuves/:id/inscrits` | F-20 (E) | apps/api/src/evaluations/epreuves.controller.ts |
| PUT | `/api/v1/epreuves/:id/intervalle` | F-20 (E) | apps/api/src/evaluations/epreuves.controller.ts |
| POST | `/api/v1/epreuves/:id/lever-anonymat` | F-26 (E) | apps/api/src/evaluations/epreuves.controller.ts |
| GET | `/api/v1/epreuves/:id/notes` | F-23 (L) | apps/api/src/evaluations/epreuves.controller.ts |
| POST | `/api/v1/epreuves/:id/pointage-associations` | F-25 (E) | apps/api/src/evaluations/epreuves.controller.ts |
| POST | `/api/v1/epreuves/:id/pointage-notes` | F-25 (V) | apps/api/src/evaluations/epreuves.controller.ts |
| PUT | `/api/v1/epreuves/:id/presents` | F-20 (E) | apps/api/src/evaluations/epreuves.controller.ts |
| POST | `/api/v1/epreuves/:id/renvoyer-saisie` | F-25 (V) | apps/api/src/evaluations/epreuves.controller.ts |
| GET | `/api/v1/epreuves/:id/sans-en-tete` | F-20 (L) | apps/api/src/evaluations/epreuves.controller.ts |
| POST | `/api/v1/epreuves/:id/terminer-en-tetes` | F-20 (E) | apps/api/src/evaluations/epreuves.controller.ts |
| POST | `/api/v1/epreuves/:id/terminer-notes` | F-23 (E) | apps/api/src/evaluations/epreuves.controller.ts |
| GET | `/api/v1/etablissement` | F-57 (L) | apps/api/src/etablissement/etablissement.controller.ts |
| POST | `/api/v1/etablissement/apercu` | F-57 (L) | apps/api/src/etablissement/etablissement.controller.ts |
| POST | `/api/v1/etablissement/apercu/rendu` | F-57 (L) | apps/api/src/etablissement/etablissement.controller.ts |
| GET | `/api/v1/etablissement/entete-public` | public (sans connexion) | apps/api/src/etablissement/etablissement.controller.ts |
| POST | `/api/v1/etablissement/logos` | F-57 (E) | apps/api/src/etablissement/etablissement.controller.ts |
| GET | `/api/v1/etablissement/logos/:fichier` | public (sans connexion) | apps/api/src/etablissement/etablissement.controller.ts |
| GET | `/api/v1/etablissement/versions` | F-57 (L) | apps/api/src/etablissement/etablissement.controller.ts |
| POST | `/api/v1/etablissement/versions` | F-57 (E) | apps/api/src/etablissement/etablissement.controller.ts |
| PATCH | `/api/v1/etablissement/versions/:id` | F-57 (E) | apps/api/src/etablissement/etablissement.controller.ts |
| POST | `/api/v1/etablissement/versions/:id/soumettre` | F-57 (E) | apps/api/src/etablissement/etablissement.controller.ts |
| POST | `/api/v1/etablissement/versions/:id/valider` | F-57 (V) | apps/api/src/etablissement/etablissement.controller.ts |
| GET | `/api/v1/etudiants` | F-09 (L) | apps/api/src/etudiants/etudiants.module.ts |
| GET | `/api/v1/etudiants/:id` | F-09 (L) | apps/api/src/etudiants/etudiants.module.ts |
| PATCH | `/api/v1/etudiants/:id` | F-08 (E) | apps/api/src/etudiants/etudiants.module.ts |
| GET | `/api/v1/etudiants/:id/acquis` | F-60 (L) | apps/api/src/parcours/programme.controller.ts |
| POST | `/api/v1/etudiants/:id/acquis` | F-59 (E) | apps/api/src/parcours/programme.controller.ts |
| GET | `/api/v1/etudiants/:id/requetes` | F-39 (L) | apps/api/src/etudiants/etudiants.module.ts |
| GET | `/api/v1/etudiants/:id/resultats` | F-60 (L) | apps/api/src/etudiants/etudiants.module.ts |
| POST | `/api/v1/etudiants/:id/valider-secours` | F-08bis (V) | apps/api/src/etudiants/etudiants.module.ts |
| POST | `/api/v1/etudiants/secours` | F-08bis (E) | apps/api/src/etudiants/etudiants.module.ts |
| GET | `/api/v1/formations` | F-02 (L) | apps/api/src/parametrage/maquette.controller.ts |
| POST | `/api/v1/formations` | F-02 (E) | apps/api/src/parametrage/maquette.controller.ts |
| GET | `/api/v1/formations/:id/maquette` | F-03 (L) | apps/api/src/parametrage/maquette.controller.ts |
| GET | `/api/v1/formations/:id/ues` | F-03 (L) | apps/api/src/parametrage/maquette.controller.ts |
| POST | `/api/v1/formations/:id/ues` | F-03 (E) | apps/api/src/parametrage/maquette.controller.ts |
| POST | `/api/v1/formations/:id/valider-maquette` | F-03 (E) | apps/api/src/parametrage/maquette.controller.ts |
| GET | `/api/v1/habilitations` | F-53 (L) | apps/api/src/comptes/comptes.controller.ts |
| GET | `/api/v1/imports` | connecté (tout profil) | apps/api/src/imports/imports.module.ts |
| POST | `/api/v1/imports` | connecté (tout profil) | apps/api/src/imports/imports.module.ts |
| GET | `/api/v1/imports/:id` | connecté (tout profil) | apps/api/src/imports/imports.module.ts |
| POST | `/api/v1/imports/:id/abandonner` | connecté (tout profil) | apps/api/src/imports/imports.module.ts |
| POST | `/api/v1/imports/:id/correspondance` | connecté (tout profil) | apps/api/src/imports/imports.module.ts |
| POST | `/api/v1/imports/:id/executer` | connecté (tout profil) | apps/api/src/imports/imports.module.ts |
| GET | `/api/v1/imports/:id/rapport` | connecté (tout profil) | apps/api/src/imports/imports.module.ts |
| GET | `/api/v1/imports/:id/rejets.xlsx` | connecté (tout profil) | apps/api/src/imports/imports.module.ts |
| GET | `/api/v1/imports/modeles/:type` | connecté (tout profil) | apps/api/src/imports/imports.module.ts |
| POST | `/api/v1/inscriptions` | F-11 (E) | apps/api/src/inscriptions/inscriptions.module.ts |
| GET | `/api/v1/inscriptions/:id` | F-14 (L) | apps/api/src/inscriptions/inscriptions.module.ts |
| POST | `/api/v1/inscriptions/:id/moratoires` | F-61 (E) | apps/api/src/inscriptions/inscriptions.module.ts |
| POST | `/api/v1/inscriptions/:id/paiements` | F-12 (E) | apps/api/src/inscriptions/inscriptions.module.ts |
| GET | `/api/v1/inscriptions/:id/programme` | F-58 (L) | apps/api/src/parcours/programme.controller.ts |
| POST | `/api/v1/inscriptions/:id/programme/generer` | F-58 (E) | apps/api/src/parcours/programme.controller.ts |
| POST | `/api/v1/inscriptions/:id/programme/lignes` | F-58 (E) | apps/api/src/parcours/programme.controller.ts |
| POST | `/api/v1/inscriptions/:id/programme/rouvrir` | F-58 (V) | apps/api/src/parcours/programme.controller.ts |
| POST | `/api/v1/inscriptions/:id/programme/valider` | F-58 (V) | apps/api/src/parcours/programme.controller.ts |
| GET | `/api/v1/inscriptions/rappel/:etudiantId` | F-11 (E) | apps/api/src/inscriptions/inscriptions.module.ts |
| GET | `/api/v1/jeux-regles` | F-05 (L) | apps/api/src/parametrage/jeux-regles.controller.ts |
| POST | `/api/v1/jeux-regles` | F-05 (E) | apps/api/src/parametrage/jeux-regles.controller.ts |
| PATCH | `/api/v1/jeux-regles/:id` | F-05 (E) | apps/api/src/parametrage/jeux-regles.controller.ts |
| POST | `/api/v1/jeux-regles/:id/soumettre` | F-05 (E) | apps/api/src/parametrage/jeux-regles.controller.ts |
| POST | `/api/v1/jeux-regles/:id/valider` | F-05 (V) | apps/api/src/parametrage/jeux-regles.controller.ts |
| GET | `/api/v1/jeux-regles/schema` | F-05 (L) | apps/api/src/parametrage/jeux-regles.controller.ts |
| POST | `/api/v1/jeux-regles/tester` | F-05 (L) | apps/api/src/parametrage/jeux-regles.controller.ts |
| GET | `/api/v1/journal` | F-55 (L) | apps/api/src/audit/journal.controller.ts |
| GET | `/api/v1/jurys` | F-43 (L) | apps/api/src/deliberations/jurys.controller.ts |
| POST | `/api/v1/jurys` | F-41 (E) | apps/api/src/deliberations/jurys.controller.ts |
| GET | `/api/v1/jurys/:id` | F-43 (L) | apps/api/src/deliberations/jurys.controller.ts |
| POST | `/api/v1/jurys/:id/listes` | F-43 (E) | apps/api/src/deliberations/jurys.controller.ts |
| POST | `/api/v1/jurys/listes/:id/actualiser` | F-43 (E) | apps/api/src/deliberations/jurys.controller.ts |
| GET | `/api/v1/jurys/listes/:id/signee` | F-43 (L) | apps/api/src/deliberations/jurys.controller.ts |
| POST | `/api/v1/jurys/listes/:id/signee` | F-43 (E) | apps/api/src/deliberations/jurys.controller.ts |
| POST | `/api/v1/jurys/listes/:id/valider` | F-43 (V) | apps/api/src/deliberations/jurys.controller.ts |
| POST | `/api/v1/lignes-programme/:id/retirer` | F-58 (E) | apps/api/src/parcours/programme.controller.ts |
| PATCH | `/api/v1/matieres/:id` | F-03 (E) | apps/api/src/parametrage/maquette.controller.ts |
| GET | `/api/v1/matieres/:id/notes-td` | F-16 (L) | apps/api/src/notes-td/notes-td.controller.ts |
| PUT | `/api/v1/matieres/:id/notes-td` | F-16 (E) | apps/api/src/notes-td/notes-td.controller.ts |
| PUT | `/api/v1/matieres/:id/notes-td/:inscriptionId` | F-16 (E) | apps/api/src/notes-td/notes-td.controller.ts |
| POST | `/api/v1/matieres/:id/notes-td/:inscriptionId/corriger` | F-18 (V) | apps/api/src/notes-td/notes-td.controller.ts |
| GET | `/api/v1/matieres/:id/notes-td/:inscriptionId/historique` | F-16 (L) | apps/api/src/notes-td/notes-td.controller.ts |
| GET | `/api/v1/matieres/:id/notes-td/fiche` | F-19 (L) | apps/api/src/notes-td/notes-td.controller.ts |
| POST | `/api/v1/matieres/:id/notes-td/terminer` | F-16 (E) | apps/api/src/notes-td/notes-td.controller.ts |
| POST | `/api/v1/matieres/:id/notes-td/valider` | F-18 (V) | apps/api/src/notes-td/notes-td.controller.ts |
| GET | `/api/v1/moi` | connecté (tout profil) | apps/api/src/auth/auth.controller.ts |
| PATCH | `/api/v1/moi/langue` | connecté (tout profil) | apps/api/src/auth/auth.controller.ts |
| GET | `/api/v1/moratoires` | F-61 (L) | apps/api/src/inscriptions/inscriptions.module.ts |
| POST | `/api/v1/moratoires/:id/annuler` | F-61 (V) | apps/api/src/inscriptions/inscriptions.module.ts |
| POST | `/api/v1/moratoires/:id/pieces-jointes` | F-61 (E) | apps/api/src/inscriptions/inscriptions.module.ts |
| GET | `/api/v1/moratoires/:id/pieces-jointes/:pieceId` | F-61 (L) | apps/api/src/inscriptions/inscriptions.module.ts |
| POST | `/api/v1/moratoires/:id/refuser` | F-61 (V) | apps/api/src/inscriptions/inscriptions.module.ts |
| POST | `/api/v1/moratoires/:id/valider` | F-61 (V) | apps/api/src/inscriptions/inscriptions.module.ts |
| GET | `/api/v1/moratoires/pieces` | F-61 (L) | apps/api/src/inscriptions/inscriptions.module.ts |
| POST | `/api/v1/moratoires/pieces` | F-80 (E) | apps/api/src/inscriptions/inscriptions.module.ts |
| PATCH | `/api/v1/moratoires/pieces/:id` | F-80 (E) | apps/api/src/inscriptions/inscriptions.module.ts |
| GET | `/api/v1/notes-td` | F-16 (L) | apps/api/src/notes-td/notes-td.controller.ts |
| GET | `/api/v1/notifications` | connecté (tout profil) | apps/api/src/notifications/notifications.controller.ts |
| POST | `/api/v1/notifications/:id/lu` | connecté (tout profil) | apps/api/src/notifications/notifications.controller.ts |
| GET | `/api/v1/notifications/non-lues` | connecté (tout profil) | apps/api/src/notifications/notifications.controller.ts |
| POST | `/api/v1/notifications/tout-lu` | connecté (tout profil) | apps/api/src/notifications/notifications.controller.ts |
| POST | `/api/v1/paiements/:id/annuler` | F-13 (E) | apps/api/src/inscriptions/inscriptions.module.ts |
| POST | `/api/v1/paiements/:id/certifier` | F-12 (E) | apps/api/src/inscriptions/inscriptions.module.ts |
| POST | `/api/v1/paiements/:id/refuser-annulation` | F-13 (V) | apps/api/src/inscriptions/inscriptions.module.ts |
| POST | `/api/v1/paiements/:id/valider-annulation` | F-13 (V) | apps/api/src/inscriptions/inscriptions.module.ts |
| GET | `/api/v1/paiements/annulations` | F-13 (V) | apps/api/src/inscriptions/inscriptions.module.ts |
| GET | `/api/v1/parametrage/modele` | F-71 (L) | apps/api/src/imports/imports.module.ts |
| GET | `/api/v1/parametrage/modele/apercu` | F-71 (L) | apps/api/src/imports/imports.module.ts |
| GET | `/api/v1/parcours` | F-58 (L) | apps/api/src/parcours/liste-parcours.controller.ts |
| GET | `/api/v1/parcours/impression` | F-58 (L) | apps/api/src/parcours/liste-parcours.controller.ts |
| POST | `/api/v1/programmes/generer` | F-58 (E) | apps/api/src/parcours/programme.controller.ts |
| GET | `/api/v1/referentiel/cycles` | connecté (tout profil) | apps/api/src/parametrage/referentiel.controller.ts |
| GET | `/api/v1/referentiel/filieres` | connecté (tout profil) | apps/api/src/parametrage/referentiel.controller.ts |
| GET | `/api/v1/referentiel/niveaux` | connecté (tout profil) | apps/api/src/parametrage/referentiel.controller.ts |
| GET | `/api/v1/referentiel/specialites` | connecté (tout profil) | apps/api/src/parametrage/referentiel.controller.ts |
| GET | `/api/v1/requetes` | F-39 (L) | apps/api/src/requetes/requetes.controller.ts |
| POST | `/api/v1/requetes` | F-37 (E) | apps/api/src/requetes/requetes.controller.ts |
| GET | `/api/v1/requetes/:id` | F-39 (L) | apps/api/src/requetes/requetes.controller.ts |
| POST | `/api/v1/requetes/:id/traiter` | F-38 (V) | apps/api/src/requetes/requetes.controller.ts |
| GET | `/api/v1/retenues` | F-62 (L) | apps/api/src/inscriptions/inscriptions.module.ts |
| POST | `/api/v1/retenues/:id/lever` | F-62 (V) | apps/api/src/inscriptions/inscriptions.module.ts |
| GET | `/api/v1/sante` | public (sans connexion) | apps/api/src/sante/sante.controller.ts |
| GET | `/api/v1/sessions` | F-76 (L) | apps/api/src/sessions/sessions.controller.ts |
| POST | `/api/v1/sessions` | F-76 (E) | apps/api/src/sessions/sessions.controller.ts |
| GET | `/api/v1/sessions/:id` | F-28 (L) | apps/api/src/sessions/sessions.controller.ts |
| POST | `/api/v1/sessions/:id/calculer` | F-27 (E) | apps/api/src/resultats/resultats.controller.ts |
| GET | `/api/v1/sessions/:id/coherence` | F-28 (L) | apps/api/src/evaluations/epreuves.controller.ts |
| POST | `/api/v1/sessions/:id/controler` | F-25 (V) | apps/api/src/sessions/sessions.controller.ts |
| GET | `/api/v1/sessions/:id/decisions` | F-34 (L) | apps/api/src/resultats/deliberation.controller.ts |
| POST | `/api/v1/sessions/:id/decisions` | F-34 (E) | apps/api/src/resultats/deliberation.controller.ts |
| POST | `/api/v1/sessions/:id/deliberer` | F-34 (E) | apps/api/src/resultats/deliberation.controller.ts |
| GET | `/api/v1/sessions/:id/elements-deliberation` | F-34 (L) | apps/api/src/deliberations/elements-deliberation.controller.ts |
| POST | `/api/v1/sessions/:id/elements-deliberation` | F-34 (E) | apps/api/src/deliberations/elements-deliberation.controller.ts |
| GET | `/api/v1/sessions/:id/elements-deliberation/fichier` | F-34 (L) | apps/api/src/deliberations/elements-deliberation.controller.ts |
| GET | `/api/v1/sessions/:id/epreuves` | F-28 (L) | apps/api/src/evaluations/epreuves.controller.ts |
| POST | `/api/v1/sessions/:id/epreuves/generer` | F-76 (E) | apps/api/src/sessions/sessions.controller.ts |
| POST | `/api/v1/sessions/:id/lever-anonymat` | F-26 (E) | apps/api/src/sessions/sessions.controller.ts |
| POST | `/api/v1/sessions/:id/mode-calcul` | F-76 (E) | apps/api/src/resultats/resultats.controller.ts |
| GET | `/api/v1/sessions/:id/publication/apercu` | F-40 (L) | apps/api/src/resultats/resultats.controller.ts |
| POST | `/api/v1/sessions/:id/publication/demande` | F-40 (E) | apps/api/src/resultats/resultats.controller.ts |
| POST | `/api/v1/sessions/:id/publication/refus` | F-40 (V) | apps/api/src/resultats/resultats.controller.ts |
| POST | `/api/v1/sessions/:id/publier` | F-40 (V) | apps/api/src/resultats/resultats.controller.ts |
| POST | `/api/v1/sessions/:id/pv-provisoire` | F-33 (E) | apps/api/src/resultats/deliberation.controller.ts |
| POST | `/api/v1/sessions/:id/rattrapage` | F-32 (V) | apps/api/src/resultats/resultats.controller.ts |
| POST | `/api/v1/sessions/:id/renvoyer-saisie` | F-25 (V) | apps/api/src/sessions/sessions.controller.ts |
| GET | `/api/v1/sessions/:id/reouverture/apercu` | F-78 (L) | apps/api/src/resultats/verrouillage.controller.ts |
| POST | `/api/v1/sessions/:id/reouverture/demande` | F-78 (E) | apps/api/src/resultats/verrouillage.controller.ts |
| POST | `/api/v1/sessions/:id/reouverture/refus` | F-78 (V) | apps/api/src/resultats/verrouillage.controller.ts |
| GET | `/api/v1/sessions/:id/resultats` | F-29 (L) | apps/api/src/resultats/resultats.controller.ts |
| GET | `/api/v1/sessions/:id/resultats/credits` | F-30 (L) | apps/api/src/resultats/resultats.controller.ts |
| GET | `/api/v1/sessions/:id/resultats/ue` | F-30 (L) | apps/api/src/resultats/resultats.controller.ts |
| POST | `/api/v1/sessions/:id/rouvrir` | F-78 (V) | apps/api/src/resultats/verrouillage.controller.ts |
| GET | `/api/v1/sessions/:id/suivi` | F-28 (L) | apps/api/src/resultats/resultats.controller.ts |
| POST | `/api/v1/sessions/:id/verrouiller` | F-36 (V) | apps/api/src/resultats/verrouillage.controller.ts |
| GET | `/api/v1/tableau-de-bord` | connecté (tout profil) | apps/api/src/tableau/tableau.module.ts |
| GET | `/api/v1/taches/:id` | connecté (tout profil) | apps/api/src/taches/taches.controller.ts |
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
