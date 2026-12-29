// Paramétrage de l'année : années académiques (F-01, F-04), maquette (É-03 : formations, UE, matières — F-02,
// F-03) et jeu de règles (É-04, F-05). Contrat de l'interface § 2.3. Les crédits et les notes circulent en chaînes
// décimales (« 6 », « 4.5 ») ; les messages d'erreur sont des clés des catalogues (invariant 15).
import { z } from 'zod';
import { MotifSchema } from './commun.js';
import { JeuReglesSchema } from './jeu-regles.js';

const ERR = 'erreurs.maquette';

const uuid = z.string().uuid();
const version = z.number().int();

// Décimal positif d'au plus deux décimales, reçu en chaîne ou en nombre, rendu en chaîne (« 6 », « 4.5 »).
const DECIMAL = /^\d{1,3}(\.\d{1,2})?$/;
const credits = z.coerce
  .string()
  .regex(DECIMAL, `${ERR}.credits`)
  .refine((c) => Number(c) > 0, `${ERR}.credits`);
const noteSur20 = z.coerce
  .string()
  .regex(/^\d{1,2}(\.\d{1,2})?$/, 'erreurs.jeuRegles.decimalInvalide')
  .refine((n) => Number(n) <= 20, 'erreurs.jeuRegles.noteHorsBareme');
const code = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9][A-Z0-9-]{1,11}$/, `${ERR}.code`);
const intitule = z.string().trim().min(1, `${ERR}.intitule`).max(150, `${ERR}.intitule`);
const intituleEn = z.string().trim().max(150, `${ERR}.intitule`).nullable().optional();
const poids = z.number().int().min(0, `${ERR}.poids`).max(100, `${ERR}.poids`);
const semestre = z.union([z.literal(1), z.literal(2)]);
const ModeTdSchema = z.enum(['PRESENCE_ET_CC', 'CC_SEUL']);

// ─────────────────────────── Années académiques ───────────────────────────

export const StatutAnneeSchema = z.enum(['EN_PREPARATION', 'OUVERTE', 'CLOTUREE']);

// POST /annees : libellé « 2026-2027 » (deux années consécutives), début avant la fin ; l'année « AAAA-BBBB »
// commence en AAAA et finit en BBBB (recette du 28/12/2026, point 8.6-a). Le chevauchement avec une autre année
// se contrôle au serveur (AnneesService.creer).
// Libellé « AAAA-BBBB » de deux années consécutives : les dates ne se comparent qu'à un libellé valide.
const libelleAnneeValide = (l: string) => /^\d{4}-\d{4}$/.test(l) && Number(l.slice(5)) === Number(l.slice(0, 4)) + 1;

export const AnneeCreationSchema = z
  .object({
    libelle: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{4}$/, 'erreurs.annee.libelle')
      .refine((l) => Number(l.slice(5)) === Number(l.slice(0, 4)) + 1, 'erreurs.annee.libelle'),
    dateDebut: z.coerce.date(),
    dateFin: z.coerce.date(),
  })
  .refine((a) => a.dateFin > a.dateDebut, { message: 'erreurs.annee.dates', path: ['dateFin'] })
  .refine((a) => !libelleAnneeValide(a.libelle) || a.dateDebut.getUTCFullYear() === Number(a.libelle.slice(0, 4)), {
    message: 'erreurs.annee.debutHorsLibelle',
    path: ['dateDebut'],
  })
  .refine((a) => !libelleAnneeValide(a.libelle) || a.dateFin.getUTCFullYear() === Number(a.libelle.slice(5)), {
    message: 'erreurs.annee.finHorsLibelle',
    path: ['dateFin'],
  });
export type AnneeCreation = z.infer<typeof AnneeCreationSchema>;

// POST /annees/{id}/valider : motif facultatif.
export const ValidationMotiveeSchema = z
  .object({ motif: MotifSchema.optional(), version: version.optional() })
  .default({});

// POST /annees/{id}/dupliquer (F-04) : l'année du chemin reçoit la maquette de l'année source ; `apercu` compte
// sans rien écrire ; `affectations` propose aussi les affectations des enseignants (PROPOSEE, RG-40).
export const DuplicationSchema = z.object({
  source: uuid,
  affectations: z.boolean().default(false),
  apercu: z.boolean().default(false),
});
export type Duplication = z.infer<typeof DuplicationSchema>;

export const AnneeSchema = z.object({
  id: z.string(),
  libelle: z.string(),
  dateDebut: z.string(),
  dateFin: z.string(),
  statut: StatutAnneeSchema,
  formations: z.number().int(),
  inscrits: z.number().int(),
  valideLe: z.string().nullable(),
  clotureLe: z.string().nullable(),
  motifCloture: z.string().nullable(),
  version,
});
export type Annee = z.infer<typeof AnneeSchema>;

export const BilanDuplicationSchema = z.object({
  apercu: z.boolean(),
  formations: z.number().int(),
  ues: z.number().int(),
  matieres: z.number().int(),
  affectations: z.number().int(),
});
export type BilanDuplication = z.infer<typeof BilanDuplicationSchema>;

