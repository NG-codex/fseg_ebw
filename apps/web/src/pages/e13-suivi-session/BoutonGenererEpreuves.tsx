import type { EtatSession, Session } from '@fseg/contrats';
import { useTranslation } from 'react-i18next';
import { useGenererEpreuves } from '../../api/sessions';
import { ActionDesactivee } from '../../components/ActionDesactivee';
import { Icon } from '../../components/Icon';
import { notifyError, notifySuccess } from '../../components/notifications';

/** States in which the server builds the missing épreuves (GENERER_EPREUVES, RG-19): open or being entered. */
const ETATS_GENERATION: readonly EtatSession[] = ['OUVERTE', 'SAISIE'];

/**
 * « Générer les épreuves » (É-13, F-76 E): builds the épreuves still missing from the programmes of the enrolled
 * students (`POST /sessions/{id}/epreuves/generer`), for instance after late enrolments. The existing épreuves are
 * kept. Disabled with its reason outside the states where the server accepts it; hidden without the right.
 */
export function BoutonGenererEpreuves({ session }: { session: Session }) {
  const { t } = useTranslation();
  const generer = useGenererEpreuves(session);
  const raison = ETATS_GENERATION.includes(session.etat) ? null : t('e13.completude.generer.raisonEtat');

  const lancer = async () => {
    try {
      const { epreuvesCreees } = await generer.mutateAsync();
      notifySuccess(
        epreuvesCreees > 0
          ? t('e13.completude.generer.creees', { count: epreuvesCreees })
          : t('e13.completude.generer.aucune'),
      );
    } catch (e) {
      notifyError(e);
    }
  };

  return (
    <ActionDesactivee
      variant="default"
      size="xs"
      reason={raison}
      loading={generer.isPending}
      leftSection={<Icon name="playlist_add" size={16} />}
      onClick={() => void lancer()}
    >
      {t('e13.completude.generer.action')}
    </ActionDesactivee>
  );
}
