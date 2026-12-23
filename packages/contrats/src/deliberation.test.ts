import { describe, expect, it } from 'vitest';
import { DecisionCollectiveSchema, TransitionDeliberationSchema } from './deliberation.js';

const REF = '00000000-0000-4000-8000-000000000001';
const MOTIF = 'Décision du jury de rattrapage';
const base = { referenceId: REF, dateJury: '2027-03-01', motif: MOTIF };

describe('Délibération (RG-13)', () => {
  it('transition : motif obligatoire, version facultative', () => {
    expect(TransitionDeliberationSchema.safeParse({ motif: MOTIF, version: 2 }).success).toBe(true);
    expect(TransitionDeliberationSchema.safeParse({}).success).toBe(false);
  });

  it('bande de notes : bornes et note attribuée sur 20, borne inférieure < borne supérieure', () => {
    const ok = DecisionCollectiveSchema.parse({
      ...base,
      portee: 'NOTE_EXAMEN',
      borneInferieure: '8',
      borneSuperieure: '10',
      noteAttribuee: '10,00',
    });
    expect(ok.noteAttribuee).toBe('10.00');
    const inverse = DecisionCollectiveSchema.safeParse({
      ...base,
      portee: 'MATIERE',
      borneInferieure: '10',
      borneSuperieure: '8',
      noteAttribuee: '10',
    });
    expect(inverse.error?.issues.map((i) => i.message)).toEqual(['erreurs.deliberation.bornes']);
    const manque = DecisionCollectiveSchema.safeParse({ ...base, portee: 'UE', borneInferieure: '8' });
    expect(manque.error?.issues.map((i) => i.path[0])).toEqual(['borneSuperieure', 'noteAttribuee']);
  });

  it('bande de crédits annuels : crédits entiers, bornes ordonnées', () => {
    expect(
      DecisionCollectiveSchema.safeParse({
        ...base,
        portee: 'CREDITS_ANNUELS',
        creditsInferieur: 45,
        creditsSuperieur: 50,
        creditsAttribues: 60,
      }).success,
    ).toBe(true);
    const inverse = DecisionCollectiveSchema.safeParse({
      ...base,
      portee: 'CREDITS_ANNUELS',
      creditsInferieur: 50,
      creditsSuperieur: 45,
      creditsAttribues: 60,
    });
    expect(inverse.error?.issues.map((i) => i.path[0])).toEqual(['creditsSuperieur']);
    const manque = DecisionCollectiveSchema.safeParse({ ...base, portee: 'CREDITS_ANNUELS' });
    expect(manque.error?.issues).toHaveLength(3);
  });
});
