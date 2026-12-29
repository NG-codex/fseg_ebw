// Notes de TD (I2-03 ; É-09 ; F-16 à F-19 ; RG-01, RG-40, RG-51, RG-53). Les notes de TD sont nominatives (RG-07) :
// la grille porte matricule, noms et prénoms. Les notes circulent en chaînes (« 6.50 ») : jamais de flottant.
import { z } from 'zod';
import { MotifSchema } from './commun.js';
import { EtatSessionSchema, ModeCalculSchema, NoteSurVingtSchema } from './evaluations.js';

export const ModeTdNotesSchema = z.enum(['PRESENCE_ET_CC', 'CC_SEUL']);

// Saisie d'une ligne (PUT /matieres/{id}/notes-td/{inscriptionId}) : la grille s'enregistre cellule par cellule.
// Champ absent = inchangé ; null = effacé (correction). Virgule ou point, deux décimales au plus ; les bornes du jeu
// de règles (8, 12, 20 en CC_SEUL) sont contrôlées par le serveur (422 « Maximum 8. »).
const champsSaisie = {
  presenceParticipation: NoteSurVingtSchema.nullable().optional(),
  controleContinu: NoteSurVingtSchema.nullable().optional(),
  version: z.number().int().min(0), // version de la note lue (0 : pas encore de note)
};
const auMoinsUneValeur = (n: { presenceParticipation?: unknown; controleContinu?: unknown }, ctx: z.RefinementCtx) => {
  if (n.presenceParticipation === undefined && n.controleContinu === undefined)
    ctx.addIssue({ code: 'custom', message: 'erreurs.notesTd.valeurRequise', path: ['controleContinu'] });
};

export const SaisieNoteTdSchema = z
  .object({ ...champsSaisie, motif: MotifSchema.optional() }) // motif : obligatoire pour modifier une valeur saisie
  .superRefine(auMoinsUneValeur);
export type SaisieNoteTd = z.infer<typeof SaisieNoteTdSchema>;

// Plusieurs lignes en une fois (PUT /matieres/{id}/notes-td, bouton « Enregistrer » d'É-09, recette 6.8-a) : une
// transaction, tout ou rien ; chaque ligne porte la version de sa note (concurrence par ligne). Une ligne au plus par
// étudiant.
export const LigneLotNotesTdSchema = z
  .object({ inscriptionId: z.string().uuid(), ...champsSaisie, motif: MotifSchema.optional() })
  .superRefine(auMoinsUneValeur);
export const SaisieNotesTdLotSchema = z
  .object({ lignes: z.array(LigneLotNotesTdSchema).min(1).max(2000) })
  .superRefine((l, ctx) => {
    const vus = new Set<string>();
    l.lignes.forEach((ligne, i) => {
      if (vus.has(ligne.inscriptionId))
        ctx.addIssue({
          code: 'custom',
          message: 'erreurs.notesTd.ligneEnDouble',
          path: ['lignes', i, 'inscriptionId'],
        });
      vus.add(ligne.inscriptionId);
    });
  });
export type LigneLotNotesTd = z.infer<typeof LigneLotNotesTdSchema>;
export type SaisieNotesTdLot = z.infer<typeof SaisieNotesTdLotSchema>;

// Correction après validation (POST …/corriger, responsable des examens) : motif toujours exigé.
export const CorrectionNoteTdSchema = z.object({ ...champsSaisie, motif: MotifSchema }).superRefine(auMoinsUneValeur);
export type CorrectionNoteTd = z.infer<typeof CorrectionNoteTdSchema>;

// Fin de saisie et validation : version de l'état de saisie de la matière (concurrence), facultative.
export const ActionNotesTdSchema = z.object({ version: z.number().int().min(1).optional() });
export type ActionNotesTd = z.infer<typeof ActionNotesTdSchema>;

export const ListeMatieresTdRequeteSchema = z.object({
  annee: z.string().uuid().optional(),
  semestre: z.coerce.number().int().min(1).max(2).optional(),
  formation: z.string().uuid().optional(),
});
export type ListeMatieresTdRequete = z.infer<typeof ListeMatieresTdRequeteSchema>;

