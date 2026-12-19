import { Button, Group, Text } from '@mantine/core';
import { QueryClientContext } from '@tanstack/react-query';
import { useContext, useId, useState, type FormEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ModalError } from './ModalError';
import { ModalFrame, type ModalSize } from './ModalFrame';
import { useSaisieEnCours } from './saisieEnCours';
import { useErreurChamp, type CorrespondanceChamps, type FormulaireCible } from './useErreurChamp';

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
  /**
   * Version conflict (rule 7): reloads the element. Without it, "Reload" refreshes the data of every screen and
   * closes the modal, so that the element is reopened at its current version (the old one is never sent again).
   */
  onReload?: () => void;
  /** Mantine form of the modal (`useForm`): a server error naming a field (`champ`) is shown under that field. */
  form?: FormulaireCible;
  /** Server field name → form field name, when they differ (a "parametres." prefix is dropped by itself). */
  champs?: CorrespondanceChamps;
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
  form,
  champs,
  header,
  children,
}: Props) {
  const { t } = useTranslation();
  const formId = useId();
  const queryClient = useContext(QueryClientContext);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  // Error dismissed by the default "Reload": not shown again if the parent keeps it when the modal is reopened.
  const [ecartee, setEcartee] = useState<unknown>(null);
  const erreur = error === ecartee ? null : error;
  const { rattache } = useErreurChamp(form, erreur, champs);
  useSaisieEnCours(opened && dirty);
  const requestClose = () => (dirty ? setConfirmDiscard(true) : onClose());
  const reloadByDefault = () => {
    setEcartee(error);
    void queryClient?.invalidateQueries();
    onClose();
  };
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
        <ModalError error={erreur} onReload={onReload ?? reloadByDefault} champRattache={rattache} />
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
