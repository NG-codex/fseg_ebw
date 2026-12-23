import { afterEach, describe, expect, it } from 'vitest';
import {
  formatAmount,
  formatDate,
  formatNote,
  formatNumber,
  formatPercent,
  localized,
  profilEnToutesLettres,
} from './formats';
import i18n from './index';

// French thousands separator: narrow no-break space (Intl); before FCFA and %: no-break space.
const NNBSP = '\u202f';
const NBSP = '\u00a0';

describe('Formats by language', () => {
  afterEach(() => i18n.changeLanguage('fr'));

  it('French: decimal comma, space as thousands separator', () => {
    expect(formatNote('11.5')).toBe('11,50');
    expect(formatAmount(25000)).toBe(`25${NNBSP}000${NBSP}FCFA`);
    expect(formatPercent(62)).toBe(`62${NBSP}%`);
    expect(formatNumber(1234.5, 1)).toBe(`1${NNBSP}234,5`);
  });

  it('English: decimal point, comma as thousands separator', async () => {
    await i18n.changeLanguage('en');
    expect(formatNote('11.5')).toBe('11.50');
    expect(formatAmount(25000)).toBe(`25,000${NBSP}FCFA`);
    expect(formatPercent(62)).toBe('62%');
    expect(localized('Macroéconomie', 'Macroeconomics')).toBe('Macroeconomics');
    expect(localized('Macroéconomie', null)).toBe('Macroéconomie');
  });

  it('DD/MM/YYYY dates in both languages; empty values', () => {
    expect(formatDate('2026-12-11T10:00:00')).toBe('11/12/2026');
    expect(formatDate(null)).toBe('');
    expect(formatNote(null)).toBe('');
    expect(formatNote('20')).toBe('20,00');
  });

  it('Profile written in full with its code, in the chosen language; the code alone without a label', async () => {
    expect(profilEnToutesLettres('RE', 'Responsable des examens', 'Head of examinations')).toBe(
      'Responsable des examens (RE)',
    );
    expect(profilEnToutesLettres('NOUVEAU', null, null)).toBe('NOUVEAU');
    expect(profilEnToutesLettres('GS', 'GS', null)).toBe('GS');
    await i18n.changeLanguage('en');
    expect(profilEnToutesLettres('RE', 'Responsable des examens', 'Head of examinations')).toBe(
      'Head of examinations (RE)',
    );
  });
});
