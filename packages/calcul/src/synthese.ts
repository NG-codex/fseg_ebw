// Synthèse de l'année et du cycle (RG-16, RG-38) : fonctions pures.
// Moyenne de l'année : moyenne des moyennes de ses deux semestres (après rattrapage et délibération), pondérée par
// leurs crédits ; moyenne du cycle : moyenne des moyennes annuelles, pondérée par les crédits de chaque année
// (maquette PV-cycle). Arrondie une seule fois, à la fin (RG-04).
import { Decimal } from 'decimal.js';
import { arrondir } from './notes.js';
import type { ReglesCalcul } from './types.js';

export interface PartSynthese {
  credits: Decimal;
  moyenne: Decimal | null;
}

// « Non calculée » (null) s'il n'y a aucune part, si une part n'a pas de moyenne (semestre ou année sans moyenne) ou
// si le total des crédits est nul.
export function moyennePonderee(parts: readonly PartSynthese[], r: Pick<ReglesCalcul, 'arrondi'>): Decimal | null {
  if (parts.length === 0 || parts.some((p) => p.moyenne === null)) return null;
  const credits = parts.reduce((s, p) => s.plus(p.credits), new Decimal(0));
  if (credits.isZero()) return null;
  const somme = parts.reduce((s, p) => s.plus(p.credits.times(p.moyenne as Decimal)), new Decimal(0));
  return arrondir(somme.div(credits), r);
}

// Pourcentage des crédits capitalisés, à une décimale (PV semestriel, annuel et du cycle) ; null sans crédit requis.
export function pourcentageCredits(acquis: Decimal, requis: Decimal): Decimal | null {
  if (requis.lte(0)) return null;
  return acquis.times(100).div(requis).toDecimalPlaces(1, Decimal.ROUND_HALF_UP);
}
