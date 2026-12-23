// Requêtes des étudiants (É-16, F-37 à F-39, RG-15). Une requête est enregistrée par la scolarité (F-37 E) sur une
// session publiée, avant la date limite (date de la session, sinon publication + `delaiRequetesJours` du jeu de
// règles) ; elle est traitée par le responsable des examens (F-38 V) : « Fondée » ou « Non fondée », motif
// obligatoire, version vérifiée (invariant 10). Une requête fondée porte la note proposée ; la note elle-même
// change par une nouvelle version et un recalcul du moteur (invariant 6), jamais par la requête.
import { z } from 'zod';
import { MotifSchema } from './commun.js';
import { NoteSurVingtSchema } from './evaluations.js';

export const StatutRequeteSchema = z.enum(['RECUE', 'EN_COURS', 'FONDEE', 'NON_FONDEE']);
export type StatutRequete = z.infer<typeof StatutRequeteSchema>;

const uuid = z.string().uuid();

export const RequeteCreationSchema = z
  .object({
    inscriptionId: uuid,
    sessionId: uuid,
    matiereId: uuid,
    motif: MotifSchema.pipe(z.string().max(2000)),
  })
  .strict();
export type RequeteCreation = z.infer<typeof RequeteCreationSchema>;

export const RequetesFiltreSchema = z
  .object({
    sessionId: uuid.optional(),
    matiereId: uuid.optional(),
    inscriptionId: uuid.optional(),
    statut: StatutRequeteSchema.optional(),
  })
  .strict();
export type RequetesFiltre = z.infer<typeof RequetesFiltreSchema>;

export const RequeteTraitementSchema = z
  .object({
    version: z.number().int().min(1),
    decision: z.enum(['FONDEE', 'NON_FONDEE']),
    motif: MotifSchema.pipe(z.string().max(2000)),
    nouvelleNote: NoteSurVingtSchema.optional(), // note proposée (requête fondée)
  })
  .strict();
export type RequeteTraitement = z.infer<typeof RequeteTraitementSchema>;

export const RequeteSchema = z.object({
  id: uuid,
  numero: z.string().nullable(),
  version: z.number().int(),
  inscriptionId: uuid,
  matricule: z.string(),
  nom: z.string(),
  sessionId: uuid,
  matiereId: uuid,
  matiere: z.string(),
  motif: z.string(),
  statut: StatutRequeteSchema,
  decisionMotif: z.string().nullable(),
  nouvelleNote: z.string().nullable(),
  recueLe: z.string(),
  recueParId: z.string(),
  traiteeLe: z.string().nullable(),
  traiteeParId: z.string().nullable(),
  dateLimite: z.string().nullable(),
});
export type Requete = z.infer<typeof RequeteSchema>;
