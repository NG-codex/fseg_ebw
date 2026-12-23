import type { ButtonProps } from '@mantine/core';
import { useState, type ReactNode } from 'react';
import { ActionDesactivee } from '../../components/ActionDesactivee';
import { ConfirmationSensible } from '../../components/ConfirmationSensible';
import { Icon } from '../../components/Icon';
import { notifySuccess } from '../../components/notifications';

/** Write with a motif (the version read is added by the hook): a TanStack mutation seen through what is used here. */
export type MutationMotif = {
  mutate: (body: { motif: string }, options: { onSuccess: () => void }) => void;
  reset: () => void;
  isPending: boolean;
  error: unknown;
};

type Props = {
  libelle: string;
  icone: string;
  /** Translated reason why the action is disabled (state, missing request); null: enabled. */
  raison: string | null;
  variant?: ButtonProps['variant'];
  color?: ButtonProps['color'];
  className?: string;
  titre: string;
  /** Consequences said plainly in the confirmation (and, for the publication, the request and the preview). */
  consequences: ReactNode;
  boutonConfirmation: string;
  /** Word to type for an irreversible action (publication). */
  motConfirmation?: string;
  succes: string;
  mutation: MutationMotif;
};

/**
 * State action of a session with a motif (É-13): the button, disabled with its reason when the state or the request
 * does not allow it, then the sensitive confirmation (consequences, motif required, typed word if any) and the
 * success notice. The caller checks the right (no right: no button, invariant 11) and gives the mutation.
 */
export function BoutonTransition({
  libelle,
  icone,
  raison,
  variant = 'default',
  color,
  className,
  titre,
  consequences,
  boutonConfirmation,
  motConfirmation,
  succes,
  mutation,
}: Props) {
  const [ouvert, setOuvert] = useState(false);
  const confirmer = (motif: string) =>
    mutation.mutate(
      { motif },
      {
        onSuccess: () => {
          setOuvert(false);
          notifySuccess(succes);
        },
      },
    );

  return (
    <>
      <ActionDesactivee
        reason={raison}
        variant={variant}
        color={color}
        className={className}
        leftSection={<Icon name={icone} size={18} />}
        onClick={() => {
          mutation.reset();
          setOuvert(true);
        }}
      >
        {libelle}
      </ActionDesactivee>
      <ConfirmationSensible
        opened={ouvert}
        onClose={() => setOuvert(false)}
        title={titre}
        consequences={consequences}
        confirmLabel={boutonConfirmation}
        confirmIcon={icone}
        requireMotif
        confirmWord={motConfirmation}
        submitting={mutation.isPending}
        error={mutation.error}
        onConfirm={confirmer}
      />
    </>
  );
}