// GET /matieres/{id}/notes-td/fiche : fiche de notation à remplir à la main, dans la langue demandée.
export const FicheNotationRequeteSchema = z.object({ langue: z.enum(['fr', 'en']).optional() });
export type FicheNotationRequete = z.infer<typeof FicheNotationRequeteSchema>;

const trace = z.object({ le: z.string(), par: z.string().nullable() });
const note = z.string().nullable();

export const CompteursTdSchema = z.object({
  etudiants: z.number().int(),
  saisis: z.number().int(),
  manquants: z.number().int(),
});

// Matière de la liste d'É-09 (sélecteur) : ENS ne reçoit que ses matières (affectation validée en cours, RG-40).
export const MatiereTdSchema = z.object({
  id: z.string(),
  code: z.string(),
  intitule: z.string(),
  intituleEn: z.string().nullable(),
  ue: z.string(),
  semestre: z.number().int(),
  formation: z.string(),
  formationId: z.string(),
  modeTd: ModeTdNotesSchema,
  compteurs: CompteursTdSchema,
  terminee: trace.nullable(),
  validee: trace.nullable(),
});
export type MatiereTd = z.infer<typeof MatiereTdSchema>;

export const LigneNoteTdSchema = z.object({
  inscriptionId: z.string(),
  matricule: z.string(),
  noms: z.string(),
  prenoms: z.string(),
  formation: z.string(),
  presenceParticipation: note, // toujours null en CC_SEUL
  controleContinu: note,
  total: note, // note de TD sur 20 (RG-01), null tant que la ligne est incomplète
  version: z.number().int(), // 0 : aucune saisie
  validee: z.boolean(),
  saisiPar: z.string().nullable(),
  saisiLe: z.string().nullable(),
});
export type LigneNoteTd = z.infer<typeof LigneNoteTdSchema>;

export const GrilleNotesTdSchema = z.object({
  matiere: z.object({
    id: z.string(),
    code: z.string(),
    intitule: z.string(),
    intituleEn: z.string().nullable(),
    ue: z.object({ code: z.string(), intitule: z.string() }),
    semestre: z.number().int(),
    formation: z.string(),
    annee: z.object({ id: z.string(), libelle: z.string() }),
    modeTd: ModeTdNotesSchema,
    bornes: z.object({ presenceMax: z.number().nullable(), controleContinuMax: z.number() }), // presenceMax null en CC_SEUL
  }),
  enseignants: z.object({ responsable: z.string().nullable(), chargesTd: z.array(z.string()) }), // RG-40
  session: z.object({ id: z.string(), etat: EtatSessionSchema, modeCalcul: ModeCalculSchema }).nullable(), // session normale du semestre ; modeCalcul : RG-65
  etat: z.object({
    statut: z.enum(['EN_SAISIE', 'VALIDEE']),
    terminee: trace.nullable(), // « Terminer la saisie » (RG-53), effacée par toute écriture ultérieure
    validee: trace.nullable(),
    version: z.number().int(), // 0 : aucune écriture encore
  }),
  droits: z.object({
    saisir: z.boolean(), // F-16 E dans le périmètre, condition remplie, matière non validée, session avant ANONYMAT_LEVE
    importer: z.boolean(),
    terminer: z.boolean(),
    valider: z.boolean(), // F-18 V et matière validable (raisons sinon)
    corrigerApresValidation: z.boolean(),
  }),
  raisonsNonValidable: z.array(z.object({ code: z.string(), message: z.string() })),
  compteurs: CompteursTdSchema,
  lignes: z.array(LigneNoteTdSchema),
});
export type GrilleNotesTd = z.infer<typeof GrilleNotesTdSchema>;

// Historique d'une ligne (survol de la grille, critère 3) : versions, auteurs, motifs.
export const VersionNoteTdSchema = z.object({
  version: z.number().int(),
  presenceParticipation: note,
  controleContinu: note,
  total: note,
  motif: z.string().nullable(),
  auteur: z.string().nullable(),
  le: z.string(),
  validee: z.boolean(),
  importee: z.boolean(), // version écrite par un import NOTES_TD
});
export type VersionNoteTd = z.infer<typeof VersionNoteTdSchema>;
