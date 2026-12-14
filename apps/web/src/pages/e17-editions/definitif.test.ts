import { describe, expect, it } from 'vitest';
import i18n from '../../i18n';
import { raisonDefinitifImpossible } from './definitif';

describe('Final edition guard', () => {
  it('allows a final document on a deliberated, published or locked session only', () => {
    expect(raisonDefinitifImpossible(i18n.t, undefined)).toBeNull();
    expect(raisonDefinitifImpossible(i18n.t, 'PUBLIEE')).toBeNull();
    expect(raisonDefinitifImpossible(i18n.t, 'VERROUILLEE')).toBeNull();
    expect(raisonDefinitifImpossible(i18n.t, 'CALCULEE')).toContain('Calculée');
  });
});
