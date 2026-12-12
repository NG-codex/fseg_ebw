import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { useDroits } from '../../droits/useDroits';
import { OngletsPage } from './OngletsPage';

/** Views of É-03: maquettes of the year (V07) and academic years (V06, F-01). */
export function OngletsE03() {
  const { t } = useTranslation();
  const { can } = useDroits();
  const [params] = useSearchParams();
  const annees = params.get('vue') === 'annees';
  return (
    <OngletsPage
      ariaLabel={t('e03.onglets.libelle')}
      onglets={[
        {
          label: t('e03.onglets.maquettes'),
          to: '/parametrage/maquette',
          active: !annees,
          visible: can('F-03') || can('F-02'),
        },
        {
          label: t('e03.onglets.annees'),
          to: '/parametrage/maquette?vue=annees',
          active: annees,
          visible: can('F-01'),
        },
      ]}
    />
  );
}
