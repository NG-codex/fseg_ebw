import type { ResultatsMatiere } from '@fseg/contrats';
import { formatNumber } from '../../i18n/formats';

/** Status of a result produced by the engine (VALIDE, NON_VALIDE, ABSENT, INCOMPLET). */
export type StatutResultat = NonNullable<ResultatsMatiere['lignes'][number]['statut']>;

/** Credits received as a decimal string ("12", "4.5"): shown without useless decimals ("12", "4,5"). */
export function formatCredits(credits: string | null | undefined): string {
  if (credits === null || credits === undefined || credits === '') return '—';
  const [, fraction = ''] = credits.split('.');
  return formatNumber(Number(credits), fraction.replace(/0+$/, '').length);
}

/** Hundredths of a decimal string ("4.5" → 450), to add credits without floating-point error (invariant 8). */
function centiemes(valeur: string): number {
  const [entier = '0', fraction = ''] = valeur.split('.');
  const signe = entier.startsWith('-') ? -1 : 1;
  return signe * (Math.abs(Number(entier)) * 100 + Number(fraction.padEnd(2, '0').slice(0, 2)));
}

/** Exact sum of decimal credits, as a decimal string ("6" + "4.5" → "10.5"). */
export function sommeCredits(credits: string[]): string {
  const total = credits.reduce((s, c) => s + centiemes(c), 0);
  const fraction = String(Math.abs(total) % 100)
    .padStart(2, '0')
    .replace(/0+$/, '');
  return `${Math.trunc(total / 100)}${fraction ? `.${fraction}` : ''}`;
}

/** Code of a result: VA, VC (validated by compensation), NV, AB, INC (incomplete). */
export function codeDecision(statut: StatutResultat, parCompensation: boolean) {
  if (statut === 'VALIDE') return parCompensation ? 'VC' : 'VA';
  return ({ NON_VALIDE: 'NV', ABSENT: 'AB', INCOMPLET: 'INC' } as const)[statut];
}

/**
 * « EKANI NDONGO Paul » → the name in capitals and the first names, for a list where the NAME is in bold (v3).
 * Without a leading word in capitals, everything is taken as given.
 */
export function separerNom(nomsPrenoms: string): { nom: string; prenoms: string } {
  const mots = nomsPrenoms.trim().split(/\s+/);
  const premierPrenom = mots.findIndex((m) => m !== m.toLocaleUpperCase());
  if (premierPrenom === -1) return { nom: mots.join(' '), prenoms: '' };
  return { nom: mots.slice(0, premierPrenom).join(' '), prenoms: mots.slice(premierPrenom).join(' ') };
}
