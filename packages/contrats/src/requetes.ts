// Requêtes des étudiants (É-16, F-37 à F-39, RG-15). Une requête est enregistrée par la scolarité (F-37 E) sur une
// session publiée, avant la date limite (date de la session, sinon publication + `delaiRequetesJours` du jeu de
// règles) ; elle est traitée par le responsable des examens (F-38 V) : « Fondée » ou « Non fondée », motif
// obligatoire, version vérifiée (invariant 10). Une requête fondée avec une note proposée crée, dans la même
// transaction que la décision, une nouvelle version de la note d'examen (motif « Requête REQ-… : … ») et relance le
// calcul de la session par le moteur (RG-15, invariant 6) ; la vue donne l'ancienne et la nouvelle note, la référence
// du recalcul et les documents déjà édités à rééditer (aucune réédition automatique).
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

// Document déjà édité, touché par la correction d'une requête fondée (session de la requête, ou relevé de
// l'inscription) : à rééditer par les éditions (É-17) ; l'ancien reste archivé tel quel.
export const DocumentAReediterSchema = z.object({
  id: uuid,
  type: z.string(), // type de document (TypeDocument), libellé « editions.libelles.<type> »
  reference: z.string().nullable(), // document définitif seulement
  definitif: z.boolean(),
  editeLe: z.string(),
});
export type DocumentAReediter = z.infer<typeof DocumentAReediterSchema>;

// Correction faite par une requête fondée avec une note (RG-15).
export const CorrectionRequeteSchema = z.object({
  ancienneNote: z.string().nullable(), // null : étudiant noté absent (ou sans note) avant la requête
  ancienneAbsent: z.boolean(),
  nouvelleNote: z.string(),
  versionNote: z.number().int(), // version de la note d'examen créée par la décision
  calcul: z.string().nullable(), // référence de l'exécution du recalcul (CALC-…)
  documentsAReediter: z.array(DocumentAReediterSchema),
});
export type CorrectionRequete = z.infer<typeof CorrectionRequeteSchema>;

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
  correction: CorrectionRequeteSchema.nullable(), // requête fondée avec une note ; null sinon
});
export type Requete = z.infer<typeof RequeteSchema>;
