import { Button, Group, Text } from '@mantine/core';
import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ModalError } from './ModalError';
import { ModalFrame, type ModalSize } from './ModalFrame';

type Props = {
  opened: boolean;
  onClose: () => void;
  title: ReactNode;
  size?: ModalSize;
  /** True when fields were changed: closing asks "Discard the changes?". */
  dirty?: boolean;
  onSubmit: () => void;
  submitLabel?: string;
  submitting?: boolean;
  /** Server error shown at the top of the modal (duplicate, state, conflict); the input is kept. */
  error?: unknown;
  onReload?: () => void;
  /** Steps or tabs at the top (long forms, full screen). */
  header?: ReactNode;
  children: ReactNode;
};

/**
 * Creation or edit modal (rule 9): form, errors under each field, footer with "Cancel" left of the green
 * main button. Asks for confirmation before discarding changed input.
 */
export function FenetreFormulaire({
  opened,
  onClose,
  title,
  size = 'md',
  dirty = false,
  onSubmit,
  submitLabel,
  submitting = false,
  error,
  onReload,
  header,
  children,
}: Props) {
  const { t } = useTranslation();
  const formId = useId();
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const requestClose = () => (dirty ? setConfirmDiscard(true) : onClose());
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit();
  };

  return (
    <>
      <ModalFrame
        opened={opened}
        onClose={requestClose}
        title={title}
        size={size}
        footer={
          <>
            <Button variant="default" onClick={requestClose} disabled={submitting}>
              {t('commun.actions.annuler')}
            </Button>
            <Button type="submit" form={formId} loading={submitting}>
              {submitLabel ?? t('commun.actions.enregistrer')}
            </Button>
          </>
        }
      >
        {header}
        <ModalError error={error} onReload={onReload} />
        <form id={formId} onSubmit={submit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {children}
        </form>
      </ModalFrame>
      <ModalFrame
        opened={confirmDiscard}
        onClose={() => setConfirmDiscard(false)}
        title={t('commun.abandon.titre')}
        size="sm"
        footer={
          <Group gap="sm">
            <Button variant="default" onClick={() => setConfirmDiscard(false)}>
              {t('commun.abandon.continuer')}
            </Button>
            <Button
              color="brick"
              onClick={() => {
                setConfirmDiscard(false);
                onClose();
              }}
            >
              {t('commun.abandon.abandonner')}
            </Button>
          </Group>
        }
      >
        <Text size="sm">{t('commun.abandon.texte')}</Text>
      </ModalFrame>
    </>
  );
}
