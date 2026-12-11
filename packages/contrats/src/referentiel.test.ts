import { describe, expect, it } from 'vitest';
import { CycleRefSchema, FiliereRefSchema, NiveauRefSchema, SpecialiteRefSchema } from './referentiel.js';

describe('référentiel des formations', () => {
  it('valide les quatre listes', () => {
    const b = { id: 'x', code: 'L1', libelle: 'Licence 1', libelleEn: null };
    expect(CycleRefSchema.parse({ ...b, actif: true }).actif).toBe(true);
    expect(NiveauRefSchema.parse({ ...b, ordre: 1, cycle: 'LIC', actif: true }).ordre).toBe(1);
    expect(FiliereRefSchema.parse(b).code).toBe('L1');
    expect(SpecialiteRefSchema.safeParse({ ...b, filiere: 'GES' }).success).toBe(false);
  });
});
