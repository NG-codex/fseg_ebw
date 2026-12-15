import { useTranslation } from 'react-i18next';
import { useLotsImport } from '../../api/imports';
import { formatNumber } from '../../i18n/formats';
import { PageHeader } from '../../layout/PageHeader';

/**
 * Header of the history of loadings (`/parametrage/fichier/historique`): the number of workbooks loaded in the
 * sentence under the title, from the query of the history list itself (one request).
 */
export function EnteteHistorique() {
  const { t } = useTranslation();
  const { data } = useLotsImport({ type: 'PARAMETRAGE' });
  return (
    <PageHeader
      title={t('e27.historique.titre')}
      subtitle={data && t('e27.historique.sousTitre', { count: data.length, n: formatNumber(data.length) })}
      breadcrumbs={[
        { label: t('menu.parametrage') },
        { label: t('e27.titre'), to: '/parametrage/fichier' },
        { label: t('e27.historique.titre') },
      ]}
    />
  );
}
