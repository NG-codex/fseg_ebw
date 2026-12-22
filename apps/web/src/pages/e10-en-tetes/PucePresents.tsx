import type { Epreuve } from '@fseg/contrats';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../components/Icon';
import classes from './PageEnTetes.module.css';
import { presentsEpreuve } from './presents';

/**
 * "Copies 189 / présents 190" chip, always shown above the entry (RG-56): green when the counts match, red with the
 * gap otherwise, grey while the number of students present is not entered.
 */
export function PucePresents({ epreuve }: { epreuve: Epreuve }) {
  const { t } = useTranslation();
  const { presents, copies, ecart } = presentsEpreuve(epreuve);
  const classe = presents === null ? '' : ecart === 0 ? classes.puceAccord : classes.puceEcart;
  return (
    <span className={`fseg-puce ${classe}`} data-testid="puce-presents">
      <Icon name={presents === null ? 'groups' : ecart === 0 ? 'check_circle' : 'error'} size={18} />
      {presents === null
        ? t('e10.presents.puceNonSaisi', { copies })
        : ecart === 0
          ? t('e10.presents.puce', { copies, presents })
          : t('e10.presents.puceEcart', { copies, presents, ecart: ecart && ecart > 0 ? `+${ecart}` : ecart })}
    </span>
  );
}
