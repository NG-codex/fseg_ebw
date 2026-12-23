import { ActionIcon, Button, Indicator, Popover, Stack, Text, UnstyledButton } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useMarquerLu, useMesNotifications } from '../api/notifications';
import { Icon } from '../components/Icon';

/** Bell of the header: unread count and the list of notifications of the circuit (DA-66). */
export function Cloche() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { data } = useMesNotifications();
  const marquer = useMarquerLu();
  const nonLues = data?.nonLues ?? 0;
  const liste = data?.notifications ?? [];
  return (
    <Popover width={360} position="bottom-end" shadow="md">
      <Popover.Target>
        <Indicator label={nonLues} size={16} disabled={nonLues === 0} offset={4}>
          <ActionIcon variant="subtle" size="lg" aria-label={t('notifications.ouvrir', { nombre: nonLues })}>
            <Icon name="notifications" size={22} />
          </ActionIcon>
        </Indicator>
      </Popover.Target>
      <Popover.Dropdown>
        <Stack gap="xs">
          <Text fw={600}>{t('notifications.titre')}</Text>
          {liste.length === 0 && <Text c="dimmed">{t('notifications.aucune')}</Text>}
          {liste.map((n) => (
            <UnstyledButton
              key={n.id}
              onClick={() => {
                if (!n.lu) marquer.mutate(n.id);
                if (n.lien) navigate(n.lien);
              }}
            >
              <Text size="sm" fw={n.lu ? 400 : 600}>
                {t(n.cle, n.params)}
              </Text>
              <Text size="xs" c="dimmed">
                {new Date(n.creeLe).toLocaleString(i18n.language === 'en' ? 'en-GB' : 'fr-FR')}
              </Text>
            </UnstyledButton>
          ))}
          {nonLues > 0 && (
            <Button variant="light" size="xs" onClick={() => marquer.mutate(null)}>
              {t('notifications.toutLu')}
            </Button>
          )}
        </Stack>
      </Popover.Dropdown>
    </Popover>
  );
}
