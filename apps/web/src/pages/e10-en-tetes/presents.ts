import type { Epreuve } from '@fseg/contrats';

/**
 * Number of students present and gap with the copies (RG-56): `compteurs.ecart` = copies not cancelled − present,
 * null while the number is not entered. Older answers without these counters fall back on `presents`.
 */
export function presentsEpreuve(e: Epreuve) {
  const presents = e.compteurs.presents ?? e.presents?.nombre ?? null;
  const ecart = e.compteurs.ecart ?? (presents === null ? null : e.compteurs.copies - presents);
  return { presents, copies: e.compteurs.copies, ecart };
}

/** Why the header entry cannot be finished on account of the attendance (blocking gap, no motif), or null. */
export function blocagePresents(e: Epreuve): 'nonSaisis' | 'ecart' | null {
  const { presents, ecart } = presentsEpreuve(e);
  if (presents === null) return 'nonSaisis';
  return ecart !== 0 ? 'ecart' : null;
}
