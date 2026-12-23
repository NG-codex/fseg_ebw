import type { Session } from '@fseg/contrats';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { usePublierSession } from '../../api/sessions';
import { ActionDesactivee } from '../../components/ActionDesactivee';
import { ConfirmationSensible } from '../../components/ConfirmationSensible';
import { Icon } from '../../components/Icon';
import { notifySuccess } from '../../components/notifications';
import { useDroits } from '../../droits/useDroits';
import { RAISON_A_VENIR, raisonPublication } from './sessionRules';
import classes from './suivi.module.css';
import { useRaison } from './useRaison';

/**
 * State actions of the header of É-13 (mockup V31): provisional report, publication, locking. Publication is served
 * (F-40 V, one step, sensitive confirmation with a motif and the typed word); the provisional report and locking are
 * declared in the state table of the server but not yet served: each is shown with its right, disabled with that
 * reason. The provisional report exists only for a resit (RG-10).
 */
export function ActionsEtat({ session }: { session: Session | undefined }) {
  const { t } = useTranslation();
  const { can } = useDroits();
  const traduire = useRaison();
  const [confirmer, setConfirmer] = useState(false);
  const publication = usePublierSession({
    id: session?.id ?? '',
    anneeId: session?.anneeId ?? '',
    version: session?.version ?? 0,
  });
  const raison = traduire(RAISON_A_VENIR);
  // A normal session is published right after the calculation: no provisional report (RG-10).
  const raisonPv = session?.type === 'NORMALE' ? traduire({ cle: 'e13.raisons.normaleSansDeliberation' }) : raison;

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
      {can('F-33', 'E') && (
        <ActionDesactivee
          reason={raisonPv}
          className={classes.bouton}
          leftSection={<Icon name="description" size={18} />}
        >
          {t('e13.actions.pvProvisoire')}
        </ActionDesactivee>
      )}
      {can('F-40', 'V') && (
        <ActionDesactivee
          reason={traduire(raisonPublication(session))}
          variant="default"
          className={classes.bouton}
          leftSection={<Icon name="public" size={18} />}
          onClick={() => {
            publication.reset();
            setConfirmer(true);
          }}
        >
          {t('e13.actions.publier')}
        </ActionDesactivee>
      )}
      {can('F-36', 'V') && (
        <ActionDesactivee
          reason={raison}
          variant="outline"
          color="brick"
          className={classes.bouton}
          leftSection={<Icon name="lock" size={18} />}
        >
          {t('e13.actions.verrouiller')}
        </ActionDesactivee>
      )}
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
