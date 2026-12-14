import { Button, Text } from '@mantine/core';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../components/Icon';
import { ModalError } from '../../components/ModalError';
import { ModalFrame } from '../../components/ModalFrame';

type Props = {
  opened: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  submitting: boolean;
  error: unknown;
  onConfirm: () => void;
};

/** Confirmation of a creation (resit session): effect announced, green main button (not an irreversible action). */
export function ConfirmationCreation({
  opened,
  onClose,
  title,
  children,
  confirmLabel,
  submitting,
  error,
  onConfirm,
}: Props) {
  const { t } = useTranslation();
  return (
    <ModalFrame
      opened={opened}
      onClose={onClose}
      size="md"
      title={title}
      footer={
        <>
          <Button variant="default" onClick={onClose} disabled={submitting}>
            {t('commun.actions.annuler')}
          </Button>
          <Button leftSection={<Icon name="add_circle" size={16} />} loading={submitting} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <ModalError error={error} />
      <Text size="sm">{children}</Text>
    </ModalFrame>
  );
}
