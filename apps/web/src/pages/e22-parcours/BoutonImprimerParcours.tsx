import { Button } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useExport } from '../../api/inscriptions';
import { imprimerListeParcours } from '../../api/parcours';
import { Icon } from '../../components/Icon';
import { notifyError } from '../../components/notifications';

/**
 * "Print the level list" (É-22): PDF of the three sections, built by the server with the header of the institution
 * (invariant 9), in the language of the interface.
 */
export function BoutonImprimerParcours({ annee, niveau }: { annee: string; niveau: string }) {
  const { t, i18n } = useTranslation();
  const imprimer = useExport(imprimerListeParcours);
  return (
    <Button
      variant="default"
      leftSection={<Icon name="print" size={18} />}
      loading={imprimer.isPending}
      onClick={() =>
        imprimer.mutate([{ annee, niveau, langue: i18n.language?.startsWith('en') ? 'en' : 'fr' }], {
          onError: (e) => notifyError(e),
        })
      }
    >
      {t('e22.liste.imprimer')}
    </Button>
  );
}
