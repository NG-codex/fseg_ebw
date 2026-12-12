import type { Formation } from '@fseg/contrats';

/** Short name of a formation: "L1 SEG", "L3 CCA" (level and speciality, otherwise the filiere). */
export function formationLabel(f: Formation) {
  return `${f.niveau.code} ${f.specialite?.code ?? f.filiere.code}`;
}
