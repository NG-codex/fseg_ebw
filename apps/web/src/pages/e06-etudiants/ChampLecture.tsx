import type { ReactNode } from 'react';
import { Icon } from '../../components/Icon';
import classes from './e06.module.css';

type Props = { label: string; value: ReactNode; verrouille?: boolean; matricule?: boolean };

/** Read-only field of the record (V17): label above a grey box; a lock for identity fields (invariant 13). */
export function ChampLecture({ label, value, verrouille = false, matricule = false }: Props) {
  const vide = value === null || value === undefined || value === '';
  return (
    <div className={classes.champ}>
      <span className={classes.champLabel}>{label}</span>
      <span className={`${classes.champValeur} ${matricule ? classes.champMatricule : ''}`}>
        {verrouille && <Icon name="lock" size={16} className={classes.verrou} />}
        {vide ? <span className={classes.vide}>—</span> : value}
      </span>
    </div>
  );
}
