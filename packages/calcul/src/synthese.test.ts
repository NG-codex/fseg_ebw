import { describe, expect, it } from 'vitest';
import { Decimal } from 'decimal.js';
import { moyennePonderee, pourcentageCredits } from './synthese.js';

const r = { arrondi: { decimales: 2, mode: 'HALF_UP' as const } };
const d = (v: string) => new Decimal(v);

describe('synthèse de l’année et du cycle', () => {
  it('RG-16 moyenne annuelle : moyennes des deux semestres pondérées par leurs crédits, arrondie à la fin', () => {
    // (30 × 12,10 + 30 × 11,45) / 60 = 11,775 → 11,78 (maquette PV-annuel, ABANDA Christelle)
    expect(
      moyennePonderee(
        [
          { credits: d('30'), moyenne: d('12.10') },
          { credits: d('30'), moyenne: d('11.45') },
        ],
        r,
      )?.toFixed(2),
    ).toBe('11.78');
    // Crédits inégaux : (24 × 10 + 36 × 12) / 60 = 11,20
    expect(
      moyennePonderee(
        [
          { credits: d('24'), moyenne: d('10') },
          { credits: d('36'), moyenne: d('12') },
        ],
        r,
      )?.toFixed(2),
    ).toBe('11.20');
  });

  it('RG-16 moyenne annuelle non calculée : semestre sans moyenne, aucune part ou aucun crédit', () => {
    expect(
      moyennePonderee(
        [
          { credits: d('30'), moyenne: d('12') },
          { credits: d('30'), moyenne: null },
        ],
        r,
      ),
    ).toBeNull();
    expect(moyennePonderee([], r)).toBeNull();
    expect(moyennePonderee([{ credits: d('0'), moyenne: d('12') }], r)).toBeNull();
  });

  it('RG-38 moyenne du cycle : moyennes annuelles pondérées par les crédits de chaque année', () => {
    // (60 × 11,20 + 60 × 12,05 + 60 × 13,10) / 180 = 12,1166… → 12,12 (maquette PV-cycle, BELINGA Rose)
    const annees = ['11.20', '12.05', '13.10'].map((m) => ({ credits: d('60'), moyenne: d(m) }));
    expect(moyennePonderee(annees, r)?.toFixed(2)).toBe('12.12');
  });

  it('RG-38 pourcentage des crédits capitalisés, à une décimale', () => {
    expect(pourcentageCredits(d('50'), d('60'))?.toFixed(1)).toBe('83.3');
    expect(pourcentageCredits(d('170'), d('180'))?.toFixed(1)).toBe('94.4');
    expect(pourcentageCredits(d('60'), d('60'))?.toFixed(1)).toBe('100.0');
    expect(pourcentageCredits(d('10'), d('0'))).toBeNull();
  });
});
