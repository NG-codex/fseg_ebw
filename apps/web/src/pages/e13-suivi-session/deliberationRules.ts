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

/**
 * Closing of the deliberation (F-34 E): a resit whose provisional report is issued (PV_PROVISOIRE → DELIBEREE). A normal
 * session has no deliberation (RG-10).
 */
export function raisonDeliberation(session: Pick<Session, 'type' | 'etat' | 'actionsPermises'> | undefined): Raison {
  if (!session) return { cle: 'e13.raisons.aVenir' };
  if (session.type === 'NORMALE') return { cle: 'e13.raisons.normaleSansDeliberation' };
  if (session.actionsPermises.includes('DELIBERER')) return null;
  return { cle: 'e13.raisons.etatRequis', params: { requis: 'PV_PROVISOIRE', actuel: session.etat } };
}
