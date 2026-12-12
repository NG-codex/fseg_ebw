import { describe, expect, it } from 'vitest';
import { initiales, nomCourt } from './nomUtilisateur';

describe('nomCourt and initiales (header, mockup V03)', () => {
  it('shortens the given name and capitalises the surname', () => {
    expect(nomCourt({ nom: 'NDONGO', prenoms: 'Martin Paul' })).toBe('M. Ndongo');
    expect(initiales({ nom: 'NDONGO', prenoms: 'Martin Paul' })).toBe('MN');
  });

  it('keeps every part of a compound or accented surname', () => {
    expect(nomCourt({ nom: 'MBA-ONDO ÉKANÉ', prenoms: 'élise' })).toBe('É. Mba-Ondo Ékané');
  });

  it('shows the surname alone without a given name', () => {
    expect(nomCourt({ nom: 'ADMINISTRATEUR', prenoms: '' })).toBe('Administrateur');
  });
});
