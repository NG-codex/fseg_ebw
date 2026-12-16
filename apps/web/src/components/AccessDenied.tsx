import { Paper, Stack, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { Icon } from './Icon';

/** Access denied to a screen (mockup V40), shown by the route guard; the server is authoritative (invariant 4). */
export function AccessDenied() {
  const { t } = useTranslation();
  return (
    <Paper p={40} role="alert">
      <Stack align="center" gap="sm">
        <Icon name="lock" size={40} color="var(--fseg-danger)" />
        <Text className="fseg-titre" fz={24} lh="30px" c="var(--fseg-on-danger-bg)">
          {t('commun.accesRefuse.titre')}
        </Text>
        <Text size="lg" c="dimmed" ta="center" maw={520}>
          {t('commun.accesRefuse.texte')}
        </Text>
      </Stack>
    </Paper>
  );
}
