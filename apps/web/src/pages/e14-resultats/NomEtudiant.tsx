import { useTranslation } from 'react-i18next';
import { StatusBadge } from '../../components/StatusBadge';
import classes from './resultats.module.css';

/** Student name; « Résultats retenus — paiement » badge when the results are withheld (RG-30, internal screen only). */
export function NomEtudiant({ nomsPrenoms, retenue }: { nomsPrenoms: string; retenue: boolean }) {
  const { t } = useTranslation();
  return (
    <span className={classes.nom}>
      {nomsPrenoms}
      {retenue && <StatusBadge tone="warning">{t('e14.retenue')}</StatusBadge>}
    </span>
  );
}
