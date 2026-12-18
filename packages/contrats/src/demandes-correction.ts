// Demandes de correction (RG-57, É-30 ; décision du chef de produit du 18/12/2026). Une donnée d'examen (en-tête
// d'une copie, note d'examen, note de TD) ou de référence (maquette, identité de l'établissement) se corrige sur
// demande motivée, traitée par un autre que le demandeur. Droits par objet : section `demandes_correction` de
// docs/habilitations.yaml. Anonymat (invariant 3) : une demande sur une note d'examen désigne la copie par son
// numéro d'anonymat et sa vue ne porte jamais d'identité (schéma strict, valeurs limitées à la note).
import { z } from 'zod';
import { MotifSchema } from './commun.js';
import { NoteSurVingtSchema, NumeroAnonymatSchema } from './evaluations.js';

export const ObjetDemandeCorrectionSchema = z.enum(['EN_TETE', 'NOTE_EXAMEN', 'NOTE_TD', 'MAQUETTE', 'ETABLISSEMENT']);
export type ObjetDemandeCorrection = z.infer<typeof ObjetDemandeCorrectionSchema>;

// EN_ATTENTE → APPLIQUEE (appliquée par le serveur), TRAITEE (correction faite par les écrans existants), REFUSEE
// (motif) ou ANNULEE (par le demandeur).
export const StatutDemandeCorrectionSchema = z.enum(['EN_ATTENTE', 'APPLIQUEE', 'TRAITEE', 'REFUSEE', 'ANNULEE']);
export type StatutDemandeCorrection = z.infer<typeof StatutDemandeCorrectionSchema>;

const uuid = z.string().uuid();
const communs = {
  motif: MotifSchema,
  pieceReference: z.string().trim().min(1).max(80).optional(), // référence d'une pièce justificative (PV, fiche…)
};
// Copie visée : son identifiant, ou l'épreuve et le numéro d'anonymat (l'opérateur ne connaît que le numéro).
const copie = {
  copieId: uuid.optional(),
  epreuveId: uuid.optional(),
  numeroAnonymat: NumeroAnonymatSchema.optional(),
};
const copieDesignee = (d: { copieId?: string; epreuveId?: string; numeroAnonymat?: string }, ctx: z.RefinementCtx) => {
  if (!d.copieId && !(d.epreuveId && d.numeroAnonymat))
    ctx.addIssue({ code: 'custom', message: 'erreurs.demandeCorrection.copieRequise', path: ['copieId'] });
};
const texteLibre = z.string().trim().min(3).max(2000);

const EnTeteSchema = z
  .object({
    objet: z.literal('EN_TETE'),
    ...copie,
    ...communs,
    matricule: z.string().trim().toUpperCase().min(1).max(20).optional(), // matricule à rattacher
    nouveauNumeroAnonymat: NumeroAnonymatSchema.optional(),
  })
  .superRefine((d, ctx) => {
    copieDesignee(d, ctx);
    if (!d.matricule && !d.nouveauNumeroAnonymat)
      ctx.addIssue({ code: 'custom', message: 'erreurs.demandeCorrection.valeurRequise', path: ['matricule'] });
  });

const NoteExamenSchema = z
  .object({
    objet: z.literal('NOTE_EXAMEN'),
    ...copie,
    ...communs,
    note: NoteSurVingtSchema.nullable().optional(),
    absent: z.boolean().default(false),
  })
  .superRefine((d, ctx) => {
    copieDesignee(d, ctx);
    if (d.absent && d.note != null)
      ctx.addIssue({ code: 'custom', message: 'erreurs.note.absentAvecNote', path: ['note'] });
    if (!d.absent && d.note == null) ctx.addIssue({ code: 'custom', message: 'erreurs.note.requise', path: ['note'] });
  });

// Note de TD : valeurs proposées selon le mode de la matière (présence et CC, ou CC seul) ; champ absent = inchangé,
// null = effacé ; bornes du jeu de règles contrôlées par le serveur.
const NoteTdSchema = z
  .object({
    objet: z.literal('NOTE_TD'),
    matiereId: uuid,
    inscriptionId: uuid,
    ...communs,
    presenceParticipation: NoteSurVingtSchema.nullable().optional(),
    controleContinu: NoteSurVingtSchema.nullable().optional(),
  })
  .superRefine((d, ctx) => {
    if (d.presenceParticipation === undefined && d.controleContinu === undefined)
      ctx.addIssue({ code: 'custom', message: 'erreurs.notesTd.valeurRequise', path: ['controleContinu'] });
  });

