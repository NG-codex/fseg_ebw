import { Button } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { Banner } from './Banner';

/**
 * Version conflict (409 VERSION_PERIMEE, rule 7): message and a "Reload" button. `message`: the server's own text
 * (already translated), shown instead of the common one.
 */
export function StaleVersionBanner({ onReload, message }: { onReload: () => void; message?: string }) {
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
      {message ?? t('commun.versionPerimee.message')}
    </Banner>
  );
}
