import { Stack, Text } from '@mantine/core';
import type { ReactNode } from 'react';
import { Icon } from './Icon';

type Props = { icon?: string; title: ReactNode; text?: ReactNode; action?: ReactNode };

/** Empty list: an explanation and, when possible, the action that fills it (common frame, rule 6; V40). */
export function EmptyState({ icon = 'inbox', title, text, action }: Props) {
  return (
    <Stack align="center" gap={6} py="xl" px="md">
      <Icon name={icon} size={32} color="var(--fseg-ink-secondary)" />
      <Text fw={600} size="md">
        {title}
      </Text>
      {text && (
        <Text size="sm" c="dimmed" ta="center" maw={520}>
          {text}
        </Text>
      )}
      {action}
    </Stack>
  );
}
