// Centre des éditions (É-17, contrat de l'interface § 2.7) : catalogue des documents, demande d'édition (tâche
// différée), suivi, téléchargement et vérification d'un document définitif par sa référence.
import { z } from 'zod';

// Types de documents disponibles dans cette version : listes de l'incrément 1 (I1-10), listes de contrôle de la
// session (I2-09 : notes de TD, anonymats, notes par anonymat), PV des notes par matière (I2-08) et documents de
// l'étudiant (reçu de paiement, certificat de scolarité, relevé de notes : RG-54, RG-55) ; les autres PV et listes
// suivront ; feuille de présence d'une épreuve (décision du chef de produit du 18/12/2026).
export const TypeEditionDisponibleSchema = z.enum([
  'LISTE_ETUDIANTS',
  'LISTE_PAIEMENTS',
  'LISTE_AUTORISES',
  'RESULTATS_MATIERE',
  'NOTES_TD',
  'LISTE_ANONYMATS',
  'LISTE_NOTES_ANONYMAT',
  'RECU_PAIEMENT',
  'CERTIFICAT_SCOLARITE',
  'RELEVE_NOTES',
  'FEUILLE_PRESENCE',
  'PV_NOTES_TD',
  'PV_RECAPITULATIF',
  'LISTE_JURY',
  'PV_SYNTHESE_SEMESTRIELLE',
  'PV_SYNTHESE_GENERALE',
  'PV_RECAPITULATIF_CYCLE',
]);
export type TypeEditionDisponible = z.infer<typeof TypeEditionDisponibleSchema>;

// Format demandé : « pdf » ou « xlsx » (la casse est indifférente : « XLSX » est accepté).
export const FormatEditionSchema = z.preprocess(
  (v) => (typeof v === 'string' ? v.toLowerCase() : v),
  z.enum(['pdf', 'xlsx']),
);
export type FormatEdition = z.infer<typeof FormatEditionSchema>;

// Langue du document (Q59) : les listes s'éditent en français ou en anglais ; « bilingue » viendra avec les relevés.
export const LangueEditionSchema = z.enum(['fr', 'en']);

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const date = z.string().regex(DATE, 'erreurs.editions.date');
const semestre = z.coerce
  .number()
  .int()
  .pipe(z.union([z.literal(1), z.literal(2)]));

// Filtres communs aux listes d'étudiants : année (défaut : l'année ouverte), formation, ou niveau et spécialité
// (codes ; « - » = sans spécialité).
const filtresFormation = {
  annee: z.string().uuid().optional(),
  formation: z.string().uuid().optional(),
  niveau: z.string().trim().min(1).optional(),
  specialite: z.string().trim().min(1).optional(),
};

export const ParametresListeEtudiantsSchema = z.object(filtresFormation).strict();
export const ParametresListePaiementsSchema = z
  .object({
    ...filtresFormation,
    du: date.optional(),
    au: date.optional(),
    banque: z.string().trim().min(1).optional(),
  })
  .strict()
  .refine((p) => !p.du || !p.au || p.du <= p.au, { message: 'erreurs.editions.periode', path: ['au'] });
export const ParametresListeAutorisesSchema = z.object({ ...filtresFormation, semestre }).strict();
// Listes de contrôle de la saisie (RG-53) : notes de TD d'une matière (E-04) ; anonymats (E-05) et notes par
// anonymat (E-06) d'une épreuve.
export const ParametresNotesTdSchema = z.object({ matiere: z.string().uuid() }).strict();
export const ParametresListeEpreuveSchema = z.object({ epreuve: z.string().uuid() }).strict();
// Feuille de présence d'une épreuve (décisions du 18/12/2026 et du 23/12/2026) : la session, une épreuve (une
// matière) de cette session, la formation à imprimer (facultative : à défaut, toutes les formations de la matière) et
// la salle à imprimer (texte libre, imprimé seulement ; à défaut, la salle de l'épreuve).
export const ParametresFeuillePresenceSchema = z
  .object({
    session: z.string().uuid(),
    epreuve: z.string().uuid(),
    formation: z.string().uuid().optional(),
    salle: z.string().trim().min(1).max(80).optional(),
  })
  .strict();

// PV des notes par matière (RESULTATS_MATIERE, partie 50 G1) : une matière, ou une UE (un PV par matière de l'UE).
export const ParametresResultatsMatiereSchema = z
  .object({ session: z.string().uuid(), matiere: z.string().uuid().optional(), ue: z.string().uuid().optional() })
  .strict()
  .refine((p) => (p.matiere === undefined) !== (p.ue === undefined), {
    message: 'erreurs.editions.matiereOuUe',
    path: ['matiere'],
  });

