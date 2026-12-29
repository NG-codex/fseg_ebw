// Sessions d'examen, épreuves, en-têtes de copies, notes par anonymat, contrôle et levée d'anonymat
// (I2-02, I2-04 à I2-06 ; É-10 à É-13 ; contrat de l'interface § 2.2 et § 2.6). Les schémas de réponse
// servis aux opérateurs sont STRICTS : un champ d'identité ajouté par erreur fait échouer la réponse (invariant 3).
import { z } from 'zod';
import { MotifSchema } from './commun.js';

export const EtatSessionSchema = z.enum([
  'OUVERTE',
  'SAISIE',
  'CONTROLEE',
  'ANONYMAT_LEVE',
  'CALCULEE',
  'PV_PROVISOIRE',
  'DELIBEREE',
  'PUBLIEE',
  'VERROUILLEE',
]);
export type EtatSession = z.infer<typeof EtatSessionSchema>;

const semestre = z.union([z.literal(1), z.literal(2)]);
const versionFacultative = z.number().int().min(1).optional();

// Numéro d'anonymat tamponné au composteur : quatre chiffres (« 0457 »). A CONFIRMER (Q14) si les cahiers
// dépassent 9999 copies par épreuve.
export const NumeroAnonymatSchema = z
  .string()
  .trim()
  .regex(/^\d{4}$/, 'erreurs.copie.numeroFormat');

// RG-65 : calcul de la note finale de matière pour toute la session : PONDERE (pourcentages de la maquette, RG-02)
// ou SIMPLE ((examen + TD) / 2, sans poids). Montré à ceux qui traitent les notes, jamais sur un PV.
export const ModeCalculSchema = z.enum(['PONDERE', 'SIMPLE']);
export type ModeCalcul = z.infer<typeof ModeCalculSchema>;

// ── Sessions (É-13)
export const SessionCreationSchema = z.object({
  anneeId: z.string().uuid(),
  semestre,
  type: z.enum(['NORMALE', 'RATTRAPAGE']).default('NORMALE'),
  modeCalcul: ModeCalculSchema.default('PONDERE'),
});
export type SessionCreation = z.infer<typeof SessionCreationSchema>;

export const SessionsRequeteSchema = z.object({ annee: z.string().uuid().optional() });

export const SessionSchema = z.object({
  id: z.string(),
  anneeId: z.string(),
  annee: z.string(), // libellé « 2026-2027 »
  semestre,
  type: z.enum(['NORMALE', 'RATTRAPAGE']),
  etat: EtatSessionSchema,
  modeCalcul: ModeCalculSchema, // RG-65 (rattrapage : celui de la session normale)
  version: z.number().int(),
  // Frise d'É-13 : chaque état du cycle, avec la date et l'auteur de son dernier passage (null si pas atteint).
  frise: z.array(z.object({ etat: EtatSessionSchema, date: z.string().nullable(), par: z.string().nullable() })),
  historique: z.array(
    z.object({
      etatAvant: EtatSessionSchema.nullable(),
      etat: EtatSessionSchema,
      action: z.string(),
      date: z.string(),
      par: z.string().nullable(),
      motif: z.string().nullable(),
    }),
  ),
  actionsPermises: z.array(z.string()), // actions de la table des états permises dans l'état courant
  // Une demande de publication attend la décision du responsable de la faculté (repère de la liste, point 6.36-b).
  demandePublicationEnAttente: z.boolean().optional(),
});
export type Session = z.infer<typeof SessionSchema>;

