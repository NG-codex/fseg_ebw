import i18n from './index';

/*
 * Formats by language (GUIDE-DEVELOPPEMENT.md, conventions): `11,50` and `25 000 FCFA` in French,
 * `11.50` and `25,000 FCFA` in English; dates DD/MM/YYYY in both languages.
 */

/** Non-breaking space (before FCFA, and before % in French). */
const NBSP = ' ';

const locale = () => (i18n.language === 'en' ? 'en-GB' : 'fr-FR');

/** Integer or already-computed decimal (head counts, percentages); never for a mark (see formatNote). */
export function formatNumber(value: number, decimals = 0): string {
  return new Intl.NumberFormat(locale(), { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(
    value,
  );
}

/** Whole FCFA amount: "25 000 FCFA" / "25,000 FCFA". */
export function formatAmount(amount: number): string {
  return `${formatNumber(amount)}${NBSP}FCFA`;
}

/** Percentage: "62 %" (non-breaking space in French) / "62%". */
export function formatPercent(value: number, decimals = 0): string {
  return i18n.language === 'en' ? `${formatNumber(value, decimals)}%` : `${formatNumber(value, decimals)}${NBSP}%`;
}

/**
 * Mark received from the API as a decimal string ("11.5"): shown with 2 decimals and the language's separator,
 * without any floating-point computation (invariant 8).
 */
export function formatNote(note: string | null | undefined): string {
  if (note === null || note === undefined || note === '') return '';
  const [integer = '0', fraction = ''] = note.split('.');
  return `${integer}${i18n.language === 'en' ? '.' : ','}${(fraction + '00').slice(0, 2)}`;
}

/** ISO date → DD/MM/YYYY (both languages). */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

/** ISO date and time → DD/MM/YYYY hh:mm. */
export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${formatDate(iso)} ${formatTime(d)}`;
}

/** Short month name in the language ("déc.", "Dec"), for the academic year thread. */
export function formatMoisCourt(d: Date): string {
  return new Intl.DateTimeFormat(locale(), { month: 'short' }).format(d);
}

/** Time hh:mm ("Saved at hh:mm" indicator). */
export function formatTime(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** Reference-data label in the chosen language, otherwise in the original language (common frame, rule 8). */
export function localized(fr: string | null | undefined, en: string | null | undefined): string {
  if (i18n.language === 'en' && en) return en;
  return fr ?? en ?? '';
}

/**
 * Profile written in full with its code, « Responsable des examens (RE) » (decision of 23/12/2026): the label comes
 * from habilitations.yaml in the chosen language; without a label, the code alone (invariant 11).
 */
export function profilEnToutesLettres(code: string, fr: string | null | undefined, en: string | null | undefined): string {
  const libelle = localized(fr, en);
  return libelle && libelle !== code ? `${libelle} (${code})` : code;
}
