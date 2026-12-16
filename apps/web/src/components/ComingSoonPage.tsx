import { Paper, Stack, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { PageHeader } from '../layout/PageHeader';
import { Icon } from './Icon';

/** Screen not available yet: its route already exists and shows a "coming soon" page under its title. */
export function ComingSoonPage({ titleKey }: { titleKey: string }) {
  const { t } = useTranslation();
  return (
    <>
      <PageHeader title={t(titleKey)} breadcrumbs={[{ label: t(titleKey) }]} />
      <Paper p={40}>
        <Stack align="center" gap="sm">
          <Icon name="construction" size={40} color="var(--fseg-gold-accent)" />
          <Text className="fseg-titre" fz={24} lh="30px" c="var(--fseg-primary)">
            {t('commun.pageAVenir.titre')}
          </Text>
          <Text size="lg" c="dimmed">
            {t('commun.pageAVenir.texte')}
          </Text>
        </Stack>
      </Paper>
    </>
  );
}
