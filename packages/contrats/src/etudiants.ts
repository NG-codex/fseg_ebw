// Étudiants (É-06, contrat de l'interface § 2.5) : liste, fiche, coordonnées, saisie de secours.
import { z } from 'zod';
import { MotifSchema, PaginationSchema } from './commun.js';

// Téléphone camerounais : +237 facultatif, puis 9 chiffres ; espaces permis (« +237 6 91 22 48 15 »).
const TELEPHONE = /^(\+?237)?[236]\d{8}$/;
export const telephone = z
  .string()
  .transform((t) => t.replace(/[\s.-]/g, ''))
  .refine((t) => TELEPHONE.test(t), 'erreurs.etudiant.telephone')
  .transform((t) => `+237${t.replace(/^\+?237/, '')}`);

export const FORMAT_MATRICULE = /^\d{2}EM\d{4}[A-Z]$/; // RG-34

export const EtudiantsRequeteSchema = PaginationSchema.extend({
  q: z.string().trim().optional(), // matricule, nom ou prénom, sans tenir compte des accents ni de la casse
  matricule: z.string().trim().toUpperCase().optional(), // recherche exacte (contrôle d'unicité de la saisie de secours)
  annee: z.string().uuid().optional(),
  niveau: z.string().optional(),
  specialite: z.string().optional(),
  statut: z.enum(['NOUVEAU', 'REDOUBLANT', 'PASSAGE_CONDITIONNEL']).optional(),
  sexe: z.enum(['M', 'F']).optional(),
  nationalite: z.string().optional(),
  secours: z.enum(['true', 'false']).optional(), // true : saisies de secours non confirmées par un import
  tri: z.enum(['matricule:asc', 'matricule:desc', 'noms:asc', 'noms:desc']).default('noms:asc'),
});
export type EtudiantsRequete = z.infer<typeof EtudiantsRequeteSchema>;

export const LigneEtudiantSchema = z.object({
  id: z.string(),
  matricule: z.string(),
  noms: z.string(),
  prenoms: z.string(),
  dateNaissance: z.string(),
  age: z.number().int(), // F-10, calculé par le serveur
  sexe: z.enum(['M', 'F']),
  inscription: z
    .object({
      id: z.string(),
      formation: z.string(),
      niveau: z.string(),
      specialite: z.string().nullable(),
      statut: z.string(),
    })
    .nullable(), // inscription de l'année demandée
  secoursNonConfirme: z.boolean(),
  // Situation de paiement (droits universitaires valides / droits annuels) : absente sans le droit F-14.
  paiement: z.object({ paye: z.number().int(), total: z.number().int() }).nullable(),
});
export type LigneEtudiant = z.infer<typeof LigneEtudiantSchema>;

// Coordonnées modifiables par la scolarité (F-08) ; l'identité ne se modifie que par une correction validée (RG-35).
export const CoordonneesEtudiantSchema = z
  .object({
    telephone: telephone.nullable().optional(),
    email: z
      .string()
      .trim()
      .email('erreurs.etudiant.email')
      .nullable()
      .optional()
      .or(z.literal('').transform(() => null)),
    adresse: z.string().trim().max(200).nullable().optional(),
    personneAPrevenir: z.string().trim().max(100).nullable().optional(),
    telephonePrevenir: telephone.nullable().optional(),
    version: z.number().int(),
  })
  .strict(); // un champ d'identité ou le matricule dans la demande est refusé (É-06 critère 4)
export type CoordonneesEtudiant = z.infer<typeof CoordonneesEtudiantSchema>;

// Saisie de secours (F-08 bis) : étudiant ancien absent de la reprise des données.
export const SaisieSecoursSchema = z.object({
  matricule: z.string().trim().toUpperCase().regex(FORMAT_MATRICULE, 'erreurs.etudiant.matriculeFormat'),
  noms: z
    .string()
    .trim()
    .min(1)
    .transform((n) => n.toLocaleUpperCase('fr')),
  prenoms: z.string().trim().min(1),
  sexe: z.enum(['M', 'F']),
  dateNaissance: z.coerce.date(),
  lieuNaissance: z.string().trim().min(1),
  nationalite: z.string().trim().min(1),
  region: z.string().trim().optional(),
  departement: z.string().trim().optional(),
  natureBac: z.string().trim().optional(),
  anneeBac: z.number().int().min(1950).max(2100).optional(),
  telephone: telephone.optional(),
  formationId: z.string().uuid(),
  motif: MotifSchema,
});
export type SaisieSecours = z.infer<typeof SaisieSecoursSchema>;

// GET /etudiants/{id}/requetes (F-39 L) : requêtes de l'étudiant, toutes sessions (onglet Requêtes de la fiche, É-06,
// DA-55). La note issue d'une requête fondée n'y figure pas : elle passe par les résultats (RG-30, invariant 14).
export const RequeteEtudiantSchema = z.object({
  id: z.string(),
  annee: z.string(),
  semestre: z.number().int(),
  typeSession: z.enum(['NORMALE', 'RATTRAPAGE']),
  matiere: z.object({ code: z.string(), intitule: z.string() }).nullable(),
  motif: z.string(),
  statut: z.enum(['RECUE', 'EN_COURS', 'FONDEE', 'NON_FONDEE']),
  decisionMotif: z.string().nullable(),
  recueLe: z.string(),
  traiteeLe: z.string().nullable(),
});
export type RequeteEtudiant = z.infer<typeof RequeteEtudiantSchema>;
