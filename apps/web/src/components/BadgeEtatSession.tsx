import type { EtatSession } from '@fseg/contrats';
import { useTranslation } from 'react-i18next';
import { StatusBadge, type Tone } from './StatusBadge';

const TONES: Record<EtatSession, Tone> = {
  OUVERTE: 'neutral',
  SAISIE: 'warning',
  CONTROLEE: 'info',
  ANONYMAT_LEVE: 'info',
  CALCULEE: 'info',
  PV_PROVISOIRE: 'warning',
  DELIBEREE: 'success',
  PUBLIEE: 'success',
  VERROUILLEE: 'primary',
};

/**
 * Session state as text and colour ("Saisie", "Publiée"); never colour alone. Also accepts the state as a plain
 * string (`SessionTableau.etat` of the dashboard): an unknown state shows its code in a neutral badge.
 */
export function BadgeEtatSession({ etat }: { etat: EtatSession | (string & {}) }) {
  const { t } = useTranslation();
  const tone = (TONES as Record<string, Tone | undefined>)[etat] ?? 'neutral';
  return <StatusBadge tone={tone}>{t(`etatsSession.${etat}`, { defaultValue: etat })}</StatusBadge>;
}
