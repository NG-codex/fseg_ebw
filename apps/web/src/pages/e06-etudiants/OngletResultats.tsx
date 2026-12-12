import { useTranslation } from 'react-i18next';
import { EmptyState } from '../../components/EmptyState';
import { PanneauOnglet } from './PanneauOnglet';

/**
 * Marks and results tab (F-60): the results come from the calculation engine (invariant 6) with the exam
 * session (increment 2); until then the server sends an empty list.
 */
export function OngletResultats() {
  const { t } = useTranslation();
  return (
    <PanneauOnglet titre={t('e06.resultats.titre')}>
      <EmptyState title={t('e06.resultats.vide')} text={t('e06.resultats.aVenir')} />
    </PanneauOnglet>
  );
}
