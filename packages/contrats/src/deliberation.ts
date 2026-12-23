// Délibération d'une session (RG-10, RG-13, É-13, É-15) : PV provisoire (F-33 E), décisions collectives du jury
// (F-34 E) et clôture de la délibération (F-34 E). Les décisions sont des ENTRÉES du moteur (invariant 6) : elles
// déclenchent un recalcul, jamais une modification de résultat.
import { z } from 'zod';
import { MotifSchema } from './commun.js';
import { NoteSurVingtSchema } from './evaluations.js';

const versionFacultative = z.number().int().min(1).optional();

// POST /sessions/{id}/pv-provisoire (CALCULEE → PV_PROVISOIRE) et /deliberer (PV_PROVISOIRE → DELIBEREE).
export const TransitionDeliberationSchema = z.object({ motif: MotifSchema, version: versionFacultative });
export type TransitionDeliberation = z.infer<typeof TransitionDeliberationSchema>;

export const PorteeDecisionSchema = z.enum(['NOTE_EXAMEN', 'MATIERE', 'UE', 'SEMESTRE', 'CREDITS_ANNUELS']);
export type PorteeDecision = z.infer<typeof PorteeDecisionSchema>;

// POST /sessions/{id}/decisions : décision collective (bornes, RG-13), borne supérieure exclue. Une bande de crédits
// (CREDITS_ANNUELS) porte des bornes et des crédits entiers ; les autres portées, des notes sur 20. La référence est
// la matière (NOTE_EXAMEN, MATIERE), l'UE (UE) ou la formation (SEMESTRE, CREDITS_ANNUELS) visée, dans l'année de la
// session ; le serveur le vérifie (422), comme la session du semestre 2 pour les crédits annuels.
export const DecisionCollectiveSchema = z
  .object({
    portee: PorteeDecisionSchema,
    referenceId: z.string().uuid(),
    borneInferieure: NoteSurVingtSchema.optional(),
    borneSuperieure: NoteSurVingtSchema.optional(),
    noteAttribuee: NoteSurVingtSchema.optional(),
    creditsInferieur: z.number().int().min(0).optional(),
    creditsSuperieur: z.number().int().min(0).optional(),
    creditsAttribues: z.number().int().min(0).optional(),
    dateJury: z.iso.date(),
    motif: MotifSchema,
    version: versionFacultative, // version de la session lue
  })
  .superRefine((d, ctx) => {
    const credits = d.portee === 'CREDITS_ANNUELS';
    const requis = credits
      ? (['creditsInferieur', 'creditsSuperieur', 'creditsAttribues'] as const)
      : (['borneInferieure', 'borneSuperieure', 'noteAttribuee'] as const);
    for (const champ of requis)
      if (d[champ] === undefined)
        ctx.addIssue({ code: 'custom', message: 'erreurs.deliberation.champRequis', path: [champ] });
    const [inf, sup] = credits
      ? [d.creditsInferieur, d.creditsSuperieur]
      : [d.borneInferieure && Number(d.borneInferieure), d.borneSuperieure && Number(d.borneSuperieure)];
    if (inf !== undefined && sup !== undefined && Number(inf) >= Number(sup))
      ctx.addIssue({
        code: 'custom',
        message: 'erreurs.deliberation.bornes',
        path: [credits ? 'creditsSuperieur' : 'borneSuperieure'],
      });
  });
export type DecisionCollective = z.infer<typeof DecisionCollectiveSchema>;

// Décision telle que la liste la renvoie (É-15).
export const DecisionJuryVueSchema = z.object({
  id: z.string(),
  type: z.enum(['COLLECTIVE', 'INDIVIDUELLE']),
  portee: PorteeDecisionSchema,
  referenceId: z.string(),
  borneInferieure: z.string().nullable(),
  borneSuperieure: z.string().nullable(),
  noteAttribuee: z.string().nullable(),
  creditsAttribues: z.number().nullable(),
  motif: z.string(),
  dateJury: z.string(),
  ordre: z.number(),
  statut: z.enum(['ACTIVE', 'ANNULEE']),
  // Matière, UE ou formation visée, dans la langue de l'utilisateur ; null pour une décision sur toute la session
  // (crédits annuels saisis avant le 23/12/2026).
  reference: z.object({ code: z.string(), intitule: z.string() }).nullable(),
  auteur: z.string().nullable(), // compte qui a saisi la décision (secrétaire du jury)
});
export type DecisionJuryVue = z.infer<typeof DecisionJuryVueSchema>;
