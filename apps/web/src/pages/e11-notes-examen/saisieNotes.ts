import i18n from '../../i18n';
import { normalizeNote } from '../../components/noteValidation';

/*
 * Helpers shared by the bulk-entry screens É-09 (TD marks) and É-11 (exam marks). Marks stay decimal strings
 * (invariant 8): comparisons go through whole hundredths, never through floating-point numbers.
 */

/** "8", "8.5", "8,50" → 850 hundredths; null if the text is not a decimal with at most 2 decimals. */
export function toCents(value: string): number | null {
  const match = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(value.trim());
  if (!match) return null;
  return Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
}

/** True if both texts carry the same mark ("7,5" and "7.50"). */
export function sameMark(a: string, b: string): boolean {
  const ca = toCents(a);
  return ca !== null && ca === toCents(b);
}

/**
 * Saved value shown in an entry cell, with the language's separator and without useless zeros ("14.50" →
 * "14,5", "12.00" → "12"), so that a mark typed as in the mockup matches the saved value once reloaded.
 */
export function formatSaisie(value: string | null | undefined): string {
  if (value === null || value === undefined || value === '') return '';
  const [integer = '0', fraction = ''] = value.split('.');
  const kept = fraction.replace(/0+$/, '');
  return kept ? `${integer}${i18n.language === 'en' ? '.' : ','}${kept}` : integer;
}

/** Scale maximum shown in a message: "8", "12,5" / "12.5". */
export function formatMax(value: string): string {
  return formatSaisie(normalizeNote(value));
}

/**
 * Values typed in the grid and not saved yet, per row and column. GrilleSaisie validates one cell at a time;
 * the validators of a row record what they see here so that a cell can depend on another one of the same row
 * (Absent disables the mark, the second typing is compared with the first).
 */
export class SaisiesEnCours {
  private readonly values = new Map<string, Record<string, string>>();

  set(rowId: string, column: string, value: string) {
    this.values.set(rowId, { ...this.values.get(rowId), [column]: value });
  }

  get(rowId: string, column: string): string | undefined {
    return this.values.get(rowId)?.[column];
  }

  clear() {
    this.values.clear();
  }
}
