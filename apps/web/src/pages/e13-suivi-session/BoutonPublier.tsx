import type { Session } from '@fseg/contrats';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { usePublierSession } from '../../api/sessions';
import { ActionDesactivee } from '../../components/ActionDesactivee';
import { ConfirmationSensible } from '../../components/ConfirmationSensible';
import { Icon } from '../../components/Icon';
import { notifySuccess } from '../../components/notifications';
import { raisonPublication } from './sessionRules';
import { useRaison } from './useRaison';

type Props = {
  session: Session | undefined;
  className?: string;
};

/**
 * Publication of a session (F-40 V, one step): the button, disabled with its reason outside the state that allows it,
 * then the sensitive confirmation with a motif and the typed word. Shared by the header of the follow-up and by the
 * line of the session in the list, so that the dean publishes without the follow-up (F-28). The caller checks the right.
 */
export function BoutonPublier({ session, className }: Props) {
  const { t } = useTranslation();
  const traduire = useRaison();
  const [confirmer, setConfirmer] = useState(false);
  const publication = usePublierSession({
    id: session?.id ?? '',
    anneeId: session?.anneeId ?? '',
    version: session?.version ?? 0,
  });

  const publier = (motif: string) =>
    publication.mutate(
      { motif },
      {
        onSuccess: () => {
          setConfirmer(false);
          notifySuccess(t('e13.confirmations.publier.succes'));
        },
      },
    );

  return (
    <>
      <ActionDesactivee
        reason={traduire(raisonPublication(session))}
        variant="default"
        className={className}
        leftSection={<Icon name="public" size={18} />}
        onClick={() => {
          publication.reset();
          setConfirmer(true);
        }}
      >
        {t('e13.actions.publier')}
      </ActionDesactivee>
      <ConfirmationSensible
        opened={confirmer}
        onClose={() => setConfirmer(false)}
        title={t('e13.confirmations.publier.titre')}
        consequences={t('e13.confirmations.publier.consequences')}
        confirmLabel={t('e13.confirmations.publier.bouton')}
        confirmIcon="public"
        requireMotif
        confirmWord={t('e13.confirmations.publier.mot')}
        submitting={publication.isPending}
        error={publication.error}
        onConfirm={publier}
      />
    </>
  );
}
