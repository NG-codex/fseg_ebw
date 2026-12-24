import type { Acquis } from '@fseg/contrats';
import { describe, expect, it } from 'vitest';
import { acquisParAnnee } from './programme';

const acquis = (niveau: Acquis['niveau'], code: string, credits: string, plus: Partial<Acquis> = {}): Acquis => ({
  id: `${niveau}-${code}`,
  niveau,
  code,
  intitule: code,
  codeUe: null,
  anneeLibelle: '2026-2027',
  noteFinale: '12.00',
  noteTd: null,
  creditsAcquis: credits,
  origine: 'CALCUL',
  referencePv: null,
  valide: true,
  validePar: null,
  annule: false,
  motifAnnulation: null,
  creeLe: '2027-07-01T00:00:00.000Z',
  ...plus,
});

describe('RG-26 acquis par année', () => {
  it('les crédits d’une matière sont déjà dans ceux de son UE acquise ; ceux d’une UE non acquise comptent', () => {
    const r = acquisParAnnee([
      acquis('UE', 'SEC1401', '15'),
      acquis('MATIERE', 'MAE1406', '5', { codeUe: 'SEC1401' }),
      acquis('MATIERE', 'IMA1403', '6', { codeUe: 'SEG1401' }),
      acquis('MATIERE', 'ANCIENNE', '3'),
    ]);
    expect(r.credits).toBe(24);
    expect(r.annees[0]!.credits).toBe(24);
  });

  it('une UE annulée ne couvre plus ses matières ; une autre année ne se mélange pas', () => {
    const r = acquisParAnnee([
      acquis('UE', 'SEC1401', '15', { annule: true }),
      acquis('MATIERE', 'MAE1406', '5', { codeUe: 'SEC1401' }),
      acquis('UE', 'SEC1401', '15', { anneeLibelle: '2025-2026' }),
    ]);
    expect(r.annees.map((a) => [a.annee, a.credits])).toEqual([
      ['2026-2027', 5],
      ['2025-2026', 15],
    ]);
  });
});