// POST /sessions/{id}/mode-calcul (F-76 E) : changement motivé du mode jusqu'à la publication ; recalcul immédiat si
// la session a déjà été calculée (RG-65).
export const ChangementModeCalculSchema = z.object({
  modeCalcul: ModeCalculSchema,
  motif: MotifSchema,
  version: versionFacultative,
});
export type ChangementModeCalcul = z.infer<typeof ChangementModeCalculSchema>;
// POST /sessions/{id}/publier (RG-30, F-40 V) : motif obligatoire, version lue de la session (invariant 10).
export const PublicationSessionSchema = z.object({ motif: MotifSchema, version: versionFacultative });
export type PublicationSession = z.infer<typeof PublicationSessionSchema>;
// Publication en deux étapes (W-07, DA-63). POST /sessions/{id}/publication/demande (F-40 E) : motif obligatoire,
// version lue de la session ; POST /sessions/{id}/publication/refus (F-40 V) : motif du refus obligatoire. La
// publication (F-40 V) exige une demande en attente.
export const DemandePublicationCreationSchema = z.object({ motif: MotifSchema, version: versionFacultative });
export type DemandePublicationCreation = z.infer<typeof DemandePublicationCreationSchema>;
export const RefusPublicationSchema = z.object({ motif: MotifSchema });
export type RefusPublication = z.infer<typeof RefusPublicationSchema>;
export type StatutDemandePublication = 'EN_ATTENTE' | 'VALIDEE' | 'REFUSEE';
export interface DemandePublication {
  id: string;
  sessionId: string;
  statut: StatutDemandePublication;
  motif: string;
  demandeParId: string;
  demandeParNom: string | null;
  demandeLe: string;
  decisionParId: string | null;
  decisionParNom: string | null;
  decisionLe: string | null;
  motifDecision: string | null;
}
// GET /sessions/{id}/publication/apercu (F-40 E ou V) : retenues que la publication créerait (même calcul que la
// publication, rien n'est écrit), demande en attente et dernier refus (date, auteur, motif : point 6.36-a).
export interface ApercuPublication {
  retenues: { nonPaye: number; moratoire: number };
  demande: DemandePublication | null;
  dernierRefus: DemandePublication | null;
}
// Réouverture d'une session verrouillée en deux étapes (RG-14, quatre yeux). POST /sessions/{id}/reouverture/demande
// (F-78 E) : motif obligatoire, version lue de la session ; POST /sessions/{id}/rouvrir (F-78 V) : rouvre sur la
// demande en attente, motif obligatoire ; POST /sessions/{id}/reouverture/refus (F-78 V) : motif du refus obligatoire.
// Demande et réouverture refusées dans une année clôturée.
export const DemandeReouvertureCreationSchema = z.object({ motif: MotifSchema, version: versionFacultative });
export type DemandeReouvertureCreation = z.infer<typeof DemandeReouvertureCreationSchema>;
export const RefusReouvertureSchema = z.object({ motif: MotifSchema });
export type RefusReouverture = z.infer<typeof RefusReouvertureSchema>;
export type DemandeReouverture = DemandePublication; // mêmes champs et statuts
// GET /sessions/{id}/reouverture/apercu (F-78 L) : demande en attente, nombre d'acquis de la session que la réouverture
// annulerait (jamais supprimés), état d'arrivée selon le cycle de la session et année clôturée (réouverture fermée).
export interface ApercuReouverture {
  demande: DemandeReouverture | null;
  acquis: number;
  vers: EtatSession;
  anneeCloturee: boolean;
}

