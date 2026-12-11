// Statistiques par tranches (RG-28) : fonction pure.
// Tranches [borne k ; borne k+1[ ; pour les notes (fiche de délibération), la dernière est fermée ([18 - 20]) ;
// pour les crédits (statistiques annuelles), une dernière tranche [60 - 60] compte les étudiants qui atteignent
// la dernière borne. Les tranches sont rendues du haut vers le bas, avec effectif, pourcentage, effectif cumulé et
// pourcentage cumulé, comme sur les fiches fournies par la FSEG.
import { Decimal } from 'decimal.js';
import type { TrancheStatistique } from './types.js';

const CENT = new Decimal(100);

function pourcentage(effectif: number, total: number): Decimal {
  return total === 0 ? new Decimal(0) : CENT.times(effectif).div(total).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
}

export function repartirParTranches(
  valeurs: readonly Decimal[],
  bornes: readonly string[],
  mode: 'NOTES' | 'CREDITS',
): TrancheStatistique[] {
  const b = bornes.map((x) => new Decimal(x));
  const intervalles: { min: Decimal; max: Decimal; maxInclus: boolean; contient: (v: Decimal) => boolean }[] = [];
  for (let k = 0; k + 1 < b.length; k++) {
    const min = b[k] as Decimal;
    const max = b[k + 1] as Decimal;
    const ferme = mode === 'NOTES' && k + 2 === b.length;
    intervalles.push({ min, max, maxInclus: ferme, contient: (v) => v.gte(min) && (ferme ? v.lte(max) : v.lt(max)) });
  }
  if (mode === 'CREDITS') {
    const fin = b[b.length - 1] as Decimal;
    intervalles.push({ min: fin, max: fin, maxInclus: true, contient: (v) => v.gte(fin) });
  }
  const total = valeurs.length;
  let cumul = 0;
  return intervalles.reverse().map((t) => {
    const effectif = valeurs.filter((v) => t.contient(v)).length;
    cumul += effectif;
    return {
      min: t.min,
      max: t.max,
      maxInclus: t.maxInclus,
      effectif,
      pourcentage: pourcentage(effectif, total),
      effectifCumule: cumul,
      pourcentageCumule: pourcentage(cumul, total),
    };
  });
}
