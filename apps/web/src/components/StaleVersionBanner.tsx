import { Button } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { Banner } from './Banner';

/** Version conflict (409 VERSION_PERIMEE, rule 7): message and a "Reload" button. */
export function StaleVersionBanner({ onReload }: { onReload: () => void }) {
  const { t } = useTranslation();
  return (
    <Banner
      tone="warning"
      action={
        <Button size="xs" variant="default" onClick={onReload}>
          {t('commun.actions.recharger')}
        </Button>
      }
    >
      {t('commun.versionPerimee.message')}
    </Banner>
  );
}