// POST /sessions/{id}/controler et /renvoyer-saisie : une épreuve, ou toutes les épreuves de la session.
export const ControleSessionSchema = z.object({ epreuveId: z.string().uuid().optional(), version: versionFacultative });
export const RenvoiSaisieSchema = ControleSessionSchema.extend({ motif: MotifSchema });
// POST /epreuves/{id}/renvoyer-saisie (RG-60) : le responsable des examens renvoie en saisie l'opérateur concerné
// (en-têtes ou notes d'une épreuve), avec un motif ; l'autre opérateur garde sa validation.
export const CibleRenvoiSchema = z.enum(['EN_TETES', 'NOTES']);
export type CibleRenvoi = z.infer<typeof CibleRenvoiSchema>;
export const RenvoiOperateurSchema = z.object({
  cible: CibleRenvoiSchema,
  motif: MotifSchema,
  version: versionFacultative,
});
// Alertes d'une épreuve (RG-56 non bloquant, RG-60) : signalées, jamais bloquantes ; une levée d'anonymat malgré
// une alerte garde son motif sur l'épreuve (zone « Observations » des PV).
export const AlerteEpreuveSchema = z.enum([
  'ECART_PRESENTS_COPIES', // en-têtes non annulés ≠ émargés
  'ECART_NOTES_PRESENTS', // notes (présent) ≠ émargés
  'COPIES_SANS_NOTE', // copies sans note
  'EN_TETES_NON_RATTACHES', // en-têtes au matricule inconnu
]);
export type AlerteEpreuve = z.infer<typeof AlerteEpreuveSchema>;
export const LeveeAnonymatSchema = z.object({
  motif: MotifSchema,
  confirmation: z.literal('LEVER', { message: 'erreurs.anonymat.confirmation' }),
  version: versionFacultative,
});

export const LeveeAnonymatResultatSchema = z.object({
  session: SessionSchema,
  epreuves: z.array(
    z.object({
      epreuveId: z.string(),
      code: z.string(),
      rattachees: z.number().int(),
      nonRattachees: z.number().int(),
    }),
  ),
});
export type LeveeAnonymatResultat = z.infer<typeof LeveeAnonymatResultatSchema>;

// ── Épreuves (É-10 à É-12)
export const IntervalleSchema = z
  .object({
    debut: NumeroAnonymatSchema,
    fin: NumeroAnonymatSchema,
    formationId: z.string().uuid().nullable().default(null), // null : plage générale de l'épreuve
    version: versionFacultative,
  })
  .refine((i) => Number(i.fin) >= Number(i.debut), { message: 'erreurs.epreuve.intervalle', path: ['fin'] });
export type Intervalle = z.infer<typeof IntervalleSchema>;

const trace = z.object({ le: z.string(), par: z.string().nullable() }).nullable();
// Dernière liste de contrôle éditée pour l'épreuve (RG-53) : document du centre des éditions et tâche qui le produit.
const listeControle = z
  .object({
    editionId: z.string(),
    tacheId: z.string().nullable(),
    reference: z.string().nullable(),
    fichierDisponible: z.boolean(),
    editeeLe: z.string(),
  })
  .nullable();

export const EpreuveSchema = z.object({
  id: z.string(),
  sessionId: z.string(),
  codeMatiere: z.string(),
  intitule: z.string(),
  intituleEn: z.string().nullable(),
  ue: z.string(),
  semestre: z.number().int(),
  formations: z.array(z.string()), // formations qui composent ensemble (« L3 CCA »…)
  inscrits: z.number().int(), // inscriptions dont le programme utilisable contient la matière (RG-19)
  compteurs: z.object({
    copies: z.number().int(), // en-têtes non annulés
    notees: z.number().int(),
    absentes: z.number().int(),
    sansNote: z.number().int(),
    annulees: z.number().int(),
    nonRattachees: z.number().int(),
    sansAutorisation: z.number().int(),
    horsIntervalle: z.number().int(),
    // Nombre de présents relevé sur la feuille d'émargement (RG-56) et écart copies non annulées − présents ;
    // null tant que le nombre n'est pas saisi. Toujours servis par l'API ; facultatifs dans le type (ajout compatible).
    presents: z.number().int().nullable().optional(),
    ecart: z.number().int().nullable().optional(),
  }),
  presents: z
    .object({
      nombre: z.number().int(),
      reference: z.string().nullable(),
      saisiPar: z.string().nullable(),
      saisiLe: z.string(),
    })
    .nullable()
    .optional(),
  intervalles: z.array(
    z.object({ debut: z.string(), fin: z.string(), formationId: z.string().nullable(), effectif: z.number().int() }),
  ),
  enTetesTermines: trace,
  notesTerminees: trace,
  controlee: trace,
  associationsPointees: z
    .object({ le: z.string(), par: z.string().nullable(), reference: z.string().nullable() })
    .nullable(),
  notesPointees: z
    .object({ le: z.string(), par: z.string().nullable(), referenceFicheReport: z.string().nullable() })
    .nullable(),
  anonymatLeve: z.boolean(),
  // Alertes en cours (RG-60) ; levée : motif et alertes au moment de la levée (lus par les PV, zone « Observations »).
  alertes: z.array(AlerteEpreuveSchema).optional(),
  levee: z
    .object({ le: z.string().nullable(), motif: z.string().nullable(), alertes: z.array(AlerteEpreuveSchema) })
    .nullable()
    .optional(),
  // Listes imprimées en fin de saisie (RG-53) : anonymats – matricules – noms (E-05), anonymats – notes (E-06).
  listesControle: z.object({ enTetes: listeControle, notes: listeControle }),
  version: z.number().int(),
});
export type Epreuve = z.infer<typeof EpreuveSchema>;

