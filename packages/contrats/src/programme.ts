// Programme de l'inscription et acquis (RG-19 à RG-26, É-22, I1-12) : génération des lignes (COURANTE, REPRISE,
// dispenses par les acquis), dettes saisies à la main (RG-22), retrait ou dispense motivés, validation et
// réouverture par le responsable des examens (F-58) ; acquis historiques saisis, validés ou annulés (F-59).
import { z } from 'zod';
import { MotifSchema } from './commun.js';

const ERR = 'erreurs.programme';

// POST /programmes/generer : génération groupée pour une formation, ou pour toutes les formations d'une année.
export const GenerationProgrammesSchema = z
  .object({ annee: z.string().uuid().optional(), formation: z.string().uuid().optional() })
  .refine((g) => g.annee !== undefined || g.formation !== undefined, {
    message: `${ERR}.perimetreRequis`,
    path: ['formation'],
  });
export type GenerationProgrammes = z.infer<typeof GenerationProgrammesSchema>;

export const BilanGenerationSchema = z.object({
  inscriptions: z.number().int(), // programmes générés ou complétés
  lignesCreees: z.number().int(),
  programmesValidesIgnores: z.number().int(), // un programme validé n'est plus régénéré
});
export type BilanGeneration = z.infer<typeof BilanGenerationSchema>;

export const TypeLigneProgrammeSchema = z.enum(['COURANTE', 'REPRISE', 'DETTE']);

export const LigneProgrammeSchema = z.object({
  id: z.string(),
  matiereId: z.string(),
  code: z.string(),
  intitule: z.string(),
  intituleEn: z.string().nullable(),
  ue: z.string(), // code de l'UE
  semestre: z.number().int(),
  credits: z.string(), // décimal en chaîne
  niveau: z.string(), // niveau de la matière (« L1 ») : regroupement par niveau d'É-22 (dettes)
  type: TypeLigneProgrammeSchema,
  dispensee: z.boolean(),
  acquis: z.object({ id: z.string(), annee: z.string(), noteFinale: z.string().nullable() }).nullable(), // RG-20
  noteTdReportee: z.string().nullable(), // RG-21
  annulee: z.boolean(),
  motif: z.string().nullable(),
  referencePv: z.string().nullable(), // dette (RG-22) : référence du PV qui l'a fixée
});
export type LigneProgramme = z.infer<typeof LigneProgrammeSchema>;

export const ProgrammeSchema = z.object({
  inscriptionId: z.string(),
  statutInscription: z.enum(['NOUVEAU', 'REDOUBLANT', 'PASSAGE_CONDITIONNEL']),
  formation: z.string(), // ex. « L1 SEG »
  niveau: z.string(), // niveau d'inscription
  validationRequise: z.boolean(), // REDOUBLANT et PASSAGE_CONDITIONNEL (RG-19)
  utilisable: z.boolean(), // le programme peut servir aux examens (non requis, ou validé)
  valideLe: z.string().nullable(),
  validePar: z.string().nullable(),
  // RG-25 : inscriptions antérieures au même niveau ; alerte si le maximum du jeu de règles est dépassé.
  redoublements: z.object({ nombre: z.number().int(), maximum: z.number().int().nullable(), depassement: z.boolean() }),
  lignes: z.array(LigneProgrammeSchema),
});
export type Programme = z.infer<typeof ProgrammeSchema>;

// POST /inscriptions/{id}/programme/lignes (F-58 E) : dette d'un niveau inférieur (RG-22), motif et référence du PV.
export const AjoutDetteSchema = z.object({
  matiereId: z.string().uuid(),
  motif: MotifSchema,
  referencePv: z.string().trim().min(1, `${ERR}.referencePv`).max(80, `${ERR}.referencePv`),
});
export type AjoutDette = z.infer<typeof AjoutDetteSchema>;

// POST /lignes-programme/{id}/retirer (F-58 E) : ligne annulée (retirée) ou dispensée, jamais supprimée.
export const RetraitLigneSchema = z.object({ motif: MotifSchema, mode: z.enum(['ANNULER', 'DISPENSER']) });
export type RetraitLigne = z.infer<typeof RetraitLigneSchema>;

// POST /inscriptions/{id}/programme/rouvrir (F-58 V) et POST /acquis/{id}/annuler (F-59 V) : motif obligatoire.
export const MotifObligatoireSchema = z.object({ motif: MotifSchema });

// ─── Acquis (F-59, F-60) ───

const DECIMAL = /^\d{1,2}(\.\d{1,2})?$/;
const noteSur20 = z.coerce
  .string()
  .regex(DECIMAL, 'erreurs.jeuRegles.decimalInvalide')
  .refine((n) => Number(n) <= 20, 'erreurs.jeuRegles.noteHorsBareme');

// POST /etudiants/{id}/acquis : acquis historique (repris d'un PV antérieur à l'application), en attente de RE.
export const AcquisCreationSchema = z.object({
  niveau: z.enum(['MATIERE', 'UE']),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9][A-Z0-9-]{1,11}$/, 'erreurs.maquette.code'),
  anneeLibelle: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{4}$/, 'erreurs.annee.libelle'),
  noteFinale: noteSur20.nullable().optional(),
  noteTd: noteSur20.nullable().optional(),
  creditsAcquis: z.coerce
    .string()
    .regex(/^\d{1,3}(\.\d{1,2})?$/, 'erreurs.maquette.credits')
    .nullable()
    .optional(),
  referencePv: z.string().trim().min(1, `${ERR}.referencePv`).max(80, `${ERR}.referencePv`),
});
export type AcquisCreation = z.infer<typeof AcquisCreationSchema>;

export const AcquisSchema = z.object({
  id: z.string(),
  niveau: z.enum(['MATIERE', 'UE']),
  code: z.string(),
  intitule: z.string().nullable(), // intitulé de la matière ou de l'UE de l'année d'acquisition, s'il est connu
  anneeLibelle: z.string(),
  noteFinale: z.string().nullable(),
  noteTd: z.string().nullable(),
  creditsAcquis: z.string().nullable(),
  origine: z.enum(['CALCUL', 'HISTORIQUE']),
  referencePv: z.string().nullable(),
  valide: z.boolean(), // CALCUL, ou HISTORIQUE validé par RE : utilisable (RG-26)
  validePar: z.string().nullable(),
  annule: z.boolean(),
  motifAnnulation: z.string().nullable(),
  creeLe: z.string(),
});
export type Acquis = z.infer<typeof AcquisSchema>;