// Maquette et établissement : la cible et la correction attendue, en texte libre ; la scolarité corrige par les
// écrans existants (É-03, É-21) puis marque la demande traitée.
const referenceSchema = <T extends 'MAQUETTE' | 'ETABLISSEMENT'>(objet: T) =>
  z.object({
    objet: z.literal(objet),
    ...communs,
    cible: z.string().trim().min(2).max(200), // ex. « UE ECO101 – intitulé »
    valeurProposee: texteLibre,
  });

export const DemandeCorrectionCreationSchema = z.discriminatedUnion('objet', [
  EnTeteSchema,
  NoteExamenSchema,
  NoteTdSchema,
  referenceSchema('MAQUETTE'),
  referenceSchema('ETABLISSEMENT'),
]);
export type DemandeCorrectionCreation = z.infer<typeof DemandeCorrectionCreationSchema>;

const version = z.number().int().min(1);
// POST …/appliquer et …/traiter : motif facultatif (commentaire de celui qui traite).
export const TraitementDemandeSchema = z.object({ version, motif: MotifSchema.optional() });
export type TraitementDemande = z.infer<typeof TraitementDemandeSchema>;
export const RefusDemandeSchema = z.object({ version, motif: MotifSchema });
export type RefusDemande = z.infer<typeof RefusDemandeSchema>;
export const AnnulationDemandeSchema = z.object({ version });
export type AnnulationDemande = z.infer<typeof AnnulationDemandeSchema>;

export const DemandesCorrectionRequeteSchema = z.object({
  statut: StatutDemandeCorrectionSchema.optional(),
  objet: ObjetDemandeCorrectionSchema.optional(),
  epreuve: uuid.optional(),
  matiere: uuid.optional(),
  mien: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(), // true : seulement les demandes du compte
});
export type DemandesCorrectionRequete = z.infer<typeof DemandesCorrectionRequeteSchema>;

// Valeurs d'une demande, en chaînes : EN_TETE { numeroAnonymat, matricule } ; NOTE_EXAMEN { note, presence } ;
// NOTE_TD { presenceParticipation, controleContinu, total } ; MAQUETTE et ETABLISSEMENT { texte }.
const valeurs = z.record(z.string(), z.string().nullable());

// Vue d'une demande : schéma strict (aucun champ d'identité ne peut s'y ajouter). Pour NOTE_EXAMEN, ni matricule ni
// inscription ; pour EN_TETE, le matricule actuel n'est montré qu'au droit de contrôle (F-20 V) ou à l'auteur de
// l'en-tête.
export const DemandeCorrectionSchema = z
  .object({
    id: z.string(),
    numero: z.string(), // DC-AAAA-NNNN
    objet: ObjetDemandeCorrectionSchema,
    statut: StatutDemandeCorrectionSchema,
    sessionId: z.string().nullable(),
    epreuveId: z.string().nullable(),
    copieId: z.string().nullable(),
    matiereId: z.string().nullable(),
    inscriptionId: z.string().nullable(), // NOTE_TD seulement (notes nominatives, RG-07)
    codeMatiere: z.string().nullable(),
    numeroAnonymat: z.string().nullable(),
    cible: z.string().nullable(),
    valeurActuelle: valeurs.nullable(),
    valeurProposee: valeurs,
    motif: z.string(),
    pieceReference: z.string().nullable(),
    recalculRequis: z.boolean(), // appliquée après le calcul : la session est à recalculer (F-27)
    demandePar: z.string().nullable(),
    demandeLe: z.string(),
    traitePar: z.string().nullable(),
    traiteLe: z.string().nullable(),
    motifDecision: z.string().nullable(),
    actions: z
      .object({ annuler: z.boolean(), appliquer: z.boolean(), traiter: z.boolean(), refuser: z.boolean() })
      .strict(),
    version: z.number().int(),
  })
  .strict();
export type DemandeCorrection = z.infer<typeof DemandeCorrectionSchema>;
