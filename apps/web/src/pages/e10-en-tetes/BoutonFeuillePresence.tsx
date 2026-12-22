import type { Epreuve } from '@fseg/contrats';
import { Button, type ButtonProps } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { usePeutEditer } from '../../api/editions';
import { useImprimerFeuillePresence } from '../../api/evaluations';
import { Icon } from '../../components/Icon';
import { notifyError, notifySuccess } from '../../components/notifications';

type Props = { epreuve: Epreuve; variant?: ButtonProps['variant'] };

/**
 * Prints the attendance sheet of an épreuve (decision of 18/12/2026), from É-10 and É-12: shown only to the accounts
 * whose catalogue of editions offers it (F-44 L), with no right coded in the screen.
 */
export function BoutonFeuillePresence({ epreuve, variant = 'default' }: Props) {
  const { t } = useTranslation();
  const imprimer = useImprimerFeuillePresence();
  const peutImprimer = usePeutEditer('FEUILLE_PRESENCE');
  if (!peutImprimer) return null;
  return (
    <Button
      variant={variant}
      leftSection={<Icon name="print" size={18} />}
      loading={imprimer.isPending}
      onClick={() =>
        imprimer.mutate(
          { epreuve },
          {
            onSuccess: (pret) =>
              notifySuccess(t(pret ? 'e10.presents.feuilleTelechargee' : 'e10.presents.feuilleEnPreparation')),
            onError: notifyError,
          },
        )
      }
    >
      {t('e10.presents.imprimerFeuille')}
    </Button>
  );
}
