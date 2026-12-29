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
    .object({ id: z.string(), referenceDecision: z.string(), echeance: z.string(), valide: z.boolean() }) // référence affichée : celle de la demande, à défaut celle de la décision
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

// POST /inscriptions/{id}/moratoires (RG-29, RG-61) : demande créée par la scolarité sur dossier physique ; la
// référence est attribuée par le serveur. Session parmi celles déjà créées ; pièces cochées dans la liste paramétrée.
export const MoratoireCreationSchema = z
  .object({
    sessionId: z.string().uuid('erreurs.moratoire.session'),
    pieces: z.array(z.string().uuid()).min(1, 'erreurs.moratoire.pieces'),
    montantAAtteindre: z.number().int().positive('erreurs.moratoire.montant'),
    echeance: z.coerce.date(),
    motif: MotifSchema,
  })
  .refine((m) => m.echeance > new Date(), { message: 'erreurs.moratoire.echeance', path: ['echeance'] });
export type MoratoireCreation = z.infer<typeof MoratoireCreationSchema>;

// Pièces du dossier de moratoire (F-80) : création et modification (libellés, ordre, activation).
export const PieceMoratoireSaisieSchema = z.object({
  libelle: z.string().trim().min(2, 'erreurs.moratoire.libellePiece').max(120, 'erreurs.moratoire.libellePiece'),
  libelleEn: z.string().trim().max(120).nullable().optional(),
  ordre: z.number().int().min(0).default(0),
  active: z.boolean().default(true),
});
export type PieceMoratoireSaisie = z.infer<typeof PieceMoratoireSaisieSchema>;
export const PieceMoratoireModificationSchema = PieceMoratoireSaisieSchema.extend({ version: z.number().int() });
export type PieceMoratoireModification = z.infer<typeof PieceMoratoireModificationSchema>;
export const PieceMoratoireSchema = z.object({
  id: z.string(),
  libelle: z.string(),
  libelleEn: z.string().nullable(),
  ordre: z.number().int(),
  active: z.boolean(),
  version: z.number().int(),
});
export type PieceMoratoire = z.infer<typeof PieceMoratoireSchema>;

export const DecisionMotiveeSchema = z.object({ motif: MotifSchema, version: z.number().int().optional() });
export const ValidationSchema = z.object({ version: z.number().int().optional() }).default({});
// Décisions sur un moratoire et validation d'une saisie de secours : version lue obligatoire (invariant 10,
// 409 VERSION_PERIMEE si l'objet a changé depuis sa lecture).
export const ValidationVersionneeSchema = z.object({ version: z.number().int() });
export type ValidationVersionnee = z.infer<typeof ValidationVersionneeSchema>;
export const DecisionMotiveeVersionneeSchema = z.object({ motif: MotifSchema, version: z.number().int() });
export type DecisionMotiveeVersionnee = z.infer<typeof DecisionMotiveeVersionneeSchema>;

export const MoratoiresRequeteSchema = z.object({
  annee: z.string().uuid().optional(),
  // Moratoires d'un étudiant, toutes années (onglet Moratoires de la fiche, É-06, DA-55) : l'année est alors ignorée.
  etudiant: z.string().uuid().optional(),
  statut: z.enum(['EN_ATTENTE', 'ACTIF', 'REGULARISE', 'EXPIRE', 'ANNULE', 'REFUSE']).optional(),
});

// Statut affiché : un moratoire ACTIF non encore validé est « en attente de validation » (sans effet, RG-29).
export const MoratoireSchema = z.object({
  id: z.string(),
  inscriptionId: z.string(),
  annee: z.string(), // année académique de l'inscription (« 2026-2027 »)
  matricule: z.string(),
  noms: z.string(),
  prenoms: z.string(),
  formation: z.string(), // ex. « L1 SEG », « L3 CCA »
  reference: z.string().nullable(), // SIGLE-MOR-AAAA-NNNN, à recopier sur le dossier physique (RG-61)
  session: z.object({ id: z.string(), semestre: z.number().int(), type: z.enum(['NORMALE', 'RATTRAPAGE']) }).nullable(),
  pieces: z.array(z.object({ id: z.string(), libelle: z.string(), libelleEn: z.string().nullable() })),
  montantAAtteindre: z.number().int().nullable(),
  referenceDecision: z.string().nullable(), // moratoire ancien : décision du Doyen
  dateDecision: z.string().nullable(),
  echeance: z.string(),
  semestres: z.array(z.number().int()),
  montantDiffere: z.number().int().nullable(),
  motif: z.string().nullable(),
  statut: z.enum(['EN_ATTENTE', 'ACTIF', 'REGULARISE', 'EXPIRE', 'ANNULE', 'REFUSE']),
  saisiLe: z.string(),
  validePar: z.string().nullable(),
  valideLe: z.string().nullable(),
  motifValidation: z.string().nullable(),
  motifStatut: z.string().nullable(),
  // Pièces jointes de la demande (É-25) : PDF ou images du dossier, consultées par le Doyen ; jamais supprimées.
  piecesJointes: z.array(
    z.object({
      id: z.string(),
      nomFichier: z.string(),
      typeMime: z.string(),
      taille: z.number().int(),
      deposePar: z.string().nullable(),
      deposeLe: z.string(),
    }),
  ),
  version: z.number().int(),
});
export type Moratoire = z.infer<typeof MoratoireSchema>;