export const PointageAssociationsSchema = z.object({
  reference: z.string().trim().min(1).max(80).optional(), // référence de la commission de contrôle (RG-31)
  version: versionFacultative,
});
export const PointageNotesSchema = z.object({
  referenceFicheReport: z.string().trim().min(1, 'erreurs.epreuve.referenceFiche').max(80),
  version: versionFacultative,
});
export const TerminerSaisieSchema = z.object({ version: versionFacultative }).default({});
// Nombre de présents à l'épreuve (RG-56), relevé sur la feuille d'émargement ou le procès-verbal de surveillance.
export const PresentsSaisieSchema = z.object({
  nombre: z.number().int().min(0).max(100000),
  reference: z.string().trim().min(1).max(80).optional(), // référence de la feuille d'émargement ou du PV
  version: versionFacultative,
});
export type PresentsSaisie = z.infer<typeof PresentsSaisieSchema>;

// ── En-têtes de copies (É-10)
export const EnTeteSaisieSchema = z.object({
  numeroAnonymat: NumeroAnonymatSchema,
  matricule: z.string().trim().toUpperCase().min(1).max(20), // tel qu'écrit sur l'en-tête (RG-39)
});
export type EnTeteSaisie = z.infer<typeof EnTeteSaisieSchema>;

// Réponse de la saisie d'un en-tête : SEULEMENT l'en-tête qui vient d'être saisi, avec le nom pour le contrôle
// visuel (RG-39). Aucune autre correspondance n'est jamais renvoyée à l'opérateur.
export const EnTeteSaisiSchema = z
  .object({
    id: z.string(),
    numeroAnonymat: z.string(),
    matriculeSaisi: z.string(),
    rattachement: z.enum(['RATTACHEE', 'MATRICULE_INCONNU']),
    etudiant: z.object({ noms: z.string(), prenoms: z.string(), formation: z.string() }).strict().nullable(),
    composeSansAutorisation: z.boolean(),
    horsIntervalle: z.boolean(),
  })
  .strict();
export type EnTeteSaisi = z.infer<typeof EnTeteSaisiSchema>;

// Vue de l'opérateur des en-têtes (É-10 critère 1) : numéro et « a une note », rien d'autre.
export const CopieMasqueeSchema = z.object({ numeroAnonymat: z.string(), aNote: z.boolean() }).strict();
export type CopieMasquee = z.infer<typeof CopieMasqueeSchema>;

