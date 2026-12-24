import { Button } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useGenererProgrammes } from '../../api/parcours';
import { Icon } from '../../components/Icon';
import { notifyError, notifySuccess } from '../../components/notifications';

/**
 * "Generate the programmes of the level" (É-22, F-58 E): every registration of the level in one call, new students
 * included. Programmes to validate are recalculated with the validated credits; validated ones are left untouched.
 */
export function BoutonGenererProgrammes({ annee, niveau }: { annee: string; niveau: string }) {
  const { t } = useTranslation();
  const generer = useGenererProgrammes();
  return (
    <Button
      leftSection={<Icon name="playlist_add_check" size={18} />}
      loading={generer.isPending}
      onClick={() =>
        generer.mutate(
          { annee, niveau },
          {
            onSuccess: (b) =>
              notifySuccess(
                b.inscriptions ? t('e22.liste.generes', { count: b.inscriptions }) : t('e22.liste.dejaGeneres'),
              ),
            onError: (e) => notifyError(e),
          },
        )
      }
    >
      {t('e22.liste.generer')}
    </Button>
  );
}
