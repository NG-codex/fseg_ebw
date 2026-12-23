// Comptes, profils et habilitations (É-20, contrat de l'interface § 2.9). Les codes de profil sont des chaînes,
// jamais une liste figée : ils viennent de docs/habilitations.yaml (invariant 11).
import { z } from 'zod';
import { MotifSchema } from './commun.js';
import { LangueInterfaceSchema } from './auth.js';
import { telephone } from './etudiants.js';

// Identifiant de connexion : 3 à 30 caractères, minuscules, chiffres et points (« jc.mbarga »).
export const IdentifiantCompteSchema = z
  .string()
  .trim()
  .regex(/^[a-z0-9.]{3,30}$/, 'erreurs.compte.identifiant');

const texte = (max: number) => z.string().trim().min(1).max(max);

// Une affectation demandée : un profil de habilitations.yaml ou un profil composé (RG-50), avec dates de
// validité facultatives ; `motif` = motif de la dérogation, obligatoire pour un cumul sous condition, facultatif
// pour un cumul incompatible soumis à la validation du Doyen (separation.approbation_rf, DA-64 : c'est son motif
// qui est obligatoire). `profils` : profils choisis parmi ceux d'un profil composé (au moins un ; refusé pour un
// profil simple ou hors du profil composé, 400) ; absent : tous les profils du profil composé. `perimetre` :
// réservé ; une valeur non vide est refusée (422 REGLE_METIER, champ « perimetre ») tant qu'aucun service ne
// l'applique.
export const AffectationDemandeSchema = z
  .object({
    profil: z.string().trim().min(1),
    profils: z.array(z.string().trim().min(1)).min(1, 'erreurs.compte.choixVide').optional(),
    perimetre: z.record(z.string(), z.array(z.string())).nullable().optional(),
    valideDu: z.coerce.date().nullable().optional(),
    valideAu: z.coerce.date().nullable().optional(),
    motif: MotifSchema.optional(),
  })
  .refine((a) => !a.valideDu || !a.valideAu || a.valideAu > a.valideDu, {
    message: 'erreurs.compte.validite',
    path: ['valideAu'],
  });
export type AffectationDemande = z.infer<typeof AffectationDemandeSchema>;

// POST /utilisateurs : aucun mot de passe (un mot de passe provisoire est généré et renvoyé une seule fois).
export const CompteCreationSchema = z.object({
  identifiant: IdentifiantCompteSchema,
  nom: texte(100),
  prenoms: z.string().trim().max(150).default(''),
  courriel: z.string().trim().email('erreurs.compte.courriel').nullable().optional(),
  telephone: telephone.nullable().optional(),
  langue: LangueInterfaceSchema.default('fr'),
  profils: z.array(AffectationDemandeSchema).default([]),
});
export type CompteCreation = z.infer<typeof CompteCreationSchema>;

// PATCH /utilisateurs/{id} : l'identifiant ne change jamais (il figure au journal) ; version lue obligatoire.
export const CompteModificationSchema = z
  .object({
    nom: texte(100).optional(),
    prenoms: z.string().trim().max(150).optional(),
    courriel: z.string().trim().email('erreurs.compte.courriel').nullable().optional(),
    telephone: telephone.nullable().optional(),
    langue: LangueInterfaceSchema.optional(),
    version: z.number().int(),
  })
  .strict();
export type CompteModification = z.infer<typeof CompteModificationSchema>;

export const StatutCompteSchema = z.enum(['ACTIF', 'DESACTIVE', 'SUPPRIME']);

// GET /utilisateurs : les comptes supprimés n'apparaissent qu'avec statut=SUPPRIME.
export const ComptesRequeteSchema = z.object({
  q: z.string().trim().optional(),
  profil: z.string().optional(),
  statut: z.enum(['ACTIF', 'DESACTIVE', 'BLOQUE', 'SUPPRIME']).optional(),
  sansConnexionDepuis: z.coerce.number().int().positive().optional(), // jours (« sans connexion depuis 90 jours »)
});
export type ComptesRequete = z.infer<typeof ComptesRequeteSchema>;

// Désactiver, activer, retirer un profil : motif obligatoire (RG-46), version lue facultative.
export const ChangementStatutCompteSchema = z.object({ motif: MotifSchema, version: z.number().int().optional() });

// POST /affectations-profils/{id}/valider (F-53 V) : motif du Doyen, obligatoire pour un cumul incompatible
// (derogationDoyen, 400 sinon), facultatif pour la simple validation d'un profil de validation_affectation.
export const ValidationAffectationSchema = z.object({ motif: MotifSchema.optional() }).default({});
export type ValidationAffectation = z.infer<typeof ValidationAffectationSchema>;

// POST /affectations-profils/{id}/refuser (F-53 V) : motif obligatoire ; l'affectation est désactivée, jamais effacée.
export const RefusAffectationSchema = z.object({ motif: MotifSchema });
export type RefusAffectation = z.infer<typeof RefusAffectationSchema>;

