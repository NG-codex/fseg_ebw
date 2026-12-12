import type { CopieAnonyme, SaisieNote } from '@fseg/contrats';
import { normalizeNote } from '../../components/noteValidation';
import { formatSaisie, sameMark, toCents } from './saisieNotes';

/** Presence of a copy in the grid: the API carries `absent`, the grid a select Present / Absent. */
export type Presence = 'PRESENT' | 'ABSENT';

/** Presence shown for a saved copy (a copy without mark is shown present). */
export const presenceCopie = (copie: CopieAnonyme): Presence => (copie.absent ? 'ABSENT' : 'PRESENT');

/** True if the copy has a saved mark or is marked absent (version 0: nothing saved yet). */
export const estNotee = (copie: CopieAnonyme) => copie.version > 0;

/** What a changed row of the grid becomes: the body of `PUT /copies/{id}/note`, and whether it is a correction. */
export type PlanNote = {
  copie: CopieAnonyme;
  body: Omit<SaisieNote, 'motif'>;
  /** The copy already has a mark: new version with a motif (invariant 1). */
  correction: boolean;
};

/**
 * Turns the values typed on a row (`note`, `presence`) into the mark to save, or null when there is nothing to
 * save (mark not typed yet, value unchanged). An absent copy carries no mark (RG-06: absent is never 0).
 */
export function planifierNote(copie: CopieAnonyme, values: Record<string, string>): PlanNote | null {
  const presence = (values.presence ?? presenceCopie(copie)) as Presence;
  const absent = presence === 'ABSENT';
  const texte = values.note ?? formatSaisie(copie.note);
  if (!absent && texte.trim() === '') return null;
  const note = absent ? null : normalizeNote(texte);
  const unchanged =
    estNotee(copie) &&
    copie.absent === absent &&
    (note === null ? copie.note === null : copie.note !== null && sameMark(copie.note, note));
  if (unchanged) return null;
  return { copie, body: { absent, note, version: copie.version }, correction: estNotee(copie) };
}

/** Double entry (É-11, option checked by default): marks below 10 or from 18 on are typed twice. */
export function confirmationRequise(note: string): boolean {
  const cents = toCents(note);
  return cents !== null && (cents < 1000 || cents >= 1800);
}
