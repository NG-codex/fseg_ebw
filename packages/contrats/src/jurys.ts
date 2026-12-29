// Jury de synthèse et ses listes (RG-44, W-09 ; É-17) : création du jury (F-41 E), listes initiale, additive après
// requêtes et rectificative (F-43 E), validation d'une liste rectificative par le responsable de la faculté
// (F-43 V), dépôt de la liste signée (PDF, F-43 E) qui la fige. Les lignes d'une liste sont un instantané des
// résultats du moteur (invariant 6) : rang, noms et prénoms, matricule, % de crédits capitalisés, moyenne sur 20,
// mention ; ni cote ni moyenne sur 4.
import { z } from 'zod';
import { MotifSchema } from './commun.js';

const uuid = z.string().uuid();

export const PorteeJurySchema = z.enum(['NIVEAU', 'CYCLE']);
export type PorteeJury = z.infer<typeof PorteeJurySchema>;

export const NatureListeJurySchema = z.enum([
  'INITIALE',
  'ADDITIVE_APRES_REQUETES',
  'ADDITIVE_APRES_REGULARISATION',
  'RECTIFICATIVE',
]);
export type NatureListeJury = z.infer<typeof NatureListeJurySchema>;

export const StatutListeJurySchema = z.enum(['BROUILLON', 'SIGNEE']);
export type StatutListeJury = z.infer<typeof StatutListeJurySchema>;

// POST /jurys : un jury par niveau (passage) ou pour le cycle (diplomation, formations du dernier niveau), avec sa
// propre date, distincte de celle de la session d'examen de référence.
export const JuryCreationSchema = z
  .object({
    portee: PorteeJurySchema,
    formationIds: z.array(uuid).min(1).max(50),
    sessionId: uuid, // session d'examen de référence (année du jury)
    dateJury: z.iso.date(),
    dateSessionExamen: z.iso.date(),
    intitule: z.string().trim().min(3).max(200),
    presidentNom: z.string().trim().max(200).optional(),
  })
  .strict();
export type JuryCreation = z.infer<typeof JuryCreationSchema>;

export const JurysFiltreSchema = z.object({ annee: uuid.optional() }).strict();

// POST /jurys/{id}/listes : la liste initiale (numéro 1), puis les additives et rectificatives, motivées.
export const ListeJuryCreationSchema = z
  .object({
    nature: z.enum(['INITIALE', 'ADDITIVE_APRES_REQUETES', 'RECTIFICATIVE']),
    motif: MotifSchema.pipe(z.string().max(2000)).optional(),
    listeRectifieeId: uuid.optional(), // liste signée que corrige une liste rectificative
  })
  .strict()
  .superRefine((d, ctx) => {
    if (d.nature !== 'INITIALE' && d.motif === undefined)
      ctx.addIssue({ code: 'custom', message: 'erreurs.jurys.motifRequis', path: ['motif'] });
    if (d.nature === 'RECTIFICATIVE' && d.listeRectifieeId === undefined)
      ctx.addIssue({ code: 'custom', message: 'erreurs.jurys.listeRectifieeRequise', path: ['listeRectifieeId'] });
  });
export type ListeJuryCreation = z.infer<typeof ListeJuryCreationSchema>;

// POST /jurys/listes/{id}/valider : validation d'une liste rectificative par le responsable de la faculté.
export const ValidationListeJurySchema = z.object({ motif: MotifSchema.pipe(z.string().max(2000)) }).strict();
export type ValidationListeJury = z.infer<typeof ValidationListeJurySchema>;

export const LigneListeJurySchema = z.object({
  rang: z.number().int().min(1),
  etudiantId: uuid,
  matricule: z.string(),
  nomsPrenoms: z.string(),
  pourcentage: z.string(), // « 100.00 »
  moyenne: z.string().nullable(), // « 12.75 »
  mention: z.string().nullable(),
  mentionEn: z.string().nullable(),
});
export type LigneListeJury = z.infer<typeof LigneListeJurySchema>;

export const ListeJuryVueSchema = z.object({
  id: uuid,
  juryId: uuid,
  numero: z.number().int(),
  nature: NatureListeJurySchema,
  statut: StatutListeJurySchema,
  dateListe: z.string(),
  motif: z.string().nullable(),
  listePrecedenteId: uuid.nullable(),
  lignes: z.array(LigneListeJurySchema),
  retraits: z.array(LigneListeJurySchema), // liste rectificative : étudiants retirés de la liste corrigée
  resultatsRetenus: z.number().int(), // admis écartés : résultats retenus (RG-30)
  acquisEnAttente: z.array(z.string()), // matricules : acquis repris non validés par RE, non comptés (RG-26)
  aValider: z.boolean(), // liste rectificative pas encore validée (F-43 V)
  validee: z.object({ par: z.string(), le: z.string(), motif: z.string() }).nullable(),
  signee: z.object({ par: z.string(), le: z.string(), empreinte: z.string() }).nullable(),
  creePar: z.string(),
  creeLe: z.string(),
});
export type ListeJuryVue = z.infer<typeof ListeJuryVueSchema>;

export const JuryVueSchema = z.object({
  id: uuid,
  anneeId: uuid,
  portee: PorteeJurySchema,
  intitule: z.string(),
  sessionId: uuid.nullable(),
  formations: z.array(z.object({ id: uuid, libelle: z.string() })),
  dateJury: z.string(),
  dateSessionExamen: z.string(),
  presidentNom: z.string().nullable(),
  creePar: z.string(),
  creeLe: z.string(),
  listes: z.array(ListeJuryVueSchema),
});
export type JuryVue = z.infer<typeof JuryVueSchema>;

// Éléments de délibération signés (W-07 étape 4) : référence saisie avec le PDF déposé.
export const DepotElementsDeliberationSchema = z.object({ reference: z.string().trim().min(3).max(100) }).strict();
export type DepotElementsDeliberation = z.infer<typeof DepotElementsDeliberationSchema>;

export const ElementsDeliberationSchema = z.object({
  reference: z.string(),
  deposePar: z.string().nullable(),
  deposeLe: z.string().nullable(),
  empreinte: z.string().nullable(),
});
export type ElementsDeliberation = z.infer<typeof ElementsDeliberationSchema>;
