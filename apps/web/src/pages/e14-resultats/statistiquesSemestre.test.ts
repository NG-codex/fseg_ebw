import type { ResultatsUe } from '@fseg/contrats';
import { describe, expect, it } from 'vitest';
import { statistiquesSemestre } from './statistiquesSemestre';

type Ligne = ResultatsUe['lignes'][number];
const ligne = (statut: 'VALIDE' | 'NON_VALIDE' | 'ABSENT' | null): Ligne =>
  ({ semestre: statut === null ? null : { statut } }) as unknown as Ligne;

describe('statistiquesSemestre (test report 6.34-a)', () => {
  it('counts enrolled, present and validated from the semester statuses', () => {
    const s = statistiquesSemestre([ligne('VALIDE'), ligne('NON_VALIDE'), ligne('ABSENT'), ligne(null)]);
    expect(s).toMatchObject({ inscrits: 4, presents: 2, valides: 1, tauxReussite: '25.00' });
  });

  it('nothing to count: no statistics (the tiles show a dash)', () => {
    expect(statistiquesSemestre([])).toBeUndefined();
    expect(statistiquesSemestre(undefined)).toBeUndefined();
  });
});
