import { Button, Paper, Stack, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Icon } from './Icon';

/** Unknown address. */
export function NotFoundPage() {
  const { t } = useTranslation();
  return (
    <Paper p={40}>
      <Stack align="center" gap="sm">
        <Icon name="search_off" size={40} color="var(--fseg-ink-secondary)" />
        <Text className="fseg-titre" fz={24} lh="30px" c="var(--fseg-primary)">
          {t('commun.introuvable.titre')}
        </Text>
        <Text size="lg" c="dimmed">
          {t('commun.introuvable.texte')}
        </Text>
        <Button component={Link} to="/" variant="default">
          {t('commun.introuvable.retourAccueil')}
        </Button>
      </Stack>
    </Paper>
  );
}
