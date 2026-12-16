import { useTranslation } from 'react-i18next';
import { StatusBadge } from '../../components/StatusBadge';
import { separerNom } from './format';
import classes from './resultats.module.css';

/**
 * Student name, the NAME in bold and the first names in plain (v3); « Résultats retenus — paiement » badge when the
 * results are withheld (RG-30, internal screen only).
 */
export function NomEtudiant({ nomsPrenoms, retenue }: { nomsPrenoms: string; retenue: boolean }) {
  const { t } = useTranslation();
  const { nom, prenoms } = separerNom(nomsPrenoms);
  return (
    <span className={classes.nom}>
      <span>
        {nom && <strong>{nom}</strong>}
        {nom && prenoms && ' '}
        {prenoms}
      </span>
      {retenue && <StatusBadge tone="warning">{t('e14.retenue')}</StatusBadge>}
    </span>
  );
}
