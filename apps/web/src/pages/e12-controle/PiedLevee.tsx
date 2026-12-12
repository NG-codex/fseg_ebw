import type { Epreuve, Session } from '@fseg/contrats';
import { useTranslation } from 'react-i18next';
import { useTransitionsSession } from '../../api/evaluations';
import { ActionDesactivee } from '../../components/ActionDesactivee';
import { ConfirmationSensible } from '../../components/ConfirmationSensible';
import { Icon } from '../../components/Icon';
import { notifySuccess } from '../../components/notifications';
import { useUrlModal } from '../../components/useUrlModal';
import { useDroits } from '../../droits/useDroits';
import { blocagesLevee } from './etatsEpreuve';
import classes from './PageControle.module.css';

type Props = { session: Session; epreuves: Epreuve[] };

/**
 * Footer of É-12 (mockup V30): what still blocks the lifting (épreuves not checked, épreuves without both checks,
 * criteria 1 and 4), and "Lift anonymity" (F-26 E) behind a sensitive confirmation: motif and the typed word
 * LEVER, both required by the server.
 */
export function PiedLevee({ session, epreuves }: Props) {
  const { t } = useTranslation();
  const { can } = useDroits();
  const { lever } = useTransitionsSession(session.id);
  const confirmation = useUrlModal('lever');
  const blocages = blocagesLevee(epreuves, session);
  const avertissements = [
    blocages.nonControlees.length > 0 &&
      t('e12.levee.nonControlees', { count: blocages.nonControlees.length, liste: blocages.nonControlees.join(', ') }),
    blocages.sansPointages.length > 0 &&
      t('e12.levee.sansPointages', { count: blocages.sansPointages.length, liste: blocages.sansPointages.join(', ') }),
  ].filter((x): x is string => !!x);
  const raison =
    session.etat === 'ANONYMAT_LEVE' || blocages.aucune
      ? t('e12.levee.dejaLevee')
      : avertissements.length > 0
        ? avertissements.join(' ')
        : blocages.etat
          ? t('e12.levee.etat')
          : null;

  return (
    <section className={classes.pied} aria-label={t('e12.levee.aria')}>
      <div className={classes.avertissements}>
        {avertissements.map((a) => (
          <p key={a} className={classes.avertissement}>
            <Icon name="warning" size={20} />
            {a}
          </p>
        ))}
      </div>
      {can('F-26', 'E') && (
        <ActionDesactivee
          size="md"
          reason={raison}
          leftSection={<Icon name="lock_open" size={20} />}
          onClick={() => confirmation.open()}
        >
          {t('e12.actions.lever')}
        </ActionDesactivee>
      )}
      <ConfirmationSensible
        opened={confirmation.opened && raison === null}
        onClose={confirmation.close}
        title={t('e12.levee.titre', { session: t(`typesSession.${session.type}`), semestre: session.semestre })}
        consequences={t('e12.levee.consequences')}
        confirmLabel={t('e12.actions.lever')}
        confirmIcon="lock_open"
        requireMotif
        confirmWord="LEVER"
        submitting={lever.isPending}
        error={lever.error}
        onConfirm={(motif) =>
          lever.mutate(
            { motif, version: session.version },
            {
              onSuccess: () => {
                confirmation.close();
                notifySuccess(t('e12.notifications.levee'));
              },
            },
          )
        }
      />
    </section>
  );
}
