import { JeuReglesSchema } from '@fseg/contrats';

const champs = JeuReglesSchema.shape;

/**
 * Known values of the coded parameters, offered by the lists of É-04: read from the rule-set schema of @fseg/contrats
 * (docs/regles-de-gestion.md § 1), never written here. The current value of a version is always offered too.
 */
export const valeursJeuRegles = {
  arrondiMode: [champs.arrondi.shape.mode.value],
  ponderationUe: champs.ponderationUe.options,
  validation: [champs.validation.value],
  absenceExamen: [champs.absenceExamen.value],
  classementOrdre: champs.classement.shape.ordre.options,
  exAequo: [champs.classement.shape.exAequo.value],
} as const;
