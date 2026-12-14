import type { StatutMoratoire } from '../../api/inscriptions';
import type { Tone } from '../../components/StatusBadge';

/** Badge colour of a moratorium status (mockup V23): awaiting validation, active, settled, expired, cancelled, refused. */
export const TON_MORATOIRE: Record<StatutMoratoire, Tone> = {
  EN_ATTENTE: 'warning',
  ACTIF: 'success',
  REGULARISE: 'info',
  EXPIRE: 'warning',
  ANNULE: 'danger',
  REFUSE: 'neutral',
};