// Vue complète, servie au seul droit de contrôle (F-20 V) : correspondance, note, annulation.
export const CopieDetailleeSchema = z.object({
  id: z.string(),
  numeroAnonymat: z.string(),
  matriculeSaisi: z.string(),
  rattachement: z.enum(['RATTACHEE', 'MATRICULE_INCONNU']),
  inscriptionId: z.string().nullable(),
  matricule: z.string().nullable(),
  noms: z.string().nullable(),
  prenoms: z.string().nullable(),
  formation: z.string().nullable(),
  composeSansAutorisation: z.boolean(),
  horsIntervalle: z.boolean(),
  note: z.string().nullable(),
  absent: z.boolean(),
  versionNote: z.number().int(),
  annulee: z.boolean(),
  motifAnnulation: z.string().nullable(),
  motifRattachement: z.string().nullable(),
  saisiPar: z.string().nullable(),
  saisiLe: z.string(),
  version: z.number().int(),
});
export type CopieDetaillee = z.infer<typeof CopieDetailleeSchema>;

export const CopiesRequeteSchema = z.object({ numero: NumeroAnonymatSchema.optional() });

export const InscritsRequeteSchema = z.object({
  matricule: z.string().trim().toUpperCase().min(3, 'erreurs.copie.rechercheCourte').max(20),
});

// Encart d'identification d'É-10 : inscrits à la matière (programme utilisable), sans aucun numéro d'anonymat.
export const InscritEpreuveSchema = z
  .object({
    matricule: z.string(),
    noms: z.string(),
    prenoms: z.string(),
    formation: z.string(),
    autorise: z.boolean(),
    aDejaUneCopie: z.boolean(),
  })
  .strict();
export type InscritEpreuve = z.infer<typeof InscritEpreuveSchema>;

// ── Cohérence des effectifs d'une épreuve (RG-58 ; É-10, É-12)
// Cinq nombres comptés sur la même épreuve : inscrits attendus (ceux de la feuille de présence), solvables
// (autorisés à composer), présents (RG-56, null tant que le nombre n'est pas saisi), copies enregistrées et
// en-têtes rattachés à un étudiant. Quatre contrôles, dans l'ordre : solvables ≤ inscrits, présents ≤ solvables,
// copies ≤ présents, en-têtes = copies ; `ecart` est le dépassement constaté (0 si conforme, null en attente du
// nombre de présents). Réponse STRICTE et sans identité : elle est servie à tout lecteur de l'épreuve (F-28 L),
// opérateur des notes compris (invariant 3).
export const CodeControleEffectifsSchema = z.enum([
  'SOLVABLES_INSCRITS',
  'PRESENTS_SOLVABLES',
  'COPIES_PRESENTS',
  'EN_TETES_COPIES',
]);
export type CodeControleEffectifs = z.infer<typeof CodeControleEffectifsSchema>;
export const EtatControleEffectifsSchema = z.enum(['CONFORME', 'ALERTE', 'EN_ATTENTE']);
export type EtatControleEffectifs = z.infer<typeof EtatControleEffectifsSchema>;
// Suite à donner à une copie dont l'étudiant n'est pas connu : rien ; un seul inscrit attendu n'a pas d'en-tête, il
// est proposé ; plusieurs copies ou plusieurs candidats, le responsable des examens tranche ; aucun inscrit attendu
// sans en-tête, la copie n'est à aucun d'eux et il tranche aussi.
export const ResolutionEnTetesSchema = z.enum(['AUCUNE', 'PROPOSITION', 'ARBITRAGE', 'SANS_CANDIDAT']);
export type ResolutionEnTetes = z.infer<typeof ResolutionEnTetesSchema>;

export const CoherenceEpreuveSchema = z
  .object({
    epreuveId: z.string(),
    codeMatiere: z.string(),
    effectifs: z
      .object({
        inscrits: z.number().int(),
        solvables: z.number().int(),
        presents: z.number().int().nullable(),
        copies: z.number().int(),
        enTetes: z.number().int(),
      })
      .strict(),
    controles: z.array(
      z
        .object({
          code: CodeControleEffectifsSchema,
          etat: EtatControleEffectifsSchema,
          ecart: z.number().int().nullable(),
        })
        .strict(),
    ),
    identification: z
      .object({
        copiesNonRattachees: z.number().int(), // copies − en-têtes
        enTetesRestants: z.number().int().nullable(), // présents dont la copie n'est pas encore enregistrée
        candidats: z.number().int(), // inscrits attendus sans en-tête rattaché
        resolution: ResolutionEnTetesSchema,
      })
      .strict(),
  })
  .strict();
