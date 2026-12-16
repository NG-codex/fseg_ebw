import { Group, Loader, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';

/** Loading indicator (v3): a small gold ring and its text. */
export function Loading() {
  const { t } = useTranslation();
  return (
    <Group gap="sm" p="md" role="status" aria-live="polite">
      <Loader size="sm" color="gold.5" />
      <Text size="md" c="dimmed">
        {t('commun.etats.chargement')}
      </Text>
    </Group>
  );
}
