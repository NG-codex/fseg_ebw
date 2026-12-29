import type { ResultatsMatiere, ResultatsUe } from '@fseg/contrats';

type Statistique = ResultatsMatiere['statistiques'][number];

/**
 * Head counts of the « Semestre » tab (test report 6.34-a): the engine serves them per matière and per UE only, so
 * they are counted here from the semester results it produced, as the server counts the others: enrolled = every
 * line, present = a semester result that is not « absent », validated = a validated semester, success rate =
 * validated out of enrolled (two decimals). Nothing is recomputed: only the statuses served are counted.
 */
export function statistiquesSemestre(lignes: ResultatsUe['lignes'] | undefined): Statistique | undefined {
  if (!lignes || lignes.length === 0) return undefined;
  const statuts = lignes.map((l) => l.semestre?.statut ?? null);
  const inscrits = lignes.length;
  const valides = statuts.filter((s) => s === 'VALIDE').length;
  return {
    referenceId: 'SEMESTRE',
    inscrits,
    presents: statuts.filter((s) => s !== null && s !== 'ABSENT').length,
    valides,
    tauxReussite: ((valides * 100) / inscrits).toFixed(2),
    tranches: [],
  };
}