// ─────────────────────────── Maquette (formations, UE, matières) ───────────────────────────

export const FormationsRequeteSchema = z.object({ annee: uuid.optional() });

// POST /formations (RG-32) : niveau, filière et spécialité par leur code ; pas de spécialité en tronc commun.
export const FormationCreationSchema = z.object({
  anneeId: uuid,
  niveau: z.string().trim().min(1),
  filiere: z.string().trim().min(1),
  specialite: z.string().trim().min(1).nullable().optional(),
});
export type FormationCreation = z.infer<typeof FormationCreationSchema>;

const Libelle = z.object({ code: z.string(), libelle: z.string(), libelleEn: z.string().nullable() });

export const FormationSchema = z.object({
  id: z.string(),
  anneeId: z.string(),
  cycle: Libelle,
  niveau: Libelle.extend({ ordre: z.number().int() }),
  filiere: Libelle,
  specialite: Libelle.nullable(),
  intitule: z.string(), // ex. « L3 CCA », « L1 SEG »
  credits: z.string(), // somme des crédits déclarés des UE
  ues: z.number().int(),
  maquetteValideeLe: z.string().nullable(),
  version,
});
export type Formation = z.infer<typeof FormationSchema>;

// POST /formations/{id}/ues
export const UeCreationSchema = z.object({ code, intitule, intituleEn, semestre, credits });
export type UeCreation = z.infer<typeof UeCreationSchema>;

// PATCH /ues/{id} : champs modifiés seulement, version lue obligatoire (invariant 10).
export const UeModificationSchema = UeCreationSchema.partial().extend({ version });
export type UeModification = z.infer<typeof UeModificationSchema>;

// POST /ues/{id}/matieres (RG-02) : %EE + %TD + %TPE = 100 ; le message cite le code et le total.
export const MatiereCreationSchema = z
  .object({
    code,
    intitule,
    intituleEn,
    credits,
    poidsEe: poids,
    poidsTd: poids,
    poidsTpe: poids.default(0),
    modeTd: ModeTdSchema.default('PRESENCE_ET_CC'),
  })
  .superRefine((m, ctx) => {
    const total = m.poidsEe + m.poidsTd + m.poidsTpe;
    if (total !== 100)
      ctx.addIssue({
        code: 'custom',
        message: `${ERR}.ponderation`,
        path: ['poidsEe'],
        params: { code: m.code, total },
      });
  });
export type MatiereCreation = z.infer<typeof MatiereCreationSchema>;

// PATCH /matieres/{id} : la somme des poids est contrôlée par le serveur sur les valeurs fusionnées.
export const MatiereModificationSchema = z
  .object({ intitule, intituleEn, credits, poidsEe: poids, poidsTd: poids, poidsTpe: poids, modeTd: ModeTdSchema })
  .partial()
  .extend({ version });
export type MatiereModification = z.infer<typeof MatiereModificationSchema>;

export const ResponsableSchema = z.object({
  affectationId: z.string(),
  enseignantId: z.string(),
  nom: z.string(),
  prenoms: z.string(),
  depuis: z.string(),
});

export const MatiereSchema = z.object({
  id: z.string(),
  ueId: z.string(),
  code: z.string(),
  intitule: z.string(),
  intituleEn: z.string().nullable(),
  credits: z.string(),
  poidsEe: z.number().int(),
  poidsTd: z.number().int(),
  poidsTpe: z.number().int(),
  avecTd: z.boolean(),
  modeTd: ModeTdSchema,
  responsable: ResponsableSchema.nullable(), // affectation RESPONSABLE validée en cours (RG-40)
  version,
});
export type Matiere = z.infer<typeof MatiereSchema>;

export const UeSchema = z.object({
  id: z.string(),
  formationId: z.string(),
  code: z.string(),
  intitule: z.string(),
  intituleEn: z.string().nullable(),
  semestre: z.number().int(),
  credits: z.string(), // crédits déclarés
  creditsMatieres: z.string(), // somme des crédits des matières (RG-05)
  coherente: z.boolean(), // crédits déclarés = somme des matières, et au moins une matière
  verrouillee: z.boolean(), // une note existe dans le semestre : crédits et pondérations figés (RG-45 § 6)
  matieres: z.array(MatiereSchema),
  version,
});
export type Ue = z.infer<typeof UeSchema>;

// GET /formations/{id}/ues et /maquette : l'arbre de la maquette, avec le compteur des matières sans responsable.
export const MaquetteSchema = z.object({
  formation: FormationSchema,
  sansResponsable: z.number().int(), // É-19 critère 7 : signalé, non bloquant
  ues: z.array(UeSchema),
});
export type Maquette = z.infer<typeof MaquetteSchema>;

