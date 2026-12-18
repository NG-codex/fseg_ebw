// Tableau de bord (É-02, I1-11, I2-10) : cartes « À faire » calculées par le serveur selon les droits de
// l'utilisateur (jamais selon un code de profil), sessions de l'année, indicateurs clés. Schémas stricts (DA-42) :
// la réponse est servie aussi aux opérateurs de saisie anonyme et ne peut porter aucun champ d'identité.
import { z } from 'zod';

export const TableauDeBordRequeteSchema = z.object({ annee: z.string().uuid().optional() });
export type TableauDeBordRequete = z.infer<typeof TableauDeBordRequeteSchema>;

export const CodeCarteSchema = z.enum([
  // Exécution (scolarité)
  'IMPORTS_EN_ATTENTE',
  'ETUDIANTS_SECOURS_NON_CONFIRMES',
  'REQUETES_NON_TRANSMISES',
  'DOSSIERS_PREINSCRIPTION',
  'PROGRAMMES_A_GENERER',
  // Saisie (en-têtes, notes de TD, notes d'examen)
  'EN_TETES_MANQUANTS',
  'NOTES_TD_MANQUANTES',
  'COPIES_SANS_NOTE',
  // Contrôle (examens)
  'EPREUVES_A_CONTROLER',
  'NOTES_TD_A_VALIDER',
  'REQUETES_A_TRAITER',
  'PROGRAMMES_A_VALIDER',
  'ACQUIS_A_VALIDER',
  // Jury
  'SESSIONS_PV_PROVISOIRE',
  // Validations (responsable de la faculté et validateurs)
  'ANNULATIONS_PAIEMENT',
  'ANNEES_A_VALIDER',
  'JEUX_REGLES_A_VALIDER',
  'PROFILS_A_VALIDER',
  'AFFECTATIONS_A_VALIDER',
  'ETABLISSEMENT_A_VALIDER',
  'MORATOIRES_A_VALIDER',
  'CORRECTIONS_A_VALIDER',
  // Demandes de correction (RG-57) : à qui peut les traiter
  'DEMANDES_CORRECTION',
]);
export type CodeCarte = z.infer<typeof CodeCarteSchema>;

// Détail d'une carte par épreuve ou par matière : code, intitulés et compteur, jamais d'identité d'étudiant.
export const DetailCarteSchema = z
  .object({
    id: z.string(), // épreuve ou matière
    code: z.string(), // code de la matière
    intitule: z.string(),
    intituleEn: z.string().nullable(),
    compteur: z.number().int(),
  })
  .strict();
export type DetailCarte = z.infer<typeof DetailCarteSchema>;

export const CarteSchema = z
  .object({
    code: CodeCarteSchema,
    compteur: z.number().int().positive(), // une carte à 0 n'est pas servie (É-02 critère 3)
    ecran: z.string(), // écran cible, ex. « E-05 »
    filtres: z.record(z.string(), z.string()), // filtres à pré-remplir sur l'écran cible
    details: z.array(DetailCarteSchema), // par épreuve ou par matière ; vide sinon
    complements: z.record(z.string(), z.number().int()), // ex. { doublonsPossibles: 2 }
  })
  .strict();
export type Carte = z.infer<typeof CarteSchema>;

export const SessionTableauSchema = z
  .object({
    id: z.string(),
    semestre: z.number().int(),
    type: z.enum(['NORMALE', 'RATTRAPAGE']),
    etat: z.string(),
    progression: z.number().int().min(0).max(100), // rang de l'état dans le cycle de vie, en pourcentage
  })
  .strict();
export type SessionTableau = z.infer<typeof SessionTableauSchema>;

export const TableauDeBordSchema = z
  .object({
    utilisateur: z.object({ nom: z.string(), prenoms: z.string() }).strict(),
    profils: z.array(z.object({ code: z.string(), libelle: z.string() }).strict()),
    annee: z.object({ id: z.string(), libelle: z.string() }).strict().nullable(),
    cartes: z.array(CarteSchema),
    sessions: z.array(SessionTableauSchema),
    // Indicateurs clés (droit F-47 L) : inscrits, autorisés à composer (payants ou sous moratoire) par semestre.
    indicateurs: z
      .object({ inscrits: z.number().int(), payantsS1: z.number().int(), payantsS2: z.number().int() })
      .strict()
      .nullable(),
  })
  .strict();
export type TableauDeBord = z.infer<typeof TableauDeBordSchema>;