// Résultats retenus (RG-30, É-25 onglet « Résultats retenus », F-62) : une retenue est ACTIVE tant qu'elle n'est pas
// levée ; la levée est automatique au paiement (DA-37) ou manuelle et motivée (F-62 V). Jamais supprimée.
export const RetenuesRequeteSchema = z.object({
  annee: z.string().uuid().optional(), // ignorée si la session est donnée ; à défaut, année ouverte
  session: z.string().uuid().optional(),
  statut: z.enum(['ACTIVE', 'LEVEE']).optional(),
});
export type RetenuesRequete = z.infer<typeof RetenuesRequeteSchema>;

export const RetenueSchema = z.object({
  id: z.string(),
  inscriptionId: z.string(),
  matricule: z.string(),
  noms: z.string(),
  prenoms: z.string(),
  formation: z.string(),
  session: z.object({ id: z.string(), semestre: z.number().int(), type: z.enum(['NORMALE', 'RATTRAPAGE']) }).nullable(),
  motif: z.enum(['NON_PAYE', 'MORATOIRE']),
  montantDu: z.number().int().nullable(), // FCFA restant à payer à la publication
  creeLe: z.string(),
  statut: z.enum(['ACTIVE', 'LEVEE']),
  leveeLe: z.string().nullable(),
  levee: z.enum(['AUTOMATIQUE', 'MANUELLE']).nullable(), // AUTOMATIQUE : au paiement (DA-37)
  leveePar: z.string().nullable(),
  motifLevee: z.string().nullable(),
});
export type Retenue = z.infer<typeof RetenueSchema>;

// ─────────────────────────── Inscription annuelle et reçus de paiement (É-07) ───────────────────────────

const statutInscription = z.enum(['NOUVEAU', 'REDOUBLANT', 'PASSAGE_CONDITIONNEL']);
const statutFraisAnnee = z.enum(['PAYES_PREINSCRIPTION', 'PAYES', 'NON_PAYES']);
const naturePaiement = z.enum(['DROITS_UNIVERSITAIRES', 'FRAIS_MEDICAUX']);

// POST /inscriptions (F-11) : inscription d'un étudiant existant dans une formation de l'année ouverte.
export const InscriptionCreationSchema = z.object({
  etudiantId: z.string().uuid(),
  formationId: z.string().uuid(),
  statut: statutInscription.default('NOUVEAU'),
});
export type InscriptionCreation = z.infer<typeof InscriptionCreationSchema>;

// POST /inscriptions/{id}/paiements (F-12) : reçu bancaire. Montants en FCFA entiers ; le serveur n'accepte
// que le montant exact d'une tranche, de la totalité ou des frais médicaux (RG-08, RG-52).
export const PaiementCreationSchema = z
  .object({
    nature: naturePaiement.default('DROITS_UNIVERSITAIRES'),
    tranche: z.number().int('erreurs.paiement.tranche').min(1, 'erreurs.paiement.tranche'),
    montant: z.number().int('erreurs.paiement.montant').positive('erreurs.paiement.montant'),
    numeroRecu: z.string().trim().min(1, 'erreurs.paiement.numeroRecu').max(40, 'erreurs.paiement.numeroRecu'),
    banque: z.string().trim().min(2, 'erreurs.paiement.banque').max(60, 'erreurs.paiement.banque'),
    datePaiement: z.coerce.date(),
    codeQr: z.string().trim().min(1).max(2000).optional(), // RG-37b : contenu du code QR, s'il y en a un
  })
  .refine((p) => p.datePaiement <= new Date(), { message: 'erreurs.paiement.dateFuture', path: ['datePaiement'] });
export type PaiementCreation = z.infer<typeof PaiementCreationSchema>;

// POST /paiements/{id}/certifier (RG-37b) : nom de l'agent du service financier qui a certifié le reçu.
export const CertificationSchema = z
  .object({
    certifieParNom: z.string().trim().min(3, 'erreurs.paiement.certifiePar').max(120, 'erreurs.paiement.certifiePar'),
    certifieLe: z.coerce.date().optional(), // défaut : maintenant
    version: z.number().int().optional(),
  })
  .refine((c) => !c.certifieLe || c.certifieLe <= new Date(), {
    message: 'erreurs.paiement.dateFuture',
    path: ['certifieLe'],
  });
export type Certification = z.infer<typeof CertificationSchema>;

