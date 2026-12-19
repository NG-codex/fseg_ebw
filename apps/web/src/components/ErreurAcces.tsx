import { Stack, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '../api/client';
import { Banner } from './Banner';
import { Icon } from './Icon';

type Props = {
  /** Refusal of the server (403): its message, already translated, is shown first. */
  error?: unknown;
  /** Banner for a card or a modal; otherwise a centred block for a page or a list. */
  compact?: boolean;
};

/**
 * Access refused by the server (category `autorisation`): the server message, then what it means without jargon and
 * whom to ask (the application administrator). The server stays authoritative (invariant 4): nothing is hidden here
 * that the server would allow.
 */
export function ErreurAcces({ error, compact = false }: Props) {
  const { t } = useTranslation();
  const message = error ? errorMessage(error) : null;
  if (compact)
    return (
      <Banner tone="danger" icon="lock" title={t('commun.erreurAcces.titre')}>
        {message && <div>{message}</div>}
        <div>{t('commun.erreurAcces.explication')}</div>
      </Banner>
    );
  return (
    <Stack role="alert" align="center" gap={8} py={36} px="md">
      <span
        aria-hidden="true"
        style={{
          display: 'grid',
          placeItems: 'center',
          width: 56,
          height: 56,
          borderRadius: '50%',
          background: 'var(--fseg-danger-bg)',
        }}
      >
        <Icon name="lock" size={28} color="var(--fseg-danger)" />
      </span>
      <Text className="fseg-titre" fz={20} lh="26px" c="var(--fseg-on-danger-bg)" ta="center">
        {t('commun.erreurAcces.titre')}
      </Text>
      {message && (
        <Text size="md" ta="center" maw={560}>
          {message}
        </Text>
      )}
      <Text size="sm" c="dimmed" ta="center" maw={560}>
        {t('commun.erreurAcces.explication')}
      </Text>
    </Stack>
  );
}
