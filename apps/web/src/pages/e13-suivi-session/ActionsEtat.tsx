import type { Session } from '@fseg/contrats';
import { useTranslation } from 'react-i18next';
import { ActionDesactivee } from '../../components/ActionDesactivee';
import { Icon } from '../../components/Icon';
import { useDroits } from '../../droits/useDroits';
import { BoutonPublier } from './BoutonPublier';
import { BoutonPvProvisoire } from './BoutonPvProvisoire';
import { RAISON_A_VENIR } from './sessionRules';
import classes from './suivi.module.css';
import { useRaison } from './useRaison';

/**
 * State actions of the header of É-13 (mockup V31): provisional report, publication, locking. Publication is served
 * (F-40 V, one step, sensitive confirmation with a motif and the typed word, `BoutonPublier`), as is the provisional
 * report (`BoutonPvProvisoire`, F-33 E, resit only, RG-10); locking is declared in the state table of the server but
 * not yet served: shown with its right, disabled with that reason.
 */
export function ActionsEtat({ session }: { session: Session | undefined }) {
  const { t } = useTranslation();
  const { can } = useDroits();
  const traduire = useRaison();
  const raison = traduire(RAISON_A_VENIR);

  return (
    <>
      <BoutonPvProvisoire session={session} />
      {can('F-40', 'V') && <BoutonPublier session={session} className={classes.bouton} />}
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
    </>
  );
}
