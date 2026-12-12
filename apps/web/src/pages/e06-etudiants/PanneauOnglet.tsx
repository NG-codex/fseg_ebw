import type { ReactNode } from 'react';
import classes from './e06.module.css';

type Props = { titre: ReactNode; aide?: ReactNode; action?: ReactNode; children: ReactNode };

/** Content of a record tab: title, help line, action on the right, then the content. */
export function PanneauOnglet({ titre, aide, action, children }: Props) {
  return (
    <div className={classes.panneau}>
      <div className={classes.panneauTete}>
        <div>
          <h3 className={classes.panneauTitre}>{titre}</h3>
          {aide && <p className={classes.panneauAide}>{aide}</p>}
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}
