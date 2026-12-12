/**
 * Semester number shown by the official maquettes: counted over the cycle (Licence 3 → semesters 5 and 6), from the
 * level order and the semester of the year (`Ue.semestre`, 1 or 2).
 */
export function semestreAffiche(ordreNiveau: number, semestre: number): number {
  return (ordreNiveau - 1) * 2 + semestre;
}
