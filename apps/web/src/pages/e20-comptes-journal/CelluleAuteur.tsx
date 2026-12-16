import { useTranslation } from 'react-i18next';
import classes from './Comptes.module.css';
import type { Auteur } from './useAuteurs';

/** Author of a journal line: identifier (full name on hover), otherwise the start of the account id, or "System". */
export function CelluleAuteur({ id, auteur }: { id: string | null; auteur: Auteur }) {
  const { t } = useTranslation();
  if (!id) return <span className={classes.secondaire}>{t('e20.journal.systeme')}</span>;
  return (
    <span className={`fseg-code ${classes.identifiant}`} title={auteur?.nom ?? id}>
      {auteur?.identifiant ?? id.slice(0, 8)}
    </span>
  );
}
