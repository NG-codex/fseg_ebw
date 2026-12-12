// Inscriptions : autorisations à composer (É-08) et moratoires (É-25). Contrat de l'interface § 2.5.
import { z } from 'zod';
import { MotifSchema } from './commun.js';

const semestre = z.coerce
  .number()
  .int()
  .pipe(z.union([z.literal(1), z.literal(2)]));

// GET /autorisations : année (défaut : l'année ouverte), semestre, et au choix une formation ou un niveau et une spécialité.
export const AutorisationsRequeteSchema = z.object({
  annee: z.string().uuid().optional(),
  semestre,
  formation: z.string().uuid().optional(),
  niveau: z.string().optional(), // code : L1, L2…
  specialite: z.string().optional(), // code : AED, CCA… ; « - » = sans spécialité (tronc commun)
});
export type AutorisationsRequete = z.infer<typeof AutorisationsRequeteSchema>;

export const MotifNonAutorisationSchema = z.enum(['DROITS', 'PREINSCRIPTION', 'FRAIS_MEDICAUX']);

export const LigneAutorisationSchema = z.object({
  inscriptionId: z.string(),
  etudiantId: z.string(),
  matricule: z.string(),
  noms: z.string(),
  prenoms: z.string(),
  formationId: z.string(),
  niveau: z.string(),
  specialite: z.string().nullable(),
  totalDroits: z.number().int(), // FCFA payés (droits universitaires, reçus valides)
  seuil: z.number().int(),
  resteAPayer: z.number().int(),
  fraisAnnee: z.enum(['PAYES_PREINSCRIPTION', 'PAYES', 'NON_PAYES']),
  autorise: z.boolean(),
  motifs: z.array(MotifNonAutorisationSchema), // conditions non remplies (RG-08 : la liste des non autorisés donne le motif)
  moratoire: z
    .object({ id: z.string(), referenceDecision: z.string(), echeance: z.string(), valide: z.boolean() })
    .nullable(), // moratoire qui autorise, sinon moratoire en attente de validation
});
export type LigneAutorisation = z.infer<typeof LigneAutorisationSchema>;

export const AutorisationsSchema = z.object({
  anneeId: z.string(),
  semestre: z.number().int(),
  seuil: z.number().int(), // seuil des étudiants sans seuils propres (RG-24)
  inscrits: z.number().int(),
  autorises: z.number().int(),
  nonAutorises: z.number().int(),
  elements: z.array(LigneAutorisationSchema),
});
export type Autorisations = z.infer<typeof AutorisationsSchema>;

// POST /inscriptions/{id}/moratoires (RG-29) : décision écrite et signée du Doyen.
export const MoratoireCreationSchema = z
  .object({
    referenceDecision: z.string().trim().min(3, 'erreurs.moratoire.reference').max(40, 'erreurs.moratoire.reference'),
    dateDecision: z.coerce.date(),
    echeance: z.coerce.date(),
    semestres: z.array(z.union([z.literal(1), z.literal(2)])).min(1, 'erreurs.moratoire.semestres'),
    montantDiffere: z.number().int().positive('erreurs.moratoire.montant'),
    motif: MotifSchema,
  })
  .refine((m) => m.echeance > m.dateDecision, { message: 'erreurs.moratoire.echeance', path: ['echeance'] })
  .refine((m) => m.dateDecision <= new Date(), { message: 'erreurs.moratoire.dateFuture', path: ['dateDecision'] });
export type MoratoireCreation = z.infer<typeof MoratoireCreationSchema>;

export const DecisionMotiveeSchema = z.object({ motif: MotifSchema, version: z.number().int().optional() });
export const ValidationSchema = z.object({ version: z.number().int().optional() }).default({});

export const MoratoiresRequeteSchema = z.object({
  annee: z.string().uuid().optional(),
  statut: z.enum(['EN_ATTENTE', 'ACTIF', 'REGULARISE', 'EXPIRE', 'ANNULE', 'REFUSE']).optional(),
});

// Statut affiché : un moratoire ACTIF non encore validé est « en attente de validation » (sans effet, RG-29).
export const MoratoireSchema = z.object({
  id: z.string(),
  inscriptionId: z.string(),
  matricule: z.string(),
  noms: z.string(),
  prenoms: z.string(),
  formation: z.string(), // ex. « L1 SEG », « L3 CCA »
  referenceDecision: z.string(),
  dateDecision: z.string(),
  echeance: z.string(),
  semestres: z.array(z.number().int()),
  montantDiffere: z.number().int().nullable(),
  motif: z.string().nullable(),
  statut: z.enum(['EN_ATTENTE', 'ACTIF', 'REGULARISE', 'EXPIRE', 'ANNULE', 'REFUSE']),
  validePar: z.string().nullable(),
  valideLe: z.string().nullable(),
  motifStatut: z.string().nullable(),
  version: z.number().int(),
});
export type Moratoire = z.infer<typeof MoratoireSchema>;
