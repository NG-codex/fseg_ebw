import type { Formation } from '@fseg/contrats';
import { localized } from '../../i18n/formats';

/** Long name of a formation: "Licence 3 – Analyse économique et décentralisation (AED)". */
export function nomFormation(f: Formation): string {
  const branche = f.specialite ?? f.filiere;
  return `${localized(f.niveau.libelle, f.niveau.libelleEn)} – ${localized(branche.libelle, branche.libelleEn)} (${branche.code})`;
}
