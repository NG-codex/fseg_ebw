import type { Formation } from '@fseg/contrats';

/** Formations sorted as in the tree: cycle, level order, then filière and speciality codes. */
export function ordonnerFormations(formations: Formation[]): Formation[] {
  return [...formations].sort(
    (a, b) =>
      a.cycle.code.localeCompare(b.cycle.code) ||
      a.niveau.ordre - b.niveau.ordre ||
      a.filiere.code.localeCompare(b.filiere.code) ||
      (a.specialite?.code ?? '').localeCompare(b.specialite?.code ?? ''),
  );
}