// PV des notes de TD (PV_NOTES_TD, RG-64, décision de l'utilisateur du 23/12/2026) : une matière, une UE (un PV par
// matière à TD de l'UE), ou une formation et un semestre (un PV par matière à TD du semestre). L'année ne sert qu'au
// formulaire (choix des formations).
export const ParametresPvNotesTdSchema = z
  .object({
    annee: z.string().uuid().optional(),
    formation: z.string().uuid().optional(),
    semestre: semestre.optional(),
    ue: z.string().uuid().optional(),
    matiere: z.string().uuid().optional(),
  })
  .strict()
  .refine((p) => [p.matiere, p.ue, p.formation].filter((x) => x !== undefined).length === 1, {
    message: 'erreurs.editions.matiereUeOuFormation',
    path: ['matiere'],
  })
  .refine((p) => p.formation === undefined || p.semestre !== undefined, {
    message: 'erreurs.editions.semestreFormation',
    path: ['semestre'],
  });

// PV par formation (PV_RECAPITULATIF, décision de l'utilisateur du 23/12/2026) : récapitulatif d'une formation (niveau,
// filière, spécialité) pour une session, donc un semestre ; une ligne par étudiant. L'année ne sert qu'au formulaire.
export const ParametresPvFormationSchema = z
  .object({ annee: z.string().uuid().optional(), session: z.string().uuid(), formation: z.string().uuid() })
  .strict();

// Document du jury de synthèse (LISTE_JURY, RG-44) : une liste du jury (initiale, additive, rectificative), demandée
// depuis la page du jury, jamais depuis le catalogue.
export const ParametresListeJurySchema = z.object({ liste: z.string().uuid() }).strict();
// PV de synthèse (I3-05, W-09, RG-16, RG-38) : une formation de l'année (niveau, filière, spécialité). PV semestriel :
// un semestre, après rattrapage et délibération ; PV annuel (PV_SYNTHESE_GENERALE) : les deux semestres et la décision
// de fin d'année ; PV récapitulatif du cycle : formation de la dernière année du cycle (L3, M2). L'année ne sert qu'au
// formulaire.
export const ParametresPvSemestrielSchema = z
  .object({ annee: z.string().uuid().optional(), formation: z.string().uuid(), semestre })
  .strict();
export const ParametresPvAnnuelSchema = z
  .object({ annee: z.string().uuid().optional(), formation: z.string().uuid() })
  .strict();

// Refus d'un PV incomplet (409 PV_INCOMPLET, RG-63 et RG-64) : `params.manques`, une ligne par ce qui manque.
// Matière (code et intitulé) ; `n` : nombre de notes manquantes quand il est connu. CALCUL_NON_FAIT vaut pour la
// session entière (code et intitulé nuls).
export const MOTIFS_MANQUE_PV = [
  'SAISIE_NON_TERMINEE',
  'NOTES_MANQUANTES',
  'ANONYMAT_NON_LEVE',
  'CALCUL_NON_FAIT',
  'NOTES_TD_MANQUANTES',
  'NOTES_TD_NON_VALIDEES',
  // PV de synthèse (I3-05) : session du semestre absente ou pas encore délibérée (code « S1 », intitulé de la session).
  'SESSION_ABSENTE',
  'SESSION_NON_DELIBEREE',
] as const;
export type MotifManquePv = (typeof MOTIFS_MANQUE_PV)[number];
export interface ManquePv {
  code: string | null;
  intitule: string | null;
  motif: MotifManquePv;
  n?: number;
}

// Documents de l'étudiant (F-42) : reçu d'un paiement enregistré, certificat de scolarité d'une inscription (RG-54).
export const ParametresRecuPaiementSchema = z.object({ paiement: z.string().uuid() }).strict();
export const ParametresCertificatScolariteSchema = z.object({ inscription: z.string().uuid() }).strict();
// Relevé de notes (RG-55) : celui d'une inscription (situation de l'étudiant, É-07), ou ceux de tous les étudiants
// d'un niveau de l'année (centre des éditions), dont les droits universitaires de l'année sont entièrement payés.
export const ParametresReleveNotesSchema = z
  .object({
    inscription: z.string().uuid().optional(),
    annee: z.string().uuid().optional(),
    niveau: z.string().trim().min(1).optional(),
    specialite: z.string().trim().min(1).optional(),
  })
  .strict()
  .refine((p) => (p.inscription === undefined) !== (p.niveau === undefined), {
    message: 'erreurs.editions.inscriptionOuNiveau',
    path: ['niveau'],
  });

