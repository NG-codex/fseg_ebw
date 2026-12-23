import type { Session } from '@fseg/contrats';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { usePvProvisoire } from '../../api/deliberation';
import { ActionDesactivee } from '../../components/ActionDesactivee';
import { ConfirmationSensible } from '../../components/ConfirmationSensible';
import { Icon } from '../../components/Icon';
import { notifySuccess } from '../../components/notifications';
import { useDroits } from '../../droits/useDroits';
import { raisonPvProvisoire } from './deliberationRules';
import classes from './suivi.module.css';
import { useRaison } from './useRaison';

/**
 * « Éditer le PV provisoire » of É-13 (F-33 E): a calculated resit goes to PV_PROVISOIRE, with a motif, before the
 * jury session (É-15). The provisional report itself is drawn from the editions (watermark « PROVISOIRE »).
 */
export function BoutonPvProvisoire({ session }: { session: Session | undefined }) {
  const { t } = useTranslation();
  const { can } = useDroits();
  const traduire = useRaison();
  const [confirmer, setConfirmer] = useState(false);
  const pv = usePvProvisoire({
    id: session?.id ?? '',
    anneeId: session?.anneeId ?? '',
    version: session?.version ?? 0,
  });
  if (!can('F-33', 'E')) return null;

  const editer = (motif: string) =>
    pv.mutate(
      { motif },
      {
        onSuccess: () => {
          setConfirmer(false);
          notifySuccess(t('e13.confirmations.pvProvisoire.succes'));
        },
      },
    );

  return (
    <>
      <ActionDesactivee
        reason={traduire(raisonPvProvisoire(session))}
        className={classes.bouton}
        leftSection={<Icon name="description" size={18} />}
        onClick={() => {
          pv.reset();
          setConfirmer(true);
        }}
      >
        {t('e13.actions.pvProvisoire')}
      </ActionDesactivee>
      <ConfirmationSensible
        opened={confirmer}
        onClose={() => setConfirmer(false)}
        title={t('e13.confirmations.pvProvisoire.titre')}
        consequences={t('e13.confirmations.pvProvisoire.consequences')}
        confirmLabel={t('e13.confirmations.pvProvisoire.bouton')}
        confirmIcon="description"
        requireMotif
        submitting={pv.isPending}
        error={pv.error}
        onConfirm={editer}
      />
    </>
  );
}
