import { afterEach, describe, expect, it } from 'vitest';
import { formatAmount, formatDate, formatNote, formatNumber, formatPercent, localized } from './formats';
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
});
