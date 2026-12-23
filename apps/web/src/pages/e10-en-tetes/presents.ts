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

/**
 * Why the header entry cannot be finished on account of the attendance, or null. Since 23/12/2026 (RG-56, RG-59)
 * only a missing number blocks: a gap with the copies is a warning.
 */
export function blocagePresents(e: Epreuve): 'nonSaisis' | null {
  return presentsEpreuve(e).presents === null ? 'nonSaisis' : null;
}
