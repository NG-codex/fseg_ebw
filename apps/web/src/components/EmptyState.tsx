import { Stack, Text } from '@mantine/core';
import type { ReactNode } from 'react';
import { Icon } from './Icon';

type Props = { icon?: string; title: ReactNode; text?: ReactNode; action?: ReactNode };

/** Empty list (v3): the icon in a pale disc, what it means and, when possible, the action that fills it (rule 6). */
export function EmptyState({ icon = 'inbox', title, text, action }: Props) {
  return (
    <Stack align="center" gap={8} py={36} px="md">
      <span
        aria-hidden="true"
        style={{
          display: 'grid',
          placeItems: 'center',
          width: 56,
          height: 56,
          borderRadius: '50%',
          background: 'var(--fseg-primary-container)',
        }}
      >
        <Icon name={icon} size={28} color="var(--fseg-primary)" />
      </span>
      <Text fw={700} size="lg" ta="center">
        {title}
      </Text>
      {text && (
        <Text size="md" c="dimmed" ta="center" maw={520}>
          {text}
        </Text>
      )}
      {action}
    </Stack>
  );
}
