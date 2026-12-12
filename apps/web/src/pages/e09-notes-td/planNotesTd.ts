import type { LigneNoteTd, SaisieNoteTd } from '@fseg/contrats';
import { normalizeNote } from '../../components/noteValidation';
import { formatNote } from '../../i18n/formats';
import { sameMark } from '../e11-notes-examen/saisieNotes';

export type ModeTd = 'PRESENCE_ET_CC' | 'CC_SEUL';

/** What a changed row of the TD grid becomes. */
export type PlanNoteTd =
  /** Nothing to save (values unchanged, or nothing typed). */
  | { type: 'inchange' }
  /**
   * Body of `PUT /matieres/{id}/notes-td/{inscriptionId}` (changed cells only, null = erased). Changing a value
   * already saved is a correction that needs a motif.
   */
  | { type: 'enregistrer'; body: Omit<SaisieNoteTd, 'motif'>; correction: boolean };

/** Saved value shown in a TD cell: "7,00" / "7.00" (mockup V27). */
export const valeurCellule = (value: string | null | undefined) => formatNote(value);

/** Typed value for the API: empty = erased (null); a value left as saved is sent as saved. */
const versApi = (tape: string, enregistre: string | null) =>
  tape === '' ? null : enregistre !== null && sameMark(tape, enregistre) ? enregistre : normalizeNote(tape);

/**
 * Turns the values typed on a TD row (`presence`, `cc`) into the cells to save: the server saves a row cell by cell
 * and gives the total /20 once both marks are there (RG-01: presence + CC; CC_SEUL: the continuous assessment /20).
 */
export function planifierNoteTd(ligne: LigneNoteTd, values: Record<string, string>, mode: ModeTd): PlanNoteTd {
  const body: Omit<SaisieNoteTd, 'motif'> = { version: ligne.version };
  let correction = false;
  const champ = (cle: 'presence' | 'cc', enregistre: string | null) => {
    const tape = values[cle]?.trim();
    if (tape === undefined) return undefined;
    if (tape === '' ? enregistre === null : enregistre !== null && sameMark(tape, enregistre)) return undefined;
    if (enregistre !== null) correction = true;
    return versApi(tape, enregistre);
  };
  const cc = champ('cc', ligne.controleContinu);
  if (cc !== undefined) body.controleContinu = cc;
  if (mode !== 'CC_SEUL') {
    const presence = champ('presence', ligne.presenceParticipation);
    if (presence !== undefined) body.presenceParticipation = presence;
  }
  if (body.controleContinu === undefined && body.presenceParticipation === undefined) return { type: 'inchange' };
  return { type: 'enregistrer', body, correction };
}

/** State of a row: validated, complete (total /20), partly entered or without mark. */
export function etatLigneTd(ligne: LigneNoteTd): 'validee' | 'enregistree' | 'enCours' | 'sansNote' {
  if (ligne.validee) return 'validee';
  if (ligne.total !== null) return 'enregistree';
  return ligne.presenceParticipation !== null || ligne.controleContinu !== null ? 'enCours' : 'sansNote';
}