// POST /editions : le droit est vérifié selon le type (F-43 E pour les listes, F-29 E pour le PV des notes par
// matière) et la production (F-44 E).
export const DemandeEditionSchema = z.object({
  type: z.string().min(1),
  parametres: z.record(z.string(), z.unknown()).default({}),
  langue: LangueEditionSchema.default('fr'),
  definitive: z.boolean().default(false),
  format: FormatEditionSchema.default('pdf'),
});
export type DemandeEdition = z.infer<typeof DemandeEditionSchema>;

export const EditionCreeeSchema = z.object({ editionId: z.string(), tacheId: z.string() });
export type EditionCreee = z.infer<typeof EditionCreeeSchema>;

// Paramètre déclaré par le catalogue : l'interface construit le formulaire à partir de cette déclaration.
export const ParametreDeclareSchema = z.object({
  nom: z.string(),
  type: z.enum([
    'annee',
    'formation',
    'niveau',
    'specialite',
    'semestre',
    'date',
    'texte',
    'session',
    'ue',
    'matiere',
    'epreuve',
  ]),
  obligatoire: z.boolean(),
  source: z.string().nullable(), // route du référentiel qui fournit les valeurs, ex. /annees
  libelle: z.string(),
});

export const EntreeCatalogueSchema = z.object({
  type: TypeEditionDisponibleSchema,
  groupe: z.enum(['LISTES', 'PV', 'DOCUMENTS_ETUDIANT']),
  libelle: z.string(),
  fonction: z.string(), // F-xx qui donne le droit d'éditer ce type
  formats: z.array(z.enum(['pdf', 'xlsx'])),
  languesPermises: z.array(LangueEditionSchema),
  definitivePermise: z.boolean(),
  // Toujours éditée en définitif (référence, empreinte, archive) : listes de contrôle de la saisie (RG-53).
  definitiveImposee: z.boolean(),
  // Document confidentiel (correspondance anonymat ↔ étudiant) : téléchargé par le seul droit F-20 V (DA-42).
  confidentiel: z.boolean(),
  phase: z.number().int().min(1).max(3), // phase de livraison prévue par le cahier d'analyse
  parametres: z.array(ParametreDeclareSchema),
});
export type EntreeCatalogue = z.infer<typeof EntreeCatalogueSchema>;

export const EditionSchema = z.object({
  id: z.string(),
  type: TypeEditionDisponibleSchema,
  libelle: z.string(),
  parametres: z.record(z.string(), z.unknown()),
  langue: z.enum(['fr', 'en', 'bilingue']),
  format: z.enum(['pdf', 'xlsx']),
  definitive: z.boolean(),
  statut: z.enum(['PROVISOIRE', 'DEFINITIVE', 'INTERNE']),
  reference: z.string().nullable(),
  empreinte: z.string().nullable(),
  versionEntete: z.number().int(),
  auteur: z.string(),
  creeLe: z.string(),
  tacheId: z.string().nullable(),
  fichierDisponible: z.boolean(),
});
export type Edition = z.infer<typeof EditionSchema>;

// GET /editions?auteur=moi&limite=10 (« Mes dernières éditions »).
export const ListeEditionsRequeteSchema = z.object({
  auteur: z.enum(['moi']).optional(),
  // Documents édités d'un étudiant (reçus, certificats, relevés ; onglet Documents de la fiche, É-06, DA-55).
  etudiant: z.string().uuid().optional(),
  limite: z.coerce.number().int().min(1).max(50).default(10),
});

// GET /editions/verification?reference= (É-17 critère 11, menace M-06).
export const VerificationRequeteSchema = z.object({ reference: z.string().trim().toUpperCase().min(1) });

export const VerificationEditionSchema = z.object({
  editionId: z.string(),
  reference: z.string(),
  statut: z.enum(['PROVISOIRE', 'DEFINITIVE']), // un provisoire se retrouve aussi, sans valeur officielle (DA-82)
  type: TypeEditionDisponibleSchema,
  libelle: z.string(),
  parametres: z.record(z.string(), z.unknown()),
  editeLe: z.string(),
  auteur: z.string(),
  empreinte: z.string(),
  versionEntete: z.number().int(),
});
export type VerificationEdition = z.infer<typeof VerificationEditionSchema>;
