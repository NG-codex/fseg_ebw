import { Group, Loader, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';

/** Loading indicator (mockup V40). */
export function Loading() {
  const { t } = useTranslation();
  return (
    <Group gap="sm" p="md" role="status" aria-live="polite">
      <Loader size="sm" />
      <Text size="sm" c="dimmed">
        {t('commun.etats.chargement')}
      </Text>
    </Group>
  );
}
