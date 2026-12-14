import i18n from '../../i18n';

/*
 * Exact sums of decimal strings ("6", "4.5"), in hundredths: credits are never added as floating-point numbers
 * (invariant 8). Two decimals at most, as in the database (`Decimal(5, 2)`).
 */

function enCentiemes(valeur: string): number {
  const negatif = valeur.startsWith('-');
  const [entier = '0', fraction = ''] = valeur.replace('-', '').split('.');
  const centiemes = Number(entier) * 100 + Number((fraction + '00').slice(0, 2));
  return negatif ? -centiemes : centiemes;
}

function depuisCentiemes(centiemes: number): string {
  const signe = centiemes < 0 ? '-' : '';
  const absolu = Math.abs(centiemes);
  const fraction = String(absolu % 100)
    .padStart(2, '0')
    .replace(/0+$/, '');
  return `${signe}${Math.floor(absolu / 100)}${fraction ? `.${fraction}` : ''}`;
}

/** Sum of decimal strings: ["3", "4.5"] → "7.5". */
export function sommeDecimaux(valeurs: string[]): string {
  return depuisCentiemes(valeurs.reduce((total, v) => total + enCentiemes(v), 0));
}

/** True when two decimal strings are equal ("6" and "6.00"). */
export function decimauxEgaux(a: string, b: string): boolean {
  return enCentiemes(a) === enCentiemes(b);
}

/** Previous hundredth of a decimal string: "16" → "15.99" (upper bound of a grading band). */
export function centiemePrecedent(valeur: string): string {
  return depuisCentiemes(enCentiemes(valeur) - 1);
}

/** Decimal string in the language's format, without useless zeros: "7.50" → "7,5" (fr) / "7.5" (en). */
export function formatDecimal(valeur: string): string {
  const [entier = '0', fraction = ''] = valeur.split('.');
  const utile = fraction.replace(/0+$/, '');
  return utile ? `${entier}${i18n.language === 'en' ? '.' : ','}${utile}` : entier;
}
