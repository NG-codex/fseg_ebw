import type { JeuReglesVue } from '@fseg/contrats';
import type { Tone } from '../../components/StatusBadge';

/** Label of a version: "v2026.3" (first year of the academic year, number of the version in the year). */
export const libelleVersion = (anneeLibelle: string, numero: number) => `v${anneeLibelle.slice(0, 4)}.${numero}`;

/** Badge colour of each status of a rule-set version. */
export const TONS_STATUT: Record<JeuReglesVue['statut'], Tone> = {
  BROUILLON: 'warning',
  EN_ATTENTE: 'info',
  EN_VIGUEUR: 'success',
  FIGEE: 'success',
  REMPLACEE: 'neutral',
};
