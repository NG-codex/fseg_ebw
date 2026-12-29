/**
 * Start date offered for an assignment: today when it falls within the academic year, otherwise its first day, so
 * that the default value is accepted for a year not begun yet (test report 10.7-a).
 */
export function dateDebutParDefaut(
  aujourdhui: string,
  annee?: { dateDebut?: string; dateFin?: string } | null,
): string {
  if (!annee?.dateDebut || !annee.dateFin) return aujourdhui;
  const debut = annee.dateDebut.slice(0, 10);
  const fin = annee.dateFin.slice(0, 10);
  return aujourdhui < debut || aujourdhui > fin ? debut : aujourdhui;
}
