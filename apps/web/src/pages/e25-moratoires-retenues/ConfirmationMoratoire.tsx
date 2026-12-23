import type { Moratoire } from '@fseg/contrats';
import { useTranslation } from 'react-i18next';
import { useAnnulerMoratoire, useRefuserMoratoire, useValiderMoratoire } from '../../api/inscriptions';
import { ConfirmationSensible } from '../../components/ConfirmationSensible';
import { notifySuccess } from '../../components/notifications';
import { formatDate } from '../../i18n/formats';
import { libelleEtudiant } from '../e07-inscriptions/libelles';
import { referenceMoratoire, useLibelleSessionMoratoire } from './libelles';

export type ActionMoratoire = { type: 'valider' | 'refuser' | 'annuler'; moratoire: Moratoire };

type Props = { action: ActionMoratoire | null; onClose: () => void };

/**
 * Confirmation of the validation (effect on the permission to sit, RG-29) or of the cancellation (motif) of a
 * moratorium (V39).
 */
export function ConfirmationMoratoire({ action, onClose }: Props) {
  const { t } = useTranslation();
  const valider = useValiderMoratoire();
  const refuser = useRefuserMoratoire();
  const annuler = useAnnulerMoratoire();
  const libelleSession = useLibelleSessionMoratoire();
  const m = action?.moratoire;
  const params = m && {
    reference: referenceMoratoire(m),
    etudiant: libelleEtudiant(m),
    echeance: formatDate(m.echeance),
    semestres: m.session
      ? libelleSession(m.session)
      : m.semestres.map((s) => t('e25.semestreCourt', { semestre: s })).join(', '),
  };
  const fermer = () => {
    valider.reset();
    refuser.reset();
    annuler.reset();
    onClose();
  };

  return (
    <>
      <ConfirmationSensible
        opened={action?.type === 'valider'}
        onClose={fermer}
        title={t('e25.moratoires.confirmationValider.titre', params)}
        consequences={t('e25.moratoires.confirmationValider.consequences', params)}
        confirmLabel={t('commun.actions.valider')}
        confirmIcon="check"
        requireMotif
        submitting={valider.isPending}
        error={valider.error}
        onConfirm={(motif) =>
          m &&
          valider.mutate(
            { id: m.id, motif, version: m.version },
            {
              onSuccess: () => {
                notifySuccess(t('e25.moratoires.confirmationValider.succes', params));
                fermer();
              },
            },
          )
        }
      />
      <ConfirmationSensible
        opened={action?.type === 'refuser'}
        onClose={fermer}
        title={t('e25.moratoires.confirmationRefuser.titre', params)}
        consequences={t('e25.moratoires.confirmationRefuser.consequences', params)}
        confirmLabel={t('e25.moratoires.refuser')}
        confirmIcon="block"
        requireMotif
        submitting={refuser.isPending}
        error={refuser.error}
        onConfirm={(motif) =>
          m &&
          refuser.mutate(
            { id: m.id, motif, version: m.version },
            {
              onSuccess: () => {
                notifySuccess(t('e25.moratoires.confirmationRefuser.succes', params));
                fermer();
              },
            },
          )
        }
      />
      <ConfirmationSensible
        opened={action?.type === 'annuler'}
        onClose={fermer}
        title={t('e25.moratoires.confirmationAnnuler.titre', params)}
        consequences={t('e25.moratoires.confirmationAnnuler.consequences', params)}
        confirmLabel={t('e25.moratoires.annuler')}
        confirmIcon="block"
        requireMotif
        submitting={annuler.isPending}
        error={annuler.error}
        onConfirm={(motif) =>
          m &&
          annuler.mutate(
            { id: m.id, motif, version: m.version },
            {
              onSuccess: () => {
                notifySuccess(t('e25.moratoires.confirmationAnnuler.succes', params));
                fermer();
              },
            },
          )
        }
      />
    </>
  );
}
