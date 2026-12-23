import type { Session } from '@fseg/contrats';
import type { Raison } from './sessionRules';

/**
 * Provisional report (F-33 E): a resit once calculated (RG-10). A normal session is published right after the
 * calculation; the server re-checks the state and the rule set (`deliberation.sessions`).
 */
export function raisonPvProvisoire(session: Pick<Session, 'type' | 'etat' | 'actionsPermises'> | undefined): Raison {
  if (!session) return { cle: 'e13.raisons.aVenir' };
  if (session.type === 'NORMALE') return { cle: 'e13.raisons.normaleSansDeliberation' };
  if (session.actionsPermises.includes('EDITER_PV_PROVISOIRE')) return null;
  return { cle: 'e13.raisons.etatRequis', params: { requis: 'CALCULEE', actuel: session.etat } };
}