// DELETE /utilisateurs/{id} : motif et identifiant ressaisi (RG-46).
export const SuppressionCompteSchema = z.object({
  motif: MotifSchema,
  confirmationIdentifiant: z.string().trim().min(1),
  version: z.number().int().optional(),
});
export type SuppressionCompte = z.infer<typeof SuppressionCompteSchema>;

const CumulSchema = z.object({
  profils: z.tuple([z.string(), z.string()]),
  nature: z.enum(['INCOMPATIBLE', 'SOUS_CONDITION']),
  condition: z.string().nullable(),
});

export const AffectationVueSchema = z.object({
  id: z.string(),
  profil: z.string(),
  libelle: z.string(),
  libelleEn: z.string(),
  perimetre: z.record(z.string(), z.unknown()).nullable(),
  valideDu: z.string().nullable(),
  valideAu: z.string().nullable(),
  derogation: z.string().nullable(),
  actif: z.boolean(),
  enAttenteValidation: z.boolean(), // profil de validation_affectation (RE, SJ) ou cumul pas encore validé par RF
  // Affectation issue d'un cumul incompatible, soumise à la validation expresse du Doyen (DA-64) : son motif est
  // obligatoire, conservé dans motifValidation.
  derogationDoyen: z.boolean(),
  motifValidation: z.string().nullable(),
  valideLe: z.string().nullable(),
  enVigueur: z.boolean(), // utilisable aujourd'hui (actif, validé, dans sa période)
});
export type AffectationVue = z.infer<typeof AffectationVueSchema>;

export const CompteSchema = z.object({
  id: z.string(),
  identifiant: z.string(),
  nom: z.string(),
  prenoms: z.string(),
  courriel: z.string().nullable(),
  telephone: z.string().nullable(),
  langue: LangueInterfaceSchema,
  statut: StatutCompteSchema,
  bloqueJusqua: z.string().nullable(), // statut affiché « Bloqué jusqu'à HH:MM » tant que la date n'est pas passée
  derniereConnexion: z.string().nullable(),
  doitChangerMotDePasse: z.boolean(),
  statutMotif: z.string().nullable(),
  statutLe: z.string().nullable(),
  creeLe: z.string(),
  version: z.number().int(),
  affectations: z.array(AffectationVueSchema),
  cumuls: z.array(CumulSchema), // cumuls incompatibles (permis en équipe réduite) ou sous condition : signalés à RF
  proprecompte: z.boolean(), // garde-fous de l'interface (É-20 critère 8)
  dernierAdministrateur: z.boolean(),
  // Détail seulement (GET /utilisateurs/{id}) : annonce de l'effet d'une suppression (RG-46).
  operationsJournal: z.number().int().optional(),
  jamaisUtilise: z.boolean().optional(),
});
export type Compte = z.infer<typeof CompteSchema>;

export const MotDePasseProvisoireSchema = z.object({ motDePasseProvisoire: z.string().min(10) });
export const CompteCreeSchema = MotDePasseProvisoireSchema.extend({ compte: CompteSchema });
export type CompteCree = z.infer<typeof CompteCreeSchema>;

export const SuppressionEffectueeSchema = z.object({ effacement: z.enum(['PHYSIQUE', 'LOGIQUE']) });

// GET /affectations-profils (F-53 L) : affectations qui attendent le responsable de la faculté (validation de
// RE ou SJ) ou qui lui sont signalées (dérogation, cumul incompatible permis en équipe réduite).
export const AffectationSignaleeSchema = AffectationVueSchema.extend({
  utilisateur: z.object({ id: z.string(), identifiant: z.string(), nom: z.string(), prenoms: z.string() }),
  cumuls: z.array(CumulSchema),
});
export type AffectationSignalee = z.infer<typeof AffectationSignaleeSchema>;

// GET /habilitations (F-53 L) : tout vient de habilitations.yaml.
export const HabilitationsVueSchema = z.object({
  modeSeparation: z.enum(['STRICTE', 'EQUIPE_REDUITE']),
  profils: z.array(
    z.object({
      code: z.string(),
      libelle: z.string(),
      libelleEn: z.string(),
      aValider: z.boolean(),
      droits: z.array(z.object({ fonction: z.string(), libelle: z.string(), niveau: z.enum(['E', 'V', 'L']) })),
    }),
  ),
  profilsComposes: z.array(
    z.object({ code: z.string(), libelle: z.string(), libelleEn: z.string(), profils: z.array(z.string()) }),
  ),
  incompatibilites: z.array(z.tuple([z.string(), z.string()])),
  // Cumuls incompatibles soumis, dans le mode courant, à la validation expresse du Doyen (separation.approbation_rf,
  // DA-64) : les profils attribués dans un de ces cumuls restent sans effet jusqu'à sa validation. Vide en STRICTE.
  cumulsAValider: z.array(z.tuple([z.string(), z.string()])),
  sousCondition: z.array(z.object({ profils: z.tuple([z.string(), z.string()]), condition: z.string() })),
});
export type HabilitationsVue = z.infer<typeof HabilitationsVueSchema>;
