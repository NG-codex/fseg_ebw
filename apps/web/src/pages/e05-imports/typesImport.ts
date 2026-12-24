import type { TypeImportDisponible } from '@fseg/contrats';

/**
 * Import types of the wizard and the E right that runs each one (É-05). PARAMETRAGE is uploaded from É-27; the
 * MAQUETTE type of the spec is not served by the server yet.
 */
export const TYPES_IMPORT: readonly { type: TypeImportDisponible; fonction: string }[] = [
  { type: 'ETUDIANTS', fonction: 'F-07' },
  { type: 'NOTES_TD', fonction: 'F-17' },
  { type: 'ACQUIS_HISTORIQUES', fonction: 'F-59' },
  { type: 'ARRIERES', fonction: 'F-07' },
];

/** Types listed in the history (the account sees those it may read, É-27 batches included). */
export const TYPES_HISTORIQUE: readonly TypeImportDisponible[] = [
  'ETUDIANTS',
  'NOTES_TD',
  'ACQUIS_HISTORIQUES',
  'ARRIERES',
  'PARAMETRAGE',
];

/** Aliases accepted in `?type=` besides the canonical values (links of other screens, SYGETU migration). */
const ALIASES: Record<string, TypeImportDisponible> = {
  etudiants: 'ETUDIANTS',
  reprise: 'ETUDIANTS',
  'reprise-sygetu': 'ETUDIANTS',
  sygetu: 'ETUDIANTS',
  'notes-td': 'NOTES_TD',
  notes_td: 'NOTES_TD',
  td: 'NOTES_TD',
  acquis: 'ACQUIS_HISTORIQUES',
  'acquis-historiques': 'ACQUIS_HISTORIQUES',
  dettes: 'ACQUIS_HISTORIQUES',
};

/** Type read from the address: canonical value or alias; null when absent or unknown. */
export function typeDepuisUrl(value: string | null): TypeImportDisponible | null {
  if (!value) return null;
  const canonical = TYPES_HISTORIQUE.find((t) => t === value.toUpperCase());
  return canonical ?? ALIASES[value.toLowerCase()] ?? null;
}

/** Screen showing the data once imported ("See the students"). */
export const ECRAN_APRES_IMPORT: Record<TypeImportDisponible, string> = {
  ETUDIANTS: '/etudiants',
  NOTES_TD: '/evaluations/td',
  ACQUIS_HISTORIQUES: '/parcours',
  ARRIERES: '/inscriptions',
  PARAMETRAGE: '/parametrage/fichier',
};
