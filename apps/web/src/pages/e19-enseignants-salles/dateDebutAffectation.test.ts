import { describe, expect, it } from 'vitest';
import { dateDebutParDefaut } from './dateDebutAffectation';

const annee = { dateDebut: '2027-10-01', dateFin: '2028-09-30' };

describe('dateDebutParDefaut (test report 10.7-a)', () => {
  it('today when it falls within the year', () => {
    expect(dateDebutParDefaut('2027-12-28', annee)).toBe('2027-12-28');
  });

  it('the first day of the year otherwise', () => {
    expect(dateDebutParDefaut('2026-12-28', annee)).toBe('2027-10-01');
    expect(dateDebutParDefaut('2028-10-02', annee)).toBe('2027-10-01');
  });

  it('today without a year', () => {
    expect(dateDebutParDefaut('2026-12-28', null)).toBe('2026-12-28');
  });
});
