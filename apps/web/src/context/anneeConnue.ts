import type { Annee } from '@fseg/contrats';

const CLE = 'fseg.anneeConnue';

/** Academic year last seen on this workstation: label, and its dates when the account could read them (F-01). */
export type AnneeConnue = { libelle: string; dateDebut?: string; dateFin?: string };

/**
 * Year shown on the sign-in screen (É-01). No public route gives it before signing in, so the screen shows the open
 * year of the last session on this workstation; on a workstation where nobody has signed in yet, it shows nothing.
 */
export function lireAnneeConnue(): AnneeConnue | null {
  try {
    const valeur: unknown = JSON.parse(localStorage.getItem(CLE) ?? 'null');
    if (valeur && typeof valeur === 'object' && typeof (valeur as AnneeConnue).libelle === 'string')
      return valeur as AnneeConnue;
  } catch {
    // Unreadable value: ignored, rewritten at the next sign-in.
  }
  return null;
}

/** Remembers the open year; the dates are kept when only the label is known again (account without F-01). */
export function retenirAnnee(annee: Pick<Annee, 'libelle'> & Partial<Pick<Annee, 'dateDebut' | 'dateFin'>>): void {
  const avant = lireAnneeConnue();
  const dates =
    annee.dateDebut && annee.dateFin
      ? { dateDebut: annee.dateDebut, dateFin: annee.dateFin }
      : avant?.libelle === annee.libelle
        ? { dateDebut: avant.dateDebut, dateFin: avant.dateFin }
        : {};
  try {
    localStorage.setItem(CLE, JSON.stringify({ libelle: annee.libelle, ...dates }));
  } catch {
    // Storage refused (private browsing): the sign-in screen simply shows no year.
  }
}
