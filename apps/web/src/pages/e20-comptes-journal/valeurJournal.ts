import type { TFunction } from 'i18next';
import { formatDate, formatDateTime } from '../../i18n/formats';

const ISO_DATE_HEURE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function texte(v: unknown, t: TFunction): string {
  if (v === null || v === undefined || v === '') return '—';
  if (typeof v === 'boolean') return t(v ? 'commun.oui' : 'commun.non');
  if (typeof v === 'string') {
    if (ISO_DATE.test(v)) return formatDate(`${v}T00:00:00`);
    if (ISO_DATE_HEURE.test(v)) return formatDateTime(v);
    return v;
  }
  if (typeof v === 'number') return String(v);
  if (Array.isArray(v)) return v.map((x) => texte(x, t)).join(', ');
  return Object.entries(v as Record<string, unknown>)
    .map(([k, x]) => `${k} : ${texte(x, t)}`)
    .join(' · ');
}

/**
 * Old or new value of a journal line (JSON stored as is): a single value is shown as is, an object as
 * "field: value" pairs. Read only: nothing here changes the journal (criterion 4).
 */
export function valeurJournal(v: unknown, t: TFunction): string {
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    const entrees = Object.values(v as Record<string, unknown>);
    if (entrees.length === 1) return texte(entrees[0], t);
  }
  return texte(v, t);
}

/** Action code of the journal ("NOTE_EXAMEN_CORRIGEE") → label of the catalogue, otherwise the code made readable. */
export function libelleAction(code: string, t: TFunction): string {
  const lisible = code.charAt(0) + code.slice(1).toLowerCase().replaceAll('_', ' ');
  return t(`e20.journal.actions.${code}`, { defaultValue: lisible });
}

/** Colour of an action badge, from the end of its code (cancellation, deletion, blocking in red…). */
export function tonAction(code: string): 'danger' | 'warning' | 'success' | 'neutral' {
  if (/(ANNULE|SUPPRIME|BLOQUE|DESACTIVE|REJETE|ECHOUEE)$/.test(code)) return 'danger';
  if (/(CORRIGE|CORRIGEE|MODIFIE|MODIFIEE|REINITIALISE)$/.test(code)) return 'warning';
  if (/(VALIDE|VALIDEE|ATTRIBUE|LEVE|PUBLIEE|CREE|ACTIVE|RATTACHE)$/.test(code)) return 'success';
  return 'neutral';
}
