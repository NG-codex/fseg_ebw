// Programme de l'inscription (RG-19, É-22, I1-12 pour la partie utile aux examens) : lignes COURANTE générées
// depuis la maquette de la formation, validation par le responsable des examens (F-58).
import { z } from 'zod';

// POST /programmes/generer : génération groupée pour une formation, ou pour toutes les formations d'une année.
export const GenerationProgrammesSchema = z
  .object({ annee: z.string().uuid().optional(), formation: z.string().uuid().optional() })
  .refine((g) => g.annee !== undefined || g.formation !== undefined, {
    message: 'erreurs.programme.perimetreRequis',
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
  type: TypeLigneProgrammeSchema,
  dispensee: z.boolean(),
  annulee: z.boolean(),
  motif: z.string().nullable(),
});
export type LigneProgramme = z.infer<typeof LigneProgrammeSchema>;

export const ProgrammeSchema = z.object({
  inscriptionId: z.string(),
  statutInscription: z.enum(['NOUVEAU', 'REDOUBLANT', 'PASSAGE_CONDITIONNEL']),
  formation: z.string(), // ex. « L1 SEG »
  validationRequise: z.boolean(), // REDOUBLANT et PASSAGE_CONDITIONNEL (RG-19)
  utilisable: z.boolean(), // le programme peut servir aux examens (non requis, ou validé)
  valideLe: z.string().nullable(),
  validePar: z.string().nullable(),
  lignes: z.array(LigneProgrammeSchema),
});
export type Programme = z.infer<typeof ProgrammeSchema>;
