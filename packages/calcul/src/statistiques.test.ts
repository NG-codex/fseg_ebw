import { Decimal } from 'decimal.js';
import { describe, expect, it } from 'vitest';
import { repartirParTranches } from './statistiques.js';

const D = (v: Decimal.Value) => new Decimal(v);
const NOTES = ['0', '2', '4', '6', '8', '10', '12', '14', '16', '18', '20'];
const CREDITS = ['0', '15', '20', '25', '30', '35', '40', '43', '45', '50', '55', '60'];
const vue = (t: ReturnType<typeof repartirParTranches>) =>
  t
    .filter((x) => x.effectif > 0)
    .map(
      (x) =>
        `[${x.min} - ${x.max}${x.maxInclus ? ']' : '['} ${x.effectif} ${x.pourcentage.toFixed(2)} ${x.effectifCumule} ${x.pourcentageCumule.toFixed(2)}`,
    );

describe('RG-28 statistiques par tranches', () => {
  it('RG-28 fiche de délibération : tranches de 2 points, du haut vers le bas, [18 - 20] fermée', () => {
    const t = repartirParTranches(['20', '18', '9.99', '8', '7.5', '0'].map(D), NOTES, 'NOTES');
    expect(t).toHaveLength(10);
    expect(`${t[0]?.min}-${t[0]?.max}`).toBe('18-20');
    expect(vue(t)).toEqual([
      '[18 - 20] 2 33.33 2 33.33',
      '[8 - 10[ 2 33.33 4 66.67',
      '[6 - 8[ 1 16.67 5 83.33',
      '[0 - 2[ 1 16.67 6 100.00',
    ]);
  });

  it('RG-28 statistiques annuelles des crédits : tranche [60 - 60] ; 47 dans [45 - 50[', () => {
    const t = repartirParTranches(['60', '47', '45', '14', '0'].map(D), CREDITS, 'CREDITS');
    expect(t).toHaveLength(12);
    expect(vue(t)).toEqual(['[60 - 60] 1 20.00 1 20.00', '[45 - 50[ 2 40.00 3 60.00', '[0 - 15[ 2 40.00 5 100.00']);
  });

  it('RG-28 aucune valeur : effectifs et pourcentages nuls', () => {
    const t = repartirParTranches([], NOTES, 'NOTES');
    expect(t.every((x) => x.effectif === 0 && x.pourcentage.isZero() && x.pourcentageCumule.isZero())).toBe(true);
  });
});
