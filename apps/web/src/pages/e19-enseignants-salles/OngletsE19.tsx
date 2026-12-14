import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';
import { useDroits } from '../../droits/useDroits';
import { OngletsPage } from '../e03-maquette/OngletsPage';

/**
 * Views of É-19: teachers and assignments to matières (each shown with a right on its function). The rooms view of the
 * fiche waits for the backend (no `/salles` route yet).
 */
export function OngletsE19() {
  const { t } = useTranslation();
  const { can } = useDroits();
  const { pathname } = useLocation();
  return (
    <OngletsPage
      ariaLabel={t('e19.onglets.libelle')}
      onglets={[
        {
          label: t('e19.onglets.enseignants'),
          to: '/referentiels/enseignants',
          active: pathname === '/referentiels/enseignants',
          visible: can('F-49'),
        },
        {
          label: t('e19.onglets.affectations'),
          to: '/referentiels/enseignants/affectations',
          active: pathname.endsWith('/affectations'),
          visible: can('F-67'),
        },
      ]}
    />
  );
}
