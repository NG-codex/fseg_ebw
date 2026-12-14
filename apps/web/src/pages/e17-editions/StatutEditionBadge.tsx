import type { Edition } from '@fseg/contrats';
import { useTranslation } from 'react-i18next';
import { StatusBadge } from '../../components/StatusBadge';

/**
 * Status of an edition in « Mes dernières éditions » (mockup V35): in production while its file is not there yet;
 * then final, provisional or internal use.
 */
export function StatutEditionBadge({ edition }: { edition: Edition }) {
  const { t } = useTranslation();
  if (!edition.fichierDisponible) return <StatusBadge tone="info">{t('e17.statuts.enProduction')}</StatusBadge>;
  if (edition.statut === 'INTERNE') return <StatusBadge tone="info">{t('e17.statuts.interne')}</StatusBadge>;
  return edition.statut === 'DEFINITIVE' ? (
    <StatusBadge tone="success">{t('e17.statuts.definitive')}</StatusBadge>
  ) : (
    <StatusBadge tone="warning">{t('e17.statuts.provisoire')}</StatusBadge>
  );
}
