import type { EtablissementVersion } from '@fseg/contrats';
import type { Tone } from '../../components/StatusBadge';
import { formatDate } from '../../i18n/formats';

/** Status shown: the backend status, « in force » for the version in force, « replaced » for an older validated one. */
export type StatutAffiche = EtablissementVersion['statut'] | 'EN_VIGUEUR' | 'REMPLACEE';

export const TONS_STATUT: Record<StatutAffiche, Tone> = {
  BROUILLON: 'neutral',
  SOUMISE: 'warning',
  VALIDEE: 'info',
  EN_VIGUEUR: 'success',
  REMPLACEE: 'neutral',
};

/** Effective date (ISO date-time, or "YYYY-MM-DD") → DD/MM/YYYY. */
export const dateEffet = (iso: string) => formatDate(iso.length > 10 ? iso : `${iso}T00:00:00`);

/** Status of a version for the screen (a validated version waits for its effective date, then is in force). */
export function statutAffiche(v: EtablissementVersion, enVigueur: EtablissementVersion | undefined): StatutAffiche {
  if (v.enVigueur) return 'EN_VIGUEUR';
  if (v.statut !== 'VALIDEE') return v.statut;
  return enVigueur && v.numero < enVigueur.numero ? 'REMPLACEE' : 'VALIDEE';
}