// POST /formations/{id}/valider-maquette : écarts de crédits (RG-05), avertissement bloquant.
export const EcartMaquetteSchema = z.object({
  ueId: z.string(),
  ue: z.string(),
  declares: z.string(),
  matieres: z.string(),
  message: z.string(),
});
export const ValidationMaquetteSchema = z.object({
  formationId: z.string(),
  valide: z.boolean(),
  credits: z.string(),
  ecarts: z.array(EcartMaquetteSchema),
  sansResponsable: z.number().int(),
});
export type ValidationMaquette = z.infer<typeof ValidationMaquetteSchema>;

// ─────────────────────────── Jeu de règles (É-04) ───────────────────────────

// Contrôles de saisie d'É-04, en plus du schéma du jeu de règles : présence + contrôle continu = 20, arrondi à
// deux décimales au plus, délai des requêtes de 1 à 60 jours.
export const JeuReglesEntreeSchema = JeuReglesSchema.superRefine((j, ctx) => {
  if (j.td.presenceMax + j.td.controleContinuMax !== 20)
    ctx.addIssue({ code: 'custom', message: 'erreurs.jeuRegles.totalTd', path: ['td', 'controleContinuMax'] });
  if (j.arrondi.decimales > 2)
    ctx.addIssue({ code: 'custom', message: 'erreurs.jeuRegles.decimales', path: ['arrondi', 'decimales'] });
  if (j.delaiRequetesJours < 1 || j.delaiRequetesJours > 60)
    ctx.addIssue({ code: 'custom', message: 'erreurs.jeuRegles.delaiRequetes', path: ['delaiRequetesJours'] });
});

export const StatutJeuReglesSchema = z.enum(['BROUILLON', 'EN_ATTENTE', 'EN_VIGUEUR', 'FIGEE', 'REMPLACEE']);

export const JeuxReglesRequeteSchema = z.object({ annee: uuid.optional() });

// POST /jeux-regles : nouvelle version brouillon ; sans paramètres, copie de la dernière version de l'année.
export const JeuReglesCreationSchema = z.object({ anneeId: uuid, parametres: JeuReglesEntreeSchema.optional() });
export type JeuReglesCreation = z.infer<typeof JeuReglesCreationSchema>;

// PATCH /jeux-regles/{id} : brouillon seulement.
export const JeuReglesModificationSchema = z.object({ parametres: JeuReglesEntreeSchema, version });

export const JeuReglesVueSchema = z.object({
  id: z.string(),
  anneeId: z.string(),
  numero: z.number().int(), // numéro de la version dans l'année
  statut: StatutJeuReglesSchema,
  parametres: z.record(z.string(), z.unknown()),
  dateEffet: z.string(),
  creePar: z.string().nullable(),
  creeLe: z.string(),
  soumisLe: z.string().nullable(),
  validePar: z.string().nullable(),
  valideLe: z.string().nullable(),
  version, // concurrence (invariant 10)
});
export type JeuReglesVue = z.infer<typeof JeuReglesVueSchema>;

// POST /jeux-regles/tester : calcul d'essai, sans enregistrement. Règles : celles du formulaire (`parametres`),
// sinon le jeu désigné, sinon le jeu en vigueur. Pondération : celle de la matière choisie, sinon les poids fournis.
export const TestRegleSchema = z
  .object({
    anneeId: uuid.optional(),
    jeuId: uuid.optional(),
    parametres: JeuReglesEntreeSchema.optional(),
    matiereId: uuid.optional(),
    poidsEe: poids.optional(),
    poidsTd: poids.optional(),
    poidsTpe: poids.optional(),
    modeTd: ModeTdSchema.optional(),
    presence: noteSur20.optional(),
    controleContinu: noteSur20.optional(),
    noteTd: noteSur20.optional(),
    noteTpe: noteSur20.optional(),
    examen: noteSur20.nullable(), // null = absent à l'examen (RG-06)
  })
  .refine((t) => t.matiereId !== undefined || (t.poidsEe !== undefined && t.poidsTd !== undefined), {
    message: 'erreurs.jeuRegles.testPonderation',
    path: ['matiereId'],
  });
export type TestRegle = z.infer<typeof TestRegleSchema>;

export const ResultatTestSchema = z.object({
  noteTd: z.string().nullable(),
  noteFinale: z.string().nullable(),
  decision: z.enum(['VALIDE', 'NON_VALIDE', 'ABSENT']),
  lettre: z.string().nullable(),
  points: z.string().nullable(),
  mention: z.object({ fr: z.string(), en: z.string() }).nullable(),
});
export type ResultatTest = z.infer<typeof ResultatTestSchema>;

// Paramètres provisoires du jeu de règles (badge « À confirmer (Qx) » d'É-04, docs/regles-de-gestion.md § 2).
export const PARAMETRES_PROVISOIRES: readonly { chemin: string; question: string }[] = [
  { chemin: 'ponderationUe', question: 'Q25' },
  { chemin: 'absenceExamen', question: 'Q4-bis' },
  { chemin: 'rattrapage.remplace', question: 'Q6-bis' },
  { chemin: 'grilleNotation', question: 'Q22-bis' },
  { chemin: 'deliberation', question: 'Q8-bis' },
  { chemin: 'capitalisation', question: 'Q7' },
  { chemin: 'dettes', question: 'Q17-bis' },
];
