import { describe, expect, it } from 'vitest';
import { Decimal } from './index.js';

describe('paquet calcul', () => {
  it('exporte le type Decimal pour les notes et moyennes', () => {
    expect(new Decimal('0.1').plus('0.2').equals('0.3')).toBe(true);
  });
});