export type CoherenceEpreuve = z.infer<typeof CoherenceEpreuveSchema>;

// Inscrit attendu à l'épreuve qui n'a pas d'en-tête rattaché (É-10, F-20 L) : son identité et son inscription, pour
// le rattachement ; JAMAIS de numéro d'anonymat (schéma strict).
export const EtudiantSansEnTeteSchema = z
  .object({
    inscriptionId: z.string(),
    matricule: z.string(),
    noms: z.string(),
    prenoms: z.string(),
    formation: z.string(),
    autorise: z.boolean(),
  })
  .strict();
export type EtudiantSansEnTete = z.infer<typeof EtudiantSansEnTeteSchema>;

export const AnnulationCopieSchema = z.object({ motif: MotifSchema, version: versionFacultative });
export const RattachementCopieSchema = z.object({
  inscriptionId: z.string().uuid(),
  motif: MotifSchema,
  version: versionFacultative,
});

// ── Notes par anonymat (É-11)
// Note sur 20 en chaîne décimale, deux décimales au plus, virgule ou point ; ABSENT = note vide, jamais 0 (RG-06).
export const NoteSurVingtSchema = z
  .union([z.string(), z.number()])
  .transform((v) => String(v).trim().replace(',', '.'))
  .pipe(z.string().regex(/^\d{1,3}(\.\d{1,2})?$/, 'erreurs.note.format'))
  .refine((v) => Number(v) <= 20, 'erreurs.note.horsBareme');

export const SaisieNoteSchema = z
  .object({
    note: NoteSurVingtSchema.nullable().optional(),
    absent: z.boolean().default(false),
    version: z.number().int().min(0), // version de la note lue (0 : pas encore de note)
    motif: MotifSchema.optional(), // obligatoire pour une correction (version lue ≥ 1)
  })
  .superRefine((n, ctx) => {
    if (n.absent && n.note != null)
      ctx.addIssue({ code: 'custom', message: 'erreurs.note.absentAvecNote', path: ['note'] });
    if (!n.absent && n.note == null) ctx.addIssue({ code: 'custom', message: 'erreurs.note.requise', path: ['note'] });
  });
export type SaisieNote = z.infer<typeof SaisieNoteSchema>;

// Ligne de la grille d'É-11 : AUCUNE identité (ni nom, ni matricule, ni inscription) — schéma strict.
export const CopieAnonymeSchema = z
  .object({
    id: z.string(),
    numeroAnonymat: z.string().regex(/^\d{4}$/),
    note: z.string().nullable(),
    absent: z.boolean(),
    version: z.number().int(),
  })
  .strict();
export type CopieAnonyme = z.infer<typeof CopieAnonymeSchema>;

export const VueNotesSchema = z
  .object({
    contexte: z
      .object({
        epreuveId: z.string(),
        codeMatiere: z.string(),
        intitule: z.string(),
        intituleEn: z.string().nullable(),
        ue: z.string(),
        semestre: z.number().int(),
        typeSession: z.enum(['NORMALE', 'RATTRAPAGE']),
        etatSession: EtatSessionSchema,
        notesValidees: z.boolean(),
        notesTerminees: z.boolean(),
      })
      .strict(),
    compteurs: z
      .object({
        copies: z.number().int(),
        notees: z.number().int(),
        absentes: z.number().int(),
        sansNote: z.number().int(),
        // Nombre d'émargés (RG-59) : un nombre, aucun nom ; null tant qu'il n'est pas saisi.
        emarges: z.number().int().nullable().optional(),
      })
      .strict(),
    copies: z.array(CopieAnonymeSchema),
  })
  .strict();
export type VueNotes = z.infer<typeof VueNotesSchema>;
