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

// Acquis repris d'une année antérieure à l'application (RG-26 : origine HISTORIQUE, validé par RE) : une UE ou une
// matière, sa note retenue et ses crédits. `codeUe` : UE de la matière, si elle est connue.
export interface AcquisRepris {
  niveau: 'UE' | 'MATIERE';
  code: string;
  codeUe: string | null;
  noteFinale: Decimal | null;
  creditsAcquis: Decimal | null;
}

export interface AnneeReprise {
  creditsAcquis: Decimal;
  moyenne: Decimal | null;
}

// Année reprise d'un cycle (RG-38, RG-44) : crédits = somme des crédits des acquis, sans compter deux fois une matière
// dont l'UE est acquise la même année ; moyenne = notes retenues pondérées par leurs crédits, seulement si l'année est
// entièrement capitalisée (crédits acquis ≥ crédits requis) et si chaque élément compté a une note et des crédits.
// Une année incomplète n'a pas de moyenne connue : les éléments non acquis ne sont pas repris.
export function syntheseAnneeReprise(
  acquis: readonly AcquisRepris[],
  creditsRequis: Decimal | null,
  r: Pick<ReglesCalcul, 'arrondi'>,
): AnneeReprise {
  const ues = new Set(acquis.filter((a) => a.niveau === 'UE').map((a) => a.code));
  const comptes = acquis.filter((a) => a.niveau === 'UE' || a.codeUe === null || !ues.has(a.codeUe));
  const creditsAcquis = comptes.reduce((s, a) => s.plus(a.creditsAcquis ?? 0), new Decimal(0));
  const complete =
    creditsRequis !== null &&
    creditsRequis.gt(0) &&
    creditsAcquis.gte(creditsRequis) &&
    comptes.every((a) => a.noteFinale !== null && a.creditsAcquis !== null && a.creditsAcquis.gt(0));
  const moyenne = complete
    ? moyennePonderee(
        comptes.map((a) => ({ credits: a.creditsAcquis as Decimal, moyenne: a.noteFinale })),
        r,
      )
    : null;
  return { creditsAcquis, moyenne };
}