export const PaiementSchema = z.object({
  id: z.string(),
  inscriptionId: z.string(),
  annee: z.string(), // libellé de l'année de l'inscription (historique RG-42)
  nature: naturePaiement,
  tranche: z.number().int(),
  montant: z.number().int(),
  numeroRecu: z.string(),
  banque: z.string(),
  datePaiement: z.string(), // AAAA-MM-JJ
  codeQr: z.string().nullable(),
  statut: z.enum(['VALIDE', 'ANNULE']),
  annulationEnAttente: z.boolean(), // demande d'annulation non encore validée : le reçu compte encore
  motifAnnulation: z.string().nullable(),
  motifRefusAnnulation: z.string().nullable(),
  motifDepassement: z.string().nullable(), // reçus antérieurs au 24/12/2026 : un dépassement n'est plus accepté
  certifieLe: z.string().nullable(),
  certifieParNom: z.string().nullable(),
  creeLe: z.string(),
  version: z.number().int(),
});
export type Paiement = z.infer<typeof PaiementSchema>;

const AutorisationSemestreSchema = z.object({
  autorise: z.boolean(),
  seuil: z.number().int(),
  resteAPayer: z.number().int(),
  motifs: z.array(MotifNonAutorisationSchema),
  parMoratoire: z.string().nullable(), // moratoire qui autorise
});

// GET /inscriptions/{id} (F-14) : situation financière de l'inscription, historique de toutes les années (RG-42).
export const SituationFinanciereSchema = z.object({
  inscriptionId: z.string(),
  etudiantId: z.string(),
  matricule: z.string(),
  noms: z.string(),
  prenoms: z.string(),
  anneeId: z.string(),
  annee: z.string(),
  formationId: z.string(),
  formation: z.string(),
  statut: statutInscription,
  date: z.string(),
  droits: z.object({
    total: z.number().int(),
    paye: z.number().int(),
    solde: z.number().int(),
    montantsRecu: z.array(z.number().int()), // montants permis pour le prochain reçu (RG-08)
  }),
  fraisAnnee: z.object({
    statut: statutFraisAnnee,
    recu: z.object({ numeroRecu: z.string(), banque: z.string(), datePaiement: z.string() }).nullable(),
    montantRecu: z.number().int().nullable(), // montant exact du reçu à enregistrer ; null : aucun reçu attendu (RG-52)
  }),
  autorisations: z.object({ semestre1: AutorisationSemestreSchema, semestre2: AutorisationSemestreSchema }),
  historique: z.array(
    z.object({
      inscriptionId: z.string(),
      annee: z.string(),
      formation: z.string(),
      droitsDus: z.number().int(),
      paye: z.number().int(),
      solde: z.number().int(),
      montantsRecu: z.array(z.number().int()),
    }),
  ),
  arrieres: z.number().int(), // soldes des années antérieures (RG-42 ; 0 si `arrieres.reportes` est faux)
  paiements: z.array(PaiementSchema),
  moratoires: z.array(
    z.object({
      id: z.string(),
      reference: z.string().nullable(),
      referenceDecision: z.string().nullable(),
      echeance: z.string(),
      semestres: z.array(z.number().int()),
      statut: MoratoireSchema.shape.statut,
    }),
  ),
  retenues: z.array(
    z.object({
      id: z.string(),
      sessionId: z.string(),
      motif: z.enum(['NON_PAYE', 'MORATOIRE']),
      montantDu: z.number().int().nullable(),
    }),
  ), // résultats retenus non levés (RG-30)
});
export type SituationFinanciere = z.infer<typeof SituationFinanciereSchema>;

// GET /paiements/annulations (F-13 V) : reçus dont l'annulation attend la décision du responsable de la faculté,
// les plus anciennes demandes d'abord (É-07, lien « À faire » du tableau de bord, point 5.7-a).
export const AnnulationEnAttenteSchema = z.object({
  paiement: PaiementSchema,
  inscriptionId: z.string(),
  matricule: z.string(),
  noms: z.string(),
  prenoms: z.string(),
  formation: z.string(), // « L1 ECO »
  demandeLe: z.string(),
  demandeParNom: z.string().nullable(),
});
export type AnnulationEnAttente = z.infer<typeof AnnulationEnAttenteSchema>;

// GET /inscriptions/rappel/{etudiantId} (F-11 E) : rappel affiché dans la fenêtre d'inscription avant
// l'enregistrement (point 8.9-a) : dernière inscription antérieure à l'année ouverte (formation, statut), bilan
// de l'année tel que le dernier calcul l'a rangé (crédits, décision du jury), présence sur une liste d'admis signée
// d'un jury de synthèse de cette année, et arriérés (RG-42). Simple rappel : l'inscription reste libre.
export const RappelReinscriptionSchema = z.object({
  precedente: z
    .object({
      annee: z.string(),
      formation: z.string(),
      statut: z.string(),
      creditsAcquis: z.number().nullable(), // null : aucun bilan annuel calculé
      creditsTotal: z.number().nullable(),
      decisionJury: z.boolean(), // le bilan de l'année porte une décision du jury
      listeAdmis: z.boolean(), // présent sur une liste d'admis signée d'un jury de cette année
    })
    .nullable(),
  arrieres: z.number().int(), // FCFA restant dus sur les années précédentes (0 si non reportés)
});
export type RappelReinscription = z.infer<typeof RappelReinscriptionSchema>;
