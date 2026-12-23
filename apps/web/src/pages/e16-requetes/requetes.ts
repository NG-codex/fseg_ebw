import type { Requete, StatutRequete } from '@fseg/contrats';
import type { Tone } from '../../components/StatusBadge';

/** Statuses of a request, in the order of the filter. */
export const STATUTS: readonly StatutRequete[] = ['RECUE', 'EN_COURS', 'FONDEE', 'NON_FONDEE'];

export const TONS_STATUT: Record<StatutRequete, Tone> = {
  RECUE: 'warning',
  EN_COURS: 'info',
  FONDEE: 'success',
  NON_FONDEE: 'danger',
};

export const estStatut = (v: string | null): v is StatutRequete => STATUTS.includes(v as StatutRequete);

/** A request still waiting for its decision (F-38 V); a handled request is never handled again. */
export const aTraiter = (r: Pick<Requete, 'statut'>) => r.statut === 'RECUE' || r.statut === 'EN_COURS';

const JOUR = 86_400_000;

/**
 * Days left before the deadline of the requests of the session (served by the API: date of the session, otherwise
 * publication + `delaiRequetesJours`). `null`: no deadline set yet; a negative number: the deadline has passed.
 */
export function joursRestants(dateLimite: string | null, maintenant = Date.now()): number | null {
  if (!dateLimite) return null;
  const limite = new Date(dateLimite).getTime();
  if (Number.isNaN(limite)) return null;
  return Math.ceil((limite - maintenant) / JOUR);
}
