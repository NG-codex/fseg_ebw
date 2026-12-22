import type { CoherenceEpreuve, CopieDetaillee, Epreuve } from '@fseg/contrats';

/** Flags of a copy header (RG-39): saved, but to be checked. */
export type SignalementEnTete = 'NON_AUTORISE' | 'MATRICULE_INCONNU' | 'HORS_PLAGE';

/** Number of answer books of a range: 0401–0542 → 142 (criterion 5). */
export function effectifPlage(debut: string, fin: string): number | null {
  if (!/^\d{4}$/.test(debut) || !/^\d{4}$/.test(fin)) return null;
  const n = Number(fin) - Number(debut) + 1;
  return n > 0 ? n : null;
}

/**
 * True if the number typed is outside every range of the épreuve (RG-39: recorded, but flagged). A number that is
 * not purely numeric, or an épreuve without range, is never flagged here: the server decides.
 */
export function horsPlages(numero: string, intervalles: Epreuve['intervalles']): boolean {
  if (intervalles.length === 0 || !/^\d+$/.test(numero)) return false;
  const n = Number(numero);
  return !intervalles.some((p) => n >= Number(p.debut) && n <= Number(p.fin));
}

/** Same number, ignoring surrounding spaces ("0457" = " 0457 "). */
export const memeNumero = (a: string, b: string) => a.trim().toUpperCase() === b.trim().toUpperCase();

/** Flags of a header, from the copy served to the control right or from the answer to the entry. */
export const signalementsCopie = (
  c: Pick<CopieDetaillee, 'composeSansAutorisation' | 'rattachement' | 'horsIntervalle'>,
): SignalementEnTete[] => [
  ...(c.composeSansAutorisation ? (['NON_AUTORISE'] as const) : []),
  ...(c.rattachement === 'MATRICULE_INCONNU' ? (['MATRICULE_INCONNU'] as const) : []),
  ...(c.horsIntervalle ? (['HORS_PLAGE'] as const) : []),
];

/**
 * Counters of the anomaly panel: expected students without a linked header, copies without authorisation, unlinked
 * headers. The first one comes from the coherence of the épreuve when it is known (RG-58: the expected students are
 * those of the attendance sheet, the admitted ones in a resit session); otherwise it is derived from the counters of
 * the épreuve (registered minus linked headers).
 */
export function anomaliesEpreuve(epreuve: Epreuve, coherence?: CoherenceEpreuve) {
  const { copies, nonRattachees, sansAutorisation } = epreuve.compteurs;
  return {
    sansEnTete: coherence
      ? coherence.identification.candidats
      : Math.max(0, epreuve.inscrits - (copies - nonRattachees)),
    sansAutorisation,
    nonRattaches: nonRattachees,
  };
}
