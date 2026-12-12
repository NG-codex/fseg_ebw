// Grille de notation et moyenne pondérée sur 4 (RG-27) : fonctions pures.
import { Decimal } from 'decimal.js';
import { arrondir } from './notes.js';
import type { Appreciation, ReglesCalcul, TrancheGrilleCalcul } from './types.js';

// Tranche d'une note déjà arrondie (RG-04) : celle du plus grand minimum ≤ note (grille ordonnée, commençant à 0).
export function apprecier(note: Decimal, grille: readonly TrancheGrilleCalcul[]): Appreciation {
  const tranche = grille.reduce<TrancheGrilleCalcul | undefined>((t, g) => (note.gte(g.min) ? g : t), undefined);
  if (tranche === undefined) throw new Error(`Note ${note.toFixed()} hors de la grille de notation`);
  return {
    cote: tranche.cote,
    points: new Decimal(tranche.points),
    mentionFr: tranche.mentionFr,
    mentionEn: tranche.mentionEn,
    abrege: tranche.abrege,
  };
}

// MGP d'un semestre, d'une année ou d'un cycle = Σ (crédits de l'UE × points de sa moyenne) / Σ crédits, arrondie.
// « Non calculée » (null) si une UE n'a pas de moyenne (absence) ou s'il n'y a aucun crédit.
export function calculerMgp(
  ues: readonly { credits: Decimal; moyenne: Decimal | null }[],
  r: Pick<ReglesCalcul, 'arrondi' | 'grilleNotation'>,
): Decimal | null {
  let credits = new Decimal(0);
  let somme = new Decimal(0);
  for (const u of ues) {
    if (u.moyenne === null) return null;
    credits = credits.plus(u.credits);
    somme = somme.plus(u.credits.times(apprecier(u.moyenne, r.grilleNotation).points));
  }
  return credits.isZero() ? null : arrondir(somme.div(credits), r);
}
