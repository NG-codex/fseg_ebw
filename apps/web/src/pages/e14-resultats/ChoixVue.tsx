import { SegmentedControl } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import type { FiltresResultats } from './useFiltresResultats';

/** View of É-14 (by matière, by UE, semester), on the right of the title of the list; only with F-30. */
export function ChoixVue({ filtres }: { filtres: FiltresResultats }) {
  const { t } = useTranslation();
  const { vues, vue } = filtres;
  if (vues.length < 2) return null;
  return (
    <SegmentedControl
      aria-label={t('e14.filtres.vue')}
      value={vue}
      onChange={(v) => filtres.choisirVue(v as typeof vue)}
      data={vues.map((v) => ({ value: v, label: t(`e14.vues.${v}`) }))}
    />
  );
}
