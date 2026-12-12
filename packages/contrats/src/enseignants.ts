// Enseignants (F-49) et affectations des enseignants aux matières (F-67, RG-40) : écran É-19, contrat de
// l'interface § 2.8. Une affectation n'est jamais supprimée : clôturée (date de fin, motif) ou annulée (motif).
import { z } from 'zod';
import { MotifSchema } from './commun.js';
import { telephone } from './etudiants.js';

const uuid = z.string().uuid();
const version = z.number().int();

export const RoleEnseignantSchema = z.enum(['RESPONSABLE', 'CO_INTERVENANT', 'CHARGE_TD']);
export const StatutAffectationSchema = z.enum(['PROPOSEE', 'VALIDEE', 'CLOTUREE', 'ANNULEE']);

// GET /enseignants : recherche sans accents sur nom, prénoms, code, grade, département ; `nom` + `prenoms` servent
// au contrôle de doublon de la fenêtre de saisie (É-19, non bloquant).
export const EnseignantsRequeteSchema = z.object({
  q: z.string().trim().min(1).optional(),
  actif: z.enum(['true', 'false']).optional(),
  nom: z.string().trim().min(1).optional(),
  prenoms: z.string().trim().min(1).optional(),
  annee: uuid.optional(),
});
export type EnseignantsRequete = z.infer<typeof EnseignantsRequeteSchema>;

const champsEnseignant = {
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^ENS-\d{4,8}$/, 'erreurs.enseignant.code'),
  nom: z.string().trim().min(1, 'erreurs.enseignant.nom').max(80).toUpperCase(),
  prenoms: z.string().trim().min(1, 'erreurs.enseignant.prenoms').max(120),
  grade: z.string().trim().max(80).nullable().optional(),
  departement: z.string().trim().max(120).nullable().optional(),
  telephone: telephone.nullable().optional(),
  courriel: z.string().trim().toLowerCase().email('erreurs.enseignant.courriel').nullable().optional(),
  utilisateurId: uuid.nullable().optional(), // compte du profil ENS lié
};

export const EnseignantCreationSchema = z.object({ ...champsEnseignant, actif: z.boolean().default(true) });
export type EnseignantCreation = z.infer<typeof EnseignantCreationSchema>;

// PATCH /enseignants/{id} : champs modifiés seulement (dont `actif` : désactivation), version lue obligatoire.
export const EnseignantModificationSchema = z.object(champsEnseignant).partial().extend({
  actif: z.boolean().optional(),
  version,
});
export type EnseignantModification = z.infer<typeof EnseignantModificationSchema>;

export const EnseignantSchema = z.object({
  id: z.string(),
  code: z.string(),
  nom: z.string(),
  prenoms: z.string(),
  grade: z.string().nullable(),
  departement: z.string().nullable(),
  telephone: z.string().nullable(),
  courriel: z.string().nullable(),
  actif: z.boolean(),
  compte: z.object({ id: z.string(), identifiant: z.string() }).nullable(),
  matieres: z.number().int(), // matières de l'année (affectations proposées ou validées en cours)
  volumeHoraire: z.string(), // total de l'année, en heures
  version,
});
export type Enseignant = z.infer<typeof EnseignantSchema>;

// GET /affectations : filtres de l'écran (année, formation, UE) ; l'enseignant ne voit que les siennes.
export const AffectationsRequeteSchema = z.object({
  annee: uuid.optional(),
  formation: uuid.optional(),
  ue: uuid.optional(),
  matiere: uuid.optional(),
  enseignant: uuid.optional(),
  statut: StatutAffectationSchema.optional(),
});
export type AffectationsRequete = z.infer<typeof AffectationsRequeteSchema>;

// POST /affectations (GS) : proposée ; avec `etendreAuxSpecialites`, une affectation par formation du même niveau
// de l'année qui a une matière de même code (RG-40, É-19 critère 5).
export const AffectationCreationSchema = z.object({
  matiereId: uuid,
  enseignantId: uuid,
  role: RoleEnseignantSchema,
  groupeTd: z.string().trim().min(1).max(40).nullable().optional(),
  volumeHoraire: z
    .number()
    .int()
    .min(0, 'erreurs.affectation.volume')
    .max(400, 'erreurs.affectation.volume')
    .nullable()
    .optional(),
  dateDebut: z.coerce.date(),
  etendreAuxSpecialites: z.boolean().default(false),
});
export type AffectationCreation = z.infer<typeof AffectationCreationSchema>;

// POST /affectations/valider (RF) : validation ou refus en lot ; un refus est motivé.
export const AffectationsDecisionSchema = z
  .object({
    ids: z.array(uuid).min(1),
    decision: z.enum(['VALIDER', 'REFUSER']),
    motif: MotifSchema.optional(),
  })
  .refine((d) => d.decision === 'VALIDER' || d.motif !== undefined, {
    message: 'erreurs.motif.tropCourt',
    path: ['motif'],
  });
export type AffectationsDecision = z.infer<typeof AffectationsDecisionSchema>;

// POST /affectations/{id}/cloturer : remplacement en cours d'année (date de fin, motif).
export const AffectationClotureSchema = z.object({
  dateFin: z.coerce.date(),
  motif: MotifSchema,
  version: version.optional(),
});
export type AffectationCloture = z.infer<typeof AffectationClotureSchema>;

// POST /affectations/reprendre : affectations en cours de l'année source proposées sur la maquette de l'année cible.
export const RepriseAffectationsSchema = z.object({ anneeSource: uuid, anneeCible: uuid });
export type RepriseAffectations = z.infer<typeof RepriseAffectationsSchema>;

export const AffectationSchema = z.object({
  id: z.string(),
  matiere: z.object({ id: z.string(), code: z.string(), intitule: z.string(), intituleEn: z.string().nullable() }),
  ue: z.object({ id: z.string(), code: z.string(), semestre: z.number().int() }),
  formation: z.object({ id: z.string(), intitule: z.string() }),
  enseignant: z.object({ id: z.string(), code: z.string(), nom: z.string(), prenoms: z.string() }),
  role: RoleEnseignantSchema,
  groupeTd: z.string().nullable(),
  volumeHoraire: z.string().nullable(),
  dateDebut: z.string(),
  dateFin: z.string().nullable(),
  statut: StatutAffectationSchema,
  motif: z.string().nullable(),
  version,
});
export type Affectation = z.infer<typeof AffectationSchema>;

export const EnseignantDetailSchema = EnseignantSchema.extend({ affectations: z.array(AffectationSchema) });
export type EnseignantDetail = z.infer<typeof EnseignantDetailSchema>;
