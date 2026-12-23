import type { Epreuve, LeveeAnonymatResultat } from '@fseg/contrats';
import { useTranslation } from 'react-i18next';
import { useLeverAnonymatEpreuve } from '../../api/evaluations';
import { ConfirmationSensible } from '../../components/ConfirmationSensible';
import { notifySuccess } from '../../components/notifications';

type Props = {
  epreuve: Epreuve;
  opened: boolean;
  onClose: () => void;
  /** Called with the answer once lifted (copies linked or not, session lifted with its last épreuve). */
  onLevee?: (resultat: LeveeAnonymatResultat) => void;
};

/**
 * Lifting of the anonymity of one matière (`POST /epreuves/{id}/lever-anonymat`, F-26 E): same strong confirmation
 * as the session (motif and the typed word LEVER, whatever the language), with the version of the épreuve. A 409
 * `CONTROLE_MANQUANT` (épreuve not ready) is shown in the confirmation.
 */
export function ConfirmationLeveeMatiere({ epreuve, opened, onClose, onLevee }: Props) {
  const { t } = useTranslation();
  const lever = useLeverAnonymatEpreuve();
  const fermer = () => {
    lever.reset();
    onClose();
  };
  return (
    <ConfirmationSensible
      opened={opened}
      onClose={fermer}
      title={t('e12.leveeMatiere.titre', { code: epreuve.codeMatiere })}
      consequences={
        epreuve.alertes?.length
          ? [
              t('e12.leveeMatiere.consequences'),
              t('e12.alertesLevee'),
              ...epreuve.alertes.map((a) => t(`alertesEpreuve.${a}`)),
            ].join(' ')
          : t('e12.leveeMatiere.consequences')
      }
      confirmLabel={t('e12.leveeMatiere.action')}
      confirmIcon="lock_open"
      requireMotif
      confirmWord={t('e12.leveeMatiere.mot')}
      submitting={lever.isPending}
      error={lever.error}
      onConfirm={(motif) =>
        lever.mutate(
          { epreuve, motif },
          {
            onSuccess: (resultat) => {
              notifySuccess(t('e12.leveeMatiere.succes', { code: epreuve.codeMatiere }));
              onLevee?.(resultat);
              fermer();
            },
          },
        )
      }
    />
  );
}
